import { useRef, useState, type CSSProperties } from "react";
import { Button } from "../../Button";
import { Icon, type IconName } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";
import { imageCropOpen, type ImageCropRegion, type ImageCropSource } from "../../imageCrop";
import { ProfilePhotoCropDialog } from "../../ProfilePhotoCropDialog";
import { HAPPY_AGENT_PROFILE_PHOTO_SIZE } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** The pictures the daemon accepts, and how large one may be. */
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_BYTES_LIMIT = 8 * 1024 * 1024;
const IMAGE_PIXELS_LIMIT = 40_000_000;

/**
 * Whether a file's first bytes are a PNG, JPEG, or WebP picture. The type a
 * file is named with comes from its extension; the daemon reads the bytes.
 */
function imageSignatureAccepted(bytes: Uint8Array): boolean {
    const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
    return (
        (bytes[0] === 0x89 && ascii(1, 4) === "PNG") ||
        (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
        (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    );
}

/**
 * What this dialog makes: a vault or system monitor Surface, or a
 * document, todo list, or calendar artifact.
 */
export type HappyAgentSurfaceCreateKind =
    | "todo"
    | "rich_document"
    | "calendar"
    | "vault"
    | "system_monitor";

/** What the dialog asks for: a name, and a picture if the reader chose one. */
export interface HappyAgentSurfaceCreateInput {
    readonly name: string;
    /** The square the reader cropped the picked picture to. */
    readonly image?: Blob;
}

/** Each kind's title, glyph, and the example its name field suggests. */
function kinds(): Record<
    HappyAgentSurfaceCreateKind,
    { title: string; icon: IconName; placeholder: string }
> {
    const words = t().surfaces.surface.create;
    return {
        todo: { title: words.todoTitle, icon: "tasks", placeholder: words.todoPlaceholder },
        rich_document: {
            title: words.documentTitle,
            icon: "doc",
            placeholder: words.documentPlaceholder,
        },
        calendar: {
            title: words.calendarTitle,
            icon: "calendar",
            placeholder: words.calendarPlaceholder,
        },
        vault: { title: words.vaultTitle, icon: "vault", placeholder: words.vaultPlaceholder },
        system_monitor: {
            title: words.systemMonitorTitle,
            icon: "pulse",
            placeholder: t().surfaces.surface.type.systemMonitor,
        },
    };
}

export type HappyAgentSurfaceCreateDialogProps = {
    kind: HappyAgentSurfaceCreateKind;
    onSubmit: (input: HappyAgentSurfaceCreateInput) => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

interface Picture {
    readonly file: Blob;
    /** The picture read into a data URL, for the preview. */
    readonly preview: string;
}

/**
 * C-298 HappyAgentSurfaceCreateDialog — names a new Surface
 * and, if the reader wants, gives it a picture.
 *
 * The form is the dialog's own until it is submitted: the name typed, the
 * picture chosen and its preview. The owner hears only the finished request;
 * the list is made at once and the dialog closes, so it never waits on the
 * Happy Agent and has no refusal to state. A picture is therefore held to
 * everything the Happy Agent checks before it can be chosen at all — its
 * bytes, its size, and its pixel count — because a list the Happy Agent
 * refused would vanish from the sidebar.
 */
export function HappyAgentSurfaceCreateDialog(props: HappyAgentSurfaceCreateDialogProps) {
    const [name, setName] = useState(() =>
        props.kind === "system_monitor" ? t().surfaces.surface.type.systemMonitor : "",
    );
    const [picture, setPicture] = useState<Picture>();
    const [pictureError, setPictureError] = useState<string>();
    /** A picked picture open in the crop, until its square is chosen or the crop is cancelled. */
    const [crop, setCrop] = useState<ImageCropSource>();
    const fileInput = useRef<HTMLInputElement>(null);
    const ready = name.trim().length > 0;
    const words = t().surfaces.surface.create;
    const kind = kinds()[props.kind];
    const submit = () => {
        if (!ready) return;
        props.onSubmit({
            name: name.trim(),
            ...(picture ? { image: picture.file } : {}),
        });
    };
    const choose = (file: File | undefined) => {
        if (!file) return;
        if (!IMAGE_TYPES.includes(file.type)) {
            setPictureError(words.pictureType);
            return;
        }
        if (file.size > IMAGE_BYTES_LIMIT) {
            setPictureError(words.pictureSize);
            return;
        }
        const unreadable = () => setPictureError(words.pictureUnreadable);
        void file
            .slice(0, 12)
            .arrayBuffer()
            .then((head) => {
                if (!imageSignatureAccepted(new Uint8Array(head))) {
                    setPictureError(words.pictureType);
                    return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                    const preview = reader.result;
                    if (typeof preview !== "string") return unreadable();
                    // Decoded here once, so a picture that cannot be read or
                    // is too large to process is caught while it can be changed.
                    const image = new Image();
                    image.onload = () => {
                        if (image.naturalWidth === 0 || image.naturalHeight === 0)
                            return unreadable();
                        if (image.naturalWidth * image.naturalHeight > IMAGE_PIXELS_LIMIT) {
                            setPictureError(words.picturePixels);
                            return;
                        }
                        // The reader chooses the square it is cut to.
                        void imageCropOpen(file).then((source) => {
                            setPictureError(undefined);
                            setCrop(source);
                        }, unreadable);
                    };
                    image.onerror = unreadable;
                    image.src = preview;
                };
                reader.onerror = unreadable;
                reader.readAsDataURL(file);
            }, unreadable);
    };
    const cropCancel = () => {
        crop?.close();
        setCrop(undefined);
    };
    const cropConfirm = (region: ImageCropRegion) => {
        const source = crop;
        if (!source) return;
        void source.crop(region, HAPPY_AGENT_PROFILE_PHOTO_SIZE).then(
            (square) => {
                const reader = new FileReader();
                reader.onload = () => {
                    if (typeof reader.result !== "string") return;
                    setPicture({ file: square, preview: reader.result });
                };
                reader.readAsDataURL(square);
                source.close();
                setCrop(undefined);
            },
            () => {
                source.close();
                setCrop(undefined);
                setPictureError(words.pictureUnreadable);
            },
        );
    };
    return (
        <>
            <ModalOverlay onDismiss={props.onClose}>
                <Modal
                    className={props.className}
                    data-testid={props["data-testid"]}
                    footer={
                        <>
                            <Button onClick={props.onClose} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                data-testid="happy-agent-surface-create-submit"
                                disabled={!ready}
                                onClick={submit}
                                variant="primary"
                            >
                                {t().common.action.create}
                            </Button>
                        </>
                    }
                    icon={kind.icon}
                    onClose={props.onClose}
                    size="medium"
                    style={props.style}
                    title={kind.title}
                >
                    <div
                        className="happy-agent-surface-create-dialog"
                        data-happy-desktop-ui="happy-agent-surface-create-dialog"
                    >
                        <TextField
                            autoFocus
                            data-testid="happy-agent-surface-create-name"
                            fullWidth
                            label={t().common.word.name}
                            onSubmit={submit}
                            onValueChange={setName}
                            placeholder={kind.placeholder}
                            value={name}
                        />
                        <div className="happy-agent-surface-create-dialog__picture">
                            <span
                                className="happy-agent-surface-create-dialog__preview"
                                data-happy-desktop-ui="happy-agent-surface-create-dialog-preview"
                            >
                                {picture ? (
                                    <img alt="" draggable={false} src={picture.preview} />
                                ) : (
                                    <Icon name="image" size={20} />
                                )}
                            </span>
                            <span className="happy-agent-surface-create-dialog__picture-text">
                                <span className="happy-agent-surface-create-dialog__picture-label">
                                    {words.picture}
                                </span>
                                <span
                                    className="happy-agent-surface-create-dialog__picture-hint"
                                    data-invalid={pictureError ? "" : undefined}
                                >
                                    {pictureError ?? words.pictureHint}
                                </span>
                            </span>
                            {picture ? (
                                <Button
                                    onClick={() => setPicture(undefined)}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().common.action.remove}
                                </Button>
                            ) : null}
                            <Button
                                onClick={() => fileInput.current?.click()}
                                size="small"
                                variant="secondary"
                            >
                                {picture ? words.change : words.choose}
                            </Button>
                            <input
                                accept={IMAGE_TYPES.join(",")}
                                className="happy-agent-surface-create-dialog__file"
                                data-testid="happy-agent-surface-create-file"
                                hidden
                                onChange={(event) => {
                                    choose(event.currentTarget.files?.[0]);
                                    event.currentTarget.value = "";
                                }}
                                ref={fileInput}
                                type="file"
                            />
                        </div>
                    </div>
                </Modal>
            </ModalOverlay>
            {crop ? (
                <ProfilePhotoCropDialog
                    // A new picture is a new crop, centred afresh.
                    key={crop.imageUrl}
                    onCancel={cropCancel}
                    onConfirm={cropConfirm}
                    source={crop}
                />
            ) : null}
        </>
    );
}
