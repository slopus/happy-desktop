import { t } from "happy-desktop-i18n";
import { type CSSProperties, useCallback, useRef, useState } from "react";
import { Avatar, type AvatarProps } from "./Avatar";
import { Button } from "./Button";
import { EntityEmoji, EntityIconImage, type EntityIconTile } from "./EntityIconImage";
import { escapeLayerRef } from "./escapeLayers";
import { fixedBlockMeasure } from "./fixedBlock";
import { popoverFocusFirst, popoverTabHold } from "./PopoverButton";
import { SegmentedControl } from "./SegmentedControl";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";
import { WindowCover } from "./WindowOverlay";

/** One icon of a grid, as the server draws it: tinted in the colour being picked, or full-colour. */
export interface EntityIconPickerTile {
    readonly name: string;
    readonly url: string;
    /** The same icon in its colour's dark tone, drawn in a dark appearance where the server has one. */
    readonly darkUrl?: string;
    /** A full-colour icon's section, named over it; absent, it joins one unnamed section. */
    readonly section?: string;
}

/** One emoji of the catalog, drawn as text in the platform's emoji font. */
export interface EntityIconPickerEmoji {
    readonly emoji: string;
    readonly name: string;
    /** Its section: smileys, people, animals, food, travel, activities, objects, symbols or flags. */
    readonly category: string;
    readonly keywords: readonly string[];
}

/** An entity's face as `Avatar` draws it. */
export type EntityIconPickerFace = Partial<
    Pick<
        AvatarProps,
        | "grayscale"
        | "icon"
        | "imageTile"
        | "imageUrl"
        | "initials"
        | "placeholderSeed"
        | "tint"
        | "tone"
        | "type"
    >
>;

/**
 * The tabs, by the kind each puts on: `art`, the full-colour icons shown as
 * "Icons"; `icons`, the tinted ones with their colours, shown as "Minimal";
 * and `emoji`.
 */
export type EntityIconPickerTab = "icons" | "art" | "emoji";

export interface EntityIconPickerProps {
    /** What the task, Space, channel or bot is called now. */
    readonly title: string;
    /**
     * Renames it, on Enter or as the picker closes, when the name was changed.
     * Absent, the name is shown and cannot be changed here.
     */
    readonly onTitleCommit?: (title: string) => void;
    /**
     * Leaves the name and the face beside it out, for an owner that draws both
     * next to what opened the picker, such as a settings dialog.
     */
    readonly iconAlone?: boolean;
    /**
     * What it wears now, beside its name, exactly as its row draws it: its
     * picture or icon, else its placeholder, its owner's face or its mark.
     * Its initial stands in only when nothing is given.
     */
    readonly face?: EntityIconPickerFace;
    /**
     * The tabs its server offers for it, in order; none leaves just the name
     * and a picture. A single tab is shown without the switch.
     */
    readonly tabs: readonly EntityIconPickerTab[];
    readonly tab: EntityIconPickerTab;
    readonly onTabChoose: (tab: EntityIconPickerTab) => void;
    /** The server's tinted icons, each drawn in `color`. */
    readonly tiles: readonly EntityIconPickerTile[];
    /** The server's full-colour icons. */
    readonly art: readonly EntityIconPickerTile[];
    /** The server's emoji, in its order and sections. */
    readonly emoji: readonly EntityIconPickerEmoji[];
    /** What it wears, or what was last picked here, ringed in its tab. */
    readonly chosen?:
        | { readonly kind: "icon"; readonly name: string }
        | { readonly kind: "art"; readonly name: string }
        | { readonly kind: "emoji"; readonly emoji: string };
    /** Whether the catalog has been read; the tabs' room is kept either way. */
    readonly catalog: "loading" | "ready" | "failed";
    /** The server's colours, lower-case `#rrggbb`. */
    readonly colors: readonly string[];
    /** Each colour's dark tone by index, which a dark appearance draws; empty from an older server. */
    readonly darkColors: readonly string[];
    readonly color: string;
    /** Whether it wears a picture of any kind, so Remove is offered. */
    readonly removable: boolean;
    /**
     * Where the picker hangs from, in window coordinates; it is moved in to
     * stay inside the window. Absent, it is drawn in place, as the blueprint does.
     */
    readonly at?: { readonly x: number; readonly y: number };
    readonly onIconChoose: (name: string) => void;
    readonly onArtChoose: (name: string) => void;
    readonly onEmojiChoose: (emoji: string) => void;
    readonly onColorChoose: (color: string) => void;
    /** Picks a picture of its own instead. */
    readonly onUpload: () => void;
    readonly onRemove: () => void;
    /** A press outside it or Escape: it should go. */
    readonly onClose: () => void;
    readonly "data-testid"?: string;
}

/** Tiles to a row: the grid's width is eight 32 px tiles with 4 px between. */
const COLUMNS = 8;
const TILE = 32;
const GAP = 4;
/**
 * The tabs' room, the same on every tab so nothing under it moves: the colour
 * row (16 px label, 6 px, 20 px swatches) and 12 px to seven rows of tiles.
 */
const BODY = 16 + 6 + 20 + 12 + 7 * TILE + 6 * GAP;
/** The emoji list's height: the room under the 28 px search field and its 8 px gap. */
const EMOJI_VIEW = BODY - 28 - 8;
/** Clear space kept between the picker and the window's edges. */
const EDGE = 8;

/**
 * C-422 EntityIconPicker — the name and picture of a task, a Happy Space, a
 * channel or a bot, picked in place: its name with its picture beside it, then
 * a tab for each kind of icon its server keeps — tinted icons under a row of
 * colours, full-colour icons, and emoji with a search — with Upload image under
 * the name and Remove icon at the bottom. In a dark appearance the colours and tinted icons are
 * drawn in their dark tones where the server has them. Picking is reported at
 * once and nothing here pretends it has been applied: the owner's update
 * redraws it.
 */
export function EntityIconPicker(props: EntityIconPickerProps) {
    const [draft, setDraft] = useState(props.title);
    // What was last sent, so closing after Enter does not rename twice.
    const committed = useRef(props.title);

    const titleCommit = (): void => {
        const name = draft.trim();
        if (!props.onTitleCommit || name === "" || name === committed.current.trim()) return;
        committed.current = name;
        props.onTitleCommit(name);
    };
    const close = (): void => {
        titleCommit();
        props.onClose();
    };

    // What had the focus when it was asked for, which gets it back.
    const [opener] = useState(() => document.activeElement);
    const x = props.at?.x ?? 0;
    const y = props.at?.y ?? 0;
    /**
     * Places the floating picker inside the window before it is painted, and
     * again when it or the window changes size. It takes the focus once it can
     * be seen, and hands it back as it goes.
     */
    const layerRef = useCallback(
        (node: HTMLDivElement | null): (() => void) | undefined => {
            if (node === null) return undefined;
            const place = (): void => {
                const bounds = node.getBoundingClientRect();
                const left = Math.max(EDGE, Math.min(x, window.innerWidth - bounds.width - EDGE));
                const top = Math.max(EDGE, Math.min(y, window.innerHeight - bounds.height - EDGE));
                // The lane it hangs on may be laid out against less than the window.
                const block = fixedBlockMeasure(node.parentElement ?? node);
                node.style.left = `${left - block.left}px`;
                node.style.top = `${top - block.top}px`;
            };
            place();
            node.style.visibility = "visible";
            // The name, or with the icon alone the tab shown: never Upload image
            // while there is anything else, as Enter would leave the picker.
            if (!node.contains(document.activeElement)) {
                const first = node.querySelector<HTMLElement>('input, button[aria-pressed="true"]');
                if (first) first.focus();
                else popoverFocusFirst(node);
            }
            const observer = new ResizeObserver(place);
            observer.observe(node);
            window.addEventListener("resize", place);
            return () => {
                observer.disconnect();
                window.removeEventListener("resize", place);
                const focused = document.activeElement;
                if (
                    opener instanceof HTMLElement &&
                    opener.isConnected &&
                    (focused === null || focused === document.body || node.contains(focused))
                )
                    opener.focus();
            };
        },
        [opener, x, y],
    );

    const words = t().app.iconPicker;
    const card = (
        <div
            aria-label={words.title}
            className="happy-entity-icon-picker"
            data-happy-desktop-ui="entity-icon-picker"
            data-testid={props["data-testid"]}
            role="dialog"
        >
            {props.iconAlone ? null : (
                <div className="happy-entity-icon-picker__header">
                    <Avatar
                        initials={props.title.slice(0, 1).toUpperCase()}
                        type="agent"
                        {...props.face}
                        className="happy-entity-icon-picker__current"
                        size="sm"
                    />
                    <TextField
                        aria-label={words.name}
                        className="happy-entity-icon-picker__title"
                        fullWidth
                        onSubmit={titleCommit}
                        onValueChange={setDraft}
                        readOnly={props.onTitleCommit === undefined}
                        size="small"
                        value={draft}
                    />
                </div>
            )}
            <Button
                data-happy-desktop-ui="entity-icon-picker-upload"
                fullWidth
                icon="image"
                onClick={() => {
                    titleCommit();
                    props.onUpload();
                }}
                size="small"
                variant="secondary"
            >
                {words.upload}
            </Button>
            {props.tabs.length > 1 ? (
                <SegmentedControl
                    aria-label={words.title}
                    fullWidth
                    onChange={(value) => {
                        const tab = props.tabs.find((candidate) => candidate === value);
                        if (tab) props.onTabChoose(tab);
                    }}
                    segments={props.tabs.map((tab) => ({ value: tab, label: tabLabel(tab) }))}
                    size="small"
                    value={props.tab}
                />
            ) : null}
            {props.tabs.length > 0 ? (
                <div
                    className="happy-entity-icon-picker__body"
                    data-tab={props.tab}
                    style={{ height: BODY }}
                >
                    {props.catalog !== "ready" ? (
                        <span
                            className="happy-entity-icon-picker__status"
                            data-happy-desktop-ui="entity-icon-picker-grid"
                        >
                            {props.catalog === "loading" ? <Spinner /> : words.loadFailed}
                        </span>
                    ) : props.tab === "icons" ? (
                        <>
                            <EntityIconPickerSwatches
                                chosen={props.color}
                                colors={props.colors}
                                darkColors={props.darkColors}
                                label={words.color}
                                onChoose={props.onColorChoose}
                            />
                            <EntityIconPickerGrid
                                chosen={
                                    props.chosen?.kind === "icon" ? props.chosen.name : undefined
                                }
                                label={words.minimal}
                                onChoose={props.onIconChoose}
                                tiles={props.tiles}
                            />
                        </>
                    ) : props.tab === "art" ? (
                        <EntityIconPickerArt
                            art={props.art}
                            chosen={props.chosen?.kind === "art" ? props.chosen.name : undefined}
                            onChoose={props.onArtChoose}
                        />
                    ) : (
                        <EntityIconPickerEmoji
                            chosen={props.chosen?.kind === "emoji" ? props.chosen.emoji : undefined}
                            emoji={props.emoji}
                            onChoose={props.onEmojiChoose}
                        />
                    )}
                </div>
            ) : null}
            {props.removable ? (
                <div className="happy-entity-icon-picker__footer">
                    <Button
                        onClick={() => {
                            titleCommit();
                            props.onRemove();
                        }}
                        size="small"
                        variant="ghost"
                    >
                        {words.remove}
                    </Button>
                </div>
            ) : null}
        </div>
    );
    if (props.at === undefined) return card;
    return (
        // Beside the dialogs, on their own lane and after them, so that it is over
        // the one that opened it.
        <WindowCover>
            <button
                aria-label={t().common.action.close}
                className="happy-entity-icon-picker-backdrop"
                data-happy-desktop-ui="entity-icon-picker-backdrop"
                onClick={close}
                onContextMenu={(event) => {
                    event.preventDefault();
                    close();
                }}
                ref={escapeLayerRef("menu", close)}
                tabIndex={-1}
                type="button"
            />
            <div
                className="happy-entity-icon-picker-layer"
                data-happy-desktop-ui="entity-icon-picker-layer"
                onKeyDown={popoverTabHold}
                ref={layerRef}
            >
                {card}
            </div>
        </WindowCover>
    );
}

function tabLabel(tab: EntityIconPickerTab): string {
    const words = t().app.iconPicker;
    return tab === "icons" ? words.minimal : tab === "art" ? words.icons : words.emoji;
}

/**
 * The full-colour icons, under their sections' names as the emoji are under
 * their categories; all in one unnamed section while the server gives none.
 */
function EntityIconPickerArt(props: {
    readonly art: readonly EntityIconPickerTile[];
    readonly chosen: string | undefined;
    readonly onChoose: (name: string) => void;
}) {
    const words = t().app.iconPicker;
    const sections: { readonly name: string | undefined; tiles: EntityIconPickerTile[] }[] = [];
    for (const tile of props.art) {
        const last = sections[sections.length - 1];
        if (last !== undefined && last.name === tile.section) last.tiles.push(tile);
        else sections.push({ name: tile.section, tiles: [tile] });
    }
    return (
        <div
            aria-label={words.icons}
            className="happy-entity-icon-picker__emoji"
            data-happy-desktop-ui="entity-icon-picker-art"
            role="listbox"
        >
            {sections.map((section, index) => (
                <div
                    className="happy-entity-icon-picker__section"
                    key={section.name ?? `section:${index}`}
                >
                    {section.name === undefined ? null : (
                        <span className="happy-entity-icon-picker__category">{section.name}</span>
                    )}
                    <span className="happy-entity-icon-picker__section-tiles">
                        {section.tiles.map((tile) => (
                            <button
                                aria-label={tile.name}
                                aria-selected={tile.name === props.chosen}
                                className="happy-entity-icon-picker__tile"
                                data-happy-desktop-ui="entity-icon-picker-tile"
                                data-selected={tile.name === props.chosen ? "" : undefined}
                                key={tile.name}
                                onClick={() => props.onChoose(tile.name)}
                                role="option"
                                title={tile.name}
                                type="button"
                            >
                                <EntityIconImage cssPixels={TILE} url={tile.url} />
                            </button>
                        ))}
                    </span>
                </div>
            ))}
        </div>
    );
}

/** A grid of the server's icons, scrolled when there are more than its room holds. */
function EntityIconPickerGrid(props: {
    readonly label: string;
    readonly tiles: readonly EntityIconPickerTile[];
    readonly chosen: string | undefined;
    readonly onChoose: (name: string) => void;
}) {
    return (
        <div
            aria-label={props.label}
            className="happy-entity-icon-picker__grid"
            data-happy-desktop-ui="entity-icon-picker-grid"
            role="listbox"
        >
            {props.tiles.map((tile) => (
                <button
                    aria-label={tile.name}
                    aria-selected={tile.name === props.chosen}
                    className="happy-entity-icon-picker__tile"
                    data-happy-desktop-ui="entity-icon-picker-tile"
                    data-selected={tile.name === props.chosen ? "" : undefined}
                    key={tile.name}
                    onClick={() => props.onChoose(tile.name)}
                    role="option"
                    title={tile.name}
                    type="button"
                >
                    <EntityIconImage cssPixels={TILE} darkUrl={tile.darkUrl} url={tile.url} />
                </button>
            ))}
        </div>
    );
}

/** One line of the emoji list: a category's name, or up to a row of its emoji. */
type EmojiLine =
    | { readonly kind: "label"; readonly key: string; readonly label: string }
    | {
          readonly kind: "row";
          readonly key: string;
          readonly emoji: readonly EntityIconPickerEmoji[];
      };

const EMOJI_LABEL = 24;
const EMOJI_ROW = TILE + GAP;
/** Lines drawn beyond each edge of the view, so a fast scroll does not show blanks. */
const EMOJI_OVERSCAN = 4;

/**
 * The server's emoji, searched by name and keyword and listed under their
 * categories. Only the lines in view are drawn: the list is about two
 * thousand long.
 */
function EntityIconPickerEmoji(props: {
    readonly emoji: readonly EntityIconPickerEmoji[];
    readonly chosen: string | undefined;
    readonly onChoose: (emoji: string) => void;
}) {
    const words = t().app.iconPicker;
    const [query, setQuery] = useState("");
    const [scrollTop, setScrollTop] = useState(0);
    const needle = query.trim().toLowerCase();
    const shown =
        needle === ""
            ? props.emoji
            : props.emoji.filter(
                  (entry) =>
                      entry.name.toLowerCase().includes(needle) ||
                      entry.keywords.some((keyword) => keyword.toLowerCase().includes(needle)),
              );
    const lines: EmojiLine[] = [];
    let category: string | undefined;
    let row: EntityIconPickerEmoji[] = [];
    const rowEnd = (): void => {
        if (row.length > 0)
            lines.push({ kind: "row", key: `${category}:${lines.length}`, emoji: row });
        row = [];
    };
    for (const entry of shown) {
        if (entry.category !== category) {
            rowEnd();
            category = entry.category;
            lines.push({ kind: "label", key: `label:${category}`, label: categoryLabel(category) });
        }
        row.push(entry);
        if (row.length === COLUMNS) rowEnd();
    }
    rowEnd();
    const heightOf = (line: EmojiLine): number => (line.kind === "label" ? EMOJI_LABEL : EMOJI_ROW);
    const total = lines.reduce((sum, line) => sum + heightOf(line), 0);
    // The lines in view, with a few beyond each edge.
    let top = 0;
    let first = 0;
    while (first < lines.length && top + heightOf(lines[first]!) < scrollTop) {
        top += heightOf(lines[first]!);
        first += 1;
    }
    const start = Math.max(0, first - EMOJI_OVERSCAN);
    const before = lines.slice(0, start).reduce((sum, line) => sum + heightOf(line), 0);
    let end = first;
    for (let shownTo = top; end < lines.length && shownTo < scrollTop + EMOJI_VIEW; end += 1)
        shownTo += heightOf(lines[end]!);
    end = Math.min(lines.length, end + EMOJI_OVERSCAN);
    const drawn = lines.slice(start, end);
    const after = total - before - drawn.reduce((sum, line) => sum + heightOf(line), 0);
    return (
        <>
            <TextField
                aria-label={words.emojiSearch}
                fullWidth
                leadingIcon="search"
                onValueChange={(value) => {
                    setQuery(value);
                    setScrollTop(0);
                }}
                placeholder={words.emojiSearch}
                size="small"
                value={query}
            />
            <div
                aria-label={words.emoji}
                className="happy-entity-icon-picker__emoji"
                data-happy-desktop-ui="entity-icon-picker-emoji"
                key={needle}
                onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                role="listbox"
            >
                {lines.length === 0 ? (
                    <span className="happy-entity-icon-picker__status">{words.emojiNone}</span>
                ) : (
                    <>
                        <span style={{ flex: "none", height: before }} />
                        {drawn.map((line) =>
                            line.kind === "label" ? (
                                <span className="happy-entity-icon-picker__category" key={line.key}>
                                    {line.label}
                                </span>
                            ) : (
                                <span
                                    className="happy-entity-icon-picker__emoji-row"
                                    key={line.key}
                                >
                                    {line.emoji.map((entry) => (
                                        <button
                                            aria-label={entry.name}
                                            aria-selected={entry.emoji === props.chosen}
                                            className="happy-entity-icon-picker__tile"
                                            data-happy-desktop-ui="entity-icon-picker-tile"
                                            data-selected={
                                                entry.emoji === props.chosen ? "" : undefined
                                            }
                                            key={entry.emoji}
                                            onClick={() => props.onChoose(entry.emoji)}
                                            role="option"
                                            title={entry.name}
                                            type="button"
                                        >
                                            <EntityEmoji cssPixels={TILE} emoji={entry.emoji} />
                                        </button>
                                    ))}
                                </span>
                            ),
                        )}
                        <span style={{ flex: "none", height: after }} />
                    </>
                )}
            </div>
        </>
    );
}

function categoryLabel(category: string): string {
    const words = t().app.iconPicker.categories;
    switch (category) {
        case "smileys":
            return words.smileys;
        case "people":
            return words.people;
        case "animals":
            return words.animals;
        case "food":
            return words.food;
        case "travel":
            return words.travel;
        case "activities":
            return words.activities;
        case "objects":
            return words.objects;
        case "symbols":
            return words.symbols;
        case "flags":
            return words.flags;
        default:
            return category;
    }
}

function EntityIconPickerSwatches(props: {
    readonly label: string;
    readonly colors: readonly string[];
    /** Each colour's dark tone, by index, drawn in a dark appearance; empty from an older server. */
    readonly darkColors: readonly string[];
    readonly chosen: string;
    readonly onChoose: (color: string) => void;
}) {
    return (
        <div
            className="happy-entity-icon-picker__colors"
            role="radiogroup"
            aria-label={props.label}
        >
            <span className="happy-entity-icon-picker__colors-label">{props.label}</span>
            <span className="happy-entity-icon-picker__swatches">
                {props.colors.map((color, index) => (
                    <button
                        aria-checked={color === props.chosen}
                        aria-label={color}
                        className="happy-entity-icon-picker__swatch"
                        data-happy-desktop-ui="entity-icon-picker-swatch"
                        data-selected={color === props.chosen ? "" : undefined}
                        key={color}
                        onClick={() => props.onChoose(color)}
                        role="radio"
                        // The colours are the server's data, not colours of the design.
                        style={
                            {
                                "--happy-avatar-icon-color": color,
                                "--happy-avatar-icon-color-dark": props.darkColors[index] ?? color,
                            } as CSSProperties
                        }
                        title={color}
                        type="button"
                    />
                ))}
            </span>
        </div>
    );
}
