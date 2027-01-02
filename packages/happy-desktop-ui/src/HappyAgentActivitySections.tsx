import type { CSSProperties, ReactNode } from "react";
import type { HappyAgentActivitySection } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Tabs } from "./Tabs";

export type HappyAgentActivitySectionsProps = {
    /** The section in front, whose content is `children`. */
    section: HappyAgentActivitySection;
    onSectionSelect: (section: HappyAgentActivitySection) => void;
    /** Lines changed in the files, told on the Files tab once anything has. */
    fileChanges?: { readonly added: number; readonly deleted: number };
    /** Whether there are files to browse: in the cloud, only while a computer is joined. */
    filesShown: boolean;
    /** Whether the work has a folder its agents share. */
    contextShown: boolean;
    /** Whether the work has a computer or repositories of its own to list. */
    computeShown: boolean;
    children: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-428 HappyAgentActivitySections — the second level of tabs, under a side
 * pane's Activity tab: its threads, its files, the folder its agents share,
 * and the compute it runs on. The
 * section in front fills the pane below and scrolls itself.
 */
export function HappyAgentActivitySections(props: HappyAgentActivitySectionsProps) {
    const words = t().conversation.activityPanel;
    return (
        <div
            aria-label={words.sections}
            className={["happy-agent-activity-sections", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-activity-sections"
            data-testid={props["data-testid"]}
            role="group"
            style={props.style}
        >
            <Tabs
                activeId={props.section}
                className="happy-agent-activity-sections__tabs"
                onSelect={(id) => props.onSectionSelect(id as HappyAgentActivitySection)}
                size="small"
                tabs={[
                    { id: "threads", label: words.threads },
                    ...(props.filesShown
                        ? [
                              {
                                  id: "files",
                                  label: words.files,
                                  ...(props.fileChanges ? { changes: props.fileChanges } : {}),
                              },
                          ]
                        : []),
                    ...(props.contextShown ? [{ id: "context", label: words.context }] : []),
                    ...(props.computeShown ? [{ id: "compute", label: words.compute }] : []),
                ]}
            />
            <div className="happy-agent-activity-sections__body">{props.children}</div>
        </div>
    );
}
