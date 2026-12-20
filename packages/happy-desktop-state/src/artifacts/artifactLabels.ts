import type {
    HappyAgentArtifactAuthor,
    HappyAgentArtifactSource,
    HappyAgentArtifactType,
} from "./artifactTypes.js";
import { t } from "happy-desktop-i18n";

/**
 * What the window already knows the places and people of one Happy Agent as.
 * Each lookup answers nothing for an id it has not listed, and the label falls
 * back to saying what kind of thing it was rather than printing an id.
 */
export interface HappyAgentArtifactNames {
    readonly bot?: (botId: string) => string | undefined;
    readonly task?: (taskId: string) => string | undefined;
    readonly project?: (projectId: string) => string | undefined;
    readonly workspace?: (workspaceId: string) => string | undefined;
    /** A conversation's title. */
    readonly agent?: (agentId: string) => string | undefined;
    /** A person's name; the reader's own id may answer t().desktop.artifactLabels.you. */
    readonly user?: (userId: string) => string | undefined;
}

/** Where an artifact or one of its versions was made, as a reader names the place. */
export function happyAgentArtifactSourceLabel(
    source: HappyAgentArtifactSource | null,
    names: HappyAgentArtifactNames,
): string {
    if (source === null) return t().desktop.artifactLabels.outsideChat;
    switch (source.kind) {
        case "bot":
            return names.bot?.(source.botId) ?? t().desktop.artifactLabels.aBot;
        case "task":
            return names.task?.(source.taskId) ?? t().desktop.artifactLabels.aTask;
        case "project":
            return names.project?.(source.projectId) ?? t().desktop.artifactLabels.aProject;
        case "workspace": {
            const project = names.project?.(source.projectId);
            const workspace = names.workspace?.(source.workspaceId);
            if (project !== undefined && workspace !== undefined)
                return `${project} / ${workspace}`;
            return (
                workspace ??
                (project === undefined
                    ? t().desktop.artifactLabels.aWorkspace
                    : t().desktop.artifactLabels.projectWorkspace({ project }))
            );
        }
        case "agent":
            return names.agent?.(source.agentId) ?? t().desktop.artifactLabels.aConversation;
        case "unknown":
            return t().desktop.artifactLabels.elsewhere;
    }
}

/** Who made a change, as a reader names them. */
export function happyAgentArtifactAuthorLabel(
    author: HappyAgentArtifactAuthor,
    names: HappyAgentArtifactNames,
): string {
    switch (author.kind) {
        case "agent":
            return (
                (author.botId === null ? undefined : names.bot?.(author.botId)) ??
                names.agent?.(author.agentId) ??
                t().desktop.artifactLabels.anAgent
            );
        case "user":
            // A standalone installation has one person, and it is the reader.
            if (author.userId === null) return t().desktop.artifactLabels.you;
            return names.user?.(author.userId) ?? t().desktop.artifactLabels.aPerson;
        case "unknown":
            return t().desktop.artifactLabels.someone;
    }
}

/** What kind of thing an artifact is, in a word or two. */
export function happyAgentArtifactTypeLabel(type: HappyAgentArtifactType): string {
    switch (type) {
        case "markdown":
            return t().desktop.artifactLabels.markdown;
        case "html":
            return t().desktop.artifactLabels.webPage;
        case "image":
            return t().desktop.artifactLabels.image;
        case "image_series":
            return t().desktop.artifactLabels.imageSeries;
        case "video":
            return t().desktop.artifactLabels.video;
        case "model":
            return t().desktop.artifactLabels.model;
        case "document":
            return t().desktop.artifactLabels.file;
        case "rich_document":
            return t().desktop.artifactLabels.document;
        case "todo":
            return t().desktop.artifactLabels.todoList;
        case "calendar":
            return t().desktop.artifactLabels.calendar;
        case "gen_ui":
            return t().desktop.artifactLabels.genUi;
        case "unknown":
            return t().desktop.artifactLabels.artifact;
    }
}
