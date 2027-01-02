import { useSyncExternalStore } from "react";
import {
    happyAgentBotSubtaskName,
    happyAgentBotSubtasks,
    type HappyAgentTask,
    type HappyAgentTeamProjects,
} from "happy-desktop-state";
import { HappyAgentProjectInbox, type HappyAgentProjectInboxProps } from "happy-desktop-ui";
import { t } from "happy-desktop-i18n";

/**
 * A project's Inbox in its pane: what its agents wait for, answered here on
 * the routes their conversations use, and its log of decisions.
 */
export function HappyAgentProjectInboxSurface(props: {
    readonly projects: HappyAgentTeamProjects;
    readonly task: HappyAgentTask;
    readonly writable: boolean;
    readonly now: number;
    readonly viewerId?: string;
    readonly personName: (userId: string) => string | undefined;
    readonly forms?: HappyAgentProjectInboxProps["forms"];
    readonly onAgentOpen: (agentId: string) => void;
}) {
    const { task } = props;
    const store = props.projects.inbox(task.conversation.id);
    const log = props.projects.decisions(task.conversation.id);
    const inbox = useSyncExternalStore(store.watch, store.get, store.get);
    const decisions = useSyncExternalStore(log.subscribe, log.get, log.get);
    const agents = new Map(
        happyAgentBotSubtasks([task]).map((entry) => [entry.conversation.id as string, entry]),
    );
    return (
        <HappyAgentProjectInbox
            decisionActions={log}
            decisions={decisions}
            {...(props.forms ? { forms: props.forms } : {})}
            host={{
                now: props.now,
                ...(props.viewerId === undefined ? {} : { viewerId: props.viewerId }),
                personName: props.personName,
                agentName: (agentId, title) => {
                    if (agentId === task.conversation.id) return t().shell.teamProject.coordinator;
                    const entry = agents.get(agentId);
                    return (
                        (entry && happyAgentBotSubtaskName(entry)) ||
                        title ||
                        t().app.references.untitled
                    );
                },
                onAgentOpen: props.onAgentOpen,
            }}
            inbox={inbox}
            onOptionToggle={store.optionToggle}
            onSettledDismiss={store.settledDismiss}
            onSubmit={store.answerSubmit}
            onTextChange={store.textUpdate}
            writable={props.writable}
        />
    );
}
