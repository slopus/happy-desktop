import { Value } from "@sinclair/typebox/value";
import {
    clusterSecretSchema,
    HappyAgentApiError,
    type ClusterEndpointPublic,
    type ClusterEnvironmentPublic,
    type ClusterGitCredentialPublic,
    type ClusterOidcIdentity,
    type ClusterOidcPublic,
    type ClusterSecret,
    type ClusterSecretAccess,
    type ClusterSecretMaterial,
    type ClusterSecretUse,
    type ClusterSshKeyPublic,
    type CreateClusterSecretRequest,
    type HappyAgentClient,
    type UpdateClusterSecretRequest,
} from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { UserError } from "../types.js";
import { happyAgentPolicyStatusField, type HappyAgentPolicyStatus } from "./happyAgentPolicies.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/**
 * Who a person may create a secret for: `me` is the reader's own secret,
 * which nobody else sees; `team` is the organization's.
 */
export type HappyAgentClusterSecretOwner = "me" | "team";

/**
 * Who may see a secret: `global` is the cluster's catalog, the team's and each
 * member's own, and `agent` is one agent's, created by it or through its
 * request card. Either reaches an agent only through a grant or a share.
 */
export type HappyAgentClusterSecretScope = "global" | "agent";

/** How an agent holds a secret: a grant, owning it, or its owner sharing it. */
export type HappyAgentClusterSecretReachVia = "grant" | "owner" | "share";

/** Which agents a secret is given to, as the reader may see them. */
export interface HappyAgentClusterSecretReach {
    /** An agent secret's owner first, then its subagents; a global one's agent grants. */
    readonly agents: readonly {
        readonly id: string;
        /** The agent's title; `null` for an untitled agent or a subagent. */
        readonly name: string | null;
        readonly via: HappyAgentClusterSecretReachVia;
    }[];
    /** Agents of Surfaces the reader may not see: counted, never listed. */
    readonly hidden: number;
}

/**
 * The secret fields scopes and expiry add to the cluster's wire contract,
 * which `happy-desktop-client` does not carry yet; checked here until it
 * does. A cluster from before scopes sends none of them, and its secrets mean
 * what they meant then: the global catalog, no expiry, no reach it can name,
 * deleted by whoever manages.
 */
interface ClusterSecretScopeFields {
    readonly scope?: HappyAgentClusterSecretScope;
    readonly reach?: HappyAgentClusterSecretReach;
    readonly owner: HappyAgentClusterSecretOwner | "agent";
    readonly ownerAgentId?: string | null;
    readonly sharedWithAgentIds?: readonly string[];
    /** Epoch milliseconds on the cluster's clock. */
    readonly expiresAt?: number | null;
    /** How far an expiring agent secret may still be extended, on the cluster's clock. */
    readonly maxExpiresAt?: number | null;
    readonly access: { readonly delete?: boolean };
}

function fieldOf(value: object, key: string): unknown {
    return (value as Record<string, unknown>)[key];
}

function optionalOf(value: unknown, check: (present: unknown) => boolean): boolean {
    return value === undefined || check(value);
}

const isNumberOrNull = (value: unknown) => value === null || typeof value === "number";
const isStringOrNull = (value: unknown) => value === null || typeof value === "string";

function isReach(value: unknown): value is HappyAgentClusterSecretReach {
    if (typeof value !== "object" || value === null) return false;
    const agents = fieldOf(value, "agents");
    const hidden = fieldOf(value, "hidden");
    return (
        Array.isArray(agents) &&
        agents.every(
            (agent: unknown) =>
                typeof agent === "object" &&
                agent !== null &&
                typeof fieldOf(agent, "id") === "string" &&
                isStringOrNull(fieldOf(agent, "name")) &&
                ["grant", "owner", "share"].includes(fieldOf(agent, "via") as string),
        ) &&
        Number.isInteger(hidden) &&
        (hidden as number) >= 0
    );
}

function isClusterSecretScopeFields(value: object): value is ClusterSecretScopeFields {
    const access = fieldOf(value, "access");
    return (
        optionalOf(fieldOf(value, "scope"), (scope) => scope === "global" || scope === "agent") &&
        optionalOf(fieldOf(value, "reach"), isReach) &&
        ["me", "team", "agent"].includes(fieldOf(value, "owner") as string) &&
        optionalOf(fieldOf(value, "ownerAgentId"), (id) => id === null || typeof id === "string") &&
        optionalOf(
            fieldOf(value, "sharedWithAgentIds"),
            (ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"),
        ) &&
        optionalOf(fieldOf(value, "expiresAt"), isNumberOrNull) &&
        optionalOf(fieldOf(value, "maxExpiresAt"), isNumberOrNull) &&
        typeof access === "object" &&
        access !== null &&
        optionalOf(fieldOf(access, "delete"), (remove) => typeof remove === "boolean")
    );
}

/** The cluster's own clock beside a list read, in epoch milliseconds, when it sends one. */
function serverTimeOf(page: object): number | undefined {
    const serverTime = fieldOf(page, "serverTime");
    return typeof serverTime === "number" ? serverTime : undefined;
}

/** What the reader may do with a secret; `delete` alone is all a person has over an agent's. */
export type HappyAgentClusterSecretAccess = ClusterSecretAccess & { readonly delete: boolean };

interface HappyAgentClusterSecretFields {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly scope: HappyAgentClusterSecretScope;
    /** `agent` exactly when the scope is `agent`; a global secret is the team's or a member's. */
    readonly owner: HappyAgentClusterSecretOwner | "agent";
    /** Who it is given to, named where the reader may see the name. */
    readonly reach: HappyAgentClusterSecretReach;
    /** The agent that owns an `agent` secret; `null` for every other scope. */
    readonly ownerAgentId: string | null;
    /** The subagents an `agent` secret is shared with; empty for every other scope. */
    readonly sharedWithAgentIds: readonly string[];
    /** When the cluster deletes it, in epoch milliseconds on the cluster's clock; `null` keeps it. */
    readonly expiresAt: number | null;
    /** The latest an expiring `agent` secret may be extended to, on the cluster's clock. */
    readonly maxExpiresAt: number | null;
    /** What the reader may do with it. */
    readonly access: HappyAgentClusterSecretAccess;
    /** What a policy decided about it, where one applies to it. */
    readonly policy?: HappyAgentPolicyStatus;
    readonly uses: readonly HappyAgentClusterSecretUse[];
    /** Sent as `If-Match` by every change. */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/**
 * A git credential's public data. A git credential reads and writes; the
 * protocol package still names a `sign` operation the server no longer has.
 */
export type HappyAgentClusterGitCredentialPublic = Omit<
    ClusterGitCredentialPublic,
    "operations"
> & {
    readonly operations: readonly ("read" | "write")[];
};

/**
 * Where an endpoint's requests go when a tunnel carries them: the tunnel, and
 * the upstream the tunnel machine sends them to.
 */
export interface HappyAgentClusterEndpointVia {
    readonly tunnel: {
        readonly tunnelId: string;
        readonly upstream: {
            readonly scheme: "http" | "https";
            readonly host: string;
            readonly port: number;
        };
        readonly hostHeader?: string;
    };
}

/**
 * An endpoint's public data. A tunnel route may add no credential at all
 * (`none`) and names its tunnel in `via`; `happy-desktop-client` does
 * not carry either yet, so they are read here until it does.
 */
export type HappyAgentClusterEndpointPublic = Omit<ClusterEndpointPublic, "algorithm"> & {
    readonly algorithm: ClusterEndpointPublic["algorithm"] | { readonly kind: "none" };
    readonly via?: HappyAgentClusterEndpointVia;
};

/**
 * What a secret is for. `otp`, a 2FA secret's only use, is the cluster's but
 * not yet `happy-desktop-client`'s.
 */
export type HappyAgentClusterSecretUse = ClusterSecretUse | "otp";

/** How a 2FA secret's codes are made. */
export type HappyAgentClusterTotpAlgorithm = "SHA1" | "SHA256" | "SHA512";

/** How many digits a 2FA code has. */
export type HappyAgentClusterTotpDigits = 6 | 7 | 8;

/**
 * A 2FA (TOTP) secret's public data: the site and account it signs in to,
 * when the cluster knows them, and how its codes are made. The seed is never
 * part of it. `happy-desktop-client` does not carry the type yet, so it
 * is read here until it does.
 */
export interface HappyAgentClusterTotpPublic {
    readonly issuer?: string;
    readonly account?: string;
    readonly algorithm: HappyAgentClusterTotpAlgorithm;
    readonly digits: HappyAgentClusterTotpDigits;
    /** Seconds each code lasts. */
    readonly period: number;
}

/**
 * A 2FA secret's seed as typed: the setup key a site shows, or the
 * `otpauth://` link in its QR code, from which the cluster also reads the
 * issuer, account and code settings that `public` leaves out. On an edit,
 * `{ seed: null }` keeps the stored seed.
 */
export type HappyAgentClusterTotpMaterial =
    | { readonly seed: string }
    | { readonly seed: null }
    | { readonly uri: string };

/** One catalog secret as metadata. Its value is write-only and never enters this shape. */
export type HappyAgentClusterSecret = HappyAgentClusterSecretFields &
    (
        | { readonly type: "endpoint"; readonly public: HappyAgentClusterEndpointPublic }
        | { readonly type: "ssh_key"; readonly public: ClusterSshKeyPublic }
        | { readonly type: "git_credential"; readonly public: HappyAgentClusterGitCredentialPublic }
        | { readonly type: "environment"; readonly public: ClusterEnvironmentPublic }
        | { readonly type: "totp"; readonly public: HappyAgentClusterTotpPublic }
        | {
              readonly type: "oidc";
              readonly public: ClusterOidcPublic;
              /** What an outside service is told to trust; its issuer is `null` while the server can issue no tokens. */
              readonly oidc: ClusterOidcIdentity;
          }
    );

/** A bot or a task a person may give a secret to. */
export interface HappyAgentClusterSecretAgentChoice {
    /** The ID of the bot's or the task's own agent, which a grant names. */
    readonly agentId: string;
    readonly name: string;
    readonly kind: "bot" | "task";
}

/**
 * One 2FA code as the cluster made it. `expiresAt` and `startedAt` are moved
 * onto this machine's clock by the cluster's `serverTime`, so a countdown
 * reaches zero when the cluster starts making the next code.
 */
export interface HappyAgentClusterSecretCode {
    readonly code: string;
    /** When this code stops working, in epoch milliseconds on this machine's clock. */
    readonly expiresAt: number;
    /** When it started working, `period` seconds before it expires, on this machine's clock. */
    readonly startedAt: number;
    /** Seconds each code lasts. */
    readonly period: number;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * A new secret with its write-only material, always global: people never
 * create an agent's. Role rules are not edited here yet. `expiresIn`, in
 * seconds from when the cluster stores it, is measured on the cluster's clock
 * and so needs no correction for this one's.
 */
export type HappyAgentClusterSecretCreateInput = (
    | DistributiveOmit<CreateClusterSecretRequest, "mutationId" | "roles">
    | HappyAgentClusterTotpCreateInput
) & {
    readonly expiresIn?: number;
};

/**
 * A new 2FA secret, which `happy-desktop-client` cannot send yet. With
 * a link, what `public` leaves out is read from the link.
 */
export interface HappyAgentClusterTotpCreateInput {
    readonly type: "totp";
    readonly name: string;
    readonly description?: string;
    readonly owner?: HappyAgentClusterSecretOwner;
    readonly uses: readonly "otp"[];
    readonly public: Partial<HappyAgentClusterTotpPublic>;
    readonly material: { readonly seed: string } | { readonly uri: string };
}

/**
 * A secret's new public metadata, of its own type. What the cluster derives
 * from the value (an SSH key's public key and fingerprint, an environment's
 * variable names) may be left out or sent as stored; it is kept either way.
 */
export type HappyAgentClusterSecretPublicChange =
    | {
          readonly targets: readonly {
              readonly host: string;
              readonly ports?: readonly number[];
              readonly pathPrefixes?: readonly string[];
              readonly methods?: readonly string[];
          }[];
          readonly algorithm:
              | {
                    readonly kind: "headers";
                    readonly headers: readonly {
                        readonly name: string;
                        readonly prefix?: string;
                    }[];
                }
              | { readonly kind: "none" };
          readonly via?: HappyAgentClusterEndpointVia;
      }
    | {
          readonly hosts: readonly string[];
          readonly ports?: readonly number[];
          readonly knownHosts?: readonly string[];
      }
    | {
          readonly server: string;
          readonly port?: number;
          readonly method:
              | { readonly kind: "ssh_key"; readonly knownHosts?: readonly string[] }
              | { readonly kind: "password"; readonly username: string }
              | { readonly kind: "token"; readonly username?: string };
          readonly repos?: readonly string[];
          readonly operations: readonly ("read" | "write")[];
          readonly expiresAt?: number;
      }
    | { readonly variables: readonly string[] }
    | Partial<HappyAgentClusterTotpPublic>
    | ClusterOidcPublic;

/**
 * What an edit changes; an omitted field stays as it is. Material replaces the
 * whole value. A new `public` without material keeps the stored value, which
 * the cluster allows only while it changes metadata, never where the value goes.
 */
export interface HappyAgentClusterSecretUpdateInput {
    readonly name?: string;
    readonly description?: string;
    readonly public?: HappyAgentClusterSecretPublicChange;
    readonly uses?: readonly HappyAgentClusterSecretUse[];
    readonly material?: ClusterSecretMaterial | HappyAgentClusterTotpMaterial;
}

export interface HappyAgentClusterSecretsSnapshot {
    /** True until the cluster first answers, so "no secrets" is never claimed early. */
    readonly loading: boolean;
    /** Why the first read failed. A later successful read clears it. */
    readonly error?: UserError;
    readonly secrets: readonly HappyAgentClusterSecret[];
    /** The owners the reader's role may create a secret for; empty when it may create none. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    /** Whether the server keeps OIDC identities; without it the type is not offered. */
    readonly oidcSupported: boolean;
    /**
     * How far the cluster's clock is ahead of this one, in milliseconds, as of
     * the last read: a secret expires at `expiresAt - serverClockOffset` here.
     */
    readonly serverClockOffset: number;
}

/** Settings › Secrets on Happy Cloud: the organization's typed secret catalog. */
export interface HappyAgentClusterSecretsStore {
    get(): HappyAgentClusterSecretsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Creates one secret and gives its ID when the cluster names it; rejects with a displayable refusal. */
    secretCreate(input: HappyAgentClusterSecretCreateInput): Promise<string | undefined>;
    /**
     * Changes one secret at `version`, the one the person's form was opened
     * at. When someone changed it since, the current secret replaces the stale
     * one and the promise rejects, so the person sees what changed first.
     */
    secretUpdate(
        secretId: string,
        version: string,
        input: HappyAgentClusterSecretUpdateInput,
    ): Promise<void>;
    /**
     * Deletes one secret at `version`; one already gone counts as deleted. An
     * agent's secret, which a person never manages, is deleted at whatever
     * version it is.
     */
    secretDelete(secretId: string, version: string): Promise<void>;
    /**
     * Moves one secret to the team or makes it the reader's own, at `version`,
     * keeping its values and grants. Rejects with the server's own reason, such
     * as a missing permission; a stale version adopts the current secret first.
     */
    secretOwnerChange(
        secretId: string,
        version: string,
        owner: HappyAgentClusterSecretOwner,
    ): Promise<void>;
    /**
     * Gives one secret to an agent, or takes it back. Rejects with the
     * server's own reason, such as a policy that refuses it.
     */
    secretAttach(secretId: string, agentId: string): Promise<void>;
    secretDetach(secretId: string, agentId: string): Promise<void>;
    /** The live bots and tasks the reader may see, bots first, read as a picker opens. */
    agentChoicesRead(): Promise<readonly HappyAgentClusterSecretAgentChoice[]>;
    /**
     * A 2FA secret's current code, for a reader who may use it. Read only
     * while the code is on screen; the seed never leaves the cluster.
     */
    secretCodeRead(secretId: string): Promise<HappyAgentClusterSecretCode>;
    [Symbol.dispose](): void;
}

export interface HappyAgentClusterSecretsStoreDeps {
    readonly client: Pick<
        HappyAgentClient,
        | "createClusterSecret"
        | "deleteClusterSecret"
        | "getClusterSecret"
        | "grantClusterSecret"
        | "listBots"
        | "listClusterSecrets"
        | "listTasks"
        | "revokeClusterSecret"
        | "updateClusterSecret"
    >;
    /** The cluster's own routes, for the reader's role permissions. */
    readonly request: HappyCloudRequest;
    /** The connection's events; each cluster secret event reads the list again. */
    readonly sync?: HappyAgentSync;
    /** This machine's clock, for the cluster's clock offset and expiry reads. */
    readonly now?: () => number;
}

const EMPTY: HappyAgentClusterSecretsSnapshot = {
    loading: true,
    secrets: [],
    owners: [],
    oidcSupported: false,
    serverClockOffset: 0,
};
/**
 * How long after a secret's expiry, on the cluster's clock, the list is read
 * again. The cluster stops listing it at that instant, so the read that
 * removes the row lands a moment after the countdown reaches zero.
 */
const EXPIRY_READ_DELAY_MS = 250;
/** The longest a timer can wait; a later expiry is read once on the way and scheduled again. */
const TIMER_MAX_MS = 2 ** 31 - 1;
/**
 * A watched list is also read again this often: the reader's role, which says
 * what they may create, has no event, and a secret the role newly reveals or
 * hides announces nothing to this reader.
 */
const POLL_INTERVAL_MS = 4_000;
/**
 * The events that change what the list shows. Each is a hint answered by one
 * read; `cluster_secret.removed` is also how a secret that expired leaves.
 */
const CLUSTER_SECRET_EVENTS = [
    "cluster_secret.created",
    "cluster_secret.updated",
    "cluster_secret.attached",
    "cluster_secret.detached",
    "cluster_secret.removed",
    "cluster_secrets.changed",
] as const;
const PAGE_SIZE = 100;
const CONFLICT_MESSAGE =
    "Someone changed this secret while you were editing it. Its current details are shown now; save again to replace them.";

/**
 * The cluster's typed secret catalog.
 *
 * Read while watched, on every cluster secret event, every few seconds, and
 * after each change this store makes. Values travel only in the outgoing create and update bodies;
 * the store keeps the cluster's metadata answer and nothing the caller typed.
 */
export function happyAgentClusterSecretsStoreCreate(
    deps: HappyAgentClusterSecretsStoreDeps,
): HappyAgentClusterSecretsStore {
    const store = createStore<HappyAgentClusterSecretsSnapshot>()(() => EMPTY);
    const listeners = new Set<() => void>();
    const mutations = new Set<AbortController>();
    let disposed = false;
    let reading: AbortController | undefined;
    let readAgain = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let follower: AbortController | undefined;
    /** Counts settled changes, so a read that started before one is not trusted after it. */
    let writes = 0;

    const timerCancel = (): void => {
        if (timer === undefined) return;
        clearTimeout(timer);
        timer = undefined;
    };

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, POLL_INTERVAL_MS);
    };

    const secretsSet = (next: readonly HappyAgentClusterSecret[]): void => {
        const current = store.getState();
        const secrets = referencesPreserve(current.secrets, next);
        if (secrets !== current.secrets) store.setState({ secrets }, false);
    };

    const secretAdopt = (secret: HappyAgentClusterSecret): void => {
        const current = store.getState().secrets;
        secretsSet(
            current.some((existing) => existing.id === secret.id)
                ? current.map((existing) => (existing.id === secret.id ? secret : existing))
                : [secret, ...current],
        );
    };

    const secretForget = (secretId: string): void => {
        secretsSet(store.getState().secrets.filter((secret) => secret.id !== secretId));
    };

    const now = deps.now ?? Date.now;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;

    const expiryTimerCancel = (): void => {
        if (expiryTimer === undefined) return;
        clearTimeout(expiryTimer);
        expiryTimer = undefined;
    };

    /** Reads again just after the soonest expiry, so an expired secret leaves on time. */
    const expirySchedule = (): void => {
        expiryTimerCancel();
        if (disposed || listeners.size === 0) return;
        const { secrets, serverClockOffset } = store.getState();
        let soonest: number | undefined;
        for (const secret of secrets)
            if (secret.expiresAt !== null && (soonest === undefined || secret.expiresAt < soonest))
                soonest = secret.expiresAt;
        if (soonest === undefined) return;
        const delay = Math.min(
            TIMER_MAX_MS,
            Math.max(0, soonest - serverClockOffset - now()) + EXPIRY_READ_DELAY_MS,
        );
        expiryTimer = setTimeout(() => {
            expiryTimer = undefined;
            load();
        }, delay);
    };

    const pagesRead = async (signal: AbortSignal, oidc: boolean) => {
        const secrets: HappyAgentClusterSecret[] = [];
        let cursor: string | undefined;
        let serverClockOffset: number | undefined;
        do {
            const page = await deps.client.listClusterSecrets(
                {
                    limit: PAGE_SIZE,
                    ...(oidc ? { include: "oidc" as const } : {}),
                    ...(cursor === undefined ? {} : { cursor }),
                },
                { signal },
            );
            // The first page's clock is the one the whole list was read at.
            const serverTime = serverTimeOf(page);
            if (serverClockOffset === undefined && serverTime !== undefined)
                serverClockOffset = serverTime - now();
            // A 2FA secret is listed too, though the protocol package's page type has none.
            const listed: readonly HappyAgentClusterSecretWire[] = page.secrets;
            // A newer server may list a type this window cannot draw; the rest still show.
            secrets.push(
                ...listed
                    .filter((secret) => Object.hasOwn(SECRET_TYPES, secret.type))
                    .map(happyAgentClusterSecretProject),
            );
            const next = page.nextCursor ?? undefined;
            if (next !== undefined && next === cursor)
                throw new Error("Happy Cloud returned a repeating secrets cursor.");
            cursor = next;
        } while (cursor !== undefined);
        return { secrets, serverClockOffset: serverClockOffset ?? 0 };
    };

    const readAll = async (signal: AbortSignal) => {
        const oidcSupported = happyAgentHealthCapability(deps.sync?.health(), "oidcSecrets");
        const [permissions, { secrets, serverClockOffset }] = await Promise.all([
            deps.request("GET", "v0/permissions"),
            pagesRead(signal, oidcSupported),
        ]);
        return {
            secrets,
            oidcSupported,
            serverClockOffset,
            owners: happyAgentClusterSecretOwnersRead(permissions),
        };
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading !== undefined) {
            readAgain = true;
            return;
        }
        timerCancel();
        const controller = new AbortController();
        reading = controller;
        readAgain = false;
        const startedAt = writes;
        void readAll(controller.signal)
            .then(
                ({ secrets, owners, oidcSupported, serverClockOffset }) => {
                    if (disposed || reading !== controller) return;
                    // A change settled while this read was out, so it may predate it.
                    if (writes !== startedAt) {
                        readAgain = true;
                        return;
                    }
                    const current = store.getState();
                    store.setState(
                        {
                            loading: false,
                            secrets: referencesPreserve(current.secrets, secrets),
                            owners: referencesPreserve(current.owners, owners),
                            oidcSupported,
                            serverClockOffset,
                        },
                        true,
                    );
                    expirySchedule();
                },
                (error: unknown) => {
                    if (disposed || reading !== controller || controller.signal.aborted) return;
                    if (store.getState().loading)
                        store.setState(
                            { loading: false, error: happyAgentUserError(error) },
                            false,
                        );
                },
            )
            .finally(() => {
                if (reading !== controller) return;
                reading = undefined;
                if (readAgain) load();
                else schedule();
            });
    }

    const follow = (): void => {
        const sync = deps.sync;
        if (!sync || disposed || follower !== undefined || listeners.size === 0) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: CLUSTER_SECRET_EVENTS,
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
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        timerCancel();
        expiryTimerCancel();
        reading?.abort();
        reading = undefined;
        readAgain = false;
    };

    /** Runs one change, then reads the list again whatever its outcome. */
    const mutate = async <T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> => {
        if (disposed) throw new UserError(t().desktop.secrets.storeUnavailable);
        const controller = new AbortController();
        mutations.add(controller);
        try {
            return await run(controller.signal);
        } finally {
            mutations.delete(controller);
            writes += 1;
            load();
        }
    };

    /** Shows the current secret a `409` carries. */
    const conflictShow = (current: HappyAgentClusterSecretWire): void => {
        const secret = happyAgentClusterSecretProject(current);
        // A conflict's secret carries no reach; the shown one stands until the read after it.
        const shown = store.getState().secrets.find((each) => each.id === secret.id);
        secretAdopt(
            "reach" in current || shown === undefined ? secret : { ...secret, reach: shown.reach },
        );
    };

    /** Adopts the current secret a `409` carries and says why nothing changed. */
    const conflictAdopt = (error: HappyAgentApiError): UserError => {
        const current = happyAgentClusterSecretRead(error.body?.secret);
        if (current) conflictShow(current);
        return new UserError(CONFLICT_MESSAGE, "conflict", error);
    };

    /**
     * A change that names `public` or `uses`, or changes a 2FA secret, which
     * `happy-desktop-client` does not carry yet, sent as the cluster's
     * own `PATCH`, as an owner move is.
     */
    const metadataUpdate = async (
        secretId: string,
        version: string,
        input: HappyAgentClusterSecretUpdateInput,
        signal: AbortSignal,
    ) => {
        try {
            const answer = await deps.request(
                "PATCH",
                `v0/cluster/secrets/${encodeURIComponent(secretId)}`,
                { ...input, mutationId: globalThis.crypto.randomUUID() },
                { "if-match": version },
                signal,
            );
            const secret = happyAgentClusterSecretRead(
                (answer as { readonly secret?: unknown } | undefined)?.secret,
            );
            if (secret && !disposed) secretAdopt(happyAgentClusterSecretProject(secret));
        } catch (error) {
            if (error instanceof HappyCloudRequestRefusal && error.status === 409) {
                const current = happyAgentClusterSecretRead(
                    (error.body as { readonly secret?: unknown } | undefined)?.secret,
                );
                if (current) conflictShow(current);
                throw new UserError(CONFLICT_MESSAGE, "conflict", error);
            }
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                secretForget(secretId);
                throw new UserError(t().desktop.secrets.gone, "not_found", error);
            }
            throw happyAgentUserError(error);
        }
    };

    /**
     * Shows who has a secret as soon as a grant changed it. The list is read
     * after every change anyway, so a failure here only leaves that to it.
     */
    const reachRead = async (secretId: string, signal: AbortSignal): Promise<void> => {
        try {
            const answer = await deps.client.getClusterSecret(secretId, { signal });
            const secret = happyAgentClusterSecretRead(answer.secret);
            if (secret && !disposed) secretAdopt(happyAgentClusterSecretProject(secret));
        } catch {
            // The change itself was made.
        }
    };

    const grantChange = (secretId: string, agentId: string, kind: "grant" | "revoke") =>
        mutate(async (signal) => {
            const target = { type: "agent" as const, id: agentId };
            const request = { mutationId: globalThis.crypto.randomUUID() };
            try {
                if (kind === "grant")
                    await deps.client.grantClusterSecret(secretId, target, request, { signal });
                else await deps.client.revokeClusterSecret(secretId, target, request, { signal });
            } catch (error) {
                throw happyAgentUserError(error);
            }
            await reachRead(secretId, signal);
        });

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                follow();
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
        secretCreate: (input) =>
            mutate(async (signal) => {
                if (input.type === "totp") {
                    const answer = await deps
                        .request(
                            "POST",
                            "v0/cluster/secrets",
                            { ...input, mutationId: globalThis.crypto.randomUUID() },
                            undefined,
                            signal,
                        )
                        .catch((error: unknown) => {
                            throw happyAgentUserError(error);
                        });
                    const secret = happyAgentClusterSecretRead(
                        (answer as { readonly secret?: unknown } | undefined)?.secret,
                    );
                    if (secret && !disposed) secretAdopt(happyAgentClusterSecretProject(secret));
                    return secret?.id;
                }
                try {
                    const response = await deps.client.createClusterSecret(
                        { ...input, mutationId: globalThis.crypto.randomUUID() },
                        { signal },
                    );
                    if (!disposed) secretAdopt(happyAgentClusterSecretProject(response.secret));
                    return response.secret.id;
                } catch (error) {
                    throw happyAgentUserError(error);
                }
            }),
        secretAttach: (secretId, agentId) => grantChange(secretId, agentId, "grant"),
        secretDetach: (secretId, agentId) => grantChange(secretId, agentId, "revoke"),
        async agentChoicesRead() {
            if (disposed) throw new UserError(t().desktop.secrets.storeUnavailable);
            try {
                const [{ bots }, { tasks }] = await Promise.all([
                    deps.client.listBots(),
                    deps.client.listTasks({ scope: "all" }),
                ]);
                return [
                    ...bots
                        .filter((bot) => bot.archivedAt === null)
                        .map((bot) => ({
                            agentId: bot.agent.id,
                            name: bot.name,
                            kind: "bot" as const,
                        })),
                    // The server lists tasks oldest first; the newest are likelier wanted.
                    ...tasks
                        .filter((task) => task.archivedAt === null && !task.archivingAt)
                        .reverse()
                        .map((task) => ({
                            agentId: task.agent.id,
                            name: task.name,
                            kind: "task" as const,
                        })),
                ];
            } catch (error) {
                throw happyAgentUserError(error);
            }
        },
        secretUpdate: (secretId, version, input) =>
            mutate(async (signal) => {
                const totp =
                    store.getState().secrets.find((secret) => secret.id === secretId)?.type ===
                    "totp";
                if (totp || input.public !== undefined || input.uses !== undefined) {
                    await metadataUpdate(secretId, version, input, signal);
                    return;
                }
                const request = updateRequest(input);
                if (request === undefined) return;
                try {
                    const response = await deps.client.updateClusterSecret(secretId, request, {
                        ifMatch: version,
                        signal,
                    });
                    if (!disposed) secretAdopt(happyAgentClusterSecretProject(response.secret));
                } catch (error) {
                    if (error instanceof HappyAgentApiError && error.status === 409)
                        throw conflictAdopt(error);
                    if (error instanceof HappyAgentApiError && error.status === 404) {
                        secretForget(secretId);
                        throw new UserError(t().desktop.secrets.gone, "not_found", error);
                    }
                    throw happyAgentUserError(error);
                }
            }),
        secretDelete: (secretId, version) =>
            mutate(async (signal) => {
                const secret = store.getState().secrets.find((each) => each.id === secretId);
                // A person deletes an agent's secret without managing it, so at no version.
                const versioned = !(secret?.scope === "agent" && !secret.access.manage);
                try {
                    await deps.client.deleteClusterSecret(
                        secretId,
                        { mutationId: globalThis.crypto.randomUUID() },
                        versioned ? { ifMatch: version, signal } : { signal },
                    );
                    secretForget(secretId);
                } catch (error) {
                    if (error instanceof HappyAgentApiError && error.status === 409)
                        throw conflictAdopt(error);
                    if (error instanceof HappyAgentApiError && error.status === 404) {
                        secretForget(secretId);
                        return;
                    }
                    throw happyAgentUserError(error);
                }
            }),
        secretOwnerChange: (secretId, version, owner) =>
            mutate(async (signal) => {
                try {
                    const answer = await deps.request(
                        "PATCH",
                        `v0/cluster/secrets/${encodeURIComponent(secretId)}`,
                        { owner, mutationId: globalThis.crypto.randomUUID() },
                        { "if-match": version },
                        signal,
                    );
                    const secret = happyAgentClusterSecretRead(
                        (answer as { readonly secret?: unknown } | undefined)?.secret,
                    );
                    if (secret && !disposed) secretAdopt(happyAgentClusterSecretProject(secret));
                } catch (error) {
                    if (error instanceof HappyCloudRequestRefusal && error.status === 409) {
                        const current = happyAgentClusterSecretRead(
                            (error.body as { readonly secret?: unknown } | undefined)?.secret,
                        );
                        if (current) conflictShow(current);
                        throw new UserError(CONFLICT_MESSAGE, "conflict", error);
                    }
                    if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                        secretForget(secretId);
                        throw new UserError(t().desktop.secrets.gone, "not_found", error);
                    }
                    throw happyAgentUserError(error);
                }
            }),
        async secretCodeRead(secretId) {
            if (disposed) throw new UserError(t().desktop.secrets.storeUnavailable);
            let answer: unknown;
            try {
                answer = await deps.request(
                    "GET",
                    `v0/cluster/secrets/${encodeURIComponent(secretId)}/code`,
                );
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 404)
                    throw new UserError(t().desktop.secrets.noTwoFactor, "not_found", error);
                throw happyAgentUserError(error);
            }
            const code = happyAgentClusterSecretCodeRead(answer, now());
            if (code === undefined) throw new UserError(t().desktop.secrets.codeUnreadable);
            return code;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            for (const controller of mutations) controller.abort();
            mutations.clear();
            listeners.clear();
        },
    };
}

/** A 2FA secret as the cluster sends it; `happy-desktop-client` does not know the type yet. */
type ClusterTotpSecret = Omit<
    Extract<ClusterSecret, { readonly type: "environment" }>,
    "type" | "public" | "uses"
> & {
    readonly type: "totp";
    readonly public: HappyAgentClusterTotpPublic;
    readonly uses: readonly HappyAgentClusterSecretUse[];
};

/** One secret as the cluster sends it, of a type the protocol package knows or a 2FA secret. */
export type HappyAgentClusterSecretWire = ClusterSecret | ClusterTotpSecret;

/** Every type this window can draw; the type checker keeps it complete. */
const SECRET_TYPES: Readonly<Record<HappyAgentClusterSecretWire["type"], true>> = {
    endpoint: true,
    ssh_key: true,
    git_credential: true,
    environment: true,
    totp: true,
    oidc: true,
};

/**
 * One secret off the wire, or `undefined` when it is not one. The protocol
 * package requires `reach.workspaces`, which clusters before workspace grants
 * never send, so a reach without it reads as one with none. A 2FA secret's
 * shared fields are checked against the protocol's schema as an empty
 * environment's would be, and its own public data here.
 */
export function happyAgentClusterSecretRead(
    value: unknown,
): HappyAgentClusterSecretWire | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const reach = fieldOf(value, "reach");
    const read =
        typeof reach === "object" && reach !== null && fieldOf(reach, "workspaces") === undefined
            ? { ...value, reach: { ...reach, workspaces: [] } }
            : value;
    if (fieldOf(read, "type") === "totp") {
        const uses = fieldOf(read, "uses");
        const shared = {
            ...read,
            type: "environment",
            uses: ["environment"],
            public: { variables: [] },
        };
        return Value.Check(clusterSecretSchema, shared) &&
            totpPublicRead(fieldOf(read, "public")) !== undefined &&
            Array.isArray(uses) &&
            uses.every((use: unknown) => use === "otp")
            ? (read as ClusterTotpSecret)
            : undefined;
    }
    return Value.Check(clusterSecretSchema, read) ? read : undefined;
}

/** A 2FA secret's public data, copied field by field, or `undefined` when it is not one. */
function totpPublicRead(value: unknown): HappyAgentClusterTotpPublic | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const issuer = fieldOf(value, "issuer");
    const account = fieldOf(value, "account");
    const algorithm = fieldOf(value, "algorithm");
    const digits = fieldOf(value, "digits");
    const period = fieldOf(value, "period");
    if (algorithm !== "SHA1" && algorithm !== "SHA256" && algorithm !== "SHA512") return undefined;
    if (digits !== 6 && digits !== 7 && digits !== 8) return undefined;
    if (typeof period !== "number" || !Number.isInteger(period) || period <= 0) return undefined;
    if (!optionalOf(issuer, (text) => typeof text === "string")) return undefined;
    if (!optionalOf(account, (text) => typeof text === "string")) return undefined;
    return {
        ...(typeof issuer === "string" ? { issuer } : {}),
        ...(typeof account === "string" ? { account } : {}),
        algorithm,
        digits,
        period,
    };
}

/**
 * A code read's answer with its times moved onto this machine's clock, or
 * `undefined` when it is not one. `now` is this machine's clock as the answer
 * arrived; the cluster's `serverTime` beside it says how far the two differ.
 */
export function happyAgentClusterSecretCodeRead(
    answer: unknown,
    now: number,
): HappyAgentClusterSecretCode | undefined {
    if (typeof answer !== "object" || answer === null) return undefined;
    const code = fieldOf(answer, "code");
    const expiresAt = fieldOf(answer, "expiresAt");
    const period = fieldOf(answer, "period");
    const serverTime = fieldOf(answer, "serverTime");
    if (typeof code !== "string" || !/^[0-9]{6,8}$/u.test(code)) return undefined;
    if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return undefined;
    if (typeof period !== "number" || !Number.isInteger(period) || period <= 0) return undefined;
    const offset =
        typeof serverTime === "number" && Number.isFinite(serverTime) ? serverTime - now : 0;
    const local = expiresAt - offset;
    return { code, expiresAt: local, startedAt: local - period * 1_000, period };
}

/** Copies the metadata field by field, so a value the cluster ever sent would not be kept. */
export function happyAgentClusterSecretProject(
    secret: HappyAgentClusterSecretWire,
): HappyAgentClusterSecret {
    const scoped: object = secret;
    if (!isClusterSecretScopeFields(scoped))
        throw new Error("Happy Cloud sent a secret with an unreadable scope.");
    const fields: HappyAgentClusterSecretFields = {
        id: secret.id,
        name: secret.name,
        description: secret.description,
        ...scopeProject(scoped),
        access: {
            use: secret.access.use,
            manage: secret.access.manage,
            attach: secret.access.attach,
            delete: scoped.access.delete ?? secret.access.manage,
        },
        ...happyAgentPolicyStatusField(fieldOf(scoped, "policy")),
        uses: secret.uses,
        version: secret.version,
        createdAt: secret.createdAt,
        updatedAt: secret.updatedAt,
    };
    switch (secret.type) {
        case "endpoint":
            return { ...fields, type: secret.type, public: endpointPublicProject(secret.public) };
        case "ssh_key":
            return { ...fields, type: secret.type, public: secret.public };
        case "git_credential":
            return {
                ...fields,
                type: secret.type,
                public: {
                    ...secret.public,
                    operations: secret.public.operations.filter(
                        (operation) => operation === "read" || operation === "write",
                    ),
                },
            };
        case "environment":
            return { ...fields, type: secret.type, public: secret.public };
        case "oidc":
            return {
                ...fields,
                type: secret.type,
                public: secret.public,
                oidc: {
                    issuer: secret.oidc.issuer,
                    subject: secret.oidc.subject,
                    audience: secret.oidc.audience,
                    algorithm: secret.oidc.algorithm,
                    tokenSeconds: secret.oidc.tokenSeconds,
                },
            };
        case "totp": {
            const totp = totpPublicRead(secret.public);
            if (totp === undefined) throw new Error("Happy Cloud sent an unreadable 2FA secret.");
            return { ...fields, type: secret.type, public: totp };
        }
    }
}

function endpointPublicProject(endpoint: ClusterEndpointPublic): HappyAgentClusterEndpointPublic {
    const wire: object = endpoint;
    const algorithm = fieldOf(wire, "algorithm");
    const via = viaRead(fieldOf(wire, "via"));
    return {
        targets: endpoint.targets,
        algorithm:
            typeof algorithm === "object" &&
            algorithm !== null &&
            fieldOf(algorithm, "kind") === "none"
                ? { kind: "none" }
                : endpoint.algorithm,
        ...(via === undefined ? {} : { via }),
    };
}

function viaRead(value: unknown): HappyAgentClusterEndpointVia | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const tunnel = fieldOf(value, "tunnel");
    if (typeof tunnel !== "object" || tunnel === null) return undefined;
    const tunnelId = fieldOf(tunnel, "tunnelId");
    const upstream = fieldOf(tunnel, "upstream");
    if (typeof tunnelId !== "string" || typeof upstream !== "object" || upstream === null)
        return undefined;
    const scheme = fieldOf(upstream, "scheme");
    const host = fieldOf(upstream, "host");
    const port = fieldOf(upstream, "port");
    const hostHeader = fieldOf(tunnel, "hostHeader");
    if ((scheme !== "http" && scheme !== "https") || typeof host !== "string") return undefined;
    if (typeof port !== "number" || !Number.isInteger(port)) return undefined;
    return {
        tunnel: {
            tunnelId,
            upstream: { scheme, host, port },
            ...(typeof hostHeader === "string" ? { hostHeader } : {}),
        },
    };
}

function scopeProject(
    fields: ClusterSecretScopeFields,
): Pick<
    HappyAgentClusterSecretFields,
    | "scope"
    | "owner"
    | "reach"
    | "ownerAgentId"
    | "sharedWithAgentIds"
    | "expiresAt"
    | "maxExpiresAt"
> {
    const reach = fields.reach;
    return {
        scope: fields.scope ?? "global",
        reach: {
            agents: (reach?.agents ?? []).map((agent) => ({
                id: agent.id,
                name: agent.name,
                via: agent.via,
            })),
            hidden: reach?.hidden ?? 0,
        },
        owner: fields.owner,
        ownerAgentId: fields.ownerAgentId ?? null,
        sharedWithAgentIds: [...(fields.sharedWithAgentIds ?? [])],
        expiresAt: fields.expiresAt ?? null,
        maxExpiresAt: fields.maxExpiresAt ?? null,
    };
}

/** Which owners `secrets.manage` (team) and `secrets.own` (me) let the reader create for. */
export function happyAgentClusterSecretOwnersRead(
    permissions: unknown,
): readonly HappyAgentClusterSecretOwner[] {
    const granted =
        typeof permissions === "object" && permissions !== null && "granted" in permissions
            ? permissions.granted
            : undefined;
    const has = (id: string) => Array.isArray(granted) && granted.includes(id);
    return [
        ...(has("secrets.manage") ? (["team"] as const) : []),
        ...(has("secrets.own") ? (["me"] as const) : []),
    ];
}

/** The client's update request; a 2FA secret's change never comes here, but through `metadataUpdate`. */
function updateRequest(
    input: HappyAgentClusterSecretUpdateInput,
): UpdateClusterSecretRequest | undefined {
    const mutationId = globalThis.crypto.randomUUID();
    const { name, description, material } = input;
    if (material !== undefined)
        return {
            material: material as ClusterSecretMaterial,
            mutationId,
            ...(name === undefined ? {} : { name }),
            ...(description === undefined ? {} : { description }),
        };
    if (name !== undefined)
        return { name, mutationId, ...(description === undefined ? {} : { description }) };
    if (description !== undefined) return { description, mutationId };
    return undefined;
}

const UNAVAILABLE: HappyAgentClusterSecretsSnapshot = {
    loading: false,
    secrets: [],
    owners: [],
    oidcSupported: false,
    serverClockOffset: 0,
};

/** A settled stand-in while no Happy Cloud catalog is shown. */
export const happyAgentClusterSecretsStoreNoop: HappyAgentClusterSecretsStore = {
    get: () => UNAVAILABLE,
    subscribe: () => () => undefined,
    secretCreate: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretUpdate: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretDelete: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretOwnerChange: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretAttach: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretDetach: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    agentChoicesRead: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    secretCodeRead: () => Promise.reject(new UserError(t().desktop.secrets.cloudUnavailable)),
    [Symbol.dispose]: () => undefined,
};
