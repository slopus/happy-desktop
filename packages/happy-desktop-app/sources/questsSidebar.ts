import {
    happyAgentEntityTile,
    type HappyAgentQuest,
    type HappyAgentQuestsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { HappyAgentQuestView, SidebarItem } from "happy-desktop-ui";

/*
 * A Happy Cloud server's own quests are tabs like its chats, Spaces and
 * channels: each one a row of the server-driven sidebar keyed `quest:<id>`,
 * the same key its layout keeps it under. The page listing them all is one
 * row, which nothing is nested under. A Happy Agent's own projects are groups,
 * whose rows the sidebar keys by connection and group, so the two never meet.
 */

const TAB_PREFIX = "quest:";
/** The row that opens the page of every quest (`nav:quests`). */
export const QUESTS_ITEM = "quests";

export function questRowId(questId: string): `quest:${string}` {
    return `${TAB_PREFIX}${questId}`;
}

/** The quest a tab's row opens; undefined for any other row. */
export function questRowParse(rowId: string): string | undefined {
    return rowId.startsWith(TAB_PREFIX) ? rowId.slice(TAB_PREFIX.length) : undefined;
}

/** A quest's face, as its row and its page wear it. */
function faceOf(quest: HappyAgentQuest): Pick<SidebarItem, "imageUrl" | "imageTile" | "icon"> {
    if (quest.avatar === null) return { icon: "folder" };
    const tile = happyAgentEntityTile(quest.avatar.icon);
    return { imageUrl: quest.avatar.url, ...(tile === undefined ? {} : { imageTile: tile }) };
}

/**
 * Every quest on the server as its tab's row, newest first, while its
 * `quests` flag is on; none while it is off or not yet known.
 */
export function questRows(snapshot: HappyAgentQuestsSnapshot): SidebarItem[] {
    if (!snapshot.enabled) return [];
    return snapshot.quests.map(
        (quest): SidebarItem => ({
            id: questRowId(quest.id),
            kind: "project",
            label: quest.name,
            ...faceOf(quest),
        }),
    );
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

/** One quest as its page draws it, with its owner, if it has one, under the name the team knows them by. */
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
