import { t } from "happy-desktop-i18n";
import {
    happyAgentBotSubtaskName,
    happyAgentBotSubtasks,
    type HappyAgentBot,
    type HappyAgentLiveActivity,
    type HappyAgentTask,
} from "happy-desktop-state";
import type {
    HappyAgentActivityAgent,
    HappyAgentActivityCardActions,
    HappyAgentActivityCardProps,
} from "happy-desktop-ui";
import { botFace, ownerInitials, taskFace } from "./agentFaces";
import { taskNameSaid } from "./taskContentKinds";

/** The bots and tasks an activity's agent is named from: the stores that sync them. */
export interface ActivityAgentWorld {
    readonly bots: readonly HappyAgentBot[];
    /** Every task, joined or not, archived or not. */
    readonly tasks: readonly HappyAgentTask[];
}

/** A root conversation, a bot's or a task's, by its agent id. */
type ActivityRoot =
    | { readonly kind: "bot"; readonly bot: HappyAgentBot }
    | { readonly kind: "task"; readonly task: HappyAgentTask };

function rootOf(world: ActivityAgentWorld, agentId: string): ActivityRoot | undefined {
    const bot = world.bots.find((each) => each.conversation.id === agentId);
    if (bot) return { kind: "bot", bot };
    const task = world.tasks.find((each) => each.conversation.id === agentId);
    return task ? { kind: "task", task } : undefined;
}

const rootName = (root: ActivityRoot): string =>
    root.kind === "bot" ? root.bot.name : taskNameSaid(root.task);

/**
 * Whether an activity is a bot's or a task's own, not a subtask's: the
 * Activity page shows only these live.
 */
export const activityIsRoot = (
    activity: Pick<HappyAgentLiveActivity, "agentId" | "rootAgentId">,
): boolean => activity.agentId === activity.rootAgentId;

/**
 * The agent an activity belongs to, as its card's header names it: a bot or a
 * task by its own name and face, and any other agent by its conversation's
 * title, as a subtask of the root the server named (`rootAgentId`).
 */
export function activityAgentOf(
    activity: Pick<HappyAgentLiveActivity, "agentId" | "rootAgentId">,
    world: ActivityAgentWorld,
): HappyAgentActivityAgent {
    const own = rootOf(world, activity.agentId);
    if (own?.kind === "bot")
        return {
            name: own.bot.name,
            place: t().app.activity.bot,
            face: { type: "agent", initials: ownerInitials(own.bot.name), ...botFace(own.bot) },
        };
    if (own?.kind === "task") {
        const owner = own.task.owner?.name;
        return {
            name: taskNameSaid(own.task),
            place: owner ? t().app.activity.taskOf({ owner }) : t().app.activity.task,
            face: { type: "agent", ...taskFace(own.task) },
        };
    }
    const root = rootOf(world, activity.rootAgentId);
    const roots = root ? [root.kind === "bot" ? root.bot : root.task] : [];
    const entry = happyAgentBotSubtasks(roots).find(
        (subtask) => subtask.conversation.id === activity.agentId,
    );
    const title = entry && happyAgentBotSubtaskName(entry);
    const name = title && title.length > 0 ? title : t().app.activity.subagent;
    return {
        name,
        place: root
            ? t().app.activity.subtaskOf({ name: rootName(root) })
            : t().app.activity.subtask,
        face: { type: "agent", initials: ownerInitials(name), placeholderSeed: activity.agentId },
    };
}

/** An open activity as its card draws it. */
export function activityCardOf(
    activity: HappyAgentLiveActivity,
    world: ActivityAgentWorld,
    now: number,
    host: {
        readonly actions?: HappyAgentActivityCardActions;
        readonly onAgentOpen?: (agentId: string) => void;
    },
): HappyAgentActivityCardProps {
    const onAgentOpen = host.onAgentOpen;
    return {
        title: activity.title,
        agent: activityAgentOf(activity, world),
        render: activity.render,
        images: activity.images,
        state: activity.state,
        outcome: activity.outcome,
        status: activity.status,
        updatedAt: activity.updatedAt,
        now,
        ...(onAgentOpen ? { onAgentOpen: () => onAgentOpen(activity.agentId) } : {}),
        ...(host.actions ? { actions: host.actions } : {}),
    };
}
