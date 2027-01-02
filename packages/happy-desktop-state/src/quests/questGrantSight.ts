import type { QuestGrants } from "./questNodeTypes.js";

let turn = 0;
/** When a read began or was answered, among all of them. */
export const questReadTurn = (): number => (turn += 1);

/** What one list said last: a node's own grants, or all of the quest's under "". */
interface Said {
    readonly named: ReadonlySet<string>;
    readonly hidden: number;
    readonly began: number;
    readonly ended: number;
}

/** A change of a grant, for as long as nobody knows that it is over. */
export interface QuestGrantSightChange {
    readonly agentId: string;
    readonly nodeId: string;
    readonly kind: "give" | "take";
}

/**
 * Which agents of one quest the server stopped naming to the reader. Several
 * lists name them, each read on its own, so one of them may still name an
 * agent another one has left out since. From then on nothing names it that was
 * not asked for after that: where nobody can say which of two is newer, less is
 * shown. Each list is read again then, which settles it.
 */
export interface QuestGrantSight {
    /** Whether its name and ID are not the reader's to see. */
    lost(agentId: string): boolean;
    /** These grants as they may be shown: those of an agent that was lost since are only counted. */
    seen(grants: QuestGrants, began: number): QuestGrants;
    /** What a list of grants said; `source` is the node it is of, or "" for the quest's whole list. */
    grantsRead(source: string, grants: QuestGrants, began: number): void;
    /** What the list of who is in the quest said. */
    membersRead(agentIds: ReadonlySet<string>, began: number): void;
    /** The changes there are now. */
    changesSet(changes: readonly QuestGrantSightChange[]): void;
    subscribe(listener: () => void): () => void;
    /** The quest is not the reader's any more. */
    clear(): void;
}

export function questGrantSightCreate(): QuestGrantSight {
    /** When the list that leaves it out was answered. */
    const lost = new Map<string, number>();
    const said = new Map<string, Said>();
    const listeners = new Set<() => void>();
    let members: { readonly named: ReadonlySet<string>; readonly began: number } | undefined;
    let changes: readonly QuestGrantSightChange[] = [];
    const tell = (): void => {
        for (const listener of [...listeners]) listener();
    };
    const lose = (agentIds: Iterable<string>, ended: number): boolean => {
        let changed = false;
        for (const id of agentIds) {
            const later =
                (members?.named.has(id) && members.began > ended) ||
                [...said.values()].some((one) => one.named.has(id) && one.began > ended);
            if (later) continue;
            changed ||= !lost.has(id);
            lost.set(id, Math.max(ended, lost.get(id) ?? 0));
        }
        return changed;
    };
    const find = (agentIds: Iterable<string>, began: number): boolean => {
        let changed = false;
        for (const id of agentIds)
            if ((lost.get(id) ?? Infinity) < began) changed = lost.delete(id) || changed;
        return changed;
    };
    /**
     * The agents of changes that one list leaves out, and may only hide. One taken
     * back was listed, so any hidden one may be it: as many hidden as before says
     * nothing, as one may end while another is hidden. One being given is not
     * listed yet, and is meant only where more are hidden than before.
     */
    const hiding = (source: string, { hidden, named }: Said, more: boolean): readonly string[] =>
        changes.flatMap(({ agentId, kind, nodeId }) =>
            hidden > 0 &&
            (source === "" || source === nodeId) &&
            !named.has(agentId) &&
            (more || kind === "take")
                ? [agentId]
                : [],
        );
    return {
        lost: (agentId) => lost.has(agentId),
        seen(grants, began) {
            const given = grants.given.filter(
                ({ agent }) => (lost.get(agent.agentId) ?? 0) <= began,
            );
            return given.length === grants.given.length
                ? grants
                : { given, hidden: grants.hidden + grants.given.length - given.length };
        },
        grantsRead(source, { given, hidden }, began) {
            const last = said.get(source);
            if (last && last.began > began) return;
            const named = new Set(given.map(({ agent }) => agent.agentId));
            const now: Said = { named, hidden, began, ended: questReadTurn() };
            said.set(source, now);
            const more = last !== undefined && hidden > last.hidden;
            const gone = [
                ...(more ? [...last.named].filter((id) => !named.has(id)) : []),
                ...hiding(source, now, more),
            ];
            // None is hidden in all of the quest: what was left out is over.
            const found = find(source === "" && hidden === 0 ? [...lost.keys()] : named, began);
            if (lose(gone, now.ended) || found) tell();
        },
        membersRead(named, began) {
            const last = members;
            if (last && last.began > began) return;
            members = { named, began };
            const found = find(named, began);
            const gone = last ? [...last.named].filter((id) => !named.has(id)) : [];
            if (lose(gone, questReadTurn()) || found) tell();
        },
        changesSet(next) {
            changes = next;
            // What was listed before may have left out the agent of a new one already.
            let changed = false;
            for (const [source, now] of said)
                changed = lose(hiding(source, now, false), now.ended) || changed;
            if (changed) tell();
        },
        clear() {
            lost.clear();
            said.clear();
            members = undefined;
            changes = [];
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
