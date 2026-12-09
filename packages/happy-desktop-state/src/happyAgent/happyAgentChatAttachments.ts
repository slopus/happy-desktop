import { parseHappyLinks } from "@slopus/happy-agent-client";
import type { HappyAgentArtifactId, HappyAgentArtifactType } from "../artifacts/artifactTypes.js";
import type {
    ConversationAttachment,
    ConversationEntry,
    ConversationMediaItem,
} from "../conversation/conversationEntry.js";

/**
 * One thing sent in a chat that a reader can open again: an artifact a
 * message linked or a call published, a file or picture attached to a
 * message, or a file a tool call presented. `id` is stable for as long as the
 * thing stays in the transcript, and is what a selection names.
 */
export type HappyAgentChatAttachment =
    | {
          readonly kind: "artifact";
          readonly id: string;
          readonly artifactId: HappyAgentArtifactId;
          /**
           * What the call that published it said it is, and its title then. A
           * link names neither, so a surface reads both from the artifact.
           */
          readonly artifactType?: HappyAgentArtifactType;
          readonly title?: string;
          /** When it was last sent, in Unix milliseconds, where the transcript says. */
          readonly at?: number;
      }
    | {
          readonly kind: "message";
          readonly id: string;
          readonly messageId: string;
          readonly attachment: ConversationAttachment;
          readonly at?: number;
      }
    | {
          readonly kind: "toolMedia";
          readonly id: string;
          /** The call's entry, and the item's position among what it presented. */
          readonly entryId: string;
          readonly index: number;
          readonly item: ConversationMediaItem;
          readonly at?: number;
      };

function attachmentSame(left: HappyAgentChatAttachment, right: HappyAgentChatAttachment): boolean {
    if (left.id !== right.id || left.at !== right.at) return false;
    if (left.kind === "artifact")
        return (
            right.kind === "artifact" &&
            left.artifactType === right.artifactType &&
            left.title === right.title
        );
    if (left.kind === "message")
        return right.kind === "message" && left.attachment === right.attachment;
    return right.kind === "toolMedia" && left.item === right.item;
}

function artifactsLinked(text: string): readonly HappyAgentArtifactId[] {
    if (!text.includes("happy")) return [];
    const ids: HappyAgentArtifactId[] = [];
    for (const segment of parseHappyLinks(text)) {
        if (segment.type !== "link" || segment.link?.type !== "reference") continue;
        if (segment.link.reference.kind !== "artifact") continue;
        ids.push(segment.link.reference.id as HappyAgentArtifactId);
    }
    return ids;
}

/**
 * Everything the chat's transcript has sent that opens again, newest first,
 * flat. An artifact is listed once, where it was last sent; anything else
 * once, where it is. Built from the rendered entries, which keep published
 * artifacts, presented media, and every message whatever is folded. The
 * previous list, and each of its items, is kept while nothing in it changed.
 */
export function happyAgentChatAttachmentsProject(
    entries: readonly ConversationEntry[],
    previous: readonly HappyAgentChatAttachment[],
): readonly HappyAgentChatAttachment[] {
    const listed: HappyAgentChatAttachment[] = [];
    const seen = new Set<string>();
    const add = (item: HappyAgentChatAttachment) => {
        if (seen.has(item.id)) return;
        seen.add(item.id);
        listed.push(item);
    };
    for (let position = entries.length - 1; position >= 0; position -= 1) {
        const entry = entries[position]!;
        if (entry.kind === "message") {
            const message = entry.message;
            if (message.deleted) continue;
            const parsed = Date.parse(message.createdAt);
            const at = Number.isNaN(parsed) ? undefined : parsed;
            // Read in the order the message shows them, newest first overall:
            // its attachments come after its words.
            for (let index = message.attachments.length - 1; index >= 0; index -= 1) {
                const attachment = message.attachments[index]!;
                add({
                    kind: "message",
                    id: `message:${message.id}:${attachment.id}`,
                    messageId: message.id,
                    attachment,
                    ...(at === undefined ? {} : { at }),
                });
            }
            const linked = artifactsLinked(message.text);
            for (let index = linked.length - 1; index >= 0; index -= 1)
                add({
                    kind: "artifact",
                    id: `artifact:${linked[index]!}`,
                    artifactId: linked[index]!,
                    ...(at === undefined ? {} : { at }),
                });
            continue;
        }
        if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") continue;
        const tool = entry.activity.tool;
        if (tool.failed) continue;
        const presentation = tool.presentation;
        const at = entry.occurredAt;
        if (presentation?.type === "artifact")
            add({
                kind: "artifact",
                id: `artifact:${presentation.artifactId}`,
                artifactId: presentation.artifactId,
                artifactType: presentation.artifactType,
                title: presentation.title,
                ...(at === undefined ? {} : { at }),
            });
        else if (presentation?.type === "media")
            for (let index = presentation.items.length - 1; index >= 0; index -= 1)
                add({
                    kind: "toolMedia",
                    id: `media:${entry.id}:${String(index)}`,
                    entryId: entry.id,
                    index,
                    item: presentation.items[index]!,
                    ...(at === undefined ? {} : { at }),
                });
    }
    const byId = new Map(previous.map((item) => [item.id, item]));
    const kept = listed.map((item) => {
        const before = byId.get(item.id);
        return before !== undefined && attachmentSame(before, item) ? before : item;
    });
    return kept.length === previous.length && kept.every((item, index) => item === previous[index])
        ? previous
        : kept;
}
