/**
 * The fixture the iOS references were captured with (happy
 * `packages/happy-ios/Harness/GroupedHomeHarness.swift`, `-screen groupedHome`
 * with `-themeChat -openTraces`; see `references/ios/references.json`). The
 * replica draws the same words so a pixel diff compares like with like.
 */
export const IOS_COMPUTER = "Personal MacBook Pro";

export type IosHomeRow = {
    readonly label: string;
    /** A picture in the mark lane (`assets/<avatar>.png`), or none for a nested row. */
    readonly avatar?: string;
    readonly unread?: boolean;
    /** The braille loader, held still (`-shimmerPhase 0`). */
    readonly working?: boolean;
    readonly question?: boolean;
};

export const IOS_HOME: readonly {
    readonly title: string;
    /** The heading's "+": bots and tasks can be made here. */
    readonly add?: boolean;
    readonly rows: readonly IosHomeRow[];
}[] =
    [
        {
            title: "Bots",
            add: true,
            rows: [
                { label: "Happy", avatar: "happy", working: true },
                { label: "Triage new issues", working: true },
                { label: "Weekly digest" },
                { label: "Research Assistant", avatar: "research", working: true },
                { label: "Release Bot", avatar: "release", question: true },
            ],
        },
        {
            title: "Tasks",
            add: true,
            rows: [
                { label: "Landing page copy", avatar: "landing", unread: true },
                { label: "Fix login crash", avatar: "crash", working: true },
                { label: "Reproduce on iOS 26" },
                { label: "Write the regression test", working: true },
                { label: "Quarterly report", avatar: "report" },
                { label: "Onboarding emails", avatar: "onboarding" },
            ],
        },
        {
            title: "Projects",
            rows: [
                { label: "happy", avatar: "project" },
                { label: "Root chat" },
            ],
        },
    ];

export const IOS_CHAT = {
    title: "Landing page copy",
    subtitle: "online",
    user: "Make me a theme and put it on my phone.",
    userTime: "9:40 AM",
    traces: "Hide traces · 1 tool",
    code: ['const accent = theme.colors["text-link"]', "// falls back to the base"],
    toolFile: "theme.ts",
    done: "Done.",
    completed: "Completed in 10s",
    placeholder: "Reply to Landing page copy",
    model: "Opus 5",
    effort: "Medium",
} as const;

export const IOS_APPEARANCE: readonly {
    readonly title: string;
    readonly glyph: "folder-outline" | "flash-outline" | "layers-outline" | "bulb-outline" | "git-branch-outline";
    readonly tile: "Palette.settingsTileOrange" | "Palette.settingsTileIndigo" | "Palette.settingsTilePurple" | "Palette.settingsTileBlue";
    readonly on?: boolean;
    /** The footer as the app wraps it at 338 points (references/ios). */
    readonly footer?: readonly string[];
}[] = [
    { title: "Hide projects", glyph: "folder-outline", tile: "Palette.settingsTileOrange" },
    {
        title: "Shimmer in Low Power Mode",
        glyph: "flash-outline",
        tile: "Palette.settingsTileOrange",
        footer: ["Running work keeps its shimmer while Low Power Mode is", "on. Uses more battery."],
    },
    {
        title: "Group tool calls",
        glyph: "layers-outline",
        tile: "Palette.settingsTileIndigo",
        on: true,
        footer: [
            "In an agent's chat, each run of tool calls is one line: the",
            "latest call while it works, then a summary. Off, every call is",
            "a row of its own.",
        ],
    },
    {
        title: "Show thinking",
        glyph: "bulb-outline",
        tile: "Palette.settingsTilePurple",
        footer: [
            "In an agent's chat, its reasoning shows under a Thinking",
            "line, always open. Off, it is never shown.",
        ],
    },
    {
        title: "Highlight unread subtasks",
        glyph: "git-branch-outline",
        tile: "Palette.settingsTileBlue",
        footer: [
            "On home, a subtask’s row stands out while it is unread, as",
            "a task’s does. Off, only tasks and bots do.",
        ],
    },
];
