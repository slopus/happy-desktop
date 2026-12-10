import type {
    HappyAgentArtifactTitlesSnapshot,
    HappyAgentArtifactType,
    HappyMessagingChannelItem,
    HappyMessagingFileDigest,
} from "happy-desktop-state";
import type { ChatAttachmentPreview, ChatAttachmentRow, IconName } from "happy-desktop-ui";

const ARTIFACT_KINDS: Record<HappyAgentArtifactType, string> = {
    markdown: "Markdown",
    html: "HTML",
    image: "Image",
    image_series: "Images",
    video: "Video",
    document: "Document",
    rich_document: "Document",
    todo: "Todo list",
    calendar: "Calendar",
    gen_ui: "Card",
    unknown: "Artifact",
};

const ARTIFACT_ICONS: Record<HappyAgentArtifactType, IconName> = {
    markdown: "doc",
    html: "code",
    image: "image",
    image_series: "image",
    video: "play",
    document: "doc",
    rich_document: "compose",
    todo: "tasks",
    calendar: "calendar",
    gen_ui: "spark",
    unknown: "package",
};

/** A file's kind by its name, as an upload names it: its extension, or "File". */
function fileKindOf(name: string): string {
    const dot = name.lastIndexOf(".");
    const extension = dot > 0 ? name.slice(dot + 1) : "";
    return extension.length > 0 && extension.length <= 5 ? extension.toUpperCase() : "File";
}

function fileIconOf(name: string): IconName {
    const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
    if (extension === "html" || extension === "htm") return "code";
    return "doc";
}

function picture(url: string, thumbhash: string | null | undefined): ChatAttachmentPreview {
    return thumbhash ? { type: "picture", url, thumbhash } : { type: "picture", url };
}

function sizeText(bytes: number | undefined): string | undefined {
    if (bytes === undefined || bytes <= 0) return undefined;
    if (bytes < 1024) return `${String(bytes)} B`;
    if (bytes < 1024 * 1024) return `${String(Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Activity's rows for what a channel among people sent: an artifact by what it
 * is called now and the picture it leads with, a file by its own name and
 * picture. A deleted artifact is left out: it opens nothing.
 */
export function messagingItemRows(input: {
    readonly items: readonly HappyMessagingChannelItem[];
    readonly titles: HappyAgentArtifactTitlesSnapshot;
    readonly mediaSource?: (
        digest: HappyMessagingFileDigest,
        variant?: "preview" | "poster",
    ) => string | undefined;
}): readonly ChatAttachmentRow[] {
    const rows: ChatAttachmentRow[] = [];
    for (const item of input.items) {
        if (item.kind === "artifact") {
            const read = input.titles.get(item.artifactId);
            if (read?.type === "missing") continue;
            if (read?.type === "ready" && read.status === "deleted") continue;
            const type = (read?.type === "ready" ? read.artifactType : undefined) ?? "unknown";
            const cover = read?.type === "ready" ? read.cover : null;
            rows.push({
                id: item.id,
                title: (read?.type === "ready" ? read.title.trim() : "") || "Untitled artifact",
                kind: ARTIFACT_KINDS[type],
                preview: cover
                    ? picture(cover.preview?.url ?? cover.url, cover.thumbhash)
                    : { type: "icon", icon: ARTIFACT_ICONS[type] },
                at: item.at,
            });
            continue;
        }
        const file = item.file;
        const size = sizeText(file.size);
        const base = {
            id: item.id,
            title: file.name,
            at: item.at,
            ...(size === undefined ? {} : { detail: size }),
        };
        if (file.kind === "photo") {
            const url =
                (file.photo.preview ? input.mediaSource?.(file.digest, "preview") : undefined) ??
                input.mediaSource?.(file.digest);
            rows.push({
                ...base,
                kind: "Image",
                preview:
                    url === undefined
                        ? { type: "icon", icon: "image" }
                        : picture(url, file.photo.preview?.thumbhash ?? file.photo.thumbhash),
            });
        } else if (file.kind === "video") {
            const poster = file.video.poster
                ? input.mediaSource?.(file.digest, "poster")
                : undefined;
            rows.push({
                ...base,
                kind: "Video",
                preview:
                    poster === undefined
                        ? { type: "icon", icon: "play" }
                        : picture(poster, file.video.poster?.thumbhash),
            });
        } else
            rows.push({
                ...base,
                kind: fileKindOf(file.name),
                preview: { type: "icon", icon: fileIconOf(file.name) },
            });
    }
    return rows;
}
