import {
    COMPOSER_QUOTE_MAX_COUNT,
    composerQuoteTextClip,
    type ComposerAttachment,
    type ComposerMessageQuote,
} from "../modules/composer/composerState.js";
import type { HappyAgentImageInput } from "./happyAgentTypes.js";

/**
 * Bytes per base64 chunk. Divisibility by three means each chunk can be encoded
 * independently without padding in the middle of the joined result.
 */
const CHUNK = 0x6000;

/**
 * How large an image may be before it stops travelling inside the turn. Inline
 * bytes are base64 in a JSON body every hop holds in memory at once, and a
 * screenshot is comfortably under this; anything larger is better served as a
 * file the agent opens when it wants it.
 */
const INLINE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Inline images share the turn's JSON body, whose limit is lower than file uploads. */
const INLINE_IMAGES_MAX_BYTES = 29 * 1024 * 1024;

function base64Encode(bytes: Uint8Array): string {
    const encoded: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += CHUNK) {
        const binary = String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
        encoded.push(btoa(binary));
    }
    return encoded.join("");
}

/**
 * The shared local/remote file upload ceiling. The desktop upload proxy and
 * daemon file-write route allow 72 MiB JSON bodies, enough for 50 MiB of source
 * bytes expanded to base64 plus the destination path and request metadata.
 */
export const HAPPY_AGENT_COMPOSER_FILE_MAX_BYTES = 50 * 1024 * 1024;

/** The largest image any chat takes as a file, whatever its route takes of other files. */
export const HAPPY_AGENT_COMPOSER_IMAGE_MAX_BYTES = 50 * 1024 * 1024;

function mediaPreviewUrl(file: File): string | undefined {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) return undefined;
    if (typeof URL.createObjectURL !== "function") return undefined;
    try {
        return URL.createObjectURL(file);
    } catch {
        return undefined;
    }
}

/**
 * Creates one picked, dropped, or pasted draft attachment without reading its
 * bytes. Selection is synchronous, so an immediate Enter cannot overtake an
 * attachment that is still being prepared. Where `inlineImages` holds, a small
 * image is marked to travel inline with the turn; everything else becomes a
 * file placed for the session when the draft is submitted. A route that
 * uploads files (Happy Cloud) takes every image as a file, however it arrived,
 * so the agent gets it saved under a path as well as shown.
 */
export function happyAgentComposerAttachmentCreate(
    id: string,
    file: File,
    sourcePath: string | undefined,
    inlineImages: boolean,
): ComposerAttachment {
    const previewUrl = mediaPreviewUrl(file);
    if (inlineImages && file.type.startsWith("image/") && file.size <= INLINE_IMAGE_MAX_BYTES) {
        return {
            kind: "inlineImage",
            id,
            name: file.name || "image",
            size: file.size,
            mediaType: file.type,
            file,
            ...(previewUrl ? { previewUrl } : {}),
        };
    }
    return {
        kind: "workspaceFile",
        id,
        name: file.name || "attachment",
        size: file.size,
        mediaType: file.type || "application/octet-stream",
        file,
        ...(sourcePath ? { sourcePath } : {}),
        ...(previewUrl ? { previewUrl } : {}),
    };
}

function attachmentSizeAssert(
    attachment: Extract<ComposerAttachment, { kind: "workspaceFile" }>,
    maxBytes: number,
): void {
    if (attachment.mediaType.startsWith("image/")) {
        if (attachment.size > HAPPY_AGENT_COMPOSER_IMAGE_MAX_BYTES)
            throw new Error(
                `${attachment.name} is too large to attach. Photos can be at most ${String(HAPPY_AGENT_COMPOSER_IMAGE_MAX_BYTES / (1024 * 1024))} MB.`,
            );
        return;
    }
    if (attachment.size > maxBytes)
        throw new Error(
            `${attachment.name} is too large to attach. Files can be at most ${String(maxBytes / (1024 * 1024))} MB.`,
        );
}

function inlineImagesValidate(attachments: readonly ComposerAttachment[]): void {
    const inlineBytes = attachments
        .filter((attachment) => attachment.kind === "inlineImage")
        .reduce((total, attachment) => total + attachment.size, 0);
    if (inlineBytes > INLINE_IMAGES_MAX_BYTES)
        throw new Error(
            "These images are too large to attach together. Happy Agent currently accepts up to 29 MiB of inline images per message.",
        );
}

/**
 * Validates a whole draft before it creates a session or writes its first file.
 *
 * The ceiling is a fact about carrying bytes through here, not about the file,
 * so it is asked only of the attachments that will be carried. One the host can
 * copy where it stands never becomes base64, never becomes a JSON body, and has
 * no reason to be measured against the size of one. `fileMaxBytes` is the
 * ceiling of the route the files will take: a Happy Cloud conversation uploads
 * them in chunks and takes more than a JSON body can carry. A large video that
 * is being made smaller is measured once it is, by the work itself.
 */
export function happyAgentComposerAttachmentsValidate(
    attachments: readonly ComposerAttachment[],
    fileMaxBytes: number = HAPPY_AGENT_COMPOSER_FILE_MAX_BYTES,
): void {
    for (const attachment of attachments)
        if (
            attachment.kind === "workspaceFile" &&
            attachment.sourcePath === undefined &&
            attachment.compression === undefined
        )
            attachmentSizeAssert(attachment, fileMaxBytes);
    inlineImagesValidate(attachments);
}

/**
 * Encodes one non-inline attachment only when a send actually needs it. The
 * explicit shared ceiling makes local and Remote Happy Agent sends behave alike.
 */
export async function happyAgentWorkspaceAttachmentData(
    attachment: Extract<ComposerAttachment, { kind: "workspaceFile" }>,
): Promise<string> {
    attachmentSizeAssert(attachment, HAPPY_AGENT_COMPOSER_FILE_MAX_BYTES);
    return base64Encode(new Uint8Array(await attachment.file.arrayBuffer()));
}

/**
 * The same attachment with a preview of its own again, for one coming back to
 * a draft after its earlier preview was released.
 */
export function happyAgentComposerAttachmentPreviewRenew(
    attachment: ComposerAttachment,
): ComposerAttachment {
    if (attachment.kind === "reviewComments" || attachment.kind === "messageQuote")
        return attachment;
    const { previewUrl: _released, ...rest } = attachment;
    const previewUrl = mediaPreviewUrl(attachment.file);
    return previewUrl === undefined ? rest : { ...rest, previewUrl };
}

/** Releases the browser resource held by one media preview, when it has one. */
export function happyAgentComposerAttachmentPreviewRelease(attachment: ComposerAttachment): void {
    if (attachment.kind === "reviewComments" || attachment.kind === "messageQuote") return;
    if (attachment.previewUrl && typeof URL.revokeObjectURL === "function")
        URL.revokeObjectURL(attachment.previewUrl);
}

/**
 * Names a turn's files so the agent learns about one it was never shown. The
 * paths are appended rather than woven into what was typed: the sentence someone
 * wrote is theirs, and a bare list under it reads the same whether they wrote
 * "look at this" or nothing at all.
 *
 * Each path arrives ready to be read as written — `./name` for a copy placed in
 * the working directory, an absolute path for a file named where it already
 * lies — so this decides how the list reads and never where anything is.
 */
export function happyAgentAttachmentTextAppend(text: string, paths: readonly string[]): string {
    if (paths.length === 0) return text;
    const lines = paths.map((path) => `- ${path}`).join("\n");
    const heading = paths.length === 1 ? "Attached file:" : "Attached files:";
    return text.trim().length === 0 ? `${heading}\n${lines}` : `${text}\n\n${heading}\n${lines}`;
}

/**
 * Writes a draft's review notes out as one request the agent can act on, under
 * whatever the reader said about them.
 *
 * Each note names the file and the line it was left on, because that address is
 * the whole reason a note beats a sentence in the composer: "this is wrong"
 * about a named line is actionable, and the same words about a changed file are
 * a guess. A note whose file moved underneath it says so rather than quietly
 * offering a line number that no longer means anything.
 *
 * The request is written here, at send, rather than when the notes were
 * attached: until then they are a chip the reader can drop whole, not text
 * they have to edit around.
 */
export function happyAgentCommentsTextAppend(
    text: string,
    attachments: readonly ComposerAttachment[],
): string {
    const comments = attachments.flatMap((attachment) =>
        attachment.kind === "reviewComments" ? attachment.comments : [],
    );
    if (comments.length === 0) return text;
    const lines = comments.map((comment) => {
        const place =
            comment.lineNumber === 0
                ? comment.path
                : `${comment.path}:${String(comment.lineNumber)}${
                      comment.side === "deletions" ? " (removed line)" : ""
                  }`;
        const caveat = comment.stale ? " — written before the file changed again" : "";
        return `- ${place}${caveat}\n  ${comment.text.split("\n").join("\n  ")}`;
    });
    const request = `Please address these review comments:\n\n${lines.join("\n")}`;
    return text.trim().length === 0 ? request : `${text}\n\n${request}`;
}

/**
 * The words a draft sends: its quotes, each as a Markdown blockquote followed
 * by the reply to that passage, then what the reader typed, then their review
 * notes. Plain Markdown is what every agent on every route already reads, so
 * a local conversation and a Happy Cloud one receive the same words.
 *
 * A reply always stands a blank line below its quote: without one, CommonMark
 * reads the reply as a lazy continuation of the quote. A passage taken from a
 * code block is fenced inside the quote, so its indentation reaches the agent
 * intact.
 */
export function happyAgentMessageTextOf(
    text: string,
    attachments: readonly ComposerAttachment[],
): string {
    const quotes = attachments
        .filter((attachment) => attachment.kind === "messageQuote")
        .slice(0, COMPOSER_QUOTE_MAX_COUNT);
    const blocks = quotes.flatMap((quote) => {
        const block = quoteBlock(quote);
        if (block === undefined) return [];
        const comment = quote.comment?.replace(/\r\n?/gu, "\n").trim() ?? "";
        return [comment.length === 0 ? block : `${block}\n\n${comment}`];
    });
    const quoted = blocks.join("\n\n");
    const body =
        blocks.length === 0 ? text : text.trim().length === 0 ? quoted : `${quoted}\n\n${text}`;
    return happyAgentCommentsTextAppend(body, attachments);
}

/** One quote's passage as a blockquote, or nothing when it has no words left. */
function quoteBlock(quote: ComposerMessageQuote): string | undefined {
    const passage = composerQuoteTextClip(quote.text, quote.codeBlock);
    if (passage.length === 0) return undefined;
    let lines = passage.split("\n");
    if (quote.codeBlock) {
        // A fence longer than any run of backticks in the code cannot be
        // closed by the code itself.
        const longest = Math.max(0, ...(passage.match(/`+/gu) ?? []).map((run) => run.length));
        const fence = "`".repeat(Math.max(3, longest + 1));
        const language = quote.language?.replace(/[^\w#+.-]/gu, "") ?? "";
        lines = [`${fence}${language}`, ...lines, fence];
    }
    return lines.map((line) => (line.length === 0 ? ">" : `> ${line}`)).join("\n");
}

/** Encodes the inline images of a draft, in draft order, only during submission. */
export async function happyAgentImageInputsOf(
    attachments: readonly ComposerAttachment[],
): Promise<readonly HappyAgentImageInput[]> {
    inlineImagesValidate(attachments);
    const inline = attachments.filter((attachment) => attachment.kind === "inlineImage");
    const images: HappyAgentImageInput[] = [];
    for (const attachment of inline)
        images.push({
            mediaType: attachment.mediaType,
            data: base64Encode(new Uint8Array(await attachment.file.arrayBuffer())),
        });
    return images;
}
