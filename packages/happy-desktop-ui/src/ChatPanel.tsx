import { useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import type { ComposerSnapshot, HappyAgentAttachmentCompression } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar, type AvatarProps } from "./Avatar";
import { Button } from "./Button";
import type { ComposerAttachmentsOrigin } from "./Composer";
import { ComposerAttachmentPreviews } from "./ComposerAttachmentPreviews";
import { attachmentPreviewsOf } from "./ConversationDock";
import { ConversationView, type ConversationViewProps } from "./ConversationView";
import { Icon } from "./Icon";

/** How tall the exchange grows before it scrolls. */
const EXCHANGE_MAX_HEIGHT = 440;
/** The tallest window the panel is given. */
const PANEL_MAX_HEIGHT = 720;
/** The line above the exchange, drawn inside its box. */
const EXCHANGE_BORDER = 1;

export type ChatPanelProps = {
    /** The face the server gives the bot. */
    avatar: Pick<AvatarProps, "imageTheme" | "imageUrl" | "initials" | "placeholderSeed">;
    className?: string;
    /** The draft; it never lives in this component. */
    composer: ComposerSnapshot;
    attachmentCompressions?: ReadonlyMap<string, HappyAgentAttachmentCompression>;
    "data-testid"?: string;
    /** The conversation takes no message at all. */
    disabled?: boolean;
    /** The transcript below the card; absent, the panel is the card alone. */
    exchange?: Omit<ConversationViewProps, "className" | "dock" | "onContentHeightChange">;
    /** One row under the exchange for what is answered or opened in the full conversation. */
    elsewhere?: { readonly label: string; readonly action: string };
    name: string;
    /** Lines under the input: why it is held, or why the last message was not sent. */
    notice?: readonly string[];
    onAttachmentRemove: (attachmentId: string) => void;
    onAttachmentsSelect: (files: File[], origin: ComposerAttachmentsOrigin) => void;
    onFocusChange?: (focused: boolean) => void;
    /** Told the height the panel's content wants, whatever height it has; read once, at mount. */
    onHeightChange?: (height: number) => void;
    /** Opens the full conversation, from the face, the name, or the row under the exchange. */
    onOpen: () => void;
    onSend: () => void;
    /** Stops the reply; given while it may be stopped. */
    onStop?: () => void;
    onValueChange: (value: string) => void;
    placeholder: string;
    running?: boolean;
    /** Keeps the draft editable while nothing can be sent. */
    submitDisabled?: boolean;
};

/**
 * C-423 ChatPanel — one bot's chat as a small card that floats over other
 * apps: its face, its name, and a one-line input. Sending opens the exchange
 * below the card, which never moves; the panel asks its window for the height
 * it wants. It paints a tint rather than a surface, so the window's own
 * material shows through.
 */
export function ChatPanel(props: ChatPanelProps) {
    const { composer } = props;
    const fileInput = useRef<HTMLInputElement>(null);
    const [{ cardRef, elsewhereRef, exchangeRef, part }] = useState(() =>
        panelHeightCreate(props.onHeightChange),
    );
    const attachments = attachmentPreviewsOf(composer, props.attachmentCompressions);
    const running = props.running === true && props.onStop !== undefined;
    const sendable =
        !props.disabled &&
        !props.submitDisabled &&
        composer.submission.status !== "pending" &&
        (composer.text.trim().length > 0 || composer.attachments.length > 0);
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        // Enter and Escape belong to an input method while it composes.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") {
            event.preventDefault();
            if (sendable && !event.repeat) props.onSend();
        } else if (event.key === "Escape" && running) {
            event.preventDefault();
            props.onStop?.();
        }
    };
    const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
        const files = Array.from(event.clipboardData.files);
        const text = event.clipboardData.getData("text/plain");
        if (files.length > 0) {
            if (text === "") event.preventDefault();
            props.onAttachmentsSelect(files, "pasted");
            return;
        }
        if (!/[\r\n]/u.test(text)) return;
        // One line holds no breaks, and the browser would join the words around them.
        event.preventDefault();
        document.execCommand("insertText", false, text.trim().replace(/\s*[\r\n]+\s*/gu, " "));
    };
    const onFilesPicked = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        if (files.length > 0) props.onAttachmentsSelect(files, "picked");
    };
    return (
        <section
            aria-label={props.name}
            className={["happy-chat-panel", props.className].filter(Boolean).join(" ")}
            data-expanded={props.exchange ? "" : undefined}
            data-happy-desktop-ui="chat-panel"
            data-testid={props["data-testid"]}
        >
            <div className="happy-chat-panel__card" ref={cardRef}>
                <button
                    aria-label={t().conversation.chatPanel.open({ name: props.name })}
                    className="happy-chat-panel__identity"
                    data-happy-desktop-ui="chat-panel-identity"
                    onClick={props.onOpen}
                    type="button"
                >
                    <Avatar
                        {...props.avatar}
                        size="lg"
                        // A picture is round, as in the sidebar; Happy's mark reaches its corners.
                        type={
                            props.avatar.imageUrl || props.avatar.placeholderSeed
                                ? "human"
                                : "agent"
                        }
                    />
                    <span className="happy-chat-panel__name">{props.name}</span>
                </button>
                <div className="happy-chat-panel__field" data-happy-desktop-ui="chat-panel-field">
                    <Button
                        aria-label={t().conversation.composer.attachFile}
                        className="happy-chat-panel__attach"
                        disabled={props.disabled}
                        icon="plus"
                        iconOnly
                        onClick={() => fileInput.current?.click()}
                        size="small"
                        variant="ghost"
                    />
                    <input
                        aria-label={props.placeholder}
                        autoComplete="off"
                        autoFocus
                        className="happy-chat-panel__input"
                        data-happy-desktop-ui="chat-panel-input"
                        disabled={props.disabled}
                        // One control per draft, which takes the cursor as it comes.
                        key={composer.scopeId}
                        onBlur={() => props.onFocusChange?.(false)}
                        onChange={(event) => props.onValueChange(event.currentTarget.value)}
                        onFocus={() => props.onFocusChange?.(true)}
                        onKeyDown={onKeyDown}
                        onPaste={onPaste}
                        placeholder={props.placeholder}
                        type="text"
                        value={composer.text}
                    />
                    {running ? (
                        <Button
                            aria-label={t().conversation.composer.stopAgent}
                            className="happy-chat-panel__send happy-chat-panel__stop"
                            icon="stop"
                            iconOnly
                            onClick={props.onStop}
                            size="small"
                            variant="primary"
                        />
                    ) : (
                        <Button
                            aria-label={t().conversation.composer.send}
                            className="happy-chat-panel__send"
                            disabled={!sendable}
                            icon="arrow-up"
                            iconOnly
                            onClick={props.onSend}
                            size="small"
                            variant="primary"
                        />
                    )}
                    <input
                        aria-hidden="true"
                        hidden
                        multiple
                        onChange={onFilesPicked}
                        ref={fileInput}
                        tabIndex={-1}
                        type="file"
                    />
                </div>
                {attachments.length > 0 ? (
                    <ComposerAttachmentPreviews
                        className="happy-chat-panel__attachments"
                        items={attachments}
                        onRemove={props.onAttachmentRemove}
                    />
                ) : null}
                {props.notice?.map((line) => (
                    <p className="happy-chat-panel__notice" key={line} role="status">
                        {line}
                    </p>
                ))}
            </div>
            {props.exchange ? (
                <div className="happy-chat-panel__exchange" ref={exchangeRef}>
                    <ConversationView
                        {...props.exchange}
                        onContentHeightChange={(content) => part("exchange", content)}
                    />
                </div>
            ) : null}
            {props.elsewhere ? (
                <button
                    className="happy-chat-panel__elsewhere"
                    data-happy-desktop-ui="chat-panel-elsewhere"
                    onClick={props.onOpen}
                    ref={elsewhereRef}
                    type="button"
                >
                    <span className="happy-chat-panel__elsewhere-label">
                        {props.elsewhere.label}
                    </span>
                    <span className="happy-chat-panel__elsewhere-action">
                        {props.elsewhere.action}
                    </span>
                    <Icon name="chevron-right" size={12} />
                </button>
            ) : null}
        </section>
    );
}

/**
 * Adds up the heights the panel's parts want, and reports each new sum. The
 * exchange is given its height here, with its rows, and not by the window that
 * follows a frame or more later: rows that had to fit the old window would
 * scroll up for each new line, and back once it had grown.
 */
function panelHeightCreate(report: ((height: number) => void) | undefined) {
    const parts = { card: 0, exchange: 0, elsewhere: 0 };
    let exchange: HTMLElement | undefined;
    let reported = 0;
    const layout = (): void => {
        // Until its card is laid out there is no panel to size.
        if (parts.card === 0) return;
        let total = parts.card + parts.elsewhere;
        if (exchange) {
            const room = panelRoom(exchange.ownerDocument.defaultView!) - total - EXCHANGE_BORDER;
            const rows = Math.max(0, Math.min(parts.exchange, EXCHANGE_MAX_HEIGHT, room));
            exchange.style.height = `${String(rows + EXCHANGE_BORDER)}px`;
            total += rows + EXCHANGE_BORDER;
        }
        total = Math.ceil(total);
        if (total === reported) return;
        reported = total;
        report?.(total);
    };
    const part = (name: keyof typeof parts, value: number): void => {
        parts[name] = value;
        layout();
    };
    const measure = (name: "card" | "elsewhere") => (node: HTMLElement | null) => {
        if (!node) return;
        const observer = new ResizeObserver(() => part(name, node.offsetHeight));
        observer.observe(node);
        return () => {
            observer.disconnect();
            part(name, 0);
        };
    };
    return {
        part,
        cardRef: measure("card"),
        elsewhereRef: measure("elsewhere"),
        exchangeRef: (node: HTMLElement | null) => {
            if (!node) return;
            const view = node.ownerDocument.defaultView!;
            exchange = node;
            layout();
            // Opened on another screen, or zoomed, it has other room.
            view.addEventListener("resize", layout);
            return () => {
                view.removeEventListener("resize", layout);
                exchange = undefined;
                part("exchange", 0);
            };
        },
    };
}

/** How tall the panel can be where its window stands, in the page's own pixels. */
function panelRoom(view: Window): number {
    const screen = view.screen as Screen & { readonly availTop?: number };
    const zoom = view.innerWidth > 0 ? view.outerWidth / view.innerWidth : 1;
    const below = (screen.availTop ?? 0) + screen.availHeight - view.screenY;
    return Math.min(PANEL_MAX_HEIGHT, below / (zoom || 1));
}
