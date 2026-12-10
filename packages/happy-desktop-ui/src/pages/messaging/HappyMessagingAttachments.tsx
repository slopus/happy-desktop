import type { HappyMessagingDraftAttachment, HappyMessagingFileDigest } from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";

export type HappyMessagingMediaSource = (
    digest: HappyMessagingFileDigest,
    variant?: "preview" | "poster",
) => string | undefined;

function sizeLabel(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
    if (bytes < 1024 ** 3) return `${Math.round((bytes / 1024 ** 2) * 10) / 10} MB`;
    return `${Math.round((bytes / 1024 ** 3) * 10) / 10} GB`;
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
                const compressing = file.status === "compressing";
                const progress = uploading
                    ? Math.round((file.sent / file.total) * 100)
                    : compressing
                      ? Math.round(file.progress * 100)
                      : 0;
                const status =
                    file.status === "failed"
                        ? file.message
                        : file.status === "preparing"
                          ? "Preparing…"
                          : compressing
                            ? `Compressing… ${progress}%`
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
                            aria-label={`${compressing ? "Compressing" : "Uploading"} ${file.name}`}
                            className="happy-messaging-draft-attachment__progress"
                            hidden={!uploading && !compressing}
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
