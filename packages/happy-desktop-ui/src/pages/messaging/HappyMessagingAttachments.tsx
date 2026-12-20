import type { HappyMessagingDraftAttachment, HappyMessagingFileDigest } from "happy-desktop-state";
import type { ComposerAttachmentPreview } from "../../ComposerAttachmentPreviews";
import { surfaceSizeText } from "../surfaces/surfaceSizeText";
import { formatPercent, t } from "happy-desktop-i18n";

export type HappyMessagingMediaSource = (
    digest: HappyMessagingFileDigest,
    variant?: "preview" | "poster",
) => string | undefined;

function sizeLabel(bytes: number): string {
    if (bytes < 1024) return surfaceSizeText(bytes, 0);
    if (bytes < 1024 ** 2) return surfaceSizeText(Math.round(bytes / 1024), 1);
    if (bytes < 1024 ** 3) return surfaceSizeText(Math.round((bytes / 1024 ** 2) * 10) / 10, 2);
    return surfaceSizeText(Math.round((bytes / 1024 ** 3) * 10) / 10, 3);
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
        const words = t().surfaces.messaging.attachment;
        const detail =
            file.status === "failed"
                ? file.message
                : file.status === "preparing"
                  ? words.preparing
                  : file.status === "compressing"
                    ? words.compressing({ percent: formatPercent(file.progress) })
                    : file.status === "uploading"
                      ? file.sent >= file.total
                          ? words.finishing
                          : words.uploaded({
                                percent: formatPercent(file.sent / Math.max(1, file.total)),
                            })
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
