import { createContext, useContext, useState } from "react";

/** What the settings drawn below it are being searched for. */
export interface HappyAgentSettingSearch {
    /** The words as typed; blank shows every setting. */
    readonly query: string;
    /** The page's name, then the block's, around the settings below. */
    readonly sections: readonly string[];
}

/** Present around settings drawn in the list of all of them. */
export const HappyAgentSettingSearchContext = createContext<HappyAgentSettingSearch | undefined>(
    undefined,
);

/** Text as it is compared: without case, width variants, or accents. */
function folded(text: string): string {
    return text
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/gu, "")
        .toLocaleLowerCase();
}

/** Whether every word of `query` is somewhere in `texts`, as it always is for a blank one. */
export function happyAgentSettingMatches(
    query: string,
    texts: readonly (string | undefined)[],
): boolean {
    const text = folded(texts.filter((part) => part !== undefined).join("\n"));
    return folded(query)
        .split(/\s+/u)
        .every((word) => text.includes(word));
}

/**
 * Whether a setting is found: always outside a search, and in one when its
 * words, or the names of the sections it is in, match. One that matched stays
 * for as long as the query does, so changing a setting whose description says
 * its value never takes it from under the pointer.
 */
export function useHappyAgentSettingFound(texts: readonly (string | undefined)[]): boolean {
    const search = useContext(HappyAgentSettingSearchContext);
    const [heldQuery, setHeldQuery] = useState<string>();
    if (search === undefined || search.query === "" || heldQuery === search.query) return true;
    if (!happyAgentSettingMatches(search.query, [...search.sections, ...texts])) return false;
    setHeldQuery(search.query);
    return true;
}
