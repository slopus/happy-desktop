import { happyAgentArtifactTypeProject } from "../artifacts/artifactProject.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { ConversationGenUiImage } from "../conversation/conversationEntry.js";
import type { ChatElement, ToolPresentation } from "../happyAgentConnection/index.js";
import type {
    HappyMessagingEmbed,
    HappyMessagingFile,
    HappyMessagingFileDigest,
    HappyMessagingGenUiMedia,
} from "../messaging/messagingTypes.js";

type ToolCallElement = Extract<ChatElement, { kind: "tool_call" }>;

/** A file a forward carries, and where its bytes are in the conversation it is in. */
export interface HappyAgentForwardedFile {
    readonly file: HappyMessagingFile;
    readonly url: string;
}

/** What one call shows people, as a forward of its message carries it. */
export interface HappyAgentToolForward {
    readonly files: readonly HappyAgentForwardedFile[];
    readonly embeds: readonly HappyMessagingEmbed[];
}

/** The Space tools whose result is a Space the agent shows; the others only read or put one away. */
const SPACE_TOOLS: ReadonlySet<string> = new Set([
    "create_space",
    "save_space_draft",
    "publish_space",
    "share_space",
    "fork_space",
]);

/**
 * What a completed call shows people: the files it presented, or a card, an
 * artifact, or a Space. Undefined for a call that is only a step of the work,
 * a picture the agent just looked at among them.
 */
export function happyAgentToolForwardOf(
    element: ToolCallElement,
): HappyAgentToolForward | undefined {
    const { presentation } = element;
    if (element.status !== "succeeded" || presentation === undefined) return undefined;
    switch (presentation.kind) {
        case "media":
            return presentation.read === true
                ? undefined
                : { files: presentation.items.map(mediaFileOf), embeds: [] };
        case "gen_ui":
            return {
                files: [],
                embeds: [
                    {
                        type: "genui",
                        document: presentation.document,
                        media: (presentation.images ?? []).flatMap(genUiMediaOf),
                    },
                ],
            };
        case "artifact":
            return {
                files: [],
                embeds: [
                    {
                        type: "artifact",
                        artifactId: presentation.artifactId as HappyAgentArtifactId,
                        version: presentation.shows === "latest" ? null : presentation.version,
                        title: presentation.title,
                        artifactType: happyAgentArtifactTypeProject(presentation.artifactType),
                    },
                ],
            };
        case "space":
            return SPACE_TOOLS.has(element.name) && "title" in presentation.space
                ? {
                      files: [],
                      embeds: [
                          {
                              type: "space",
                              spaceId: presentation.space.spaceId,
                              title: presentation.space.title,
                          },
                      ],
                  }
                : undefined;
        default:
            return undefined;
    }
}

/**
 * How a file is told apart while it is forwarded: by its digest, or by where
 * it is read, for one the conversation names no digest of.
 */
function digestOf(id: string | undefined, url: string): HappyMessagingFileDigest {
    return `sha256:${(id ?? url).replace(/^sha256:/u, "")}`;
}

function mediaFileOf(
    item: Extract<ToolPresentation, { kind: "media" }>["items"][number],
): HappyAgentForwardedFile {
    const { url, width = 0, height = 0, thumbhash = "" } = item;
    const base = {
        digest: digestOf(item.id, url),
        name: item.name,
        mime: item.mimeType,
        size: item.size,
    };
    const file: HappyMessagingFile =
        item.kind === "image"
            ? {
                  ...base,
                  kind: "photo",
                  photo: { width, height, thumbhash, preview: null },
                  ...(item.sticker === undefined ? {} : { sticker: item.sticker }),
              }
            : item.kind === "video"
              ? { ...base, kind: "video", video: { ...VIDEO_UNREAD, width, height } }
              : { ...base, kind: "document", document: { pages: null } };
    return { file, url };
}

/** What a conversation says nothing of about a recording; the forward's own copy will. */
const VIDEO_UNREAD = { durationMs: 0, codec: null, hasAudio: true, poster: null } as const;

function genUiMediaOf(image: ConversationGenUiImage): readonly HappyMessagingGenUiMedia[] {
    const index = /^media\/([0-9]{1,3})$/u.exec(image.file)?.[1];
    return index === undefined
        ? []
        : [
              {
                  index: Number(index),
                  digest: digestOf(undefined, image.url),
                  width: image.width,
                  height: image.height,
                  url: image.url,
              },
          ];
}

/** The files a person's message carries, as a forward of it does. */
export function happyAgentMessageForwardFiles(
    content: Pick<Extract<ChatElement, { kind: "user_message" }>, "attachments" | "files">,
): readonly HappyAgentForwardedFile[] {
    return [
        ...(content.files ?? []).map((held): HappyAgentForwardedFile => {
            const url = held.image?.url ?? "";
            const mime = held.mimeType ?? "application/octet-stream";
            const base = {
                digest: digestOf(held.attachment, url),
                name: held.name,
                mime,
                size: held.size ?? 0,
            };
            if (held.image !== undefined) {
                const { width, height, thumbhash } = held.image;
                return {
                    url,
                    file: {
                        ...base,
                        kind: "photo",
                        photo: { width, height, thumbhash, preview: null },
                        ...(held.sticker === undefined ? {} : { sticker: held.sticker }),
                    },
                };
            }
            return {
                url,
                file: mime.startsWith("video/")
                    ? { ...base, kind: "video", video: { ...VIDEO_UNREAD, width: 0, height: 0 } }
                    : { ...base, kind: "document", document: { pages: null } },
            };
        }),
        ...(content.attachments ?? []).map((image): HappyAgentForwardedFile => {
            const url = "url" in image ? image.url : `data:${image.mediaType};base64,${image.data}`;
            return {
                url,
                file: {
                    digest: digestOf(undefined, url),
                    name: `image.${image.mediaType.slice(image.mediaType.indexOf("/") + 1)}`,
                    mime: image.mediaType,
                    size: 0,
                    kind: "photo",
                    photo: { width: 0, height: 0, thumbhash: "", preview: null },
                },
            };
        }),
    ];
}
