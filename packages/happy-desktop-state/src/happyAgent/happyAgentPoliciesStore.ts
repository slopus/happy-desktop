import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import {
    happyAgentPolicyApplicableRead,
    happyAgentPolicyDocumentParse,
    happyAgentPolicyDocumentRead,
    happyAgentPolicyRead,
    type HappyAgentPolicy,
    type HappyAgentPolicyApplicable,
    type HappyAgentPolicyCategory,
    type HappyAgentPolicyCategoryInfo,
    type HappyAgentPolicyDocument,
    type HappyAgentPolicyOutcome,
    type HappyAgentPolicyTool,
} from "./happyAgentPolicies.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/** A new policy; the document is sent as it was written. */
export interface HappyAgentPolicyCreateInput {
    readonly category: HappyAgentPolicyCategory;
    readonly description: string;
    readonly document: HappyAgentPolicyDocument;
}

/** What an edit replaces; the category cannot change. */
export interface HappyAgentPolicyUpdateInput {
    readonly description: string;
    readonly document: HappyAgentPolicyDocument;
}

/**
 * Which policies apply to one plugin installation, and what calling one of its
 * tools comes to, both as the cluster answered.
 */
export interface HappyAgentPolicyCheck {
    readonly installationId: string;
    /** What the installation is called, as whoever opened the check named it. */
    readonly name: string;
    /** The installation's tools, kept while one of them is read. */
    readonly tools: readonly HappyAgentPolicyTool[];
    /** The tool asked about, or null for the whole installation. */
    readonly tool: string | null;
    /**
     * `unlisted` is a plugin that cannot list its tools at the moment, so
     * nothing can be said of one; it carries the installation's own policies,
     * and is asked again until it can. `refused`
     * carries the cluster's own words.
     */
    readonly answer:
        | { readonly phase: "reading" }
        | {
              readonly phase: "ready";
              readonly policies: readonly HappyAgentPolicyApplicable[];
              /** Empty for the whole installation. */
              readonly outcomes: readonly HappyAgentPolicyOutcome[];
          }
        | {
              readonly phase: "unlisted";
              readonly policies: readonly HappyAgentPolicyApplicable[];
          }
        | { readonly phase: "refused"; readonly message: string };
}

export interface HappyAgentPoliciesSnapshot {
    /** True until the cluster first answers, so "no policies" is never claimed early. */
    readonly loading: boolean;
    /** Why the first read failed. A later successful read clears it. */
    readonly error?: UserError;
    /** Every policy the reader may see, those the cluster ignores last. */
    readonly policies: readonly HappyAgentPolicy[];
    /**
     * Whether the reader may change some policy, as the cluster decides. A
     * change they may not make is refused with the cluster's own words.
     */
    readonly canChange: boolean;
    /**
     * Whether the cluster gives policies as documents: it can then take a
     * written one, and say what applies to a plugin's tool. An older one does
     * neither.
     */
    readonly documents: boolean;
    /**
     * Every category a policy may be of, in the order the cluster lists them.
     * A cluster too old to list them is read for those its policies are of.
     */
    readonly categories: readonly HappyAgentPolicyCategoryInfo[];
    /** The installation being checked, while a page asks. */
    readonly check?: HappyAgentPolicyCheck;
}

/**
 * Happy Cloud's access policies: who may do what on this server, and who may
 * change the policies themselves.
 *
 * The categories are read once while the page is watched. The list, and the
 * check while one is open, are read while the page is watched, again on every
 * `policies.changed`, and after each change this store makes.
 */
export interface HappyAgentPoliciesStore {
    get(): HappyAgentPoliciesSnapshot;
    subscribe(listener: () => void): () => void;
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
    /** Starts reading what applies to one installation into `check`. */
    checkOpen(installationId: string, name: string): void;
    /** Asks about one tool of the installation, or about all of it with null. */
    checkToolSelect(tool: string | null): void;
    checkClose(): void;
    [Symbol.dispose](): void;
}

/**
 * Policy writes stream `policies.changed`; the reader's own permission, which
 * says whether they may change one, and a plugin able to list its tools again
 * have no event of their own.
 */
const POLL_INTERVAL_MS = 10_000;

const EMPTY: HappyAgentPoliciesSnapshot = {
    loading: true,
    policies: [],
    canChange: false,
    documents: false,
    categories: [],
};

const CHECK_READING: HappyAgentPolicyCheck["answer"] = { phase: "reading" };

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

/** The value read before while it says the same, so what is unchanged keeps its reference. */
function same<T>(before: T | undefined, next: T): T {
    return before !== undefined && JSON.stringify(before) === JSON.stringify(next) ? before : next;
}

/** The categories the schema route lists, in its order; one without a name is left out. */
function categoriesRead(value: unknown): readonly HappyAgentPolicyCategoryInfo[] {
    const listed = recordOf(value)?.kinds;
    return (Array.isArray(listed) ? listed : []).flatMap((entry: unknown) => {
        const info = recordOf(entry);
        const category = textOrNull(info?.kind);
        return category === null
            ? []
            : [
                  {
                      category,
                      label: textOrNull(info?.label) ?? category,
                      description: textOrNull(info?.description) ?? "",
                      example: happyAgentPolicyDocumentRead(info?.example),
                  },
              ];
    });
}

/**
 * The categories a cluster too old to list them is read for: those its
 * policies are of, in the order they first appear, each named by itself.
 */
function categoriesListed(
    policies: readonly HappyAgentPolicy[],
): readonly HappyAgentPolicyCategoryInfo[] {
    return [...new Set(policies.map((policy) => policy.category))].map((category) => ({
        category,
        label: category,
        description: "",
        example: null,
    }));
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
    /** The check's read in flight, so a newer question supersedes an older answer. */
    let checkReading: AbortController | undefined;
    /**
     * Where the categories come from: not read yet this watch, being read, the
     * cluster's list, or the listed policies for a cluster too old to list them.
     */
    let categoriesSource: "unread" | "reading" | "cluster" | "policies" = "unread";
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
     * Reads every category a policy may be of, once per watch. A cluster too
     * old to list them refuses the read; its categories are then those its
     * policies are of. Any other failure is tried again on the next list read.
     */
    const categoriesLoad = (): void => {
        if (disposed || categoriesSource !== "unread") return;
        categoriesSource = "reading";
        void deps.request("GET", "v0/policies/schema").then(
            (answer) => {
                if (disposed || categoriesSource !== "reading") return;
                categoriesSource = "cluster";
                const categories = categoriesRead(answer);
                store.setState(
                    {
                        categories,
                        documents: categories.some((info) => info.example !== null),
                    },
                    false,
                );
            },
            (error: unknown) => {
                if (disposed || categoriesSource !== "reading") return;
                if (!(error instanceof HappyCloudRequestRefusal && error.status === 400)) {
                    categoriesSource = "unread";
                    return;
                }
                categoriesSource = "policies";
                store.setState({ categories: categoriesListed(store.getState().policies) }, false);
            },
        );
    };

    /** Reads what applies to the installation or tool being checked. */
    const checkLoad = (): void => {
        const asked = store.getState().check;
        if (disposed || !asked) return;
        checkReading?.abort();
        const active = new AbortController();
        checkReading = active;
        const read = async (tool: string | null) =>
            happyAgentPolicyApplicableRead(
                await deps.request(
                    "GET",
                    `v0/policies/applicable?${[
                        "kind=plugin",
                        `id=${encodeURIComponent(asked.installationId)}`,
                        ...(tool === null ? [] : [`tool=${encodeURIComponent(tool)}`]),
                    ].join("&")}`,
                    undefined,
                    undefined,
                    active.signal,
                ),
            );
        const settle = (part: Partial<HappyAgentPolicyCheck>): void => {
            checkReading = undefined;
            const current = store.getState().check;
            if (!current) return;
            const next = same(current, { ...current, ...part });
            if (next !== current) store.setState({ check: next }, false);
        };
        const unavailable = (error: unknown): boolean =>
            error instanceof HappyCloudRequestRefusal && error.code === "provider_unavailable";
        const answered = async (): Promise<Partial<HappyAgentPolicyCheck>> => {
            try {
                const { tools, policies, outcomes } = await read(asked.tool);
                return { tools, answer: { phase: "ready", policies, outcomes } };
            } catch (error) {
                if (asked.tool === null || !unavailable(error)) throw error;
                // The installation's own policies are known without its tools.
                const { policies } = await read(null);
                return { answer: { phase: "unlisted", policies } };
            }
        };
        void answered().then(
            (part) => {
                if (!disposed && !active.signal.aborted) settle(part);
            },
            (error: unknown) => {
                if (disposed || active.signal.aborted) return;
                // A read that merely failed leaves the last answer, and is tried again.
                const phase = store.getState().check?.answer.phase;
                if (
                    !(error instanceof HappyCloudRequestRefusal && error.status < 500) &&
                    (phase === "ready" || phase === "unlisted")
                ) {
                    checkReading = undefined;
                    return;
                }
                settle({
                    answer: { phase: "refused", message: happyAgentUserError(error).message },
                });
            },
        );
    };

    const checkClear = (): void => {
        checkReading?.abort();
        checkReading = undefined;
        const { check, ...rest } = store.getState();
        if (check) store.setState(rest, true);
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        timerCancel();
        reading = true;
        categoriesLoad();
        checkLoad();
        void deps.request("GET", "v0/policies").then(
            (answer) => {
                reading = false;
                if (disposed) return;
                const listed = recordOf(answer);
                const policies = [listed?.policies, listed?.ignored]
                    .flatMap((entries): readonly unknown[] =>
                        Array.isArray(entries) ? entries : [],
                    )
                    .flatMap((entry) => {
                        const read = happyAgentPolicyRead(entry);
                        return read ? [read] : [];
                    });
                const current = store.getState();
                const { error: _cleared, ...rest } = current;
                store.setState(
                    {
                        ...rest,
                        loading: false,
                        canChange: listed?.canChange === true,
                        ...(categoriesSource === "policies"
                            ? { categories: same(current.categories, categoriesListed(policies)) }
                            : {}),
                        policies: referencesPreserve(
                            current.policies,
                            policies.map((policy) =>
                                same(
                                    current.policies.find(
                                        (candidate) => candidate.id === policy.id,
                                    ),
                                    policy,
                                ),
                            ),
                        ),
                    },
                    true,
                );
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
        if (categoriesSource === "reading") categoriesSource = "unread";
        checkClear();
    };

    /** Runs one change, then reads the list again whatever its outcome. */
    const mutate = async (run: () => Promise<void>): Promise<void> => {
        if (disposed) throw new UserError(t().desktop.policies.unavailable);
        try {
            await run();
        } finally {
            load();
        }
    };

    /** The cluster's refusal as it worded it; a stale version asks for a reload. */
    const refusal = (error: unknown): UserError => {
        if (error instanceof HappyCloudRequestRefusal && error.status === 409)
            return new UserError(t().desktop.policies.stale, "stale", error);
        return happyAgentUserError(error);
    };

    /** The object a written document holds; text that is no JSON object is never sent. */
    const documentSend = (text: HappyAgentPolicyDocument): Readonly<Record<string, unknown>> => {
        const document = happyAgentPolicyDocumentParse(text);
        if (!document) throw new UserError(t().settingsAccess.policyEditor.jsonInvalid);
        return document;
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
        policyCreate: (input) =>
            mutate(async () => {
                try {
                    await deps.request("POST", "v0/policies", {
                        category: input.category,
                        description: input.description,
                        document: documentSend(input.document),
                    });
                } catch (error) {
                    throw refusal(error);
                }
            }),
        policyUpdate: (policyId, version, input) =>
            mutate(async () => {
                try {
                    await deps.request("PUT", path(policyId), {
                        description: input.description,
                        document: documentSend(input.document),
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
        checkOpen(installationId, name) {
            if (disposed) return;
            store.setState(
                { check: { installationId, name, tools: [], tool: null, answer: CHECK_READING } },
                false,
            );
            checkLoad();
        },
        checkToolSelect(tool) {
            const check = store.getState().check;
            if (disposed || !check || check.tool === tool) return;
            store.setState({ check: { ...check, tool, answer: CHECK_READING } }, false);
            checkLoad();
        },
        checkClose() {
            if (!disposed) checkClear();
        },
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
    documents: false,
    categories: [],
};

/** A settled stand-in where no Happy Cloud policies are shown. */
export const happyAgentPoliciesStoreNoop: HappyAgentPoliciesStore = {
    get: () => UNAVAILABLE,
    subscribe: () => () => undefined,
    policyCreate: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    policyUpdate: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    policyEnabledUpdate: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    policyDelete: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    checkOpen: () => undefined,
    checkToolSelect: () => undefined,
    checkClose: () => undefined,
    [Symbol.dispose]: () => undefined,
};
