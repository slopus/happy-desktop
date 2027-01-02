import type { ReactNode } from "react";
import { AppShell } from "../../src/AppShell";
import { Button } from "../../src/Button";
import { EmptyState } from "../../src/EmptyState";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { TaskLayout } from "../../src/TaskLayout";
import { Tooltip } from "../../src/Tooltip";

/** The window a task specimen stands in: the design reference's. */
export const TASK_WINDOW = { width: 1280, height: 792 } as const;

const noop = () => undefined;

const sections: SidebarSection[] = [
    {
        id: "top",
        items: [
            { icon: "feed", tint: "red", id: "activity", kind: "project", label: "Activity" },
            { icon: "doc", tint: "purple", id: "artifacts", kind: "project", label: "Artifacts" },
        ],
    },
    {
        action: { icon: "plus", label: "New task", reveal: "always" },
        id: "tasks",
        label: "Tasks",
        items: [
            { id: "task-launch", initials: "LP", kind: "project", label: "Launch plan" },
            { id: "task-docs", initials: "OG", kind: "project", label: "Rewrite onboarding" },
        ],
    },
];

/** The side pane's tabs as a task holds them: Activity, Files, then what was opened. */
export function taskTabs(opened?: Pick<TabItem, "id" | "label" | "icon">): TabItem[] {
    return [
        { id: "activity", label: "Activity", icon: "pulse", closable: false },
        { id: "files", label: "Files", icon: "files", closable: true },
        ...(opened ? [{ ...opened, closable: true }] : []),
    ];
}

/**
 * A cloud task in the window as the app draws it: the sidebar on the ground,
 * the task's chat and its side pane two cards beside it. The chat runs under
 * the band, so its header controls stand in pills; the side pane's strip is
 * overlaid on its body, with the band held clear for every tab but a chat,
 * as `AppHappyAgentView` gives it.
 */
export function TaskWindow(props: {
    readonly tabs: TabItem[];
    readonly front: string;
    readonly side?: number;
    /** On Windows: no traffic lights, and the caption buttons' strip across the top. */
    readonly windows?: boolean;
    readonly sidebarCollapsed?: boolean;
    /** The chat in main; a stand-in for one where absent. */
    readonly main?: ReactNode;
    /** The chat's header controls; its link alone where absent, and none for `null`, whose main holds its own. */
    readonly mainControls?: ReactNode;
    /** The tab in front stands its own `⋯` in the strip, as an artifact does. */
    readonly viewLane?: boolean;
    /** The sidebar's own sections and the row open among them; an ordinary task's where absent. */
    readonly sidebar?: { readonly sections: SidebarSection[]; readonly activeId: string };
    readonly children: ReactNode;
}) {
    return (
        <AppShell
            navigationChrome="integrated"
            sidebar={
                <Sidebar
                    activeItemId={props.sidebar?.activeId ?? "task-launch"}
                    brand={false}
                    composeLabel="New task"
                    onCompose={noop}
                    onItemReorder={noop}
                    onItemSelect={noop}
                    searchRow={{ label: "Search", onOpen: noop }}
                    sections={props.sidebar?.sections ?? sections}
                />
            }
            sidebarCollapsedLayout="overlay"
            sidebarCollapsible
            sidebarDefaultCollapsed={props.sidebarCollapsed}
            windowCaptionStrip={props.windows}
            windowControls
            windowTrafficLights={!props.windows}
        >
            <TaskLayout
                controlsAppearance="capsule"
                defaultSize={{ kind: "fixed", side: props.side ?? 560 }}
                main={
                    props.main ?? (
                        <EmptyState
                            description="The task's own chat runs under the band and keeps its pills."
                            icon="chat"
                            size="panel"
                            title="Launch plan"
                        />
                    )
                }
                {...(props.mainControls === null
                    ? {}
                    : {
                          mainControls: {
                              label: "People and sharing",
                              content: props.mainControls ?? (
                                  <Tooltip label="Copy link" placement="bottom">
                                      <Button
                                          aria-label="Copy link"
                                          icon="link"
                                          iconOnly
                                          onClick={noop}
                                          size="small"
                                          variant="ghost"
                                      />
                                  </Tooltip>
                              ),
                          },
                      })}
                mainReadableWidth={420}
                onSideCollapsedChange={noop}
                side={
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
                        barHeld
                        barOverlay
                        closeLabel="Close tab"
                        closePresentation="overlay"
                        onClose={noop}
                        onSelect={noop}
                        overflowFade
                        size="medium"
                        tabSizing="content"
                        tabs={props.tabs}
                        viewLane={props.viewLane}
                    >
                        {props.children}
                    </TabbedPane>
                }
            />
        </AppShell>
    );
}
