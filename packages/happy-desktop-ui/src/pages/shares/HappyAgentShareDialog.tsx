import { t } from "happy-desktop-i18n";
import { CommandPalette } from "../../CommandPalette";
import {
    CommandPaletteResults,
    type CommandPaletteResultsSection,
} from "../../CommandPaletteResults";
import { ModalOverlay } from "../../ModalOverlay";

export interface HappyAgentShareDialogProps {
    /** What is being shared, as its title says it. */
    readonly title: string;
    readonly query: string;
    /** The chats to send it to: the reader's own while nothing is typed, and what was found after. */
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
 * Send to…, from any Share menu: one list of chats to send the thing to,
 * people, channels, tasks, bots, and automata, the reader's recent ones first.
 * Choosing one opens that chat with the link written at the end of its draft,
 * for the reader to send; nothing is sent from here.
 */
export function HappyAgentShareDialog(props: HappyAgentShareDialogProps) {
    const words = t().content.shares;
    return (
        <ModalOverlay backdrop="soft" onDismiss={props.onClose} placement="top">
            <CommandPalette
                data-testid="happy-agent-share"
                onClose={props.onClose}
                onQueryChange={props.onQueryChange}
                onSelectionCommit={() => props.onChoose(props.activeIndex)}
                onSelectionMove={props.onSelectionMove}
                placeholder={words.sendTo}
                query={props.query}
                title={
                    props.title ? words.shareNamed({ title: props.title }) : t().common.action.share
                }
            >
                <CommandPaletteResults
                    activeIndex={props.activeIndex}
                    data-testid="happy-agent-share-destinations"
                    emptyLabel={t().surfaces.messaging.forward.none}
                    label={words.sendTo}
                    lines="two"
                    onActiveIndexChange={props.onActiveIndexChange}
                    onSelect={(_id, index) => props.onChoose(index)}
                    sections={props.sections}
                />
            </CommandPalette>
        </ModalOverlay>
    );
}
