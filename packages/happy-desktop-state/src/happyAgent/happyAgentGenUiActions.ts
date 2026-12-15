import { HappyAgentApiError, type HappyAgentClient } from "@slopus/happy-agent-client";
import { UserError } from "../types.js";
import {
    happyAgentGenUiCardActionsPath,
    type HappyAgentGenUiCard,
} from "./happyAgentGenUiActionResult.js";
import type { HappyAgentGenUiActionResultsStore } from "./happyAgentGenUiActionResultsStore.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import type {
    HappyAgentClusterSecret,
    HappyAgentClusterSecretCreateInput,
    HappyAgentClusterSecretOwner,
    HappyAgentClusterSecretUpdateInput,
} from "./happyAgentClusterSecretsStore.js";
import {
    happyAgentClusterSecretOwnersRead,
    happyAgentClusterSecretProject,
    happyAgentClusterSecretRead,
} from "./happyAgentClusterSecretsStore.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { type HappyAgentSecret, happyAgentSecretProject } from "./happyAgentSecretsStore.js";

/**
 * The card a Gen UI document was read from: an artifact version, or the inline
 * card a tool call showed and the server recorded. Its actions are sent against
 * it, and `origin` says whether an agent made it: `message` and the secret
 * actions go to that agent, so without one they cannot run.
 */
export type HappyAgentGenUiSource = HappyAgentGenUiCard & {
    readonly origin: boolean;
    /** The agent that made the card, whose conversation its actions are told in. */
    readonly originAgentId: string | null;
    readonly reviewedBaseRevision?: number | null;
    /**
     * An inline card's terms, as its call asked for them; `null` for a plain
     * request. An artifact card keeps its own beside its document.
     */
    readonly terms?: HappyAgentGenUiSecretRequestTerms | null;
    /**
     * An inline secret card's Markdown instructions, which its call wrote for
     * the top of the form: how to get the value and what to do with it.
     */
    readonly instructions?: string;
};

/**
 * The terms a secret card's save is bound to, the shape of an artifact card's
 * `secret-request.json` and of an inline card's recorded terms. The server
 * reads them from the card it stored; the form only follows them.
 */
export interface HappyAgentGenUiSecretRequestTerms {
    readonly ownersOnly: boolean;
    readonly grant: boolean;
    readonly change?: "owner";
    readonly owner?: "team" | "me";
    readonly scope?: "agent";
    readonly expiresIn?: number;
}

/**
 * The terms `request_secret` records with its inline card, from the call's
 * arguments, as the server's tool derives them; `null` for a plain request,
 * and `undefined` when the arguments are not a request it would have made.
 */
export function happyAgentGenUiSecretRequestTermsOf(
    args: unknown,
): HappyAgentGenUiSecretRequestTerms | null | undefined {
    const body = recordOf(args);
    if (!body) return undefined;
    const flag = (value: unknown, fallback: boolean) =>
        value === undefined || value === null ? fallback : value === true;
    const ownersOnly = flag(body.ownersOnly, false);
    const grant = flag(body.grant, !ownersOnly) && !ownersOnly;
    const expiresIn = body.expiresIn;
    if (expiresIn !== undefined && expiresIn !== null && typeof expiresIn !== "number")
        return undefined;
    let owner: "team" | "me" | undefined;
    if (flag(body.changeOwner, false)) {
        const named = recordOf(body.secret)?.owner;
        owner = named === "team" || named === "server" ? "team" : named === "me" ? "me" : undefined;
        if (!owner) return undefined;
    }
    const seconds = typeof expiresIn === "number" ? expiresIn : undefined;
    if (seconds === undefined && !ownersOnly && grant && !owner) return null;
    return {
        ownersOnly,
        grant,
        ...(owner ? { change: "owner" as const, owner } : {}),
        ...(seconds === undefined ? {} : { scope: "agent" as const, expiresIn: seconds }),
    };
}

/** The longest instructions a secret form shows, as `request_secret` takes them. */
const SECRET_REQUEST_INSTRUCTIONS_MAX = 4_000;

/**
 * The Markdown instructions `request_secret` wrote for the top of its form,
 * from the call's arguments; `undefined` when it wrote none.
 */
export function happyAgentGenUiSecretRequestInstructionsOf(args: unknown): string | undefined {
    const instructions = recordOf(args)?.instructions;
    if (typeof instructions !== "string") return undefined;
    const trimmed = instructions.trim();
    return trimmed === "" ? undefined : trimmed.slice(0, SECRET_REQUEST_INSTRUCTIONS_MAX);
}

/** What saving a secret form did: the secret, and whether the origin agent may now use it. */
export interface HappyAgentGenUiSecretSaved {
    readonly secretId: string;
    readonly granted: boolean;
}

/**
 * One opening of a cluster secret form, from one element of one version. Every
 * save from it sends the same click ID, so a retried save answers with what
 * the first one did instead of making a second secret.
 */
export interface HappyAgentGenUiClusterSecretForm {
    /** The owners the reader may create a secret for; the first is chosen first. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    readonly ownersOnly?: boolean;
    /**
     * Set when the agent asked for a temporary secret of its own: the cluster
     * stores what the form creates for that agent alone and deletes it
     * `expiresIn` seconds after it is saved.
     */
    readonly temporary: HappyAgentGenUiClusterSecretTemporary | undefined;
    /** The secret a change-mode action names, as it is now; nothing when the action creates one. */
    readonly secret: HappyAgentClusterSecret | undefined;
    /**
     * Set when the agent asked only to move `secret` to another owner: the
     * form changes nothing else, and its values stay as they are.
     */
    readonly ownerChange: { readonly owner: HappyAgentClusterSecretOwner } | undefined;
    /** Markdown the agent wrote for the top of the form: how to get the value. */
    readonly instructions: string | undefined;
    create(input: HappyAgentClusterSecretCreateInput): Promise<HappyAgentGenUiSecretSaved>;
    /** Changes `secret` at `version`; an omitted field keeps its value. */
    update(
        version: string,
        input: HappyAgentClusterSecretUpdateInput,
    ): Promise<HappyAgentGenUiSecretSaved>;
    /** Moves `secret`, at `version`, to `owner`; its values and grants stay. */
    ownerUpdate(
        version: string,
        owner: HappyAgentClusterSecretOwner,
    ): Promise<HappyAgentGenUiSecretSaved>;
}

/** An agent's request for a secret only it holds, and for how long. */
export interface HappyAgentGenUiClusterSecretTemporary {
    /** Seconds the secret is kept after the person saves it. */
    readonly expiresIn: number;
}

/**
 * Explicit terms attached to a Happy Cloud request card. No file means an
 * ordinary request, which grants access to the origin agent on save.
 */
const SECRET_REQUEST_FILE = "secret-request.json";

type SecretRequestTerms =
    | { readonly kind: "ordinary"; readonly grant: boolean }
    | { readonly kind: "ownersOnly" }
    | { readonly kind: "temporary"; readonly expiresIn: number }
    | {
          readonly kind: "ownerChange";
          readonly owner: HappyAgentClusterSecretOwner;
          readonly grant: boolean;
      };

function secretRequestTermsRead(request: unknown): SecretRequestTerms {
    const body = recordOf(request);
    const expiresIn = body?.expiresIn;
    if (
        body &&
        (body.ownersOnly === undefined || typeof body.ownersOnly === "boolean") &&
        (body.grant === undefined || typeof body.grant === "boolean")
    ) {
        if (body.change === "owner" && body.ownersOnly !== true && body.scope === undefined) {
            // `server` is the cluster's name for the team.
            const owner =
                body.owner === "team" || body.owner === "server"
                    ? "team"
                    : body.owner === "me"
                      ? "me"
                      : undefined;
            if (owner) return { kind: "ownerChange", owner, grant: body.grant !== false };
        }
        if (body.change !== undefined) throw new UserError(TERMS_UNREADABLE);
        if (
            body.scope === "agent" &&
            body.ownersOnly !== true &&
            typeof expiresIn === "number" &&
            Number.isSafeInteger(expiresIn) &&
            expiresIn >= 60
        )
            return { kind: "temporary", expiresIn };
        if (body.scope === undefined && expiresIn === undefined) {
            // The server never grants an owners-only secret, so `grant` may be left out.
            if (body.ownersOnly === true && body.grant !== true) return { kind: "ownersOnly" };
            if (body.ownersOnly !== true) return { kind: "ordinary", grant: body.grant !== false };
        }
    }
    throw new UserError(TERMS_UNREADABLE);
}

const TERMS_UNREADABLE = "The agent's secret request couldn’t be read. Ask it for a new card.";

/**
 * One opening of a Happy Agent `secret` form. Every save from it sends the
 * same click ID, so a retried save answers with what the first one did.
 */
export interface HappyAgentGenUiSecretForm {
    /** The secret the action names when it already exists: the form changes it. */
    readonly secret: HappyAgentSecret | undefined;
    /** Stores a new secret under `id`, the name the person settled on. */
    create(input: {
        readonly id: string;
        readonly description: string;
        readonly environment: ReadonlyMap<string, string>;
    }): Promise<HappyAgentGenUiSecretSaved>;
    /**
     * Changes `secret` at the version the form opened on. A value sets a
     * variable, `null` removes it, and a name left out keeps its stored value.
     */
    update(input: {
        readonly description: string;
        readonly environment: ReadonlyMap<string, string | null>;
    }): Promise<HappyAgentGenUiSecretSaved>;
}

/** The Gen UI actions a server runs itself, by which kind of server it is. */
export type HappyAgentGenUiActions = HappyAgentGenUiClusterActions | HappyAgentGenUiDaemonActions;

/** What a Happy Agent does for Gen UI actions that need it. */
export interface HappyAgentGenUiDaemonActions {
    readonly backend: "happyAgent";
    /**
     * Opens the form a `secret` action asks for. With `secretId` naming a
     * secret that exists, the form changes it; otherwise it creates one.
     */
    secretFormOpen(
        source: HappyAgentGenUiSource,
        element: string,
        secretId: string | undefined,
    ): Promise<HappyAgentGenUiSecretForm>;
}

/** What a Happy Cloud server does for Gen UI actions that need it. */
export interface HappyAgentGenUiClusterActions {
    readonly backend: "cluster";
    /**
     * Whether the server saves the forms of inline cards it recorded, such as
     * `request_secret`'s, through their tool call; their buttons are enabled only then.
     */
    inlineCardsSupported(): boolean;
    /**
     * Whether the server takes an owner's `compute_approval` on the card a
     * pending `join_computer` showed; its buttons are enabled only then.
     */
    computeApprovalsSupported(): boolean;
    /**
     * Opens the form a `cluster_secret` action asks for. With `secretId` it
     * changes that secret, and rejects when the reader cannot see it.
     */
    clusterSecretFormOpen(
        source: HappyAgentGenUiSource,
        element: string,
        secretId: string | undefined,
    ): Promise<HappyAgentGenUiClusterSecretForm>;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function savedRead(answer: unknown): HappyAgentGenUiSecretSaved {
    const body = recordOf(answer);
    const secretId = recordOf(body?.secret)?.id;
    if (typeof secretId !== "string") throw new UserError("The server's answer had no secret.");
    return { secretId, granted: body?.granted === true };
}

/**
 * Gen UI actions on a Happy Cloud server. A secret form is saved in one
 * request against the version's element: the server reads the action from the
 * stored document, stores the secret, gives the origin agent access and tells
 * it which secret changed, never its value.
 */
export function happyAgentGenUiClusterActionsCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server answers actions with results, a save is submitted through it. */
    readonly results?: HappyAgentGenUiActionResultsStore;
    /** Whether the server's health says it takes inline cards' actions; absent, it does not. */
    readonly inlineCardsSupported?: () => boolean;
    /** Whether the server's health says it takes `compute_approval`; absent, it does not. */
    readonly computeApprovalsSupported?: () => boolean;
    readonly now?: () => number;
}): HappyAgentGenUiClusterActions {
    const clickId = cuid2Create(deps.now ?? Date.now);
    const secretRead = async (secretId: string) => {
        try {
            const answer = recordOf(
                await deps.request("GET", `v0/cluster/secrets/${encodeURIComponent(secretId)}`),
            );
            const secret = happyAgentClusterSecretRead(answer?.secret);
            if (!secret)
                throw new UserError(
                    "Happy couldn’t read this secret from the server. Update Happy and try again.",
                );
            return happyAgentClusterSecretProject(secret);
        } catch (error) {
            if (error instanceof UserError && error.code === "not_found")
                throw new UserError(
                    "This secret is gone, or it isn't shared with you.",
                    "not_found",
                );
            throw error;
        }
    };
    const termsRead = async (source: HappyAgentGenUiSource): Promise<SecretRequestTerms> => {
        // An inline card's terms came with its call.
        if (source.toolCall)
            return source.terms
                ? secretRequestTermsRead(source.terms)
                : { kind: "ordinary", grant: true };
        let request: unknown;
        try {
            request = await deps.request(
                "GET",
                `v0/artifacts/${encodeURIComponent(source.artifactId)}/versions/${String(source.version)}/files/${SECRET_REQUEST_FILE}`,
            );
        } catch (error) {
            if (error instanceof UserError && error.code === "not_found")
                return { kind: "ordinary", grant: true };
            throw error;
        }
        return secretRequestTermsRead(request);
    };
    return {
        backend: "cluster",
        inlineCardsSupported: () => deps.inlineCardsSupported?.() === true,
        computeApprovalsSupported: () => deps.computeApprovalsSupported?.() === true,
        async clusterSecretFormOpen(source, element, secretId) {
            if (source.toolCall && deps.inlineCardsSupported?.() !== true)
                throw new UserError(
                    "This server can't save inline cards yet. Ask the agent for a new card.",
                    "unsupported",
                );
            const [permissions, secret, terms] = await Promise.all([
                deps.request("GET", "v0/permissions"),
                secretId === undefined ? undefined : secretRead(secretId),
                termsRead(source),
            ]);
            const temporary =
                terms.kind === "temporary" ? { expiresIn: terms.expiresIn } : undefined;
            const grant =
                (terms.kind === "ordinary" || terms.kind === "ownerChange") && terms.grant;
            if (terms.kind === "ownerChange" && secret === undefined)
                throw new UserError("The agent asked to move a secret but didn’t say which.");
            const owners = happyAgentClusterSecretOwnersRead(permissions);
            const id = clickId();
            const messageId = clickId();
            const path = happyAgentGenUiCardActionsPath(source);
            const results = deps.results;
            const send = async (body: unknown, title: string) =>
                savedRead(
                    results
                        ? await results.secretSubmit(
                              source,
                              element,
                              { id, messageId },
                              title,
                              body,
                              grant,
                          )
                        : await deps.request("POST", path, {
                              id,
                              element,
                              secret: body,
                              grant,
                          }),
                );
            return {
                owners:
                    terms.kind === "ownersOnly"
                        ? owners.filter((owner) => owner === "team")
                        : owners,
                ...(terms.kind === "ownersOnly" ? { ownersOnly: true } : {}),
                temporary,
                secret,
                ownerChange: terms.kind === "ownerChange" ? { owner: terms.owner } : undefined,
                instructions: source.instructions,
                create: (input) =>
                    send(
                        temporary
                            ? { ...input, scope: "agent", expiresIn: temporary.expiresIn }
                            : input,
                        input.name,
                    ),
                update: (version, input) =>
                    send({ ...input, version }, input.name ?? secret?.name ?? ""),
                ownerUpdate: (version, owner) => send({ version, owner }, secret?.name ?? ""),
            };
        },
    };
}

const DAEMON_TOO_OLD =
    "This machine's Happy Agent can't save this form yet. Update Happy Agent and try again.";

/**
 * Gen UI actions on a Happy Agent. A secret form is saved in one request
 * against the version's element: the daemon stores the secret, gives it to
 * the origin agent and tells that agent which secret changed, never a value.
 */
export function happyAgentGenUiDaemonActionsCreate(deps: {
    readonly client: Pick<HappyAgentClient, "getSecret" | "saveArtifactSecretAction">;
    readonly now?: () => number;
}): HappyAgentGenUiDaemonActions {
    const clickId = cuid2Create(deps.now ?? Date.now);
    return {
        backend: "happyAgent",
        async secretFormOpen(source, element, secretId) {
            // A Happy Agent records no inline cards: only an artifact's form is saved here.
            if (source.toolCall) throw new UserError(DAEMON_TOO_OLD, "unsupported");
            let secret: HappyAgentSecret | undefined;
            if (secretId !== undefined)
                try {
                    secret = happyAgentSecretProject(
                        (await deps.client.getSecret(secretId)).secret,
                    );
                } catch (error) {
                    // No secret by that name yet: the form creates it.
                    if (!(error instanceof HappyAgentApiError && error.status === 404)) throw error;
                }
            const id = clickId();
            const mutationId = globalThis.crypto.randomUUID();
            const save = async (
                request: Parameters<HappyAgentClient["saveArtifactSecretAction"]>[2],
            ): Promise<HappyAgentGenUiSecretSaved> => {
                try {
                    const answer = await deps.client.saveArtifactSecretAction(
                        source.artifactId,
                        source.version,
                        request,
                    );
                    return { secretId: answer.secret.id, granted: true };
                } catch (error) {
                    if (
                        error instanceof HappyAgentApiError &&
                        error.status === 404 &&
                        error.code !== "not_found"
                    )
                        throw new UserError(DAEMON_TOO_OLD, "unsupported", error);
                    throw error;
                }
            };
            return {
                secret,
                create: (input) =>
                    save({
                        id,
                        element,
                        mutationId,
                        secret: {
                            id: input.id,
                            description: input.description,
                            environment: Object.fromEntries(input.environment),
                        },
                    }),
                update: (input) => {
                    if (!secret)
                        return Promise.reject(new UserError("There is no secret to change."));
                    return save({
                        id,
                        element,
                        mutationId,
                        ifMatch: secret.version,
                        secret: {
                            id: secret.id,
                            description: input.description,
                            environment: Object.fromEntries(input.environment),
                        },
                    });
                },
            };
        },
    };
}
