import type {
    HappyMessagingDraftAttachment,
    HappyMessagingFile,
    HappyMessagingFileDigest,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Lightbox } from "../../Lightbox";
import { ModalOverlay } from "../../ModalOverlay";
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

function sizeLabel(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
    if (bytes < 1024 ** 3) return `${Math.round((bytes / 1024 ** 2) * 10) / 10} MB`;
    return `${Math.round((bytes / 1024 ** 3) * 10) / 10} GB`;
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
