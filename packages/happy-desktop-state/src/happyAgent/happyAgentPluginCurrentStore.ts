import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { deepEqual } from "./happyAgentSupport.js";
import { happyAgentWatchedReadCreate } from "./happyAgentWatchedRead.js";

/** What an installation is set up with now, as far as its server tells. */
export interface HappyAgentPluginCurrentSnapshot {
    /** True until the server first answers, so a form is never saved over values still unknown. */
    readonly loading: boolean;
    /** The endpoint secret in use, by field key. */
    readonly endpoints: ReadonlyMap<string, string>;
    /** Its own sign-in method's plain text, by field key; never a secret. */
    readonly values: ReadonlyMap<string, string>;
}

/** Fills in the form that sets one installation up again. Read while the form watches it. */
export interface HappyAgentPluginCurrentStore {
    get(): HappyAgentPluginCurrentSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads it again, as after a change to the installation. */
    currentRead(): void;
    [Symbol.dispose](): void;
}

const LOADING: HappyAgentPluginCurrentSnapshot = {
    loading: true,
    endpoints: new Map(),
    values: new Map(),
};
const NOTHING: HappyAgentPluginCurrentSnapshot = { ...LOADING, loading: false };
const CURRENT_EVENTS = ["plugins.changed"] as const;

/** A record of texts as a map, without anything else in it. */
function textsRead(value: unknown): ReadonlyMap<string, string> {
    return new Map(
        Object.entries(typeof value === "object" && value !== null ? value : {}).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
    );
}

export function happyAgentPluginCurrentStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    readonly installationId: string;
}): HappyAgentPluginCurrentStore {
    const watched = happyAgentWatchedReadCreate<HappyAgentPluginCurrentSnapshot>({
        initial: LOADING,
        sync: deps.sync,
        events: CURRENT_EVENTS,
        async read(signal, before) {
            const answer = (await deps.request(
                "GET",
                `v0/plugins/installations/${encodeURIComponent(deps.installationId)}`,
                undefined,
                undefined,
                signal,
            )) as { readonly endpoints?: unknown; readonly values?: unknown } | null | undefined;
            const endpoints = textsRead(answer?.endpoints);
            const values = textsRead(answer?.values);
            return !before.loading &&
                deepEqual([...before.endpoints], [...endpoints]) &&
                deepEqual([...before.values], [...values])
                ? before
                : { loading: false, endpoints, values };
        },
        // Nothing to fill in is never a reason to refuse the form.
        failed: (_error, before) => (before.loading ? NOTHING : before),
    });
    return {
        get: watched.get,
        subscribe: watched.subscribe,
        currentRead: watched.read,
        [Symbol.dispose]: watched[Symbol.dispose],
    };
}

/** For a connection whose plugins have nothing to fill in. */
export const happyAgentPluginCurrentStoreNone: HappyAgentPluginCurrentStore = {
    get: () => NOTHING,
    subscribe: () => () => undefined,
    currentRead: () => undefined,
    [Symbol.dispose]: () => undefined,
};
