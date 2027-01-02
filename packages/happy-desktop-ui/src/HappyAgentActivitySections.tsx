import type { CSSProperties, ReactNode } from "react";
import type { HappyAgentActivitySection } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { TabbedPane } from "./TabbedPane";

export type HappyAgentActivitySectionsProps = {
    /** The section in front, whose content is `children`. */
    section: HappyAgentActivitySection;
    onSectionSelect: (section: HappyAgentActivitySection) => void;
    /** Lines changed in the files, told on the Files tab once anything has. */
    fileChanges?: { readonly added: number; readonly deleted: number };
    /** Whether the work has a folder its agents share. */
    contextShown: boolean;
    /** Whether the work has a computer or repositories of its own to list. */
    computeShown: boolean;
    /** Whether there are files to browse: in the cloud, only while a computer is joined. */
    filesShown: boolean;
    children: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-428 HappyAgentActivitySections — the second level of tabs, under a side
 * pane's Activity tab: its threads, the folder its agents share, the compute
 * it runs on, and that computer's files. Files is last, since it comes and
 * goes with the computer and then moves no other tab. It is a pane within the
 * pane, so its tabs are the strip's own; the section in front fills it and
 * scrolls itself.
 */
export function HappyAgentActivitySections(props: HappyAgentActivitySectionsProps) {
    const words = t().conversation.activityPanel;
    return (
        <TabbedPane
            activeId={props.section}
            className={["happy-agent-activity-sections", props.className].filter(Boolean).join(" ")}
            closePresentation="overlay"
            data-testid={props["data-testid"]}
            onSelect={(id) => props.onSectionSelect(id as HappyAgentActivitySection)}
            overflowFade
            size="medium"
            style={props.style}
            tabSizing="content"
            tabs={[
                { id: "threads", label: words.threads },
                ...(props.contextShown ? [{ id: "context", label: words.context }] : []),
                ...(props.computeShown ? [{ id: "compute", label: words.compute }] : []),
                ...(props.filesShown
                    ? [
                          {
                              id: "files",
                              label: words.files,
                              ...(props.fileChanges ? { changes: props.fileChanges } : {}),
                          },
                      ]
                    : []),
            ]}
        >
            {props.children}
        </TabbedPane>
    );
}
