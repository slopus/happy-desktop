import {
    happyAgentEntityTile,
    type HappyAgentQuest,
    type HappyAgentQuestsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { HappyAgentQuestView, SidebarItem, SidebarSection } from "happy-desktop-ui";

/*
 * A Happy Cloud server's own quests are tabs like its chats, Spaces and
 * channels: each one a row of the server-driven sidebar keyed `quest:<id>`,
 * the same key its layout keeps it under. Each is also a row of the Quests
 * section, `quest-row:<id>`, in the order the person arranged it on this
 * device. A Happy Agent's own projects are groups, whose rows the sidebar
 * keys by connection and group, so the two never meet.
 */

const TAB_PREFIX = "quest:";
const SECTION_ROW_PREFIX = "quest-row:";
export const QUESTS_SECTION = "quests";

export function questRowId(questId: string): `quest:${string}` {
    return `${TAB_PREFIX}${questId}`;
}

export function questSectionRowId(questId: string): string {
    return `${SECTION_ROW_PREFIX}${questId}`;
}

/** The quest a sidebar row opens, its tab's or its Quests section's; undefined for any other. */
export function questRowParse(rowId: string): string | undefined {
    if (rowId.startsWith(TAB_PREFIX)) return rowId.slice(TAB_PREFIX.length);
    if (rowId.startsWith(SECTION_ROW_PREFIX)) return rowId.slice(SECTION_ROW_PREFIX.length);
    return undefined;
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

/**
 * The Quests section: every quest, in the order the person arranged it
 * on this device, which they drag to change; nothing while the server's
 * `quests` flag is off. Rows from elsewhere cannot be dropped into it.
 */
export function questsSections(snapshot: HappyAgentQuestsSnapshot): SidebarSection[] {
    if (!snapshot.enabled) return [];
    return [
        {
            id: QUESTS_SECTION,
            label: t().app.quests.quests,
            acceptsDrops: false,
            items: snapshot.ordered.map(
                (quest): SidebarItem => ({
                    id: questSectionRowId(quest.id),
                    kind: "project",
                    label: quest.name,
                    ...faceOf(quest),
                    reorderable: true,
                }),
            ),
            ...(snapshot.error ? { error: snapshot.error.message } : {}),
        },
    ];
}

/** The row the new sidebar's Quests entry (`nav:quests`) heads its quests with. */
export const QUESTS_ENTRY_ROW = "quests-entry";

/**
 * The Quests entry of the new sidebar, where the server placed `nav:quests`:
 * a heading row with every quest nested under it, in the order the person
 * arranged it on this device, which they drag to change. Nothing while the
 * server's `quests` flag is off.
 */
export function questsEntryRows(snapshot: HappyAgentQuestsSnapshot): SidebarItem[] | undefined {
    if (!snapshot.enabled) return undefined;
    return [
        {
            id: QUESTS_ENTRY_ROW,
            kind: "project",
            label: t().app.quests.quests,
            icon: "folder",
            tint: "blue",
            reorderable: false,
        },
        ...snapshot.ordered.map(
            (quest): SidebarItem => ({
                id: questSectionRowId(quest.id),
                kind: "project",
                label: quest.name,
                ...faceOf(quest),
                depth: 1,
                reorderable: true,
            }),
        ),
    ];
}

/** One quest as its page draws it, with its owner under the name the team knows them by. */
export function questView(
    quest: HappyAgentQuest,
    ownerName: string | undefined,
): HappyAgentQuestView {
    const face = faceOf(quest);
    return {
        name: quest.name,
        ...(face.imageUrl === undefined ? {} : { imageUrl: face.imageUrl }),
        ...(face.imageTile === undefined ? {} : { imageTile: face.imageTile }),
        ...(ownerName === undefined
            ? {}
            : { owner: { userId: quest.ownerUserId, name: ownerName } }),
    };
}
