import type { CSSProperties, ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { ScrollArea } from "./Scrollbar";
import { SidebarRows, type SidebarItem } from "./Sidebar";

export type HappyAgentThreadsPanelProps = {
    /** The open conversation's own live activity, over the threads; draws nothing when there is none. */
    activity?: ReactNode;
    /** The open conversation's active subtasks as sidebar rows, its own at depth 0. */
    threads: readonly SidebarItem[];
    /** Opens one thread's conversation, by its row's `id`. */
    onThreadSelect: (threadId: string) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-429 HappyAgentThreadsPanel — Activity's Threads section for a task: what
 * it is doing now, then its task tree without the task itself, in the
 * sidebar's own rows and under no headings.
 */
export function HappyAgentThreadsPanel(props: HappyAgentThreadsPanelProps) {
    const words = t().conversation.activityPanel;
    return (
        <ScrollArea
            className={["happy-agent-activity-panel-scroll", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-threads-panel"
            data-testid={props["data-testid"]}
            style={props.style}
            viewportClassName="happy-agent-activity-panel-scroll__viewport"
        >
            <div className="happy-agent-activity-panel-scroll__content happy-agent-threads">
                {props.activity}
                {props.threads.length > 0 ? (
                    <SidebarRows
                        aria-label={words.threads}
                        items={props.threads}
                        onItemSelect={props.onThreadSelect}
                    />
                ) : null}
                {/* Shown by CSS only while nothing stands above it, since the
                    activity decides for itself whether it draws. */}
                <p className="happy-agent-threads__empty">{words.threadsEmpty}</p>
            </div>
        </ScrollArea>
    );
}
