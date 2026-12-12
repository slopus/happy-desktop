import type { HappyMessagingDraftAttachment, HappyMessagingFileDigest } from "happy-desktop-state";
import type { ComposerAttachmentPreview } from "../../ComposerAttachmentPreviews";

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

/**
 * A draft's attachments as the input draws them, the way a conversation with
 * an agent draws its own: a picture or recording as itself, while it uploads
 * too, and any other file as its square with a name.
 */
export function happyMessagingDraftPreviews(
    attachments: readonly HappyMessagingDraftAttachment[],
    mediaSource: HappyMessagingMediaSource | undefined,
): ComposerAttachmentPreview[] {
    return attachments.map((file) => {
        const ready = file.status === "ready" ? file.file : undefined;
        const kind =
            ready?.kind === "photo" || (ready === undefined && file.mime.startsWith("image/"))
                ? "image"
                : ready?.kind === "video" || (ready === undefined && file.mime.startsWith("video/"))
                  ? "video"
                  : "file";
        // A picture put back from a refused post has no bytes here; the server has them.
        const url =
            file.previewUrl ??
            (ready?.kind === "photo"
                ? (mediaSource?.(ready.digest, "preview") ?? mediaSource?.(ready.digest))
                : undefined);
        const progress =
            file.status === "uploading"
                ? file.sent / Math.max(1, file.total)
                : file.status === "compressing"
                  ? file.progress
                  : file.status === "preparing"
                    ? 0
                    : undefined;
        const detail =
            file.status === "failed"
                ? file.message
                : file.status === "preparing"
                  ? "Preparing…"
                  : file.status === "compressing"
                    ? `Compressing… ${String(Math.round(file.progress * 100))}%`
                    : file.status === "uploading"
                      ? file.sent >= file.total
                          ? "Finishing…"
                          : `${String(Math.round((file.sent / Math.max(1, file.total)) * 100))}% uploaded`
                      : sizeLabel(file.size);
        return {
            id: file.id,
            kind,
            name: file.name,
            detail,
            ...(file.status === "failed" ? { failed: true } : {}),
            ...(progress === undefined ? {} : { progress }),
            ...(url === undefined ? {} : { url }),
        };
    });
}
