import { useState } from "react";
import type { ConversationGenUiDocument } from "happy-desktop-state";
import {
    HappyAgentWidgetCard,
    HappyAgentWidgetCreateCard,
    HappyAgentWidgetRemoved,
} from "../../src/HappyAgentWidgetCard";
import {
    HappyAgentWidgetsPage,
    type HappyAgentWidgetsPageEntry,
} from "../../src/pages/widgets/HappyAgentWidgetsPage";
import {
    Sidebar,
    type SidebarItem,
    type SidebarReorder,
    type SidebarSection,
} from "../../src/Sidebar";
import { designDocument, releaseDocument } from "../activityFixtures";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-415";

const noop = () => undefined;

type Element = ConversationGenUiDocument["elements"][string];

/** A small stats card: what a widget for a team's numbers draws. */
const signupsDocument: ConversationGenUiDocument = {
    genuiRender: 1,
    compiler: "1.0.0",
    fallback: "42 sign-ups today, 9 waitlisted.",
    root: "root",
    elements: {
        root: {
            type: "box",
            props: { direction: "row", gap: "inline" },
            children: ["a", "b"],
        },
        a: { type: "box", props: { gap: "related", grow: true }, children: ["a.v", "a.l"] },
        "a.v": { type: "text", props: { spans: [{ text: "42" }], role: "title" } },
        "a.l": { type: "text", props: { spans: [{ text: "Sign-ups today" }], role: "detail" } },
        b: { type: "box", props: { gap: "related", grow: true }, children: ["b.v", "b.l"] },
        "b.v": { type: "text", props: { spans: [{ text: "9" }], role: "title" } },
        "b.l": { type: "text", props: { spans: [{ text: "Waitlisted" }], role: "detail" } },
    } satisfies Record<string, Element>,
};

/** A card of written lines and a button: line breaks an agent wrote stay line breaks. */
const goalsDocument: ConversationGenUiDocument = {
    genuiRender: 1,
    compiler: "1.0.0",
    fallback: "Goals: talk to users, more organic users, other growth.",
    root: "root",
    elements: {
        root: {
            type: "box",
            props: { gap: "blocks" },
            children: ["title", "goals", "rules", "open"],
        },
        title: { type: "text", props: { spans: [{ text: "Goals" }], role: "title" } },
        goals: {
            type: "text",
            props: {
                spans: [
                    { text: "1. " },
                    { text: "Talk to users, all day", strong: true },
                    { text: "\n2. " },
                    { text: "More organic users", strong: true },
                    { text: "\n3. " },
                    { text: "Other growth", strong: true },
                ],
            },
        },
        rules: {
            type: "text",
            props: {
                spans: [
                    {
                        text: "- Reply fast, polish later\n- Don't wait for a feature\n- Product work? Justify it, or send it to Steve",
                    },
                ],
            },
        },
        open: {
            type: "button",
            props: {
                label: "Open the CRM",
                action: { type: "open", url: "https://example.com/crm" },
            },
        },
    } satisfies Record<string, Element>,
};

const WIDGETS: readonly HappyAgentWidgetsPageEntry[] = [
    {
        id: "release",
        name: "Release status",
        description: "Where the desktop preview stands, kept by the Release Bot.",
        render: releaseDocument,
        images: [],
        inSidebar: true,
        deletable: true,
        deleting: false,
    },
    {
        id: "signups",
        name: "Sign-ups",
        description: "",
        render: signupsDocument,
        images: [],
        inSidebar: false,
        deletable: false,
        deleting: false,
    },
    {
        id: "design",
        name: "Design work",
        description: "The Activities design, step by step.",
        render: designDocument,
        images: [],
        inSidebar: false,
        deletable: true,
        deleting: true,
    },
    {
        id: "goals",
        name: "Team goals",
        description: "What the team is working on, in order.",
        render: goalsDocument,
        images: [],
        inSidebar: true,
        deletable: true,
        deleting: false,
    },
];

const widgetRow = (id: string, label: string): SidebarItem => ({
    id: `widget:${id}`,
    kind: "widget",
    label,
    icon: "widget",
    tint: "orange",
    action: { icon: "close", label: "Remove from sidebar", reveal: "hover" },
});

const SIDEBAR: readonly SidebarSection[] = [
    { id: "goals", acceptsDrops: true, items: [widgetRow("goals", "Team goals")] },
    {
        id: "pins",
        acceptsDrops: true,
        items: [
            { id: "feed", kind: "project", label: "Activity", icon: "feed", tint: "blue" },
            { id: "widgets", kind: "project", label: "Widgets", icon: "widget", tint: "orange" },
            widgetRow("signups", "Sign-ups"),
            widgetRow("release", "Release status"),
        ],
    },
    {
        id: "icons",
        layout: "icons",
        acceptsDrops: true,
        items: [
            widgetRow("design", "Design work"),
            widgetRow("support", "Support queue by region"),
        ],
    },
];

/** The sections with one row moved into `sectionId`, after `afterId` or first, as the layout does. */
function sectionsMoved(
    sections: readonly SidebarSection[],
    sectionId: string,
    move: SidebarReorder,
): SidebarSection[] {
    const row = sections.flatMap((section) => section.items).find((item) => item.id === move.id);
    if (!row) return [...sections];
    return sections.map((section) => {
        const items = section.items.filter((item) => item.id !== move.id);
        if (section.id !== sectionId) return { ...section, items };
        const at =
            move.afterId === null ? 0 : items.findIndex((item) => item.id === move.afterId) + 1;
        return { ...section, items: [...items.slice(0, at), row, ...items.slice(at)] };
    });
}

/** The sidebar specimen, arranged by drags as the layout store would arrange it. */
function WidgetsSidebar() {
    const [sections, sectionsSet] = useState<readonly SidebarSection[]>(SIDEBAR);
    return (
        <Sidebar
            activeItemId="widget:release"
            itemCard={(item) => {
                const widget = CARDS.get(item.id);
                return widget ? (
                    <HappyAgentWidgetCard
                        name={widget.name}
                        placement="sidebar"
                        render={widget.render}
                        still
                    />
                ) : null;
            }}
            itemDragAcrossSections
            itemMenuItems={(item) =>
                item.kind === "widget"
                    ? [
                          { kind: "item", id: "unpin", label: "Unpin", icon: "pin" },
                          { kind: "item", id: "pin-icon", label: "Pin as icon", icon: "pin" },
                          {
                              kind: "item",
                              id: "remove",
                              label: "Remove from sidebar",
                              icon: "close",
                          },
                          { kind: "separator" },
                          {
                              kind: "item",
                              id: "delete",
                              label: "Delete widget",
                              icon: "trash",
                              danger: true,
                          },
                      ]
                    : []
            }
            onItemReorder={(sectionId, move) =>
                sectionsSet((current) => sectionsMoved(current, sectionId, move))
            }
            onItemSelect={noop}
            onSectionAction={noop}
            rowSize="roomy"
            sections={[...sections]}
        />
    );
}

const CARDS = new Map(WIDGETS.map((widget) => [`widget:${widget.id}`, widget]));

export function HappyAgentWidgetsBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A widget is a named live Gen UI card an agent keeps for the whole server. The Widgets page lists them all after its standing Create card; the sidebar draws a pinned one as its card, or as a tile among icons; a conversation draws one an agent presented."
            title="Widgets"
            width={1400}
        >
            <FullScreenSpecimen
                detail="Every widget, newest updated first, after the card that asks the Chief of Staff for a new one. The third is being deleted."
                label="Widgets page"
                number="01"
                screen="01-widgets-page-1000x900"
                window={{ width: 1000, height: 900 }}
            >
                <HappyAgentWidgetsPage
                    error={null}
                    failure={null}
                    focusedId="release"
                    loading={false}
                    onCreate={noop}
                    onDelete={noop}
                    onFailureDismiss={noop}
                    onSidebarAdd={noop}
                    onSidebarRemove={noop}
                    widgets={WIDGETS}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No widgets yet: the page is its Create card alone."
                label="Widgets page, none yet"
                number="02"
                screen="02-widgets-empty-800x320"
                window={{ width: 800, height: 320 }}
            >
                <HappyAgentWidgetsPage
                    error={null}
                    failure={null}
                    loading={false}
                    onCreate={noop}
                    onDelete={noop}
                    onFailureDismiss={noop}
                    onSidebarAdd={noop}
                    onSidebarRemove={noop}
                    widgets={[]}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Pinned widgets are drawn as their live cards in a list widget, and as tiles in an icons widget. Drag a card to reorder it, or into the icons; right click for its menu."
                label="Sidebar"
                number="03"
                screen="03-sidebar-360x960"
                window={{ width: 360, height: 960 }}
            >
                <div
                    style={{
                        background: "var(--groupped-background)",
                        display: "flex",
                        height: "100%",
                        width: "100%",
                    }}
                >
                    <WidgetsSidebar />
                </div>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A widget an agent presented, drawn live in the reply, and the line left once it is deleted, over the card as it was presented."
                label="In a conversation"
                number="04"
                screen="04-conversation-640x520"
                window={{ width: 640, height: 520 }}
            >
                <div
                    style={{
                        background: "var(--surface)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 16,
                        height: "100%",
                        padding: 24,
                        width: "100%",
                    }}
                >
                    <HappyAgentWidgetCard
                        name="Sign-ups"
                        onOpen={noop}
                        placement="chat"
                        render={signupsDocument}
                        still
                    />
                    <HappyAgentWidgetRemoved name="Release status" />
                </div>
            </FullScreenSpecimen>
            <Specimen detail="The Create card alone." label="Create" number="05" stage="surface">
                <div style={{ width: 560 }}>
                    <HappyAgentWidgetCreateCard onCreate={noop} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
