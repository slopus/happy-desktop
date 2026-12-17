import { useCallback, useState, useSyncExternalStore } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { escapeLayerRef } from "./escapeLayers";
import {
    REACTION_EMOJI_QUICK,
    reactionEmojiCatalog,
    type ReactionEmojiCatalog,
} from "./reactionEmoji";
import { WindowOverlay } from "./WindowOverlay";

export interface ReactionPickerProps {
    /** Where it was asked for, in viewport pixels: its top left, pushed back inside the window. */
    readonly x: number;
    readonly y: number;
    /** An emoji was chosen. The owner closes the picker; choosing does not close it by itself. */
    readonly onSelect: (emoji: string) => void;
    /** Dismissed without a choice: a click elsewhere or Escape. */
    readonly onClose: () => void;
}

/** How close to the window's edge the picker may sit before it is pushed back in. */
const VIEWPORT_MARGIN = 8;
const MAX_HEIGHT = 400;
const QUICK_ITEMS = REACTION_EMOJI_QUICK.map((emoji) => ({ id: emoji, char: emoji, name: emoji }));

// The catalog fills in the grid. Replacing the whole picker on arrival would
// discard the search selection or a quick button the reader has focused.
let loaded: ReactionEmojiCatalog | null | undefined;
function catalogSubscribe(notify: () => void) {
    let active = true;
    const settle = (catalog: ReactionEmojiCatalog | null) => {
        loaded = catalog;
        if (active) notify();
    };
    void reactionEmojiCatalog().then(settle, () => settle(null));
    return () => {
        active = false;
    };
}

/**
 * The emoji picker for reacting to a message, opened at a point as a context
 * menu is: controlled by its owner, hung off the window's overlay lane, and
 * measured on commit to stay inside the window. The catalog is read the first
 * time any picker opens; until then the quick reactions alone are offered.
 */
export function ReactionPicker(props: ReactionPickerProps) {
    const { x, y } = props;
    const [query, setQuery] = useState("");
    const catalog = useSyncExternalStore(catalogSubscribe, () => loaded);
    const placeRef = useCallback(
        (node: HTMLDivElement | null) => {
            if (!node) return;
            const bounds = node.getBoundingClientRect();
            const offsetX = bounds.left - x;
            const offsetY = bounds.top - y;
            // Reserve the full grid's space even while loading or filtering, so
            // the search field stays put when the results grow back.
            const place = () => {
                const left = Math.max(
                    VIEWPORT_MARGIN,
                    Math.min(x, window.innerWidth - bounds.width - VIEWPORT_MARGIN),
                );
                const top = Math.max(
                    VIEWPORT_MARGIN,
                    Math.min(y, window.innerHeight - MAX_HEIGHT - VIEWPORT_MARGIN),
                );
                node.style.left = `${String(left - offsetX)}px`;
                node.style.top = `${String(top - offsetY)}px`;
            };
            place();
            node.querySelector<HTMLInputElement>("input")?.focus();
            window.addEventListener("resize", place);
            return () => window.removeEventListener("resize", place);
        },
        [x, y],
    );
    return (
        <WindowOverlay>
            <button
                aria-label="Close emoji picker"
                className="happy-context-menu__backdrop"
                data-happy-desktop-ui="reaction-picker-backdrop"
                onClick={(event) => {
                    event.stopPropagation();
                    props.onClose();
                }}
                onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    props.onClose();
                }}
                ref={escapeLayerRef("menu", props.onClose)}
                tabIndex={-1}
                type="button"
            />
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events -- only keeps the picker's own clicks from reaching the row it opened over, through the portal */}
            <div
                aria-label="Add reaction"
                className="happy-reaction-picker"
                data-happy-desktop-ui="reaction-picker"
                onClick={(event) => event.stopPropagation()}
                ref={placeRef}
                role="dialog"
                style={{ left: x, top: y }}
            >
                <EmojiPicker
                    emoji={catalog ? [...catalog.search(query)] : []}
                    {...(!catalog && {
                        emptyLabel: catalog === null ? "Emoji unavailable" : "Loading emoji…",
                    })}
                    onQueryChange={setQuery}
                    onSelect={props.onSelect}
                    query={query}
                    recent={catalog ? [...REACTION_EMOJI_QUICK] : QUICK_ITEMS}
                    recentLabel="Quick reactions"
                    style={{
                        maxHeight: `min(${MAX_HEIGHT}px, calc(100vh - ${2 * VIEWPORT_MARGIN}px))`,
                    }}
                />
            </div>
        </WindowOverlay>
    );
}
