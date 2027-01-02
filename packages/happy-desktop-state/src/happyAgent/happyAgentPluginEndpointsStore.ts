import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import type { HappyAgentPluginOwner } from "./happyAgentPluginsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { happyAgentWatchedReadCreate } from "./happyAgentWatchedRead.js";

/**
 * Why an endpoint can't be picked: the reader's own secret for the team's
 * installation, a secret for more than one host, or a route whose tunnel is
 * gone. `other` is a reason this app does not know yet.
 */
export type HappyAgentPluginEndpointReason =
    | "personal"
    | "severalHosts"
    | "tunnelRemoved"
    | "other";

/** An endpoint secret or a Happy tunnel's route a plugin may connect through. */
export interface HappyAgentPluginEndpoint {
    /** What a form submits. It names nothing to a person, so it is never shown. */
    readonly secretId: string;
    readonly name: string;
    /** A DNS name, or a pattern such as `*.example.com` where it covers several. */
    readonly host: string;
    readonly port: number;
    readonly owner: HappyAgentPluginOwner;
    /** The Happy tunnel it goes through; null when it is reached directly, or its tunnel is gone. */
    readonly tunnel: {
        readonly id: string;
        readonly name: string;
        readonly online: boolean;
    } | null;
    /** Null when it can be picked. */
    readonly unusable: HappyAgentPluginEndpointReason | null;
}

/** The endpoints one plugin form may be filled in with. */
export type HappyAgentPluginEndpointsSnapshot =
    | { readonly status: "loading" }
    /** A server that lists no endpoints: the form asks for the host in words. */
    | { readonly status: "unsupported" }
    | { readonly status: "failed"; readonly error: UserError }
    /** Those that can be picked first, then by name. */
    | { readonly status: "ready"; readonly endpoints: readonly HappyAgentPluginEndpoint[] };

/**
 * The endpoints to pick from in a plugin's form. Read while the form watches
 * it, and again on every event that changes them.
 */
export interface HappyAgentPluginEndpointsStore {
    get(): HappyAgentPluginEndpointsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reads the list again, as opening the picker does: a policy's change
     * announces nothing. After a failure it says it is loading again.
     */
    endpointsRead(): void;
    [Symbol.dispose](): void;
}

const LOADING: HappyAgentPluginEndpointsSnapshot = { status: "loading" };
const UNSUPPORTED: HappyAgentPluginEndpointsSnapshot = { status: "unsupported" };

/** Each is a hint answered by one read. */
const ENDPOINT_EVENTS = [
    "tunnels.changed",
    "cluster_secrets.changed",
    "cluster_secret.created",
    "cluster_secret.updated",
    "cluster_secret.attached",
    "cluster_secret.detached",
    "cluster_secret.removed",
] as const;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

function reasonRead(value: unknown): HappyAgentPluginEndpointReason {
    switch (value) {
        case "personal":
            return "personal";
        case "several_hosts":
            return "severalHosts";
        case "tunnel_removed":
            return "tunnelRemoved";
        default:
            return "other";
    }
}

function endpointRead(value: unknown): readonly HappyAgentPluginEndpoint[] {
    const option = recordOf(value);
    const secretId = textOf(option?.secretId);
    const host = textOf(option?.host);
    if (!option || secretId === undefined || host === undefined) return [];
    const tunnel = recordOf(option.tunnel);
    const tunnelId = textOf(tunnel?.id);
    return [
        {
            secretId,
            name: textOf(option.name) ?? host,
            host,
            port: typeof option.port === "number" ? option.port : 443,
            owner: option.owner === "me" ? "me" : "team",
            tunnel:
                tunnel && tunnelId !== undefined
                    ? {
                          id: tunnelId,
                          name: textOf(tunnel.name) ?? "",
                          online: tunnel.online === true,
                      }
                    : null,
            unusable: option.usable === true ? null : reasonRead(option.reason),
        },
    ];
}

export function happyAgentPluginEndpointsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    /** Whose installation the form sets up. */
    readonly owner: HappyAgentPluginOwner;
}): HappyAgentPluginEndpointsStore {
    const watched = happyAgentWatchedReadCreate<HappyAgentPluginEndpointsSnapshot>({
        initial: LOADING,
        sync: deps.sync,
        events: ENDPOINT_EVENTS,
        async read(signal, before) {
            const answer = await deps.request(
                "GET",
                `v0/plugins/endpoint-options?owner=${deps.owner}`,
                undefined,
                undefined,
                signal,
            );
            const options = recordOf(answer)?.options;
            const read = Array.isArray(options) ? options.flatMap(endpointRead) : [];
            if (before.status !== "ready") return { status: "ready", endpoints: read };
            const endpoints = referencesPreserve(before.endpoints, read);
            return endpoints === before.endpoints ? before : { status: "ready", endpoints };
        },
        failed(error, before) {
            if (error instanceof HappyCloudRequestRefusal && error.status === 404)
                return UNSUPPORTED;
            // A list already read stays, and is read again.
            return before.status === "ready"
                ? before
                : { status: "failed", error: happyAgentUserError(error) };
        },
    });
    return {
        get: watched.get,
        subscribe: watched.subscribe,
        endpointsRead() {
            if (watched.get().status === "failed") watched.set(LOADING);
            watched.read();
        },
        [Symbol.dispose]: watched[Symbol.dispose],
    };
}

/** For a connection that lists no endpoints: a form asks for the host in words. */
export const happyAgentPluginEndpointsStoreNone: HappyAgentPluginEndpointsStore = {
    get: () => UNSUPPORTED,
    subscribe: () => () => undefined,
    endpointsRead: () => undefined,
    [Symbol.dispose]: () => undefined,
};
