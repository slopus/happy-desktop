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

export type ChatPanelPreview = {
    readonly text: string;
    /** Opens the chat it belongs to, where it stands. */
    readonly onOpen: () => void;
    /** Told the height it wants, and nothing once it is gone; read once, as it comes. */
    readonly onHeightChange?: (height: number | undefined) => void;
};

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
    /** The transcript between the face and the input; absent, the panel is those two alone. */
    exchange?: Omit<
        ConversationViewProps,
        "bare" | "className" | "dock" | "onContentHeightChange" | "people"
    >;
    /** One row over the input for what is answered or opened in the full conversation. */
    elsewhere?: { readonly label: string; readonly action: string };
    name: string;
    /** Lines over the input: why it is held, or why the last message was not sent. */
    notice?: readonly string[];
    onAttachmentRemove: (attachmentId: string) => void;
    onAttachmentsSelect: (files: File[], origin: ComposerAttachmentsOrigin) => void;
    onFocusChange?: (focused: boolean) => void;
    /** Told the height the panel's content wants, whatever height it has; read once, at mount. */
    onHeightChange?: (height: number) => void;
    /** Opens the full conversation, from the face, the name, or the row over the input. */
    onOpen: () => void;
    onSend: () => void;
    /** Stops the reply; given while it may be stopped. */
    onStop?: () => void;
    onValueChange: (value: string) => void;
    placeholder: string;
    /** What the bot just said, alone in the panel's place until it is opened. */
    preview?: ChatPanelPreview;
    running?: boolean;
    /** Keeps the draft editable while nothing can be sent. */
    submitDisabled?: boolean;
};

/**
 * C-423 ChatPanel — one bot's chat as a small card that floats over other
 * apps: its face and name on top, a one-line input at the bottom. Sending opens
 * the exchange between the two, so the input goes down with the panel's lower
 * edge and the top never moves; the panel asks its window for the height it
 * wants. It paints a tint rather than a surface, so the window's own material
 * shows through. With a preview it is that message's bubble alone, and keeps
 * the rest laid out unseen, so it opens at its full height in one step.
 */
export function ChatPanel(props: ChatPanelProps) {
    const { composer } = props;
    const fileInput = useRef<HTMLInputElement>(null);
    const [{ dockRef, exchangeRef, headerRef, part }] = useState(() =>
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
            data-preview={props.preview ? "" : undefined}
            data-testid={props["data-testid"]}
        >
            <div className="happy-chat-panel__header" ref={headerRef}>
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
            </div>
            {/* The window follows a frame or more after its content: rows it has
                no room for yet are cut at the dock, and nothing else moves. */}
            <div className="happy-chat-panel__middle">
                {props.exchange ? (
                    <div className="happy-chat-panel__exchange" ref={exchangeRef}>
                        <ConversationView
                            {...props.exchange}
                            bare
                            onContentHeightChange={(content) => part("exchange", content)}
                            people="direct"
                        />
                    </div>
                ) : null}
            </div>
            <div className="happy-chat-panel__dock" ref={dockRef}>
                {props.elsewhere ? (
                    <button
                        className="happy-chat-panel__elsewhere"
                        data-happy-desktop-ui="chat-panel-elsewhere"
                        onClick={props.onOpen}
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
            </div>
            {props.preview ? <Preview {...props.preview} /> : null}
        </section>
    );
}

function Preview(props: ChatPanelPreview) {
    const [ref] = useState(() => previewMeasure(props.onHeightChange));
    return (
        <button
            className="happy-chat-panel__preview"
            data-happy-desktop-ui="chat-panel-preview"
            onClick={props.onOpen}
            ref={ref}
            type="button"
        >
            <span className="happy-chat-panel__preview-bubble">
                <span className="happy-chat-panel__preview-text">{props.text}</span>
            </span>
        </button>
    );
}

function previewMeasure(report: ChatPanelPreview["onHeightChange"]) {
    return (node: HTMLElement | null) => {
        if (!node || !report) return;
        const observer = new ResizeObserver(() => report(node.offsetHeight));
        observer.observe(node);
        return () => {
            observer.disconnect();
            report(undefined);
        };
    };
}

/**
 * Adds up the heights the panel's parts want, and reports each new sum. The
 * exchange is given its height here, with its rows, and not by the window that
 * follows a frame or more later: rows that had to fit the old window would
 * scroll up for each new line, and back once it had grown.
 */
function panelHeightCreate(report: ((height: number) => void) | undefined) {
    const parts = { header: 0, exchange: 0, dock: 0 };
    let exchange: HTMLElement | undefined;
    let reported = 0;
    const layout = (): void => {
        // Until its header and dock are laid out there is no panel to size.
        if (parts.header === 0 || parts.dock === 0) return;
        let total = parts.header + parts.dock;
        if (exchange) {
            const room = panelRoom(exchange.ownerDocument.defaultView!) - total;
            const rows = Math.max(0, Math.min(parts.exchange, EXCHANGE_MAX_HEIGHT, room));
            exchange.style.height = `${String(rows)}px`;
            total += rows;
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
    const measure = (name: "header" | "dock") => (node: HTMLElement | null) => {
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
        headerRef: measure("header"),
        dockRef: measure("dock"),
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
