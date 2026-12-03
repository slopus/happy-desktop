import { useState, type CSSProperties, type ReactNode } from "react";
import { AppShell } from "../../src/AppShell";
import type {
    HappyAgentHandbookEditorProps,
    HappyAgentHandbookEditorView,
} from "../../src/pages/handbook/HappyAgentHandbookEditor";
import {
    HappyAgentHandbookHeaderActions,
    HappyAgentHandbookPage,
    type HappyAgentHandbookPageProps,
} from "../../src/pages/handbook/HappyAgentHandbookPage";
import { HappyAgentArtifactViewer } from "../../src/pages/artifacts/HappyAgentArtifactViewer";
import { HappyAgentFeedPage } from "../../src/pages/feed/HappyAgentFeedPage";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { Sidebar, type SidebarItem, type SidebarSection } from "../../src/Sidebar";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { useDocumentAlone } from "./documentFixtures";
import { base, entries, highlights, ready } from "./HappyAgentFeedBlueprintPage";
import {
    APPLIED_DEPLOYS,
    DRAFT_DEPLOYS,
    editorFor,
    PAGE,
    STEVE_WRITING,
} from "./HappyAgentHandbookBlueprintPage";
import { labels, launchViewer, viewerHandlers } from "./HappyAgentArtifactsBlueprintPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-065";

const WINDOW = { width: 1280, height: 792 } as const;
const MINIMUM = { width: 760, height: 670 } as const;
const LANE = { width: 1100, height: 760 } as const;

const noop = () => undefined;

const CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { group: "Server", icon: "users", id: "members", label: "Members", tone: "orange" },
    { group: "Server", icon: "users", id: "teams", label: "Teams", tone: "green" },
    { group: "Server", icon: "book", id: "handbook", label: "Handbook", tone: "orange" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions", tone: "purple" },
    { group: "Agents", icon: "spark", id: "memory", label: "Memory", tone: "teal" },
];

/**
 * Where a screen's header and content edges are measured for the alignment
 * guide the capture script draws: the header, its first and last marks, and
 * what stands at the content's leading and trailing edges below it.
 */
function Guide(props: {
    readonly header: string;
    readonly first: string;
    readonly last: string;
    readonly contentStart: string;
    readonly contentEnd: string;
    readonly click?: string;
    readonly children: ReactNode;
}) {
    const fill: CSSProperties = { display: "flex", height: "100%", width: "100%" };
    return (
        <div
            data-guide-content-end={props.contentEnd}
            data-guide-content-start={props.contentStart}
            data-guide-first={props.first}
            data-guide-header={props.header}
            data-guide-last={props.last}
            {...(props.click ? { "data-shoot-click": props.click } : {})}
            style={fill}
        >
            {props.children}
        </div>
    );
}

const HANDBOOK_HOME_GUIDE = {
    header: ".happy-agent-settings__header",
    first: ".happy-agent-settings__header .happy-icon-tile",
    last: ".happy-agent-settings__close .happy-icon",
    contentStart: ".happy-handbook-home__search-row",
    contentEnd: ".happy-handbook-home__search-row",
} as const;

const HANDBOOK_PAGE_GUIDE = {
    header: ".happy-agent-settings__header",
    first: ".happy-agent-settings__header .happy-icon-tile",
    last: ".happy-agent-settings__close .happy-icon",
    contentStart: ".happy-handbook-editor__description",
    contentEnd: ".happy-handbook-editor__description",
} as const;

/**
 * Settings › Handbook as the app composes it: one header, the shell's, on the
 * same column for the home and an open page, with Close at its end.
 */
function HandbookInSettings(props: {
    readonly page?: Partial<HappyAgentHandbookPageProps>;
    readonly editor?: HappyAgentHandbookEditorProps;
}) {
    const page = { ...PAGE, selectedId: undefined, ...props.page };
    const editor = props.editor;
    const [search, setSearch] = useState("");
    return (
        <HappyAgentSettingsShell
            activeCategoryId="handbook"
            body="fill"
            categories={CATEGORIES}
            headerInline="editor"
            {...(editor
                ? {
                      parent: {
                          label: "Handbook",
                          onOpen: noop,
                          path: (editor.breadcrumb ?? []).map((label, index) => ({
                              label,
                              ...(editor.private === true && index === 0
                                  ? { icon: "lock" as const }
                                  : {}),
                          })),
                      },
                      title: editor.title,
                  }
                : {
                      description: "The team's shared pages and its agents' instructions",
                      title: "Handbook",
                  })}
            onCategorySelect={noop}
            onClose={noop}
            trailing={
                <HappyAgentHandbookHeaderActions
                    canEdit={page.canEdit}
                    {...(editor ? { editor } : {})}
                    onFolderCreate={noop}
                    onItemCreate={noop}
                />
            }
        >
            <HappyAgentHandbookPage
                {...page}
                {...(editor ? { editor } : {})}
                onSearchChange={setSearch}
                search={search}
            />
        </HappyAgentSettingsShell>
    );
}

/** Every page applied: the home offers only what someone who may edit makes. */
const APPLIED_ITEMS = PAGE.items.map((item) => ({ ...item, pending: false, pendingPeople: [] }));

function HandbookPageOpen(props: {
    readonly title?: string;
    readonly menu?: boolean;
    readonly view?: HappyAgentHandbookEditorView;
    readonly applied?: boolean;
}) {
    const window = useDocumentAlone(DRAFT_DEPLOYS, STEVE_WRITING);
    const [view, setView] = useState<HappyAgentHandbookEditorView>(props.view ?? "diff");
    const editor = editorFor(window, {
        ...(props.title ? { title: props.title } : {}),
        ...(props.applied ? { pending: false, pendingPeople: [] } : {}),
        comparison: { kind: "ready", before: APPLIED_DEPLOYS, after: DRAFT_DEPLOYS },
        view,
        onViewChange: setView,
    });
    return (
        <Guide
            {...HANDBOOK_PAGE_GUIDE}
            {...(props.menu ? { click: ".happy-handbook-editor__more button" } : {})}
        >
            <HandbookInSettings editor={editor} />
        </Guide>
    );
}

const ACTIVITY_GUIDE = {
    header: ".happy-agent-feed__header",
    first: ".happy-agent-feed__header .happy-avatar",
    last: ".happy-agent-feed__header .happy-agent-artifact-header__trailing > :last-child",
    contentStart: "[data-happy-desktop-ui='happy-agent-feed-row']",
    contentEnd: "[data-happy-desktop-ui='happy-agent-feed-row']",
} as const;

const ARTIFACT_GUIDE = {
    header: ".happy-agent-artifact-viewer__header",
    first: ".happy-agent-artifact-header__back > *",
    last: ".happy-agent-artifact-header__more .happy-icon",
    contentStart: ".happy-agent-artifact-viewer__markdown h1",
    contentEnd: ".happy-agent-artifact-viewer__markdown h1",
} as const;

/** The workspace sidebar as the app draws it on Happy Cloud. */
const TOP: readonly SidebarItem[] = [
    {
        icon: "feed",
        tint: "red",
        id: "activity",
        kind: "project",
        label: "Activity",
        reorderable: false,
    },
    {
        icon: "doc",
        tint: "purple",
        id: "artifacts",
        kind: "project",
        label: "Artifacts",
        reorderable: false,
    },
    {
        icon: "pipeline",
        tint: "teal",
        id: "pipelines",
        kind: "project",
        label: "Pipelines",
        reorderable: false,
    },
];

const BOTS: readonly SidebarItem[] = [
    {
        id: "chief",
        kind: "agent",
        label: "Chief of Staff",
        placeholderSeed: "a_chief_of_staff",
        initials: "C",
        reorderable: false,
    },
    {
        id: "joy",
        kind: "agent",
        label: "Your Joy",
        placeholderSeed: "a_joy_steve",
        initials: "J",
        reorderable: false,
    },
];

const TASKS: readonly SidebarItem[] = [
    { id: "task-docs", initials: "AP", kind: "project", label: "Rewrite onboarding guide" },
    { id: "task-redesign", initials: "SK", kind: "project", label: "Header and sidebar redesign" },
];

const SECTIONS: SidebarSection[] = [
    { id: "top", items: [...TOP] },
    { id: "bots", items: [...BOTS] },
    {
        action: { icon: "plus", label: "New task", reveal: "always" },
        id: "tasks",
        label: "Tasks",
        items: [...TASKS],
    },
];

/** The window with an artifact open, Back and forward at the end of the sidebar band. */
function ArtifactWindow() {
    const [selected, setSelected] = useState("artifacts");
    return (
        <Guide {...ARTIFACT_GUIDE}>
            <AppShell
                sidebar={
                    <Sidebar
                        activeItemId={selected}
                        onItemReorder={noop}
                        onItemSelect={setSelected}
                        sections={SECTIONS}
                        searchRow={{ label: "Search", onOpen: noop }}
                        brand={false}
                        composeLabel="New task"
                        onCompose={noop}
                    />
                }
                navigationChrome="integrated"
                navigationHistory={{
                    canGoBack: true,
                    canGoForward: false,
                    onBack: noop,
                    onForward: noop,
                }}
                sidebarCollapsedLayout="overlay"
                sidebarCollapsible
                windowControls
            >
                <HappyAgentArtifactViewer
                    {...viewerHandlers}
                    labels={labels}
                    viewer={launchViewer}
                />
            </AppShell>
        </Guide>
    );
}

export function HeaderRedesignFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One header per surface, standing on its content's column: Settings › Handbook without the handbook's second header, Activity's single row with All and Highlights, an artifact's link icon with Copy link, History and Delete inside its … menu, and Back and forward at the end of the sidebar band."
            title="Header redesign"
            width={WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="Handbook home for someone who may edit: the tile, name and description, then New folder, New page, and Close. Apply all is gone; applying everything is asked of Your Joy. The header and the grid share one column, the same one an open page uses."
                label="Handbook · home"
                number="01"
                screen="01-handbook-home-1280x792"
                window={WINDOW}
            >
                <Guide {...HANDBOOK_HOME_GUIDE}>
                    <HandbookInSettings page={{ items: APPLIED_ITEMS }} />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A member without handbook.edit: the header names the category and offers only Close."
                label="Handbook · home, read only"
                number="02"
                screen="02-handbook-home-read-only-1280x792"
                window={WINDOW}
            >
                <Guide {...HANDBOOK_HOME_GUIDE}>
                    <HandbookInSettings
                        page={{ items: APPLIED_ITEMS, canEdit: false, canApply: false }}
                    />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A page with unapplied edits opens on its diff: [tile] Handbook › Engineering › Reliability › Deploys, one line; the tile and “Handbook” stand exactly where they do on the home, and “Handbook” underlines under the pointer. Then who edited and Apply, Diff | Plain, …, and Close."
                label="Handbook · page, diff"
                number="03"
                screen="03-handbook-page-diff-1280x792"
                window={WINDOW}
            >
                <HandbookPageOpen />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Plain: the draft alone, to write in."
                label="Handbook · page, plain"
                number="04"
                screen="04-handbook-page-plain-1280x792"
                window={WINDOW}
            >
                <HandbookPageOpen view="plain" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="…: History, Move to…, Discard pending changes, Delete."
                label="Handbook · page, … menu"
                number="05"
                screen="05-handbook-page-menu-1280x792"
                window={WINDOW}
            >
                <HandbookPageOpen menu />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nothing unapplied: no Apply and no Diff | Plain; … and Close keep their places at the end."
                label="Handbook · page, applied"
                number="06"
                screen="06-handbook-page-applied-1280x792"
                window={WINDOW}
            >
                <HandbookPageOpen applied />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A long title at Happy's smallest window: the title ends in an ellipsis; the tile, “Handbook ›”, the folders and the controls stay whole."
                label="Handbook · long title, narrow"
                number="07"
                screen="07-handbook-page-long-760x670"
                window={MINIMUM}
            >
                <HandbookPageOpen title="How we run incident reviews across every team, region, and on-call rotation" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Activity, All (the default): one row, the sidebar row's own mark and the title, All and Highlights at the far edge. No Team/Following and no Mark all read: opening Activity reads it."
                label="Activity · All"
                number="08"
                screen="08-activity-all-1100x760"
                window={LANE}
            >
                <Guide {...ACTIVITY_GUIDE}>
                    <HappyAgentFeedPage
                        {...base}
                        feed={ready(entries)}
                        filter="all"
                        onFilterChange={noop}
                    />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Highlights: what the reader follows, as posts."
                label="Activity · Highlights"
                number="09"
                screen="09-activity-highlights-1100x760"
                window={LANE}
            >
                <Guide {...ACTIVITY_GUIDE}>
                    <HappyAgentFeedPage
                        {...base}
                        feed={ready(highlights)}
                        filter="highlights"
                        onFilterChange={noop}
                    />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The first read has not answered: the header is already whole, so nothing in it moves when the list arrives."
                label="Activity · loading"
                number="10"
                screen="10-activity-loading-1100x760"
                window={LANE}
            >
                <HappyAgentFeedPage
                    {...base}
                    feed={{ ...ready([]), loading: true }}
                    filter="all"
                    onFilterChange={noop}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An artifact: Diff/Latest, then the link icon (its tooltip says Copy link), then … at the trailing edge, whose glyph stands over the text's right edge as Back's stands over its left."
                label="Artifact · header"
                number="11"
                screen="11-artifact-header-1100x760"
                window={LANE}
            >
                <Guide {...ARTIFACT_GUIDE}>
                    <HappyAgentArtifactViewer
                        {...viewerHandlers}
                        labels={labels}
                        viewer={launchViewer}
                    />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="… open: Copy link, History, and Delete… after a rule."
                label="Artifact · … menu"
                number="12"
                screen="12-artifact-menu-1100x760"
                window={LANE}
            >
                <Guide {...ARTIFACT_GUIDE} click=".happy-agent-artifact-header__more button">
                    <HappyAgentArtifactViewer
                        {...viewerHandlers}
                        labels={labels}
                        viewer={launchViewer}
                    />
                </Guide>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The workspace with an artifact open: Back and forward sit at the end of the sidebar band (main window only, not in Settings); Back returns to where the reader was before."
                label="Sidebar · Back and forward"
                number="13"
                screen="13-sidebar-history-1280x792"
                window={WINDOW}
            >
                <ArtifactWindow />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
