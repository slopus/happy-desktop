import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentPoliciesNamed,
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

const secretPolicy = {
    id: "p_secrets",
    category: "secret",
    description: "Only Infra may use the live key.",
    mode: "allow",
    document: {
        mode: "allow",
        targets: { ids: ["s_stripe"] },
        rules: [{ teams: ["infra"], actions: ["view", "use"] }],
    },
    enabled: true,
    version: "3",
    createdBy: { userId: "u_ann", agentId: null },
    updatedBy: { userId: "u_ann", agentId: "a_1" },
    createdAt: 1_764_000_000_000,
    updatedAt: 1_764_200_000_000,
};

const computePolicy = {
    ...secretPolicy,
    id: "p_compute",
    category: "compute",
    description: "Build machines close overnight.",
    document: {
        mode: "allow",
        targets: { all: true },
        code: "def allow(request):\n    return True\n",
    },
    enabled: false,
    version: "1",
    updatedBy: null,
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
    it("reads a policy, its document as text and who changed it", async () => {
        const { store } = await loaded([secretPolicy, computePolicy]);
        const policy = store.get().policies[0];
        expect(policy?.id).toBe("p_secrets");
        expect(policy?.category).toBe("secret");
        expect(policy?.mode).toBe("allow");
        expect(policy?.document).toBe(JSON.stringify(secretPolicy.document, null, 2));
        expect(policy?.updatedBy).toEqual({ userId: "u_ann", agentId: "a_1" });
        expect(store.get().policies[1]?.enabled).toBe(false);
        expect(store.get().canChange).toBe(true);
    });

    it("keeps a policy of a category it does not know, and leaves out one without any", async () => {
        const { store } = await loaded([
            secretPolicy,
            { ...secretPolicy, id: "p_none", category: undefined },
            { ...secretPolicy, id: "p_weather", category: "weather" },
        ]);
        expect(store.get().policies.map((policy) => policy.id)).toEqual(["p_secrets", "p_weather"]);
    });

    it("says a reader who may not change them cannot", async () => {
        const { store } = await loaded([secretPolicy], { canChange: false });
        expect(store.get().canChange).toBe(false);
    });

    it("reads the list again on policies.changed", async () => {
        const live = connection();
        let listed: readonly unknown[] = [secretPolicy];
        const { store } = await loaded(() => listed, { sync: live.sync });
        expect(live.followed[0]).toEqual(["policies.changed"]);
        listed = [secretPolicy, computePolicy];
        live.event("policies.changed", { policyId: "p_compute" });
        await vi.waitFor(() => expect(store.get().policies).toHaveLength(2));
    });

    it("keeps an unchanged policy's reference across reads", async () => {
        const { store, sent } = await loaded([secretPolicy]);
        const before = store.get().policies[0];
        await store.policyEnabledUpdate("p_secrets", "3", true);
        await vi.waitFor(() =>
            expect(sent.filter((request) => request.path === "v0/policies")).toHaveLength(2),
        );
        expect(store.get().policies[0]).toBe(before);
    });
});

describe("the categories", () => {
    it("reads them in the cluster's order, with what a new policy starts from", async () => {
        const { store } = await loaded([], {
            routes: {
                "GET v0/policies/schema": {
                    kinds: [
                        {
                            kind: "repository",
                            label: "Repositories",
                            description: "Who may push.",
                            example: { mode: "allow" },
                        },
                        { kind: "weather" },
                    ],
                },
            },
        });
        await vi.waitFor(() =>
            expect(store.get().categories).toEqual([
                {
                    category: "repository",
                    label: "Repositories",
                    description: "Who may push.",
                    example: '{\n  "mode": "allow"\n}',
                },
                { category: "weather", label: "weather", description: "", example: null },
            ]),
        );
        expect(store.get().documents).toBe(true);
    });
});

describe("writing a policy", () => {
    it("creates one with its document", async () => {
        const { store, sent } = await loaded([]);
        const document = {
            mode: "deny",
            targets: { ids: ["r_web"] },
            rules: [{ actors: "agents", actions: ["force_push"], branches: ["main"] }],
        };
        await store.policyCreate({
            category: "repository",
            description: "No force pushes.",
            document: JSON.stringify(document),
        });
        const posted = sent.find((request) => request.method === "POST");
        expect(posted?.path).toBe("v0/policies");
        expect(posted?.body).toEqual({
            category: "repository",
            description: "No force pushes.",
            document,
        });
        expect(store.get().loading).toBe(false);
    });

    it("sends a document back exactly as the cluster gave it", async () => {
        const document = {
            mode: "deny",
            targets: { all: true, later: { than: ["this client"] } },
            rules: [{ actors: "automata", personal: true, not: [{ kinds: ["policy"] }] }],
        };
        const { store, sent } = await loaded([{ ...computePolicy, document }]);
        const policy = store.get().policies[0];
        if (!policy?.document) throw new Error("expected a document");
        await store.policyUpdate(policy.id, policy.version, {
            description: policy.description,
            document: policy.document,
        });
        const put = sent.find((request) => request.method === "PUT");
        expect(put?.body).toEqual({
            description: computePolicy.description,
            document,
            version: "1",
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
                category: "repository",
                description: "Bad rules.",
                document: '{ "rules": [{ "actions": ["merge"] }] }',
            }),
        ).rejects.toThrow('rules[0].actions: "merge" is not an action');
    });

    it("asks for a reload when the version is stale", async () => {
        const { store } = await loaded([secretPolicy], {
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
                description: "Only Infra.",
                document: "{}",
            }),
        ).rejects.toThrow(/Reload it/u);
    });

    it("turns one on and off at its version", async () => {
        const { store, sent } = await loaded([secretPolicy]);
        await store.policyEnabledUpdate("p_secrets", "3", false);
        const put = sent.find((request) => request.path === "v0/policies/p_secrets/enabled");
        expect(put?.method).toBe("PUT");
        expect(put?.body).toEqual({ enabled: false, version: "3" });
    });

    it("deletes one with its version as If-Match", async () => {
        const { store, sent } = await loaded([secretPolicy]);
        await store.policyDelete("p_secrets", "3");
        const deleted = sent.find((request) => request.method === "DELETE");
        expect(deleted?.path).toBe("v0/policies/p_secrets");
        expect(deleted?.headers).toEqual({ "if-match": "3" });
    });

    it("counts one already gone as deleted", async () => {
        const { store } = await loaded([secretPolicy], {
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

    it("shows a change the policy rules refuse in the server's words", async () => {
        const refusal = new HappyCloudRequestRefusal(
            "The server's policies do not let you change the policies of computers.",
            "forbidden",
            403,
            undefined,
        );
        const { store } = await loaded([secretPolicy], {
            routes: { "PUT v0/policies/p_secrets/enabled": refusal },
        });
        await expect(store.policyEnabledUpdate("p_secrets", "3", false)).rejects.toThrow(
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

    it("finds the policies a listing names, in its order", () => {
        const own: HappyAgentPolicy = {
            id: "own",
            category: "compute",
            description: "",
            mode: "deny",
            document: null,
            enabled: true,
            ignoredReason: null,
            version: "1",
            createdBy: null,
            updatedBy: null,
            createdAt: 0,
            updatedAt: 0,
        };
        const all: HappyAgentPolicy = { ...own, id: "all" };
        const other: HappyAgentPolicy = { ...own, id: "other" };
        expect(
            happyAgentPoliciesNamed([own, other, all], ["all", "gone", "own"]).map(
                (policy) => policy.id,
            ),
        ).toEqual(["all", "own"]);
    });
});
