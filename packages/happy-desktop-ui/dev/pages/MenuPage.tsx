import { useState } from "react";
import { AppShell } from "../../src/AppShell";
import { LinkContextMenu } from "../../src/LinkContextMenu";
import { Menu, type MenuItem } from "../../src/Menu";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-027";

const messageActions: MenuItem[] = [
    { kind: "item", id: "copy", label: "Copy link", icon: "link", shortcut: "⌘C" },
    { kind: "item", id: "star", label: "Add to starred", icon: "star" },
    { kind: "item", id: "view", label: "View details", icon: "eye", shortcut: "⌘I" },
    { kind: "separator" },
    { kind: "item", id: "edit", label: "Edit message", icon: "edit", shortcut: "⌘E" },
    {
        kind: "item",
        id: "delete",
        label: "Delete message",
        icon: "close",
        danger: true,
        shortcut: "⇧⌘D",
    },
];

const grouped: MenuItem[] = [
    { kind: "label", label: "Sort by" },
    { kind: "item", id: "recent", label: "Most recent", icon: "clock" },
    { kind: "item", id: "unread", label: "Unread first", icon: "inbox" },
    { kind: "separator" },
    { kind: "label", label: "Filter" },
    { kind: "item", id: "mentions", label: "Only mentions", icon: "at" },
    { kind: "item", id: "muted", label: "Include muted", icon: "bell", disabled: true },
];

/** Rows that say when: the name gives way, the time stays whole. */
const dated: MenuItem[] = [
    { kind: "label", label: "Open" },
    { kind: "item", id: "one", label: "Refactor the router", icon: "chat", detail: "now" },
    {
        kind: "item",
        id: "two",
        label: "Address local sessions by URL through a cloud-shaped router",
        icon: "chat",
        detail: "12m",
    },
    { kind: "separator" },
    { kind: "label", label: "Closed" },
    {
        kind: "item",
        id: "three",
        label: "Fix the flaky upload test",
        icon: "archive",
        detail: "3h",
    },
    { kind: "item", id: "four", label: "Weekly plan usage", icon: "archive", detail: "10/19" },
];

const textOnly: MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename" },
    { kind: "item", id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
    { kind: "item", id: "archive", label: "Archive" },
    { kind: "separator" },
    { kind: "item", id: "leave", label: "Leave channel", danger: true },
];

const states: MenuItem[] = [
    { kind: "item", id: "reply", label: "Reply", icon: "reply" },
    { kind: "item", id: "pin", label: "Pin (disabled)", icon: "star", disabled: true },
    { kind: "item", id: "notifications", label: "Notifications", checked: true },
    { kind: "item", id: "muted", label: "Muted", checked: false },
    { kind: "separator" },
    { kind: "item", id: "remove", label: "Remove", icon: "close", danger: true },
];

/* A task row's menu in the sidebar: the link, the pencil, and the cross share
   the icon column with a framed outline glyph, each on its own keyline. */
const taskRow: MenuItem[] = [
    { kind: "item", id: "link", label: "Copy link to task", icon: "link" },
    { kind: "separator" },
    { kind: "item", id: "rename", label: "Rename task", icon: "edit" },
    { kind: "item", id: "leave", label: "Leave task", icon: "close" },
    { kind: "separator" },
    { kind: "item", id: "archive", label: "Archive task", icon: "archive", danger: true },
];

/** Rows that stand for entities: each wears what its own row wears, or its glyph. */
const foldersToAdd: MenuItem[] = [
    { kind: "label", label: "Add to folder" },
    {
        kind: "item",
        id: "launch",
        label: "Launch",
        avatar: { imageUrl: new URL("../assets/profile-photo.webp", import.meta.url).href },
    },
    {
        kind: "item",
        id: "bugs",
        label: "Bugs",
        avatar: {
            imageUrl: "/__entity-icons/entity-avatars/bug.png",
            imageTile: { color: "#d93025", darkColor: "#f28b82" },
        },
    },
    {
        kind: "item",
        id: "ideas",
        label: "Ideas",
        avatar: {
            imageUrl: "/__entity-icons/entity-avatars/art-bulb.png",
            imageTile: "neutral",
        },
    },
    { kind: "item", id: "party", label: "Party", avatar: { imageTile: { emoji: "🎉" } } },
    { kind: "item", id: "people", label: "People", icon: "folder" },
    { kind: "item", id: "new", label: "New folder", icon: "plus" },
];

/* Starting something and changing something are two glyphs: the pencil leaving
   its frame says new, the bare pencil says modify what is already there. */
const createAndModify: MenuItem[] = [
    { kind: "item", id: "message", label: "New message", icon: "compose" },
    { kind: "item", id: "conversation", label: "Start a conversation", icon: "compose" },
    { kind: "separator" },
    { kind: "item", id: "rename", label: "Rename conversation", icon: "edit" },
    { kind: "item", id: "edit", label: "Edit message", icon: "edit" },
];

const linkPlaces: MenuItem[] = [
    { kind: "item", id: "browser", label: "Open in browser", icon: "open-external" },
    { kind: "item", id: "panel", label: "Open in side panel", icon: "panel-expand" },
];

/**
 * The pointer-anchored menu, opened live: it is fixed to the window and
 * clamps to its edges, which a card on the page cannot show at rest.
 */
function ContextMenuSpecimen() {
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    const [chosen, setChosen] = useState<string>();
    return (
        <div
            onContextMenu={(event) => {
                event.preventDefault();
                setMenuAt({ x: event.clientX, y: event.clientY });
            }}
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "320px",
                height: "120px",
                border: "1px dashed var(--divider)",
                borderRadius: "var(--happy-radius-md)",
                color: "var(--text-secondary)",
                fontFamily: "var(--happy-font-ui)",
                fontSize: "13px",
            }}
        >
            {chosen === undefined ? "Right-click anywhere in this box" : `Chose: ${chosen}`}
            {menuAt ? (
                <LinkContextMenu
                    href="https://example.com/destination?from=menu#details"
                    items={linkPlaces}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
                        setChosen(id);
                    }}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ) : null}
        </div>
    );
}

function LinkMenuSpecimen() {
    const [clicks, setClicks] = useState(0);
    return (
        <div style={{ width: "360px", height: "192px" }}>
            {/* A shell kept to the specimen's box rather than a window's minimum. */}
            <AppShell
                onClick={() => setClicks((count) => count + 1)}
                style={{ minHeight: 0, minWidth: 0 }}
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        padding: "24px",
                    }}
                >
                    <a href="https://example.com/destination?from=menu#details">
                        <strong>Right-click this link label</strong>
                    </a>
                    <a href="happy://agents/example/files/docs/plan.md#L12-L15">Happy file link</a>
                    <a href="docs/plan.md#L12-L15">Workspace file link</a>
                    <output>Shell clicks: {clicks}</output>
                </div>
            </AppShell>
        </div>
    );
}

export function MenuPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Dropdown / context-menu popover — 220px raised card, 28px item rows, icon gutter, KeyCap shortcuts, mono section labels, danger items, and 1px separators."
            title="Menu"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="220px card · 28px rows · icon gutter · ⌘ shortcuts · danger"
                    label="Context menu"
                    number="M-01"
                    stage="app"
                >
                    <div style={{ display: "grid", gap: "8px", padding: "28px" }}>
                        <div style={{ width: "220px" }}>
                            <DimensionRule label="width 220" />
                        </div>
                        <Menu items={messageActions} />
                    </div>
                </Specimen>

                <Specimen
                    detail="mono section labels · separators · disabled row"
                    label="Grouped"
                    number="M-02"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={grouped} width={224} />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="no icons — labels sit on the 8px edge, no gutter reserved"
                    label="Text only"
                    number="M-03"
                    stage="app"
                >
                    <div style={{ display: "grid", gap: "8px", padding: "28px" }}>
                        <div style={{ width: "192px" }}>
                            <DimensionRule label="width 192" />
                        </div>
                        <Menu items={textOnly} width={192} />
                    </div>
                </Specimen>

                <Specimen
                    detail="resting · disabled (0.4 alpha) · danger row"
                    label="States"
                    number="M-04"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={states} width={200} />
                    </div>
                </Specimen>

                <Specimen
                    detail="opened at the pointer · fixed to the window · clamps to the viewport edge · Escape or a click elsewhere closes"
                    label="Context menu at the pointer"
                    number="M-05"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <ContextMenuSpecimen />
                    </div>
                </Specimen>

                <Specimen
                    detail="plus 10.5 · pencil 13 · cross 9 · framed 13–14 px of ink — every glyph centred in its 16px slot"
                    label="Icon column"
                    number="M-06"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={taskRow} width={200} />
                    </div>
                </Specimen>

                <Specimen
                    detail="right-click a link or its nested label · copy its destination · custom schemes and file fragments stay intact"
                    label="Copy link in the app shell"
                    number="M-08"
                    stage="app"
                >
                    <LinkMenuSpecimen />
                </Specimen>

                <Specimen
                    detail="compose starts something new · edit changes what exists — compose centres its frame, the pencil overshoots"
                    label="Create and modify"
                    number="M-07"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={createAndModify} width={220} />
                    </div>
                </Specimen>

                <Specimen
                    detail="a quiet word after the name, such as when · 12px secondary, tabular figures · stays whole while a long name ends in an ellipsis 8px before it"
                    label="Rows with a detail"
                    number="M-09"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={dated} label="Chats" width={300} />
                        <DimensionRule label="width 300 · detail flush 8 from the row's edge" />
                    </div>
                </Specimen>

                <Specimen
                    detail="16px picture, tinted icon, art or emoji in the glyph's slot · a row without one keeps its glyph"
                    label="Rows with a picture"
                    number="M-10"
                    stage="app"
                >
                    <div style={{ padding: "28px" }}>
                        <Menu items={foldersToAdd} width={220} />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
