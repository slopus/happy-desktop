import { useState, type CSSProperties, type ReactNode } from "react";
import {
    UserError,
    type ComposerSnapshot,
    type ConversationEntry,
    type ConversationMessageEntry,
    type HappyAgentSurfaceActiveTodo,
    type HappyAgentSurfaceCompletedTodo,
    type HappyAgentSurfaceId,
    type HappyAgentSurfacePerson,
    type HappyAgentSurfaceTodoId,
    type HappyAgentTodoListSnapshot,
} from "happy-desktop-state";
import { AppShell } from "../../src/AppShell";
import { MentionPicker, type Mentionable } from "../../src/Composer";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import { HappyAgentSurfaceChatPanel } from "../../src/pages/surfaces/HappyAgentSurfaceChatPanel";
import { EmptyState } from "../../src/EmptyState";
import type { MenuItem } from "../../src/Menu";
import { Sidebar, type SidebarItem, type SidebarReorder } from "../../src/Sidebar";
import { DocumentSlashMenu, documentSlashMenuItems } from "../../src/DocumentEditorMenus";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { HappyAgentSurfaceCreateDialog } from "../../src/pages/surfaces/HappyAgentSurfaceCreateDialog";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
    type HappyAgentSurfaceWidthToggle,
} from "../../src/pages/surfaces/HappyAgentSurfaceHeader";
import {
    HappyAgentSurfaceReferencePage,
    type HappyAgentSurfaceReferenceView,
} from "../../src/pages/surfaces/HappyAgentSurfaceReferencePage";
import { HappyAgentSurfaceNotMadePage } from "../../src/pages/surfaces/HappyAgentSurfaceNotMadePage";
import { HappyAgentSurfaceUnsupportedPage } from "../../src/pages/surfaces/HappyAgentSurfaceUnsupportedPage";
import { HappyAgentTodoSurfacePage } from "../../src/pages/surfaces/HappyAgentTodoSurfacePage";
import {
    surfaceSidebarMark,
    type HappyAgentSurfaceView,
} from "../../src/pages/surfaces/surfacePresentation";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { documentDocFromMarkdown, useDocumentAlone, useDocumentPair } from "./documentFixtures";
import { happyAgentMenus } from "./happyAgentChatFixtures";
import {
    LiveMessagesPage,
    MESSAGES,
    MESSAGES_SNAPSHOT,
    MESSAGES_SURFACE,
    MESSAGES_VIEWER,
    messagesHandlers,
} from "./messagesFixtures";
import { HappyAgentMessagesSurfacePage } from "../../src/pages/surfaces/HappyAgentMessagesSurfacePage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-019";

const SURFACE_ID = "surface-groceries" as HappyAgentSurfaceId;

function picture(from: string, to: string): string {
    return `data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="32" cy="32" r="14" fill="white" fill-opacity="0.5"/></svg>`,
    )}`;
}

const TEAL = { url: picture("#2baccc", "#1f6f8b"), thumbhash: "4bYFRwx0d4d/iIh4h4iHeHiICJeHcHQH" };
const AMBER = { url: picture("#ff9500", "#c2410c"), thumbhash: "5FsCTwpwd4dwiId3iHh3eHiHePd4eo8I" };

const MEMBERS = [
    { key: "u1", name: "Steve Korshakov", photo: TEAL },
    { key: "u2", name: "Ada Park" },
    { key: "u3", name: "Grace Lin", photo: AMBER },
    { key: "u4", name: "Linus Moe" },
] as const;

/** The people the todos name as their authors, as the list's store reads them. */
const AUTHORS: ReadonlyMap<string, HappyAgentSurfacePerson> = new Map([
    ["u1", { name: "Steve Korshakov", photo: TEAL }],
    ["u2", { name: "Ada Park", photo: null }],
    ["u3", { name: "Grace Lin", photo: AMBER }],
]);

const STUDIO: HappyAgentSurfaceView = {
    name: "Studio files",
    image: TEAL,
    type: { kind: "vault" },
    creator: { name: "Steve Korshakov", photo: TEAL },
    members: MEMBERS,
};

const KANBAN: HappyAgentSurfaceView = {
    name: "Launch board",
    image: AMBER,
    type: { kind: "unsupported", type: "kanban" },
    members: MEMBERS.slice(0, 2),
};

const noop = () => undefined;

/** A task kept among the Surfaces by Ada, as its page's header shows it. */
const REFERENCE: HappyAgentSurfaceView = {
    name: "Rewrite onboarding guide",
    type: { kind: "task" },
    creator: { name: "Ada Park" },
    members: MEMBERS.slice(0, 2),
};

const HOUSE_TEXT = `# House rules

Everyone in the flat edits this page. Keep it short; the history keeps the rest.

## Kitchen

- Dishes are washed **the same evening**, not the next morning.
- The fridge shelf with your name is yours. The top shelf is shared.
- Bins go out on *Tuesday* and *Friday* nights.

## Guests

1. Say so in the chat the day before.
2. Overnight guests: at most two nights a week.
3. Quiet after 22:00 on weeknights.

## Cleaning rota

| Week | Kitchen | Bathroom | Hall |
| ---- | ------- | -------- | ---- |
| 1 | Steve | Ada | Grace |
| 2 | Ada | Grace | Steve |
| 3 | Grace | Steve | Ada |

## Before you leave for a trip

- [x] Water the plants, or ask someone to
- [ ] Take your food out of the shared shelf
- [ ] Tell the others in the chat

> The Wi-Fi password is on the router. Please don't post it here.

Questions go to [the flat's chat](https://example.com/flat-chat).
`;

const READER = { name: "Steve Korshakov", tone: "violet" } as const;
const OTHER = { name: "Ada Park", tone: "mint" } as const;

/**
 * The page on a document held here, so writing in it can be tried in the
 * workbench: headings, lists, `/`, and the bar over selected text.
 */
function LiveDocumentPage(props: { readonly markdown?: string; readonly focusKey?: string }) {
    const window = useDocumentAlone(props.markdown ?? HOUSE_TEXT, READER);
    return (
        <HappyAgentDocumentSurfacePage
            {...(props.focusKey === undefined ? {} : { focusKey: props.focusKey })}
            content={{ kind: "live", ...window }}
        />
    );
}

const SHORT_TEXT = `# Packing list

Everything for the long weekend, in one place.

- [x] Passports
- [ ] Chargers and the travel adapter
- [ ] Snacks for the drive
`;

// Each on its own document: two editors on one would write in each other.
const SAVING_DOC = documentDocFromMarkdown(SHORT_TEXT);
const OFFLINE_DOC = documentDocFromMarkdown(SHORT_TEXT);
const REFUSED_DOC = documentDocFromMarkdown(SHORT_TEXT);

const SLASH_ITEMS = documentSlashMenuItems(
    (
        [
            "paragraph",
            "heading",
            "heading_2",
            "heading_3",
            "bullet_list",
            "numbered_list",
            "check_list",
            "quote",
            "code_block",
            "divider",
        ] as const
    ).map((key) => ({ key, title: key, onItemClick: noop })),
);

/** Two windows on one document, side by side, as two people write in it at once. */
function DocumentPair() {
    const [left, right] = useDocumentPair(HOUSE_TEXT, [READER, OTHER]);
    return (
        <div className="blueprint-document-pair">
            <HappyAgentDocumentSurfacePage
                content={{ kind: "live", ...left }}
                focusOnType={false}
            />
            <HappyAgentDocumentSurfacePage
                content={{ kind: "live", ...right }}
                focusOnType={false}
            />
        </div>
    );
}

function active(
    id: string,
    text: string,
    index: number,
    authorUserId: string | null = null,
): HappyAgentSurfaceActiveTodo {
    return {
        id: id as HappyAgentSurfaceTodoId,
        surfaceId: SURFACE_ID,
        text,
        authorUserId,
        createdAt: 1_760_000_000_000 + index,
        updatedAt: 1_760_000_000_000 + index,
        version: `v-${id}`,
        status: "active",
        orderKey: String(index + 1),
        completedAt: null,
        deletedAt: null,
    };
}

function completed(todo: HappyAgentSurfaceActiveTodo, at: number): HappyAgentSurfaceCompletedTodo {
    return { ...todo, status: "completed", orderKey: null, completedAt: at };
}

// Written by three people, by nobody credited (an agent's, say), and by
// someone whose name has not been read yet — the last two show no face. The
// "# " todos head sections of the list.
const ACTIVE: readonly HappyAgentSurfaceActiveTodo[] = [
    active("h1", "# Breakfast", 0, "u1"),
    active("t1", "Oat milk", 1, "u1"),
    active("t2", "Sourdough loaf", 2, "u2"),
    active("t3", "Two lemons and a bunch of coriander for Thursday", 3, "u3"),
    active("t4", "Coffee beans", 4, null),
    active("h2", "# Household", 5, null),
    active("t5", "Dish soap", 6, "u9"),
];

// A heading an agent ticked off is history: muted, and still no checkbox.
const DONE: readonly HappyAgentSurfaceCompletedTodo[] = [
    completed(active("t6", "Eggs", 7, "u2"), 1_760_000_100_000),
    completed(active("h3", "# Last week", 8, null), 1_760_000_075_000),
    completed(active("t7", "Butter", 9, null), 1_760_000_050_000),
];

const LIST: HappyAgentTodoListSnapshot = {
    surfaceId: SURFACE_ID,
    status: "ready",
    active: ACTIVE,
    completed: DONE,
    completedShown: false,
    authors: AUTHORS,
    draft: "",
};

/**
 * A list that credits nobody: what a standalone installation shows, and what
 * a daemon that leaves the fields out shows, since a missing author reads as
 * none.
 */
const UNCREDITED: HappyAgentTodoListSnapshot = {
    ...LIST,
    active: ACTIVE.map((todo) => ({ ...todo, authorUserId: null })),
    completed: DONE.map((todo) => ({ ...todo, authorUserId: null })),
    authors: new Map(),
};

const handlers = {
    onDraftChange: noop,
    onDraftSubmit: noop,
    onTodoCompletedChange: noop,
    onTodoMove: noop,
    onTodoDelete: noop,
    onTodoEditStart: noop,
    onTodoEditTextChange: noop,
    onTodoEditCommit: noop,
    onTodoEditCancel: noop,
    onCompletedShownChange: noop,
};

/**
 * The page against a list held here, so the drag, the checkbox, editing, and
 * the completed section can be tried in the workbench. The application holds
 * the same snapshot in its store.
 */
function LiveTodoPage() {
    const [list, setList] = useState(LIST);
    const [next, setNext] = useState(10);
    const set = (patch: Partial<HappyAgentTodoListSnapshot>) => setList({ ...list, ...patch });
    const textSet = (id: HappyAgentSurfaceTodoId, text: string) =>
        set({
            active: list.active.map((todo) => (todo.id === id ? { ...todo, text } : todo)),
            completed: list.completed.map((todo) => (todo.id === id ? { ...todo, text } : todo)),
            editing: undefined,
        });
    return (
        <HappyAgentTodoSurfacePage
            {...handlers}
            list={list}
            onCompletedShownChange={(shown) => set({ completedShown: shown })}
            onDraftChange={(draft) => set({ draft })}
            onDraftSubmit={() => {
                const text = list.draft.trim();
                if (text.length === 0) return;
                setNext(next + 1);
                // At the top, as the daemon puts it; not credited until it answers.
                set({
                    active: [active(`n${String(next)}`, text, next), ...list.active],
                    draft: "",
                });
            }}
            onTodoCompletedChange={(id, done) => {
                if (done) {
                    const todo = list.active.find((entry) => entry.id === id);
                    if (!todo) return;
                    set({
                        active: list.active.filter((entry) => entry !== todo),
                        completed: [completed(todo, 1_760_000_200_000 + next), ...list.completed],
                    });
                    setNext(next + 1);
                } else {
                    const todo = list.completed.find((entry) => entry.id === id);
                    if (!todo) return;
                    set({
                        active: [
                            ...list.active,
                            active(todo.id, todo.text, next, todo.authorUserId),
                        ],
                        completed: list.completed.filter((entry) => entry !== todo),
                    });
                    setNext(next + 1);
                }
            }}
            onTodoDelete={(id) =>
                set({
                    active: list.active.filter((todo) => todo.id !== id),
                    completed: list.completed.filter((todo) => todo.id !== id),
                })
            }
            onTodoEditCancel={() => set({ editing: undefined })}
            onTodoEditCommit={() => {
                if (list.editing) textSet(list.editing.todoId, list.editing.text);
            }}
            onTodoEditStart={(id) => {
                const todo = [...list.active, ...list.completed].find((entry) => entry.id === id);
                if (todo) set({ editing: { todoId: id, text: todo.text } });
            }}
            onTodoEditTextChange={(text) => {
                if (list.editing) set({ editing: { todoId: list.editing.todoId, text } });
            }}
            onTodoMove={(id, toIndex) => {
                const from = list.active.findIndex((todo) => todo.id === id);
                if (from < 0 || from === toIndex) return;
                const moved = [...list.active];
                const [todo] = moved.splice(from, 1);
                moved.splice(toIndex, 0, todo!);
                set({ active: moved });
            }}
        />
    );
}

/** One message in the Surface's shared chat, from a member or from its agent. */
function said(
    id: string,
    sender: "steve" | "ada" | "agent",
    text: string,
    minute: number,
): ConversationMessageEntry {
    const people = {
        steve: { id: "u1", displayName: "Steve Korshakov", username: "steve", kind: "human" },
        ada: { id: "u2", displayName: "Ada Park", username: "ada", kind: "human" },
        agent: {
            id: "happy-agent:agent",
            displayName: "Happy",
            username: "happy",
            kind: "agent",
            agentRole: "default",
        },
    } as const;
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id,
            chatId: "surface-groceries-chat",
            sequence: id,
            changePts: id,
            sender: people[sender],
            text,
            ...(sender === "agent" ? { generationStatus: "complete" as const } : {}),
            attachments: [],
            reactions: [],
            createdAt: `2026-10-14T09:${String(minute).padStart(2, "0")}:00.000Z`,
        },
    };
}

/** Two members and the list's agent, in the one chat everyone in Groceries shares. */
const CHAT: readonly ConversationEntry[] = [
    said("c1", "ada", "Can you put the breakfast things in the order we walk the shop?", 2),
    said(
        "c2",
        "agent",
        "Done: **Oat milk** and **Coffee beans** are together now, then the **Sourdough loaf**. I left the lemons and coriander where they were, since they are for Thursday.",
        3,
    ),
    said("c3", "steve", "We're out of eggs again, add them back please", 9),
    said("c4", "agent", "Added **Eggs** under Breakfast and took it out of the completed ones.", 9),
];

/** The agent's chat beside Weekend trip, asked about the conversation it sits beside. */
const WEEKEND_CHAT: readonly ConversationEntry[] = [
    said("w1", "steve", "Who is bringing what so far?", 15),
    said(
        "w2",
        "agent",
        "From the chat:\n\n- **Grace**: the tent and the stove\n- **Ada**: sleeping bags, snacks, sunscreen\n- **Steve**: driving, and groceries on Friday",
        15,
    ),
];

function chatComposer(text: string, sending = false): ComposerSnapshot {
    return {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        scopeId: "surface-groceries-chat",
        submission: sending ? { status: "pending", revision: 0 } : { status: "idle" },
        text,
    };
}

/**
 * The conversation the app puts in the panel: the ordinary one, with the
 * same composer controls. While the chat is open its composer is where stray
 * typing lands.
 */
function MockChat(props: {
    readonly entries?: readonly ConversationEntry[];
    readonly surfaceName?: string;
}) {
    const surfaceName = props.surfaceName ?? "Groceries";
    const [text, setText] = useState("");
    // A send takes a moment, as it does against the daemon, so the composer
    // is busy and then hands the caret back.
    const [sending, setSending] = useState(false);
    const send = () => {
        setSending(true);
        setTimeout(() => {
            setText("");
            setSending(false);
        }, 1_200);
    };
    return (
        <ConversationView
            agentAuthor={{
                id: "happy-agent:agent",
                displayName: "Happy",
                username: "happy",
                kind: "agent",
            }}
            dock={
                <ConversationDock
                    composer={chatComposer(text, sending)}
                    composerControls={
                        <ComposerModelControl
                            {...happyAgentComposerModelControlProps(happyAgentMenus, {
                                onEffortChange: noop,
                                onModelChange: noop,
                            })}
                        />
                    }
                    composerFocusKey="surface-groceries-chat"
                    composerFocusOnType
                    composerFooterControl={
                        <ComposerFooterBar
                            leading={
                                <HappyAgentSessionControls
                                    fields={["permission", "tier"]}
                                    menuPlacement="above"
                                    variant="ghost"
                                    menus={happyAgentMenus}
                                    onEffortChange={noop}
                                    onModelChange={noop}
                                    onPermissionModeChange={noop}
                                    onServiceTierChange={noop}
                                />
                            }
                        />
                    }
                    composerPlaceholder={`Message Happy in “${surfaceName}”…`}
                    onComposerSend={send}
                    onComposerValueChange={setText}
                />
            }
            emptyContent={
                <EmptyState
                    description={`Everyone in ${surfaceName} reads and writes this chat. Its agent can work on ${surfaceName} for whoever asks.`}
                    icon="chat"
                    size="panel"
                    title="One chat for everyone here"
                />
            }
            entries={props.entries ?? CHAT}
            viewerId="u1"
        />
    );
}

/** Fixture-only stand-in for the native macOS traffic lights: 14px at x 14…68, y 13. */
function TrafficLights() {
    const dot = (background: string): CSSProperties => ({
        background,
        borderRadius: "50%",
        height: "14px",
        width: "14px",
    });
    return (
        <span
            aria-hidden="true"
            style={{
                display: "flex",
                gap: "6px",
                left: "14px",
                pointerEvents: "none",
                position: "absolute",
                top: "13px",
                zIndex: 10,
            }}
        >
            <i style={dot("#ff5f57")} />
            <i style={dot("#febc2e")} />
            <i style={dot("#28c840")} />
        </span>
    );
}

interface MockSurface {
    readonly id: string;
    readonly joined: boolean;
    readonly view: HappyAgentSurfaceView;
    /** An artifact, bot, or task kept among the Surfaces: what it points at. */
    readonly reference?: MockReference;
}

/**
 * What an artifact, bot, or task Surface points at here: the row it opens
 * when it can be opened, and the face that row wears.
 */
interface MockReference {
    readonly view: HappyAgentSurfaceReferenceView;
    readonly face: Pick<SidebarItem, "archived" | "icon" | "imageUrl" | "initials" | "tint">;
    /** The row in Artifacts, Bots, or Tasks it opens; absent when it cannot be opened. */
    readonly opens?: string;
}

function reference(
    id: string,
    name: string,
    kind: "artifact" | "bot" | "task",
    mock: MockReference,
): MockSurface {
    return {
        id,
        joined: true,
        reference: mock,
        view: { name, type: { kind }, members: MEMBERS.slice(0, 2) },
    };
}

/**
 * The reader's Surfaces: a chat, a vault, a system monitor, and what they
 * pinned with "Add to sidebar" — a bot, an artifact, and a task. Documents,
 * todo lists, and calendars are artifacts, so none is listed here.
 */
const SURFACES: readonly MockSurface[] = [
    { id: "weekend", joined: true, view: MESSAGES_SURFACE },
    { id: "studio", joined: true, view: STUDIO },
    {
        id: "build-machine",
        joined: true,
        view: { name: "Build machine", type: { kind: "system_monitor" }, members: [] },
    },
    reference("ref-chief", "Chief of Staff", "bot", {
        face: { initials: "CS" },
        opens: "chief",
        view: { phase: "available", kind: "bot", name: "Chief of Staff", action: "open" },
    }),
    { id: "launch", joined: true, view: KANBAN },
    reference("ref-spec", "Launch spec", "artifact", {
        face: surfaceSidebarMark({ kind: "artifact" }),
        opens: "artifacts",
        view: { phase: "available", kind: "artifact", name: "Launch spec", action: "open" },
    }),
    reference("ref-onboarding", "Rewrite onboarding guide", "task", {
        face: surfaceSidebarMark({ kind: "task" }),
        opens: "task-docs",
        view: {
            phase: "available",
            kind: "task",
            name: "Rewrite onboarding guide",
            action: "open",
        },
    }),
    // Deleted since it was kept: its label and the artifact glyph, dimmed, and a quiet page.
    reference("ref-pricing", "Old pricing page", "artifact", {
        face: { ...surfaceSidebarMark({ kind: "artifact" }), archived: true },
        view: { phase: "unavailable", kind: "artifact" },
    }),
    // Not joined, so found only through ⌘K.
    {
        id: "retro",
        joined: false,
        view: { name: "Retro notes", type: { kind: "unsupported", type: "board" }, members: [] },
    },
];

/** A Surface's row, as the app lists it. */
function surfaceItem(surface: MockSurface, fixed: boolean): SidebarItem {
    return {
        id: surface.id,
        kind: "project",
        label: surface.view.name,
        ...(surface.reference
            ? surface.reference.face
            : surface.view.image
              ? { imageUrl: surface.view.image.url }
              : surfaceSidebarMark(surface.view.type)),
        ...(fixed ? { reorderable: false } : {}),
        action: surface.joined
            ? {
                  icon: "close" as const,
                  label: `Leave ${surface.view.name}`,
                  reveal: "hover" as const,
              }
            : { icon: "plus" as const, label: `Join ${surface.view.name}` },
    };
}

/** What the sidebar's + makes; documents, todo lists, and calendars are made on the Artifacts page. */
const CREATE_OFFERS = ["system_monitor", "chat", "vault"] as const;

const CREATE_MENU: MenuItem[] = [
    { kind: "item", id: "system_monitor", icon: "pulse", label: "New system monitor" },
    { kind: "item", id: "chat", icon: "users", label: "New chat" },
    { kind: "item", id: "vault", icon: "vault", label: "New vault" },
];

const ACTIVITY: SidebarItem = {
    icon: "feed",
    tint: "red",
    id: "activity",
    kind: "project",
    label: "Activity",
    reorderable: false,
    badge: 3,
};

const ARTIFACTS: SidebarItem = {
    icon: "doc",
    tint: "purple",
    id: "artifacts",
    kind: "project",
    label: "Artifacts",
    reorderable: false,
};

const BOTS: readonly SidebarItem[] = [
    { initials: "CS", id: "chief", kind: "agent", label: "Chief of Staff" },
    { initials: "RN", id: "notes", kind: "agent", label: "Release notes" },
];

const TASKS: readonly SidebarItem[] = [
    { id: "task-docs", initials: "AP", kind: "project", label: "Rewrite onboarding guide" },
];

const PROJECTS: readonly SidebarItem[] = [
    { id: "desktop", initials: "H", kind: "project", label: "happy-desktop" },
    {
        depth: 1,
        id: "desktop-sidebar",
        kind: "workspace",
        label: "sidebar-search",
        meta: "happy-desktop",
    },
    { id: "agent", initials: "H", kind: "project", label: "happy-agent" },
];

/** Where the app would open the artifact viewer or a bot's or task's chat. */
function MockTarget(props: { readonly item: SidebarItem }) {
    return (
        <div style={{ alignItems: "center", display: "flex", flex: "1 1 0%" }}>
            <EmptyState
                description="The app opens it here, as from its own row."
                icon={props.item.id === "artifacts" ? "package" : "chat"}
                size="panel"
                title={props.item.label}
            />
        </div>
    );
}

/**
 * The window as the app composes it: Activity and Artifacts head the
 * sidebar's first, unheaded group and never move; the reader's Surfaces
 * follow and are dragged among themselves. The + beside the collapse control
 * makes a chat, a vault, or a system monitor. An artifact, bot, or task kept
 * among the Surfaces opens what it points at.
 */
function MockWindow(props: {
    /** Opens the open Surface's shared chat beside it. */
    readonly initialChat?: boolean;
    /** The Surface open at first, Weekend plans unless another is named. */
    readonly initialSelected?: string;
}) {
    const [surfaces, setSurfaces] = useState(SURFACES);
    const [chatOpen, setChatOpen] = useState(props.initialChat ?? false);
    const chat = { open: chatOpen, onToggle: () => setChatOpen(!chatOpen) };
    const [selected, setSelected] = useState(props.initialSelected ?? "weekend");
    const [creating, setCreating] = useState<(typeof CREATE_OFFERS)[number]>();
    const joined = surfaces.filter((surface) => surface.joined);
    const open = surfaces.find((surface) => surface.id === selected);
    const target = [ARTIFACTS, ...BOTS, ...TASKS].find((item) => item.id === selected);
    const reorder = (_section: string, move: SidebarReorder) => {
        const moved = surfaces.find((surface) => surface.id === move.id);
        if (!moved) return;
        const rest = surfaces.filter((surface) => surface !== moved);
        const at =
            move.afterId === null
                ? 0
                : rest.findIndex((surface) => surface.id === move.afterId) + 1;
        setSurfaces([...rest.slice(0, at), moved, ...rest.slice(at)]);
    };
    return (
        <div style={{ display: "flex", height: "100%", position: "relative", width: "100%" }}>
            <AppShell
                sidebar={
                    <Sidebar
                        activeItemId={selected}
                        headerAction={{
                            icon: "plus",
                            label: "New…",
                            menu: CREATE_MENU,
                        }}
                        onHeaderMenuSelect={(id) => {
                            const offer = CREATE_OFFERS.find((entry) => entry === id);
                            if (offer) setCreating(offer);
                        }}
                        onItemAction={noop}
                        onItemReorder={reorder}
                        onItemSelect={(id) => {
                            // A kept artifact, bot, or task opens what it points at.
                            const surface = surfaces.find((entry) => entry.id === id);
                            setSelected(surface?.reference?.opens ?? id);
                        }}
                        onSectionAction={noop}
                        sections={[
                            {
                                id: "top",
                                items: [
                                    ACTIVITY,
                                    ARTIFACTS,
                                    ...joined.map((surface) => surfaceItem(surface, false)),
                                ],
                            },
                            {
                                action: {
                                    icon: "plus",
                                    label: "New bot",
                                    reveal: "always",
                                },
                                id: "bots",
                                label: "Bots",
                                items: [...BOTS],
                            },
                            {
                                action: {
                                    icon: "plus",
                                    label: "New task",
                                    reveal: "always",
                                },
                                id: "tasks",
                                label: "Tasks",
                                items: [...TASKS],
                            },
                            {
                                action: {
                                    icon: "plus",
                                    label: "Add project",
                                    reveal: "always",
                                },
                                id: "projects",
                                label: "Projects",
                                items: PROJECTS.map(({ meta: _meta, ...item }) => item),
                            },
                        ]}
                    />
                }
                sidebarCollapsible
                windowControls
            >
                <AppShell
                    embedded
                    panel={
                        chatOpen && open ? (
                            <HappyAgentSurfaceChatPanel
                                onClose={() => setChatOpen(false)}
                                state={{ phase: "open" }}
                                surfaceName={open.view.name}
                            >
                                <MockChat
                                    entries={open.id === "weekend" ? WEEKEND_CHAT : []}
                                    surfaceName={open.view.name}
                                />
                            </HappyAgentSurfaceChatPanel>
                        ) : undefined
                    }
                    panelDefaultWidth={420}
                    panelResizable
                >
                    {open?.view.type.kind === "chat" ? (
                        <LiveMessagesPage
                            chat={chat}
                            {...(open.id === "weekend"
                                ? {}
                                : { initial: { ...MESSAGES_SNAPSHOT, messages: [] } })}
                            key={open.id}
                        />
                    ) : open?.reference ? (
                        <HappyAgentSurfaceReferencePage
                            {...(open.reference.view.phase === "unavailable" ? {} : { chat })}
                            onOpen={noop}
                            reference={open.reference.view}
                            surface={open.view}
                        />
                    ) : open ? (
                        <HappyAgentSurfaceUnsupportedPage surface={open.view} />
                    ) : target ? (
                        <MockTarget item={target} />
                    ) : null}
                </AppShell>
            </AppShell>
            <TrafficLights />
            {creating ? (
                <HappyAgentSurfaceCreateDialog
                    kind={creating}
                    onClose={() => setCreating(undefined)}
                    onSubmit={(input) => {
                        const id = `made-${String(surfaces.length)}`;
                        setSurfaces([
                            ...surfaces,
                            {
                                id,
                                joined: true,
                                view: {
                                    name: input.name,
                                    type: { kind: creating },
                                    members: MEMBERS.slice(0, 1),
                                },
                            },
                        ]);
                        setCreating(undefined);
                        setSelected(id);
                    }}
                />
            ) : null}
        </div>
    );
}

/** What `@` offers in a Surface's shared chat. */
const MENTIONS: Mentionable[] = [
    { id: "s1", name: "Studio files", description: "Vault", icon: "vault", initials: "S" },
    {
        id: "s2",
        name: "Build machine",
        description: "System monitor",
        icon: "pulse",
        initials: "B",
    },
    { id: "s3", name: "Weekend trip", description: "Chat", icon: "users", initials: "W" },
    { id: "a1", name: "Chief of Staff", description: "Bot", icon: "agents", initials: "C" },
    {
        id: "a2",
        name: "Rewrite onboarding guide",
        description: "Task",
        icon: "tasks",
        initials: "R",
    },
    { id: "f1", name: "docs/house-rules.md", icon: "files", initials: "D" },
];

/** The header with and without a creator, with long names, and too narrow for the creator. */
const HEADERS: readonly {
    readonly key: string;
    readonly width: number;
    readonly surface: HappyAgentSurfaceView;
    readonly chat?: HappyAgentSurfaceChatToggle;
    readonly pageWidth?: HappyAgentSurfaceWidthToggle;
}[] = [
    { key: "creator", width: 760, surface: STUDIO },
    { key: "nobody", width: 760, surface: { ...STUDIO, creator: undefined } },
    {
        key: "long",
        width: 560,
        surface: {
            ...STUDIO,
            name: "October release assets for the desktop app",
            creator: { name: "Maximilian Alexander Featherstonehaugh" },
        },
    },
    { key: "narrow", width: 440, surface: STUDIO },
    { key: "chat", width: 760, surface: STUDIO, chat: { open: false, onToggle: noop } },
    { key: "chat-open", width: 560, surface: STUDIO, chat: { open: true, onToggle: noop } },
    // The chat's agent is working, which the header shows with the chat closed.
    {
        key: "chat-working",
        width: 760,
        surface: STUDIO,
        chat: { open: false, onToggle: noop, working: true },
    },
    // A chat Surface names the chat beside it for its agent, and reads on its
    // column, centred and then across the whole pane.
    {
        key: "width-centered",
        width: 760,
        surface: MESSAGES_SURFACE,
        chat: { open: false, onToggle: noop },
        pageWidth: { expanded: false, onToggle: noop },
    },
    {
        key: "width-expanded",
        width: 760,
        surface: MESSAGES_SURFACE,
        chat: { open: false, onToggle: noop },
        pageWidth: { expanded: true, onToggle: noop },
    },
];

/** Gives each fixed overlay a desktop-sized, clipping-safe specimen window. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                border: "1px solid var(--surface-pressed-overlay)",
                borderRadius: "8px",
                height: "560px",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "760px",
            }}
        >
            {children}
        </div>
    );
}

export function HappyAgentSurfacesBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Shared Surfaces on a Happy Agent: the sidebar group they follow Activity and Artifacts in, a chat, an artifact, bot, or task kept among them, the state for a type this build cannot show, and the dialog that makes one. Also the editors a todo list or document artifact shows as its content: a list whose active todos are dragged into a shared order, and a shared document."
            title="HappyAgentSurfaces"
        >
            <FullScreenSpecimen
                detail="Live, in the window. Activity and Artifacts head the first group and never move, with no New row under them; documents, todo lists, and calendars are artifacts and are made there. Then the reader's Surfaces — a chat, a vault, a system monitor — and what they pinned with Add to sidebar: Chief of Staff, Launch spec, and Rewrite onboarding guide are a bot, an artifact, and a task, wearing their own faces and opening where they always open; Old pricing page was deleted since. Drag a Surface among the others. + beside the collapse control makes a system monitor, a chat, or a vault; ⌘K finds the rest."
                label="Window"
                number="00"
                screen="00-window-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <MockWindow />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live. A todo list artifact's content, under the artifact viewer's header. A todo added here goes to the top of the list. Drag an active todo by its body — its author's face included; the checkbox, the delete control, and the field while editing never start a drag. Completed todos are below, newest first, and never move. Coffee beans credits nobody and Dish soap's author is not read yet, so neither shows a face."
                label="Todo list"
                number="01"
                screen="01-todo-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <LiveTodoPage />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Completed shown, with a heading an agent ticked off among them, and one todo being edited."
                label="Completed and editing"
                number="02"
                screen="02-completed-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentTodoSurfacePage
                    {...handlers}
                    list={{
                        ...LIST,
                        completedShown: true,
                        editing: { todoId: ACTIVE[2]!.id, text: "Sourdough loaf, sliced" },
                    }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A heading being edited: the field holds its full text, “# ” included, so removing the prefix makes it a todo again."
                label="Editing a heading"
                number="02b"
                screen="02b-heading-edit-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentTodoSurfacePage
                    {...handlers}
                    list={{ ...LIST, editing: { todoId: ACTIVE[5]!.id, text: "# Household" } }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Not read yet, as a list just made here is: the page is already usable, with a todo added before the first read."
                label="Not read yet"
                number="03"
                screen="03-loading-720x640"
            >
                <HappyAgentTodoSurfacePage
                    {...handlers}
                    list={{
                        ...LIST,
                        status: "loading",
                        active: [active("n1", "Paint the hallway", 0)],
                        completed: [],
                    }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen detail="Empty." label="Empty" number="04" screen="04-empty-720x640">
                <HappyAgentTodoSurfacePage
                    {...handlers}
                    list={{ ...LIST, active: [], completed: [] }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Nobody credited: a standalone installation, a daemon that leaves the author and creator out, or a list from before they were recorded. No faces on the todos."
                label="Nobody credited"
                number="04b"
                screen="04b-uncredited-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentTodoSurfacePage {...handlers} list={UNCREDITED} />
            </FullScreenSpecimen>

            <Specimen
                detail="56px · one line: the name, who made it, and the faces of who is in it, with Chat at the edge the chat opens from (pressed while it is open). Who made it is dropped below 480px, and long names truncate, the creator first."
                label="Header"
                number="06"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {HEADERS.map((entry) => (
                        <div
                            key={entry.key}
                            style={{
                                border: "1px solid var(--surface-pressed-overlay)",
                                display: "flex",
                                width: `${String(entry.width)}px`,
                            }}
                        >
                            <HappyAgentSurfaceHeader
                                {...(entry.chat ? { chat: entry.chat } : {})}
                                {...(entry.pageWidth ? { width: entry.pageWidth } : {})}
                                surface={entry.surface}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>

            <FullScreenSpecimen
                detail="A “kanban” Surface: its name and members, and no guessed content."
                label="Unsupported type"
                number="05"
                screen="05-unsupported-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentSurfaceUnsupportedPage surface={KANBAN} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A chat the reader made and opened at once, which a Happy Agent from before chats then turned down: its name, and why, where the page would have been."
                label="Not made"
                number="05b"
                screen="05b-not-made-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentSurfaceNotMadePage
                    name="Weekend plans"
                    reason="This Happy Agent can’t make chats yet."
                    type={{ kind: "chat" }}
                />
            </FullScreenSpecimen>

            <Specimen
                detail="480px · the Artifacts page's New todo list: a name and an optional picture"
                label="Create todo list"
                number="07"
                stage="app"
            >
                {frame(
                    <HappyAgentSurfaceCreateDialog kind="todo" onClose={noop} onSubmit={noop} />,
                )}
            </Specimen>

            <Specimen
                detail="480px · the Artifacts page's New document: a name and an optional picture, and it starts empty"
                label="Create document"
                number="07c"
                stage="app"
            >
                {frame(
                    <HappyAgentSurfaceCreateDialog
                        kind="rich_document"
                        onClose={noop}
                        onSubmit={noop}
                    />,
                )}
            </Specimen>

            <FullScreenSpecimen
                detail="Live. A document artifact's content, under the artifact viewer's header: the document as it reads, always open for writing: click anywhere to put the caret there. / on a line offers headings, lists, a checklist, a quote, code, and a divider; selecting text raises a bar for bold, italic, strikethrough, code, and a link. Hover a block for + and its drag handle. There is no Save."
                label="Document"
                number="08"
                screen="08-document-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <LiveDocumentPage />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live. Two windows on one document, as Steve and Ada see it: write in either and it arrives in the other at once, with the writer's caret and name. Changes to the same line merge; nothing is saved over anyone. The window a change was made in says Saving… until it has arrived."
                label="Document, two people writing"
                number="08b"
                screen="08b-document-pair-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <DocumentPair />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Something written here is still on its way to the Happy Agent."
                label="Document, saving"
                number="08c"
                screen="08c-document-saving-720x640"
            >
                <HappyAgentDocumentSurfacePage
                    content={{
                        kind: "live",
                        ydoc: SAVING_DOC,
                        user: READER,
                        presence: [],
                        onPresence: noop,
                        sync: "saving",
                    }}
                    focusOnType={false}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The connection is gone: writing goes on, and reaches everyone once it is back."
                label="Document, offline"
                number="08c2"
                screen="08c2-document-offline-720x640"
            >
                <HappyAgentDocumentSurfacePage
                    content={{
                        kind: "live",
                        ydoc: OFFLINE_DOC,
                        user: READER,
                        presence: [],
                        onPresence: noop,
                        sync: "offline",
                    }}
                    focusOnType={false}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The Happy Agent refused the last change. A shared document cannot keep what it will not hold, so the change was undone, and the page says why until the next one."
                label="Document, change refused"
                number="08c3"
                screen="08c3-document-refused-720x640"
            >
                <HappyAgentDocumentSurfacePage
                    content={{
                        kind: "live",
                        ydoc: REFUSED_DOC,
                        user: READER,
                        presence: [],
                        onPresence: noop,
                        sync: "saved",
                        failure: "The document would be longer than a document may be.",
                    }}
                    focusOnType={false}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live. A document just made: nothing written yet, the caret in it, and the line saying how to begin."
                label="Document, new"
                number="08d"
                screen="08d-document-new-720x640"
            >
                <LiveDocumentPage focusKey="notes" markdown="" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="On a Happy Agent from before shared editing: the Markdown to read, and one quiet line saying writing in it needs a newer Happy Agent."
                label="Document, older Happy Agent"
                number="08e"
                screen="08e-document-read-only-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentDocumentSurfacePage content={{ kind: "readOnly", text: HOUSE_TEXT }} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="On a Happy Agent from before shared editing, with nothing written in it: the quiet line alone."
                label="Document, older Happy Agent, empty"
                number="08f"
                screen="08f-document-read-only-empty-720x640"
            >
                <HappyAgentDocumentSurfacePage content={{ kind: "readOnly", text: "" }} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The Happy Agent has no such document."
                label="Document, missing"
                number="08g"
                screen="08g-document-missing-720x640"
            >
                <HappyAgentDocumentSurfacePage content={{ kind: "missing" }} />
            </FullScreenSpecimen>

            <Specimen
                detail="What / offers at the caret, the second entry selected by the arrow keys."
                label="Document slash menu"
                number="08h"
                stage="surface"
            >
                <div className="happy-document-editor">
                    <DocumentSlashMenu
                        items={SLASH_ITEMS}
                        loadingState="loaded"
                        selectedIndex={1}
                    />
                </div>
            </Specimen>

            <FullScreenSpecimen
                detail="An artifact kept among the Surfaces that has not been read for this reader yet: its header, and nothing guessed. Once read, its row opens the artifact viewer itself and this page is not seen."
                label="Reference, resolving"
                number="09"
                screen="09-reference-resolving-720x640"
            >
                <HappyAgentSurfaceReferencePage
                    onOpen={noop}
                    reference={{ phase: "resolving" }}
                    surface={{ ...REFERENCE, name: "Launch spec", type: { kind: "artifact" } }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A task someone kept among the Surfaces that the reader is not in: joining puts it in their Tasks and opens its chat."
                label="Reference, a task to join"
                number="09b"
                screen="09b-reference-join-720x640"
            >
                <HappyAgentSurfaceReferencePage
                    onOpen={noop}
                    reference={{
                        phase: "available",
                        kind: "task",
                        name: "Rewrite onboarding guide",
                        action: "join",
                    }}
                    surface={{ ...REFERENCE, name: "Rewrite onboarding guide" }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="What it pointed at was deleted, archived, or is not the reader's to see: said quietly under the label it was kept by. The row keeps its place."
                label="Reference, not available"
                number="09c"
                screen="09c-reference-unavailable-720x640"
            >
                <HappyAgentSurfaceReferencePage
                    onOpen={noop}
                    reference={{ phase: "unavailable", kind: "artifact" }}
                    surface={{ ...REFERENCE, name: "Old pricing page", type: { kind: "artifact" } }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A bot that was archived."
                label="Reference, bot not available"
                number="09d"
                screen="09d-reference-bot-unavailable-720x640"
            >
                <HappyAgentSurfaceReferencePage
                    onOpen={noop}
                    reference={{ phase: "unavailable", kind: "bot" }}
                    surface={{ ...REFERENCE, name: "Release notes", type: { kind: "bot" } }}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Asked for and not answered yet: the daemon makes the chat the first time anybody opens it, or finds the one somebody already made."
                label="Chat, opening"
                number="10b"
                screen="10b-chat-opening-420x640"
                window={{ width: 420, height: 640 }}
            >
                <HappyAgentSurfaceChatPanel
                    onClose={noop}
                    state={{ phase: "opening" }}
                    surfaceName="Studio files"
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="It could not be opened — here, a Happy Agent from before Surface chats. Said once, quietly; closing the panel forgets it."
                label="Chat, not opened"
                number="10c"
                screen="10c-chat-failed-420x640"
                window={{ width: 420, height: 640 }}
            >
                <HappyAgentSurfaceChatPanel
                    onClose={noop}
                    state={{
                        phase: "failed",
                        message: "This Happy Agent can’t keep shared chats yet.",
                    }}
                    surfaceName="Studio files"
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Nobody has written in it yet."
                label="Chat, empty"
                number="10d"
                screen="10d-chat-empty-420x640"
                window={{ width: 420, height: 640 }}
            >
                <HappyAgentSurfaceChatPanel
                    onClose={noop}
                    state={{ phase: "open" }}
                    surfaceName="Studio files"
                >
                    <MockChat entries={[]} />
                </HappyAgentSurfaceChatPanel>
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live, in the window: Weekend trip is a chat among the people in it, with its agent's shared chat open beside it from Agent in the header. The chat's composer has the typing while it is open."
                label="Window, chat"
                number="11"
                screen="11-chat-window-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <MockWindow initialChat initialSelected="weekend" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live. The reader's own messages on the right, everyone else's under their name, a run from one person together. Grace's edited message says so beside its time; a deleted one keeps its place and says it was deleted. Hover one of your own for Edit and Delete; Edit puts it in the composer, Escape or Cancel leaves it as it was. A post shows as sending until the Happy Agent has it."
                label="Chat"
                number="11b"
                screen="11b-chat-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <LiveMessagesPage />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Live. The chat and its composer across the whole pane; the header's button brings them back to their column."
                label="Chat, full width"
                number="11b2"
                screen="11b2-chat-full-width-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <LiveMessagesPage expanded />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Editing the reader's last message: it is marked where it stands, and the composer holds its text."
                label="Chat, editing"
                number="11c"
                screen="11c-chat-editing-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentMessagesSurfacePage
                    {...messagesHandlers}
                    messages={{
                        ...MESSAGES_SNAPSHOT,
                        editing: { messageId: MESSAGES.at(-1)!.id, text: "Anyone want anything?" },
                    }}
                    surface={MESSAGES_SURFACE}
                    viewer={MESSAGES_VIEWER}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A message still on its way, an edit the Happy Agent refused, and the Happy Agent offline: writing stays open and sending waits."
                label="Chat, sending and refused"
                number="11d"
                screen="11d-chat-sending-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <HappyAgentMessagesSurfacePage
                    {...messagesHandlers}
                    messages={{
                        ...MESSAGES_SNAPSHOT,
                        sending: [
                            {
                                id: "pending" as (typeof MESSAGES)[number]["id"],
                                text: "Leaving in five!",
                                createdAt: MESSAGES.at(-1)!.createdAt + 60_000,
                            },
                        ],
                        failure: new UserError(
                            "That edit couldn’t be saved: only its author can edit a message.",
                        ),
                    }}
                    surface={MESSAGES_SURFACE}
                    unavailable="This Happy Agent is offline. Messages are sent once it is back."
                    viewer={MESSAGES_VIEWER}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A chat nobody has written in yet."
                label="Chat, empty"
                number="11e"
                screen="11e-chat-empty-720x640"
            >
                <HappyAgentMessagesSurfacePage
                    {...messagesHandlers}
                    focusOnType
                    messages={{ ...MESSAGES_SNAPSHOT, messages: [] }}
                    surface={{ ...MESSAGES_SURFACE, members: MESSAGES_SURFACE.members.slice(0, 1) }}
                    viewer={MESSAGES_VIEWER}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="Gone, or on a Happy Agent this one can't reach."
                label="Chat, missing"
                number="11f"
                screen="11f-chat-missing-720x640"
            >
                <HappyAgentMessagesSurfacePage
                    {...messagesHandlers}
                    messages={{ ...MESSAGES_SNAPSHOT, status: "missing", messages: [] }}
                    surface={MESSAGES_SURFACE}
                    viewer={MESSAGES_VIEWER}
                />
            </FullScreenSpecimen>

            <Specimen
                detail="480px · a chat has a name and an optional picture, and starts empty"
                label="Create chat"
                number="07d"
                stage="app"
            >
                {frame(
                    <HappyAgentSurfaceCreateDialog kind="chat" onClose={noop} onSubmit={noop} />,
                )}
            </Specimen>

            <Specimen
                detail="The composer's @ picker, as wide as its composer: the reader's Surfaces first, then the bots, tasks, and chats they can open, then files, each with the glyph of what it is. Choosing a Surface or chat writes the Happy reference that names it."
                label="Mentioning a Surface or chat"
                number="12"
                stage="surface"
            >
                <div style={{ display: "flex", width: "420px" }}>
                    <MentionPicker mentions={MENTIONS} onSelect={noop} query="" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
