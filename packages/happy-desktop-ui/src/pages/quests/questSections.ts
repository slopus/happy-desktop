import type { QuestNodeKind, QuestSection } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** The parts a kind of node has, in the order they are listed. A task has nothing under it to work by. */
const SECTIONS: Record<QuestNodeKind, readonly QuestSection[]> = {
    quest: ["overview", "missions", "feed", "artifacts", "board", "workflow", "view"],
    mission: ["overview", "tasks", "feed", "artifacts", "board", "workflow", "view"],
    task: ["overview", "feed", "artifacts", "board"],
};

export const questSectionsOf = (kind: QuestNodeKind): readonly QuestSection[] => SECTIONS[kind];

/** The part to show: the one asked for where the node has it, else its overview. */
export const questSectionOf = (kind: QuestNodeKind, section: QuestSection): QuestSection =>
    SECTIONS[kind].includes(section) ? section : "overview";

export function questSectionLabel(section: QuestSection): string {
    const words = t().quests;
    switch (section) {
        case "missions":
            return words.kinds({ kind: "mission" });
        case "tasks":
            return words.kinds({ kind: "task" });
        default:
            return words.modal[section];
    }
}
