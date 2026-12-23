import { useSyncExternalStore } from "react";
import { t } from "happy-desktop-i18n";
import {
    chatPanelExchangeStoreCreate,
    composerCapabilitiesNone,
    happyAgentAvailabilityProject,
    happyAgentOwnerAuthor,
    type ChatPanelExchangeStore,
    type ChatPanelSource,
    type ComposerSnapshot,
    type HappyAgentConversationSnapshot,
    type HappyAgentGroupId,
    type HappyAgentSessionId,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    ChatPanel,
    conversationPreviewText,
    genUiMessageActions,
    type GenUiActionType,
} from "happy-desktop-ui";
import { botFace, ownerInitials } from "../agentFaces";
import type {
    AppHappyAgentDirectorySnapshot,
    AppHappyAgentDirectoryStore,
    AppHappyAgentEntry,
    AppHappyAgentSession,
} from "../AppHappyAgentView";
import { conversationGenUiHostCreate } from "../conversationGenUiHost";
import {
    artifactTitlesStoreNoop,
    messageReferenceEntities,
    messageReferencesCreate,
} from "../messageReferences";
import type { HappyAgentChatWindowTarget } from "../navigation/happyAgentChatWindow";
import { happyAgentRoutePath, type HappyAgentRoute } from "../navigation/happyAgentRoute";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

type Directory = Pick<AppHappyAgentDirectoryStore, "get" | "subscribe">;
type PanelRoute = Extract<HappyAgentRoute, { kind: "chat" }>;

/** What a card does in the panel itself; anything else it does in the full chat. */
const CARD_ACTIONS_HERE: ReadonlySet<GenUiActionType> = new Set(["message", "open", "copy"]);

export interface AppChatPanelModel {
    readonly route: PanelRoute;
    readonly directory: Directory;
    readonly exchange: ChatPanelExchangeStore;
    dispose(): void;
}

/**
 * Follows one conversation for the floating chat panel, opening it on its
 * server's workspace whenever that comes up, as its route would.
 */
export function appChatPanelModelCreate(input: {
    readonly directory: Directory;
    readonly route: PanelRoute;
    readonly shown: ChatPanelSource<boolean>;
}): AppChatPanelModel {
    const { directory, route } = input;
    const listeners = new Set<() => void>();
    let session: AppHappyAgentSession | undefined;
    let unfollow: (() => void)[] = [];
    let cardElsewhere = cardElsewhereCreate(undefined);
    const changed = (): void => {
        for (const listener of listeners) listener();
    };
    const sessionFollow = (): void => {
        const next = entryOf(directory.get(), route)?.session;
        if (next === session) return;
        for (const stop of unfollow) stop();
        session = next;
        const results = next?.genUiActionResults?.();
        const forms = next?.formRequests?.(false);
        const resultsChanged = (): void => {
            cardElsewhere = cardElsewhereCreate(next);
            changed();
        };
        unfollow = next
            ? [
                  next.workspace.subscribe(changed),
                  ...(results
                      ? [
                            results.subscribe(resultsChanged),
                            results.conversations.subscribe(resultsChanged),
                        ]
                      : []),
                  ...(forms ? [forms.subscribe(changed)] : []),
              ]
            : [];
        cardElsewhere = cardElsewhereCreate(next);
        if (next) {
            next.workspace.conversationOpen(
                route.chatId as HappyAgentSessionId,
                route.groupId as HappyAgentGroupId,
            );
            forms?.chatOpen(route.chatId);
        }
        changed();
    };
    const source = <Value,>(get: () => Value): ChatPanelSource<Value> => ({
        get,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    });
    const directoryUnsubscribe = directory.subscribe(sessionFollow);
    sessionFollow();
    const exchange = chatPanelExchangeStoreCreate({
        conversation: source(() => conversationOf(session?.workspace, route)),
        shown: input.shown,
        unread: source(() => botOf(session?.workspace, route)?.conversation.unread === true),
        formPending: source(
            () => session?.formRequests?.(false)?.get().summaries.has(route.chatId) === true,
        ),
        cardElsewhere: source(() => cardElsewhere),
    });
    return {
        route,
        directory,
        exchange,
        dispose() {
            directoryUnsubscribe();
            exchange[Symbol.dispose]();
            for (const stop of unfollow) stop();
        },
    };
}

function entryOf(
    directory: AppHappyAgentDirectorySnapshot,
    route: PanelRoute,
): AppHappyAgentEntry | undefined {
    return directory.happyAgents.find((entry) => entry.id === route.happyAgentId);
}

function botOf(workspace: HappyAgentWorkspaceStore | undefined, route: PanelRoute) {
    return workspace?.get().list.bots.find((bot) => bot.conversation.id === route.chatId);
}

function conversationOf(
    workspace: HappyAgentWorkspaceStore | undefined,
    route: PanelRoute,
): HappyAgentConversationSnapshot | undefined {
    const conversation = workspace?.get().conversation;
    return conversation?.type === "ready" && conversation.value.conversationId === route.chatId
        ? conversation.value
        : undefined;
}

/** Says which cards are finished in the full chat, and which of them the agent waits on. */
function cardElsewhereCreate(
    session: AppHappyAgentSession | undefined,
): Parameters<typeof chatPanelExchangeStoreCreate>[0]["cardElsewhere"] extends ChatPanelSource<
    infer Value
>
    ? Value
    : never {
    const results = session?.genUiActionResults?.();
    const answered = new Set<string>();
    if (results)
        for (const result of [
            ...results.get().values(),
            ...[...results.conversations.get().values()].flat(),
        ])
            if (result.toolCall && result.outcome.type === "success")
                answered.add(result.toolCall.callId);
    return ({ activity }) => {
        const card = activity.kind === "tool" ? activity.tool.presentation : undefined;
        if (card?.type !== "gen_ui" || card.formRef) return undefined;
        if (card.form) return card.form.state === "open" ? "answer" : undefined;
        const elsewhere = [...genUiMessageActions(card.document)].filter(
            (action) => !CARD_ACTIONS_HERE.has(action),
        );
        if (elsewhere.length === 0) return undefined;
        if (card.card && answered.has(card.card.toolCall.callId)) return undefined;
        return elsewhere.includes("compute_approval") ? "answer" : "card";
    };
}

/** What the input shows until the conversation is read. */
const COMPOSER_NONE: ComposerSnapshot = {
    scopeId: "",
    text: "",
    attachments: [],
    revision: 0,
    submission: { status: "idle" },
    focused: false,
    agentUserIds: [],
    capabilities: composerCapabilitiesNone,
    mentionCandidates: [],
};
const never = () => () => undefined;
const composerNone = () => COMPOSER_NONE;
const COMPRESSIONS_NONE = new Map<string, never>();
const compressionsNone = () => COMPRESSIONS_NONE;
const zero = () => 0;
const nothing = () => undefined;

export type AppChatPanelProps = {
    readonly model: AppChatPanelModel;
    /** Opens a place in the main window. */
    readonly elsewhereOpen: (target: HappyAgentChatWindowTarget) => void;
    /** Opens a web address where the person opens them. */
    readonly externalOpen: (url: string) => void;
    readonly onHeightChange: (height: number) => void;
    /** Whether the panel's place is held for a preview of what the agent just said. */
    readonly previewAsked: ChatPanelSource<boolean>;
    readonly onPreviewHeightChange: (height: number | undefined) => void;
    readonly onPreviewOpen: () => void;
};

/** The person's Chief of Staff in the floating chat panel, drawn from its server's live stores. */
export function AppChatPanel(props: AppChatPanelProps) {
    const { model, elsewhereOpen } = props;
    const { route } = model;
    const directory = useSyncExternalStore(
        model.directory.subscribe,
        model.directory.get,
        model.directory.get,
    );
    const entry = entryOf(directory, route);
    const session = entry?.session;
    const workspace = session?.workspace;
    const snapshot = useSyncExternalStore(
        workspace ? reactFrameSubscribe(workspace) : never,
        workspace?.get ?? nothing,
        workspace?.get ?? nothing,
    );
    const conversation = snapshot && conversationOf(workspace, route);
    const composer = useSyncExternalStore(
        conversation?.composer.subscribe ?? never,
        conversation?.composer.get ?? composerNone,
        conversation?.composer.get ?? composerNone,
    );
    const compressions = useSyncExternalStore(
        workspace?.attachmentCompressions.subscribe ?? never,
        workspace?.attachmentCompressions.get ?? compressionsNone,
        workspace?.attachmentCompressions.get ?? compressionsNone,
    );
    const exchange = useSyncExternalStore(
        model.exchange.subscribe,
        model.exchange.get,
        model.exchange.get,
    );
    const now = useSyncExternalStore(
        session?.clock.subscribe ?? never,
        session?.clock.get ?? zero,
        session?.clock.get ?? zero,
    );
    const connection = useSyncExternalStore(
        session?.connection.subscribe ?? never,
        session?.connection.get ?? nothing,
        session?.connection.get ?? nothing,
    );
    const formsStore = session?.formRequests?.(false);
    const forms = useSyncExternalStore(
        formsStore?.subscribe ?? never,
        formsStore?.get ?? nothing,
        formsStore?.get ?? nothing,
    );
    const previewAsked = useSyncExternalStore(
        props.previewAsked.subscribe,
        props.previewAsked.get,
        props.previewAsked.get,
    );
    const bot = botOf(workspace, route);
    const name = bot?.name ?? entry?.chiefOfStaffName ?? "Happy";
    const availability =
        entry && connection
            ? happyAgentAvailabilityProject(connection, true, {
                  status: entry.status,
                  ...(entry.message === undefined ? {} : { message: entry.message }),
              })
            : undefined;
    const online = availability?.online === true;
    const restarting = connection?.drain?.intent === "restart";
    const noModels =
        conversation?.menus?.modelOptions.length === 0 &&
        conversation.menus.currentAccount !== "hidden";
    const refusal = snapshot?.groupAccess.conversationRefusal;
    const heldBy = restarting
        ? t().app.composer.restarting
        : availability && !online
          ? t().app.composer.offline
          : availability?.admitting === false
            ? t().app.view.notAcceptingMessages
            : noModels
              ? t().app.composer.modelsNotConfigured
              : refusal;
    const submitDisabled = !conversation || !online || heldBy !== undefined;
    const notice = [
        ...(heldBy === undefined ? [] : [heldBy]),
        ...(composer.submission.status === "failed" ? [composer.submission.error.message] : []),
    ];
    // Shown unasked is only what the server calls unread, or a question that waits,
    // which it may not mark; it goes once it is read or answered.
    const asking = exchange.entries.some(
        (row) =>
            row.kind === "request" &&
            row.request.kind === "userInput" &&
            row.request.status === "pending",
    );
    const previewText =
        previewAsked && (asking || bot?.conversation.unread === true)
            ? (conversationPreviewText(exchange.entries) ??
              (exchange.elsewhere === "answer"
                  ? t().shell.activity.awaitingAnswer({ name })
                  : undefined))
            : undefined;
    const pathOpen = (path: string) => elsewhereOpen({ kind: "route", path });
    const fullOpen = () => pathOpen(happyAgentRoutePath(route));
    const linkOpen = (url: string) => elsewhereOpen({ kind: "link", url });
    const swallow = (operation: Promise<unknown>) => void operation.catch(() => undefined);
    return (
        <ChatPanel
            attachmentCompressions={compressions}
            avatar={{
                imageTheme: "brand",
                initials: ownerInitials(name),
                ...(bot ? botFace(bot) : {}),
            }}
            composer={composer}
            {...(exchange.elsewhere === undefined
                ? {}
                : {
                      elsewhere: {
                          label:
                              exchange.elsewhere === "answer"
                                  ? t().shell.activity.awaitingAnswer({ name })
                                  : t().conversation.chatPanel.card,
                          action: t().onboarding.cloudWeb.openInHappy,
                      },
                  })}
            {...(exchange.open && conversation && workspace
                ? {
                      exchange: {
                          activityTreatment: "focused" as const,
                          conversationId: conversation.conversationId,
                          entries: exchange.entries,
                          endKey: exchange.sent,
                          expandedMessageIds: conversation.expandedMessageIds,
                          ...(submitDisabled
                              ? {}
                              : {
                                    failureActions: {
                                        onRetry: (entryId: string) =>
                                            swallow(workspace.failureRetry(entryId)),
                                    },
                                }),
                          genUi: conversationGenUiHostCreate({
                              workspace,
                              conversationId: route.chatId as HappyAgentSessionId,
                              writable: !submitDisabled,
                              online: () => online,
                              linkOpen: props.externalOpen,
                              happyLinkOpen: linkOpen,
                              ...(forms
                                  ? { formRequests: { formOf: (id) => forms.forms.get(id) } }
                                  : {}),
                          }),
                          messageArrivals: conversation.arrivals,
                          motion: "calm-typed" as const,
                          now,
                          onAttachmentOpen: fullOpen,
                          onEntriesSeen: workspace.conversationEntriesSeen,
                          onImageOpen: fullOpen,
                          onMessageExpandedChange: workspace.messageExpandedSet,
                          onRequestSelectionChange: workspace.requestSelectionUpdate,
                          onToolMediaOpen: fullOpen,
                          onTracesSeen: workspace.turnTracesSeen,
                          ...(submitDisabled
                              ? {}
                              : {
                                    onRequestAnswer: (requestId, answers) => {
                                        model.exchange.questionAnswered();
                                        swallow(workspace.answerInput({ requestId, answers }));
                                    },
                                }),
                          references: messageReferencesCreate({
                              instanceId: entry?.instanceId,
                              webOrigin: entry?.webOrigin,
                              titles: artifactTitlesStoreNoop.get(),
                              titlesStore: artifactTitlesStoreNoop,
                              entities: messageReferenceEntities(snapshot?.list),
                              subagents: conversation.subagents,
                              onMessageLinkOpen: linkOpen,
                              onArtifactOpen: (artifactId) =>
                                  linkOpen(`happy://artifacts/${artifactId}`),
                              onGroupOpen: (groupId, chatId) =>
                                  pathOpen(
                                      happyAgentRoutePath(
                                          chatId === undefined
                                              ? {
                                                    kind: "group",
                                                    happyAgentId: route.happyAgentId,
                                                    groupId,
                                                }
                                              : {
                                                    kind: "chat",
                                                    happyAgentId: route.happyAgentId,
                                                    groupId,
                                                    chatId: chatId as HappyAgentSessionId,
                                                },
                                      ),
                                  ),
                          }),
                          requestSelections: conversation.requestSelections,
                          requestSubmissions: conversation.requestSubmissions,
                          running: conversation.running,
                          steeringSendId: conversation.steeringSendId,
                          viewerId: happyAgentOwnerAuthor.id,
                      },
                  }
                : {})}
            name={name}
            notice={notice}
            onAttachmentRemove={(id) => workspace?.composerAttachmentRemove(id)}
            onAttachmentsSelect={(files, origin) =>
                workspace?.composerAttachmentsAdd(files, origin)
            }
            onFocusChange={(focused) => workspace?.composerFocusUpdate(composer.scopeId, focused)}
            onHeightChange={props.onHeightChange}
            onOpen={fullOpen}
            onSend={() => {
                if (submitDisabled || !workspace) return;
                model.exchange.messageSubmitted();
                workspace.composerTextSubmit();
            }}
            {...(workspace && online && snapshot?.groupAccess.canAbort
                ? { onStop: () => swallow(workspace.runAbort()) }
                : {})}
            onValueChange={(value) => workspace?.composerTextUpdate(composer.scopeId, value)}
            placeholder={t().conversation.chatPanel.placeholder}
            {...(previewText === undefined
                ? {}
                : {
                      preview: {
                          text: previewText,
                          onOpen: props.onPreviewOpen,
                          onHeightChange: props.onPreviewHeightChange,
                      },
                  })}
            running={conversation?.running === true}
            submitDisabled={submitDisabled}
        />
    );
}
