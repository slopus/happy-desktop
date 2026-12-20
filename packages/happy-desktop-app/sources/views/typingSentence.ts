import { t } from "happy-desktop-i18n";
import type { HappyAgentPerson } from "happy-desktop-state";

/*
 * Typing (docs/sidebar-folders-mentions-presence.md, 6): who else is writing
 * in a conversation now, said in one line over its composer.
 */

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
    const words = t().app.typing;
    const [first = "", second = "", third = ""] = names;
    if (names.length === 1) return words.one({ name: first });
    if (names.length === 2) return words.two({ first, second });
    if (names.length === 3) return words.three({ first, second, third });
    return words.more({ first, second, count: names.length - 2 });
}
