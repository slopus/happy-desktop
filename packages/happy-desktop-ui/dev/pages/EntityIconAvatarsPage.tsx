import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { Tabs } from "../../src/Tabs";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-423";

const noop = () => undefined;

/**
 * As the server renders them: 128 px, one colour, the second layer at 30%,
 * transparent, and each colour's dark tone for a dark appearance.
 */
const COLORS = {
    rocket: ["#1a73e8", "#8ab4f8"],
    bug: ["#d93025", "#f28b82"],
    chat: ["#188038", "#81c995"],
    database: ["#9334e6", "#c58af9"],
    sparkles: ["#e8710a", "#fcad70"],
    house: ["#12858a", "#78d9ec"],
    heart: ["#d01884", "#ff8bcb"],
    gear: ["#5f6368", "#9aa0a6"],
} as const;
/**
 * A built-in icon avatar, as a row or tab is given it: its picture and its
 * tile. The Blueprint's stand-in for the server's `…/avatar` route
 * (`vite.config.ts`) answers `theme=dark` with the dark rendition.
 */
const icon = (name: keyof typeof COLORS) => ({
    imageUrl: `/__entity-icons/entity-avatars/${name}.png`,
    imageTile: { color: COLORS[name][0], darkColor: COLORS[name][1] },
});
/** A full-colour icon: its own colours, on the neutral chip. */
const neutral = (file: string) => ({
    imageUrl: `/__entity-icons/entity-avatars/${file}.png`,
    imageTile: "neutral" as const,
});
/** An emoji: text in the platform's emoji font on the neutral chip, with no picture. */
const emoji = (text: string) => ({ imageTile: { emoji: text } });
const photo = new URL("../assets/profile-photo.webp", import.meta.url).href;

const SECTIONS: readonly SidebarSection[] = [
    {
        id: "icons",
        layout: "icons",
        items: [
            { id: "i-rocket", kind: "project", label: "Launch", ...icon("rocket") },
            { id: "i-bug", kind: "project", label: "Bugs", ...icon("bug") },
            { id: "i-hash", kind: "project", label: "random", icon: "hash" },
            { id: "i-art", kind: "project", label: "Ideas", ...neutral("art-bulb") },
            { id: "i-emoji", kind: "project", label: "Party", ...emoji("🎉") },
            { id: "i-photo", kind: "project", label: "design", imageUrl: photo },
        ],
    },
    {
        id: "avatars",
        layout: "avatars",
        items: [
            { id: "a-db", kind: "project", label: "Data", ...icon("database") },
            { id: "a-hash", kind: "project", label: "random", icon: "hash" },
            { id: "a-photo", kind: "project", label: "design", imageUrl: photo },
        ],
    },
    {
        id: "tasks",
        label: "Tasks",
        items: [
            { id: "t-rocket", kind: "project", label: "Launch checklist", ...icon("rocket") },
            { id: "t-bug", kind: "project", label: "Fix login redirect", ...icon("bug") },
            { id: "t-gear", kind: "project", label: "Build settings", ...icon("gear") },
            { id: "t-art", kind: "project", label: "Ship it", ...neutral("art-rocket") },
            { id: "t-emoji", kind: "project", label: "Launch party", ...emoji("🚀") },
            { id: "t-none", kind: "agent", label: "No icon yet", placeholderSeed: "none" },
        ],
    },
    {
        id: "channels",
        label: "Channels",
        items: [
            { id: "c-hash", kind: "project", label: "random", icon: "hash" },
            { id: "c-lock", kind: "project", label: "leadership", icon: "lock" },
            { id: "c-chat", kind: "project", label: "general", ...icon("chat") },
            { id: "c-house", kind: "project", label: "office", ...icon("house") },
            { id: "c-heart", kind: "project", label: "kudos", ...icon("heart") },
            { id: "c-photo", kind: "project", label: "design", imageUrl: photo },
        ],
    },
    {
        id: "spaces",
        label: "Spaces",
        items: [{ id: "s-sparkles", kind: "project", label: "Mood board", ...icon("sparkles") }],
    },
];

const WINDOW = { width: 760, height: 760 };
/** The sidebar's own width inside the window. */
const SIDEBAR_WIDTH = 360;

/**
 * Built-in icon avatars where entity avatars are drawn today — sidebar rows,
 * icon and avatar tiles, a channel's tab — beside a channel's default `#`
 * mark and an uploaded photo, light and dark.
 */
export function EntityIconAvatarsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Icon avatars as the server renders them, their margin baked in, drawn over the whole tile like the default # mark. A tinted icon (one colour, its second layer at 30%) sits on its own colour at 14% (light) or 22% (dark); a dark appearance asks for its dark-tone rendition and tints the tile from that tone. A full-colour icon sits on the neutral chip the # mark uses; an emoji is text in the platform's emoji font on the same chip, its glyph's box two thirds of the tile, never a picture. Sidebar rows, icon tiles, avatar tiles and channel tabs, beside the # and lock marks and an uploaded photo, light and dark. The dark renditions follow the window's appearance (prefers-color-scheme), so the dark specimen shows them only in a dark window."
            title="Entity icon avatars"
        >
            {(["light", "dark"] as const).map((appearance, index) => (
                <FullScreenSpecimen
                    key={appearance}
                    detail={`${String(WINDOW.width)} × ${String(WINDOW.height)} · ${appearance}`}
                    label={`Sidebar and tabs, ${appearance}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${appearance}-${String(WINDOW.width)}x${String(WINDOW.height)}`}
                    window={WINDOW}
                >
                    <ThemeScope mode={appearance}>
                        <div
                            style={{
                                background: "var(--groupped-background)",
                                display: "flex",
                                height: "100%",
                                width: "100%",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    flex: "none",
                                    overflow: "hidden",
                                    width: SIDEBAR_WIDTH,
                                }}
                            >
                                <Sidebar
                                    activeItemId="c-chat"
                                    onItemSelect={noop}
                                    sections={[...SECTIONS]}
                                />
                            </div>
                            <div
                                style={{
                                    background: "var(--surface)",
                                    display: "flex",
                                    flex: "1 1 auto",
                                    flexDirection: "column",
                                    gap: "16px",
                                    padding: "16px",
                                }}
                            >
                                {[
                                    { id: "general", label: "general", ...icon("chat") },
                                    { id: "office", label: "office", ...icon("house") },
                                    { id: "design", label: "design", imageUrl: photo },
                                    { id: "random", label: "random", icon: "hash" as const },
                                ].map((tab) => (
                                    <Tabs
                                        key={tab.id}
                                        activeId={tab.id}
                                        onSelect={noop}
                                        tabs={[{ ...tab, closable: false }]}
                                    />
                                ))}
                            </div>
                        </div>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
