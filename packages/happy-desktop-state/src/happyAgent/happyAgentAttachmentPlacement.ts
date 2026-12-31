import { fileDigest } from "../media/fileDigest.js";
import { UserError } from "../types.js";
import type { HappyAgentHostServices } from "./happyAgentHostServices.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import type { HappyCloudFileBlock } from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

const MIB = 1024 * 1024;

/**
 * The largest file a Happy Cloud conversation takes from here. The server takes
 * up to 1 GiB in chunks; 500 MiB is what an agent can still copy onto a
 * computer to work with, and a larger video is re-encoded under it first.
 */
export const HAPPY_CLOUD_ATTACHMENT_MAX_BYTES = 500 * MIB;

/** The most files and images one Happy Cloud message carries, as the server allows. */
export const HAPPY_CLOUD_MESSAGE_MAX_FILES = 32;

/** The largest image it takes as a file. */
const HAPPY_CLOUD_ATTACHMENT_IMAGE_MAX_BYTES = 50 * MIB;

/** Bytes per `PUT`: under the route's 25 MiB a request, and cheap to send again. */
const CHUNK = 8 * MIB;

type ByteRange = readonly [start: number, end: number];

/** The attachment a finished upload answers, or the ranges an unfinished one holds. */
/** A stored attachment as the upload answers it; a picture says so with what drawing it needs. */
interface UploadedAttachment {
    readonly id: string;
    readonly name?: string;
    readonly image?: {
        readonly width: number;
        readonly height: number;
        readonly thumbhash: string;
    };
}

type UploadAnswer =
    /** `wire` is the attachment as the server wrote it, for a route that says more of it. */
    | { readonly attachment: UploadedAttachment; readonly wire: unknown }
    | { readonly received: readonly ByteRange[] };

function uploadAnswerRead(value: unknown): UploadAnswer {
    const answer = value as {
        readonly attachment?: {
            readonly id?: unknown;
            readonly name?: unknown;
            readonly kind?: unknown;
            readonly width?: unknown;
            readonly height?: unknown;
            readonly thumbhash?: unknown;
        };
        readonly upload?: { readonly received?: unknown };
    } | null;
    const attachment = answer?.attachment;
    const id = attachment?.id;
    if (typeof id === "string" && id.length > 0) {
        const name = attachment?.name;
        const { kind, width, height, thumbhash } = attachment ?? {};
        return {
            wire: attachment,
            attachment: {
                id,
                ...(typeof name === "string" ? { name } : {}),
                ...(kind === "image" &&
                typeof width === "number" &&
                typeof height === "number" &&
                typeof thumbhash === "string"
                    ? { image: { width, height, thumbhash } }
                    : {}),
            },
        };
    }
    const received = answer?.upload?.received;
    if (!Array.isArray(received))
        throw new UserError(t().desktop.attachments.notAccepted, "attachment_failed");
    return {
        received: received.map((range: { readonly start?: unknown; readonly end?: unknown }) => {
            if (typeof range?.start !== "number" || typeof range.end !== "number")
                throw new UserError(t().desktop.attachments.notAccepted, "attachment_failed");
            return [range.start, range.end] as const;
        }),
    };
}

/** The first range the server still lacks, at most one chunk long. */
function chunkNext(received: readonly ByteRange[], total: number): ByteRange | undefined {
    let start = 0;
    for (const [from, to] of [...received].sort((a, b) => a[0] - b[0])) {
        if (from > start) return [start, Math.min(from - 1, start + CHUNK - 1)];
        start = Math.max(start, to + 1);
    }
    return start < total ? [start, Math.min(total - 1, start + CHUNK - 1)] : undefined;
}

function attachmentBlock(
    attachment: UploadedAttachment,
    fallbackName: string,
): HappyCloudFileBlock {
    const name = attachment.name;
    return {
        type: "file",
        attachment: attachment.id,
        name: name !== undefined && name.length > 0 ? name : fallbackName,
        ...(attachment.image === undefined ? {} : { kind: "image", ...attachment.image }),
    };
}

/** One file the reader attached, as a Happy Cloud upload needs it. */
export interface HappyCloudAttachmentFile {
    readonly name: string;
    readonly mediaType: string;
    readonly size: number;
    readonly file: Blob;
}

/** The host's attachment routes, as one connection may use them. */
export interface HappyAgentAttachmentPlacement extends Pick<
    HappyAgentHostServices,
    "attachmentSourceReachable" | "attachmentWrite"
> {
    /**
     * Uploads one file to an agent's Happy Cloud conversation, answering the
     * block its message names it with. Present exactly on a Happy Cloud
     * connection, where nothing is ever copied into a checkout.
     */
    readonly attachmentUpload?: (
        agentId: string,
        attachment: HappyCloudAttachmentFile,
    ) => Promise<HappyCloudFileBlock>;
    /** One file a Happy Cloud message names, by its conversation and attachment ID. */
    readonly attachmentDownload?: (agentId: string, attachment: string) => Promise<Blob>;
}

/**
 * The attachment routes for one connection.
 *
 * A Happy Cloud server has no checkout on this computer to copy a file into,
 * and its sign-in is not one the host's Happy Agent holds: asking the host to
 * place a file there would hand the host a connection it does not know, and
 * the host answers that by ending the server's sign-in. So a Happy Cloud
 * connection never reaches the host's routes; its files go to the server
 * itself, which keeps them for the conversation they were sent to.
 */
export function happyAgentAttachmentPlacementCreate(
    hostServices: Pick<HappyAgentHostServices, "attachmentSourceReachable" | "attachmentWrite">,
    cloudRequest: HappyCloudRequest | undefined,
): HappyAgentAttachmentPlacement {
    if (cloudRequest === undefined)
        return {
            attachmentSourceReachable: (groupId, sourcePath) =>
                hostServices.attachmentSourceReachable(groupId, sourcePath),
            attachmentWrite: (groupId, name, content) =>
                hostServices.attachmentWrite(groupId, name, content),
        };
    return {
        attachmentSourceReachable: () => Promise.resolve(false),
        attachmentWrite: () =>
            Promise.reject(
                new UserError(t().desktop.attachments.cloudChatOnly, "attachment_unsupported"),
            ),
        attachmentUpload: (agentId, attachment) =>
            happyCloudAttachmentUpload(cloudRequest, agentId, attachment),
        attachmentDownload: async (agentId, attachment) => {
            const bytes = await cloudRequest(
                "GET",
                `v0/agents/${encodeURIComponent(agentId)}/attachments/${encodeURIComponent(attachment)}`,
                undefined,
                { accept: "*/*" },
            );
            if (!(bytes instanceof Blob))
                throw new UserError(t().desktop.attachments.notSent, "attachment_failed");
            return bytes;
        },
    };
}

export function happyCloudAttachmentValidate(attachment: HappyCloudAttachmentFile): void {
    if (attachment.size > HAPPY_CLOUD_ATTACHMENT_MAX_BYTES)
        throw new UserError(
            t().desktop.attachments.fileTooLarge({ name: attachment.name }),
            "attachment_too_large",
        );
    if (
        attachment.mediaType.startsWith("image/") &&
        attachment.size > HAPPY_CLOUD_ATTACHMENT_IMAGE_MAX_BYTES
    )
        throw new UserError(
            t().desktop.attachments.photoTooLarge({ name: attachment.name }),
            "attachment_too_large",
        );
    if (attachment.file.size !== attachment.size)
        throw new UserError(t().desktop.attachments.changed, "attachment_failed");
}

/** Shared by direct attachment placement and the durable Cloud message worker. */
export async function happyCloudAttachmentUpload(
    cloudRequest: HappyCloudRequest,
    agentId: string,
    attachment: HappyCloudAttachmentFile,
    signal?: AbortSignal,
): Promise<HappyCloudFileBlock> {
    happyCloudAttachmentValidate(attachment);
    // A file of one chunk goes whole. A larger one is named by its
    // digest up front and goes in chunks the server records as they
    // land; one the conversation holds already is answered at once.
    if (attachment.size <= CHUNK) {
        const answer = uploadAnswerRead(
            await cloudRequest(
                "PUT",
                `v0/agents/${encodeURIComponent(agentId)}/attachments?name=${encodeURIComponent(attachment.name)}`,
                attachment.file,
                { "content-type": attachment.mediaType },
            ),
        );
        if (!("attachment" in answer))
            throw new UserError(t().desktop.attachments.notAccepted, "attachment_failed");
        return attachmentBlock(answer.attachment, attachment.name);
    }
    const uploaded = await attachmentChunksPut(
        cloudRequest,
        (digest) =>
            `v0/agents/${encodeURIComponent(agentId)}/attachments/${digest}?name=${encodeURIComponent(attachment.name)}`,
        attachment,
        signal,
    );
    return attachmentBlock(uploaded.attachment, attachment.name);
}

/**
 * Uploads one file to a route that names it by its digest, answering the
 * attachment as the server wrote it. Bytes the server holds are not sent
 * again; `progress` is told how many it has.
 */
export async function happyCloudAttachmentByDigest(
    cloudRequest: HappyCloudRequest,
    pathOf: (digest: string) => string,
    attachment: HappyCloudAttachmentFile,
    signal?: AbortSignal,
    progress?: (sent: number) => void,
): Promise<unknown> {
    return (await attachmentChunksPut(cloudRequest, pathOf, attachment, signal, progress)).wire;
}

async function attachmentChunksPut(
    cloudRequest: HappyCloudRequest,
    pathOf: (digest: string) => string,
    attachment: HappyCloudAttachmentFile,
    signal?: AbortSignal,
    progress?: (sent: number) => void,
): Promise<Extract<UploadAnswer, { readonly attachment: UploadedAttachment }>> {
    const path = pathOf(await fileDigest(attachment.file, signal));
    const total = attachment.size;
    const put = async (body: Blob, range: string) =>
        uploadAnswerRead(
            await cloudRequest(
                "PUT",
                path,
                body,
                { "content-type": attachment.mediaType, "content-range": range },
                signal,
            ),
        );
    let answer = await put(new Blob(), `bytes */${String(total)}`);
    while (!("attachment" in answer)) {
        signal?.throwIfAborted();
        progress?.(answer.received.reduce((sum, [from, to]) => sum + to - from + 1, 0));
        const range = chunkNext(answer.received, total);
        if (range === undefined)
            throw new UserError(t().desktop.attachments.notAccepted, "attachment_failed");
        const [from, to] = range;
        answer = await put(
            attachment.file.slice(from, to + 1),
            `bytes ${String(from)}-${String(to)}/${String(total)}`,
        );
    }
    return answer;
}
