import { t } from "happy-desktop-i18n";
import { CommandPalette } from "../../CommandPalette";
import {
    CommandPaletteResults,
    type CommandPaletteResultsSection,
} from "../../CommandPaletteResults";
import { ModalOverlay } from "../../ModalOverlay";

export interface HappyMessagingForwardPickerProps {
    readonly query: string;
    /** The chats to choose from: the sidebar's own while nothing is typed, and what was found after. */
    readonly sections: readonly CommandPaletteResultsSection[];
    /** The highlighted row, counted across the sections. */
    readonly activeIndex: number;
    onQueryChange: (query: string) => void;
    onSelectionMove: (direction: 1 | -1) => void;
    onActiveIndexChange: (index: number) => void;
    /** A row was clicked, or Enter pressed on the highlighted one. */
    onChoose: (index: number) => void;
    onClose: () => void;
}

/**
 * Where a message is forwarded to: one list of the reader's own chats, each
 * with its last message, in the ⌘K palette's card. Choosing one is all it
 * asks; the message then waits over that chat's composer, so nothing is sent
 * from here.
 */
export function HappyMessagingForwardPicker(props: HappyMessagingForwardPickerProps) {
    const words = t().surfaces.messaging.forward;
    return (
        <ModalOverlay backdrop="soft" onDismiss={props.onClose} placement="top">
            <CommandPalette
                data-testid="happy-messaging-forward"
                onClose={props.onClose}
                onQueryChange={props.onQueryChange}
                onSelectionCommit={() => props.onChoose(props.activeIndex)}
                onSelectionMove={props.onSelectionMove}
                placeholder={words.search}
                query={props.query}
                title={words.title}
            >
                <CommandPaletteResults
                    activeIndex={props.activeIndex}
                    emptyLabel={words.none}
                    label={words.title}
                    lines="two"
                    onActiveIndexChange={props.onActiveIndexChange}
                    onSelect={(_id, index) => props.onChoose(index)}
                    sections={props.sections}
                />
            </CommandPalette>
        </ModalOverlay>
    );
}
