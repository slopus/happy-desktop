import { formatList, t } from "happy-desktop-i18n";
import { use, useSyncExternalStore, type ReactNode } from "react";
import {
    HAPPY_AGENT_AUTOMATON_INSTRUCTIONS_MAX_BYTES,
    HAPPY_AGENT_CANVAS_BASE_ID,
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    happyAgentAutomatonIdRead,
    happyAgentAutomatonLocation,
    happyAgentAutomatonMenus,
    happyAgentAutomatonReplyPending,
    happyAgentShareAutomatonTarget,
    type HappyAgentSharesStore,
    type HappyAgentViewers,
    type HappyAgentActivities,
    type HappyAgentActivitiesAgentSnapshot,
    type HappyAgentAutomata,
    type HappyAgentAutomataSnapshot,
    type HappyAgentAutomaton,
    type HappyAgentAutomatonId,
    type HappyAgentAutomatonLogLine,
    type HappyAgentAutomatonModel,
    type HappyAgentAutomatonUsageSnapshot,
    type HappyAgentCanvasSnapshot,
    type HappyAgentCanvasWidgetContent,
    type HappyAgentCanvasWidgetId,
    type HappyAgentLiveActivity,
    type HappyAgentClockStore,
    type HappyAgentSessionLocation,
    type HappyAgentTeamRoster,
    type HappyAgentWorkspaceStore,
    happyAgentEntityTile,
} from "happy-desktop-state";
import {
    Button,
    ComposerModelControl,
    EmptyState,
    EntityEditButton,
    EntityEditContext,
    HappyAgentAutomatonPage,
    HappyAgentAutomationsPage,
    HappyAgentBotSettingsDialog,
    type FileLinkOpenHandler,
    type GenUiActionHandler,
    type GenUiActionType,
    type GenUiFormHost,
    type MessageReferences,
    type PeekLink,
    type HappyAgentAutomatonCanvasWidgetBody,
    type HappyAgentAutomatonCanvasWidgetView,
    happyAgentActivityUpdatedText,
    happyAgentComposerModelControlProps,
    type SidebarItem,
    type SidebarSection,
    ShareButton,
} from "happy-desktop-ui";
import { activityCardOf } from "../activityPresentation";
import { ownerInitials } from "../agentFaces";
import { reactFrameSubscribe } from "../reactFrameSubscribe";
import { HappyAgentViewersSlot } from "./HappyAgentViewersSlot";

/**
 * Each canvas widget's body as last drawn, by its content, with what else it
 * was drawn from. The surface draws again on every clock tick and every frame
 * of its chat, and a body that comes back as the same object is one the
 * canvas does not draw again (`HappyAgentAutomatonCanvasLayer` memoises it);
 * rebuilt each time, every card on the canvas re-rendered on every frame.
 */
const canvasBodiesDrawn = new WeakMap<
    HappyAgentCanvasWidgetContent,
    { readonly from: readonly unknown[]; readonly body: HappyAgentAutomatonCanvasWidgetBody }
>();

/** The body drawn from `content` and `from` before, else `draw()`'s, kept for next time. */
function canvasBodyKept(
    content: HappyAgentCanvasWidgetContent,
    from: readonly unknown[],
    draw: () => HappyAgentAutomatonCanvasWidgetBody,
): HappyAgentAutomatonCanvasWidgetBody {
    const kept = canvasBodiesDrawn.get(content);
    if (
        kept &&
        kept.from.length === from.length &&
        kept.from.every((value, index) => Object.is(value, from[index]))
    )
        return kept.body;
    const body = draw();
    canvasBodiesDrawn.set(content, { from, body });
    return body;
}

/**
 * The sidebar's Automations row, under Artifacts, one per window: it stands for
 * the addressed server's automata, which nest under it while one is open.
 */
export const AUTOMATA_ITEM = "automata";

const AUTOMATON_ROW_PREFIX = "automaton:";

export function automatonRowId(id: string): string {
    return `${AUTOMATON_ROW_PREFIX}${id}`;
}

/** The automaton a sidebar row opens, or undefined for any other row. */
export function automatonRowParse(rowId: string): HappyAgentAutomatonId | undefined {
    return rowId.startsWith(AUTOMATON_ROW_PREFIX)
        ? happyAgentAutomatonIdRead(rowId.slice(AUTOMATON_ROW_PREFIX.length))
        : undefined;
}

/** The list of a connection without automata: nothing, and nothing to wait for. */
export const AUTOMATA_NONE: HappyAgentAutomataSnapshot = {
    availability: "unsupported",
    automata: [],
    loading: false,
    error: null,
    chatsClosed: new Set(),
    modelsPending: new Map(),
    modelErrors: new Map(),
    settings: null,
    repliesAwaited: new Map(),
    hidden: new Set(),
    stopping: new Set(),
    stopErrors: new Map(),
};

/** The activities of a server that keeps none, or before the automaton is known. */
const ACTIVITIES_NONE: HappyAgentActivitiesAgentSnapshot = {
    availability: "unsupported",
    own: [],
    subagents: [],
    history: [],
    loading: false,
    historyHasMore: false,
    historyLoadingMore: false,
    error: null,
};
const ACTIVITIES_NONE_STORE = {
    get: () => ACTIVITIES_NONE,
    subscribe: () => () => undefined,
};

/** The canvas before the automaton is known. */
const CANVAS_NONE: HappyAgentCanvasSnapshot = {
    availability: "unknown",
    widgets: [],
    arrows: [],
    version: null,
    loading: false,
    error: null,
    html: new Map(),
    files: new Map(),
    forms: new Map(),
    widgetError: null,
    dismissing: new Set(),
};
const CANVAS_NONE_STORE = {
    get: () => CANVAS_NONE,
    subscribe: () => () => undefined,
};

/** The usage before the automaton is known. */
const USAGE_NONE: HappyAgentAutomatonUsageSnapshot = { usage: null, running: null, error: null };
const USAGE_NONE_STORE = {
    get: () => USAGE_NONE,
    subscribe: () => () => undefined,
};

/** The log while the automaton's conversation is still opening. */
const AUTOMATON_LOG_NONE: readonly HappyAgentAutomatonLogLine[] = [];

/** An automaton's face: its picture, or the live placeholder its id picks, as a bot's. */
export function automatonFace(automaton: HappyAgentAutomaton) {
    return {
        initials: ownerInitials(automaton.name),
        ...(automaton.avatar
            ? {
                  imageUrl: automaton.avatar.url,
                  ...(automaton.avatar.icon
                      ? { imageTile: happyAgentEntityTile(automaton.avatar.icon) }
                      : {}),
              }
            : { placeholderSeed: automaton.id }),
    };
}

/**
 * Who may see an automaton, as its lock says it, named from the team the
 * connection holds; undefined when everyone on the server may. Its owner
 * sees it whoever else does.
 */
export function automatonAudience(
    automaton: HappyAgentAutomaton,
    team: HappyAgentTeamRoster | undefined,
    /** What the server calls its Chief of Staff, who alone changes the audience. */
    chiefOfStaffName: string | undefined,
): { readonly label: string; readonly detail: string } | undefined {
    const audience = automaton.audience;
    if (audience.kind === "everyone") return undefined;
    const ids = [...new Set([...(automaton.owner ? [automaton.owner] : []), ...audience.userIds])];
    const viewer = team?.viewerId;
    const others = ids.filter((id) => id !== viewer);
    const named = others.flatMap((id) => {
        const name = team?.members.find((member) => member.id === id)?.name;
        return name ? [name] : [];
    });
    const unnamed = others.length - named.length;
    const words = t().app.automata;
    const you = viewer !== undefined && ids.includes(viewer);
    const people = [
        ...(you ? [words.you] : []),
        ...named,
        ...(unnamed === 0 ? [] : [words.otherPeople({ count: unnamed })]),
    ];
    const onlyYou = you && people.length === 1;
    return {
        label: onlyYou
            ? words.onlyYou
            : people.length === 0
              ? words.nobody
              : words.visibleTo({ people: formatList(people) }),
        // What its lock's tooltip says under who may see it.
        detail: words.audienceChange({
            chief: chiefOfStaffName ?? t().common.chiefOfStaff,
        }),
    };
}

/**
 * Where an automaton stands, in its row's activity lane: one blocked on a
 * person asks for the reader, as an agent waiting on a question does. Its
 * agent is always at work, so ongoing work shows nothing.
 */
function automatonRowStatus(automaton: HappyAgentAutomaton): Pick<SidebarItem, "status"> {
    switch (automaton.status.state) {
        case "ongoing":
            return {};
        case "blocked":
            return { status: "awaitingInput" };
        case "paused":
        case "completed":
            return {};
    }
}

/**
 * The Automations row and, while one of them is open, the automata nested
 * under it, on a server that has automata. Archived automata leave the list.
 */
export function automataSidebarItems(
    snapshot: HappyAgentAutomataSnapshot,
    /** Whether an automaton is open, which unfolds the list under the row. */
    expanded: boolean,
    /** The team the connection holds, which names who may see a private one. */
    team?: HappyAgentTeamRoster,
    /** What the server calls its Chief of Staff. */
    chiefOfStaffName?: string,
): SidebarItem[] {
    if (snapshot.availability !== "available") return [];
    return [
        automataSidebarItem(),
        ...(expanded
            ? automataShown(snapshot).map((automaton): SidebarItem => {
                  const audience = automatonAudience(automaton, team, chiefOfStaffName);
                  return {
                      id: automatonRowId(automaton.id),
                      // Drawn as a bot's row is, whose identity it shares.
                      kind: "project",
                      label: automaton.name,
                      depth: 1,
                      reorderable: false,
                      ...automatonRowStatus(automaton),
                      ...automatonFace(automaton),
                      // One only some people see wears a lock.
                      ...(audience
                          ? {
                                mark: {
                                    icon: "lock",
                                    label: audience.label,
                                    detail: audience.detail,
                                },
                            }
                          : {}),
                  };
              })
            : []),
    ];
}

/** The automata the sidebar lists, in its order: every one not archived. */
export function automataShown(
    snapshot: HappyAgentAutomataSnapshot,
): readonly HappyAgentAutomaton[] {
    return snapshot.automata.filter((automaton) => automaton.archivedAt === null);
}

function automataSidebarItem(): SidebarItem {
    return {
        icon: "zap",
        tint: "orange",
        id: AUTOMATA_ITEM,
        kind: "project",
        label: t().app.automata.automations,
        reorderable: false,
    };
}

/**
 * Every automation on one Happy Cloud server, as the sidebar's Automations row
 * opens them: the list stays current on its own from the server's automata.
 */
export function HappyAgentAutomationsSurface(props: {
    readonly automata: HappyAgentAutomata;
    readonly clock: HappyAgentClockStore;
    /** The team the connection holds, which names who may see a private automaton. */
    readonly team?: HappyAgentTeamRoster | undefined;
    /** What the server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string | undefined;
    onAutomationOpen(id: HappyAgentAutomatonId): void;
    /** Asks the Chief of Staff for one, which alone makes automata. */
    onAutomationCreate?(): void;
}) {
    const list = props.automata.list();
    const snapshot = useSyncExternalStore(list.subscribe, list.get, list.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const shown = automataShown(snapshot);
    return (
        <HappyAgentAutomationsPage
            automations={shown.map((automaton) => {
                const audience = automatonAudience(automaton, props.team, props.chiefOfStaffName);
                return {
                    id: automaton.id,
                    name: automaton.name,
                    status: automaton.status,
                    ...automatonFace(automaton),
                    ...(audience ? { audience } : {}),
                };
            })}
            error={snapshot.error?.message ?? null}
            loading={snapshot.loading && shown.length === 0}
            now={now}
            onAutomationOpen={(id) => {
                const automaton = shown.find((entry) => entry.id === id);
                if (automaton) props.onAutomationOpen(automaton.id);
            }}
            {...(props.onAutomationCreate ? { onAutomationCreate: props.onAutomationCreate } : {})}
            {...(props.chiefOfStaffName === undefined
                ? {}
                : { chiefOfStaffName: props.chiefOfStaffName })}
        />
    );
}

/**
 * Where what an automaton's chat and canvas link to opens: the page has no
 * pane of its own beside them, so its host decides.
 */
export interface HappyAgentAutomatonLinks {
    /** Reads and opens the `happy://` links a canvas card carries. */
    readonly entities: MessageReferences;
    /** Opens a file link a canvas card carries. */
    readonly fileLinkOpen: FileLinkOpenHandler;
    /** What a Gen UI card's links and buttons do. */
    readonly genUi: {
        readonly onAction: GenUiActionHandler;
        readonly supported: ReadonlySet<GenUiActionType>;
    };
    /** Opens what a link in the chat names; false where the host has nothing for it. */
    open(link: PeekLink): boolean;
}

export interface HappyAgentAutomatonSurfaceProps {
    readonly automata: HappyAgentAutomata;
    readonly automatonId: string;
    readonly clock: HappyAgentClockStore;
    /** The team the connection holds, which names who may see a private automaton. */
    readonly team?: HappyAgentTeamRoster | undefined;
    /** The window's workspace, whose open conversation is the automaton's chat. */
    readonly workspace: HappyAgentWorkspaceStore;
    /** The server's activities, whose agent listing names the automaton's tree's. */
    readonly activities?: HappyAgentActivities | undefined;
    /** Whether the server can take a change now. */
    readonly online: () => boolean;
    /** The icon picker renames it, so its settings show no name field. */
    readonly nameInPicker?: boolean;
    /** Who else views what this window views; the automaton on screen is one of those. */
    readonly viewers?: HappyAgentViewers | undefined;
    /** Sharing with people on the server, whose dialog the window draws; absent without `capabilities.shares`. */
    readonly shares?: HappyAgentSharesStore | undefined;
    /** Opens one of its agents' conversations, from an activity card's header. */
    readonly onAgentOpen?: (location: HappyAgentSessionLocation) => void;
    /**
     * The automaton's chat as the window composes every chat: its root agent's
     * ordinary conversation, transcript and composer, at `location`.
     */
    readonly chatConversation: (
        location: HappyAgentSessionLocation,
        automatonName: string,
        reply: {
            /** Since when a person's message waits for its reply; `null` while none does. */
            readonly pending: { readonly since: number } | null;
            /** Shows the wait from the moment the reader sends. */
            readonly awaited: () => void;
        },
        links: HappyAgentAutomatonLinks | undefined,
    ) => ReactNode;
    /**
     * Hosts the page, giving it where its links open; absent, every link on
     * its canvas reads as its words.
     */
    readonly linksHost?: (
        location: HappyAgentSessionLocation,
        page: (links: HappyAgentAutomatonLinks) => ReactNode,
    ) => ReactNode;
}

/**
 * One automaton, from its server's list: the canvas with its status, and
 * beside it its root agent's own conversation, which shows people's messages
 * and the automaton's replies alone.
 */
export function HappyAgentAutomatonSurface(props: HappyAgentAutomatonSurfaceProps) {
    const list = props.automata.list();
    const snapshot = useSyncExternalStore(list.subscribe, list.get, list.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const id = happyAgentAutomatonIdRead(props.automatonId);
    const editable =
        use(EntityEditContext)({ kind: "automaton", id: props.automatonId }) !== undefined;
    const automaton =
        id === undefined ? undefined : snapshot.automata.find((entry) => entry.id === id);
    // Its tree's open activities: its root agent's, and its subtasks' and helpers'.
    const activityStore =
        automaton !== undefined && props.activities?.availability() === "available"
            ? props.activities.agent(automaton.agentId)
            : ACTIVITIES_NONE_STORE;
    const activities = useSyncExternalStore(
        activityStore.subscribe,
        activityStore.get,
        activityStore.get,
    );
    // Its canvas: the widgets and arrows its agent placed around its card.
    const canvasStore = automaton ? props.automata.canvas(automaton.id) : CANVAS_NONE_STORE;
    const canvas = useSyncExternalStore(canvasStore.subscribe, canvasStore.get, canvasStore.get);
    // What its whole tree spent, read again every few seconds while shown.
    const usageStore = automaton ? props.automata.usage(automaton.id) : USAGE_NONE_STORE;
    const usage = useSyncExternalStore(usageStore.subscribe, usageStore.get, usageStore.get);
    // One the server stopped showing the reader, such as by narrowing who may see it.
    if (id !== undefined && automaton === undefined && snapshot.hidden.has(id))
        return (
            <EmptyState
                description={t().app.automata.noAccessDescription}
                icon="lock"
                size="panel"
                title={t().app.automata.noAccess}
            />
        );
    if (id === undefined || automaton === undefined)
        return (
            <EmptyState
                description={
                    snapshot.loading
                        ? t().app.automata.reading
                        : t().app.automata.missingDescription
                }
                icon="spark"
                size="panel"
                title={snapshot.loading ? t().app.automata.opening : t().app.automata.missing}
            />
        );
    const chatOpen = !snapshot.chatsClosed.has(automaton.id);
    // Its log is read from the same conversation its chat shows, once open.
    const conversation =
        workspace.conversation.type === "ready" &&
        workspace.conversation.value.conversationId === automaton.agentId
            ? workspace.conversation.value
            : undefined;
    const location = happyAgentAutomatonLocation(automaton);
    const model = snapshot.modelsPending.get(automaton.id) ?? automaton.model;
    const modelUpdate = (next: Partial<HappyAgentAutomatonModel>): void => {
        if (props.online()) list.modelUpdate(automaton.id, { ...model, ...next });
    };
    const menus = conversation?.menus;
    const world = {
        bots: workspace.list.bots,
        tasks: [...workspace.list.taskDirectory, ...workspace.list.tasksArchived],
    };
    const face = automatonFace(automaton);
    const audience = automatonAudience(automaton, props.team, workspace.list.chiefOfStaff?.name);
    const onAgentOpen = props.onAgentOpen;
    /** An activity as its card draws it, named for the automaton's tree. */
    const activityCard = (activity: HappyAgentLiveActivity) => {
        const card = activityCardOf(activity, world, now, {
            ...(onAgentOpen
                ? {
                      onAgentOpen: (agentId: string) =>
                          onAgentOpen({
                              ...location,
                              sessionId: agentId as HappyAgentSessionLocation["sessionId"],
                          }),
                  }
                : {}),
        });
        // The canvas is the automaton's, and its card the one place its face
        // shows: a card names no author, and a subtask's says which one.
        const own = activity.agentId === automaton.agentId;
        return {
            ...card,
            agent: own
                ? {
                      name: automaton.name,
                      place: t().app.automata.automaton,
                      face: { type: "agent" as const, ...face },
                  }
                : { ...card.agent, place: t().app.activity.subtaskOf({ name: automaton.name }) },
            author: "hidden" as const,
            ...(own ? {} : { caption: card.agent.name }),
        };
    };
    const activityById = new Map(
        [...activities.own, ...activities.subagents, ...activities.history].map((activity) => [
            activity.id,
            activity,
        ]),
    );
    // An activity's card leaves the canvas once it has ended, and with it
    // every arrow to or from it: completed, or no longer among its tree's
    // open ones once their first read has answered.
    const activitiesRead = activities.availability === "available" && !activities.loading;
    const canvasWidgets = canvas.widgets.filter((widget) => {
        if (widget.content.kind !== "activity") return true;
        const activity = activityById.get(widget.content.activityId);
        return activity ? activity.state !== "completed" : !activitiesRead;
    });
    const canvasWidgetIds = new Set<string>([
        HAPPY_AGENT_CANVAS_BASE_ID,
        ...canvasWidgets.map((widget) => widget.id),
    ]);
    const canvasArrows = canvas.arrows.filter(
        (arrow) => canvasWidgetIds.has(arrow.from.widget) && canvasWidgetIds.has(arrow.to.widget),
    );
    // Its forms are answered here, from the canvas's own store, as a chat's are from its call's.
    const canvasForms = props.automata.canvas(automaton.id);
    const canvasWidgetsOf = (links: HappyAgentAutomatonLinks | undefined) =>
        canvasWidgets.map((widget): HappyAgentAutomatonCanvasWidgetView => {
            const content = widget.content;
            const body = ((): HappyAgentAutomatonCanvasWidgetBody => {
                if (content.kind === "genui") {
                    const local = canvas.forms.get(widget.id) ?? HAPPY_AGENT_GEN_UI_FORM_EMPTY;
                    return canvasBodyKept(
                        content,
                        [local, canvasForms, list, automaton.id, links?.genUi],
                        () => {
                            const form: GenUiFormHost | undefined = content.form
                                ? {
                                      state: content.form.state,
                                      writable: true,
                                      submission: content.form.submission,
                                      local,
                                      draftUpdate: (name, draft) =>
                                          canvasForms.formDraftUpdate(widget.id, name, draft),
                                      errorsUpdate: (errors) =>
                                          canvasForms.formErrorsUpdate(widget.id, errors),
                                      // An answer waits for its reply, as a message does.
                                      submit: (element, answers) =>
                                          canvasForms
                                              .formSubmit(widget.id, element, answers)
                                              .then(() => list.replyAwait(automaton.id)),
                                  }
                                : undefined;
                            return {
                                kind: "genui",
                                render: content.render,
                                images: content.images,
                                ...(form ? { form } : {}),
                                ...(links ? { actions: links.genUi } : {}),
                            };
                        },
                    );
                }
                if (content.kind === "activity") {
                    const activity = activityById.get(content.activityId);
                    // A card is drawn again when what it says changes, not on
                    // every tick: its footer's "Updated …" is the only clock it shows.
                    // Opening its agent goes to the same place whichever draw made it.
                    return canvasBodyKept(
                        content,
                        [
                            activity,
                            activity
                                ? happyAgentActivityUpdatedText(activity.updatedAt, now)
                                : null,
                            automaton,
                            workspace.list.bots,
                            workspace.list.taskDirectory,
                            workspace.list.tasksArchived,
                        ],
                        () => ({
                            kind: "activity",
                            card: activity ? activityCard(activity) : null,
                        }),
                    );
                }
                if (content.kind === "markdown")
                    return canvasBodyKept(content, [links?.entities, links?.fileLinkOpen], () => ({
                        kind: "markdown",
                        text: content.text,
                        ...(links
                            ? { entities: links.entities, onFileLinkOpen: links.fileLinkOpen }
                            : {}),
                    }));
                if (content.kind === "file") {
                    const file = canvas.files.get(widget.id);
                    return canvasBodyKept(content, [file], () => ({
                        kind: "file",
                        name: content.name,
                        mediaType: content.mediaType,
                        size: content.size,
                        file,
                    }));
                }
                const html = canvas.html.get(widget.id);
                return canvasBodyKept(content, [html], () => ({ kind: "html", html }));
            })();
            return {
                id: widget.id,
                x: widget.x,
                y: widget.y,
                w: widget.w,
                h: widget.h,
                title: widget.title,
                needsInput: widget.needsInput,
                // An answered form can be put away; nothing else on the canvas can.
                dismissible: content.kind === "genui" && content.form?.state === "submitted",
                dismissing: canvas.dismissing.has(widget.id),
                body,
            };
        });
    const modelError = snapshot.modelErrors.get(automaton.id);
    const stopError = snapshot.stopErrors.get(automaton.id);
    // Whether any agent in its tree has a run going, as the server last said;
    // until it has, Stop stays live.
    const running = usage.running ?? true;
    // Its settings, in the editor a bot's use; an untouched field follows the
    // automaton's own value, so a rewrite it makes itself shows at once.
    const settings = snapshot.settings?.automatonId === automaton.id ? snapshot.settings : null;
    const instructions = settings?.instructionsDraft ?? automaton.instructions ?? "";
    const settingsDialog = settings ? (
        <HappyAgentBotSettingsDialog
            instructions={instructions}
            instructionsBytes={new TextEncoder().encode(instructions).byteLength}
            instructionsMaximumBytes={HAPPY_AGENT_AUTOMATON_INSTRUCTIONS_MAX_BYTES}
            name={automaton.name}
            nameDraft={settings.nameDraft ?? automaton.name}
            onClose={() => list.settingsCancel()}
            onInstructionsChange={(value) => list.settingsInstructionsUpdate(value)}
            {...(props.nameInPicker
                ? {}
                : { onNameChange: (value: string) => list.settingsNameUpdate(value) })}
            onSubmit={() => {
                if (props.online()) list.settingsSubmit();
            }}
            subject="automaton"
            submitting={settings.submitting}
            {...(automaton.avatar
                ? {
                      imageUrl: automaton.avatar.url,
                      ...(automaton.avatar.icon
                          ? { imageTile: happyAgentEntityTile(automaton.avatar.icon) }
                          : {}),
                  }
                : { placeholderSeed: automaton.id })}
            {...(settings.error ? { error: settings.error.message } : {})}
        />
    ) : null;
    const shares = props.shares;
    // Being on screen is what says the reader views it, and marks a share of it seen.
    const headerControls =
        editable || props.viewers || (shares && automaton.canShare) ? (
            <>
                <HappyAgentViewersSlot
                    compact
                    target={{ type: "automaton", id: automaton.id }}
                    viewers={props.viewers}
                />
                <EntityEditButton subject={{ kind: "automaton", id: automaton.id }} />
                {shares ? (
                    <ShareButton
                        onClick={() => shares.shareOpen(happyAgentShareAutomatonTarget(automaton))}
                        text
                    />
                ) : null}
            </>
        ) : undefined;
    const pageOf = (links: HappyAgentAutomatonLinks | undefined) => (
        <>
            {settingsDialog}
            <HappyAgentAutomatonPage
                {...(headerControls ? { headerControls } : {})}
                onInstructionsOpen={() => list.settingsOpen(automaton.id)}
                canvas={{
                    widgets: canvasWidgetsOf(links),
                    arrows: canvasArrows,
                    onWidgetMove: (widgetId, x, y) => {
                        if (props.online())
                            canvasForms.widgetMove(widgetId as HappyAgentCanvasWidgetId, x, y);
                    },
                    onWidgetDismiss: (widgetId) => {
                        if (props.online())
                            canvasForms.widgetDismiss(widgetId as HappyAgentCanvasWidgetId);
                    },
                }}
                {...(canvas.widgetError ? { canvasError: canvas.widgetError.message } : {})}
                {...(menus
                    ? {
                          model: (
                              <ComposerModelControl
                                  {...happyAgentComposerModelControlProps(
                                      happyAgentAutomatonMenus(menus, model),
                                      {
                                          onModelChange: (selection) =>
                                              modelUpdate({
                                                  ...(selection.providerId === undefined
                                                      ? {}
                                                      : { providerId: selection.providerId }),
                                                  modelId: selection.modelId,
                                                  ...(selection.effort === undefined
                                                      ? {}
                                                      : { effort: selection.effort }),
                                              }),
                                          onEffortChange: (effort) => {
                                              if (effort !== undefined) modelUpdate({ effort });
                                          },
                                      },
                                  )}
                              />
                          ),
                      }
                    : {})}
                {...(modelError ? { modelError: modelError.message } : {})}
                usage={usage.usage}
                stop={{
                    running,
                    stopping: snapshot.stopping.has(automaton.id),
                    ...(stopError ? { error: stopError.message } : {}),
                    onStop: () => {
                        if (props.online()) list.runStop(automaton.id);
                    },
                }}
                automaton={{
                    name: automaton.name,
                    face,
                    status: automaton.status,
                    log: conversation?.automatonLog ?? AUTOMATON_LOG_NONE,
                    subtasks: automaton.subtaskIds.length,
                    archived: automaton.archivedAt !== null,
                    ...(audience ? { audience } : {}),
                }}
                chat={props.chatConversation(
                    location,
                    automaton.name,
                    {
                        pending: happyAgentAutomatonReplyPending(snapshot, automaton),
                        awaited: () => list.replyAwait(automaton.id),
                    },
                    links,
                )}
                chatOpen={chatOpen}
                now={now}
                onChatOpenChange={(open) => list.chatOpenUpdate(automaton.id, open)}
            />
        </>
    );
    return props.linksHost ? props.linksHost(location, pageOf) : pageOf(undefined);
}
