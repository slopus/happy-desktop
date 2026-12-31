import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import {
    happyAgentClusterSecretOwnersRead,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretUse,
} from "./happyAgentClusterSecretsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import {
    happyAgentTunnelAddressParse,
    happyAgentTunnelUpstreamRead,
    type HappyAgentTunnelStatus,
    type HappyAgentTunnelUpstream,
} from "./happyAgentTunnelAddress.js";
import { t } from "happy-desktop-i18n";

/** Whether the reader may add a tunnel, or only see the tunnels shown to them. */
export type HappyAgentTunnelsAccess = "manage" | "view";

/** What the tunnel policies let the reader do with one tunnel. */
export interface HappyAgentTunnelAccess {
    /** Rename and revoke it, and add and remove its routes. */
    readonly manage: boolean;
    /** Reach its routes. */
    readonly use: boolean;
}

/** What the tunnel machine last said about itself. */
export interface HappyAgentTunnelInfo {
    readonly installationId: string;
    readonly name: string;
    readonly hostname: string;
    readonly os: string;
    readonly arch: string;
    /** The `happy-tunnel` version it runs. */
    readonly version: string;
    /** The machine's own allow rules, such as `127.0.0.1` or `10.0.0.0/8:443`. */
    readonly allow: readonly string[];
    /** When it said so, in milliseconds. */
    readonly collectedAt: number;
}

/**
 * One HTTP service a tunnel exposes: an endpoint secret whose requests the
 * egress proxy sends through the tunnel to `upstream`.
 */
export interface HappyAgentTunnelRoute {
    /** The endpoint secret the route is, in Settings › Secrets. */
    readonly secretId: string;
    readonly name: string;
    /** The exact DNS name agents' commands use. */
    readonly host: string;
    readonly upstream: HappyAgentTunnelUpstream;
    /** Whether the proxy adds a header credential, or sends requests as they are. */
    readonly credential: boolean;
    /** What may go through it; null on a server from before models could. */
    readonly uses: readonly HappyAgentClusterSecretUse[] | null;
    /** Whose it is; null where the server doesn't say. */
    readonly owner: HappyAgentClusterSecretOwner | null;
    /** What a change sends back as `If-Match`; null where the server doesn't say. */
    readonly version: string | null;
    readonly access: {
        readonly use: boolean;
        /** Change it, such as whether models may use it. */
        readonly manage: boolean;
    };
}

/** Whether custom model providers may go through a route. */
export function happyAgentTunnelRouteModels(route: HappyAgentTunnelRoute): boolean {
    return route.uses?.includes("inference") === true;
}

export interface HappyAgentTunnel {
    readonly id: string;
    readonly name: string;
    readonly status: HappyAgentTunnelStatus;
    /** Null until the tunnel machine first reports. */
    readonly info: HappyAgentTunnelInfo | null;
    /** In milliseconds; null before it ever connected. */
    readonly lastSeenAt: number | null;
    readonly createdAt: number;
    readonly createdBy: { readonly userId: string; readonly name: string | null };
    readonly access: HappyAgentTunnelAccess;
    readonly routes: readonly HappyAgentTunnelRoute[];
}

/** The one-time command a new tunnel machine joins with. */
export interface HappyAgentTunnelJoin {
    /** Names the command, to ask which tunnel it made; null on a server from before that. */
    readonly id: string | null;
    /** The full shell line to paste on a Linux or macOS tunnel machine. */
    readonly command: string;
    /** The PowerShell line for a Windows tunnel machine; null when the server sent none. */
    readonly windowsCommand: string | null;
    /** When the token stops working, in milliseconds. */
    readonly expiresAt: number;
}

/** A tunnel as adding one shows it, for the reader to know it by. */
export interface HappyAgentTunnelJoined {
    readonly tunnelId: string;
    readonly name: string;
    /** Its machine; null until it reports. */
    readonly hostname: string | null;
}

/** What is known of the tunnel a join command makes. */
export type HappyAgentTunnelJoinMatch =
    | { readonly state: "waiting" }
    /** Connected, and the one the command made: the server said so, or the reader did. */
    | { readonly state: "online"; readonly tunnel: HappyAgentTunnelJoined }
    /**
     * New tunnels of the reader's own on a server that can't say which one the
     * command made: the reader says, even of a single one.
     */
    | { readonly state: "asking"; readonly tunnels: readonly HappyAgentTunnelJoined[] }
    /** The command was used, and the reader can't see its tunnel, or it was removed. */
    | { readonly state: "hidden" }
    /** Nobody can say which tunnel it made: the reader finds it in the list. */
    | { readonly state: "unknown" }
    | { readonly state: "expired" };

/** Adding a tunnel, while its dialog is open. */
export type HappyAgentTunnelAdd =
    | { readonly step: "naming" | "creating"; readonly name: string }
    | { readonly step: "failed"; readonly name: string; readonly error: UserError }
    /**
     * Shown once; closing the dialog forgets it. `known` are the tunnels listed
     * when the command arrived, none of which it made.
     */
    | {
          readonly step: "shown";
          readonly name: string;
          readonly join: HappyAgentTunnelJoin;
          readonly known: ReadonlySet<string>;
          readonly match: HappyAgentTunnelJoinMatch;
      };

/** Renaming a tunnel, while its dialog is open. */
export type HappyAgentTunnelRename =
    | {
          readonly step: "editing" | "saving";
          readonly tunnelId: string;
          readonly name: string;
      }
    | {
          readonly step: "failed";
          readonly tunnelId: string;
          readonly name: string;
          readonly error: UserError;
      };

/**
 * Revoking a tunnel, from its confirmation until the server answers. It keeps
 * the tunnel's name, since the tunnel may leave the list while the request runs.
 */
export type HappyAgentTunnelRemoval =
    | { readonly step: "confirming" | "removing"; readonly tunnelId: string; readonly name: string }
    | {
          readonly step: "failed";
          readonly tunnelId: string;
          readonly name: string;
          readonly error: UserError;
      };

/** A new route as typed. The header value stays here and in the request that sends it. */
export interface HappyAgentTunnelRouteDraft {
    readonly name: string;
    /** The DNS name agents use. */
    readonly host: string;
    /** `http(s)://host:port`, as the tunnel machine reaches the service. */
    readonly upstream: string;
    /** Whether the proxy adds a header credential. */
    readonly credential: boolean;
    readonly headerName: string;
    readonly headerPrefix: string;
    readonly headerValue: string;
    /** Who may use it: the server's catalog, or the reader's own. */
    readonly owner: HappyAgentClusterSecretOwner;
}

/**
 * Adding a route to one tunnel. `mutationId` names this draft's create, and is
 * sent again by every retry until the draft changes, so a create that went
 * through without its answer arriving is not made twice.
 */
export type HappyAgentTunnelRouteAdd =
    | {
          readonly step: "editing" | "creating";
          readonly tunnelId: string;
          readonly draft: HappyAgentTunnelRouteDraft;
          readonly mutationId: string;
      }
    | {
          readonly step: "failed";
          readonly tunnelId: string;
          readonly draft: HappyAgentTunnelRouteDraft;
          readonly mutationId: string;
          readonly error: UserError;
      };

/** A model server's endpoint as typed. The key stays here and in the request that sends it. */
export interface HappyAgentTunnelModelRouteDraft {
    readonly name: string;
    /** Where the tunnel machine reaches the server; a path typed with it is the provider's. */
    readonly address: string;
    /** Sent as a bearer token; empty for a server that takes none. */
    readonly key: string;
}

/** Adding an endpoint only models may use, from the custom provider dialog. */
export type HappyAgentTunnelModelRouteAdd = {
    readonly tunnelId: string;
    readonly owner: HappyAgentClusterSecretOwner;
    readonly draft: HappyAgentTunnelModelRouteDraft;
    /** Names this draft's create, as `HappyAgentTunnelRouteAdd` does. */
    readonly mutationId: string;
} & (
    | { readonly step: "editing" | "creating" }
    | { readonly step: "failed"; readonly error: UserError }
);

/** Letting models use a route, or no longer, until the server answers. */
export type HappyAgentTunnelRouteModelsChange =
    | { readonly step: "saving"; readonly secretId: string }
    | { readonly step: "failed"; readonly secretId: string; readonly error: UserError };

/** Removing a route, which deletes its endpoint secret. */
export type HappyAgentTunnelRouteRemoval =
    | {
          readonly step: "confirming" | "removing";
          readonly tunnelId: string;
          readonly secretId: string;
          readonly name: string;
          readonly mutationId: string;
      }
    | {
          readonly step: "failed";
          readonly tunnelId: string;
          readonly secretId: string;
          readonly name: string;
          readonly mutationId: string;
          readonly error: UserError;
      };

export interface HappyAgentTunnelsSnapshot {
    /** True until the first answer, so "no tunnels" is never claimed early. */
    readonly loading: boolean;
    /** Whether the reader may add a tunnel; each tunnel carries its own access. */
    readonly access: HappyAgentTunnelsAccess;
    /** Online first, then by name; a tunnel the policies hide is left out. */
    readonly tunnels: readonly HappyAgentTunnel[];
    /** Who the reader may create a route's secret for; empty when they may create none. */
    readonly routeOwners: readonly HappyAgentClusterSecretOwner[];
    readonly tunnelAdd?: HappyAgentTunnelAdd;
    readonly tunnelRename?: HappyAgentTunnelRename;
    readonly tunnelRemoval?: HappyAgentTunnelRemoval;
    readonly routeAdd?: HappyAgentTunnelRouteAdd;
    readonly routeRemoval?: HappyAgentTunnelRouteRemoval;
    readonly modelRouteAdd?: HappyAgentTunnelModelRouteAdd;
    readonly routeModelsChange?: HappyAgentTunnelRouteModelsChange;
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    /** Why the first read failed; a later successful read clears it. */
    readonly error?: UserError;
}

/**
 * Settings › Tunnels on Happy Cloud: the `happy-tunnel` machines that dial out
 * to the server from inside other networks, and the routes each exposes as
 * endpoint secrets. Read while watched, again on `tunnels.changed` and
 * `cluster_secrets.changed`, and after every change this store makes.
 */
export interface HappyAgentTunnelsStore {
    get(): HappyAgentTunnelsSnapshot;
    subscribe(listener: () => void): () => void;
    tunnelAddOpen(): void;
    tunnelAddClose(): void;
    tunnelAddNameUpdate(value: string): void;
    /** Mints the one-time join command for a new tunnel, or another for one that expired. */
    joinTokenCreate(): void;
    /** The reader says which of the tunnels asked about the command made. */
    tunnelJoinedConfirm(tunnelId: string): void;
    tunnelRenameOpen(tunnelId: string): void;
    tunnelRenameClose(): void;
    tunnelRenameNameUpdate(value: string): void;
    /** Saves the open rename. */
    tunnelRename(): void;
    /** Asks to confirm revoking a tunnel. */
    tunnelRemoveOpen(tunnelId: string): void;
    tunnelRemoveClose(): void;
    /** Revokes the tunnel being confirmed, which disconnects it and stops its routes. */
    tunnelRemove(): void;
    routeAddOpen(tunnelId: string): void;
    routeAddClose(): void;
    routeAddNameUpdate(value: string): void;
    routeAddHostUpdate(value: string): void;
    routeAddUpstreamUpdate(value: string): void;
    routeAddCredentialUpdate(value: boolean): void;
    routeAddHeaderNameUpdate(value: string): void;
    routeAddHeaderPrefixUpdate(value: string): void;
    routeAddHeaderValueUpdate(value: string): void;
    routeAddOwnerUpdate(value: HappyAgentClusterSecretOwner): void;
    /** Creates the open route's endpoint secret. */
    routeCreate(): void;
    /** Asks to confirm removing a route. */
    routeRemoveOpen(tunnelId: string, secretId: string): void;
    routeRemoveClose(): void;
    /** Deletes the confirmed route's endpoint secret. */
    routeRemove(): void;
    /** Opens adding an endpoint only models may use, for its owner alone or the team. */
    modelRouteAddOpen(tunnelId: string, owner: HappyAgentClusterSecretOwner): void;
    modelRouteAddClose(): void;
    modelRouteAddNameUpdate(value: string): void;
    modelRouteAddAddressUpdate(value: string): void;
    modelRouteAddKeyUpdate(value: string): void;
    /**
     * Creates the open endpoint, and answers with it and the path typed with
     * its address, empty when none was; undefined when it was refused, which
     * `modelRouteAdd` then says. `owner` is whose the dialog asking is: a form
     * opened for the other makes nothing and is closed.
     */
    modelRouteCreate(
        owner: HappyAgentClusterSecretOwner,
    ): Promise<{ readonly secretId: string; readonly path: string } | undefined>;
    /**
     * Forgets what is typed to add an endpoint or a tunnel, as the provider
     * dialog they were opened from goes away; an answer still out is dropped.
     */
    providerFormsClose(): void;
    /**
     * Lets models use a route, or no longer, keeping its other uses. Answers
     * whether it went through; `routeModelsChange` says why not.
     */
    routeModelsUpdate(tunnelId: string, secretId: string, models: boolean): Promise<boolean>;
    [Symbol.dispose](): void;
}

/** The events that change what the page shows; each is a hint answered by one read. */
const TUNNEL_EVENTS = ["tunnels.changed", "cluster_secrets.changed"] as const;

const NAME_MAX = 100;
/** A DNS name: dot-separated labels of letters, digits and inner hyphens. */
const DNS_NAME =
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/u;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;
/** What the egress proxy injects: printable ASCII without brackets, as Settings › Secrets checks. */
const INJECTABLE = /^[\x20-\x5a\x5c\x5e-\x7e]+$/u;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
}

function numberOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function listRead<T>(value: unknown, read: (item: unknown) => T | undefined): T[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => {
        const entry = read(item);
        return entry === undefined ? [] : [entry];
    });
}

const USES: ReadonlySet<string> = new Set<HappyAgentClusterSecretUse>([
    "egress",
    "inference",
    "mcp",
    "git",
    "ssh",
    "environment",
    "otp",
]);

function useRead(value: unknown): HappyAgentClusterSecretUse | undefined {
    return typeof value === "string" && USES.has(value)
        ? (value as HappyAgentClusterSecretUse)
        : undefined;
}

function routeRead(value: unknown): HappyAgentTunnelRoute | undefined {
    const route = recordOf(value);
    const secretId = textOf(route?.secretId);
    const host = textOf(route?.host);
    const upstream = happyAgentTunnelUpstreamRead(route?.upstream);
    const algorithm = route?.algorithm;
    if (!route || !secretId || !host || !upstream) return undefined;
    if (algorithm !== "none" && algorithm !== "headers") return undefined;
    return {
        secretId,
        name: textOf(route.name) || host,
        host,
        upstream,
        credential: algorithm === "headers",
        uses: Array.isArray(route.uses) ? listRead(route.uses, useRead) : null,
        owner: route.owner === "me" || route.owner === "team" ? route.owner : null,
        version: textOf(route.version) ?? null,
        access: tunnelAccessRead(route.access),
    };
}

function infoRead(value: unknown): HappyAgentTunnelInfo | null {
    const info = recordOf(value);
    if (!info) return null;
    return {
        installationId: textOf(info.installationId) ?? "",
        name: textOf(info.name) ?? "",
        hostname: textOf(info.hostname) ?? "",
        os: textOf(info.os) ?? "",
        arch: textOf(info.arch) ?? "",
        version: textOf(info.version) ?? "",
        allow: listRead(info.allow, textOf),
        collectedAt: numberOrNull(info.collectedAtMs) ?? 0,
    };
}

/** What the reader may do with one tunnel or route; anything the server didn't grant is refused. */
function tunnelAccessRead(value: unknown): HappyAgentTunnelAccess {
    const access = recordOf(value);
    return { manage: access?.manage === true, use: access?.use === true };
}

/** A tunnel from `GET /v0/tunnels`; one the page can't read is left out. */
function tunnelRead(value: unknown): HappyAgentTunnel | undefined {
    const tunnel = recordOf(value);
    const id = textOf(tunnel?.id);
    const status = tunnel?.status;
    if (!tunnel || !id || (status !== "online" && status !== "offline")) return undefined;
    const createdBy = recordOf(tunnel.createdBy);
    const access = tunnelAccessRead(tunnel.access);
    return {
        id,
        name: textOf(tunnel.name) || id.slice(0, 8),
        status,
        info: infoRead(tunnel.info),
        lastSeenAt: numberOrNull(tunnel.lastSeenAt),
        createdAt: numberOrNull(tunnel.createdAt) ?? 0,
        createdBy: {
            userId: textOf(createdBy?.userId) ?? "",
            name: textOf(createdBy?.name) || null,
        },
        access,
        routes: listRead(tunnel.routes, routeRead).sort((left, right) =>
            left.host.localeCompare(right.host),
        ),
    };
}

/** Online first, then by name, so the tunnels that carry traffic lead. */
function tunnelCompare(left: HappyAgentTunnel, right: HappyAgentTunnel): number {
    const online = Number(right.status === "online") - Number(left.status === "online");
    return online !== 0 ? online : left.name.localeCompare(right.name);
}

/** Keeps each unchanged tunnel's reference, and each unchanged route's within it. */
function tunnelsPreserve(
    previous: readonly HappyAgentTunnel[],
    next: readonly HappyAgentTunnel[],
): readonly HappyAgentTunnel[] {
    const before = new Map(previous.map((tunnel) => [tunnel.id, tunnel]));
    return referencesPreserve(
        previous,
        next.map((tunnel) => {
            const earlier = before.get(tunnel.id);
            if (!earlier) return tunnel;
            const routes = referencesPreserve(earlier.routes, tunnel.routes);
            const allow =
                earlier.info && tunnel.info
                    ? referencesPreserve(earlier.info.allow, tunnel.info.allow)
                    : undefined;
            return {
                ...tunnel,
                access:
                    earlier.access.manage === tunnel.access.manage &&
                    earlier.access.use === tunnel.access.use
                        ? earlier.access
                        : tunnel.access,
                routes,
                info: tunnel.info && allow ? { ...tunnel.info, allow } : tunnel.info,
            };
        }),
    );
}

function joinRead(value: unknown): HappyAgentTunnelJoin | undefined {
    const answer = recordOf(value);
    const commands = recordOf(answer?.commands);
    const command = textOf(commands?.unix) ?? textOf(answer?.command);
    if (!answer || !command) return undefined;
    return {
        id: textOf(answer.id) || null,
        command,
        windowsCommand: textOf(commands?.windows) ?? null,
        expiresAt: numberOrNull(answer.expiresAt) ?? 0,
    };
}

function nameError(name: string, what: "route" | "tunnel"): UserError | undefined {
    const trimmed = name.trim();
    if (trimmed === "") return new UserError(t().desktop.tunnels.nameEmpty({ what }));
    if (trimmed.length > NAME_MAX)
        return new UserError(t().desktop.tunnels.nameTooLong({ max: String(NAME_MAX) }));
    return undefined;
}

/** `http(s)://host[:port]`, with nothing after the port. */
function upstreamParse(text: string): HappyAgentTunnelUpstream | UserError {
    const address = /^\s*https?:\/\//iu.test(text) ? happyAgentTunnelAddressParse(text) : undefined;
    if (address === undefined) return new UserError(t().desktop.tunnels.upstreamFormat);
    if (address.path !== "") return new UserError(t().desktop.tunnels.upstreamPath);
    return address.upstream;
}

/**
 * The create request a route's draft sends, or why it can't be sent. A route
 * is an endpoint secret for the host agents use, sent through the tunnel.
 */
function routeRequest(
    tunnelId: string,
    draft: HappyAgentTunnelRouteDraft,
    mutationId: string,
): Record<string, unknown> | UserError {
    const named = nameError(draft.name, "route");
    if (named) return named;
    const host = draft.host.trim().toLowerCase().replace(/\.$/u, "");
    if (!DNS_NAME.test(host)) return new UserError(t().desktop.tunnels.hostFormat);
    const upstream = upstreamParse(draft.upstream);
    if (upstream instanceof UserError) return upstream;
    const common = {
        type: "endpoint",
        name: draft.name.trim(),
        owner: draft.owner,
        uses: ["egress"],
        mutationId,
    };
    const via = { tunnel: { tunnelId, upstream } };
    if (!draft.credential)
        return {
            ...common,
            public: { targets: [{ host }], algorithm: { kind: "none" }, via },
        };
    const header = draft.headerName.trim();
    if (!HEADER_NAME.test(header)) return new UserError(t().desktop.tunnels.headerName);
    if (draft.headerPrefix.length > 32) return new UserError(t().desktop.tunnels.headerPrefix);
    const value = draft.headerValue;
    if (value.length < 16 || value.length > 4_096)
        return new UserError(t().desktop.tunnels.valueLength);
    if (!INJECTABLE.test(value)) return new UserError(t().desktop.tunnels.valueCharacters);
    return {
        ...common,
        public: {
            targets: [{ host }],
            algorithm: {
                kind: "headers",
                headers: [
                    {
                        name: header,
                        ...(draft.headerPrefix === "" ? {} : { prefix: draft.headerPrefix }),
                    },
                ],
            },
            via,
        },
        material: { [header]: value },
    };
}

/** The host a models-only endpoint is listed under, which nobody types or uses. */
function modelRouteHost(name: string): string {
    const label = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, "-")
        .slice(0, 63)
        .replace(/^-+|-+$/gu, "");
    return `${label || "models"}.tunnel`;
}

/** The create request of a models-only endpoint with its path apart, or why it can't be sent. */
function modelRouteRequest(add: HappyAgentTunnelModelRouteAdd):
    | {
          readonly body: Record<string, unknown>;
          readonly upstream: HappyAgentTunnelUpstream;
          readonly path: string;
      }
    | UserError {
    const words = t().desktop.tunnels;
    const name = add.draft.name.trim();
    if (name === "") return new UserError(words.endpointNameEmpty);
    if (name.length > NAME_MAX) return new UserError(words.nameTooLong({ max: String(NAME_MAX) }));
    const address = happyAgentTunnelAddressParse(add.draft.address);
    if (address === undefined) return new UserError(words.addressFormat);
    const key = add.draft.key.trim();
    if (key !== "" && key.length < 16) return new UserError(words.keyShort);
    if (key.length > 4_096 || (key !== "" && !INJECTABLE.test(key)))
        return new UserError(words.keyCharacters);
    return {
        upstream: address.upstream,
        path: address.path,
        body: {
            type: "endpoint",
            name,
            owner: add.owner,
            uses: ["inference"],
            mutationId: add.mutationId,
            public: {
                targets: [{ host: modelRouteHost(name) }],
                algorithm:
                    key === ""
                        ? { kind: "none" }
                        : {
                              kind: "headers",
                              headers: [{ name: "Authorization", prefix: "Bearer " }],
                          },
                via: { tunnel: { tunnelId: add.tunnelId, upstream: address.upstream } },
            },
            ...(key === "" ? {} : { material: { Authorization: key } }),
        },
    };
}

function refusalStatus(error: unknown): number | undefined {
    return error instanceof HappyCloudRequestRefusal ? error.status : undefined;
}

function joinedOf(tunnel: HappyAgentTunnel): HappyAgentTunnelJoined {
    return {
        tunnelId: tunnel.id,
        name: tunnel.name,
        hostname: tunnel.info?.hostname || null,
    };
}

/** What the server says of the tunnel a join command made. */
type JoinAnswer =
    | { readonly status: "waiting" | "expired" }
    | { readonly status: "joined"; readonly tunnelId: string | null };

function joinAnswerRead(value: unknown): JoinAnswer | undefined {
    const answer = recordOf(value);
    switch (answer?.status) {
        case "waiting":
        case "expired":
            return { status: answer.status };
        case "joined":
            return { status: "joined", tunnelId: textOf(answer.tunnelId) || null };
        default:
            return undefined;
    }
}

/** The match a server that names the command's tunnel gives. */
function joinAnswerMatch(
    answer: JoinAnswer,
    tunnels: readonly HappyAgentTunnel[],
): HappyAgentTunnelJoinMatch {
    if (answer.status !== "joined") return { state: answer.status };
    if (answer.tunnelId === null) return { state: "hidden" };
    // It joins before it connects.
    const tunnel = tunnels.find((entry) => entry.id === answer.tunnelId);
    return tunnel?.status === "online"
        ? { state: "online", tunnel: joinedOf(tunnel) }
        : { state: "waiting" };
}

/** Longest a timer can wait, and how long until an expiry the server hasn't confirmed is asked again. */
const TIMER_MAX_MS = 2_147_483_647;
const EXPIRY_AGAIN_MS = 10_000;

const tunnelPath = (tunnelId: string): string => `v0/tunnels/${encodeURIComponent(tunnelId)}`;

export function happyAgentTunnelsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    /** The reader's own ID, for servers that can't say which tunnel a command made. */
    readonly selfUserId?: () => Promise<string | null>;
}): HappyAgentTunnelsStore {
    const store = createStore<HappyAgentTunnelsSnapshot>()(() => ({
        loading: true,
        access: "view",
        tunnels: [],
        routeOwners: [],
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    /** A hint arrived during a read, which may have been answered before it. */
    let readAgain = false;
    /** Changes the server confirmed and the list already shows: a read sent before one is stale. */
    let confirmed = 0;
    let follow: AbortController | undefined;

    const set = (change: Partial<HappyAgentTunnelsSnapshot>): void => {
        store.setState(change, false);
    };

    /** Takes one dialog out of the snapshot. */
    const forget = (
        key:
            | "tunnelAdd"
            | "tunnelRename"
            | "tunnelRemoval"
            | "routeAdd"
            | "routeRemoval"
            | "modelRouteAdd"
            | "routeModelsChange",
        change: Partial<HappyAgentTunnelsSnapshot> = {},
    ): void => {
        const { [key]: _closed, ...rest } = store.getState();
        store.setState({ ...rest, ...change }, true);
    };

    let self: string | undefined;
    const selfRead = async (): Promise<string | undefined> => {
        self ??= (await deps.selfUserId?.().catch(() => null)) || undefined;
        return self;
    };

    /**
     * Asks about the tunnel the command shown made. Answers with how to match it
     * in the list, or why that can't be told now; undefined with nothing to ask.
     */
    const joinAsk = async (): Promise<
        | {
              readonly join: HappyAgentTunnelJoin;
              readonly match?: (tunnels: readonly HappyAgentTunnel[]) => HappyAgentTunnelJoinMatch;
              readonly error?: unknown;
          }
        | undefined
    > => {
        const add = store.getState().tunnelAdd;
        if (add?.step !== "shown" || add.match.state === "online") return undefined;
        const { join, known } = add;
        if (join.id === null) {
            const reader = await selfRead();
            return {
                join,
                match: (tunnels) => {
                    const own = tunnels.filter(
                        (tunnel) =>
                            tunnel.status === "online" &&
                            !known.has(tunnel.id) &&
                            tunnel.createdBy.userId === reader,
                    );
                    if (reader !== undefined && own.length > 0)
                        return { state: "asking", tunnels: own.map(joinedOf) };
                    if (join.expiresAt > 0 && Date.now() >= join.expiresAt)
                        return { state: "expired" };
                    return { state: reader === undefined ? "unknown" : "waiting" };
                },
            };
        }
        try {
            const answer = joinAnswerRead(
                await deps.request("GET", `v0/tunnels/join-tokens/${encodeURIComponent(join.id)}`),
            );
            if (!answer) return { join, match: () => ({ state: "unknown" }) };
            return { join, match: (tunnels) => joinAnswerMatch(answer, tunnels) };
        } catch (error) {
            return refusalStatus(error) === 404
                ? { join, match: () => ({ state: "unknown" }) }
                : { join, error };
        }
    };

    /** Nothing tells that a command expired, so it is asked about then. */
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const expiryStop = (): void => {
        clearTimeout(expiry);
        expiry = undefined;
    };
    const expiryWatch = (): void => {
        expiryStop();
        const add = store.getState().tunnelAdd;
        if (disposed || listeners.size === 0 || add?.step !== "shown") return;
        if (add.match.state !== "waiting" && add.match.state !== "unknown") return;
        if (add.join.expiresAt <= 0) return;
        const left = add.join.expiresAt - Date.now();
        expiry = setTimeout(load, left > 0 ? Math.min(left, TIMER_MAX_MS) : EXPIRY_AGAIN_MS);
    };

    const read = async (): Promise<void> => {
        const startedAt = confirmed;
        const [answer, permissions, asked] = await Promise.all([
            deps.request("GET", "v0/tunnels"),
            deps.request("GET", "v0/permissions"),
            joinAsk(),
        ]);
        if (disposed) return;
        if (startedAt !== confirmed) {
            readAgain = true;
            return;
        }
        const page = recordOf(answer);
        const tunnels = listRead(page?.tunnels, tunnelRead).sort(tunnelCompare);
        const current = store.getState();
        const {
            error: _cleared,
            tunnelRename,
            tunnelRemoval,
            routeAdd,
            routeRemoval,
            modelRouteAdd,
            tunnelAdd,
            ...rest
        } = current;
        const present = (tunnelId: string): boolean =>
            tunnels.some((tunnel) => tunnel.id === tunnelId);
        const adding =
            tunnelAdd?.step === "shown" &&
            tunnelAdd.match.state !== "online" &&
            asked?.match &&
            asked.join === tunnelAdd.join
                ? { ...tunnelAdd, match: asked.match(tunnels) }
                : tunnelAdd;
        // A tunnel revoked elsewhere takes the dialogs about it with it, unless their request is out.
        store.setState(
            {
                ...rest,
                ...(tunnelRename &&
                (tunnelRename.step === "saving" || present(tunnelRename.tunnelId))
                    ? { tunnelRename }
                    : {}),
                ...(tunnelRemoval &&
                (tunnelRemoval.step === "removing" || present(tunnelRemoval.tunnelId))
                    ? { tunnelRemoval }
                    : {}),
                ...(routeAdd && (routeAdd.step === "creating" || present(routeAdd.tunnelId))
                    ? { routeAdd }
                    : {}),
                ...(routeRemoval &&
                (routeRemoval.step === "removing" || present(routeRemoval.tunnelId))
                    ? { routeRemoval }
                    : {}),
                ...(modelRouteAdd &&
                (modelRouteAdd.step === "creating" || present(modelRouteAdd.tunnelId))
                    ? { modelRouteAdd }
                    : {}),
                ...(adding ? { tunnelAdd: adding } : {}),
                loading: false,
                access: page?.access === "manage" ? "manage" : "view",
                tunnels: tunnelsPreserve(current.tunnels, tunnels),
                routeOwners: referencesPreserve(
                    current.routeOwners,
                    happyAgentClusterSecretOwnersRead(permissions),
                ),
            },
            true,
        );
        expiryWatch();
        // The list is shown all the same; the retry asks again.
        if (asked?.error !== undefined) throw asked.error;
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .then(retry.reset, (error: unknown) => {
                if (!disposed && listeners.size > 0) retry.failed(error);
                if (!disposed && store.getState().loading)
                    set({ loading: false, error: happyAgentUserError(error) });
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const retry = happyAgentReadRetryCreate(load);

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: TUNNEL_EVENTS,
            })) {
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "event")
                )
                    load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follow === active) follow = undefined;
            });
    };

    const followStop = (): void => {
        retry.reset();
        expiryStop();
        follow?.abort();
        follow = undefined;
    };

    const tunnelOf = (tunnelId: string): HappyAgentTunnel | undefined =>
        store.getState().tunnels.find((tunnel) => tunnel.id === tunnelId);

    /** Whether the reader may add a tunnel. */
    const adds = (): boolean => store.getState().access === "manage";

    /** Whether the reader may rename or revoke this tunnel, and change its routes. */
    const manages = (tunnel: HappyAgentTunnel | undefined): tunnel is HappyAgentTunnel =>
        tunnel?.access.manage === true;

    /** Changes the open models-only endpoint, as `routeDraftUpdate` does a route. */
    const modelRouteDraftUpdate = (change: Partial<HappyAgentTunnelModelRouteDraft>): void => {
        const add = store.getState().modelRouteAdd;
        if (disposed || !add || add.step === "creating") return;
        set({
            modelRouteAdd: {
                step: "editing",
                tunnelId: add.tunnelId,
                owner: add.owner,
                draft: { ...add.draft, ...change },
                mutationId: globalThis.crypto.randomUUID(),
            },
        });
    };

    /** Lists one tunnel's routes as the server just confirmed them, and reads the list again. */
    const routesAdopt = (
        tunnelId: string,
        change: (routes: readonly HappyAgentTunnelRoute[]) => readonly HappyAgentTunnelRoute[],
    ): void => {
        confirmed += 1;
        set({
            tunnels: store
                .getState()
                .tunnels.map((tunnel) =>
                    tunnel.id === tunnelId ? { ...tunnel, routes: change(tunnel.routes) } : tunnel,
                ),
        });
        load();
    };

    /** Changes the route draft, which takes back a refusal and names a new create. */
    const routeDraftUpdate = (change: Partial<HappyAgentTunnelRouteDraft>): void => {
        const add = store.getState().routeAdd;
        if (disposed || !add || add.step === "creating") return;
        set({
            routeAdd: {
                step: "editing",
                tunnelId: add.tunnelId,
                draft: { ...add.draft, ...change },
                mutationId: globalThis.crypto.randomUUID(),
            },
        });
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
                if (listeners.size !== 0) return;
                followStop();
                // What was typed, keys among it, goes with the last page showing it.
                const {
                    tunnelAdd: _tunnel,
                    routeAdd: _route,
                    modelRouteAdd: _modelRoute,
                    ...rest
                } = store.getState();
                store.setState(rest, true);
            };
        },
        tunnelAddOpen() {
            if (disposed || !adds() || store.getState().tunnelAdd) return;
            set({ tunnelAdd: { step: "naming", name: "" }, actionNotice: undefined });
        },
        tunnelAddClose() {
            const add = store.getState().tunnelAdd;
            if (disposed || !add || add.step === "creating") return;
            forget("tunnelAdd");
        },
        tunnelAddNameUpdate(value) {
            const add = store.getState().tunnelAdd;
            if (disposed || !add || (add.step !== "naming" && add.step !== "failed")) return;
            set({ tunnelAdd: { step: "naming", name: value } });
        },
        joinTokenCreate() {
            const add = store.getState().tunnelAdd;
            if (disposed || !add || add.step === "creating") return;
            if (add.step === "shown" && add.match.state !== "expired") return;
            const name = add.name.trim();
            if (name.length > NAME_MAX) {
                set({
                    tunnelAdd: {
                        step: "failed",
                        name: add.name,
                        error: new UserError(
                            t().desktop.tunnels.nameTooLong({ max: String(NAME_MAX) }),
                        ),
                    },
                });
                return;
            }
            const creating: HappyAgentTunnelAdd = { step: "creating", name: add.name };
            set({ tunnelAdd: creating });
            void deps.request("POST", "v0/tunnels/join-tokens", name === "" ? {} : { name }).then(
                (answer) => {
                    if (disposed || store.getState().tunnelAdd !== creating) return;
                    const join = joinRead(answer);
                    set({
                        tunnelAdd: join
                            ? {
                                  step: "shown",
                                  name,
                                  join,
                                  known: new Set(
                                      store.getState().tunnels.map((tunnel) => tunnel.id),
                                  ),
                                  match: { state: "waiting" },
                              }
                            : {
                                  step: "failed",
                                  name: add.name,
                                  error: new UserError(t().desktop.tunnels.noJoinCommand),
                              },
                    });
                    if (join) load();
                },
                (error: unknown) => {
                    if (disposed || store.getState().tunnelAdd !== creating) return;
                    set({
                        tunnelAdd: {
                            step: "failed",
                            name: add.name,
                            // A refusal carries the policies' own reasons.
                            error: happyAgentUserError(error),
                        },
                    });
                },
            );
        },
        tunnelJoinedConfirm(tunnelId) {
            const add = store.getState().tunnelAdd;
            if (disposed || add?.step !== "shown" || add.match.state !== "asking") return;
            const tunnel = add.match.tunnels.find((entry) => entry.tunnelId === tunnelId);
            if (tunnel) set({ tunnelAdd: { ...add, match: { state: "online", tunnel } } });
        },
        tunnelRenameOpen(tunnelId) {
            const tunnel = tunnelOf(tunnelId);
            if (disposed || !manages(tunnel)) return;
            if (store.getState().tunnelRename?.step === "saving") return;
            set({ tunnelRename: { step: "editing", tunnelId, name: tunnel.name } });
        },
        tunnelRenameClose() {
            const rename = store.getState().tunnelRename;
            if (disposed || !rename || rename.step === "saving") return;
            forget("tunnelRename");
        },
        tunnelRenameNameUpdate(value) {
            const rename = store.getState().tunnelRename;
            if (disposed || !rename || rename.step === "saving") return;
            set({ tunnelRename: { step: "editing", tunnelId: rename.tunnelId, name: value } });
        },
        tunnelRename() {
            const rename = store.getState().tunnelRename;
            if (disposed || !rename || rename.step === "saving") return;
            const tunnel = tunnelOf(rename.tunnelId);
            if (!tunnel) return;
            const refused = nameError(rename.name, "tunnel");
            if (refused) {
                set({ tunnelRename: { ...rename, step: "failed", error: refused } });
                return;
            }
            const name = rename.name.trim();
            if (name === tunnel.name) {
                forget("tunnelRename");
                return;
            }
            const saving: HappyAgentTunnelRename = {
                step: "saving",
                tunnelId: rename.tunnelId,
                name: rename.name,
            };
            set({ tunnelRename: saving });
            void deps.request("PATCH", tunnelPath(rename.tunnelId), { name }).then(
                () => {
                    if (disposed || store.getState().tunnelRename !== saving) return;
                    forget("tunnelRename");
                    load();
                },
                (error: unknown) => {
                    if (disposed || store.getState().tunnelRename !== saving) return;
                    const status = refusalStatus(error);
                    if (status === 404) {
                        // Revoked, or hidden from the reader by a policy since the list was read.
                        forget("tunnelRename", {
                            actionNotice: t().desktop.tunnels.revokedOrHidden({
                                name: tunnel.name,
                            }),
                        });
                        load();
                        return;
                    }
                    set({
                        tunnelRename: {
                            ...saving,
                            step: "failed",
                            error: happyAgentUserError(error),
                        },
                    });
                },
            );
        },
        tunnelRemoveOpen(tunnelId) {
            const tunnel = tunnelOf(tunnelId);
            if (disposed || !manages(tunnel)) return;
            if (store.getState().tunnelRemoval?.step === "removing") return;
            set({ tunnelRemoval: { step: "confirming", tunnelId, name: tunnel.name } });
        },
        tunnelRemoveClose() {
            const removal = store.getState().tunnelRemoval;
            if (disposed || !removal || removal.step === "removing") return;
            forget("tunnelRemoval");
        },
        tunnelRemove() {
            const removal = store.getState().tunnelRemoval;
            if (disposed || !removal || removal.step === "removing") return;
            const removing: HappyAgentTunnelRemoval = {
                step: "removing",
                tunnelId: removal.tunnelId,
                name: removal.name,
            };
            set({ tunnelRemoval: removing, actionNotice: undefined });
            /** Takes the tunnel, and its confirmation, out of the snapshot. */
            const gone = (notice: string | undefined): void => {
                forget("tunnelRemoval", {
                    tunnels: store
                        .getState()
                        .tunnels.filter((tunnel) => tunnel.id !== removal.tunnelId),
                    ...(notice === undefined ? {} : { actionNotice: notice }),
                });
                load();
            };
            // Revoking is idempotent: a retry after a lost answer finds it already gone.
            void deps.request("DELETE", tunnelPath(removal.tunnelId)).then(
                () => {
                    if (disposed || store.getState().tunnelRemoval !== removing) return;
                    gone(undefined);
                },
                (error: unknown) => {
                    if (disposed || store.getState().tunnelRemoval !== removing) return;
                    const status = refusalStatus(error);
                    if (status === 404) {
                        gone(t().desktop.tunnels.alreadyRevoked({ name: removal.name }));
                        return;
                    }
                    set({
                        tunnelRemoval: {
                            ...removing,
                            step: "failed",
                            error: happyAgentUserError(error),
                        },
                    });
                },
            );
        },
        routeAddOpen(tunnelId) {
            const snapshot = store.getState();
            const owner = snapshot.routeOwners[0];
            if (disposed || !manages(tunnelOf(tunnelId)) || owner === undefined) return;
            if (snapshot.routeAdd?.step === "creating") return;
            set({
                routeAdd: {
                    step: "editing",
                    tunnelId,
                    draft: {
                        name: "",
                        host: "",
                        upstream: "",
                        credential: false,
                        headerName: "Authorization",
                        headerPrefix: "Bearer ",
                        headerValue: "",
                        owner,
                    },
                    mutationId: globalThis.crypto.randomUUID(),
                },
                actionNotice: undefined,
            });
        },
        routeAddClose() {
            const add = store.getState().routeAdd;
            if (disposed || !add || add.step === "creating") return;
            forget("routeAdd");
        },
        routeAddNameUpdate(value) {
            routeDraftUpdate({ name: value });
        },
        routeAddHostUpdate(value) {
            routeDraftUpdate({ host: value });
        },
        routeAddUpstreamUpdate(value) {
            routeDraftUpdate({ upstream: value });
        },
        routeAddCredentialUpdate(value) {
            routeDraftUpdate({ credential: value });
        },
        routeAddHeaderNameUpdate(value) {
            routeDraftUpdate({ headerName: value });
        },
        routeAddHeaderPrefixUpdate(value) {
            routeDraftUpdate({ headerPrefix: value });
        },
        routeAddHeaderValueUpdate(value) {
            routeDraftUpdate({ headerValue: value });
        },
        routeAddOwnerUpdate(value) {
            if (!store.getState().routeOwners.includes(value)) return;
            routeDraftUpdate({ owner: value });
        },
        routeCreate() {
            const add = store.getState().routeAdd;
            if (disposed || !add || add.step === "creating") return;
            // A retry of the same draft sends the same mutation, so it is made at most once.
            const body = routeRequest(add.tunnelId, add.draft, add.mutationId);
            if (body instanceof UserError) {
                set({
                    routeAdd: {
                        step: "failed",
                        tunnelId: add.tunnelId,
                        draft: add.draft,
                        mutationId: add.mutationId,
                        error: body,
                    },
                });
                return;
            }
            const creating: HappyAgentTunnelRouteAdd = {
                step: "creating",
                tunnelId: add.tunnelId,
                draft: add.draft,
                mutationId: add.mutationId,
            };
            set({ routeAdd: creating });
            void deps.request("POST", "v0/cluster/secrets", body).then(
                () => {
                    if (disposed || store.getState().routeAdd !== creating) return;
                    forget("routeAdd");
                    load();
                },
                (error: unknown) => {
                    if (disposed || store.getState().routeAdd !== creating) return;
                    set({
                        routeAdd: {
                            ...creating,
                            step: "failed",
                            error: happyAgentUserError(error),
                        },
                    });
                },
            );
        },
        routeRemoveOpen(tunnelId, secretId) {
            const tunnel = tunnelOf(tunnelId);
            const route = tunnel?.routes.find((entry) => entry.secretId === secretId);
            if (disposed || !manages(tunnel) || !route) return;
            if (store.getState().routeRemoval?.step === "removing") return;
            set({
                routeRemoval: {
                    step: "confirming",
                    tunnelId,
                    secretId,
                    name: route.host,
                    mutationId: globalThis.crypto.randomUUID(),
                },
            });
        },
        routeRemoveClose() {
            const removal = store.getState().routeRemoval;
            if (disposed || !removal || removal.step === "removing") return;
            forget("routeRemoval");
        },
        routeRemove() {
            const removal = store.getState().routeRemoval;
            if (disposed || !removal || removal.step === "removing") return;
            const removing: HappyAgentTunnelRouteRemoval = {
                step: "removing",
                tunnelId: removal.tunnelId,
                secretId: removal.secretId,
                name: removal.name,
                mutationId: removal.mutationId,
            };
            set({ routeRemoval: removing, actionNotice: undefined });
            const gone = (notice: string | undefined): void => {
                forget("routeRemoval", {
                    tunnels: store.getState().tunnels.map((tunnel) =>
                        tunnel.id === removal.tunnelId
                            ? {
                                  ...tunnel,
                                  routes: tunnel.routes.filter(
                                      (route) => route.secretId !== removal.secretId,
                                  ),
                              }
                            : tunnel,
                    ),
                    ...(notice === undefined ? {} : { actionNotice: notice }),
                });
                load();
            };
            void deps
                .request("DELETE", `v0/cluster/secrets/${encodeURIComponent(removal.secretId)}`, {
                    mutationId: removal.mutationId,
                })
                .then(
                    () => {
                        if (disposed || store.getState().routeRemoval !== removing) return;
                        gone(undefined);
                    },
                    (error: unknown) => {
                        if (disposed || store.getState().routeRemoval !== removing) return;
                        const status = refusalStatus(error);
                        if (status === 404) {
                            gone(t().desktop.tunnels.alreadyRemoved({ name: removal.name }));
                            return;
                        }
                        set({
                            routeRemoval: {
                                ...removing,
                                step: "failed",
                                error: happyAgentUserError(error),
                            },
                        });
                    },
                );
        },
        modelRouteAddOpen(tunnelId, owner) {
            const snapshot = store.getState();
            if (disposed || !manages(tunnelOf(tunnelId))) return;
            if (!snapshot.routeOwners.includes(owner)) return;
            if (snapshot.modelRouteAdd?.step === "creating") return;
            set({
                modelRouteAdd: {
                    step: "editing",
                    tunnelId,
                    owner,
                    draft: { name: "", address: "", key: "" },
                    mutationId: globalThis.crypto.randomUUID(),
                },
            });
        },
        modelRouteAddClose() {
            const add = store.getState().modelRouteAdd;
            if (disposed || !add || add.step === "creating") return;
            forget("modelRouteAdd");
        },
        modelRouteAddNameUpdate(value) {
            modelRouteDraftUpdate({ name: value });
        },
        modelRouteAddAddressUpdate(value) {
            modelRouteDraftUpdate({ address: value });
        },
        modelRouteAddKeyUpdate(value) {
            modelRouteDraftUpdate({ key: value });
        },
        providerFormsClose() {
            if (disposed) return;
            const { tunnelAdd: _tunnel, modelRouteAdd: _route, ...rest } = store.getState();
            if (_tunnel || _route) store.setState(rest, true);
        },
        async modelRouteCreate(asking) {
            const add = store.getState().modelRouteAdd;
            if (disposed || !add || add.step === "creating") return undefined;
            if (add.owner !== asking) {
                forget("modelRouteAdd");
                return undefined;
            }
            const { tunnelId, owner, draft, mutationId } = add;
            const open = { tunnelId, owner, draft, mutationId };
            const request = modelRouteRequest(add);
            if (request instanceof UserError) {
                set({ modelRouteAdd: { ...open, step: "failed", error: request } });
                return undefined;
            }
            const creating: HappyAgentTunnelModelRouteAdd = { ...open, step: "creating" };
            set({ modelRouteAdd: creating });
            try {
                const answer = await deps.request("POST", "v0/cluster/secrets", request.body);
                if (disposed || store.getState().modelRouteAdd !== creating) return undefined;
                const secret = recordOf(recordOf(answer)?.secret);
                const secretId = textOf(secret?.id);
                if (!secretId) throw new UserError(t().desktop.tunnels.noEndpoint);
                forget("modelRouteAdd");
                routesAdopt(tunnelId, (routes) => [
                    ...routes.filter((route) => route.secretId !== secretId),
                    {
                        secretId,
                        name: draft.name.trim(),
                        host: modelRouteHost(draft.name.trim()),
                        upstream: request.upstream,
                        credential: draft.key.trim() !== "",
                        uses: ["inference"],
                        owner,
                        version: textOf(secret?.version) ?? null,
                        access: { use: true, manage: true },
                    },
                ]);
                return { secretId, path: request.path };
            } catch (error) {
                if (!disposed && store.getState().modelRouteAdd === creating)
                    set({
                        modelRouteAdd: {
                            ...open,
                            step: "failed",
                            error: happyAgentUserError(error),
                        },
                    });
                return undefined;
            }
        },
        async routeModelsUpdate(tunnelId, secretId, models) {
            const route = tunnelOf(tunnelId)?.routes.find((entry) => entry.secretId === secretId);
            if (disposed || !route?.access.manage || !route.uses || route.version === null)
                return false;
            if (store.getState().routeModelsChange?.step === "saving") return false;
            const others = route.uses.filter((use) => use !== "inference");
            const uses = models ? [...others, "inference" as const] : others;
            // An endpoint nothing may use is removed instead.
            if (uses.length === 0 || models === happyAgentTunnelRouteModels(route)) return false;
            const saving: HappyAgentTunnelRouteModelsChange = { step: "saving", secretId };
            set({ routeModelsChange: saving });
            try {
                const answer = await deps.request(
                    "PATCH",
                    `v0/cluster/secrets/${encodeURIComponent(secretId)}`,
                    { uses, mutationId: globalThis.crypto.randomUUID() },
                    { "if-match": route.version },
                );
                if (disposed || store.getState().routeModelsChange !== saving) return false;
                const version = textOf(recordOf(recordOf(answer)?.secret)?.version) ?? null;
                forget("routeModelsChange");
                routesAdopt(tunnelId, (routes) =>
                    routes.map((entry) =>
                        entry.secretId === secretId ? { ...entry, uses, version } : entry,
                    ),
                );
                return true;
            } catch (error) {
                if (disposed || store.getState().routeModelsChange !== saving) return false;
                const status = refusalStatus(error);
                set({
                    routeModelsChange: {
                        step: "failed",
                        secretId,
                        error:
                            status === 409 || status === 412
                                ? new UserError(t().desktop.tunnels.endpointChanged)
                                : happyAgentUserError(error),
                    },
                });
                // Changed since it was listed, or gone: the next press sends what it is now.
                load();
                return false;
            }
        },
        [Symbol.dispose]() {
            disposed = true;
            followStop();
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentTunnelsSnapshot = {
    loading: false,
    access: "view",
    tunnels: [],
    routeOwners: [],
};

/** Where there are no Happy Cloud tunnels: it lists nothing and never changes. */
export const happyAgentTunnelsStoreNoop: HappyAgentTunnelsStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    tunnelAddOpen: () => undefined,
    tunnelAddClose: () => undefined,
    tunnelAddNameUpdate: () => undefined,
    joinTokenCreate: () => undefined,
    tunnelJoinedConfirm: () => undefined,
    tunnelRenameOpen: () => undefined,
    tunnelRenameClose: () => undefined,
    tunnelRenameNameUpdate: () => undefined,
    tunnelRename: () => undefined,
    tunnelRemoveOpen: () => undefined,
    tunnelRemoveClose: () => undefined,
    tunnelRemove: () => undefined,
    routeAddOpen: () => undefined,
    routeAddClose: () => undefined,
    routeAddNameUpdate: () => undefined,
    routeAddHostUpdate: () => undefined,
    routeAddUpstreamUpdate: () => undefined,
    routeAddCredentialUpdate: () => undefined,
    routeAddHeaderNameUpdate: () => undefined,
    routeAddHeaderPrefixUpdate: () => undefined,
    routeAddHeaderValueUpdate: () => undefined,
    routeAddOwnerUpdate: () => undefined,
    routeCreate: () => undefined,
    routeRemoveOpen: () => undefined,
    routeRemoveClose: () => undefined,
    routeRemove: () => undefined,
    modelRouteAddOpen: () => undefined,
    modelRouteAddClose: () => undefined,
    modelRouteAddNameUpdate: () => undefined,
    modelRouteAddAddressUpdate: () => undefined,
    modelRouteAddKeyUpdate: () => undefined,
    modelRouteCreate: () => Promise.resolve(undefined),
    providerFormsClose: () => undefined,
    routeModelsUpdate: () => Promise.resolve(false),
    [Symbol.dispose]: () => undefined,
};
