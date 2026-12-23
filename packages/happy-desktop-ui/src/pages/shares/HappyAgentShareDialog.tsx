import type { HappyAgentShareKind } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { CommandPalette } from "../../CommandPalette";
import {
    CommandPaletteResults,
    type CommandPaletteResultsSection,
} from "../../CommandPaletteResults";
import { CopyButton } from "../../CopyButton";
import { Icon, type IconName } from "../../Icon";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";

/** The glyph each kind of thing is drawn with, beside its link. */
const KIND_ICONS: Record<HappyAgentShareKind, IconName> = {
    agent: "agents",
    automaton: "zap",
    space: "space",
    channel: "hash",
    surface: "list",
    user: "users",
    artifact: "spark",
    message: "chat",
    file: "doc",
    settings: "settings",
    page: "link",
};

export interface HappyAgentShareDialogProps {
    /** What is being shared, as its title says it. */
    readonly title: string;
    /** What kind of thing it is, for the glyph beside its link. */
    readonly kind: HappyAgentShareKind;
    /** The link Copy link copies and a chat's draft is given. */
    readonly link: string;
    readonly query: string;
    /** The chats to send it to: the reader's own while nothing is typed, and what was found after. */
    readonly sections: readonly CommandPaletteResultsSection[];
    /** The highlighted row, counted across the sections. */
    readonly activeIndex: number;
    onCopy: () => void;
    onQueryChange: (query: string) => void;
    onSelectionMove: (direction: 1 | -1) => void;
    onActiveIndexChange: (index: number) => void;
    /** A row was clicked, or Enter pressed on the highlighted one. */
    onChoose: (index: number) => void;
    onClose: () => void;
}

/**
 * The one Share sheet: anything a person can open in Happy is shared here.
 * Its link is at the top to copy; under it, one list of chats to send it to:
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
                <div className="happy-agent-share__link" data-happy-desktop-ui="share-link">
                    <span className="happy-agent-share__glyph">
                        <Icon name={KIND_ICONS[props.kind]} size={16} />
                    </span>
                    <TextField
                        aria-label={words.linkLabel}
                        fullWidth
                        readOnly
                        size="small"
                        value={props.link}
                    />
                    <CopyButton
                        caption={t().common.action.copyLink}
                        copiedCaption={t().common.state.copied}
                        data-testid="happy-agent-share-copy"
                        label={t().common.action.copyLink}
                        onCopy={props.onCopy}
                        text={props.link}
                    />
                </div>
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
