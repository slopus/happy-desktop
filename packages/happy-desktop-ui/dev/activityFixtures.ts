import type { ConversationGenUiDocument } from "happy-desktop-state";

/*
 * Compiled Gen UI documents for the activity blueprint: what agents draw on
 * their activity cards, built from the same render elements the compiler
 * emits (header, steps with markers, a progress bar, a notice, stats).
 */

type Element = ConversationGenUiDocument["elements"][string];

/** A document under construction: elements by key, added in order. */
function documentOf(root: string, fallback: string, elements: Record<string, Element>) {
    return {
        genuiRender: 1,
        compiler: "1.0.0",
        fallback,
        root,
        elements,
    } satisfies ConversationGenUiDocument;
}

const text = (spans: string, role: string, extra: Record<string, unknown> = {}): Element => ({
    type: "text",
    props: { spans: [{ text: spans }], role, ...extra },
});

/** A header: its glyph, its title and subtitle. */
function header(key: string, icon: string, title: string, subtitle: string) {
    return {
        [key]: {
            type: "box",
            props: { role: "header", direction: "row", gap: "inline", align: "start" },
            children: [`${key}.icon`, `${key}.heading`],
        },
        [`${key}.icon`]: { type: "icon", props: { name: icon, role: "leading" } },
        [`${key}.heading`]: {
            type: "box",
            props: { gap: "tight", grow: true },
            children: [`${key}.title`, `${key}.subtitle`],
        },
        [`${key}.title`]: text(title, "title"),
        [`${key}.subtitle`]: text(subtitle, "subtitle"),
    } satisfies Record<string, Element>;
}

type Step = readonly [
    status: "done" | "active" | "pending",
    title: string,
    detail?: string,
    time?: string,
];

function steps(key: string, list: readonly Step[]) {
    const elements: Record<string, Element> = {
        [key]: {
            type: "box",
            props: { gap: "items" },
            children: list.map((_, i) => `${key}.${i}`),
        },
    };
    list.forEach(([status, title, detail, time], index) => {
        const id = `${key}.${index}`;
        const last = index === list.length - 1;
        elements[id] = {
            type: "box",
            props: { direction: "row", gap: "inline", align: "start" },
            children: [`${id}.marker`, `${id}.texts`, ...(time ? [`${id}.time`] : [])],
        };
        elements[`${id}.marker`] = {
            type: "marker",
            props: { status, ...(last ? {} : { rail: true }) },
        };
        elements[`${id}.texts`] = {
            type: "box",
            props: { gap: "related", grow: true },
            children: [`${id}.title`, ...(detail ? [`${id}.detail`] : [])],
        };
        elements[`${id}.title`] = text(title, "item");
        if (detail) elements[`${id}.detail`] = text(detail, "detail");
        if (time) elements[`${id}.time`] = text(time, "trailing", { fixed: true });
    });
    return elements;
}

function progress(key: string, label: string, detail: string, value: number) {
    return {
        [key]: { type: "box", props: { gap: "labeled" }, children: [`${key}.line`, `${key}.bar`] },
        [`${key}.line`]: {
            type: "box",
            props: { direction: "row", gap: "inline", align: "baseline", justify: "between" },
            children: [`${key}.label`, `${key}.detail`],
        },
        [`${key}.label`]: text(label, "label"),
        [`${key}.detail`]: text(detail, "detail", { align: "end" }),
        [`${key}.bar`]: { type: "bar", props: { value } },
    } satisfies Record<string, Element>;
}

export const releaseDocument = documentOf("root", "Desktop 2026.12.3 preview: signing Windows.", {
    root: {
        type: "box",
        props: { gap: "blocks" },
        children: ["head", "steps", "overall"],
    },
    ...header("head", "bolt", "Desktop 2026.12.3 preview", "Signed builds for 3 platforms"),
    ...steps("steps", [
        ["done", "Build macOS arm64 + x64", "sha 9f3c2e1", "6m 12s"],
        ["done", "Notarize", undefined, "3m 40s"],
        ["active", "Build Windows", "Signing installer", "2m 05s"],
        ["pending", "Publish preview channel"],
        ["pending", "Smoke test on happy-mac-1"],
    ]),
    ...progress("overall", "Overall", "3 of 5", 0.6),
});

export const blockedDocument = documentOf("root", "Waiting for Steve on the WebKit flake.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "notice", "actions"] },
    ...header("head", "bug", "Sidebar.chaos flake in WebKit", "One frame late on the glide"),
    notice: {
        type: "box",
        props: { role: "notice", tone: "warning", direction: "row", gap: "inline", align: "start" },
        children: ["notice.icon", "notice.text"],
    },
    "notice.icon": { type: "icon", props: { name: "alert", tone: "warning", role: "leading" } },
    "notice.text": {
        type: "text",
        props: {
            role: "body",
            spans: [
                { text: "Waiting for Steve", strong: true },
                {
                    text: " The glide finishes 1 frame late only in WebKit. Regenerate the baselines, or change the glide timing?",
                },
            ],
        },
    },
    actions: {
        type: "box",
        props: { role: "actions", direction: "row", gap: "inline", wrap: true },
        children: ["actions.a", "actions.b"],
    },
    "actions.a": {
        type: "button",
        props: { label: "Regenerate", action: { type: "message", text: "Regenerate them" } },
    },
    "actions.b": {
        type: "button",
        props: { label: "Change timing", action: { type: "message", text: "Change the timing" } },
    },
});

export const designDocument = documentOf("root", "Desktop design in progress.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "steps"] },
    ...header("head", "sparkles", "Activities: backend + desktop", "Design doc and screenshots"),
    ...steps("steps", [
        ["done", "Read hc-agent notices, gen_ui, feed"],
        ["done", "Backend design", "Table, tools, notice, events"],
        ["active", "Desktop design", "Store, masonry, side panel"],
        ["pending", "Render screenshots"],
    ]),
});

export const researchDocument = documentOf("root", "Researched 2 of 4 sign-ups.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "list", "done"] },
    ...header("head", "users", "Research 4 new sign-ups", "From SuperAdmin, last 24 hours"),
    list: {
        type: "box",
        props: { gap: "items", divide: "line" },
        children: ["l0", "l1", "l2", "l3"],
    },
    ...Object.fromEntries(
        (
            [
                ["l0", "Northwind Labs", "Series A · 40 people", "High fit", "success"],
                ["l1", "m.okafor@gmail.com", "Indie iOS dev", "Low fit", "neutral"],
                ["l2", "Tessellate AI", "Searching LinkedIn…", "Researching", "accent"],
                ["l3", "qa-ci-7731", "Internal test server", "Skipped", "neutral"],
            ] as const
        ).flatMap(([key, title, detail, pill, tone]) => [
            [
                key,
                {
                    type: "box",
                    props: { direction: "row", gap: "inline", align: "center" },
                    children: [`${key}.texts`, `${key}.pill`],
                },
            ],
            [
                `${key}.texts`,
                {
                    type: "box",
                    props: { gap: "related", grow: true },
                    children: [`${key}.title`, `${key}.detail`],
                },
            ],
            [`${key}.title`, text(title, "item")],
            [`${key}.detail`, text(detail, "detail")],
            [`${key}.pill`, { type: "pill", props: { text: pill, tone } }],
        ]),
    ),
    ...progress("done", "Researched", "2 of 4", 0.5),
});

export const triageDocument = documentOf("root", "Triaging Discord #bugs.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "row"] },
    ...header("head", "search", "Triage Discord #bugs", "Since Monday 9:00"),
    row: {
        type: "box",
        props: { direction: "row", gap: "blocks", align: "start", equal: true, wrap: false },
        children: ["s0", "s1", "s2"],
    },
    ...Object.fromEntries(
        (
            [
                ["s0", "Read", "23"],
                ["s1", "Filed", "5"],
                ["s2", "Dupes", "2"],
            ] as const
        ).flatMap(([key, label, value]) => [
            [key, { type: "box", props: { gap: "related" }, children: [`${key}.l`, `${key}.v`] }],
            [`${key}.l`, text(label, "label")],
            [`${key}.v`, text(value, "value", { fixed: true })],
        ]),
    ),
});

export const pausedDocument = documentOf("root", "Paused until the deploy freeze ends.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "moved"] },
    ...header("head", "git-branch", "Move producers to hc-events", "Paused until Tuesday"),
    ...progress("moved", "Crates moved", "3 of 7", 3 / 7),
});

export const screenshotsDocument = documentOf("root", "Rendered 2 of 4 screens.", {
    root: { type: "box", props: { gap: "blocks" }, children: ["head", "rendered"] },
    ...header("head", "image", "Screenshots of 4 screens", "Light and dark"),
    ...progress("rendered", "Rendered", "2 of 4", 0.5),
});
