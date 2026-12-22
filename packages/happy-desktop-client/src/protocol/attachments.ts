/**
 * Files people attach to messages, under `/v0/agents/:agentId/attachments`. An attachment's ID is
 * the SHA-256 of its bytes, so the same bytes in one conversation are one attachment. The shapes
 * match Happy Cloud's conversation attachments.
 */

import { type Static, Type } from "@sinclair/typebox";

import { timestampSchema } from "./common.js";
import { mediaPreviewSchema } from "./mediaMetadata.js";

/** The largest attachment: 1 GiB. */
export const ATTACHMENT_MAX_SIZE = 1_073_741_824;
/** The most bytes one upload request may carry: 25 MiB. */
export const ATTACHMENT_MAX_REQUEST = 26_214_400;
/** The most requests carrying bytes that one chunked upload takes. */
export const ATTACHMENT_MAX_CHUNKS = 4096;
/** The most files one message may name. */
export const MAX_MESSAGE_FILES = 32;

/** Lowercase hexadecimal SHA-256 of the attachment's bytes. */
export const attachmentIdSchema = Type.String({ pattern: "^[0-9a-f]{64}$" });
const attachmentNameSchema = Type.String({ minLength: 1, maxLength: 255 });
const attachmentSizeSchema = Type.Integer({ minimum: 0, maximum: ATTACHMENT_MAX_SIZE });

const knownAttachmentKindSchema = Type.Union([
    Type.Literal("image"),
    Type.Literal("video"),
    Type.Literal("document"),
    Type.Literal("file"),
]);
export type KnownAttachmentKind = Static<typeof knownAttachmentKindSchema>;

/** How clients show a file; retain literal hints while accepting future kinds as files. */
export const attachmentKindSchema = Type.Unsafe<KnownAttachmentKind | (string & {})>(
    Type.Union([...knownAttachmentKindSchema.anyOf, Type.String()]),
);
export type AttachmentKind = Static<typeof attachmentKindSchema>;

/** What an attached file is shown as. Happy Cloud may omit `kind` and the image fields. */
const attachmentDetails = {
    mimeType: Type.String({ minLength: 1, maxLength: 255 }),
    size: attachmentSizeSchema,
    kind: Type.Optional(attachmentKindSchema),
    /** Displayed width in pixels, after image orientation or video rotation. */
    width: Type.Optional(Type.Integer({ minimum: 1 })),
    /** Displayed height in pixels, after image orientation or video rotation. */
    height: Type.Optional(Type.Integer({ minimum: 1 })),
    /** A video's length in whole milliseconds. */
    durationMs: Type.Optional(Type.Integer({ minimum: 0 })),
    /** Standard base64 ThumbHash of the picture or video poster. */
    thumbhash: Type.Optional(Type.String({ minLength: 1, maxLength: 128 })),
    /** Pixels per point from the image's density; absent means 1. */
    scale: Type.Optional(Type.Number({ exclusiveMinimum: 1, maximum: 4 })),
    preview: Type.Optional(mediaPreviewSchema),
    /** Client-playable GIF, WebP, APNG, or detected AVIF animation; never video or HEIC/HEIF. */
    animated: Type.Optional(Type.Literal(true)),
};

/**
 * What marks a picture as a sticker: what it shows, as a model reads it, and the emoji it stands
 * for. The server writes it; a client never states it itself. `stickerId` and `packId` are absent
 * on a one-off sticker, and `packId` on one from another member's own pack.
 */
export const stickerMarkSchema = Type.Object({
    description: Type.String(),
    /** The first is its main one. */
    emoji: Type.Array(Type.String()),
    stickerId: Type.Optional(Type.String()),
    packId: Type.Optional(Type.String()),
});
export type StickerMark = Static<typeof stickerMarkSchema>;

/** One file uploaded to a conversation. */
export const attachmentSchema = Type.Object({
    id: attachmentIdSchema,
    name: attachmentNameSchema,
    ...attachmentDetails,
});
export type Attachment = Static<typeof attachmentSchema>;

/** One inclusive byte range, as in `Content-Range`. */
export const attachmentByteRangeSchema = Type.Object({
    start: Type.Integer({ minimum: 0 }),
    end: Type.Integer({ minimum: 0 }),
});
export type AttachmentByteRange = Static<typeof attachmentByteRangeSchema>;

/** A chunked upload still missing bytes. */
export const attachmentUploadSchema = Type.Object({
    id: attachmentIdSchema,
    name: attachmentNameSchema,
    size: attachmentSizeSchema,
    /** The byte ranges held, in order and merged. */
    received: Type.Array(attachmentByteRangeSchema),
    /** 24 hours after the upload last received bytes. */
    expiresAt: timestampSchema,
});
export type AttachmentUpload = Static<typeof attachmentUploadSchema>;

/** `201` from either upload route once the attachment exists. */
export const attachmentResponseSchema = Type.Object({ attachment: attachmentSchema });
export type AttachmentResponse = Static<typeof attachmentResponseSchema>;

/** A chunk's answer: the upload while bytes are missing, then the attachment. */
export const attachmentChunkResponseSchema = Type.Union([
    attachmentResponseSchema,
    Type.Object({ upload: attachmentUploadSchema }),
]);
export type AttachmentChunkResponse = Static<typeof attachmentChunkResponseSchema>;

/**
 * An attached file in a message's `content`. `send` takes `attachment` and `name`; the stored
 * message adds what the attachment is.
 */
export const fileBlockSchema = Type.Object({
    type: Type.Literal("file"),
    attachment: attachmentIdSchema,
    name: attachmentNameSchema,
    mimeType: Type.Optional(attachmentDetails.mimeType),
    size: Type.Optional(attachmentDetails.size),
    kind: attachmentDetails.kind,
    width: attachmentDetails.width,
    height: attachmentDetails.height,
    durationMs: attachmentDetails.durationMs,
    thumbhash: attachmentDetails.thumbhash,
    scale: attachmentDetails.scale,
    preview: attachmentDetails.preview,
    animated: attachmentDetails.animated,
    /** Set when the picture is a sticker, drawn without a bubble at sticker size. */
    sticker: Type.Optional(stickerMarkSchema),
});
export type FileBlock = Static<typeof fileBlockSchema>;
