import { happyAgentEntityTile } from "happy-desktop-state";
import type {
    HappyAgentBot,
    HappyAgentEntityIcon,
    HappyAgentTask,
    HappyAgentTaskOwner,
} from "happy-desktop-state";
import type { AvatarProps } from "happy-desktop-ui";

/** What an avatar of a bot, task, or person is drawn from. */
export type AgentFace = Pick<
    AvatarProps,
    "grayscale" | "imageTile" | "imageUrl" | "initials" | "placeholderSeed"
>;

/**
 * A bot's face: its picture or its icon, drawn on a tile of the icon's colour,
 * or the live placeholder its id picks, as the phone draws it. The Chief of Staff keeps its own picture and never wears one.
 */
export function botFace(
    bot: HappyAgentBot,
): Pick<AgentFace, "imageTile" | "imageUrl" | "placeholderSeed"> {
    if (bot.avatar)
        return {
            imageUrl: bot.avatar.url,
            ...(bot.avatar.icon ? { imageTile: happyAgentEntityTile(bot.avatar.icon) } : {}),
        };
    return bot.systemKey === "chief_of_staff" ? {} : { placeholderSeed: bot.id };
}

/** A Space's face, as its row wears it: its picture or icon, else the Space mark. */
export function spaceFace(
    imageUrl: string | undefined,
    icon: HappyAgentEntityIcon | undefined,
): Pick<AvatarProps, "icon" | "imageTile" | "imageUrl" | "tint"> {
    const imageTile = happyAgentEntityTile(icon);
    return imageUrl
        ? { imageUrl, ...(imageTile ? { imageTile } : {}) }
        : { icon: "space", tint: "indigo" };
}

/**
 * A task's face, as its row wears it and the phone draws it: the icon a
 * person or an agent put on it; else in a team its owner's face; a task nobody
 * owns, or any task on a standalone machine, the placeholder its own id picks.
 * Once the owner has left a task without an icon it keeps their face, drawn in
 * black and white, until they rejoin.
 */
export function taskFace(task: HappyAgentTask): AgentFace {
    if (task.avatar)
        return {
            initials: "",
            imageUrl: task.avatar.url,
            ...(task.avatar.icon ? { imageTile: happyAgentEntityTile(task.avatar.icon) } : {}),
        };
    return {
        initials: "",
        placeholderSeed: task.id,
        ...(task.owner && ownerFace(task.owner)),
        ...(task.ownerLeftAt === null ? {} : { grayscale: true }),
    };
}

/**
 * A task owner's face: their photo, else their own placeholder, picked by their
 * user id as every other place pictures them, else their initials.
 */
export function ownerFace(owner: HappyAgentTaskOwner): AgentFace {
    return {
        initials: owner.name === undefined ? "" : ownerInitials(owner.name),
        ...(owner.userId === undefined ? {} : { placeholderSeed: owner.userId }),
        ...(owner.avatar ? { imageUrl: owner.avatar.url } : {}),
    };
}

/** Up to two initials from a person's name, for an owner with no photo. */
export function ownerInitials(name: string): string {
    return name
        .trim()
        .split(/\s+/u)
        .filter((word) => word.length > 0)
        .slice(0, 2)
        .map((word) => word.slice(0, 1).toUpperCase())
        .join("");
}
