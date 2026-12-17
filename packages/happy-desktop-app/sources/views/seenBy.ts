import type { HappyAgentPerson, HappySeenRead } from "happy-desktop-state";
import type { MessageReader } from "happy-desktop-ui";

/*
 * "Seen by" (docs/sidebar-folders-mentions-presence.md, 5): who else has read
 * a conversation, as faces on the message each read up to, and how long ago
 * they were last here.
 */

/** The read marks a conversation shows, by the message each stands on. */
export type SeenReadMarks = ReadonlyMap<
    string,
    { readonly readers: readonly MessageReader[]; readonly label: string }
>;

const MARKS_NONE: SeenReadMarks = new Map();

/** How long ago, as the mark's tooltip says it: "just now", "5 min ago", "3 h ago", "Dec 12". */
export function seenAgo(at: number, now: number): string {
    const minutes = Math.floor((now - at) / 60_000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${String(minutes)} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${String(hours)} h ago`;
    return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "Alex", "Alex and Mia", "Alex, Mia and 2 others". */
export function namesOf(names: readonly string[]): string {
    if (names.length <= 1) return names[0] ?? "";
    if (names.length === 2) return `${names[0]!} and ${names[1]!}`;
    if (names.length === 3) return `${names[0]!}, ${names[1]!} and ${names[2]!}`;
    return `${names[0]!}, ${names[1]!} and ${String(names.length - 2)} others`;
}

/**
 * Everyone but the reader who has read the conversation, grouped by the
 * message they read up to, the one here last first; each group's label says
 * who and when the newest of them was here. A person whose name is not known
 * yet is asked for and left out until it is.
 */
export function seenReadMarks(
    reads: readonly HappySeenRead[],
    viewerId: string | undefined,
    person: (userId: string) => HappyAgentPerson | undefined,
    name: (userId: string) => string | undefined,
    now: number,
): SeenReadMarks {
    const groups = new Map<string, { readers: MessageReader[]; names: string[]; at: number }>();
    for (const read of reads) {
        if (read.userId === viewerId || read.readMessageId === null) continue;
        const known = person(read.userId);
        if (known?.self === true) continue;
        const shown = known?.name ?? name(read.userId);
        if (shown === undefined) continue;
        let group = groups.get(read.readMessageId);
        if (group === undefined)
            groups.set(read.readMessageId, (group = { readers: [], names: [], at: 0 }));
        group.readers.push({
            id: read.userId,
            name: shown,
            ...(known?.imageUrl === undefined ? {} : { imageUrl: known.imageUrl }),
        });
        group.names.push(shown);
        group.at = Math.max(group.at, read.seenAt ?? read.readAt ?? 0);
    }
    if (groups.size === 0) return MARKS_NONE;
    return new Map(
        [...groups].map(([messageId, group]) => [
            messageId,
            {
                readers: group.readers,
                label: `Seen by ${namesOf(group.names)} · ${seenAgo(group.at, now)}`,
            },
        ]),
    );
}
