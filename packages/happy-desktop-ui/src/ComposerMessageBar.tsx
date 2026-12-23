import type { HappyMessagingForwardedMessage } from "happy-desktop-state";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { MessageQuoteContent } from "./Message";
import type { MessageReferences } from "./messageReferences";
import type { HappyMessagingMediaSource } from "./pages/messaging/HappyMessagingAttachments";
import {
    messagingMessageExcerpt,
    messagingMessageThumbnail,
} from "./pages/messaging/messagingConversation";

export interface ComposerMessageBarProps {
    readonly kind: "reply" | "forward";
    /** "Replying to Ada", "Forwarding from Ada". */
    readonly label: string;
    readonly message: Parameters<typeof messagingMessageExcerpt>[0];
    readonly closeLabel: string;
    readonly onClose: (() => void) | undefined;
    /** What the links in its words read as. */
    readonly references: MessageReferences;
    /** Where its files are read. */
    readonly source: HappyMessagingMediaSource | undefined;
}

/** The message a draft carries with it, over the composer until it is sent or put away. */
export function ComposerMessageBar(props: ComposerMessageBarProps) {
    return (
        <div
            className="happy-composer-message"
            data-happy-desktop-ui="composer-message"
            data-kind={props.kind}
            data-testid={
                props.kind === "reply" ? "happy-messaging-replying" : "happy-messaging-forwarding"
            }
        >
            <span className="happy-composer-message__mark">
                <Icon name={props.kind} size={16} />
            </span>
            <MessageQuoteContent
                author={props.label}
                excerpt={messagingMessageExcerpt(props.message, props.references)}
                thumbnail={messagingMessageThumbnail(props.message, props.source)}
            />
            <Button
                aria-label={props.closeLabel}
                icon="close"
                iconOnly
                onClick={props.onClose}
                size="small"
                variant="ghost"
            />
        </div>
    );
}
