import { Suspense, use, useCallback, useState } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { escapeLayerRef } from "./escapeLayers";
import { REACTION_EMOJI_QUICK, reactionEmojiCatalog } from "./reactionEmoji";
import { WindowOverlay } from "./WindowOverlay";

export interface ReactionPickerProps {
    /** Where it was asked for, in viewport pixels: its top left, pushed back inside the window. */
    readonly x: number;
    readonly y: number;
    /** An emoji was chosen. The owner closes the picker; choosing does not close it by itself. */
    readonly onSelect: (emoji: string) => void;
    /** Dismissed without a choice: a click elsewhere or Escape. */
    readonly onClose: () => void;
    /** What the picker is for, said to assistive technology. Defaults to adding a reaction. */
    readonly label?: string;
}

/** How close to the window's edge the picker may sit before it is pushed back in. */
const VIEWPORT_MARGIN = 8;

/**
 * The emoji picker for reacting to a message, opened at a point as a context
 * menu is: controlled by its owner, hung off the window's overlay lane, and
 * measured on commit to stay inside the window. The catalog is read the first
 * time any picker opens; until then the quick reactions alone are offered, in
 * a card already the catalog's size, so it stays where it was placed.
 */
export function ReactionPicker(props: ReactionPickerProps) {
    const { x, y } = props;
    const placeRef = useCallback(
        (node: HTMLDivElement | null): void => {
            if (!node) return;
            const bounds = node.getBoundingClientRect();
            const offsetX = bounds.left - x;
            const offsetY = bounds.top - y;
            const left = Math.max(
                VIEWPORT_MARGIN,
                Math.min(x, window.innerWidth - bounds.width - VIEWPORT_MARGIN),
            );
            const top = Math.max(
                VIEWPORT_MARGIN,
                Math.min(y, window.innerHeight - bounds.height - VIEWPORT_MARGIN),
            );
            node.style.left = `${String(left - offsetX)}px`;
            node.style.top = `${String(top - offsetY)}px`;
            node.querySelector<HTMLInputElement>("input")?.focus();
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
                aria-label={props.label ?? "Add reaction"}
                className="happy-reaction-picker"
                data-happy-desktop-ui="reaction-picker"
                onClick={(event) => event.stopPropagation()}
                ref={placeRef}
                role="dialog"
                style={{ left: x, top: y }}
            >
                <Suspense fallback={<ReactionPickerQuick onSelect={props.onSelect} />}>
                    <ReactionPickerCatalog onSelect={props.onSelect} />
                </Suspense>
            </div>
        </WindowOverlay>
    );
}

function ReactionPickerQuick(props: { readonly onSelect: (emoji: string) => void }) {
    return (
        <EmojiPicker
            emoji={REACTION_EMOJI_QUICK.map((emoji) => ({ id: emoji, char: emoji, name: emoji }))}
            onSelect={props.onSelect}
        />
    );
}

function ReactionPickerCatalog(props: { readonly onSelect: (emoji: string) => void }) {
    const catalog = use(reactionEmojiCatalog());
    const [query, setQuery] = useState("");
    return (
        // The search field arrives with the catalog, which may be after the picker opened.
        <div
            className="happy-reaction-picker__catalog"
            ref={(node) => node?.querySelector<HTMLInputElement>("input")?.focus()}
        >
            <EmojiPicker
                emoji={[...catalog.search(query)]}
                onQueryChange={setQuery}
                onSelect={props.onSelect}
                query={query}
                recent={[...REACTION_EMOJI_QUICK]}
                recentLabel="Quick reactions"
            />
        </div>
    );
}
