import { happyAgentEntityTile, type HappyAgentQuest } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { HappyAgentQuestView, SidebarItem } from "happy-desktop-ui";

/*
 * A Happy Cloud server's own quests stand in the sidebar as one row, which
 * opens the page listing them all. Each quest is a task (`taskContentKinds`),
 * so its tab is its task's.
 */

/** The row that opens the page of every quest (`nav:quests`). */
export const QUESTS_ITEM = "quests";

/** A quest's face, as its row on the page wears it. */
function faceOf(quest: HappyAgentQuest): Pick<SidebarItem, "imageUrl" | "imageTile" | "icon"> {
    if (quest.avatar === null) return { icon: "folder" };
    const tile = happyAgentEntityTile(quest.avatar.icon);
    return { imageUrl: quest.avatar.url, ...(tile === undefined ? {} : { imageTile: tile }) };
}

export function questsSidebarItem(): SidebarItem {
    return {
        icon: "folder",
        tint: "blue",
        id: QUESTS_ITEM,
        kind: "project",
        label: t().app.quests.quests,
        reorderable: false,
    };
}

/** One quest as the page lists it, with its owner, if it has one, under the name the team knows them by. */
export function questView(
    quest: HappyAgentQuest,
    ownerName: string | undefined,
): HappyAgentQuestView {
    const face = faceOf(quest);
    return {
        name: quest.name,
        ...(face.imageUrl === undefined ? {} : { imageUrl: face.imageUrl }),
        ...(face.imageTile === undefined ? {} : { imageTile: face.imageTile }),
        ...(quest.ownerUserId === null || ownerName === undefined
            ? {}
            : { owner: { userId: quest.ownerUserId, name: ownerName } }),
    };
}
