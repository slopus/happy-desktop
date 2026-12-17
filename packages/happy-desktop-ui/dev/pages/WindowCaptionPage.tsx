import type { ReactNode } from "react";
import { FileBrowser } from "../../src/FileBrowser";
import { fileTreeBuild } from "../../src/fileTreeBuild";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { WindowCaptionButtons, type WindowCaptionVariant } from "../../src/WindowCaptionButtons";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { TASK_WINDOW, TaskWindow, taskTabs } from "./taskWindowFixture";

export const componentNumber = "P-070";

const noop = () => undefined;

/** `today` draws no buttons: Windows draws its own over the corner, as it does now. */
type CaptionChoice = WindowCaptionVariant | "today";

const choices: readonly CaptionChoice[] = ["today", "native", "compact", "house"];

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access", tone: "green" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

/**
 * A Windows window of the task size: the caption buttons the renderer draws
 * stand in its corner, placed against this box rather than the page.
 */
function CaptionWindow(props: { readonly choice: CaptionChoice; readonly children: ReactNode }) {
    return (
        <div
            data-window-caption={props.choice === "today" ? undefined : props.choice}
            style={{ contain: "layout", display: "flex", height: "100%", width: "100%" }}
        >
            {props.children}
            {props.choice === "today" ? null : (
                <WindowCaptionButtons
                    maximized={false}
                    onClose={noop}
                    onMaximizeToggle={noop}
                    onMinimize={noop}
                    variant={props.choice}
                />
            )}
        </div>
    );
}

function Files() {
    return (
        <FileBrowser
            addedLines={122}
            count={3}
            deletedLines={100}
            layout="tree"
            nodes={fileTreeBuild(
                [
                    {
                        path: "packages/happy-desktop-ui/src/WindowCaptionButtons.tsx",
                        gitStatus: "added",
                        addedLines: 96,
                        deletedLines: 0,
                    },
                    {
                        path: "packages/happy-desktop-ui/src/styles/window-caption.css",
                        gitStatus: "added",
                        addedLines: 26,
                        deletedLines: 0,
                    },
                    {
                        path: "packages/happy-desktop-electron/sources/main/main.ts",
                        gitStatus: "modified",
                        addedLines: 0,
                        deletedLines: 100,
                    },
                ],
                { opened: new Set(), closed: new Set(), defaultDepth: Number.POSITIVE_INFINITY },
            )}
            onReviewOpen={noop}
            onScopeChange={noop}
            pane={{ layout: "strip" }}
            scope="changed"
        />
    );
}

const layouts = [
    {
        id: "split",
        label: "Task, side pane open",
        detail: "The side card meets the window's edge: the buttons end its tab strip.",
        render: () => (
            <TaskWindow front="files" tabs={taskTabs()}>
                <Files />
            </TaskWindow>
        ),
    },
    {
        id: "main",
        label: "Task, side pane closed",
        detail: "Main meets the edge: the buttons follow its link and pane toggle.",
        render: () => (
            <TaskWindow front="files" sideCollapsed tabs={taskTabs()}>
                <Files />
            </TaskWindow>
        ),
    },
    {
        id: "folded",
        label: "Sidebar folded",
        detail: "The sidebar folded away, the side pane open.",
        render: () => (
            <TaskWindow front="files" sidebarCollapsed tabs={taskTabs()}>
                <Files />
            </TaskWindow>
        ),
    },
    {
        id: "settings",
        label: "Settings",
        detail: "A settings page: the card holds the page's title row.",
        render: () => (
            <HappyAgentSettingsShell
                activeCategoryId="mobile-access"
                categories={categories}
                description="This Happy Agent's connection to Happy Mobile"
                onCategorySelect={noop}
                onClose={noop}
                title="Mobile access"
                windowControls
            >
                <p>Settings body.</p>
            </HappyAgentSettingsShell>
        ),
    },
] as const;

export function WindowCaptionPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The Windows minimize, maximize and close buttons drawn inside the card that meets the window's trailing edge, in each design under review, across the window's layouts."
            title="Window caption"
            width={TASK_WINDOW.width + 64}
        >
            {layouts.flatMap((layout, layoutIndex) =>
                choices.map((choice, choiceIndex) => (
                    <FullScreenSpecimen
                        detail={layout.detail}
                        key={`${layout.id}-${choice}`}
                        label={`${layout.label} · ${choice}`}
                        number={String(layoutIndex * choices.length + choiceIndex + 1).padStart(
                            2,
                            "0",
                        )}
                        screen={`${layout.id}-${choice}`}
                        window={TASK_WINDOW}
                    >
                        <CaptionWindow choice={choice}>{layout.render()}</CaptionWindow>
                    </FullScreenSpecimen>
                )),
            )}
        </ComponentPage>
    );
}
