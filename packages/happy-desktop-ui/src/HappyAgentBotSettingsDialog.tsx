import { t, formatNumber } from "happy-desktop-i18n";
import { useRef, type CSSProperties } from "react";
import type { EntityIconTile } from "./EntityIconImage";
import { Avatar } from "./Avatar";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { TextField } from "./TextField";

/**
 * Whose settings these are: a bot's, or an automaton's. An automaton runs
 * its instructions in its own conversation and can rewrite them itself.
 */
export type HappyAgentBotSettingsSubject = "bot" | "automaton";

export type HappyAgentBotSettingsDialogProps = {
    /** `bot` when absent. */
    subject?: HappyAgentBotSettingsSubject;
    /** What the bot is called now — the name the host has, not the draft. */
    name: string;
    /** The name being edited. */
    nameDraft: string;
    /** The instructions being edited. */
    instructions: string;
    /** UTF-8 bytes the instructions occupy, and the most the host keeps. */
    instructionsBytes: number;
    instructionsMaximumBytes: number;
    /** The bot's picture, when it has one. */
    imageUrl?: string;
    /** Says `imageUrl` is an icon, art or an emoji, drawn on its tile. */
    imageTile?: EntityIconTile;
    /** The bot's id, whose live placeholder it wears without a picture (`Avatar`). */
    placeholderSeed?: string;
    /** True while the host is being told; the dialog stays up and inert. */
    submitting?: boolean;
    /** Why the last save or picture was refused, in the reader's words. */
    error?: string;
    /** Why nothing can be saved right now, such as a server that is away. */
    submitDisabledReason?: string;
    /** Absent where the icon picker renames it instead: the name is then not edited here. */
    onNameChange?: (name: string) => void;
    onInstructionsChange: (instructions: string) => void;
    /**
     * The reader picked a picture; it is sent at once rather than drafted.
     * Without it the face is shown with no control to change it.
     */
    onAvatarChoose?: (file: File) => void;
    /** Takes the picture away, offered beside the choice while there is one. */
    onAvatarRemove?: () => void;
    onSubmit: () => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** The encodings the host accepts, offered as the file picker's filter. */
const PICTURE_ACCEPT = "image/png,image/jpeg,image/webp";

/** What the dialog says about whose settings these are. */
function subjectWords(): Record<
    HappyAgentBotSettingsSubject,
    { title: string; reach: string; placeholder: string }
> {
    const words = t().shell.botSettings;
    return {
        bot: { title: words.botTitle, reach: words.botReach, placeholder: words.botPlaceholder },
        automaton: {
            title: words.automatonTitle,
            reach: words.automatonReach,
            placeholder: words.automatonPlaceholder,
        },
    };
}

function bytesLabel(bytes: number): string {
    const words = t().shell.units;
    return bytes < 1024
        ? words.bytes({ size: formatNumber(bytes, { useGrouping: false }) })
        : words.kilobytes({
              size: formatNumber(bytes / 1024, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                  useGrouping: false,
              }),
          });
}

/**
 * C-355 HappyAgentBotSettingsDialog — what a Happy Cloud personal bot is
 * called, how it looks, and what it is told to do.
 *
 * The identity strip answers "which bot is this" with the face every member's
 * row wears and the one control that changes it. Below are the two things the
 * reader writes: the name, and the instructions the bot runs with in every
 * member's conversation. Instructions are prose and can run to pages, so they
 * get a tall field and the room left under it.
 *
 * Props only. The drafts live with the caller so the dialog is a pure function
 * of what it is given, and `submitting` is the host being told.
 */
export function HappyAgentBotSettingsDialog(props: HappyAgentBotSettingsDialogProps) {
    const pictureInput = useRef<HTMLInputElement>(null);
    const submitting = props.submitting === true;
    const oversize = props.instructionsBytes > props.instructionsMaximumBytes;
    const committable = props.nameDraft.trim().length > 0 && !oversize;
    const words = subjectWords()[props.subject ?? "bot"];
    const onAvatarChoose = props.onAvatarChoose;
    return (
        <ModalOverlay onDismiss={() => props.onClose()}>
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={
                    <>
                        <Button onClick={() => props.onClose()} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            data-testid="happy-agent-bot-settings-save"
                            disabled={
                                submitting ||
                                !committable ||
                                props.submitDisabledReason !== undefined
                            }
                            onClick={() => props.onSubmit()}
                            title={props.submitDisabledReason}
                            variant="primary"
                        >
                            {submitting ? t().common.state.saving : t().common.action.save}
                        </Button>
                    </>
                }
                icon="settings"
                onClose={() => props.onClose()}
                size="medium"
                style={props.style}
                title={words.title}
            >
                <div
                    className="happy-agent-bot-settings"
                    data-happy-desktop-ui="happy-agent-bot-settings"
                >
                    {props.error ? (
                        <Banner tone="danger" title={t().common.state.notSaved}>
                            {props.error}
                        </Banner>
                    ) : null}
                    <div
                        className="happy-agent-bot-settings__identity"
                        data-happy-desktop-ui="happy-agent-bot-settings-identity"
                    >
                        <Avatar
                            data-testid="happy-agent-bot-settings-avatar"
                            imageTile={props.imageTile}
                            imageUrl={props.imageUrl}
                            initials={props.name.slice(0, 1).toUpperCase()}
                            placeholderSeed={props.placeholderSeed}
                            size="md"
                            type="agent"
                        />
                        <span className="happy-agent-bot-settings__identity-name">
                            {props.name}
                        </span>
                        {onAvatarChoose === undefined ? null : (
                            <>
                                <Button
                                    data-testid="happy-agent-bot-settings-picture-choose"
                                    disabled={
                                        submitting || props.submitDisabledReason !== undefined
                                    }
                                    onClick={(event) => {
                                        event.currentTarget.focus();
                                        pictureInput.current?.click();
                                    }}
                                    size="small"
                                    variant="secondary"
                                >
                                    {props.imageUrl
                                        ? t().shell.botSettings.replacePicture
                                        : t().shell.botSettings.choosePicture}
                                </Button>
                                <input
                                    accept={PICTURE_ACCEPT}
                                    data-testid="happy-agent-bot-settings-picture-input"
                                    hidden
                                    onChange={(event) => {
                                        const file = event.currentTarget.files?.[0];
                                        // Picking the same file again is a new choice.
                                        event.currentTarget.value = "";
                                        if (file) onAvatarChoose(file);
                                    }}
                                    ref={pictureInput}
                                    type="file"
                                />
                            </>
                        )}
                        {props.onAvatarRemove === undefined || !props.imageUrl ? null : (
                            <Button
                                data-testid="happy-agent-bot-settings-picture-remove"
                                disabled={submitting || props.submitDisabledReason !== undefined}
                                onClick={props.onAvatarRemove}
                                size="small"
                                variant="ghost"
                            >
                                {t().shell.botSettings.removePicture}
                            </Button>
                        )}
                    </div>
                    {props.onNameChange ? (
                        <TextField
                            data-testid="happy-agent-bot-settings-name"
                            disabled={submitting}
                            fullWidth
                            label={t().common.word.name}
                            onValueChange={props.onNameChange}
                            value={props.nameDraft}
                        />
                    ) : null}
                    <TextField
                        data-testid="happy-agent-bot-settings-instructions"
                        disabled={submitting}
                        fullWidth
                        hint={t().shell.botSettings.instructionsHint({
                            reach: words.reach,
                            used: bytesLabel(props.instructionsBytes),
                            maximum: bytesLabel(props.instructionsMaximumBytes),
                        })}
                        label={t().shell.botSettings.instructions}
                        multiline
                        onValueChange={props.onInstructionsChange}
                        placeholder={words.placeholder}
                        rows={10}
                        value={props.instructions}
                        {...(oversize ? { error: t().shell.botSettings.tooLong } : {})}
                    />
                </div>
            </Modal>
        </ModalOverlay>
    );
}
