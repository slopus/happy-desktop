import type { CSSProperties, ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { Sidebar, type SidebarItem, type SidebarReorder } from "./Sidebar";

export type HappyAgentThreadsPanelProps = {
    /** The open conversation's own live activity, over the threads; draws nothing when there is none. */
    activity?: ReactNode;
    /** The open conversation's active subtasks as sidebar rows, its own at depth 0. */
    threads: readonly SidebarItem[];
    /** Opens one thread's conversation, by its row's `id`. */
    onThreadSelect: (threadId: string) => void;
    /** A thread was dragged to another place among its siblings; absent, they stay put. */
    onThreadReorder?: (move: SidebarReorder) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-429 HappyAgentThreadsPanel — Activity's Threads section for a task: what
 * it is doing now, then its task tree without the task itself. It is the
 * sidebar with one unnamed section and no chrome, so a thread drags, drops and
 * walks with the keyboard as its row there does.
 */
export function HappyAgentThreadsPanel(props: HappyAgentThreadsPanelProps) {
    const words = t().conversation.activityPanel;
    return (
        <Sidebar
            activeItemId=""
            aria-label={words.threads}
            bodyAccessory={props.activity}
            className={["happy-agent-threads", props.className].filter(Boolean).join(" ")}
            data-testid={props["data-testid"]}
            {...(props.onThreadReorder
                ? { onItemReorder: (_sectionId, move) => props.onThreadReorder?.(move) }
                : {})}
            onItemSelect={props.onThreadSelect}
            sections={[
                {
                    id: "threads",
                    items: [...props.threads],
                    empty: { description: words.threadsEmpty },
                },
            ]}
            style={props.style}
        />
    );
}
