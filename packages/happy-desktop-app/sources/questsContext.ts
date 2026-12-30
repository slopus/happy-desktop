import { createContext } from "react";

/**
 * The quests of the Happy Cloud server on screen, while its `quests` flag
 * is on: what a `happy://quests/<id>` link in its conversations reads as,
 * and how it opens. Absent elsewhere, where such a link stays inert.
 */
export interface QuestReferences {
    readonly names: ReadonlyMap<string, string>;
    readonly open: (questId: string) => void;
}

export const QuestsContext = createContext<QuestReferences | undefined>(undefined);
