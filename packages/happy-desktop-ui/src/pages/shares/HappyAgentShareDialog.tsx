import { t } from "happy-desktop-i18n";
import { CommandPalette } from "../../CommandPalette";
import {
    CommandPaletteResults,
    type CommandPaletteResultsSection,
} from "../../CommandPaletteResults";
import { Button } from "../../Button";
import { ModalOverlay } from "../../ModalOverlay";

export interface HappyAgentShareDialogProps {
    /** What is being shared, as its title says it; a message being forwarded is not named. */
    readonly title: string;
    /** Choosing a chat attaches the message there instead of writing a link to it. */
    readonly forward?: true;
    readonly query: string;
    /** The chats to send it to: the reader's own while nothing is typed, and what was found after. */
    readonly sections: readonly CommandPaletteResultsSection[];
    /** The highlighted row, counted across the sections. */
    readonly activeIndex: number;
    /** The link was just copied: the button says so for a moment. */
    readonly copied: boolean;
    /** Puts the link on the clipboard; the link itself is never shown. Absent, there is none. */
    onCopy?: () => void;
    onQueryChange: (query: string) => void;
    onSelectionMove: (direction: 1 | -1) => void;
    onActiveIndexChange: (index: number) => void;
    /** A row was clicked, or Enter pressed on the highlighted one. */
    onChoose: (index: number) => void;
    onClose: () => void;
}

/**
 * Share, wherever it is offered: Copy link, then one list of chats to send
 * the thing to, people, channels, tasks, bots, and automata, the reader's
 * pinned and recent ones first. Choosing one opens that chat with the link
 * written at the end of its draft, for the reader to send; forwarding opens it
 * with the message attached over its composer. Nothing is sent from here.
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
                    props.forward
                        ? words.forwardMessage
                        : props.title
                          ? words.shareNamed({ title: props.title })
                          : t().common.action.share
                }
                {...(props.onCopy
                    ? {
                          titleAction: (
                              <Button
                                  data-testid="happy-agent-share-copy"
                                  icon={props.copied ? "check" : "link"}
                                  onClick={props.onCopy}
                                  size="small"
                                  variant="secondary"
                              >
                                  {props.copied
                                      ? t().common.state.copied
                                      : t().common.action.copyLink}
                              </Button>
                          ),
                      }
                    : {})}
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
