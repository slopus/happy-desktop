import type { QuestActorRef, QuestDraftFile, QuestNeeds } from "happy-desktop-state";
import { formatBytes, formatPercent, t } from "happy-desktop-i18n";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "../../Button";
import {
    ComposerAttachmentPreviews,
    type ComposerAttachmentPreview,
} from "../../ComposerAttachmentPreviews";
import { Icon } from "../../Icon";
import { PopoverButton } from "../../PopoverButton";
import { QuestChoice, QuestChoices, QuestPeopleChoices } from "./QuestFields";
import { questPeopleNames, type QuestHost } from "./questPresentation";
import { useCaretAtEnd } from "./useCaretAtEnd";

/** A draft's files as the composer of a chat draws them. */
export function questDraftPreviews(
    files: readonly QuestDraftFile[],
    attachmentUrl: (attachmentId: string) => string,
): ComposerAttachmentPreview[] {
    const words = t().surfaces.messaging.attachment;
    return files.map((file) => {
        const { state } = file;
        const kind = file.mimeType.startsWith("image/")
            ? "image"
            : file.mimeType.startsWith("video/")
              ? "video"
              : "file";
        // One put back from a refused post has no bytes here; the server has them.
        const url =
            file.previewUrl ??
            (state.kind === "ready" && kind === "image"
                ? attachmentUrl(state.attachment.id)
                : undefined);
        const share = state.kind === "uploading" ? state.sent / Math.max(1, file.size) : 1;
        return {
            id: file.id,
            kind,
            name: file.name,
            detail:
                state.kind === "failed"
                    ? state.message
                    : state.kind === "uploading"
                      ? share >= 1
                          ? words.finishing
                          : words.uploaded({ percent: formatPercent(share) })
                      : formatBytes(file.size),
            ...(state.kind === "failed" ? { failed: true } : {}),
            ...(state.kind === "uploading" ? { progress: share } : {}),
            ...(url === undefined ? {} : { url }),
        };
    });
}

export interface QuestWriterProps {
    readonly host: QuestHost;
    /** Names the field for assistive technology. */
    readonly label: string;
    readonly placeholder: string;
    readonly text: string;
    readonly onTextChange: (text: string) => void;
    readonly submitLabel: string;
    readonly sendable: boolean;
    readonly onSubmit: () => void;
    /** Leaves the writing; Escape does so too. What was written is the owner's to keep. */
    readonly onCancel?: () => void;
    readonly cancelLabel?: string;
    /** Takes the caret as it appears, for one opened by a press. */
    readonly autoFocus?: boolean;
    readonly files?: readonly QuestDraftFile[];
    readonly onFilesAdd?: (files: readonly File[]) => void;
    readonly onFileRemove?: (id: string) => void;
    readonly onFileRetry?: (id: string) => void;
    /** Over the words, such as a post's title. */
    readonly leading?: ReactNode;
    /** Between the words and the buttons, such as the fields an update changes. */
    readonly extras?: ReactNode;
    /** Beside the files button, such as whom it asks. */
    readonly tools?: ReactNode;
    /** The element ID of its words, for what gives them the focus from outside. */
    readonly textId?: string;
    /** The control that opened it, by its element ID, which takes the focus once it is gone. */
    readonly openerId?: string;
    readonly "data-testid"?: string;
}

const filesOf = (data: DataTransfer | null): readonly File[] => (data ? [...data.files] : []);

/**
 * QuestWriter — the one composer of updates, posts, comments and replies:
 * Markdown that grows with what is written, files picked, pasted or dropped on
 * it, and one button that sends it. Command or Control with Enter sends too;
 * Enter alone starts a line.
 */
export function QuestWriter(props: QuestWriterProps) {
    const picker = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    const caret = useCaretAtEnd();
    const words = t().quests;
    const { onFilesAdd } = props;
    const files = props.files ?? [];
    const { openerId } = props;
    // A writer that goes as it is sent or closed takes the focus along: it is
    // given back to the control the writer was opened with.
    const leave = (act: () => void): void => {
        act();
        if (openerId === undefined) return;
        requestAnimationFrame(() => {
            const active = document.activeElement;
            if (active === null || active === document.body)
                document.getElementById(openerId)?.focus({ preventScroll: true });
        });
    };
    const send = (): void => {
        if (props.sendable) leave(props.onSubmit);
    };
    const cancel = (): void => {
        if (props.onCancel) leave(props.onCancel);
    };
    return (
        <div
            className="happy-quest-writer"
            data-happy-desktop-ui="quest-writer"
            data-over={over ? "" : undefined}
            data-testid={props["data-testid"]}
            {...(props.onCancel ? { "data-escape-own": "" } : {})}
            onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                    setOver(false);
            }}
            onDragOver={(event) => {
                if (!onFilesAdd || !event.dataTransfer.types.includes("Files")) return;
                event.preventDefault();
                setOver(true);
            }}
            onDrop={(event) => {
                setOver(false);
                const dropped = filesOf(event.dataTransfer);
                if (!onFilesAdd || dropped.length === 0) return;
                event.preventDefault();
                event.stopPropagation();
                onFilesAdd(dropped);
            }}
            onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    event.stopPropagation();
                    send();
                } else if (event.key === "Escape" && props.onCancel && !event.defaultPrevented) {
                    event.preventDefault();
                    event.stopPropagation();
                    cancel();
                }
            }}
        >
            {props.leading}
            <textarea
                aria-label={props.label}
                className="happy-quest-writer__text"
                data-scrollbar-axes="vertical"
                data-scrollbar-viewport=""
                id={props.textId}
                onChange={(event) => props.onTextChange(event.currentTarget.value)}
                onPaste={(event) => {
                    const pasted = filesOf(event.clipboardData);
                    if (!onFilesAdd || pasted.length === 0) return;
                    event.preventDefault();
                    onFilesAdd(pasted);
                }}
                placeholder={props.placeholder}
                ref={props.autoFocus ? caret : undefined}
                rows={1}
                value={props.text}
            />
            {files.length === 0 ? null : (
                <ComposerAttachmentPreviews
                    items={questDraftPreviews(files, props.host.attachmentUrl)}
                    onRemove={props.onFileRemove}
                    onRetry={props.onFileRetry}
                />
            )}
            {props.extras}
            <div className="happy-quest-writer__bar">
                <span className="happy-quest-writer__tools">
                    {onFilesAdd ? (
                        <>
                            <input
                                className="happy-quest-writer__picker"
                                hidden
                                multiple
                                onChange={(event) => {
                                    onFilesAdd([...(event.currentTarget.files ?? [])]);
                                    // The same file picked again is a pick of its own.
                                    event.currentTarget.value = "";
                                }}
                                ref={picker}
                                type="file"
                            />
                            <Button
                                aria-label={words.feed.addFiles}
                                icon="paperclip"
                                iconOnly
                                onClick={() => picker.current?.click()}
                                size="small"
                                title={words.feed.addFiles}
                                variant="ghost"
                            />
                        </>
                    ) : null}
                    {props.tools}
                </span>
                {props.onCancel ? (
                    <Button onClick={cancel} size="small" variant="ghost">
                        {props.cancelLabel ?? t().common.action.cancel}
                    </Button>
                ) : null}
                <Button disabled={!props.sendable} onClick={send} size="small">
                    {props.submitLabel}
                </Button>
            </div>
        </div>
    );
}

/** Whom a post or a comment asks for an answer: nobody, any person, or people by name. */
export function QuestAskControl(props: {
    host: QuestHost;
    needs: QuestNeeds | null;
    onChange: (needs: QuestNeeds | null) => void;
}) {
    const { host, needs, onChange } = props;
    const words = t().quests.needs;
    const named: readonly QuestActorRef[] =
        needs?.kind === "user" ? needs.userIds.map((id) => ({ kind: "user", id })) : [];
    const text =
        needs === null
            ? words.ask
            : needs.kind === "human"
              ? words.asksAnyone
              : needs.userIds.length === 0
                ? words.ask
                : words.asks({ names: questPeopleNames(host, needs.userIds) });
    return (
        <PopoverButton
            label={words.ask}
            trigger={(open) => (
                <button
                    {...open}
                    className="happy-quest-ask"
                    data-on={needs === null ? undefined : ""}
                    title={text}
                    type="button"
                >
                    <Icon name="question" size={14} />
                    <span className="happy-quest-ask__text">{text}</span>
                    <Icon name="chevron-down" size={12} />
                </button>
            )}
            width={260}
        >
            {(close) => (
                <div className="happy-quest-editor">
                    <QuestChoices label={words.ask}>
                        <QuestChoice
                            checked={needs === null}
                            label={words.nobody}
                            onChoose={() => {
                                onChange(null);
                                close();
                            }}
                        />
                        <QuestChoice
                            checked={needs?.kind === "human"}
                            detail={words.anyoneDetail}
                            label={words.anyone}
                            onChoose={() => {
                                onChange({ kind: "human" });
                                close();
                            }}
                        />
                    </QuestChoices>
                    <div className="happy-quest-editor__section">
                        <h3 className="happy-quest-editor__heading">{words.people}</h3>
                        <QuestPeopleChoices
                            host={host}
                            label={words.people}
                            onPick={(actors) =>
                                onChange(
                                    actors.length === 0
                                        ? null
                                        : { kind: "user", userIds: actors.map((one) => one.id) },
                                )
                            }
                            selected={named}
                        />
                    </div>
                </div>
            )}
        </PopoverButton>
    );
}
