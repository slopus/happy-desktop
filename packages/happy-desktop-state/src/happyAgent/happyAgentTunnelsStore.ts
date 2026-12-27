import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import {
    happyAgentClusterSecretOwnersRead,
    type HappyAgentClusterSecretOwner,
} from "./happyAgentClusterSecretsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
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

/** Whether a tunnel's `happy-tunnel` is connected to the server now. */
export type HappyAgentTunnelStatus = "online" | "offline";

export type HappyAgentTunnelScheme = "http" | "https";

/** Where a route's requests go, as the tunnel machine reaches it. */
export interface HappyAgentTunnelUpstream {
    readonly scheme: HappyAgentTunnelScheme;
    readonly host: string;
    readonly port: number;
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
    /** The full shell line to paste on a Linux or macOS tunnel machine. */
    readonly command: string;
    /** The PowerShell line for a Windows tunnel machine; null when the server sent none. */
    readonly windowsCommand: string | null;
    /** When the token stops working, in milliseconds. */
    readonly expiresAt: number;
}

/** Adding a tunnel, while its dialog is open. */
export type HappyAgentTunnelAdd =
    | { readonly step: "naming" | "creating"; readonly name: string }
    | { readonly step: "failed"; readonly name: string; readonly error: UserError }
    /** Shown once; closing the dialog forgets it. The tunnel appears in the list when it joins. */
    | { readonly step: "shown"; readonly name: string; readonly join: HappyAgentTunnelJoin };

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
    /** Mints the one-time join command for a new tunnel. */
    joinTokenCreate(): void;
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

function schemeOf(value: unknown): HappyAgentTunnelScheme | undefined {
    return value === "http" || value === "https" ? value : undefined;
}

function upstreamRead(value: unknown): HappyAgentTunnelUpstream | undefined {
    const upstream = recordOf(value);
    const scheme = schemeOf(upstream?.scheme);
    const host = textOf(upstream?.host);
    const port = upstream?.port;
    if (!scheme || !host || typeof port !== "number" || !Number.isInteger(port)) return undefined;
    return { scheme, host, port };
}

function routeRead(value: unknown): HappyAgentTunnelRoute | undefined {
    const route = recordOf(value);
    const secretId = textOf(route?.secretId);
    const host = textOf(route?.host);
    const upstream = upstreamRead(route?.upstream);
    const algorithm = route?.algorithm;
    if (!route || !secretId || !host || !upstream) return undefined;
    if (algorithm !== "none" && algorithm !== "headers") return undefined;
    return {
        secretId,
        name: textOf(route.name) || host,
        host,
        upstream,
        credential: algorithm === "headers",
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

/** What the reader may do with one tunnel; anything the server didn't grant is refused. */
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
    const refusal = new UserError(t().desktop.tunnels.upstreamFormat);
    let url: URL;
    try {
        url = new URL(text.trim());
    } catch {
        return refusal;
    }
    const scheme = schemeOf(url.protocol.slice(0, -1));
    if (!scheme || url.hostname === "" || url.username !== "" || url.password !== "")
        return refusal;
    if ((url.pathname !== "" && url.pathname !== "/") || url.search !== "" || url.hash !== "")
        return new UserError(t().desktop.tunnels.upstreamPath);
    return {
        scheme,
        // An IPv6 literal is bracketed in a URL but not in the upstream.
        host: url.hostname.replace(/^\[(.*)\]$/u, "$1"),
        port: url.port === "" ? (scheme === "https" ? 443 : 80) : Number(url.port),
    };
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

function refusalStatus(error: unknown): number | undefined {
    return error instanceof HappyCloudRequestRefusal ? error.status : undefined;
}

const tunnelPath = (tunnelId: string): string => `v0/tunnels/${encodeURIComponent(tunnelId)}`;

export function happyAgentTunnelsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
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
    let follow: AbortController | undefined;

    const set = (change: Partial<HappyAgentTunnelsSnapshot>): void => {
        store.setState(change, false);
    };

    /** Takes one dialog out of the snapshot. */
    const forget = (
        key: "tunnelAdd" | "tunnelRename" | "tunnelRemoval" | "routeAdd" | "routeRemoval",
        change: Partial<HappyAgentTunnelsSnapshot> = {},
    ): void => {
        const { [key]: _closed, ...rest } = store.getState();
        store.setState({ ...rest, ...change }, true);
    };

    const read = async (): Promise<void> => {
        const [answer, permissions] = await Promise.all([
            deps.request("GET", "v0/tunnels"),
            deps.request("GET", "v0/permissions"),
        ]);
        if (disposed) return;
        const page = recordOf(answer);
        const tunnels = listRead(page?.tunnels, tunnelRead).sort(tunnelCompare);
        const current = store.getState();
        const {
            error: _cleared,
            tunnelRename,
            tunnelRemoval,
            routeAdd,
            routeRemoval,
            ...rest
        } = current;
        const present = (tunnelId: string): boolean =>
            tunnels.some((tunnel) => tunnel.id === tunnelId);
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
                if (listeners.size === 0) followStop();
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
            if (disposed || !add || (add.step !== "naming" && add.step !== "failed")) return;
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
                            ? { step: "shown", name, join }
                            : {
                                  step: "failed",
                                  name: add.name,
                                  error: new UserError(t().desktop.tunnels.noJoinCommand),
                              },
                    });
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
    [Symbol.dispose]: () => undefined,
};
