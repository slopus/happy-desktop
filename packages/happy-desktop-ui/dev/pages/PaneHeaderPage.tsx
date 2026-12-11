import { useState, type ReactNode } from "react";
import { UserError, type HappyAgentArtifactRename } from "happy-desktop-state";
import { BrowserPanel, type BrowserContentProps } from "../../src/BrowserPanel";
import { Button } from "../../src/Button";
import { EmptyState } from "../../src/EmptyState";
import { FileBrowser, type FileBrowserScope } from "../../src/FileBrowser";
import { fileTreeBuild, type FileTreeBuildEntry } from "../../src/fileTreeBuild";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { HappyAgentArtifactViewer } from "../../src/pages/artifacts/HappyAgentArtifactViewer";
import { HappyAgentTodoSurfacePage } from "../../src/pages/surfaces/HappyAgentTodoSurfacePage";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { TaskLayout } from "../../src/TaskLayout";
import { ComponentPage, Specimen } from "../kit";
import {
    checklist,
    groceries,
    labels,
    launchViewer,
    viewerHandlers,
    viewerOf,
} from "./HappyAgentArtifactsBlueprintPage";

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

const tabsFor = (front: string, label: string): TabItem[] => [
    { id: "activity", label: "Activity", closable: false },
    { id: "files", label: "Files", closable: false },
    ...(front === "files" ? [] : [{ id: front, label, closable: true }]),
];

/** A task whose header controls stand in pills, with one tab of its side pane in front. */
function Task(props: { tabs: TabItem[]; front: string; children: ReactNode }) {
    return (
        <div style={{ display: "flex", height: "520px", width: "1040px" }}>
            <TaskLayout
                controlsAppearance="capsule"
                defaultSize={{ kind: "fixed", side: 620 }}
                main={
                    <EmptyState
                        description="The task's own chat keeps its pills."
                        icon="chat"
                        size="panel"
                        title="Task"
                    />
                }
                onSideCollapsedChange={noop}
                side={
                    <div
                        style={{
                            display: "flex",
                            flex: "1 1 0%",
                            flexDirection: "column",
                            minHeight: 0,
                        }}
                    >
                        <TabbedPane
                            actions={
                                <Button
                                    aria-label="New tab"
                                    icon="plus"
                                    iconOnly
                                    onClick={noop}
                                    size="small"
                                    variant="ghost"
                                />
                            }
                            activeId={props.front}
                            closeLabel="Close tab"
                            closePresentation="overlay"
                            onClose={noop}
                            onSelect={noop}
                            size="medium"
                            tabSizing="content"
                            tabs={props.tabs}
                        >
                            {props.children}
                        </TabbedPane>
                    </div>
                }
            />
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
        <Task front="checklist" tabs={tabsFor("checklist", title)}>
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
        </Task>
    );
}

function ChangedFiles() {
    const [scope, scopeSet] = useState<FileBrowserScope>("changed");
    return (
        <Task front="files" tabs={tabsFor("files", "")}>
            <FileBrowser
                addedLines={122}
                count={scope === "changed" ? changed.length : 0}
                deletedLines={100}
                layout="tree"
                nodes={fileTreeBuild(changed, {
                    opened: new Set(),
                    closed: new Set(),
                    defaultDepth: Number.POSITIVE_INFINITY,
                })}
                onReviewOpen={noop}
                onScopeChange={scopeSet}
                pane={{ layout: "strip" }}
                scope={scope}
            />
        </Task>
    );
}

function BrowserPreview(_props: BrowserContentProps) {
    return <div style={{ flex: "1 1 0%", background: "var(--surface-raised, #f4f4f4)" }} />;
}

export function PaneHeaderPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The header row of a tab in a pane: under a strip, a bar of its own with a hairline under it, naming the view and holding its buttons, as a browser tab's bar does."
            title="Pane header"
        >
            <Specimen
                detail="a task's side pane · a todo list's header names it, and pressing the name renames it in place · ⋯, link and close stand at the trailing end"
                label="Artifact tab"
                number="01"
                stage="app"
            >
                <RenamableChecklist />
            </Specimen>
            <Specimen
                detail="pressed, the name is a field in its own place: Enter or leaving it saves, Escape puts the name back · a refused name keeps the field open and says why beside it"
                label="Artifact tab · renaming"
                number="02"
                stage="app"
            >
                <RenamableChecklist failed />
            </Specimen>
            <Specimen
                detail="a Markdown artifact: its name, then the Diff / Latest switch, the link and ⋯"
                label="Markdown artifact tab"
                number="03"
                stage="app"
            >
                <Task front="launch" tabs={tabsFor("launch", "Launch post draft")}>
                    <HappyAgentArtifactViewer
                        {...tabViewerHandlers}
                        labels={labels}
                        pane={stripChrome}
                        tab
                        viewer={launchViewer}
                    />
                </Task>
            </Specimen>
            <Specimen
                detail="the listing's scope switch and its counts lead the bar; its layout and review buttons end it"
                label="Files tab"
                number="04"
                stage="app"
            >
                <ChangedFiles />
            </Specimen>
            <Specimen
                detail="the bar every header under a strip matches"
                label="Browser tab"
                number="05"
                stage="app"
            >
                <Task front="page" tabs={tabsFor("page", "localhost:5173")}>
                    <BrowserPanel
                        active
                        initialUrl="http://localhost:5173/"
                        onExternalOpen={noop}
                        onSettingsOpen={noop}
                        renderContent={BrowserPreview}
                    />
                </Task>
            </Specimen>
        </ComponentPage>
    );
}
