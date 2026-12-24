import { createStore } from "zustand/vanilla";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import { UserError } from "../types.js";
import { handbookComparisonRead } from "../handbook/handbookRead.js";
import type {
    HappyAgentHandbookComparison,
    HappyAgentHandbookItemId,
} from "../handbook/handbookTypes.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    happyAgentGenUiActionResultRead,
    happyAgentGenUiCardActionsPath,
    happyAgentGenUiCardOf,
    happyAgentGenUiCardSame,
    happyAgentGenUiConfirmationText,
    type HappyAgentGenUiCard,
    type HappyAgentGenUiActionResult as Result,
    type HappyAgentGenUiConversationActions,
} from "./happyAgentGenUiActionResult.js";
import type { HappyAgentGenUiSource } from "./happyAgentGenUiActions.js";
import {
    happyAgentPluginsStoreNone,
    type HappyAgentPluginsSnapshot,
    type HappyAgentPluginsStore,
} from "./happyAgentPluginsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { t } from "happy-desktop-i18n";

/** This window's submissions in flight with no echo to show them, and its refusals. */
export type HappyAgentGenUiLocalResults = ReadonlyMap<string, Result>;

/** One immutable draft/base comparison, read when its card is shown. */
export interface HappyAgentGenUiHandbookPreview {
    get(): HappyAgentHandbookComparison | undefined;
    subscribe(listener: () => void): () => void;
}

/**
 * What this person may apply in the team's handbook, read once when a review
 * card is first shown: what the handbook's policies let them do, as
 * `GET /v0/handbook` answers it (`access.apply`, and `access.security` for
 * security pages).
 */
export interface HappyAgentGenUiHandbookRights {
    get(): { readonly apply: boolean; readonly security: boolean } | undefined;
    subscribe(listener: () => void): () => void;
}

/**
 * An element's state, by element key, for one card (an artifact version or a
 * tool call's inline card): the newest by `at` of the actions the loaded
 * messages of its origin conversation tell (pending echoes included) and of
 * `local`. An unknown outcome unmarks.
 */
export function happyAgentGenUiElementStates(
    source: HappyAgentGenUiCard & Pick<HappyAgentGenUiSource, "originAgentId">,
    told: HappyAgentGenUiConversationActions,
    local: HappyAgentGenUiLocalResults,
): ReadonlyMap<string, Result> {
    const newest = new Map<string, Result>();
    const conversation = (source.originAgentId && told.get(source.originAgentId)) || [];
    for (const result of [...conversation, ...local.values()]) {
        if (!happyAgentGenUiCardSame(result, source)) continue;
        const held = newest.get(result.element);
        if (!held || result.at > held.at) newest.set(result.element, result);
    }
    for (const [element, result] of newest)
        if (result.outcome.type === "unknown") newest.delete(element);
    return newest;
}

/**
 * Submits plugin and secret elements to their card's actions route, an
 * artifact version's or a tool call's. Each
 * shows at once as an echo in the origin agent's conversation where it is
 * read, else as a local entry. A plugin is submitted once after a tap, when
 * its page first shows an active installation of it.
 */
export interface HappyAgentGenUiActionResultsStore {
    get(): HappyAgentGenUiLocalResults;
    subscribe(listener: () => void): () => void;
    readonly conversations: HappyAgentConnection["genUiActions"];
    /** `installationId` names the one installation the element asks for, whatever others are set up. */
    pluginSetupWatch(
        source: HappyAgentGenUiSource,
        element: string,
        pluginId: string,
        installationId?: string,
    ): void;
    pluginPageShow(pluginId: string): void;
    pluginPageHide(pluginId: string): void;
    /** Saves a secret form, answering the server's answer; saving again after a lost one repeats it. */
    secretSubmit(
        source: HappyAgentGenUiSource,
        element: string,
        submission: { readonly id: string; readonly messageId: string },
        title: string,
        secret: unknown,
        grant: boolean,
    ): Promise<unknown>;
    handbookPreview(
        itemId: HappyAgentHandbookItemId,
        seq: number,
        base: number | null,
    ): HappyAgentGenUiHandbookPreview;
    handbookApply(source: HappyAgentGenUiSource, element: string, title: string): Promise<void>;
    readonly handbookRights: HappyAgentGenUiHandbookRights;
    /**
     * Approves or denies, by the element pressed, an agent asking to join the
     * reader's private computer. The server reads which from the recorded
     * card; its answer, a decision or why there was none, is the element's
     * state, and an answer that decided nothing rejects with why.
     */
    computeApprovalDecide(source: HappyAgentGenUiSource, element: string): Promise<void>;
    [Symbol.dispose](): void;
}

interface Submission {
    readonly source: HappyAgentGenUiSource;
    readonly element: string;
    readonly kind: Result["kind"];
    title: string;
    readonly id: string;
    readonly messageId: string;
    shown: boolean;
    /** The agent whose conversation shows the echo. */
    echo?: string;
}

interface Watch extends Submission {
    readonly pluginId: string;
    readonly installationId?: string;
    sending: boolean;
    failures: number;
    retry?: ReturnType<typeof setTimeout>;
    /** The installations last sent on: only a change is looked at again. */
    sentWith?: HappyAgentPluginsSnapshot["installations"];
}

const record = (value: unknown) =>
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
const retriable = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal
        ? error.status >= 500
        : error instanceof UserError && error.code === "offline";
const notSetUp = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal && error.code === "not_set_up";

export function happyAgentGenUiActionResultsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly plugins?: HappyAgentPluginsStore;
    readonly connection: Pick<
        HappyAgentConnection,
        "messageEchoAdd" | "messageEchoRemove" | "team" | "genUiActions"
    >;
    readonly now?: () => number;
}): HappyAgentGenUiActionResultsStore {
    const { connection, now = Date.now } = deps;
    const plugins = deps.plugins ?? happyAgentPluginsStoreNone;
    const store = createStore<HappyAgentGenUiLocalResults>()(() => new Map());
    const idCreate = cuid2Create(now);
    const watches = new Map<string, Watch>();
    const handbookPreviews = new Map<string, HappyAgentGenUiHandbookPreview>();
    let rights: ReturnType<HappyAgentGenUiHandbookRights["get"]>;
    let rightsReading = false;
    const rightsListeners = new Set<() => void>();
    const handbookRights: HappyAgentGenUiHandbookRights = {
        get: () => rights,
        subscribe(listener) {
            rightsListeners.add(listener);
            if (!disposed && !rightsReading && rights === undefined) {
                rightsReading = true;
                // The handbook's policies decide, as the handbook list answers them.
                void deps.request("GET", "v0/handbook").then(
                    (answer) => {
                        if (disposed) return;
                        const access = record(record(answer)?.access);
                        rights = {
                            apply: access?.apply === true,
                            security: access?.security === true,
                        };
                        for (const notify of rightsListeners) notify();
                    },
                    () => {
                        // Read again by the next card shown; the server decides on a press.
                        rightsReading = false;
                    },
                );
            }
            return () => {
                rightsListeners.delete(listener);
            };
        },
    };
    const pages = new Map<string, number>();
    const unanswered = new Map<string, Submission>();
    let unfollow: (() => void) | undefined;
    let disposed = false;

    const keyOf = (source: HappyAgentGenUiSource, element: string) =>
        source.toolCall
            ? `${source.toolCall.agentId}/${source.toolCall.callId}#${element}`
            : `${source.artifactId}@${String(source.version)}#${element}`;
    const localSet = (sub: Submission, outcome?: Result["outcome"]): void => {
        const key = keyOf(sub.source, sub.element);
        if (!outcome && !store.getState().has(key)) return;
        const next = new Map(store.getState());
        if (outcome) next.set(key, resultOf(sub, outcome));
        else next.delete(key);
        store.setState(next, true);
    };
    const resultOf = (sub: Submission, outcome: Result["outcome"]): Result => ({
        ...happyAgentGenUiCardOf(sub.source),
        element: sub.element,
        kind: sub.kind,
        title: sub.title,
        userId: connection.team().viewerId ?? "",
        at: now(),
        messageId: outcome.type === "success" ? sub.messageId : null,
        outcome,
    });
    const unshow = (sub: Submission): void => {
        if (sub.echo !== undefined) connection.messageEchoRemove(sub.echo, sub.messageId);
        sub.echo = undefined;
        sub.shown = false;
        localSet(sub);
    };

    /**
     * Posts a submission, showing it first. Taken, its state is the
     * conversation's message, and an echo not answered under its ID is taken
     * back; refused, it fails locally; `not_set_up` clears it; a network
     * failure or 5xx keeps it for a retry under the same IDs.
     */
    const send = async (sub: Submission, body: object): Promise<unknown> => {
        if (!sub.shown && sub.kind !== "handbook_apply" && sub.kind !== "compute_approval") {
            sub.shown = true;
            const genUiAction = resultOf(sub, { type: "success" });
            const text = happyAgentGenUiConfirmationText(genUiAction);
            const agentId = sub.source.originAgentId;
            if (
                agentId &&
                text !== undefined &&
                connection.messageEchoAdd(agentId, { id: sub.messageId, text, genUiAction })
            )
                sub.echo = agentId;
            localSet(sub, sub.echo ? undefined : { type: "success" });
        }
        const path = happyAgentGenUiCardActionsPath(sub.source);
        const { id, element, messageId } = sub;
        try {
            const answer = await deps.request("POST", path, { id, element, messageId, ...body });
            if (disposed) return answer;
            const result = happyAgentGenUiActionResultRead(record(answer)?.action);
            if (result?.messageId !== messageId) unshow(sub);
            sub.echo = undefined;
            // A compute decision's answer is its state, whichever way it went.
            if (
                (sub.kind === "handbook_apply" &&
                    result?.kind === "handbook_apply" &&
                    result.outcome.type === "success") ||
                (sub.kind === "compute_approval" && result?.kind === "compute_approval")
            ) {
                store.setState(
                    new Map(store.getState()).set(keyOf(sub.source, element), result),
                    true,
                );
            } else {
                localSet(sub);
            }
            return answer;
        } catch (error) {
            if (disposed || retriable(error)) throw error;
            unshow(sub);
            const message = error instanceof Error ? error.message : undefined;
            const code = error instanceof UserError && error.code ? error.code : "refused";
            if (!notSetUp(error))
                localSet(sub, { type: "failure", code, ...(message ? { message } : {}) });
            throw error;
        }
    };

    const watchEnd = (key: string, watch: Watch): void => {
        if (watch.retry !== undefined) clearTimeout(watch.retry);
        if (watches.get(key) === watch) watches.delete(key);
        if (watches.size > 0) return;
        unfollow?.();
        unfollow = undefined;
    };
    const watchCheck = (key: string, watch: Watch): void => {
        const { installations } = plugins.get();
        if (
            watch.sending ||
            watch.retry !== undefined ||
            !pages.has(watch.pluginId) ||
            installations === watch.sentWith ||
            !installations.some(
                (i) =>
                    i.pluginId === watch.pluginId &&
                    (watch.installationId === undefined || i.id === watch.installationId) &&
                    i.status === "active",
            )
        )
            return;
        watch.sending = true;
        watch.sentWith = installations;
        if (!watch.shown)
            watch.title =
                plugins.get().plugins.find((p) => p.id === watch.pluginId)?.name ?? watch.pluginId;
        const retry = () => {
            watch.retry = watch.sentWith = undefined;
            watchCheck(key, watch);
        };
        send(watch, {}).then(
            () => watchEnd(key, watch),
            (error: unknown) => {
                watch.sending = false;
                if (disposed || watches.get(key) !== watch) return;
                if (notSetUp(error) && pages.has(watch.pluginId)) watchCheck(key, watch);
                else if (!retriable(error)) watchEnd(key, watch);
                else
                    watch.retry = setTimeout(
                        retry,
                        Math.min(30_000, 1_000 * 2 ** watch.failures++),
                    );
            },
        );
    };
    const watchAll = (pluginId?: string): void => {
        for (const [key, watch] of watches)
            if (pluginId === undefined || watch.pluginId === pluginId) watchCheck(key, watch);
    };

    return {
        get: () => store.getState(),
        subscribe: (listener) => store.subscribe(listener),
        conversations: connection.genUiActions,
        pluginSetupWatch(source, element, pluginId, installationId) {
            if (disposed || !source.origin) return;
            const key = keyOf(source, element);
            const watch: Watch = watches.get(key) ?? {
                source,
                element,
                pluginId,
                ...(installationId === undefined ? {} : { installationId }),
                kind: "plugin",
                title: pluginId,
                id: idCreate(),
                messageId: idCreate(),
                shown: false,
                sending: false,
                failures: 0,
            };
            watches.set(key, watch);
            unfollow ??= plugins.subscribe(() => watchAll());
            watchCheck(key, watch);
        },
        pluginPageShow(pluginId) {
            pages.set(pluginId, (pages.get(pluginId) ?? 0) + 1);
            watchAll(pluginId);
        },
        pluginPageHide(pluginId) {
            const shown = (pages.get(pluginId) ?? 0) - 1;
            if (shown > 0) return void pages.set(pluginId, shown);
            pages.delete(pluginId);
            // A page detached and attached again in one commit has not closed;
            // a closed one ends the taps still waiting for it.
            queueMicrotask(() => {
                if (pages.has(pluginId)) return;
                for (const [key, watch] of watches)
                    if (watch.pluginId === pluginId && !watch.sending && watch.retry === undefined)
                        watchEnd(key, watch);
            });
        },
        async secretSubmit(source, element, opened, title, secret, grant) {
            if (disposed) throw new UserError(t().desktop.genUiResult.cloudClosed);
            const key = keyOf(source, element);
            const sub: Submission = unanswered.get(key) ?? {
                source,
                element,
                kind: "cluster_secret",
                title,
                ...opened,
                shown: false,
            };
            unanswered.set(key, sub);
            try {
                const answer = await send(sub, { secret, grant });
                unanswered.delete(key);
                return answer;
            } catch (error) {
                if (!retriable(error)) unanswered.delete(key);
                throw error;
            }
        },
        handbookPreview(itemId, seq, base) {
            const key = JSON.stringify([itemId, seq, base]);
            const held = handbookPreviews.get(key);
            if (held) return held;
            let reading = false;
            let comparison: HappyAgentHandbookComparison | undefined;
            const listeners = new Set<() => void>();
            const preview: HappyAgentGenUiHandbookPreview = {
                get: () => comparison,
                subscribe(listener) {
                    listeners.add(listener);
                    if (!disposed && !reading && comparison === undefined) {
                        reading = true;
                        void handbookComparisonRead(
                            deps.request,
                            itemId,
                            base === null ? { seq: 0 } : { revision: base },
                            { seq },
                        ).then(
                            (value) => {
                                if (disposed) return;
                                comparison = value;
                                for (const notify of listeners) notify();
                            },
                            () => {
                                // The card already carries a fallback preview.
                                reading = false;
                            },
                        );
                    }
                    return () => {
                        listeners.delete(listener);
                    };
                },
            };
            handbookPreviews.set(key, preview);
            return preview;
        },
        handbookRights,
        async handbookApply(source, element, title) {
            if (disposed || !source.origin)
                throw new UserError(t().desktop.genUiResult.approvalUnavailable);
            const key = keyOf(source, element);
            const sub: Submission = unanswered.get(key) ?? {
                source,
                element,
                kind: "handbook_apply",
                title,
                id: idCreate(),
                messageId: idCreate(),
                shown: false,
            };
            unanswered.set(key, sub);
            try {
                await send(sub, {});
                unanswered.delete(key);
            } catch (error) {
                if (!retriable(error)) unanswered.delete(key);
                else {
                    const message = error instanceof Error ? error.message : undefined;
                    localSet(sub, {
                        type: "failure",
                        code: "retry",
                        ...(message ? { message } : {}),
                    });
                }
                throw error;
            }
        },
        async computeApprovalDecide(source, element) {
            if (disposed || !source.origin || !source.toolCall)
                throw new UserError(t().desktop.genUiResult.approvalUnavailable);
            const key = keyOf(source, element);
            /* One answer stands on a card. A lost answer to the other button is not
               retried later: its ID would replay what it said, not what was last asked. */
            for (const [held, other] of unanswered)
                if (
                    other.kind === "compute_approval" &&
                    other.element !== element &&
                    happyAgentGenUiCardSame(other.source, source)
                )
                    unanswered.delete(held);
            const sub: Submission = unanswered.get(key) ?? {
                source,
                element,
                kind: "compute_approval",
                title: "",
                id: idCreate(),
                messageId: idCreate(),
                shown: false,
            };
            unanswered.set(key, sub);
            let answer: unknown;
            try {
                answer = await send(sub, {});
                unanswered.delete(key);
            } catch (error) {
                if (!retriable(error)) unanswered.delete(key);
                throw error;
            }
            // A failure is answered with 200: nothing was decided, and the card says why.
            const outcome = happyAgentGenUiActionResultRead(record(answer)?.action)?.outcome;
            if (outcome?.type === "failure")
                throw new UserError(
                    outcome.message ?? t().desktop.genUiResult.answerNotTaken,
                    outcome.code,
                );
        },
        [Symbol.dispose]() {
            disposed = true;
            handbookPreviews.clear();
            for (const [key, watch] of watches) watchEnd(key, watch);
        },
    };
}
