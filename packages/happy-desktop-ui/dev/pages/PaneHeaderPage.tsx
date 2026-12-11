import { useState, type ReactNode } from "react";
import { UserError, type HappyAgentArtifactRename } from "happy-desktop-state";
import { BrowserPanel, type BrowserContentProps } from "../../src/BrowserPanel";
import { EmptyState } from "../../src/EmptyState";
import { FileBrowser, type FileBrowserScope } from "../../src/FileBrowser";
import { fileTreeBuild, type FileTreeBuildEntry } from "../../src/fileTreeBuild";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { HappyAgentArtifactViewer } from "../../src/pages/artifacts/HappyAgentArtifactViewer";
import { HappyAgentTodoSurfacePage } from "../../src/pages/surfaces/HappyAgentTodoSurfacePage";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    checklist,
    groceries,
    labels,
    launchViewer,
    viewerHandlers,
    viewerOf,
} from "./HappyAgentArtifactsBlueprintPage";
import { TASK_WINDOW, TaskWindow, taskTabs } from "./taskWindowFixture";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-378";

const noop = () => undefined;
const { onBack: _onBack, ...tabViewerHandlers } = viewerHandlers;

/** What a task's side pane gives the header of the tab in front: its rows and close. */
const stripChrome: PaneHeaderChrome = {
    layout: "strip",
    menu: [{ kind: "item", id: "move", label: "Open in main", icon: "open-external" }],
    onMenuSelect: noop,
    onClose: noop,
    closeLabel: "Close tab",
};

const changed: FileTreeBuildEntry[] = [
    {
        path: "packages/happy-desktop-ui/src/PaneControls.tsx",
        gitStatus: "modified",
        addedLines: 64,
        deletedLines: 12,
    },
    {
        path: "packages/happy-desktop-ui/src/styles/pane-controls.css",
        gitStatus: "modified",
        addedLines: 40,
        deletedLines: 88,
    },
    { path: "docs/notes/pane-header.md", gitStatus: "added", addedLines: 18, deletedLines: 0 },
];

/** A change long enough to scroll in the side card. */
const changedLong: FileTreeBuildEntry[] = [
    ...changed,
    ...Array.from({ length: 28 }, (_, index) => ({
        path: `packages/happy-desktop-ui/src/pages/artifacts/view-${String(index + 1)}.tsx`,
        gitStatus: "modified" as const,
        addedLines: 3 + index,
        deletedLines: index % 4,
    })),
];

/**
 * Holds what it wraps scrolled down its first scrollport, as a reader who has
 * read on would find it: the bar over it shows its hairline.
 */
function ScrolledDown(props: { children: ReactNode }) {
    return (
        <div
            ref={(node) => {
                if (!node) return;
                let frame = 0;
                const scroll = () => {
                    const port = [...node.querySelectorAll<HTMLElement>("*")].find(
                        (element) =>
                            element.scrollHeight > element.clientHeight + 40 &&
                            /auto|scroll/u.test(getComputedStyle(element).overflowY),
                    );
                    if (port) port.scrollTop = 240;
                    else frame = requestAnimationFrame(scroll);
                };
                frame = requestAnimationFrame(scroll);
                return () => cancelAnimationFrame(frame);
            }}
            style={{ display: "contents" }}
        >
            {props.children}
        </div>
    );
}

/** A todo list whose name is renamed in its header, held here as the viewer store would. */
function RenamableChecklist(props: { failed?: boolean }) {
    const [title, titleSet] = useState(groceries.title);
    const [rename, renameSet] = useState<HappyAgentArtifactRename>(
        props.failed
            ? {
                  phase: "failed",
                  error: new UserError(
                      "Someone changed it meanwhile. Rename it again.",
                      "conflict",
                  ),
              }
            : { phase: "closed" },
    );
    return (
        <TaskWindow
            front="checklist"
            tabs={taskTabs({ id: "checklist", label: title, icon: "package" })}
        >
            <HappyAgentArtifactViewer
                {...tabViewerHandlers}
                editor={
                    <HappyAgentTodoSurfacePage
                        list={checklist}
                        onCompletedShownChange={noop}
                        onDraftChange={noop}
                        onDraftSubmit={noop}
                        onTodoCompletedChange={noop}
                        onTodoDelete={noop}
                        onTodoEditCancel={noop}
                        onTodoEditCommit={noop}
                        onTodoEditStart={noop}
                        onTodoEditTextChange={noop}
                        onTodoMove={noop}
                    />
                }
                labels={labels}
                pane={stripChrome}
                rename={{
                    onOpen: () => renameSet({ phase: "editing" }),
                    onCancel: () => renameSet({ phase: "closed" }),
                    onSubmit: (next) => {
                        titleSet(next);
                        renameSet({ phase: "closed" });
                    },
                }}
                tab
                viewer={viewerOf(
                    { ...groceries, title },
                    [],
                    { type: "collaborative", kind: "todo" },
                    [],
                    { rename },
                )}
            />
        </TaskWindow>
    );
}

function MarkdownTab() {
    return (
        <TaskWindow
            front="launch"
            tabs={taskTabs({ id: "launch", label: "Launch post draft", icon: "package" })}
        >
            <HappyAgentArtifactViewer
                {...tabViewerHandlers}
                labels={labels}
                pane={stripChrome}
                tab
                viewer={launchViewer}
            />
        </TaskWindow>
    );
}

function ChangedFiles(props: { entries?: FileTreeBuildEntry[] }) {
    const entries = props.entries ?? changed;
    const [scope, scopeSet] = useState<FileBrowserScope>("changed");
    return (
        <TaskWindow front="files" tabs={taskTabs()}>
            <FileBrowser
                addedLines={122}
                count={scope === "changed" ? entries.length : 0}
                deletedLines={100}
                layout="tree"
                nodes={fileTreeBuild(entries, {
                    opened: new Set(),
                    closed: new Set(),
                    defaultDepth: Number.POSITIVE_INFINITY,
                })}
                onReviewOpen={noop}
                onScopeChange={scopeSet}
                pane={{ layout: "strip" }}
                scope={scope}
            />
        </TaskWindow>
    );
}

function BrowserPreview(_props: BrowserContentProps) {
    return (
        <EmptyState
            description="A real Chromium guest occupies this region in the desktop app."
            icon="globe"
            size="panel"
            title="localhost:5173"
        />
    );
}

export function PaneHeaderPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The header row of a tab in a task's side pane: a bar of its own under the strip, naming the view and holding its buttons, with a hairline under it only once the view is scrolled."
            title="Pane header"
            width={TASK_WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="A todo list in a task's side card: its header names it, and pressing the name renames it in place; ⋯ and the link end the bar. No rule under the bar while the list is at its top. The task's chat keeps its pills."
                label="Artifact tab"
                number="01"
                screen="01-artifact-tab-1280x792"
                window={TASK_WINDOW}
            >
                <RenamableChecklist />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Pressed, the name is a field in its own place: Enter or leaving it saves, Escape puts the name back. A refused name keeps the field open and says why beside it."
                label="Artifact tab · renaming"
                number="02"
                screen="02-artifact-rename-1280x792"
                window={TASK_WINDOW}
            >
                <RenamableChecklist failed />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A Markdown artifact at its top: its name, then the Diff / Latest switch, ⋯ and the link, and no rule under the bar."
                label="Markdown artifact tab"
                number="03"
                screen="03-markdown-tab-1280x792"
                window={TASK_WINDOW}
            >
                <MarkdownTab />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The Files tab: the listing's scope switch and its counts lead the bar; its layout and review buttons end it."
                label="Files tab"
                number="04"
                screen="04-files-tab-1280x792"
                window={TASK_WINDOW}
            >
                <ChangedFiles />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A longer change read on: once the listing is scrolled, a hairline runs under the bar, as under the sidebar's header, and the rows are cut by it. Back at the top it goes."
                label="Files tab · scrolled"
                number="05"
                screen="05-files-tab-scrolled-1280x792"
                window={TASK_WINDOW}
            >
                <ScrolledDown>
                    <ChangedFiles entries={changedLong} />
                </ScrolledDown>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A browser tab, whose bar every header under the strip matches. The page is another document whose scrolling the bar cannot hear, so this bar keeps its hairline."
                label="Browser tab"
                number="06"
                screen="06-browser-tab-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    tabs={taskTabs({ id: "page", label: "localhost:5173", icon: "globe" })}
                >
                    <BrowserPanel
                        active
                        initialUrl="http://localhost:5173/"
                        onExternalOpen={noop}
                        onSettingsOpen={noop}
                        renderContent={BrowserPreview}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
