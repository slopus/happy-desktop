import { useSyncExternalStore } from "react";
import type { ComposerSource } from "happy-desktop-state";
import { ConversationView, type ConversationViewProps } from "./ConversationView";
import { ConversationDock, type ConversationDockProps } from "./ConversationDock";
import { TabbedPane, type TabbedPaneProps } from "./TabbedPane";
import { TaskLayout, type TaskLayoutProps } from "./TaskLayout";

/** One pane for a running agent, with the tab strip floating above the
 * transcript and hidden for a lone conversation. */
export function AgentWorkspace(props: TaskLayoutProps) {
    return <TaskLayout mainReadableWidth={420} {...props} />;
}
export function AgentConversationPane(props: TabbedPaneProps) {
    return (
        <TabbedPane
            barOverlay
            barHidden={props.tabs.length <= 1}
            barFloat
            tabSizing="content"
            closePresentation="overlay"
            overflowFade
            size="medium"
            {...props}
        />
    );
}
export function AgentConversation(props: ConversationViewProps) {
    return <ConversationView activityTreatment="focused" motion="calm-typed" {...props} />;
}
/** A keystroke only updates the dock. The transcript keeps its row identities. */
export function AgentConversationDock(
    props: Omit<ConversationDockProps, "composer"> & { composer: ComposerSource },
) {
    const source = props.composer;
    const composer = useSyncExternalStore(source.subscribe, source.get, source.get);
    return <ConversationDock composerPlaceholder="Message Happy…" {...props} composer={composer} />;
}
