import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/** What a credential found on this computer is: how the server stores it. */
export type HappyAgentInferenceDiscoveryKind = "api_key" | "oauth_token" | "oauth" | "aws_keys";

/** Who an imported credential is for: the whole team, or only the reader. */
export type HappyAgentInferenceDiscoveryScope = "team" | "personal";

/**
 * What the server made of one credential found on this computer. A search
 * keeps nothing; only an import does.
 */
export type HappyAgentInferenceDiscoveryResult =
    | { readonly kind: "checking" }
    /** Import: its vendor accepted it. */
    | { readonly kind: "works" }
    /** Search: found and not checked. Nothing is sent to its vendor before it is imported. */
    | { readonly kind: "available" }
    /** The reader already keeps this secret, as the credential the server names. */
    | { readonly kind: "duplicate"; readonly credentialId?: string }
    /** Import: kept as one of the reader's or the team's connections, as the credential the server names. */
    | { readonly kind: "imported"; readonly credentialId?: string }
    | { readonly kind: "failed"; readonly message: string }
    | { readonly kind: "unsupported"; readonly reason: string };

/** Where on this computer a credential was found, as the server types it. */
export type HappyAgentInferenceDiscoveryOrigin =
    /** The login shell's environment. */
    "shell_env" | "happy_agent" | "codex" | "claude_code" | "grok" | "aws";

const ORIGINS: readonly HappyAgentInferenceDiscoveryOrigin[] = [
    "shell_env",
    "happy_agent",
    "codex",
    "claude_code",
    "grok",
    "aws",
];

/** One credential found on this computer. Never its secret. */
export interface HappyAgentInferenceDiscoveryItem {
    /** Stable across runs: from its vendor, kind and source. */
    readonly id: string;
    /** The provider, as the runner names its vendor: `claude-code`, `codex`, `openai`, … */
    readonly provider: string;
    /** The provider's display name, such as "Claude". */
    readonly providerName: string;
    readonly kind: HappyAgentInferenceDiscoveryKind;
    /** What it is, such as "Subscription" or `OPENAI_API_KEY`. */
    readonly label: string;
    /** The account it signs in as, when its vendor's files say. */
    readonly account: string | null;
    /** The name the reader kept it under, such as a Happy Agent provider's `name`. */
    readonly name: string | null;
    /** Where it was found, raw, such as `~/.codex/auth.json`: for a tooltip only, never as text. */
    readonly source: string;
    /** Where it was found (`source.kind`); absent for a kind this app doesn't know. */
    readonly origin?: HappyAgentInferenceDiscoveryOrigin;
    /** A subscription's account email, where its files say. */
    readonly email: string | null;
    /** A long key's last four characters (an AWS access key ID's); never a sign-in's. */
    readonly last4: string | null;
    /** A subscription's plan, such as `max`, where its vendor's files say. */
    readonly plan: string | null;
    /**
     * A subscription's sign-in (Claude Code, Codex): importing it takes it
     * over, which signs that CLI out on this computer.
     */
    readonly signsOut: boolean;
    readonly result: HappyAgentInferenceDiscoveryResult;
}

/**
 * The server's look at this computer.
 *
 * - `unknown`: not read yet, or no computer to read it for.
 * - `unavailable`: the server does not look at computers.
 * - `none`: nothing asked yet.
 * - `waiting`: asked, and waiting for this computer to connect.
 */
export type HappyAgentInferenceDiscoveryStatus =
    | "unknown"
    | "unavailable"
    | "none"
    | "waiting"
    | "running"
    | "done"
    | "failed";

/** For whom the reader may import, as the server says. */
export interface HappyAgentInferenceDiscoveryScopes {
    readonly team: boolean;
    readonly personal: boolean;
}

/** The reader's choice for one found credential. */
export interface HappyAgentInferenceDiscoveryPick {
    readonly selected: boolean;
    readonly scope: HappyAgentInferenceDiscoveryScope;
}

export interface HappyAgentInferenceDiscoverySnapshot {
    /** The computer looked at, as the server names it; absent before this app joined as one. */
    readonly computerId?: string;
    readonly status: HappyAgentInferenceDiscoveryStatus;
    /** What the last run was: a search, which keeps nothing, or an import. */
    readonly mode: "search" | "import" | null;
    readonly items: readonly HappyAgentInferenceDiscoveryItem[];
    /**
     * The reader's choices from the last search, by item ID: what can be imported is
     * chosen for the team until they change it; a sign-in that signs its CLI
     * out is not chosen.
     */
    readonly picks: ReadonlyMap<string, HappyAgentInferenceDiscoveryPick>;
    /** For whom the reader may import: the team's (`providers.manage`), their own (`providers.own`). */
    readonly scopes: HappyAgentInferenceDiscoveryScopes;
    /** Chosen items an import did not find on this computer again. */
    readonly missing: readonly string[];
    /** The reader chose to set AI up by hand instead. */
    readonly manual: boolean;
    /** A search or import that was asked for and the server has not answered yet. */
    readonly sending: "search" | "import" | null;
    /** This app asked for a look at this computer, by itself or on a press, since it joined. */
    readonly searched: boolean;
    /** The findings `itemImport` or `itemsImport` is importing, each until the server settles it. */
    readonly importing: readonly string[];
    /** The findings asked for during a run, imported once it ends: the server runs one at a time. */
    readonly queued: readonly string[];
    /** Why the run, or the last request about it, failed. */
    readonly error?: string;
    readonly accessDenied?: "scope" | "denied";
}

/**
 * The server's look at one computer of the reader's for AI sign-ins and
 * keys, and the reader's choice of what to import. A search keeps nothing on
 * the server; only an import does. Read while a surface shows it, again on
 * each `computers.inference_discovery.updated` hint, and every few seconds
 * while a run goes on. A store per connection.
 */
export interface HappyAgentInferenceDiscoveryStore {
    get(): HappyAgentInferenceDiscoverySnapshot;
    subscribe(listener: () => void): () => void;
    /** Looks at this computer now. */
    searchStart(source?: "onboarding"): void;
    /**
     * The onboarding chat's AI card is on screen: looks at this computer by
     * itself, once. Only where it is connected now and the server says nobody
     * looked at it yet; never after a look this app already asked for, however
     * that one went, and never kept for when it connects.
     */
    searchOnce(): void;
    itemSelectedUpdate(itemId: string, value: boolean): void;
    itemScopeUpdate(itemId: string, value: HappyAgentInferenceDiscoveryScope): void;
    /** Imports what is chosen, each for whom it is chosen. */
    importStart(): void;
    /**
     * Imports this one finding, for whom it is chosen, leaving the others
     * listed. During a run it waits its turn (`queued`).
     */
    itemImport(itemId: string): void;
    /** Imports these findings as `itemImport` does, those that can still be imported, one that failed before included. */
    itemsImport(itemIds: readonly string[]): void;
    /** Shows the manual setup in place of what was found, or goes back to it. */
    manualUpdate(value: boolean): void;
}

/** The owner's side: which computer it reads, and disposal. */
export interface HappyAgentInferenceDiscoveryOwner extends HappyAgentInferenceDiscoveryStore {
    /** The computer this app runs as on the server, once it joined; `undefined` before. */
    computerUpdate(computerId: string | undefined): void;
    [Symbol.dispose](): void;
}

const POLL_INTERVAL_MS = 5_000;
const STATUSES = ["none", "waiting", "running", "done", "failed"] as const;
const KINDS: readonly HappyAgentInferenceDiscoveryKind[] = [
    "api_key",
    "oauth_token",
    "oauth",
    "aws_keys",
];

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function resultRead(value: unknown): HappyAgentInferenceDiscoveryResult | undefined {
    const result = recordOf(value);
    switch (result?.kind) {
        case "checking":
        case "works":
        case "available":
            return { kind: result.kind };
        case "duplicate":
        case "imported": {
            const credentialId = textOf(result.credentialId);
            return { kind: result.kind, ...(credentialId ? { credentialId } : {}) };
        }
        case "failed":
            return {
                kind: "failed",
                message: textOf(result.message) || t().desktop.inferenceDiscovery.checkFailed,
            };
        case "unsupported":
            return {
                kind: "unsupported",
                reason: textOf(result.reason) || t().desktop.inferenceDiscovery.cloudCantUse,
            };
        default:
            return undefined;
    }
}

function itemRead(value: unknown): HappyAgentInferenceDiscoveryItem | undefined {
    const item = recordOf(value);
    const id = textOf(item?.id);
    const kind = KINDS.find((entry) => entry === item?.kind);
    const result = resultRead(item?.result);
    if (!item || id === "" || !kind || !result) return undefined;
    return {
        id,
        provider: textOf(item.provider),
        providerName: textOf(item.providerName) || textOf(item.provider),
        kind,
        label: textOf(item.label),
        account: textOf(item.account) || null,
        name: textOf(item.name) || null,
        source: textOf(recordOf(item.source)?.detail),
        ...((origin) => (origin ? { origin } : {}))(
            ORIGINS.find((entry) => entry === recordOf(item.source)?.kind),
        ),
        email: textOf(item.email) || null,
        last4: textOf(item.last4) || null,
        plan: textOf(item.plan) || null,
        signsOut: item.signsOut === true,
        result,
    };
}

/** Why a run failed, by the server's `error.code`; any other code shows its message. */
function runFailure(code: string): string | undefined {
    const words = t().desktop.inferenceDiscovery;
    switch (code) {
        case "desktop_access_scope":
            return t().onboarding.chatStepMore.privateSearch;
        case "desktop_access_denied":
            return t().onboarding.inferenceDiscovery.denied;
        case "forbidden":
            return words.runForbidden;
        case "unavailable":
            return words.runUnavailable;
        case "interrupted":
            return words.runInterrupted;
        case "offline":
            return words.runOffline;
        case "rate_limited":
            return words.runRateLimited;
        default:
            return undefined;
    }
}

function accessIssue(code: unknown): Pick<HappyAgentInferenceDiscoverySnapshot, "accessDenied"> {
    if (code === "desktop_access_scope") return { accessDenied: "scope" };
    if (code === "desktop_access_denied") return { accessDenied: "denied" };
    return {};
}

/** `GET /v0/computers/{id}/inference-discovery`, as this store keeps it. */
function discoveryRead(answer: unknown): {
    readonly status: Exclude<HappyAgentInferenceDiscoveryStatus, "unknown" | "unavailable">;
    readonly mode: "search" | "import" | null;
    readonly items: readonly HappyAgentInferenceDiscoveryItem[];
    readonly scopes: HappyAgentInferenceDiscoveryScopes;
    readonly missing: readonly string[];
    readonly error?: string;
    readonly accessDenied?: "scope" | "denied";
} {
    const body = recordOf(answer);
    const status = STATUSES.find((entry) => entry === body?.status) ?? "none";
    const failure = recordOf(body?.error);
    const error = runFailure(textOf(failure?.code)) ?? textOf(failure?.message);
    return {
        status,
        mode: body?.mode === "search" || body?.mode === "import" ? body.mode : null,
        items: (Array.isArray(body?.items) ? body.items : []).flatMap((entry) => {
            const item = itemRead(entry);
            if (!item) return [];
            // A run that stopped settles nothing more: what it was still checking can be imported.
            return status === "failed" && item.result.kind === "checking"
                ? [{ ...item, result: { kind: "available" } }]
                : [item];
        }),
        scopes: scopesRead(body),
        missing: Array.isArray(body?.missing)
            ? body.missing.filter((entry): entry is string => typeof entry === "string")
            : [],
        ...(status === "failed" && error !== "" ? { error } : {}),
        ...(status === "failed" ? accessIssue(failure?.code) : {}),
    };
}

/** For whom the server lets the reader import; both until it says. */
function scopesRead(body: Record<string, unknown> | undefined): HappyAgentInferenceDiscoveryScopes {
    const scopes = recordOf(body?.scopes);
    return { team: scopes?.team !== false, personal: scopes?.personal !== false };
}

/** The body of an import: each chosen item, and for whom. */
function importBody(
    picks: readonly (readonly [string, HappyAgentInferenceDiscoveryScope])[],
): unknown {
    return { import: picks.map(([itemId, scope]) => ({ itemId, scope })) };
}

/** Keeps an unchanged item's object, so its row keeps its identity. */
function itemsReconcile(
    previous: readonly HappyAgentInferenceDiscoveryItem[],
    next: readonly HappyAgentInferenceDiscoveryItem[],
): readonly HappyAgentInferenceDiscoveryItem[] {
    const known = new Map(previous.map((item) => [item.id, item]));
    let changed = previous.length !== next.length;
    const items = next.map((item, index) => {
        const old = known.get(item.id);
        const same =
            old !== undefined &&
            old.provider === item.provider &&
            old.providerName === item.providerName &&
            old.kind === item.kind &&
            old.label === item.label &&
            old.account === item.account &&
            old.name === item.name &&
            old.source === item.source &&
            old.origin === item.origin &&
            old.email === item.email &&
            old.last4 === item.last4 &&
            old.plan === item.plan &&
            old.signsOut === item.signsOut &&
            JSON.stringify(old.result) === JSON.stringify(item.result);
        if (!same || previous[index] !== old) changed = true;
        return same ? old : item;
    });
    return changed ? items : previous;
}

function isMissing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

/**
 * What a search item starts as: chosen when it can be imported and importing
 * it signs nothing out, for the team where the reader may.
 */
function pickFresh(
    item: HappyAgentInferenceDiscoveryItem,
    scopes: HappyAgentInferenceDiscoveryScopes,
): HappyAgentInferenceDiscoveryPick {
    return {
        selected: happyAgentInferenceDiscoveryImportable(item) && !item.signsOut,
        scope: scopes.team || !scopes.personal ? "team" : "personal",
    };
}

/** A key's or sign-in's name by its provider, as the reader knows it. */
function keyName(provider: string): string | undefined {
    const words = t().desktop.inferenceDiscovery;
    switch (provider) {
        case "openai":
            return words.openAiKey;
        case "anthropic":
            return words.anthropicKey;
        case "grok":
        case "xai":
            return words.grokKey;
        case "gemini":
            return words.geminiKey;
        case "bedrock":
            return "Amazon Bedrock";
        default:
            return undefined;
    }
}
function planName(plan: string): string {
    return plan.charAt(0).toUpperCase() + plan.slice(1);
}

/**
 * One found credential as onboarding and Settings name it: the account first,
 * its email or the name it was kept under, then what it is and its plan, such
 * as "olga@acme.dev (Subscription, Max)"; a key with no account is only what
 * it is, such as "Anthropic API key". Where it came from is in plain words,
 * such as "From your terminal setup · ends in 4f2a". Never a path, a variable
 * name or a section; the raw `source` is for a tooltip. The provider's mark
 * beside it says whose it is, so a subscription is only "Subscription". All of
 * it is read from this computer's files: nothing is asked of a vendor.
 */
export function happyAgentInferenceDiscoveryName(item: HappyAgentInferenceDiscoveryItem): {
    readonly title: string;
    readonly from: string;
    /** What it is, such as "Subscription" or "Anthropic API key". */
    readonly kind: string;
} {
    const subscription = item.kind === "oauth" || item.kind === "oauth_token";
    const kind = subscription
        ? t().desktop.inferenceDiscovery.subscription
        : item.kind === "aws_keys"
          ? "Amazon Bedrock"
          : (keyName(item.provider) ??
            t().desktop.inferenceDiscovery.providerKey({ provider: item.providerName }));
    const who = item.email ?? item.name;
    const about = [kind, subscription && item.plan !== null ? planName(item.plan) : null].filter(
        (part): part is string => part !== null,
    );
    return {
        title: who === null ? kind : `${who} (${about.join(", ")})`,
        kind,
        from: [
            item.origin ? t().desktop.inferenceDiscovery.origin({ origin: item.origin }) : null,
            item.last4 === null
                ? null
                : t().desktop.inferenceDiscovery.endsIn({ last4: item.last4 }),
        ]
            .filter((part): part is string => part !== null)
            .join(" · "),
    };
}

/** Whether the reader may choose to import it. */
export function happyAgentInferenceDiscoveryImportable(
    item: HappyAgentInferenceDiscoveryItem,
): boolean {
    return item.result.kind === "works" || item.result.kind === "available";
}

export function happyAgentInferenceDiscoveryCreate(deps: {
    readonly request: HappyCloudRequest;
    /** The connection's realtime hints, while a surface shows the run. */
    readonly sync?: HappyAgentSync;
}): HappyAgentInferenceDiscoveryOwner {
    const empty = (): HappyAgentInferenceDiscoverySnapshot => ({
        status: "unknown",
        mode: null,
        items: [],
        picks: new Map(),
        scopes: { team: true, personal: true },
        missing: [],
        manual: false,
        sending: null,
        searched: false,
        importing: [],
        queued: [],
    });
    let snapshot = empty();
    const listeners = new Set<() => void>();
    let computerId: string | undefined;
    let disposed = false;
    let reading: AbortController | undefined;
    let poll: ReturnType<typeof setTimeout> | undefined;
    /** Counts reads, so an older answer never replaces a newer one. */
    let generation = 0;
    let follow: AbortController | undefined;
    /** Items whose choice the reader changed, so a read never overrides it. */
    let touched = new Set<string>();
    let searchWanted: "onboarding" | "standard" | undefined;
    /** The computer a look was last asked for: its runner restarting is not a new one. */
    let searchedComputer: string | undefined;

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["computers.inference_discovery.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent when the surface subscribed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                read();
            }
        })().catch(() => undefined);
    };
    const followStop = (): void => {
        follow?.abort();
        follow = undefined;
    };

    const set = (change: Partial<HappyAgentInferenceDiscoverySnapshot>): void => {
        snapshot = { ...snapshot, ...change };
        for (const listener of listeners) listener();
    };
    const unavailable = (error: unknown): boolean => isMissing(error);
    const path = (id: string): string =>
        `v0/computers/${encodeURIComponent(id)}/inference-discovery`;

    /** Whether the run may still change by itself, so it is read again soon. */
    const moving = (): boolean =>
        snapshot.status === "unknown" ||
        snapshot.status === "waiting" ||
        snapshot.status === "running" ||
        snapshot.items.some((item) => item.result.kind === "checking");

    const pollSchedule = (): void => {
        clearTimeout(poll);
        poll = undefined;
        if (disposed || listeners.size === 0 || computerId === undefined || !moving()) return;
        poll = setTimeout(() => {
            poll = undefined;
            read();
        }, POLL_INTERVAL_MS);
    };

    const answerApply = (answer: unknown): void => {
        const read = discoveryRead(answer);
        const { error: _previous, accessDenied: _denied, ...rest } = snapshot;
        const scopes = read.scopes;
        // An import answers only for what it picked: the search's other findings stay listed.
        const merged =
            read.mode === "import" && snapshot.items.length > 0
                ? [
                      // One it did not find again is no longer on this computer to offer.
                      ...snapshot.items
                          .filter((item) => !read.missing.includes(item.id))
                          .map((item) => read.items.find((entry) => entry.id === item.id) ?? item),
                      ...read.items.filter(
                          (entry) => !snapshot.items.some((item) => item.id === entry.id),
                      ),
                  ]
                : // The server clears its items as a look is asked for, and writes what it finds at
                  // once: until then, or if it stops before, the last look's findings stay listed.
                  read.mode === "search" && read.status !== "done" && read.items.length === 0
                  ? snapshot.items
                  : read.items;
        const items = itemsReconcile(snapshot.items, merged);
        // An import's items are only what was chosen: the search's choices stand.
        let picks = snapshot.picks;
        if (read.mode === "search") {
            const next = new Map<string, HappyAgentInferenceDiscoveryPick>();
            for (const item of items) {
                const kept = picks.get(item.id);
                const fresh = pickFresh(item, scopes);
                next.set(
                    item.id,
                    kept && touched.has(item.id) && scopes[kept.scope]
                        ? kept
                        : kept && touched.has(item.id)
                          ? { ...kept, scope: fresh.scope }
                          : fresh,
                );
            }
            picks = next;
        } else {
            // One a restarted app reads only from an import has no choice yet, and one
            // for whom the reader may no longer import needs another: without it, trying
            // a failed one again would send nothing.
            const next = new Map(picks);
            for (const item of items) {
                const kept = next.get(item.id);
                if (kept && scopes[kept.scope]) continue;
                const fresh = pickFresh(item, scopes);
                next.set(item.id, kept ? { ...kept, scope: fresh.scope } : fresh);
            }
            picks = next;
        }
        const settled =
            read.mode !== "import" || read.status === "done" || read.status === "failed";
        snapshot = {
            ...rest,
            importing: settled
                ? []
                : snapshot.importing.filter((id) => {
                      const result = read.items.find((entry) => entry.id === id)?.result;
                      return result === undefined || result.kind === "checking";
                  }),
            status: read.status,
            mode: read.mode,
            items,
            picks,
            scopes,
            missing: read.missing,
            ...(read.error ? { error: read.error } : {}),
            ...(read.accessDenied ? { accessDenied: read.accessDenied } : {}),
        };
        for (const listener of listeners) listener();
        queueRun();
    };

    const read = (): void => {
        const id = computerId;
        if (disposed || id === undefined || snapshot.sending) return;
        reading?.abort();
        const controller = new AbortController();
        reading = controller;
        const mine = ++generation;
        deps.request("GET", path(id), undefined, undefined, controller.signal).then(
            (answer) => {
                if (disposed || mine !== generation || id !== computerId) return;
                answerApply(answer);
                pollSchedule();
            },
            (error: unknown) => {
                if (disposed || controller.signal.aborted || mine !== generation) return;
                if (unavailable(error)) set({ ...empty(), computerId: id, status: "unavailable" });
                else set({ error: happyAgentUserError(error).message });
                pollSchedule();
            },
        );
    };

    type SearchSource = "standard" | "onboarding";
    const post = (
        sending: "search" | "import",
        body: unknown,
        source: SearchSource = "standard",
    ): void => {
        const id = computerId;
        if (disposed || id === undefined || snapshot.sending !== null) return;
        ++generation;
        reading?.abort();
        const { error: _previous, accessDenied: _denied, ...rest } = snapshot;
        snapshot = { ...rest, sending };
        for (const listener of listeners) listener();
        const endpoint = source === "onboarding" ? `${path(id)}?onboarding=true` : path(id);
        deps.request("POST", endpoint, body).then(
            (answer) => {
                if (disposed || id !== computerId) return;
                snapshot = { ...snapshot, sending: null };
                answerApply(answer);
                pollSchedule();
            },
            (error: unknown) => {
                if (disposed || id !== computerId) return;
                const asked = snapshot.importing;
                snapshot = { ...snapshot, sending: null, importing: [] };
                // One already going is read instead.
                if (unavailable(error)) set({ ...empty(), computerId: id, status: "unavailable" });
                else if (error instanceof HappyCloudRequestRefusal && error.status === 409) {
                    // Another surface's run: what was asked for waits for it to end.
                    set({ queued: [...asked, ...snapshot.queued] });
                    read();
                } else {
                    const code = error instanceof HappyCloudRequestRefusal ? error.code : undefined;
                    set({
                        mode: sending,
                        status: "failed",
                        error: runFailure(code ?? "") ?? happyAgentUserError(error).message,
                        ...accessIssue(code),
                    });
                    queueRun();
                }
                pollSchedule();
            },
        );
    };

    /** A finding an import can take: one a search offered, or one whose last import failed. */
    const takeable = (item: HappyAgentInferenceDiscoveryItem): boolean =>
        happyAgentInferenceDiscoveryImportable(item) || item.result.kind === "failed";
    const busy = (): boolean =>
        snapshot.sending !== null || snapshot.status === "waiting" || snapshot.status === "running";

    /** Imports what was asked for, once no run is under way. */
    const queueRun = (): void => {
        if (disposed || snapshot.queued.length === 0 || busy()) return;
        const waiting = snapshot.queued.flatMap((itemId) => {
            const item = snapshot.items.find((entry) => entry.id === itemId);
            const pick = snapshot.picks.get(itemId);
            return item && pick && takeable(item) && snapshot.scopes[pick.scope]
                ? [[itemId, pick.scope] as const]
                : [];
        });
        const sent = waiting.slice(0, 32);
        set({
            importing: sent.map(([id]) => id),
            queued: waiting.slice(sent.length).map(([id]) => id),
        });
        if (sent.length > 0) post("import", importBody(sent));
    };
    const itemsQueue = (itemIds: readonly string[]): void => {
        const asked = itemIds.filter(
            (id) =>
                !snapshot.importing.includes(id) &&
                !snapshot.queued.includes(id) &&
                snapshot.items.some((item) => item.id === id && takeable(item)),
        );
        if (disposed || asked.length === 0) return;
        set({ queued: [...snapshot.queued, ...asked] });
        queueRun();
    };

    const search = (source: SearchSource = "standard"): void => {
        searchWanted = undefined;
        touched = new Set();
        searchedComputer = computerId;
        set({ manual: false, searched: true });
        post("search", {}, source);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                followStart();
                read();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    followStop();
                    clearTimeout(poll);
                    poll = undefined;
                    reading?.abort();
                }
            };
        },
        searchStart(source) {
            if (disposed || busy()) return;
            if (computerId === undefined) searchWanted = source ?? "standard";
            else search(source);
        },
        searchOnce() {
            if (
                disposed ||
                computerId === undefined ||
                snapshot.status !== "none" ||
                snapshot.searched ||
                busy()
            )
                return;
            search("onboarding");
        },
        itemSelectedUpdate(itemId, value) {
            const pick = snapshot.picks.get(itemId);
            const item = snapshot.items.find((entry) => entry.id === itemId);
            if (!pick || !item || pick.selected === value || snapshot.sending === "import") return;
            if (!happyAgentInferenceDiscoveryImportable(item)) return;
            touched.add(itemId);
            set({ picks: new Map(snapshot.picks).set(itemId, { ...pick, selected: value }) });
        },
        itemScopeUpdate(itemId, value) {
            const pick = snapshot.picks.get(itemId);
            if (!pick || pick.scope === value || !snapshot.scopes[value]) return;
            touched.add(itemId);
            set({ picks: new Map(snapshot.picks).set(itemId, { ...pick, scope: value }) });
        },
        importStart() {
            if (snapshot.mode !== "search" || snapshot.status !== "done" || snapshot.sending)
                return;
            const chosen = snapshot.items.flatMap((item) => {
                const pick = snapshot.picks.get(item.id);
                return pick?.selected &&
                    snapshot.scopes[pick.scope] &&
                    happyAgentInferenceDiscoveryImportable(item)
                    ? [[item.id, pick.scope] as const]
                    : [];
            });
            if (chosen.length === 0) return;
            post("import", importBody(chosen.slice(0, 32)));
        },
        itemImport: (itemId) => itemsQueue([itemId]),
        itemsImport: itemsQueue,
        manualUpdate(value) {
            if (value !== snapshot.manual) set({ manual: value });
        },
        computerUpdate(next) {
            if (disposed || next === computerId) return;
            computerId = next;
            reading?.abort();
            ++generation;
            clearTimeout(poll);
            poll = undefined;
            touched = new Set();
            const wanted = searchWanted;
            snapshot = {
                ...empty(),
                ...(next === undefined ? {} : { computerId: next }),
                searched: next !== undefined && next === searchedComputer,
                manual: snapshot.manual,
            };
            for (const listener of listeners) listener();
            if (next !== undefined && wanted) search(wanted);
            else if (listeners.size > 0) read();
        },
        [Symbol.dispose]() {
            disposed = true;
            followStop();
            reading?.abort();
            clearTimeout(poll);
            poll = undefined;
            listeners.clear();
        },
    };
}
