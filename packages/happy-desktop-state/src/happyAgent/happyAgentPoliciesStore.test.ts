import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentPoliciesFor,
    happyAgentPolicyStatusRead,
    type HappyAgentPolicy,
} from "./happyAgentPolicies.js";
import {
    happyAgentPoliciesStoreCreate,
    type HappyAgentPoliciesStore,
} from "./happyAgentPoliciesStore.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

interface Sent {
    readonly method: string;
    readonly path: string;
    readonly body: unknown;
    readonly headers: unknown;
}

const rulesPolicy = {
    id: "p_secrets",
    description: "Only Infra may use the live key.",
    mode: "allow",
    format: "rules",
    rules: { rules: [{ teams: ["infra"], actions: ["view", "use"] }] },
    targets: { kind: "secret", ids: ["s_stripe"] },
    enabled: true,
    version: "3",
    scope: "access",
    createdBy: { userId: "u_ann", agentId: null },
    updatedBy: { userId: "u_ann", agentId: "a_1" },
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_200_000_000,
};

const codePolicy = {
    id: "p_compute",
    description: "Build machines close overnight.",
    mode: "allow",
    format: "code",
    code: "def allow(request):\n    return True\n",
    targets: { kind: "compute", all: true },
    enabled: false,
    version: "1",
    scope: "access",
    createdBy: { userId: "u_ann", agentId: null },
    updatedBy: null,
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_100_000_000,
};

/**
 * A cluster that lists `policies` and records every request. `routes` answers
 * `METHOD path` before the defaults; an Error is thrown as a refusal.
 */
function server(
    policies: () => readonly unknown[],
    routes: Record<string, unknown> = {},
    canChange = true,
) {
    const sent: Sent[] = [];
    const request = vi.fn(
        (
            method: string,
            path: string,
            body?: unknown,
            headers?: Readonly<Record<string, string>>,
        ): Promise<unknown> => {
            sent.push({ method, path, body, headers });
            const routed = routes[`${method} ${path}`];
            if (routed instanceof Error) return Promise.reject(routed);
            if (routed !== undefined) return Promise.resolve(routed);
            if (method === "GET" && path === "v0/policies")
                return Promise.resolve({ policies: policies(), canChange });
            if (path === "v0/computers")
                return Promise.resolve({ computers: [{ id: "c_build01", name: "build-01" }] });
            if (path === "v0/cluster/secrets")
                return Promise.resolve({ secrets: [{ id: "s_stripe", name: "Stripe API" }] });
            return Promise.resolve({});
        },
    );
    return { request, sent };
}

const stores: HappyAgentPoliciesStore[] = [];

/** A connection whose events the test sends one by one. */
function connection() {
    const queue: HappyAgentSyncInput[] = [];
    let wake: (() => void) | undefined;
    const followed: string[][] = [];
    const sync: HappyAgentSync = {
        async *follow({ signal, events }) {
            followed.push([...events]);
            while (!signal.aborted) {
                const next = queue.shift();
                if (next) {
                    yield next;
                    continue;
                }
                await new Promise<void>((resume) => {
                    wake = resume;
                    signal.addEventListener("abort", () => resume(), { once: true });
                });
            }
        },
        health: () => undefined,
    };
    return {
        sync,
        followed,
        event(type: string, payload: unknown): void {
            queue.push({
                kind: "update",
                update: { kind: "event", event: { type, payload } } as never,
            });
            wake?.();
        },
    };
}

async function loaded(
    policies: readonly unknown[] | (() => readonly unknown[]),
    options: {
        readonly routes?: Record<string, unknown>;
        readonly canChange?: boolean;
        readonly sync?: HappyAgentSync;
    } = {},
) {
    const fake = server(
        typeof policies === "function" ? policies : () => policies,
        options.routes ?? {},
        options.canChange ?? true,
    );
    const store = happyAgentPoliciesStoreCreate({
        request: fake.request,
        ...(options.sync ? { sync: options.sync } : {}),
    });
    stores.push(store);
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    return { store, sent: fake.sent };
}

afterEach(() => {
    for (const store of stores.splice(0)) store[Symbol.dispose]();
});

describe("reading the policies", () => {
    it("reads a rules policy, its targets and who changed it", async () => {
        const { store } = await loaded([rulesPolicy]);
        const policy = store.get().policies[0];
        expect(policy?.id).toBe("p_secrets");
        expect(policy?.mode).toBe("allow");
        expect(policy?.targets).toEqual({ kind: "secret", ids: ["s_stripe"] });
        expect(policy?.body).toEqual({
            format: "rules",
            rules: [
                {
                    teams: ["infra"],
                    users: [],
                    actors: "any",
                    actions: ["view", "use"],
                    branches: [],
                    repos: [],
                    plugins: [],
                    tools: [],
                    toolClasses: [],
                    paths: [],
                    classes: [],
                    entities: [],
                    predicates: [],
                    types: [],
                    owner: [],
                    kinds: [],
                    not: [],
                    message: null,
                },
            ],
        });
        expect(policy?.updatedBy).toEqual({ userId: "u_ann", agentId: "a_1" });
        expect(store.get().canChange).toBe(true);
    });

    it("reads a code policy covering every object of its kind", async () => {
        const { store } = await loaded([codePolicy]);
        const policy = store.get().policies[0];
        expect(policy?.targets).toEqual({ kind: "compute", all: true });
        expect(policy?.body).toEqual({ format: "code", code: codePolicy.code });
        expect(policy?.enabled).toBe(false);
    });

    it("leaves out a policy this client cannot read", async () => {
        const { store } = await loaded([
            rulesPolicy,
            { ...rulesPolicy, id: "p_unknown", format: "spreadsheet" },
            { ...rulesPolicy, id: "p_kindless", targets: { kind: "weather", all: true } },
        ]);
        expect(store.get().policies.map((policy) => policy.id)).toEqual(["p_secrets"]);
    });

    it("says a reader who may not change them cannot", async () => {
        const { store } = await loaded([rulesPolicy], { canChange: false });
        expect(store.get().canChange).toBe(false);
    });

    it("names the objects the listed policies target", async () => {
        const { store } = await loaded([rulesPolicy, codePolicy]);
        await vi.waitFor(() => expect(store.get().targetNames.get("s_stripe")).toBe("Stripe API"));
        expect(store.get().targetNames.get("c_build01")).toBe("build-01");
    });

    it("reads the list again on policies.changed", async () => {
        const live = connection();
        let listed: readonly unknown[] = [rulesPolicy];
        const { store } = await loaded(() => listed, { sync: live.sync });
        expect(live.followed[0]).toEqual(["policies.changed"]);
        listed = [rulesPolicy, codePolicy];
        live.event("policies.changed", { policyId: "p_compute" });
        await vi.waitFor(() => expect(store.get().policies).toHaveLength(2));
    });

    it("keeps an unchanged policy's reference across reads", async () => {
        const { store } = await loaded([rulesPolicy]);
        const before = store.get().policies[0];
        store.schemaLoad("secret");
        await vi.waitFor(() => expect(store.get().schemas.has("secret")).toBe(true));
        expect(store.get().policies[0]).toBe(before);
    });
});

describe("one kind's schema", () => {
    it("reads its actions, conditions, teams and stub", async () => {
        const { store, sent } = await loaded([], {
            routes: {
                "GET v0/policies/schema?kind=repository": {
                    kind: "repository",
                    actions: ["*", "view", "use", "force_push"],
                    conditions: ["repos", "branches"],
                    teams: ["infra"],
                    stub: "def allow(request): ...",
                },
            },
        });
        store.schemaLoad("repository");
        await vi.waitFor(() =>
            expect(store.get().schemas.get("repository")?.actions).toEqual([
                "*",
                "view",
                "use",
                "force_push",
            ]),
        );
        expect(store.get().schemas.get("repository")?.stub).toBe("def allow(request): ...");
        // Asked for again, it is not read twice.
        store.schemaLoad("repository");
        expect(
            sent.filter((request) => request.path.startsWith("v0/policies/schema")),
        ).toHaveLength(1);
    });
});

describe("writing a policy", () => {
    it("creates one with its rules document", async () => {
        const { store, sent } = await loaded([]);
        await store.policyCreate({
            targets: { kind: "repository", ids: ["r_web"] },
            mode: "deny",
            description: "No force pushes.",
            body: {
                format: "rules",
                rules: [
                    {
                        teams: [],
                        users: [],
                        actors: "agents",
                        actions: ["force_push"],
                        branches: ["main"],
                        repos: [],
                        plugins: [],
                        tools: [],
                        toolClasses: [],
                        paths: [],
                        classes: [],
                        entities: [],
                        predicates: [],
                        types: [],
                        owner: [],
                        kinds: [],
                        not: [],
                        message: "Ask a person.",
                    },
                ],
            },
        });
        const posted = sent.find((request) => request.method === "POST");
        expect(posted?.path).toBe("v0/policies");
        expect(posted?.body).toEqual({
            targets: { kind: "repository", ids: ["r_web"] },
            mode: "deny",
            description: "No force pushes.",
            rules: {
                rules: [
                    {
                        actors: "agents",
                        actions: ["force_push"],
                        branches: ["main"],
                        message: "Ask a person.",
                    },
                ],
            },
        });
        expect(store.get().loading).toBe(false);
    });

    it("sends a code policy's program", async () => {
        const { sent } = await loaded([]);
        const store = stores[stores.length - 1];
        await store?.policyCreate({
            targets: { kind: "compute", all: true },
            mode: "allow",
            description: "Working hours only.",
            body: { format: "code", code: "def allow(request):\n    return True\n" },
            enabled: false,
        });
        const posted = sent.find((request) => request.method === "POST");
        expect(posted?.body).toEqual({
            targets: { kind: "compute", all: true },
            mode: "allow",
            description: "Working hours only.",
            code: "def allow(request):\n    return True\n",
            enabled: false,
        });
    });

    it("shows the server's own refusal as it worded it", async () => {
        const refusal = new HappyCloudRequestRefusal(
            'rules[0].actions: "merge" is not an action\nrules[0].branches: empty pattern',
            "invalid",
            400,
            undefined,
        );
        const { store } = await loaded([], { routes: { "POST v0/policies": refusal } });
        await expect(
            store.policyCreate({
                targets: { kind: "repository", all: true },
                mode: "deny",
                description: "Bad rules.",
                body: { format: "rules", rules: [] },
            }),
        ).rejects.toThrow('rules[0].actions: "merge" is not an action');
    });

    it("asks for a reload when the version is stale", async () => {
        const { store } = await loaded([rulesPolicy], {
            routes: {
                "PUT v0/policies/p_secrets": new HappyCloudRequestRefusal(
                    "stale",
                    undefined,
                    409,
                    undefined,
                ),
            },
        });
        await expect(
            store.policyUpdate("p_secrets", "2", {
                targets: { kind: "secret", ids: ["s_stripe"] },
                mode: "allow",
                description: "Only Infra.",
                body: { format: "rules", rules: [] },
            }),
        ).rejects.toThrow(/Reload it/u);
    });

    it("turns one on and off at its version", async () => {
        const { store, sent } = await loaded([rulesPolicy]);
        await store.policyEnabledUpdate("p_secrets", "3", false);
        const put = sent.find((request) => request.path === "v0/policies/p_secrets/enabled");
        expect(put?.method).toBe("PUT");
        expect(put?.body).toEqual({ enabled: false, version: "3" });
    });

    it("deletes one with its version as If-Match", async () => {
        const { store, sent } = await loaded([rulesPolicy]);
        await store.policyDelete("p_secrets", "3");
        const deleted = sent.find((request) => request.method === "DELETE");
        expect(deleted?.path).toBe("v0/policies/p_secrets");
        expect(deleted?.headers).toEqual({ "if-match": "3" });
    });

    it("counts one already gone as deleted", async () => {
        const { store } = await loaded([rulesPolicy], {
            routes: {
                "DELETE v0/policies/p_secrets": new HappyCloudRequestRefusal(
                    "gone",
                    undefined,
                    404,
                    undefined,
                ),
            },
        });
        await expect(store.policyDelete("p_secrets", "3")).resolves.toBeUndefined();
    });
});

const defaultMemory = {
    id: "default-memory",
    description: "Everyone reads and writes memory.",
    mode: "allow",
    format: "rules",
    rules: { rules: [{ teams: ["members"], actions: ["*"] }] },
    targets: { kind: "memory", all: true },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: null,
    updatedBy: null,
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_000_000_000,
};

const salaries = {
    ...defaultMemory,
    id: "p_salaries",
    description: "Only owners see salaries and Secret records.",
    mode: "deny",
    rules: {
        rules: [
            {
                teams: ["members"],
                not: [{ teams: ["owners"], predicates: ["crm/salary"] }],
                actions: ["view"],
                predicates: ["crm/salary"],
            },
            {
                teams: ["members"],
                actions: ["*"],
                classes: ["Secret"],
                entities: ["class:secret"],
            },
        ],
    },
};

describe("memory policies", () => {
    it("lists the default memory policy beside the others", async () => {
        const { store } = await loaded([rulesPolicy, defaultMemory]);
        expect(store.get().policies.map((policy) => policy.id)).toEqual([
            "p_secrets",
            "default-memory",
        ]);
        expect(store.get().policies[1]?.targets).toEqual({ kind: "memory", all: true });
    });

    it("reads the classes, entities and predicates rules and their exceptions name", async () => {
        const { store } = await loaded([salaries]);
        const body = store.get().policies[0]?.body;
        if (body?.format !== "rules") throw new Error("expected rules");
        expect(body.rules[0]?.predicates).toEqual(["crm/salary"]);
        expect(body.rules[0]?.not[0]?.predicates).toEqual(["crm/salary"]);
        expect(body.rules[0]?.not[0]?.teams).toEqual(["owners"]);
        expect(body.rules[1]?.classes).toEqual(["Secret"]);
        expect(body.rules[1]?.entities).toEqual(["class:secret"]);
    });

    it("sends them back as the cluster takes them", async () => {
        const { store, sent } = await loaded([salaries]);
        const policy = store.get().policies[0];
        if (policy?.body.format !== "rules") throw new Error("expected rules");
        await store.policyUpdate(policy.id, policy.version, {
            targets: policy.targets,
            mode: policy.mode,
            description: policy.description,
            body: policy.body,
        });
        const put = sent.find((request) => request.method === "PUT");
        expect(put?.body).toEqual({
            targets: { kind: "memory", all: true },
            mode: "deny",
            description: salaries.description,
            rules: salaries.rules,
            version: "1",
        });
    });

    it("reads the class and predicate names memory shows the reader, once", async () => {
        const { store, sent } = await loaded([], {
            routes: {
                "GET v0/memory/graph": {
                    classes: [{ name: "Person" }, { name: "Deal" }, { name: "Person" }],
                    predicates: [{ name: "crm/salary" }, { name: "core/name" }, {}],
                },
            },
        });
        store.memoryNamesLoad();
        expect(store.get().memoryNames).toEqual({ phase: "loading" });
        await vi.waitFor(() =>
            expect(store.get().memoryNames).toEqual({
                phase: "ready",
                classes: ["Deal", "Person"],
                predicates: ["core/name", "crm/salary"],
            }),
        );
        store.memoryNamesLoad();
        expect(sent.filter((request) => request.path === "v0/memory/graph")).toHaveLength(1);
    });

    it("shows a policy's refusal to read memory in its own words", async () => {
        const { store } = await loaded([], {
            routes: {
                "GET v0/memory/graph": new HappyCloudRequestRefusal(
                    "Contractors do not read memory.",
                    "forbidden",
                    403,
                    undefined,
                ),
            },
        });
        store.memoryNamesLoad();
        await vi.waitFor(() =>
            expect(store.get().memoryNames).toEqual({
                phase: "refused",
                message: "Contractors do not read memory.",
            }),
        );
    });

    it("does not call an uninstalled Memory feature a policy's refusal", async () => {
        const { store } = await loaded([], {
            routes: {
                "GET v0/memory/graph": new HappyCloudRequestRefusal(
                    "Install Memory first.",
                    "feature_not_installed",
                    403,
                    undefined,
                ),
            },
        });
        store.memoryNamesLoad();
        await vi.waitFor(() => expect(store.get().memoryNames).toEqual({ phase: "unavailable" }));
    });

    it("reads the names again when the policies change", async () => {
        const live = connection();
        let classes = [{ name: "Person" }];
        const { store } = await loaded([], {
            sync: live.sync,
            routes: {
                get "GET v0/memory/graph"() {
                    return { classes, predicates: [] };
                },
            },
        });
        store.memoryNamesLoad();
        await vi.waitFor(() => expect(store.get().memoryNames?.phase).toBe("ready"));
        classes = [{ name: "Person" }, { name: "Secret" }];
        live.event("policies.changed", { policyId: "p_salaries" });
        await vi.waitFor(() =>
            expect(store.get().memoryNames).toEqual({
                phase: "ready",
                classes: ["Person", "Secret"],
                predicates: [],
            }),
        );
    });
});

const defaultAgent = {
    id: "default-agent",
    description: "Everyone works with every task, their own bots and the shared ones.",
    mode: "allow",
    format: "rules",
    rules: {
        rules: [
            { teams: ["members"], types: ["task"], actions: ["*"] },
            { teams: ["members"], types: ["bot"], owner: ["self", "none"], actions: ["*"] },
        ],
    },
    targets: { kind: "agent", all: true },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: null,
    updatedBy: null,
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_000_000_000,
};

const policyAgents = {
    id: "default-policy-agents",
    description: "An owner's Chief of Staff changes every policy but who changes policies.",
    mode: "allow",
    format: "rules",
    rules: {
        rules: [
            {
                teams: ["owners"],
                actors: "chief_of_staff",
                actions: ["*"],
                not: [{ kinds: ["policy"] }],
            },
        ],
    },
    targets: { kind: "policy", all: true },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: null,
    updatedBy: null,
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_000_000_000,
};

describe("task and bot policies, and who changes policies", () => {
    it("reads an agent policy's types and whose its agents are", async () => {
        const { store } = await loaded([defaultAgent]);
        const policy = store.get().policies[0];
        expect(policy?.targets).toEqual({ kind: "agent", all: true });
        if (policy?.body.format !== "rules") throw new Error("expected rules");
        expect(policy.body.rules[0]?.types).toEqual(["task"]);
        expect(policy.body.rules[0]?.owner).toEqual([]);
        expect(policy.body.rules[1]?.types).toEqual(["bot"]);
        expect(policy.body.rules[1]?.owner).toEqual(["self", "none"]);
    });

    it("reads the kinds a policy about changing policies names, in its exceptions too", async () => {
        const { store } = await loaded([policyAgents]);
        const policy = store.get().policies[0];
        expect(policy?.targets).toEqual({ kind: "policy", all: true });
        if (policy?.body.format !== "rules") throw new Error("expected rules");
        expect(policy.body.rules[0]?.actors).toBe("chief_of_staff");
        expect(policy.body.rules[0]?.not[0]?.kinds).toEqual(["policy"]);
    });

    it("sends them back as the cluster takes them", async () => {
        const { store, sent } = await loaded([defaultAgent, policyAgents]);
        for (const policy of store.get().policies) {
            if (policy.body.format !== "rules") throw new Error("expected rules");
            await store.policyUpdate(policy.id, policy.version, {
                targets: policy.targets,
                mode: policy.mode,
                description: policy.description,
                body: policy.body,
            });
        }
        const puts = sent.filter((request) => request.method === "PUT");
        expect(puts.map((request) => request.body)).toEqual([
            {
                targets: { kind: "agent", all: true },
                mode: "allow",
                description: defaultAgent.description,
                rules: defaultAgent.rules,
                version: "1",
            },
            {
                targets: { kind: "policy", all: true },
                mode: "allow",
                description: policyAgents.description,
                rules: policyAgents.rules,
                version: "1",
            },
        ]);
    });

    it("offers tasks and bots together as an agent policy's objects", async () => {
        const { store, sent } = await loaded([], {
            routes: {
                "GET v0/tasks": { tasks: [{ id: "t_launch", name: "Launch" }] },
                "GET v0/bots": { bots: [{ id: "b_support", name: "Support" }] },
            },
        });
        store.objectsLoad("agent");
        await vi.waitFor(() => expect(store.get().objects.has("agent")).toBe(true));
        expect(store.get().objects.get("agent")).toEqual([
            { id: "t_launch", name: "Launch" },
            { id: "b_support", name: "Support" },
        ]);
        expect(store.get().targetNames.get("b_support")).toBe("Support");
        expect(sent.filter((request) => request.method === "GET").map((r) => r.path)).toEqual([
            "v0/policies",
            "v0/tasks",
            "v0/bots",
        ]);
    });

    it("reads nothing for who changes policies, which is one object", async () => {
        const { store, sent } = await loaded([]);
        store.objectsLoad("policy");
        await Promise.resolve();
        expect(sent.map((request) => request.path)).toEqual(["v0/policies"]);
        expect(store.get().objects.has("policy")).toBe(false);
    });

    it("lets a member the policy rules allow change them, as the server says", async () => {
        const { store } = await loaded([defaultAgent], { canChange: true });
        expect(store.get().canChange).toBe(true);
    });

    it("shows a change the policy rules refuse in the server's words", async () => {
        const refusal = new HappyCloudRequestRefusal(
            "The server's policies do not let you change the policies of computers.",
            "forbidden",
            403,
            undefined,
        );
        const { store } = await loaded([defaultAgent], {
            routes: { "PUT v0/policies/default-agent/enabled": refusal },
        });
        await expect(store.policyEnabledUpdate("default-agent", "1", false)).rejects.toThrow(
            "The server's policies do not let you change the policies of computers.",
        );
    });
});

describe("one object's policy status", () => {
    it("reads what each action stands at", () => {
        const status = happyAgentPolicyStatusRead({
            policies: ["p_secrets"],
            actions: {
                view: { status: "allowed" },
                use: { status: "denied", message: "Infra only." },
                attach: { status: "on_use" },
                unknown: { status: "maybe" },
            },
        });
        expect(status?.policies).toEqual(["p_secrets"]);
        expect(status?.actions.get("use")).toEqual({ status: "denied", message: "Infra only." });
        expect(status?.actions.get("attach")).toEqual({ status: "on_use" });
        // A status this client cannot read is left out rather than read as allowed.
        expect(status?.actions.has("unknown")).toBe(false);
    });

    it("is nothing where no policy applies", () => {
        expect(happyAgentPolicyStatusRead(undefined)).toBeUndefined();
        expect(happyAgentPolicyStatusRead({ policies: [], actions: {} })).toBeUndefined();
    });

    it("finds the policies applying to one object, its kind's included", () => {
        const own: HappyAgentPolicy = {
            id: "own",
            description: "",
            mode: "deny",
            targets: { kind: "compute", ids: ["c_build01"] },
            body: { format: "rules", rules: [] },
            enabled: true,
            version: "1",
            scope: "access",
            createdBy: null,
            updatedBy: null,
            createdAt: 0,
            updatedAt: 0,
        };
        const everyComputer: HappyAgentPolicy = {
            ...own,
            id: "all",
            targets: { kind: "compute", all: true },
        };
        const other: HappyAgentPolicy = {
            ...own,
            id: "other",
            targets: { kind: "compute", ids: ["c_joy"] },
        };
        const secrets: HappyAgentPolicy = {
            ...own,
            id: "secret",
            targets: { kind: "secret", all: true },
        };
        expect(
            happyAgentPoliciesFor([own, everyComputer, other, secrets], "compute", "c_build01").map(
                (policy) => policy.id,
            ),
        ).toEqual(["own", "all"]);
    });
});
