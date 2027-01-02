import {
    questNodeMade,
    type QuestCreating,
    type QuestNode,
    type QuestNodeChange,
    type QuestNodeKind,
    type QuestTreeFilter,
    type QuestTreeGrant,
    type QuestTreeQuest,
    type QuestTreeRow,
    type QuestTreeSnapshot,
    type QuestTreeStore,
} from "happy-desktop-state";
import { formatList, formatNumber, t } from "happy-desktop-i18n";
import {
    memo,
    useCallback,
    useDeferredValue,
    useLayoutEffect,
    useMemo,
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
} from "react";
import { ContextMenu } from "../../ContextMenu";
import { escapeLayerRef } from "../../escapeLayers";
import { Icon } from "../../Icon";
import { commandModifier } from "../../keyboardShortcut";
import type { MenuItem } from "../../Menu";
import { ScrollArea } from "../../Scrollbar";
import { QuestFieldControl, type QuestEntityPick } from "./QuestFields";
import {
    QuestKindGlyph,
    QuestNeedsMark,
    QuestNodeMark,
    QuestProgressBar,
    QuestWorkersMark,
    questNodeTitle,
    questProgressText,
    type QuestHost,
} from "./questPresentation";
import {
    LANE_MARK,
    LANE_PROGRESS,
    LANE_PROGRESS_SHORT,
    QUEST_HEAD_HEIGHT,
    QUEST_ROW_GAP,
    QUEST_ROW_HEIGHT,
    QUEST_ROW_INDENT,
    QUEST_ROW_PITCH,
    questDragOf,
    questDragRows,
    questDropNearest,
    questFieldsHeld,
    questRowLanes,
    questTreeHead,
    questTreeHeaded,
    questTreeShape,
    type QuestDrag,
    type QuestDropSlot,
    type QuestFieldsHeld,
    type QuestTreeNodeRow,
    type QuestTreeShape,
} from "./questTreeLayout";

/** What the tree does to its store; the store itself fits. */
export type QuestTreeActions = Pick<
    QuestTreeStore,
    | "nodeFoldUpdate"
    | "nodeChange"
    | "nodeMove"
    | "nodeStep"
    | "createOpen"
    | "createTextUpdate"
    | "createSubmit"
    | "createLinesSubmit"
    | "createClose"
    | "renameOpen"
    | "renameTextUpdate"
    | "renameSubmit"
    | "renameClose"
    | "rowsHoldUpdate"
>;

export interface QuestTreeProps {
    readonly host: QuestHost;
    readonly tree: Pick<
        QuestTreeSnapshot,
        "grant" | "rows" | "undone" | "quests" | "creating" | "renaming" | "filter"
    >;
    readonly actions: QuestTreeActions;
    /** Names the tree for assistive technology. */
    readonly label: string;
    /** The node open over the tree, whose row says so. */
    readonly openId?: string | null;
    readonly onOpen: (node: QuestNode) => void;
    readonly onLinkCopy: (node: QuestNode) => void;
    readonly entityPicker?: (pick: QuestEntityPick) => ReactNode;
    /** On the page's reading column, or as wide as what holds it. */
    readonly column?: "page" | "fill";
    readonly "data-testid"?: string;
}

/** Pointer travel, in px, before a press becomes a drag: the sidebar's own. */
const DRAG_THRESHOLD = 4;
/** How near the scrollport's edge a drag scrolls it, and how fast at most. */
const EDGE_ZONE = 48;
const EDGE_SPEED = 14;
/** The rows' own height until the list has been measured, for a fixture's first frame. */
const VIEWPORT_FIRST = 640;
/** Rows drawn beyond each edge of what is in sight. */
const OVERSCAN = 10;
/** Between the names over the lanes, as between the lanes. */
const HEAD_GAP = 8;

const CHILD_KIND: Partial<Record<QuestNodeKind, QuestNodeKind>> = {
    quest: "mission",
    mission: "task",
};

/** What a row asks for; one object for the whole list, so a row redraws for its own sake alone. */
interface QuestRowHandlers {
    readonly fold: (id: string, open: boolean) => void;
    readonly change: (id: string, change: QuestNodeChange) => void;
    readonly create: (node: QuestNode) => void;
    /** `from` is what asked for it, and takes the focus back. */
    readonly menu: (key: string, x: number, y: number, from: HTMLElement) => void;
    readonly renameText: (text: string) => void;
    readonly renameSubmit: () => void;
    readonly renameClose: () => void;
}

/** Does what moves the rows as the reader's own act, so nothing holds the others back from it. */
type QuestRowsAct = (act: () => void) => void;

/** The chord that moves a row, as this platform writes it. */
const moveCaps = (arrow: string): string =>
    commandModifier === "Meta" ? `⌥${arrow}` : `Alt+${arrow}`;

const childNew = (kind: QuestNodeKind): string =>
    kind === "quest"
        ? t().quests.action.newQuest
        : kind === "mission"
          ? t().quests.action.newMission
          : t().quests.action.newTask;

/**
 * One row. It is the treeitem and the tree's one stop for Tab; its controls
 * join the order only while the keyboard is on it, so Tab walks into the row's
 * own fields and not through every row's.
 */
const QuestTreeRowView = memo(function QuestTreeRowView(props: {
    row: QuestTreeNodeRow;
    host: QuestHost;
    deepest: number;
    levels: boolean;
    width: number;
    held: QuestFieldsHeld;
    active: boolean;
    open: boolean;
    renaming: string | undefined;
    handlers: QuestRowHandlers;
    entityPicker: ((pick: QuestEntityPick) => ReactNode) | undefined;
}) {
    const { handlers, host, row } = props;
    const { node, view } = row;
    const title = questNodeTitle(node);
    const child = CHILD_KIND[node.kind];
    const lanes = questRowLanes(
        row.views,
        { depth: props.deepest, progress: props.levels },
        props.width,
        props.held,
    );
    const words = t().quests.action;
    const tabIndex = props.active ? 0 : -1;
    const progress = node.progress;
    return (
        <div
            aria-expanded={row.expandable ? row.open : undefined}
            aria-level={row.depth + 1}
            aria-posinset={row.position}
            aria-selected={props.open}
            aria-setsize={row.setSize}
            className="happy-quest-row"
            data-archived={node.archived ? "" : undefined}
            data-context={row.context ? "" : undefined}
            data-happy-desktop-ui="quest-row"
            data-kind={node.kind}
            data-node-id={node.id}
            data-pending={row.pending ? "" : undefined}
            data-row={row.key}
            role="treeitem"
            style={{ paddingLeft: 8 + row.depth * QUEST_ROW_INDENT }}
            tabIndex={tabIndex}
        >
            <span
                aria-hidden="true"
                className="happy-quest-row__fold"
                data-empty={row.expandable ? undefined : ""}
                onClick={(event) => {
                    event.stopPropagation();
                    if (row.expandable) handlers.fold(node.id, !row.open);
                }}
            >
                {row.expandable ? (
                    <Icon name={row.open ? "chevron-down" : "chevron-right"} size={12} />
                ) : null}
            </span>
            <span className="happy-quest-row__mark">
                <QuestNodeMark node={node} />
            </span>
            {props.renaming === undefined ? (
                <span className="happy-quest-row__title">
                    <span
                        className="happy-quest-row__name"
                        data-placeholder={node.title.trim() === "" ? "" : undefined}
                        title={title}
                    >
                        {title}
                    </span>
                    {node.quest?.private ? (
                        <span
                            aria-label={t().quests.modal.private}
                            className="happy-quest-row__tag"
                            role="img"
                            title={t().quests.modal.private}
                        >
                            <Icon name="lock" size={12} />
                        </span>
                    ) : null}
                    {node.archived ? (
                        <span className="happy-quest-row__tag">{t().quests.modal.archived}</span>
                    ) : null}
                </span>
            ) : (
                <QuestTitleInput
                    kind={node.kind}
                    label={words.rename}
                    onCancel={handlers.renameClose}
                    onSubmit={handlers.renameSubmit}
                    onText={handlers.renameText}
                    submitOnLeave
                    text={props.renaming}
                />
            )}
            {child === undefined ? null : (
                <button
                    aria-label={childNew(child)}
                    className="happy-quest-row__act"
                    onClick={(event) => {
                        event.stopPropagation();
                        handlers.create(node);
                    }}
                    tabIndex={tabIndex}
                    title={childNew(child)}
                    type="button"
                >
                    <Icon name="plus" size={14} />
                </button>
            )}
            {lanes.fields.map((lane) => {
                const field = lane.fields[node.kind];
                return (
                    <span
                        className="happy-quest-row__lane"
                        key={lane.key}
                        style={{ width: lane.width }}
                    >
                        {field === undefined ? null : (
                            <QuestFieldControl
                                entityPicker={props.entityPicker}
                                field={field}
                                glyphOnly={lane.glyphOnly}
                                host={host}
                                node={node}
                                onChange={(change) => handlers.change(node.id, change)}
                                place="row"
                                tabIndex={tabIndex}
                                view={view}
                            />
                        )}
                    </span>
                );
            })}
            {lanes.progress === "none" ? null : (
                <span
                    className="happy-quest-row__lane happy-quest-row__progress"
                    style={{
                        width: lanes.progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT,
                    }}
                    title={progress && questProgressText(progress)}
                >
                    {/* A task has none of its own, and one with no tasks yet has none to show. */}
                    {progress === undefined || progress.total === 0 ? null : (
                        <>
                            <QuestProgressBar progress={progress} />
                            {lanes.progress === "full" ? (
                                <span aria-hidden="true">
                                    {formatNumber(progress.done)}/{formatNumber(progress.total)}
                                </span>
                            ) : null}
                        </>
                    )}
                </span>
            )}
            {lanes.marks ? (
                <>
                    <span className="happy-quest-row__lane" style={{ width: LANE_MARK }}>
                        <QuestWorkersMark workers={node.workers} />
                    </span>
                    <span className="happy-quest-row__lane" style={{ width: LANE_MARK }}>
                        <QuestNeedsMark needs={node.openNeeds} />
                    </span>
                </>
            ) : null}
            <button
                aria-haspopup="menu"
                aria-label={words.more({ title })}
                className="happy-quest-row__act"
                onClick={(event) => {
                    event.stopPropagation();
                    const at = event.currentTarget.getBoundingClientRect();
                    handlers.menu(row.key, at.left, at.bottom + 4, event.currentTarget);
                }}
                tabIndex={tabIndex}
                type="button"
            >
                <Icon name="more" size={14} />
            </button>
        </div>
    );
});

/** A title being written in place, for a new node or one renamed. */
function QuestTitleInput(props: {
    kind: QuestNodeKind;
    label: string;
    text: string;
    onText: (text: string) => void;
    onSubmit: () => void;
    onCancel: () => void;
    /** Several lines pasted at once, each a title of its own. */
    onLines?: (lines: readonly string[]) => void;
    /** Leaving it keeps what was written; otherwise only an empty one goes. */
    submitOnLeave?: boolean;
}) {
    // Taken with all it says, so typing replaces the title and an arrow edits it.
    const attach = useCallback((input: HTMLInputElement | null) => {
        if (!input) return;
        input.focus({ preventScroll: true });
        input.select();
    }, []);
    return (
        <input
            aria-label={props.label}
            className="happy-quest-row__input"
            data-escape-own=""
            data-quest-static=""
            onBlur={() => {
                if (props.submitOnLeave) props.onSubmit();
                else if (props.text.trim() === "") props.onCancel();
            }}
            onChange={(event) => props.onText(event.currentTarget.value)}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                    event.preventDefault();
                    props.onSubmit();
                } else if (event.key === "Escape") {
                    event.preventDefault();
                    props.onCancel();
                }
            }}
            onPaste={(event) => {
                const lines = event.clipboardData
                    .getData("text/plain")
                    .split(/\r?\n/u)
                    // A pasted list brings its marks, which are not the titles.
                    .map((line) =>
                        line.replace(/^\s*(?:[-*+•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/u, "").trim(),
                    )
                    .filter(Boolean);
                if (!props.onLines || lines.length < 2) return;
                event.preventDefault();
                props.onLines(lines);
            }}
            placeholder={t().quests.action.create({ kind: props.kind })}
            ref={attach}
            type="text"
            value={props.text}
        />
    );
}

interface QuestMenuAt {
    readonly key: string;
    readonly x: number;
    readonly y: number;
    readonly from: HTMLElement;
    readonly act: QuestRowsAct;
    /** The second list, of the missions a task may move to. */
    readonly missions?: true;
}

/**
 * QuestTree — quests, their missions and their tasks as one tree, only the rows
 * on screen drawn. Every row is one height, and the fields stand in lanes that
 * every kind shares, in the order the view gives them.
 *
 * A row opens its node; its controls change it in place. Arrow keys walk the
 * rows and fold them, Alt with Up and Down moves the row, F2 renames it, and
 * Tab goes into its fields. A drag moves a row among its siblings, a task also
 * into another mission of its quest: the others make room where it will land.
 *
 * What others change never moves the row the reader is on. What the reader
 * does moves rows in one glide.
 */
export function QuestTree(props: QuestTreeProps) {
    const { actions, host } = props;
    const late = useDeferredValue(props.tree);
    // A filter answers in the background, so the next key never waits for the
    // rows of the last one; every other change is drawn at once, and nothing is
    // drawn late that the reader has lost since.
    const tree =
        late.filter === props.tree.filter || late.grant !== props.tree.grant ? props.tree : late;
    const [menu, setMenu] = useState<QuestMenuAt>();
    const handlers: Omit<QuestRowHandlers, "menu"> = {
        fold: actions.nodeFoldUpdate,
        change: actions.nodeChange,
        create: (node) => {
            const child = CHILD_KIND[node.kind];
            if (child) actions.createOpen(child, node.id);
        },
        renameText: actions.renameTextUpdate,
        renameSubmit: actions.renameSubmit,
        renameClose: actions.renameClose,
    };
    const menuRow = menu && tree.rows.find((row) => row.key === menu.key);
    return (
        <>
            <QuestTreeList
                actions={actions}
                column={props.column ?? "fill"}
                creating={tree.creating}
                data-testid={props["data-testid"]}
                entityPicker={props.entityPicker}
                filter={tree.filter}
                grant={tree.grant}
                handlers={handlers}
                host={host}
                label={props.label}
                onMenu={setMenu}
                onOpen={props.onOpen}
                openId={props.openId ?? null}
                quests={tree.quests}
                renaming={tree.renaming}
                rows={tree.rows}
                undone={tree.undone}
            />
            {menu && menuRow?.type === "node" ? (
                <QuestRowMenu
                    actions={actions}
                    at={menu}
                    host={host}
                    onClose={() => {
                        setMenu(undefined);
                        if (menu.from.isConnected) menu.from.focus({ preventScroll: true });
                    }}
                    onLinkCopy={props.onLinkCopy}
                    onMissions={() => setMenu({ ...menu, missions: true })}
                    onOpen={props.onOpen}
                    quest={tree.quests.get(menuRow.node.questId)}
                    row={menuRow}
                />
            ) : null}
        </>
    );
}

function QuestRowMenu(props: {
    at: QuestMenuAt;
    row: QuestTreeNodeRow;
    quest: QuestTreeQuest | undefined;
    host: QuestHost;
    actions: QuestTreeActions;
    onOpen: (node: QuestNode) => void;
    onLinkCopy: (node: QuestNode) => void;
    onMissions: () => void;
    onClose: () => void;
}) {
    const { actions, at, host, row } = props;
    const { node } = row;
    const words = t().quests.action;
    const child = CHILD_KIND[node.kind];
    const others = (props.quest?.missions ?? []).filter(
        (mission) =>
            mission.id !== node.missionId && !mission.archived && !questNodeMade(mission.id),
    );
    const agentId = node.quest?.agentId;
    const items: readonly MenuItem[] = at.missions
        ? [
              { kind: "label", label: words.moveTo },
              ...others.map(
                  (mission): MenuItem => ({
                      kind: "item",
                      id: `mission:${mission.id}`,
                      label: questNodeTitle(mission),
                  }),
              ),
          ]
        : [
              { kind: "item", id: "open", label: words.open, icon: "eye", disabled: row.pending },
              ...(agentId !== undefined && host.onAgentOpen && !row.pending
                  ? [{ kind: "item", id: "chat", label: words.openChat, icon: "chat" } as const]
                  : []),
              ...(child
                  ? [{ kind: "item", id: "create", label: childNew(child), icon: "plus" } as const]
                  : []),
              { kind: "item", id: "rename", label: words.rename, icon: "edit", shortcut: "F2" },
              { kind: "separator" },
              {
                  kind: "item",
                  id: "up",
                  label: words.moveUp,
                  icon: "arrow-up",
                  shortcut: moveCaps("↑"),
              },
              {
                  kind: "item",
                  id: "down",
                  label: words.moveDown,
                  icon: "arrow-down",
                  shortcut: moveCaps("↓"),
              },
              ...(node.kind === "task" && others.length > 0
                  ? [
                        {
                            kind: "item",
                            id: "missions",
                            label: words.moveTo,
                            icon: "forward",
                        } as const,
                    ]
                  : []),
              { kind: "separator" },
              {
                  kind: "item",
                  id: "link",
                  label: words.copyLink,
                  icon: "link",
                  disabled: row.pending,
              },
              // A quest is archived where its task is.
              ...(node.kind === "quest"
                  ? []
                  : [
                        {
                            kind: "item",
                            id: "archive",
                            label: node.archived ? words.unarchive : words.archive,
                            icon: "archive",
                        } as const,
                    ]),
          ];
    return (
        <ContextMenu
            // A second list is a menu of its own: it takes the focus as it opens.
            key={at.missions ? "missions" : "row"}
            data-testid="quest-row-menu"
            items={items}
            onClose={props.onClose}
            onSelect={(id) => {
                if (id === "missions") {
                    props.onMissions();
                    return;
                }
                props.onClose();
                at.act(() => {
                    if (id === "open") props.onOpen(node);
                    else if (id === "chat") host.onAgentOpen?.(agentId ?? node.id);
                    else if (id === "create" && child) actions.createOpen(child, node.id);
                    else if (id === "rename") actions.renameOpen(node.id);
                    else if (id === "up") actions.nodeStep(node.id, -1);
                    else if (id === "down") actions.nodeStep(node.id, 1);
                    else if (id === "link") props.onLinkCopy(node);
                    else if (id === "archive")
                        actions.nodeChange(node.id, { archived: !node.archived });
                    else if (id.startsWith("mission:")) {
                        const missionId = id.slice("mission:".length);
                        actions.nodeFoldUpdate(missionId, true);
                        actions.nodeMove(node.id, { missionId });
                    }
                });
            }}
            x={at.x}
            y={at.y}
        />
    );
}

interface QuestPress {
    readonly pointerId: number;
    readonly key: string;
    readonly startX: number;
    readonly startY: number;
    /** How far under the row's top edge the pointer took hold of it. */
    readonly grab: number;
    clientY: number;
    drag: QuestDrag | undefined;
    slot: QuestDropSlot | undefined;
    /** Where the held row's top edge is now, from the top of the rows. */
    offset: number;
    /** What the rows of the drag were drawn by, and how the store lets go of them. */
    grant: QuestTreeGrant | undefined;
    rowsRelease: (() => void) | undefined;
}

interface QuestDragging {
    readonly grant: QuestTreeGrant;
    readonly drag: QuestDrag;
    readonly slot: QuestDropSlot;
    /** Where the row was as it last crossed into a slot; between slots it moves without a render. */
    readonly offset: number;
}

/** A drag that ended, until the rows say what came of it. */
interface QuestDropped {
    readonly key: string;
    /** The rows as they stood with it in its new place, so they differ by what others did alone. */
    readonly placed?: readonly QuestTreeRow[];
    readonly after?: string | null;
}

/** The rows in sight: the first of them, and how many fit. */
interface QuestSight {
    readonly first: number;
    readonly fit: number;
}

const sightOf = (top: number, height: number): QuestSight => ({
    first: Math.max(0, Math.floor(top / QUEST_ROW_PITCH)),
    fit: Math.ceil(height / QUEST_ROW_PITCH) + 1,
});

const FIELDS_NONE: QuestFieldsHeld = new Set();
const KEYS_NONE: ReadonlySet<string> = new Set();

const rowTranslate = (top: number): string => `translateY(${String(top)}px)`;

/** The rows' scrolled column: which are drawn, where the keyboard is, and the drag. */
function QuestTreeList(props: {
    grant: QuestTreeGrant;
    rows: readonly QuestTreeRow[];
    undone: ReadonlySet<string>;
    quests: ReadonlyMap<string, QuestTreeQuest>;
    host: QuestHost;
    actions: QuestTreeActions;
    handlers: Omit<QuestRowHandlers, "menu">;
    onMenu: (at: QuestMenuAt) => void;
    label: string;
    column: "page" | "fill";
    creating: QuestCreating | null;
    renaming: { readonly id: string; readonly text: string } | null;
    filter: QuestTreeFilter;
    openId: string | null;
    onOpen: (node: QuestNode) => void;
    entityPicker: ((pick: QuestEntityPick) => ReactNode) | undefined;
    "data-testid": string | undefined;
}) {
    const { actions } = props;
    const scroller = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement | null>(null);
    const [width, setWidth] = useState(0);
    const [sight, setSight] = useState(() => sightOf(0, VIEWPORT_FIRST));
    /** Where the rows were last scrolled to, kept so that no commit has to measure it. */
    const scrolled = useRef(0);
    const [pointed, setPointed] = useState(false);
    const [held, setHeld] = useState(() => questFieldsHeld(props.quests, FIELDS_NONE));
    /** The row the keyboard was last on, and where, for when it leaves the tree. */
    const [focused, setFocused] = useState<{ readonly key: string; readonly index: number }>();
    const [dragged, setDragging] = useState<QuestDragging>();
    // The rows of a drag are a copy, which ends at once with what allowed it.
    const dragging = dragged?.grant === props.grant ? dragged : undefined;
    if (dragged && !dragging) setDragging(undefined);
    const [moved, setMoved] = useState("");
    const hintId = useId();
    const press = useRef<QuestPress | undefined>(undefined);
    const frame = useRef<number | undefined>(undefined);
    const suppressClick = useRef(false);
    const pendingFocus = useRef<string | undefined>(undefined);
    /** Focus is on a row or inside one, so a row that goes hands it on. */
    const focusInside = useRef(false);
    /** The commit that comes next is what the reader's own act made of the rows. */
    const ownActing = useRef(false);
    const dropped = useRef<QuestDropped | undefined>(undefined);
    /** Where each row was seen as the reader last acted, some of them on their way. */
    const stood = useRef<ReadonlyMap<string, number> | undefined>(undefined);
    const settled = useRef<{
        rows: readonly QuestTreeRow[];
        undone: ReadonlySet<string>;
        filter: QuestTreeFilter;
        openId: string | null;
        /** The rows drawn, in order, and where each was going. */
        drawn: ReadonlyMap<string, number>;
    }>({
        rows: props.rows,
        undone: props.undone,
        filter: props.filter,
        openId: props.openId,
        drawn: new Map(),
    });

    // A field someone gives its first value may ask for a lane of its own, which
    // moves the others: it waits while the pointer is over the rows.
    const heldNow = questFieldsHeld(props.quests, held);
    if (heldNow !== held && !pointed && !dragging) setHeld(heldNow);

    const rows = dragging ? questDragRows(dragging.drag, dragging.slot) : props.rows;
    const indexOf = (key: string): number => rows.findIndex((row) => row.key === key);
    const isNode = (row: QuestTreeRow | undefined): row is QuestTreeNodeRow => row?.type === "node";

    // The tab stop: where the reader left it, else the row that took its place,
    // else the open node's, else the first. Derived, so the tree always has one.
    const activeIndex = ((): number => {
        const held = focused === undefined ? -1 : indexOf(focused.key);
        if (held >= 0) return held;
        if (focused !== undefined)
            for (let at = Math.min(focused.index, rows.length - 1); at >= 0; at -= 1)
                if (isNode(rows[at])) return at;
        const open = rows.findIndex((row) => isNode(row) && row.node.id === props.openId);
        return open >= 0 ? open : rows.findIndex(isNode);
    })();
    const activeKey = rows[activeIndex]?.key;
    const shape: QuestTreeShape = questTreeShape(rows);
    const headHeight = questTreeHeaded(rows, shape, width, held) ? QUEST_HEAD_HEIGHT : 0;
    const createIndex = props.creating ? rows.findIndex((row) => row.type === "create") : -1;

    // Every row is one height, so which are in sight is a division, and opening
    // a quest costs its rows rather than a measurement for every row there is.
    const first = Math.min(sight.first, Math.max(0, rows.length - sight.fit));
    const inSight = new Set<number>();
    for (
        let index = Math.max(0, first - OVERSCAN);
        index < Math.min(rows.length, first + sight.fit + OVERSCAN);
        index += 1
    )
        inSight.add(index);
    // The rows holding the tab stop, a title being written, and a drag stay
    // drawn wherever the list is scrolled to.
    for (const index of [activeIndex, createIndex, dragging?.slot.index ?? -1])
        if (index >= 0) inSight.add(index);
    const drawn = [...inSight].sort((left, right) => left - right);

    /**
     * What the reader does moves the rows as they meant it. The store answers at
     * once and React commits before this microtask, so what comes later, however
     * soon, is somebody else's.
     */
    const ownAct = useCallback((act?: () => void): void => {
        ownActing.current = true;
        if (act) {
            stood.current = rowsStand(list.current, settled.current.drawn);
            act();
        }
        queueMicrotask(() => {
            ownActing.current = false;
            stood.current = undefined;
        });
    }, []);
    const { handlers: rowHandlers, onMenu } = props;
    // The same object from one render to the next: a row is drawn again when it changes.
    const handlers = useMemo<QuestRowHandlers>(
        () => ({
            ...rowHandlers,
            menu: (key, x, y, from) => onMenu({ key, x, y, from, act: ownAct }),
        }),
        [rowHandlers, onMenu, ownAct],
    );
    const rowElement = (key: string): HTMLElement | undefined =>
        [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])].find(
            (element) => element.dataset.row === key,
        );
    const rowFocus = (index: number): void => {
        const row = rows[index];
        if (!row) return;
        setFocused({ key: row.key, index });
        const element = rowElement(row.key);
        const port = scroller.current;
        if (port) {
            // Clear of the lanes' names, which stay over the top of the rows.
            const top = index * QUEST_ROW_PITCH;
            const bottom = headHeight + top + QUEST_ROW_HEIGHT;
            // And of what is said over their foot.
            const fit =
                port.clientHeight -
                (Number.parseFloat(getComputedStyle(port).scrollPaddingBottom) || 0);
            if (top < port.scrollTop) port.scrollTop = top;
            else if (bottom > port.scrollTop + fit) port.scrollTop = bottom - fit;
        }
        if (element) {
            element.focus({ preventScroll: true });
            return;
        }
        pendingFocus.current = row.key;
    };
    const rowAttach = useCallback((slot: HTMLDivElement | null) => {
        const row = slot?.querySelector<HTMLElement>("[data-row]");
        if (!row || pendingFocus.current === undefined || row.dataset.row !== pendingFocus.current)
            return;
        pendingFocus.current = undefined;
        const active = document.activeElement;
        // Only if the reader has not gone elsewhere while the row scrolled in.
        if (
            active === null ||
            active === document.body ||
            row.closest('[role="tree"]')?.contains(active)
        )
            row.focus({ preventScroll: true });
    }, []);
    const portAttach = useCallback((port: HTMLDivElement | null) => {
        scroller.current = port;
        if (!port) return undefined;
        const read = (): void => {
            scrolled.current = port.scrollTop;
            const next = sightOf(port.scrollTop, port.clientHeight);
            setSight((now) => (now.first === next.first && now.fit === next.fit ? now : next));
        };
        port.addEventListener("scroll", read, { passive: true });
        const observer = new ResizeObserver(read);
        observer.observe(port);
        return () => {
            port.removeEventListener("scroll", read);
            observer.disconnect();
            scroller.current = null;
            const held = press.current;
            press.current = undefined;
            if (frame.current !== undefined) cancelAnimationFrame(frame.current);
            held?.rowsRelease?.();
        };
    }, []);
    const listAttach = useCallback((element: HTMLDivElement | null) => {
        list.current = element;
        if (!element) return undefined;
        const read = (): void => setWidth(element.clientWidth);
        read();
        const observer = new ResizeObserver(read);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    /** Scrolls by what others did to the rows, and answers how far. */
    const othersScroll = (
        port: HTMLDivElement,
        before: readonly QuestTreeRow[],
        undone: ReadonlySet<string>,
        drop: QuestDropped | undefined,
    ): number => {
        // What others did during a drag comes with its end, so that is told apart below.
        if (!drop && (ownActing.current || scrolled.current === 0)) return 0;
        // Someone else changed the rows: the one the reader is on, or the first
        // on screen, stays exactly where it is.
        const was = drop?.placed ?? before;
        const top = scrolled.current - headHeight;
        const from = Math.max(0, Math.floor(top / QUEST_ROW_PITCH));
        const to = Math.ceil((top + port.clientHeight) / QUEST_ROW_PITCH);
        const seen = was.slice(from, to);
        const now = new Map(props.rows.map((row, index) => [row.key, index]));
        // One dropped after a row that is gone lands somewhere else.
        const lands =
            typeof drop?.after !== "string" ||
            props.rows.some((row) => isNode(row) && row.node.id === drop.after);
        // A refused edit takes the reader's own rows back past the others, which stay.
        const back = !drop && undone.size > 0 ? questRowsUnder(was, undone) : undefined;
        const kept = drop
            ? lands
                ? drop.key
                : undefined
            : back === undefined && focusInside.current && activeKey;
        const anchor =
            seen.find((row) => row.key === kept && now.has(row.key)) ??
            seen.find((row) => row.key !== drop?.key && now.has(row.key) && !back?.has(row.key)) ??
            // They fill the screen.
            (back && seen.find((row) => now.has(row.key)));
        const place = anchor && now.get(anchor.key);
        if (!anchor || place === undefined) return 0;
        const shift = (place - was.indexOf(anchor)) * QUEST_ROW_PITCH;
        if (shift === 0) return 0;
        // Fewer rows can have ended the scrolling short of where it was.
        const most = port.scrollHeight - port.clientHeight;
        const start = scrolled.current > most ? scrolled.current : port.scrollTop;
        port.scrollTop = start + shift;
        scrolled.current = port.scrollTop;
        return scrolled.current - start;
    };
    const dragStop = (): QuestPress | undefined => {
        const held = press.current;
        press.current = undefined;
        if (frame.current !== undefined) cancelAnimationFrame(frame.current);
        frame.current = undefined;
        return held;
    };
    /** The reader lost a quest: the drag is over, and nothing of it is sent. */
    const dragCut = (): void => {
        const held = dragStop();
        held?.rowsRelease?.();
        // The row held goes back to its place, if it is still there.
        if (held?.drag) dropped.current = { key: held.drag.row.key };
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- rows placed by offset are outside the browser's own scroll anchoring: what the reader is on is held by correcting the live scroll position in the commit that moves it, and focus a removed row held passes to its neighbour
    useLayoutEffect(() => {
        const port = scroller.current;
        const before = settled.current;
        settled.current = {
            rows: props.rows,
            undone: props.undone,
            filter: props.filter,
            openId: props.openId,
            drawn: new Map(
                drawn.flatMap((index) => {
                    const row = rows[index];
                    return row ? [[row.key, index * QUEST_ROW_PITCH] as const] : [];
                }),
            ),
        };
        const places = settled.current.drawn;
        const seenAt = stood.current ?? before.drawn;
        stood.current = undefined;
        if (!port) return;
        // A window opened by its address, over a page no row of which had been
        // used, has nothing to give the focus back to: its row takes it.
        const closed = before.openId !== null && props.openId === null ? before.openId : null;
        if (
            closed !== null &&
            (document.activeElement === null || document.activeElement === document.body)
        ) {
            const index = rows.findIndex((row) => isNode(row) && row.node.id === closed);
            rowFocus(index >= 0 ? index : activeIndex);
        }
        if (
            focusInside.current &&
            (document.activeElement === null || document.activeElement === document.body) &&
            activeKey !== undefined
        ) {
            const next = rowElement(activeKey);
            if (next) next.focus({ preventScroll: true });
            else pendingFocus.current = activeKey;
        }
        if (press.current?.drag && press.current.grant !== props.grant) dragCut();
        if (dragging) {
            rowsCarry(list.current, places, seenAt, 0);
            return;
        }
        const drop = dropped.current;
        dropped.current = undefined;
        if (drop) {
            // Its last place was written past React, which may take it for the next one.
            const index = indexOf(drop.key);
            const slot = rowElement(drop.key)?.parentElement;
            if (slot && index >= 0) slot.style.transform = rowTranslate(index * QUEST_ROW_PITCH);
        }
        if (before.rows === props.rows) {
            if (drop) rowsCarry(list.current, places, seenAt, 0);
            return;
        }
        if (before.filter !== props.filter) {
            listHold(list.current);
            port.scrollTop = 0;
            return;
        }
        const undone = before.undone === props.undone ? KEYS_NONE : props.undone;
        const by = othersScroll(port, before.rows, undone, drop);
        rowsCarry(list.current, places, seenAt, by);
    });

    /* ---- Dragging --------------------------------------------------------- */

    const dragEnd = (keep: boolean): void => {
        const held = dragStop();
        if (!held?.drag) return;
        if (held.grant !== props.grant) {
            held.rowsRelease?.();
            return;
        }
        const { drag, slot } = held;
        stood.current = rowsStand(list.current, settled.current.drawn);
        const at = drag.rows.indexOf(drag.row);
        dropped.current = { key: drag.row.key };
        if (keep && slot && slot.index !== at) {
            dropped.current = {
                key: drag.row.key,
                placed: questDragRows(drag, slot),
                after: slot.after,
            };
            if (slot.opens !== undefined) actions.nodeFoldUpdate(slot.opens, true);
            actions.nodeMove(drag.row.node.id, {
                ...(slot.missionId === undefined ? {} : { missionId: slot.missionId }),
                after: slot.after,
            });
        }
        held.rowsRelease?.();
        setDragging(undefined);
    };
    const dragTo = (): void => {
        const held = press.current;
        const box = list.current?.getBoundingClientRect();
        if (!held?.drag || !held.grant || !box) return;
        const most = (held.drag.rows.length - 1) * QUEST_ROW_PITCH;
        held.offset = Math.min(most, Math.max(0, held.clientY - box.top - held.grab));
        const slot = questDropNearest(held.drag.slots, Math.round(held.offset / QUEST_ROW_PITCH));
        if (slot && slot !== held.slot) {
            held.slot = slot;
            stood.current = rowsStand(list.current, settled.current.drawn);
            setDragging({ grant: held.grant, drag: held.drag, slot, offset: held.offset });
        }
        const element = rowElement(held.key)?.parentElement;
        if (element) element.style.transform = rowTranslate(held.offset);
    };
    const edgeScroll = (): void => {
        const held = press.current;
        const port = scroller.current;
        if (!held?.drag || !port) return;
        const box = port.getBoundingClientRect();
        const near =
            held.clientY < box.top + EDGE_ZONE
                ? held.clientY - box.top - EDGE_ZONE
                : held.clientY > box.bottom - EDGE_ZONE
                  ? held.clientY - box.bottom + EDGE_ZONE
                  : 0;
        if (near !== 0) {
            port.scrollTop += Math.max(-1, Math.min(1, near / EDGE_ZONE)) * EDGE_SPEED;
            dragTo();
        }
        frame.current = requestAnimationFrame(edgeScroll);
    };
    const pointerDown = (event: PointerEvent<HTMLDivElement>): void => {
        suppressClick.current = false;
        if (event.button !== 0 || event.pointerType === "touch" || dragging) return;
        const target = event.target as Element;
        const row = target.closest<HTMLElement>("[data-row]");
        // A press on a control, or in what one opened elsewhere in the window, is its own.
        if (
            !row ||
            !event.currentTarget.contains(row) ||
            target.closest("button, input, [data-quest-static]")
        )
            return;
        press.current = {
            pointerId: event.pointerId,
            key: row.dataset.row ?? "",
            startX: event.clientX,
            startY: event.clientY,
            grab: event.clientY - row.getBoundingClientRect().top,
            clientY: event.clientY,
            drag: undefined,
            slot: undefined,
            offset: 0,
            grant: undefined,
            rowsRelease: undefined,
        };
    };
    const pointerMove = (event: PointerEvent<HTMLDivElement>): void => {
        const held = press.current;
        if (!held || held.pointerId !== event.pointerId) return;
        held.clientY = event.clientY;
        if (held.drag) {
            dragTo();
            return;
        }
        if (Math.hypot(event.clientX - held.startX, event.clientY - held.startY) < DRAG_THRESHOLD)
            return;
        const drag = questDragOf(props.rows, held.key);
        if (!drag || drag.slots.length < 2) {
            press.current = undefined;
            return;
        }
        held.drag = drag;
        held.grant = props.grant;
        held.rowsRelease = () => actions.rowsHoldUpdate(false);
        suppressClick.current = true;
        actions.rowsHoldUpdate(true);
        list.current?.setPointerCapture(event.pointerId);
        dragTo();
        frame.current = requestAnimationFrame(edgeScroll);
    };

    /* ---- Keyboard --------------------------------------------------------- */

    const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        const target = event.target as HTMLElement;
        if (target.dataset.row === undefined) {
            // From one of the row's own controls, Escape and the arrows go back to the row.
            if (!event.currentTarget.contains(target) || event.key !== "ArrowLeft") return;
            const row = target.closest<HTMLElement>("[data-row]");
            if (row) {
                event.preventDefault();
                row.focus();
            }
            return;
        }
        const index = indexOf(target.dataset.row);
        const row = rows[index];
        if (!isNode(row)) return;
        const { node } = row;
        const step = (by: 1 | -1): void => {
            for (let at = index + by; at >= 0 && at < rows.length; at += by)
                if (isNode(rows[at])) {
                    rowFocus(at);
                    return;
                }
        };
        if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
            event.preventDefault();
            ownAct(() => actions.nodeStep(node.id, event.key === "ArrowUp" ? -1 : 1));
            setMoved(node.id);
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                step(1);
                return;
            case "ArrowUp":
                event.preventDefault();
                step(-1);
                return;
            case "Home":
                event.preventDefault();
                rowFocus(rows.findIndex(isNode));
                return;
            case "End":
                event.preventDefault();
                {
                    let last = rows.length - 1;
                    while (last > 0 && !isNode(rows[last])) last -= 1;
                    rowFocus(last);
                }
                return;
            case "ArrowRight":
                event.preventDefault();
                if (!row.expandable) return;
                if (row.open) step(1);
                else ownAct(() => actions.nodeFoldUpdate(node.id, true));
                return;
            case "ArrowLeft":
                event.preventDefault();
                if (row.expandable && row.open) {
                    ownAct(() => actions.nodeFoldUpdate(node.id, false));
                    return;
                }
                for (let at = index - 1; at >= 0; at -= 1) {
                    const parent = rows[at];
                    if (isNode(parent) && parent.depth < row.depth) {
                        rowFocus(at);
                        return;
                    }
                }
                return;
            case "Enter":
            case " ":
                event.preventDefault();
                if (!row.pending) props.onOpen(node);
                return;
            case "F2":
                event.preventDefault();
                actions.renameOpen(node.id);
                return;
            default:
        }
    };

    const movedRow =
        moved === "" ? undefined : rows.find((row) => isNode(row) && row.node.id === moved);
    const height = Math.max(0, rows.length * QUEST_ROW_PITCH - QUEST_ROW_GAP);
    const head = questTreeHead(
        drawn.flatMap((index) => rows[index] ?? []),
        shape,
        width,
        held,
    );
    return (
        <ScrollArea
            className="happy-quest-tree"
            data-column={props.column}
            data-happy-desktop-ui="quest-tree"
            data-testid={props["data-testid"]}
            viewportClassName="happy-quest-tree__viewport"
            viewportProps={{ tabIndex: -1 }}
            viewportRef={portAttach}
        >
            <div className="happy-quest-tree__content">
                {headHeight > 0 ? (
                    // Each control names its own field to assistive technology.
                    <div aria-hidden="true" className="happy-quest-tree__head">
                        {head.lanes.map((lane) => (
                            <span
                                className="happy-quest-tree__head-name"
                                key={lane.key}
                                style={{ width: lane.width }}
                                title={lane.name}
                            >
                                {lane.name}
                            </span>
                        ))}
                        {head.progress === 0 ? null : (
                            <span
                                className="happy-quest-tree__head-name"
                                style={{ width: head.progress }}
                                title={t().quests.progress.label}
                            >
                                {t().quests.progress.label}
                            </span>
                        )}
                        <span
                            className="happy-quest-tree__head-left"
                            style={{
                                width:
                                    head.after -
                                    (head.progress === 0 ? 0 : head.progress + HEAD_GAP),
                            }}
                            {...(head.left.length === 0
                                ? {}
                                : {
                                      title: t().quests.tree.noRoom({
                                          fields: formatList(head.left),
                                      }),
                                  })}
                        >
                            {head.left.length === 0 ? null : `+${formatNumber(head.left.length)}`}
                        </span>
                    </div>
                ) : null}
                <div
                    aria-label={props.label}
                    className="happy-quest-tree__rows"
                    data-dragging={dragging ? "" : undefined}
                    onBlur={(event) => {
                        // A row that goes takes its focus with it and names nothing that has it now.
                        if (event.relatedTarget !== null)
                            focusInside.current = event.currentTarget.contains(event.relatedTarget);
                    }}
                    onClick={(event) => {
                        // What was clicked has acted already.
                        ownAct();
                        if (suppressClick.current) {
                            suppressClick.current = false;
                            return;
                        }
                        const target = event.target as Element;
                        const element = target.closest<HTMLElement>("[data-row]");
                        if (
                            !element ||
                            !event.currentTarget.contains(element) ||
                            target.closest("button, input")
                        )
                            return;
                        const row = rows[indexOf(element.dataset.row ?? "")];
                        if (isNode(row) && !row.pending) props.onOpen(row.node);
                    }}
                    onContextMenu={(event: MouseEvent<HTMLDivElement>) => {
                        const target = event.target as Element;
                        const element = target.closest<HTMLElement>("[data-row]");
                        if (
                            !element ||
                            !event.currentTarget.contains(element) ||
                            target.closest("input")
                        )
                            return;
                        event.preventDefault();
                        const box = element.getBoundingClientRect();
                        // The menu key says no place of its own: the menu opens at the row.
                        handlers.menu(
                            element.dataset.row ?? "",
                            event.clientX || box.left + 24,
                            event.clientY || box.bottom,
                            element,
                        );
                    }}
                    onFocus={(event) => {
                        if (!event.currentTarget.contains(event.target)) return;
                        focusInside.current = true;
                        const row = event.target.closest<HTMLElement>("[data-row]");
                        const key = row?.dataset.row;
                        if (key !== undefined && key !== focused?.key)
                            setFocused({ key, index: indexOf(key) });
                    }}
                    onKeyDown={keyDown}
                    onLostPointerCapture={() => dragEnd(true)}
                    onPointerCancel={() => dragEnd(false)}
                    onPointerDown={pointerDown}
                    onPointerEnter={() => setPointed(true)}
                    onPointerLeave={() => setPointed(false)}
                    onPointerMove={pointerMove}
                    onPointerUp={() => {
                        if (press.current?.drag) dragEnd(true);
                        else press.current = undefined;
                    }}
                    ref={listAttach}
                    aria-describedby={hintId}
                    role="tree"
                    // Reached from script alone: Tab stops at the row the keyboard is on.
                    tabIndex={-1}
                    style={{ height }}
                >
                    {dragging ? (
                        // Escape passes over what has no box, so this is not `hidden`, and
                        // answers before the window the tree may stand in.
                        <span
                            aria-hidden="true"
                            className="happy-visually-hidden"
                            ref={escapeLayerRef("menu", () => dragEnd(false))}
                        />
                    ) : null}
                    {drawn.map((index) => {
                        const row = rows[index];
                        if (!row) return null;
                        const lifted = dragging !== undefined && row === dragging.drag.row;
                        return (
                            <div
                                className="happy-quest-tree__slot"
                                data-held={lifted ? "" : undefined}
                                key={row.key}
                                ref={rowAttach}
                                role="presentation"
                                style={{
                                    transform: rowTranslate(
                                        lifted ? dragging.offset : index * QUEST_ROW_PITCH,
                                    ),
                                }}
                            >
                                {row.type === "create" ? (
                                    <QuestCreateRow
                                        actions={actions}
                                        creating={props.creating}
                                        depth={row.depth}
                                        kind={row.kind}
                                        onAct={ownAct}
                                    />
                                ) : (
                                    <QuestTreeRowView
                                        active={row.key === activeKey}
                                        deepest={shape.depth}
                                        entityPicker={props.entityPicker}
                                        handlers={handlers}
                                        host={props.host}
                                        levels={shape.progress}
                                        open={row.node.id === props.openId}
                                        renaming={
                                            props.renaming?.id === row.node.id
                                                ? props.renaming.text
                                                : undefined
                                        }
                                        row={row}
                                        width={width}
                                        held={held}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
                <p className="happy-visually-hidden" id={hintId}>
                    {t().quests.tree.reorderHint}
                </p>
                <p aria-live="polite" className="happy-visually-hidden">
                    {isNode(movedRow)
                        ? t().quests.tree.moved({
                              title: questNodeTitle(movedRow.node),
                              position: formatNumber(movedRow.position),
                              count: formatNumber(movedRow.setSize),
                          })
                        : ""}
                </p>
            </div>
        </ScrollArea>
    );
}

const rowSlots = (list: HTMLElement): readonly HTMLElement[] => [
    ...list.querySelectorAll<HTMLElement>(".happy-quest-tree__slot"),
];
const slotSeen = (slot: HTMLElement): number =>
    new DOMMatrixReadOnly(getComputedStyle(slot).transform).m42;

/** Where each of the drawn rows is seen now, which on its way is not where it goes. */
function rowsStand(
    list: HTMLElement | null,
    drawn: ReadonlyMap<string, number>,
): ReadonlyMap<string, number> {
    const slots = list ? rowSlots(list) : [];
    return new Map(
        [...drawn.keys()].flatMap((key, at) => {
            const slot = slots[at];
            return slot ? [[key, slotSeen(slot)] as const] : [];
        }),
    );
}

/** The keys of these rows and of every row under them, which goes where they go. */
function questRowsUnder(
    rows: readonly QuestTreeRow[],
    keys: ReadonlySet<string>,
): ReadonlySet<string> {
    const under = new Set<string>();
    let depth = Number.POSITIVE_INFINITY;
    for (const row of rows) {
        if (row.depth <= depth) depth = keys.has(row.key) ? row.depth : Number.POSITIVE_INFINITY;
        if (row.depth >= depth) under.add(row.key);
    }
    return under;
}

/**
 * Has each row glide on from where it was seen, `by` further as the list was
 * scrolled by that much, so that one nobody moved stays where it is on screen.
 * Without a scroll only rows that changed their order need it: React takes some
 * of those out and puts them back, and what comes back has no glide of its own.
 */
function rowsCarry(
    list: HTMLElement | null,
    places: ReadonlyMap<string, number>,
    before: ReadonlyMap<string, number>,
    by: number,
): void {
    if (!list) return;
    let last = Number.NEGATIVE_INFINITY;
    const order = new Map([...before.keys()].map((key, at) => [key, at]));
    const reordered = [...places.keys()].some((key) => {
        const at = order.get(key);
        if (at === undefined) return false;
        if (at < last) return true;
        last = at;
        return false;
    });
    if (by === 0 && !reordered) return;
    const slots = rowSlots(list);
    const carried = [...places].flatMap(([key, place], at) => {
        const slot = slots[at];
        const stood = before.get(key);
        // The row held goes with the pointer.
        if (!slot || stood === undefined || slot.dataset.held !== undefined) return [];
        const now = slotSeen(slot);
        // Put back, it stands at its place at once; on its way, it may just pass there.
        const back = reordered && Math.abs(now - place) < 0.01 && Math.abs(stood - place) > 0.01;
        return by === 0 && !back ? [] : [{ slot, place, from: (back ? stood : now) + by }];
    });
    for (const { slot, from } of carried) {
        slot.style.transition = "none";
        slot.style.transform = rowTranslate(from);
    }
    // They stand there before they are let go.
    list.getBoundingClientRect();
    for (const { slot, place } of carried) {
        slot.style.transition = "";
        slot.style.transform = rowTranslate(place);
    }
}

/** Lets the rows take their next places at once, for the rows of another filter. */
function listHold(list: HTMLElement | null): void {
    if (!list) return;
    list.dataset.still = "";
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            delete list.dataset.still;
        }),
    );
}

/** The row a new quest, mission or task is named in; it stays for the next one. */
function QuestCreateRow(props: {
    kind: QuestNodeKind;
    depth: number;
    creating: QuestCreating | null;
    actions: QuestTreeActions;
    onAct: (act: () => void) => void;
}) {
    const { actions, creating, kind } = props;
    // Named again after each one made, so its field is brought back into sight.
    const seen = useCallback((element: HTMLDivElement | null) => {
        element?.scrollIntoView({ block: "nearest" });
    }, []);
    return (
        <div
            className="happy-quest-row"
            data-creating=""
            data-happy-desktop-ui="quest-row-create"
            data-kind={kind}
            data-quest-static=""
            ref={seen}
            style={{ paddingLeft: 8 + props.depth * QUEST_ROW_INDENT }}
        >
            <span className="happy-quest-row__fold" data-empty="" />
            <span className="happy-quest-row__mark">
                <QuestKindGlyph kind={kind} />
            </span>
            <QuestTitleInput
                kind={kind}
                label={t().quests.action.create({ kind })}
                onCancel={() => {
                    props.onAct(actions.createClose);
                }}
                onLines={(lines) => {
                    props.onAct(() =>
                        actions.createLinesSubmit([
                            ...(creating?.text.trim() ? [creating.text] : []),
                            ...lines,
                        ]),
                    );
                }}
                onSubmit={() => {
                    props.onAct(creating?.text.trim() ? actions.createSubmit : actions.createClose);
                }}
                onText={actions.createTextUpdate}
                text={creating?.text ?? ""}
            />
        </div>
    );
}
