import { t } from "happy-desktop-i18n";
import type { HappyAgentSticker, HappyAgentStickerPack } from "happy-desktop-state";
import { Suspense, use, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { EmojiPicker } from "./EmojiPicker";
import { Icon } from "./Icon";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { REACTION_EMOJI_QUICK, reactionEmojiCatalog } from "./reactionEmoji";
import { SegmentedControl } from "./SegmentedControl";
import { STICKER_CELL, StickerArt, StickerCell, stickerPictureOf } from "./Sticker";
import { stickersFind } from "./stickerSearch";
import { TextField } from "./TextField";

export type EmojiStickerTab = "emoji" | "stickers";

/** The stickers a composer offers, and how one is sent. */
export interface ComposerStickers {
    readonly packs: readonly HappyAgentStickerPack[];
    readonly recent: readonly HappyAgentSticker[];
    readonly serverRecent: readonly HappyAgentSticker[];
    /** The first read has not answered yet: nothing is said of what there is. */
    readonly loading?: boolean;
    /** The tab the picker opens on, which the owner remembers. */
    readonly tab: EmojiStickerTab;
    readonly onTabChange: (tab: EmojiStickerTab) => void;
    /** Sends one at once. Absent while nothing can be sent as a sticker, such as editing a message: only emoji are offered. */
    readonly onSend?: ((sticker: HappyAgentSticker) => void) | undefined;
    /** Who makes and adds stickers, by its current name, and how to open its conversation. */
    readonly assistant?: { readonly name: string; readonly onOpen: () => void };
}

/** Columns of emoji and of stickers: ten 36px cells and five 72px ones fill the same 360px. */
const EMOJI_COLUMNS = 10;
const STICKER_COLUMNS = 5;
const LABEL_HEIGHT = 28;
/** Rows drawn past either edge of what is on screen. */
const OVERSCAN = 2;
/** What is on screen before anything is scrolled: the rows drawn, and the one whose section is marked. */
const VISIBLE_TOP = { first: 0, last: 8, marked: 0 };

type StickerRow =
    | { readonly kind: "label"; readonly section: string; readonly label: string }
    | {
          readonly kind: "stickers";
          readonly section: string;
          readonly stickers: readonly HappyAgentSticker[];
      };

interface StickerSection {
    readonly id: string;
    readonly label: string;
    readonly icon: "recent" | "server" | HappyAgentSticker;
    readonly stickers: readonly HappyAgentSticker[];
}

/** What was sent last, as it was when the panel opened. */
interface StickerRecents {
    readonly recent: readonly HappyAgentSticker[];
    readonly serverRecent: readonly HappyAgentSticker[];
}

const rowHeight = (row: StickerRow): number => (row.kind === "label" ? LABEL_HEIGHT : STICKER_CELL);

function sectionsOf(stickers: ComposerStickers): readonly StickerSection[] {
    const words = t().conversation.stickers;
    return [
        ...(stickers.recent.length === 0
            ? []
            : [
                  {
                      id: "recent",
                      label: words.recent,
                      icon: "recent" as const,
                      stickers: stickers.recent,
                  },
              ]),
        ...(stickers.serverRecent.length === 0
            ? []
            : [
                  {
                      id: "server",
                      label: words.server,
                      icon: "server" as const,
                      stickers: stickers.serverRecent,
                  },
              ]),
        ...stickers.packs.flatMap((pack) => {
            const icon = pack.stickers[0];
            return icon === undefined
                ? []
                : [{ id: `pack:${pack.id}`, label: pack.title, icon, stickers: pack.stickers }];
        }),
    ];
}

function rowsOf(
    section: string,
    label: string | undefined,
    stickers: readonly HappyAgentSticker[],
): readonly StickerRow[] {
    const rows: StickerRow[] = label === undefined ? [] : [{ kind: "label", section, label }];
    for (let index = 0; index < stickers.length; index += STICKER_COLUMNS)
        rows.push({
            kind: "stickers",
            section,
            stickers: stickers.slice(index, index + STICKER_COLUMNS),
        });
    return rows;
}

/** Where each row starts, and how tall they are together. */
function topsOf(rows: readonly StickerRow[]): {
    readonly tops: readonly number[];
    readonly height: number;
} {
    const tops: number[] = [];
    let height = 0;
    for (const row of rows) {
        tops.push(height);
        height += rowHeight(row);
    }
    return { tops, height };
}

export interface EmojiStickerPickerProps {
    readonly stickers: ComposerStickers;
    /** An emoji was chosen, for the draft. */
    readonly onEmojiSelect: (emoji: string) => void;
    /** A sticker was chosen and is on its way. */
    readonly onSent?: () => void;
}

/**
 * C-420 EmojiStickerPicker: the composer's one panel for both, emoji for the
 * draft and stickers sent at a tap. It keeps its size whichever it shows.
 */
export function EmojiStickerPicker(props: EmojiStickerPickerProps) {
    const { stickers } = props;
    const words = t().conversation.stickers;
    const tab = stickers.onSend === undefined ? "emoji" : stickers.tab;
    return (
        <div className="happy-emoji-sticker-picker" data-happy-desktop-ui="emoji-sticker-picker">
            {stickers.onSend === undefined ? null : (
                <SegmentedControl
                    aria-label={words.choose}
                    fullWidth
                    onChange={(value) => stickers.onTabChange(value as EmojiStickerTab)}
                    segments={[
                        { value: "emoji", label: words.emojiTab },
                        { value: "stickers", label: words.stickersTab },
                    ]}
                    size="small"
                    value={tab}
                />
            )}
            {tab === "emoji" ? (
                <Suspense
                    fallback={
                        <EmojiPicker
                            columns={EMOJI_COLUMNS}
                            emoji={REACTION_EMOJI_QUICK.map((emoji) => ({
                                id: emoji,
                                char: emoji,
                                name: emoji,
                            }))}
                            onSelect={props.onEmojiSelect}
                        />
                    }
                >
                    <EmojiTab onSelect={props.onEmojiSelect} />
                </Suspense>
            ) : (
                <StickersTab
                    onSelect={(sticker) => {
                        stickers.onSend?.(sticker);
                        props.onSent?.();
                    }}
                    stickers={stickers}
                />
            )}
        </div>
    );
}

/** Focuses the tab's search field as it arrives, so typing searches at once. */
function searchFocus(node: HTMLElement | null): void {
    node?.querySelector<HTMLInputElement>("input")?.focus();
}

function EmojiTab(props: { readonly onSelect: (emoji: string) => void }) {
    const catalog = use(reactionEmojiCatalog());
    const [query, setQuery] = useState("");
    return (
        <div className="happy-emoji-sticker-picker__emoji" ref={searchFocus}>
            <EmojiPicker
                columns={EMOJI_COLUMNS}
                emoji={[...catalog.search(query)]}
                onQueryChange={setQuery}
                onSelect={props.onSelect}
                query={query}
            />
        </div>
    );
}

function StickersTab(props: {
    readonly onSelect: (sticker: HappyAgentSticker) => void;
    readonly stickers: ComposerStickers;
}) {
    const { stickers } = props;
    const words = t().conversation.stickers;
    const [query, setQuery] = useState("");
    /* The rows on screen, by index: only these are drawn, however many packs
       there are. Every row's height is known, so the bar never lies. */
    const [visible, setVisible] = useState(VISIBLE_TOP);
    /* The section its icon jumped to, and where that scrolled: it stays marked
       until the list is scrolled from there, however little of it could move. */
    const [jumped, setJumped] = useState<{ readonly section: string; readonly top: number }>();
    const viewport = useRef<HTMLDivElement | null>(null);
    const strip = useRef<HTMLDivElement | null>(null);
    /* What others send while it is open would push everything under the pointer
       down: the last used stay as they were, less what can no longer be sent. */
    const [opened, setOpened] = useState<StickerRecents>();
    if (opened === undefined && !stickers.loading)
        setOpened({ recent: stickers.recent, serverRecent: stickers.serverRecent });
    const still = (
        held: readonly HappyAgentSticker[] | undefined,
        now: readonly HappyAgentSticker[],
    ) => held?.filter((sticker) => now.some((other) => other.id === sticker.id)) ?? now;
    const sections = sectionsOf({
        ...stickers,
        recent: still(opened?.recent, stickers.recent),
        serverRecent: still(opened?.serverRecent, stickers.serverRecent),
    });
    const searching = query.trim().length > 0;
    const sectionRows = sections.flatMap((section) =>
        rowsOf(section.id, section.label, section.stickers),
    );
    const rows = searching
        ? rowsOf("search", undefined, stickersFind(stickers.packs, query))
        : sectionRows;
    const { tops, height } = topsOf(rows);
    const first = Math.max(0, Math.min(visible.first, rows.length - 1) - OVERSCAN);
    const last = Math.min(rows.length, visible.last + OVERSCAN + 1);
    /* What is found is of no one section. */
    const active = searching
        ? undefined
        : jumped && sections.some((section) => section.id === jumped.section)
          ? jumped.section
          : rows[Math.min(visible.marked, rows.length - 1)]?.section;
    /* No packs of the reader's own: who makes them says so at the end. */
    const assistant =
        searching || stickers.loading || stickers.packs.some((pack) => pack.kind === "personal")
            ? undefined
            : stickers.assistant;
    const visibleRead = (node: HTMLElement) => {
        // A row counts as first once most of it is there, so a jump lands on its own section.
        const top = node.scrollTop + LABEL_HEIGHT / 2;
        const bottom = node.scrollTop + node.clientHeight;
        // Sections that can never reach the top are marked over the last
        // screenful, where the line they are read at runs on to the bottom.
        const end = node.scrollHeight - node.clientHeight;
        const from = Math.max(0, end - node.clientHeight);
        const run = end > from ? Math.max(0, (node.scrollTop - from) / (end - from)) : 0;
        const line = top + run * (node.clientHeight - LABEL_HEIGHT / 2);
        let firstRow = 0;
        let lastRow = 0;
        let marked = 0;
        tops.forEach((start, index) => {
            if (start <= top) firstRow = index;
            if (start <= line) marked = index;
            if (start < bottom) lastRow = index;
        });
        setVisible((held) =>
            held.first === firstRow && held.last === lastRow && held.marked === marked
                ? held
                : { first: firstRow, last: lastRow, marked },
        );
        if (jumped && jumped.top === node.scrollTop) return;
        setJumped(undefined);
        const section = rows[marked]?.section;
        if (section === undefined || section === active) return;
        // The strip follows, moving no more than it takes to show the icon.
        const icons = strip.current;
        const icon = icons?.querySelector<HTMLElement>(`[data-section="${CSS.escape(section)}"]`);
        if (!icons || !icon) return;
        const start = icon.offsetLeft - icons.offsetLeft;
        if (start < icons.scrollLeft) icons.scrollLeft = start;
        else if (start + icon.offsetWidth > icons.scrollLeft + icons.clientWidth)
            icons.scrollLeft = start + icon.offsetWidth - icons.clientWidth;
    };
    return (
        <div
            className="happy-sticker-picker"
            data-happy-desktop-ui="sticker-picker"
            ref={searchFocus}
        >
            <TextField
                fullWidth
                leadingIcon="search"
                onValueChange={(value) => {
                    setQuery(value);
                    if (viewport.current) viewport.current.scrollTop = 0;
                    setVisible(VISIBLE_TOP);
                    setJumped(undefined);
                }}
                placeholder={words.search}
                size="small"
                type="search"
                value={query}
            />
            {/* There while the first read is on its way and while searching too,
                so the stickers under it never move. */}
            <div className="happy-sticker-picker__packs">
                <div className="happy-sticker-picker__strip" ref={strip}>
                    {sections.map((section) => (
                        <button
                            aria-label={section.label}
                            aria-pressed={section.id === active}
                            className="happy-sticker-picker__pack"
                            data-section={section.id}
                            key={section.id}
                            onClick={() => {
                                const index = sectionRows.findIndex(
                                    (row) => row.section === section.id,
                                );
                                // A pack is gone to in the whole list, so a search ends.
                                if (searching) flushSync(() => setQuery(""));
                                const node = viewport.current;
                                if (!node) return;
                                node.scrollTop = topsOf(sectionRows).tops[index] ?? 0;
                                // Read back: near the end it stops short.
                                setJumped({ section: section.id, top: node.scrollTop });
                            }}
                            title={section.label}
                            type="button"
                        >
                            {section.icon === "recent" ? (
                                <Ionicon name="time-outline" size={20} />
                            ) : section.icon === "server" ? (
                                <Ionicon name="people-outline" size={20} />
                            ) : (
                                <StickerArt picture={stickerPictureOf(section.icon)} size={24} />
                            )}
                        </button>
                    ))}
                </div>
            </div>
            <div
                className="happy-sticker-picker__viewport"
                data-happy-desktop-ui="sticker-picker-viewport"
                onScroll={(event) => visibleRead(event.currentTarget)}
                ref={viewport}
            >
                {rows.length === 0 ? (
                    // A server with no stickers yet says only who makes them.
                    assistant || stickers.loading ? null : (
                        <div className="happy-sticker-picker__empty">{words.empty}</div>
                    )
                ) : (
                    <>
                        <div
                            aria-hidden="true"
                            className="happy-sticker-picker__space"
                            style={{ height: `${String(tops[first] ?? 0)}px` }}
                        />
                        {rows.slice(first, last).map((row, offset) => {
                            const index = first + offset;
                            return row.kind === "label" ? (
                                <div
                                    className="happy-sticker-picker__label"
                                    key={`${row.section}:label`}
                                >
                                    {row.label}
                                </div>
                            ) : (
                                <div
                                    className="happy-sticker-picker__row"
                                    // A row has no identity but its place under its section's label.
                                    key={`${row.section}:${String((tops[index] ?? 0) - (tops[rows.findIndex((candidate) => candidate.section === row.section)] ?? 0))}`}
                                >
                                    {row.stickers.map((sticker) => (
                                        <StickerCell
                                            key={sticker.id}
                                            onSelect={() => props.onSelect(sticker)}
                                            picture={stickerPictureOf(sticker)}
                                        />
                                    ))}
                                </div>
                            );
                        })}
                        <div
                            aria-hidden="true"
                            className="happy-sticker-picker__space"
                            style={{ height: `${String(height - (tops[last] ?? height))}px` }}
                        />
                    </>
                )}
                {assistant ? (
                    <button
                        className="happy-sticker-picker__assistant"
                        data-happy-desktop-ui="sticker-picker-assistant"
                        onClick={assistant.onOpen}
                        type="button"
                    >
                        <span>{words.ask({ name: assistant.name })}</span>
                        <Icon name="chevron-right" size={14} />
                    </button>
                ) : null}
            </div>
        </div>
    );
}

/** How many stickers are offered for an emoji before the row scrolls. */
const SUGGESTIONS_MAX = 20;

/**
 * The stickers that stand for the one emoji the draft is, over the composer.
 * Nothing when there are none.
 */
export function StickerSuggestions(props: {
    readonly emoji: string;
    readonly onSelect: (sticker: HappyAgentSticker) => void;
    readonly found: readonly HappyAgentSticker[];
}) {
    return (
        <div
            aria-label={t().conversation.stickers.suggestions({ emoji: props.emoji })}
            className="happy-sticker-suggestions"
            data-happy-desktop-ui="sticker-suggestions"
            role="group"
        >
            {props.found.slice(0, SUGGESTIONS_MAX).map((sticker) => (
                <StickerCell
                    key={sticker.id}
                    onSelect={() => props.onSelect(sticker)}
                    picture={stickerPictureOf(sticker)}
                />
            ))}
        </div>
    );
}
