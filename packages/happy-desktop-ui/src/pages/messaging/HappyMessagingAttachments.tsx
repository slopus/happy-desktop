import { useState, type CSSProperties } from "react";
import type {
    HappyMessagingDraftAttachment,
    HappyMessagingFile,
    HappyMessagingFileDigest,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Lightbox } from "../../Lightbox";
import { ModalOverlay } from "../../ModalOverlay";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import { Ionicon } from "../../vectorIcons/VectorIcon";

export type HappyMessagingMediaSource = (
    digest: HappyMessagingFileDigest,
    variant?: "preview" | "poster",
) => string | undefined;
type Photo = Extract<HappyMessagingFile, { kind: "photo" }>;
export type HappyMessagingPhotoSelection = {
    readonly photos: readonly Photo[];
    readonly index: number;
};

const MEDIA_WIDTH = 360;
const ITEM_GAP = 4;
const DOCUMENT_HEIGHT = 60;

function sizeLabel(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
    if (bytes < 1024 ** 3) return `${Math.round((bytes / 1024 ** 2) * 10) / 10} MB`;
    return `${Math.round((bytes / 1024 ** 3) * 10) / 10} GB`;
}

function durationLabel(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const remainder = String(seconds % 60).padStart(2, "0");
    return `${Math.floor(seconds / 60)}:${remainder}`;
}

type FileRow =
    | {
          readonly kind: "photos";
          readonly photos: readonly Extract<HappyMessagingFile, { kind: "photo" }>[];
      }
    | { readonly kind: "single"; readonly file: Exclude<HappyMessagingFile, { kind: "photo" }> };

function fileRows(files: readonly HappyMessagingFile[]): FileRow[] {
    const rows: FileRow[] = [];
    for (const file of files) {
        const previous = rows.at(-1);
        if (file.kind === "photo") {
            if (previous?.kind === "photos" && previous.photos.length === 1) {
                rows[rows.length - 1] = { kind: "photos", photos: [...previous.photos, file] };
            } else rows.push({ kind: "photos", photos: [file] });
        } else rows.push({ kind: "single", file });
    }
    return rows;
}

const ratio = (width: number, height: number) => Math.min(2.4, Math.max(1.1, width / height));

function rowAspect(row: FileRow): number | undefined {
    if (row.kind === "photos") {
        const photo = row.photos[0]?.photo;
        return row.photos.length > 1 ? 2.3 : photo && ratio(photo.width, photo.height);
    }
    if (row.file.kind === "video") return ratio(row.file.video.width, row.file.video.height);
    return undefined;
}

/** The transcript reserves these same dimensions before a single file byte has arrived. */
export function messagingAttachmentsHeight(
    files: readonly HappyMessagingFile[],
    availableWidth: number,
): number {
    const rows = fileRows(files);
    if (rows.length === 0) return 0;
    const width = Math.min(MEDIA_WIDTH, availableWidth);
    return rows.reduce(
        (height, row) => {
            const aspect = rowAspect(row);
            return height + (aspect === undefined ? DOCUMENT_HEIGHT : width / aspect);
        },
        (rows.length - 1) * ITEM_GAP,
    );
}

function thumbStyle(hash: string | undefined): CSSProperties | undefined {
    const url = hash && thumbhashDataUrl(hash);
    return url ? { backgroundImage: `url(${url})` } : undefined;
}

function AttachmentImage(props: { url?: string }) {
    const [loaded, setLoaded] = useState(false);
    return props.url ? (
        <img
            alt=""
            className="happy-messaging-attachment__image"
            data-loaded={loaded ? "" : undefined}
            loading="lazy"
            src={props.url}
            onLoad={() => setLoaded(true)}
        />
    ) : null;
}

export function HappyMessagingAttachments(props: {
    readonly files: readonly HappyMessagingFile[];
    readonly source?: HappyMessagingMediaSource;
    onDownload: (file: HappyMessagingFile) => Promise<void>;
    onPhotoOpen: (selection: HappyMessagingPhotoSelection) => void;
}) {
    const [playing, setPlaying] = useState<string>();
    const photos = props.files.filter((file) => file.kind === "photo");
    let index = 0;
    return (
        <div className="happy-messaging-attachments" data-happy-desktop-ui="messaging-attachments">
            {fileRows(props.files).map((row, rowIndex) => {
                const aspectRatio = rowAspect(row);
                const style = aspectRatio === undefined ? undefined : { aspectRatio };
                if (row.kind === "photos")
                    return (
                        <div
                            className="happy-messaging-attachment__photos"
                            key={`${row.photos[0]?.digest}:${rowIndex}`}
                            style={style}
                        >
                            {row.photos.map((file) => {
                                const target = index++;
                                const url = props.source?.(
                                    file.digest,
                                    file.photo.preview ? "preview" : undefined,
                                );
                                return (
                                    <button
                                        aria-label={`Open ${file.name}`}
                                        className="happy-messaging-attachment__tile"
                                        data-happy-desktop-ui="messaging-photo"
                                        disabled={!url}
                                        key={`${file.digest}:${target}`}
                                        onClick={() => props.onPhotoOpen({ photos, index: target })}
                                        style={thumbStyle(
                                            file.photo.preview?.thumbhash ?? file.photo.thumbhash,
                                        )}
                                        type="button"
                                    >
                                        <AttachmentImage {...(url ? { url } : {})} />
                                    </button>
                                );
                            })}
                        </div>
                    );
                const file = row.file;
                const key = `${file.digest}:${rowIndex}`;
                if (file.kind === "video") {
                    const original = props.source?.(file.digest);
                    const poster = file.video.poster
                        ? props.source?.(file.digest, "poster")
                        : undefined;
                    return (
                        <div
                            className="happy-messaging-attachment__video"
                            data-happy-desktop-ui="messaging-video"
                            key={key}
                            style={style}
                        >
                            {playing === key && original ? (
                                <video
                                    aria-label={file.name}
                                    autoPlay
                                    className="happy-messaging-attachment__player"
                                    controls
                                    playsInline
                                    poster={poster}
                                    preload="metadata"
                                    src={original}
                                >
                                    <track kind="captions" />
                                </video>
                            ) : (
                                <button
                                    aria-label={`Play ${file.name}`}
                                    className="happy-messaging-attachment__tile"
                                    disabled={!original}
                                    onClick={() => setPlaying(key)}
                                    style={thumbStyle(file.video.poster?.thumbhash)}
                                    type="button"
                                >
                                    <AttachmentImage {...(poster ? { url: poster } : {})} />
                                    <span className="happy-messaging-attachment__play">
                                        <Icon name="play" size={20} />
                                    </span>
                                    <span className="happy-messaging-attachment__duration">
                                        {durationLabel(file.video.durationMs)}
                                    </span>
                                </button>
                            )}
                        </div>
                    );
                }
                return (
                    <button
                        aria-label={`Download ${file.name}`}
                        className="happy-messaging-attachment__document"
                        data-happy-desktop-ui="messaging-document"
                        key={key}
                        onClick={() => void props.onDownload(file).catch(() => undefined)}
                        title={file.name}
                        type="button"
                    >
                        <span className="happy-messaging-attachment__document-icon">
                            <Icon name="doc" size={20} />
                        </span>
                        <span className="happy-messaging-attachment__labels">
                            <span className="happy-messaging-attachment__name">{file.name}</span>
                            <span className="happy-messaging-attachment__detail">
                                {sizeLabel(file.size)}
                                {file.document.pages === null
                                    ? ""
                                    : ` · ${file.document.pages} ${file.document.pages === 1 ? "page" : "pages"}`}
                            </span>
                        </span>
                        <Ionicon name="download-outline" size={16} />
                    </button>
                );
            })}
        </div>
    );
}

/** Mounted outside the transformed transcript so the gallery covers the window. */
export function HappyMessagingPhotoGallery(props: {
    selection: HappyMessagingPhotoSelection;
    source: HappyMessagingMediaSource;
    onSelect: (selection: HappyMessagingPhotoSelection) => void;
    onClose: () => void;
    onDownload: (file: HappyMessagingFile) => Promise<void>;
}) {
    const { photos, index } = props.selection;
    const file = photos[index];
    const url = file && props.source(file.digest);
    if (!file || !url) return null;
    const thumbnail = file.photo.preview ? props.source(file.digest, "preview") : undefined;
    return (
        <ModalOverlay onDismiss={props.onClose} placement="fill">
            <Lightbox
                imageUrl={url}
                alt={file.name}
                caption={file.name}
                detail={`${file.photo.width} × ${file.photo.height} · ${sizeLabel(file.size)}`}
                imageThumbnail={{
                    ...(thumbnail ? { url: thumbnail } : {}),
                    thumbhash: file.photo.preview?.thumbhash ?? file.photo.thumbhash,
                    width: file.photo.width,
                    height: file.photo.height,
                }}
                onClose={props.onClose}
                onDownload={() => props.onDownload(file)}
                {...(photos.length > 1
                    ? {
                          position: { index, total: photos.length },
                          onPrevious: () =>
                              props.onSelect({ photos, index: Math.max(0, index - 1) }),
                          onNext: () =>
                              props.onSelect({
                                  photos,
                                  index: Math.min(photos.length - 1, index + 1),
                              }),
                      }
                    : {})}
            />
        </ModalOverlay>
    );
}

export function HappyMessagingDraftAttachments(props: {
    readonly attachments: readonly HappyMessagingDraftAttachment[];
    onRemove: (id: string) => void;
    onRetry: (id: string) => void;
}) {
    return (
        <div
            aria-label="Message attachments"
            className="happy-messaging-draft-attachments"
            data-happy-desktop-ui="messaging-draft-attachments"
        >
            {props.attachments.map((file) => {
                const uploading = file.status === "uploading";
                const progress = uploading ? Math.round((file.sent / file.total) * 100) : 0;
                const status =
                    file.status === "failed"
                        ? file.message
                        : file.status === "preparing"
                          ? "Preparing…"
                          : uploading
                            ? progress === 100
                                ? "Finishing…"
                                : `${progress}% uploaded`
                            : sizeLabel(file.size);
                return (
                    <div
                        className="happy-messaging-draft-attachment"
                        data-status={file.status}
                        key={file.id}
                    >
                        <Icon
                            name={
                                file.status === "ready" && file.file.kind === "video"
                                    ? "play"
                                    : "doc"
                            }
                            size={16}
                        />
                        <div className="happy-messaging-attachment__labels">
                            <span className="happy-messaging-attachment__name" title={file.name}>
                                {file.name}
                            </span>
                            <span className="happy-messaging-attachment__detail" title={status}>
                                {status}
                            </span>
                        </div>
                        <progress
                            aria-label={`Uploading ${file.name}`}
                            className="happy-messaging-draft-attachment__progress"
                            hidden={!uploading}
                            max={100}
                            value={progress}
                        />
                        <div className="happy-messaging-draft-attachment__retry">
                            {file.status === "failed" ? (
                                <Button
                                    aria-label={`Retry ${file.name}`}
                                    iconOnly
                                    onClick={() => props.onRetry(file.id)}
                                    size="small"
                                    variant="ghost"
                                >
                                    <Ionicon name="refresh-outline" size={16} />
                                </Button>
                            ) : null}
                        </div>
                        <Button
                            aria-label={`Remove ${file.name}`}
                            icon="close"
                            iconOnly
                            onClick={() => props.onRemove(file.id)}
                            size="small"
                            variant="ghost"
                        />
                    </div>
                );
            })}
        </div>
    );
}
