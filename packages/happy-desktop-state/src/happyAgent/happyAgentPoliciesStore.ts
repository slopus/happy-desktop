import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import {
    happyAgentPolicyRead,
    happyAgentPolicyRuleJson,
    type HappyAgentPolicy,
    type HappyAgentPolicyBody,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyKindInfo,
    type HappyAgentPolicyMode,
    type HappyAgentPolicySchema,
    type HappyAgentPolicyTargets,
} from "./happyAgentPolicies.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";

/** One object a policy may target, as the editor offers it. */
export interface HappyAgentPolicyObject {
    readonly id: string;
    /** Its name, or its ID where the cluster names none. */
    readonly name: string;
}

/**
 * The names a memory policy's rules may pick from: the classes and predicates
 * the reader may see. Absent until asked for with `memoryNamesLoad`.
 */
export type HappyAgentPolicyMemoryNames =
    | { readonly phase: "loading" }
    | {
          readonly phase: "ready";
          /** Class names, such as `Person`, in name order. */
          readonly classes: readonly string[];
          /** Predicate names, such as `crm/salary`, in name order. */
          readonly predicates: readonly string[];
      }
    /** The reader may not read memory: a policy refused it, in these words. */
    | { readonly phase: "refused"; readonly message: string }
    /** Memory could not be read here; the rules take typed patterns alone. */
    | { readonly phase: "unavailable" };

/** A new policy: its targets and mode, its description, and its decision. */
export interface HappyAgentPolicyCreateInput {
    readonly targets: HappyAgentPolicyTargets;
    readonly mode: HappyAgentPolicyMode;
    readonly description: string;
    readonly body: HappyAgentPolicyBody;
    readonly enabled?: boolean;
}

/** What an edit replaces; the kind and the format cannot change. */
export interface HappyAgentPolicyUpdateInput {
    readonly targets: HappyAgentPolicyTargets;
    readonly mode: HappyAgentPolicyMode;
    readonly description: string;
    readonly body: HappyAgentPolicyBody;
}

export interface HappyAgentPoliciesSnapshot {
    /** True until the cluster first answers, so "no policies" is never claimed early. */
    readonly loading: boolean;
    /** Why the first read failed. A later successful read clears it. */
    readonly error?: UserError;
    /** Every policy the reader may see, newest change first. */
    readonly policies: readonly HappyAgentPolicy[];
    /**
     * Whether the reader may change some policy, as the `policy` kind's rules
     * decide: an owner in person always, anyone else as those rules let them.
     * A change they may not make is refused with the server's own words.
     */
    readonly canChange: boolean;
    /**
     * Every kind a policy may be on, in the order the cluster lists them. A
     * cluster too old to list them is read for the kinds its policies are on.
     */
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    /** What each kind lets a policy say, for the kinds asked for with `schemaLoad`. */
    readonly schemas: ReadonlyMap<HappyAgentPolicyKind, HappyAgentPolicySchema>;
    /**
     * The objects of each kind asked for with `objectsLoad`, and of each kind
     * the listed policies target, so a policy's targets are named and the
     * editor can offer them. A kind not read yet is absent.
     */
    readonly objects: ReadonlyMap<HappyAgentPolicyKind, readonly HappyAgentPolicyObject[]>;
    /**
     * The name of a targeted object, by its ID, across every kind read. An
     * object whose name is not known is shown by its ID.
     */
    readonly targetNames: ReadonlyMap<string, string>;
    /** What a memory policy's rules may name, once asked for. */
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
}

/**
 * Settings › Policies on Happy Cloud: who may do what with every kind of
 * object the cluster names, and who may change the policies themselves.
 *
 * The kinds are read once while the page is watched. The list is read while the page is watched, again on every
 * `policies.changed`, and after each change this store makes.
 */
export interface HappyAgentPoliciesStore {
    get(): HappyAgentPoliciesSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reads one kind's actions, conditions, teams and code stub into
     * `schemas`, for the editor. Read once per kind; a failed read is tried
     * again on the next ask.
     */
    schemaLoad(kind: HappyAgentPolicyKind): void;
    /**
     * Reads one kind's objects into `objects`, for naming targets and picking
     * them in the editor. Read once per kind while the page is watched.
     */
    objectsLoad(kind: HappyAgentPolicyKind): void;
    /**
     * Reads the class and predicate names the reader may see into
     * `memoryNames`, for the pickers of a memory policy's rules. Read once
     * while the page is watched, and again when the policies change, since
     * they decide what is shown.
     */
    memoryNamesLoad(): void;
    /** Creates one policy; rejects with the cluster's own words, which may be several lines. */
    policyCreate(input: HappyAgentPolicyCreateInput): Promise<void>;
    /**
     * Replaces one policy at `version`, the one the form was opened at. A
     * stale version rejects asking for a reload, and the list is read again.
     */
    policyUpdate(
        policyId: string,
        version: string,
        input: HappyAgentPolicyUpdateInput,
    ): Promise<void>;
    /** Turns one policy on or off at `version`. */
    policyEnabledUpdate(policyId: string, version: string, enabled: boolean): Promise<void>;
    /** Deletes one policy at `version`; one already gone counts as deleted. */
    policyDelete(policyId: string, version: string): Promise<void>;
    [Symbol.dispose](): void;
}

/**
 * Policy writes stream `policies.changed`; the reader's own permission, which
 * says whether they may change one, has no event of its own.
 */
const POLL_INTERVAL_MS = 10_000;

const STALE_MESSAGE =
    "Someone changed this policy while you were editing it. Reload it, then make your change again.";

const EMPTY: HappyAgentPoliciesSnapshot = {
    loading: true,
    policies: [],
    canChange: false,
    kinds: [],
    schemas: new Map(),
    objects: new Map(),
    targetNames: new Map(),
};

/** Where the names of a kind's objects are read, and what each entry is named by. */
interface NameRoute {
    readonly path: string;
    readonly list: string;
}

/**
 * Where the kinds whose objects this page can list are listed; a kind read
 * from several routes lists them together. Any other kind's objects are
 * named by their IDs.
 */
const NAME_ROUTES: Readonly<Partial<Record<HappyAgentPolicyKind, readonly NameRoute[]>>> = {
    compute: [{ path: "v0/computers", list: "computers" }],
    repository: [{ path: "v0/repositories", list: "repositories" }],
    plugin: [{ path: "v0/plugins/installations", list: "installations" }],
    secret: [{ path: "v0/cluster/secrets", list: "secrets" }],
    tunnel: [{ path: "v0/tunnels", list: "tunnels" }],
    // A task and a bot are both agents, named by their IDs in one namespace.
    agent: [
        { path: "v0/tasks", list: "tasks" },
        { path: "v0/bots", list: "bots" },
    ],
};

/** Whether this page lists a kind's objects to pick from, rather than taking their IDs. */
export function happyAgentPolicyKindListable(kind: HappyAgentPolicyKind): boolean {
    return (NAME_ROUTES[kind] ?? []).length > 0;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

/** The names of the definitions one list of the memory graph holds, in name order. */
function definitionNames(value: unknown): readonly string[] {
    const names = new Set<string>();
    for (const entry of Array.isArray(value) ? value : []) {
        const name = textOrNull(recordOf(entry)?.name);
        if (name !== null) names.add(name);
    }
    return [...names].sort((left, right) => left.localeCompare(right));
}

function textsOf(value: unknown): readonly string[] {
    return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
}

function kindInfoRead(kind: HappyAgentPolicyKind, value: unknown): HappyAgentPolicyKindInfo {
    const info = recordOf(value);
    return {
        kind,
        label: textOrNull(info?.label) ?? kind,
        description: textOrNull(info?.description) ?? "",
        actions: textsOf(info?.actions),
        conditions: textsOf(info?.conditions),
        onlyId: textOrNull(info?.onlyId),
    };
}

/** The kinds the schema route lists, in its order; one without a name is left out. */
function kindsRead(value: unknown): readonly HappyAgentPolicyKindInfo[] {
    const listed = recordOf(value)?.kinds;
    return (Array.isArray(listed) ? listed : []).flatMap((entry: unknown) => {
        const kind = textOrNull(recordOf(entry)?.kind);
        return kind === null ? [] : [kindInfoRead(kind, entry)];
    });
}

/**
 * The kinds a cluster too old to list them is read for: those its policies
 * are on, in the order they first appear, each named by itself.
 */
function kindsListed(policies: readonly HappyAgentPolicy[]): readonly HappyAgentPolicyKindInfo[] {
    const kinds = [...new Set(policies.map((policy) => policy.targets.kind))];
    return kinds.map((kind) => kindInfoRead(kind, undefined));
}

/** The kinds listed policies are on, the same array while they are the same kinds. */
function kindsKeep(
    current: readonly HappyAgentPolicyKindInfo[],
    policies: readonly HappyAgentPolicy[],
): readonly HappyAgentPolicyKindInfo[] {
    const kinds = kindsListed(policies);
    return JSON.stringify(kinds) === JSON.stringify(current) ? current : kinds;
}

function schemaRead(kind: HappyAgentPolicyKind, value: unknown): HappyAgentPolicySchema {
    const schema = recordOf(value);
    return {
        ...kindInfoRead(kind, schema),
        teams: textsOf(schema?.teams),
        stub: typeof schema?.stub === "string" ? schema.stub : "",
    };
}

/** The body a create or an edit sends: its format's own field, as the cluster takes it. */
function bodySend(body: HappyAgentPolicyBody): Record<string, unknown> {
    return body.format === "code"
        ? { code: body.code }
        : {
              rules: { rules: body.rules.map(happyAgentPolicyRuleJson) },
          };
}

function targetsSend(targets: HappyAgentPolicyTargets): Record<string, unknown> {
    return "all" in targets
        ? { kind: targets.kind, all: true }
        : { kind: targets.kind, ids: [...targets.ids] };
}

export interface HappyAgentPoliciesStoreDeps {
    readonly request: HappyCloudRequest;
    /** Where `policies.changed` arrives, as a hint to read the list again sooner. */
    readonly sync?: HappyAgentSync;
}

export function happyAgentPoliciesStoreCreate(
    deps: HappyAgentPoliciesStoreDeps,
): HappyAgentPoliciesStore {
    const store = createStore<HappyAgentPoliciesSnapshot>()(() => EMPTY);
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let follower: AbortController | undefined;
    /** The kinds whose schema is being read, so one ask does not start two reads. */
    const schemasReading = new Set<HappyAgentPolicyKind>();
    /** The kinds whose objects have been read; each is read once per watch. */
    const objectsRead = new Set<HappyAgentPolicyKind>();
    /**
     * Where the kinds come from: not read yet this watch, being read, the
     * cluster's list, or the listed policies for a cluster too old to list them.
     */
    let kindsSource: "unread" | "reading" | "cluster" | "policies" = "unread";
    /** Whether the memory names were asked for while the page is watched. */
    let memoryNamesAsked = false;
    /** The memory read in flight, so a newer read supersedes an older answer. */
    let memoryNamesReading: AbortController | undefined;
    const path = (policyId: string): string => `v0/policies/${encodeURIComponent(policyId)}`;

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, POLL_INTERVAL_MS);
    };

    const timerCancel = (): void => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
    };

    /**
     * Reads one kind's objects, for naming a policy's targets and offering
     * them in the editor. A kind with no listing here keeps its IDs.
     */
    const objectsLoad = (kind: HappyAgentPolicyKind): void => {
        const routes = NAME_ROUTES[kind] ?? [];
        if (disposed || routes.length === 0 || objectsRead.has(kind)) return;
        objectsRead.add(kind);
        void Promise.all(
            routes.map((route) =>
                deps.request("GET", route.path).then((answer) => {
                    const entries = recordOf(answer)?.[route.list];
                    return Array.isArray(entries) ? entries : [];
                }),
            ),
        ).then(
            (lists) => {
                if (disposed) return;
                const read: HappyAgentPolicyObject[] = [];
                for (const entry of lists.flat()) {
                    const object = recordOf(entry);
                    const id = textOrNull(object?.id);
                    if (id === null || !object) continue;
                    read.push({
                        id,
                        name:
                            textOrNull(object.name) ??
                            textOrNull(object.label) ??
                            textOrNull(object.pluginName) ??
                            textOrNull(object.hostname) ??
                            id,
                    });
                }
                read.sort((left, right) => left.name.localeCompare(right.name));
                const current = store.getState();
                const objects = new Map(current.objects);
                objects.set(kind, read);
                const targetNames = new Map(current.targetNames);
                for (const object of read) targetNames.set(object.id, object.name);
                store.setState({ objects, targetNames }, false);
            },
            () => {
                // A kind that could not be read is asked for again on the next
                // list read or ask; its IDs stand meanwhile.
                objectsRead.delete(kind);
            },
        );
    };

    /**
     * Reads the memory graph for the names of its classes and predicates. The
     * graph is the one read of memory a member has; its other lists are left.
     */
    const memoryNamesRead = (): void => {
        if (disposed) return;
        memoryNamesReading?.abort();
        const active = new AbortController();
        memoryNamesReading = active;
        if (store.getState().memoryNames === undefined)
            store.setState({ memoryNames: { phase: "loading" } }, false);
        void deps.request("GET", "v0/memory/graph", undefined, undefined, active.signal).then(
            (answer) => {
                if (disposed || active.signal.aborted) return;
                memoryNamesReading = undefined;
                const graph = recordOf(answer);
                store.setState(
                    {
                        memoryNames: {
                            phase: "ready",
                            classes: definitionNames(graph?.classes),
                            predicates: definitionNames(graph?.predicates),
                        },
                    },
                    false,
                );
            },
            (error: unknown) => {
                if (disposed || active.signal.aborted) return;
                memoryNamesReading = undefined;
                store.setState(
                    {
                        memoryNames:
                            // A policy's refusal is `forbidden`; an uninstalled
                            // Memory feature is refused with a code of its own.
                            error instanceof HappyCloudRequestRefusal &&
                            error.status === 403 &&
                            error.code === "forbidden"
                                ? { phase: "refused", message: error.message }
                                : { phase: "unavailable" },
                    },
                    false,
                );
            },
        );
    };

    /** Names the targets of every listed policy, by reading each kind once. */
    const targetsName = (policies: readonly HappyAgentPolicy[]): void => {
        for (const kind of new Set(policies.map((policy) => policy.targets.kind)))
            objectsLoad(kind);
    };

    /**
     * Reads every kind a policy may be on, once per watch. A cluster too old
     * to list them refuses the read; its kinds are then those its policies
     * are on. Any other failure is tried again on the next list read.
     */
    const kindsLoad = (): void => {
        if (disposed || kindsSource !== "unread") return;
        kindsSource = "reading";
        void deps.request("GET", "v0/policies/schema").then(
            (answer) => {
                if (disposed || kindsSource !== "reading") return;
                kindsSource = "cluster";
                store.setState({ kinds: kindsRead(answer) }, false);
            },
            (error: unknown) => {
                if (disposed || kindsSource !== "reading") return;
                if (!(error instanceof HappyCloudRequestRefusal && error.status === 400)) {
                    kindsSource = "unread";
                    return;
                }
                kindsSource = "policies";
                store.setState({ kinds: kindsListed(store.getState().policies) }, false);
            },
        );
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        timerCancel();
        reading = true;
        kindsLoad();
        void deps.request("GET", "v0/policies").then(
            (answer) => {
                reading = false;
                if (disposed) return;
                const listed = recordOf(answer)?.policies;
                const policies = (Array.isArray(listed) ? listed : []).flatMap((entry: unknown) => {
                    const read = happyAgentPolicyRead(entry);
                    return read ? [read] : [];
                });
                const current = store.getState();
                const { error: _cleared, ...rest } = current;
                store.setState(
                    {
                        ...rest,
                        loading: false,
                        canChange: recordOf(answer)?.canChange === true,
                        ...(kindsSource === "policies"
                            ? { kinds: kindsKeep(current.kinds, policies) }
                            : {}),
                        policies: referencesPreserve(
                            current.policies,
                            policies.map((policy) => {
                                const before = current.policies.find(
                                    (candidate) => candidate.id === policy.id,
                                );
                                return before && JSON.stringify(before) === JSON.stringify(policy)
                                    ? before
                                    : policy;
                            }),
                        ),
                    },
                    true,
                );
                targetsName(policies);
                settled();
            },
            (error: unknown) => {
                reading = false;
                if (disposed) return;
                if (store.getState().loading)
                    store.setState({ loading: false, error: happyAgentUserError(error) }, false);
                settled();
            },
        );
    }

    function settled(): void {
        if (!readAgain) {
            schedule();
            return;
        }
        readAgain = false;
        load();
    }

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follower || disposed) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["policies.changed"],
            })) {
                if (input.kind !== "update" && input.kind !== "bootstrap") continue;
                load();
                // The policies decide which classes and predicates are shown.
                if (memoryNamesAsked) memoryNamesRead();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        timerCancel();
        objectsRead.clear();
        if (kindsSource === "reading") kindsSource = "unread";
        memoryNamesAsked = false;
        memoryNamesReading?.abort();
        memoryNamesReading = undefined;
    };

    /** Runs one change, then reads the list again whatever its outcome. */
    const mutate = async (run: () => Promise<void>): Promise<void> => {
        if (disposed) throw new UserError("The policies are no longer available.");
        try {
            await run();
        } finally {
            load();
        }
    };

    /** The cluster's refusal as it worded it; a stale version asks for a reload. */
    const refusal = (error: unknown): UserError => {
        if (error instanceof HappyCloudRequestRefusal && error.status === 409)
            return new UserError(STALE_MESSAGE, "stale", error);
        return happyAgentUserError(error);
    };

    const policyForget = (policyId: string): void => {
        const current = store.getState();
        store.setState(
            { policies: current.policies.filter((policy) => policy.id !== policyId) },
            false,
        );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        objectsLoad,
        memoryNamesLoad() {
            if (disposed || memoryNamesAsked) return;
            memoryNamesAsked = true;
            memoryNamesRead();
        },
        schemaLoad(kind) {
            if (disposed || schemasReading.has(kind) || store.getState().schemas.has(kind)) return;
            schemasReading.add(kind);
            void deps
                .request("GET", `v0/policies/schema?kind=${encodeURIComponent(kind)}`)
                .then(
                    (answer) => {
                        if (disposed) return;
                        const schemas = new Map(store.getState().schemas);
                        schemas.set(kind, schemaRead(kind, answer));
                        store.setState({ schemas }, false);
                    },
                    () => undefined,
                )
                .finally(() => schemasReading.delete(kind));
        },
        policyCreate: (input) =>
            mutate(async () => {
                try {
                    await deps.request("POST", "v0/policies", {
                        targets: targetsSend(input.targets),
                        mode: input.mode,
                        description: input.description,
                        ...bodySend(input.body),
                        ...(input.enabled === undefined ? {} : { enabled: input.enabled }),
                    });
                } catch (error) {
                    throw refusal(error);
                }
            }),
        policyUpdate: (policyId, version, input) =>
            mutate(async () => {
                try {
                    await deps.request("PUT", path(policyId), {
                        targets: targetsSend(input.targets),
                        mode: input.mode,
                        description: input.description,
                        ...bodySend(input.body),
                        version,
                    });
                } catch (error) {
                    throw refusal(error);
                }
            }),
        policyEnabledUpdate: (policyId, version, enabled) =>
            mutate(async () => {
                try {
                    await deps.request("PUT", `${path(policyId)}/enabled`, { enabled, version });
                } catch (error) {
                    throw refusal(error);
                }
            }),
        policyDelete: (policyId, version) =>
            mutate(async () => {
                try {
                    await deps.request("DELETE", path(policyId), undefined, {
                        "if-match": version,
                    });
                    policyForget(policyId);
                } catch (error) {
                    // One already gone counts as deleted.
                    if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                        policyForget(policyId);
                        return;
                    }
                    throw refusal(error);
                }
            }),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}

const UNAVAILABLE: HappyAgentPoliciesSnapshot = {
    loading: false,
    policies: [],
    canChange: false,
    kinds: [],
    schemas: new Map(),
    objects: new Map(),
    targetNames: new Map(),
};

/** A settled stand-in where no Happy Cloud policies are shown. */
export const happyAgentPoliciesStoreNoop: HappyAgentPoliciesStore = {
    get: () => UNAVAILABLE,
    subscribe: () => () => undefined,
    schemaLoad: () => undefined,
    objectsLoad: () => undefined,
    memoryNamesLoad: () => undefined,
    policyCreate: () => Promise.reject(new UserError("Happy Cloud is unavailable.")),
    policyUpdate: () => Promise.reject(new UserError("Happy Cloud is unavailable.")),
    policyEnabledUpdate: () => Promise.reject(new UserError("Happy Cloud is unavailable.")),
    policyDelete: () => Promise.reject(new UserError("Happy Cloud is unavailable.")),
    [Symbol.dispose]: () => undefined,
};
