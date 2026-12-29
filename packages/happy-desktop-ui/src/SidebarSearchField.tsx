import { type KeyboardEvent as ReactKeyboardEvent, type Ref } from "react";
import { KeyCap } from "./Badge";
import { Icon } from "./Icon";
import type { CommandShortcut } from "./keyboardShortcut";
import type { SidebarItem } from "./Sidebar";

export interface SidebarSearchFieldConfig {
    readonly placeholder: string;
    /** Focuses the field from anywhere in the window. Leave it out while another control owns the chord. */
    readonly shortcut?: CommandShortcut;
    /** The chord's caps drawn in the field even while it is bound elsewhere. */
    readonly shortcutCaps?: string;
    /** Rows the sidebar does not draw that a search may still find, such as entries taken out of it. */
    readonly extraItems?: readonly SidebarItem[];
    /** The last result: the same words searched through everything the window can find. */
    readonly onSearchEverywhere?: (query: string) => void;
    /**
     * Makes the field the window's own search rather than a filter over the
     * sidebar: a click or the chord calls this, and nothing is typed here.
     */
    readonly onOpen?: () => void;
}

export interface SidebarSearchFieldProps {
    readonly placeholder: string;
    readonly shortcutCaps?: string;
    readonly value: string;
    readonly onChange: (value: string) => void;
    readonly onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
    /** The highlighted result, so a screen reader follows the arrows. */
    readonly activeDescendant?: string;
    /** The list of results the arrows move through; absent where the field has none of its own. */
    readonly resultsId?: string;
    /** Takes focus as it is drawn. */
    readonly autoFocus?: boolean;
    /** What it searches is the page open beside it, as the sidebar's active row is. */
    readonly active?: boolean;
    readonly inputRef?: Ref<HTMLInputElement>;
}

/**
 * The sidebar's search, drawn as a field at its top the way Arc draws its
 * address bar: a rounded, full-width box with a placeholder and the chord that
 * focuses it. What it finds is the sidebar's own business; this only edits.
 */
export function SidebarSearchField({ inputRef, ...props }: SidebarSearchFieldProps) {
    const listed = props.resultsId !== undefined;
    return (
        <label
            className="happy-sidebar-search"
            data-active={props.active ? "" : undefined}
            data-happy-desktop-ui="sidebar-search-field"
        >
            <Icon className="happy-sidebar-search__icon" name="search" size={16} />
            <input
                aria-activedescendant={props.activeDescendant}
                aria-autocomplete={listed ? "list" : undefined}
                aria-controls={props.resultsId}
                aria-expanded={listed ? props.value !== "" : undefined}
                aria-label={props.placeholder}
                autoComplete="off"
                autoFocus={props.autoFocus}
                className="happy-sidebar-search__input"
                data-happy-desktop-ui="sidebar-search-input"
                onChange={(event) => props.onChange(event.currentTarget.value)}
                onKeyDown={props.onKeyDown}
                placeholder={props.placeholder}
                ref={inputRef}
                role={listed ? "combobox" : "searchbox"}
                spellCheck={false}
                type="text"
                value={props.value}
            />
            {props.shortcutCaps && props.value === "" ? (
                <KeyCap
                    className="happy-sidebar-search__shortcut"
                    decorative
                    keys={props.shortcutCaps}
                />
            ) : null}
        </label>
    );
}

/**
 * The same field as a button that opens the window's search, for a sidebar
 * whose search always looks everywhere.
 */
export function SidebarSearchLauncher(props: {
    readonly placeholder: string;
    readonly shortcutCaps?: string;
    readonly onOpen: () => void;
}) {
    return (
        <button
            className="happy-sidebar-search"
            data-happy-desktop-ui="sidebar-search-field"
            data-launcher=""
            onClick={props.onOpen}
            type="button"
        >
            <Icon className="happy-sidebar-search__icon" name="search" size={16} />
            <span className="happy-sidebar-search__placeholder">{props.placeholder}</span>
            {props.shortcutCaps ? (
                <KeyCap
                    className="happy-sidebar-search__shortcut"
                    decorative
                    keys={props.shortcutCaps}
                />
            ) : null}
        </button>
    );
}

/** Whether a row is something a search can open: not a heading, a separator or an action. */
function searchable(item: SidebarItem): boolean {
    return item.kind !== "section" && item.kind !== "separator" && item.kind !== "action";
}

/**
 * The rows matching a query, each once, in the order the sidebar draws them:
 * those whose name starts with the query first, then those with a word that
 * does, then those that only contain it.
 */
export function sidebarSearchResults(
    pools: readonly (readonly SidebarItem[])[],
    query: string,
): SidebarItem[] {
    const needle = query.trim().toLocaleLowerCase();
    if (needle === "") return [];
    const seen = new Set<string>();
    const ranked: { item: SidebarItem; rank: number; order: number }[] = [];
    for (const pool of pools)
        for (const item of pool) {
            if (seen.has(item.id) || !searchable(item)) continue;
            const label = item.label.toLocaleLowerCase();
            const at = label.indexOf(needle);
            if (at < 0) continue;
            seen.add(item.id);
            const rank = at === 0 ? 0 : /[\s\-_#@/.]/u.test(label[at - 1]!) ? 1 : 2;
            ranked.push({ item: { ...item, depth: 0 }, rank, order: ranked.length });
        }
    return ranked
        .sort((left, right) => left.rank - right.rank || left.order - right.order)
        .map((entry) => entry.item);
}
