import type { HappyAgentPerson } from "happy-desktop-state";

/*
 * Typing (docs/sidebar-folders-mentions-presence.md, 6): who else is writing
 * in a conversation now, said in one line over its composer.
 */

/** "Alex", "Alex and Mia", "Alex, Mia and 2 others". */
function namesOf(names: readonly string[]): string {
    if (names.length <= 1) return names[0] ?? "";
    if (names.length === 2) return `${names[0]!} and ${names[1]!}`;
    if (names.length === 3) return `${names[0]!}, ${names[1]!} and ${names[2]!}`;
    return `${names[0]!}, ${names[1]!} and ${String(names.length - 2)} others`;
}

/**
 * "Mia is typing…", "Mia and Alex are typing…": everyone typing but the
 * reader, or `undefined` when nobody else is. A person whose name is not known
 * yet is asked for and left out until it is.
 */
export function typingSentence(
    typists: readonly string[],
    viewerId: string | undefined,
    person: (userId: string) => HappyAgentPerson | undefined,
    name: (userId: string) => string | undefined,
): string | undefined {
    const names = typists.flatMap((userId) => {
        if (userId === viewerId) return [];
        const known = person(userId);
        if (known?.self === true) return [];
        const shown = known?.name ?? name(userId);
        return shown === undefined ? [] : [shown];
    });
    if (names.length === 0) return undefined;
    return `${namesOf(names)} ${names.length === 1 ? "is" : "are"} typing…`;
}
