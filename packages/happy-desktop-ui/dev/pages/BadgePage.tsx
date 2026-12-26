import { Badge, CountBadge, KeyCap, ReactionChip, type BadgeVariant } from "../../src/Badge";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { Menu } from "../../src/Menu";
import { Sidebar } from "../../src/Sidebar";
import { SearchField } from "../../src/TitleBar";
import { Tooltip } from "../../src/Tooltip";
import { commandShortcut } from "../../src/keyboardShortcut";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-005";
const row: Record<string, string> = {
    alignItems: "center",
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
};
const column: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
};
/* A bubble's fill and ink, as a message sets them for the chips it holds. */
const bubbleStyle: Record<"other" | "own", Record<string, string>> = {
    other: {
        ...row,
        gap: "4px",
        padding: "11px",
        borderRadius: "16px",
        background: "var(--surface-pressed)",
    },
    own: {
        ...row,
        gap: "4px",
        padding: "11px",
        borderRadius: "16px",
        background: "var(--user-message-background)",
        "--user-message-background": "var(--happy-messaging-own-background)",
        "--user-message-text": "var(--happy-messaging-own-text)",
    },
};
const variants: Array<{
    label: string;
    variant: BadgeVariant;
}> = [
    { label: "QUEUED", variant: "neutral" },
    { label: "AGENT", variant: "accent" },
    { label: "NEEDS REVIEW", variant: "success" },
    { label: "IN PROGRESS", variant: "warning" },
    { label: "FAILED", variant: "danger" },
    { label: "SYNCED", variant: "info" },
    { label: "CONFIG", variant: "outline" },
];
export function BadgePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Status pills, unread counts, reaction chips, and shortcut key caps — the small mono-labelled signals that annotate everything else."
            title="Badge family"
        >
            <Specimen
                detail="18px pill · radius 4 · mono 10/700 uppercase · letter-spacing 0.06em"
                label="Badge — seven variants"
                number="01"
                stage="surface"
            >
                <div style={column}>
                    <div style={row}>
                        {variants.map((entry) => (
                            <Badge
                                key={entry.variant}
                                label={entry.label}
                                variant={entry.variant}
                            />
                        ))}
                    </div>
                    <DimensionRule label="18 px high · 6 px x-pad" />
                </div>
            </Specimen>

            <Specimen
                detail="Optional 12px leading icon, 4px gap"
                label="Badge — with icon"
                number="02"
                stage="surface"
            >
                <div style={row}>
                    <Badge icon="spark" label="AGENT" variant="accent" />
                    <Badge icon="check-circle" label="COMPLETED" variant="success" />
                    <Badge icon="clock" label="QUEUED" variant="neutral" />
                    <Badge icon="shield" label="APPROVAL" variant="warning" />
                    <Badge icon="branch" label="fix/auth-flake" variant="outline" />
                </div>
            </Specimen>

            <Specimen
                detail="18px round pill · min-width 18 · mono 11/700 lining tabular numerals · ink, neutral and unread tones"
                label="CountBadge"
                number="03"
                stage="chrome"
            >
                <div style={column}>
                    <div style={row}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                            <CountBadge key={count} count={count} />
                        ))}
                        <CountBadge count={12} />
                        <CountBadge count={128} />
                        <CountBadge count={1234} />
                        <CountBadge count={4} tone="neutral" />
                        <CountBadge count={12} tone="neutral" />
                        <CountBadge count={3} tone="unread" />
                        <CountBadge count={100} max={99} tone="unread" />
                    </div>
                    <DimensionRule label="18 px min · grows with digits" />
                </div>
            </Specimen>

            <Specimen
                detail="24px pill · fixed 18px system-emoji slot + mono 11/700 lining/tabular count · active = accent chip"
                label="ReactionChip"
                number="04"
                stage="app"
            >
                <div style={column}>
                    <div style={row}>
                        <ReactionChip count={2} emoji="👍" />
                        <ReactionChip count={3} emoji="🎉" />
                        <ReactionChip count={2} emoji="🚀" />
                        <ReactionChip active count={5} emoji="✅" />
                        <ReactionChip count={12} emoji="👩‍💻" />
                        <ReactionChip count={128} emoji="🇺🇸" />
                    </div>
                    <div style={row}>
                        <ReactionChip count={2} emoji="👍" readOnly />
                        <ReactionChip active count={5} emoji="✅" readOnly />
                    </div>
                    <DimensionRule label="readOnly · no button, default cursor" />
                    <DimensionRule label="24 px high · 8 px x-pad" />
                </div>
            </Specimen>

            <Specimen
                detail="in a message's bubble: 24px pill, no border · 18px emoji slot + 12/600 tabular count · tinted on someone else's bubble and on the reader's own · one the reader put on is solid"
                label="ReactionChip, in a bubble"
                number="04b"
                stage="app"
            >
                <div style={column}>
                    {(["other", "own"] as const).map((bubble) => (
                        <div key={bubble} style={bubbleStyle[bubble]}>
                            <ReactionChip bubble={bubble} count={2} emoji="👍" />
                            <ReactionChip active bubble={bubble} count={5} emoji="✅" />
                            <ReactionChip bubble={bubble} count={128} emoji="🎉" />
                            <ReactionChip bubble={bubble} count={2} emoji="🚀" readOnly />
                        </div>
                    ))}
                    <DimensionRule label="24 px high · 5 px and 8 px x-pad" />
                </div>
            </Specimen>

            <Specimen
                detail="18px cap · system-face modifiers spanning the capitals' band + mono 10.8/500 letters, one shared baseline · 4px x-padding · Ctrl+ spelled out off macOS"
                label="KeyCap"
                number="05"
                stage="chrome"
            >
                <div style={row}>
                    <KeyCap keys="⌘K" />
                    <KeyCap keys="⌘1" />
                    <KeyCap keys="⇧⌘P" />
                    <KeyCap keys="⌥⌘K" />
                    <KeyCap keys="⌃K" />
                    <KeyCap keys="ESC" />
                    <KeyCap keys="ENTER" />
                </div>
            </Specimen>

            <Specimen
                detail="The one KeyCap wherever a shortcut is shown: a sidebar row, a menu item, the search field, a tooltip"
                label="KeyCap in every context"
                number="05b"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        width: "300px",
                    }}
                >
                    <Sidebar
                        activeItemId=""
                        onItemSelect={() => {}}
                        searchRow={{
                            label: "Search",
                            onOpen: () => {},
                            shortcut: commandShortcut("k"),
                        }}
                        onCompose={() => {}}
                        composeLabel="Create"
                        composeShortcut={commandShortcut("n")}
                        sections={[]}
                        style={{ width: 280, height: 140 }}
                    />
                    <Menu
                        items={[
                            {
                                kind: "item",
                                id: "copy",
                                label: "Copy link",
                                icon: "link",
                                shortcut: commandShortcut("c").caps,
                            },
                            {
                                kind: "item",
                                id: "dup",
                                label: "Duplicate",
                                shortcut: commandShortcut("d", { shift: true }).caps,
                            },
                        ]}
                        width={220}
                    />
                    <SearchField onChange={() => {}} placeholder="Search" value="" />
                    <div style={{ paddingTop: "34px" }}>
                        <Tooltip label="Bold" open shortcut={commandShortcut("b")}>
                            <button type="button">B</button>
                        </Tooltip>
                    </div>
                    <div style={row}>
                        <KeyCap keys={commandShortcut("k", {}, "Control").caps} />
                        <KeyCap keys={commandShortcut("p", { shift: true }, "Control").caps} />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="Badges annotating a card header, as composed in the app"
                label="In context"
                number="06"
                stage="surface"
            >
                <div style={{ ...row, gap: "8px" }}>
                    <span
                        style={{
                            color: "var(--text)",
                            font: "700 13px var(--happy-font-ui)",
                        }}
                    >
                        Codex finished a run
                    </span>
                    <Badge label="NEEDS REVIEW" variant="success" />
                    <Badge label="fix/auth-flake" variant="outline" />
                    <CountBadge count={3} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
