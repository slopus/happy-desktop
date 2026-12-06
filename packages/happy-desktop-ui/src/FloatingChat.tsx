import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";

export type FloatingChatProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Whose chat this is, for a screen reader: "Chat with Happy". */
    label: string;
    /**
     * The chat's composer, usually a `ConversationDock` with
     * `placement="floating"`. It is the card's lower edge in both states and
     * never moves between them.
     */
    composer: ReactNode;
    /**
     * The chat's last messages, usually a `ConversationView` without a dock.
     * Mounted in both states so opening the card shows it where it was left;
     * it is drawn only while `expanded`.
     */
    transcript?: ReactNode;
    /** Shows the transcript above the composer. */
    expanded?: boolean;
};

/**
 * C-379 FloatingChat — a chat floated over the bottom of whatever a pane
 * shows, for a task whose main content is a document or an artifact.
 *
 * Folded, it is the composer alone on a card. Opened, the card grows upward
 * from the composer to show the chat's last messages; its lower edge and the
 * composer in it hold still, so the control that opened it is still under the
 * pointer to close it. The card never takes room from the pane: its owner
 * lays it over the pane's bottom (`TaskLayout`'s `floating`).
 */
export function FloatingChat(props: FloatingChatProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "composer",
        "expanded",
        "label",
        "style",
        "transcript",
    ]);
    return (
        <section
            {...rest}
            aria-label={local.label}
            className={["happy-floating-chat", local.className].filter(Boolean).join(" ")}
            data-expanded={local.expanded ? "" : undefined}
            data-happy-desktop-ui="floating-chat"
            style={local.style}
        >
            {local.transcript === undefined ? null : (
                <div
                    className="happy-floating-chat__transcript"
                    data-happy-desktop-ui="floating-chat-transcript"
                    hidden={!local.expanded}
                >
                    {local.transcript}
                </div>
            )}
            <div
                className="happy-floating-chat__composer"
                data-happy-desktop-ui="floating-chat-composer"
            >
                {local.composer}
            </div>
        </section>
    );
}
