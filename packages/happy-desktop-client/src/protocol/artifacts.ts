/**
 * Artifacts: finished work published to one global catalog, with every version kept. Each version
 * holds files under one URL prefix, or a live URL with an inert HTML entry for older clients.
 * Collaborative artifacts — todo lists, rich documents, and calendars — keep their content beside
 * the catalog and hold only an inert HTML entry.
 */

import { type Static, Type } from "@sinclair/typebox";
import { attachmentKindSchema } from "./attachments.js";

import {
    cuid2Schema,
    entityAvatarSchema,
    eventCursorSchema,
    mutationIdSchema,
    Nullable,
    resourceVersionSchema,
    timestampSchema,
} from "./common.js";
import { userIdSchema } from "./userId.js";
import { networkIdSchema } from "./workspaces.js";

/** The types whose versions hold the content's files, or a live URL for `html`. */
export const fileArtifactTypeSchema = Type.Union([
    Type.Literal("markdown"),
    Type.Literal("html"),
    Type.Literal("image"),
    Type.Literal("image_series"),
    Type.Literal("video"),
    /**
     * A 3D model: the model's own files and their companions, such as a glTF's `.bin` and
     * textures or an OBJ's `.mtl`. Its entry is the first file in path order that is a model.
     */
    Type.Literal("model"),
    /** An uploaded file such as a PDF; not the co-edited `rich_document`. */
    Type.Literal("document"),
    Type.Literal("gen_ui"),
]);
export type FileArtifactType = Static<typeof fileArtifactTypeSchema>;

/**
 * The collaborative types, whose content people and agents keep editing through typed routes
 * under the artifact. Daemons with `capabilities.collaborativeArtifacts`.
 */
export const collaborativeArtifactTypeSchema = Type.Union([
    Type.Literal("todo"),
    Type.Literal("rich_document"),
    Type.Literal("calendar"),
]);
export type CollaborativeArtifactType = Static<typeof collaborativeArtifactTypeSchema>;

/** What an artifact is. The set grows; a client offers an unknown type's entry for download. */
export const artifactTypeSchema = Type.Union([
    ...fileArtifactTypeSchema.anyOf,
    ...collaborativeArtifactTypeSchema.anyOf,
]);
export type ArtifactType = Static<typeof artifactTypeSchema>;

/**
 * Where a `gen_ui` artifact version or vault app keeps the render document the daemon compiled
 * from its `index.genui.json`, the document a client draws.
 */
export const GEN_UI_RENDER_PATH = ".genui/render.json";

/** A human display title: nonblank, bounded, and free of ASCII control characters. */
export const artifactTitleSchema = Type.String({
    maxLength: 256,
    minLength: 1,
    pattern: "^(?=.*\\S)[^\\x00-\\x1f\\x7f]+$",
});
export type ArtifactTitle = Static<typeof artifactTitleSchema>;

/**
 * A file's place in an artifact: `/`-joined segments of 1–255 characters, none empty, `.`, or `..`,
 * and none holding `\` or a control character. Case-sensitive.
 */
export const artifactPathSchema = Type.String({
    maxLength: 1024,
    minLength: 1,
    pattern:
        "^(?!\\.\\.?(?:/|$))(?!.*/\\.\\.?(?:/|$))[^/\\\\\\x00-\\x1f\\x7f]{1,255}(?:/[^/\\\\\\x00-\\x1f\\x7f]{1,255})*$",
});
export type ArtifactPath = Static<typeof artifactPathSchema>;

/**
 * The colour a client paints behind a version's content instead of a transparent slot: a lowercase
 * hexadecimal `#rgb`, `#rgba`, `#rrggbb`, or `#rrggbbaa`, never other CSS. Most artifacts have none.
 */
export const artifactBackgroundSchema = Type.String({
    pattern: "^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$",
});
export type ArtifactBackground = Static<typeof artifactBackgroundSchema>;

/**
 * How a version's author wants it shown in a chat: inline collapsed to its title, inline at its
 * full height, or as a card that opens it beside the chat. Whether one viewer collapsed an inline
 * artifact is that viewer's own state, never the artifact's.
 */
export const artifactDisplaySchema = Type.Union([
    Type.Literal("inline_compact"),
    Type.Literal("inline_expanded"),
    Type.Literal("side"),
]);
export type ArtifactDisplay = Static<typeof artifactDisplaySchema>;

/** A normalized, absolute HTTP(S) URL without embedded credentials; never fetched by the daemon. */
export const artifactUrlSchema = Type.String({
    minLength: 1,
    maxLength: 4096,
    pattern: "^https?://[^\\s/@?#\\\\]+(?:[/?#][^\\s\\\\]*)?$",
});
export type ArtifactUrl = Static<typeof artifactUrlSchema>;

/**
 * Live content, preferred over the inert file entry. The network is frozen at creation; clients
 * fail closed if it is unavailable and use a browser profile isolated to this artifact's ID.
 * Never forward daemon or artifact-data credentials to the live page.
 */
export const artifactLiveSchema = Type.Object({
    url: artifactUrlSchema,
    networkId: networkIdSchema,
});
export type ArtifactLive = Static<typeof artifactLiveSchema>;

/**
 * Post-like plain text a client shows under the title, like a tweet or a short post: trimmed, with
 * `\n` line breaks and no other control characters, and no Markdown. At most 5,000 characters,
 * counted as code points; the schema bounds UTF-16 units. Clients may linkify `http(s)` URLs.
 */
export const artifactSummarySchema = Type.String({
    maxLength: 10_000,
    minLength: 1,
    pattern: "^(?!\\s)(?![\\s\\S]*\\s$)[^\\x00-\\x09\\x0b-\\x1f\\x7f-\\x9f\\u2028\\u2029]+$",
});
export type ArtifactSummary = Static<typeof artifactSummarySchema>;

/**
 * A summary as a request writes it. The daemon turns CRLF into `\n`, trims it, and refuses one
 * that is then empty, over 5,000 characters, or holds another control character.
 */
export const artifactSummaryInputSchema = Type.String({ maxLength: 20_000, minLength: 1 });

/**
 * A cover's standard shape: `"wide"` (16:9) or `"square"` (1:1). The set may grow; a client that
 * meets a shape it does not know shows the artifact without its cover.
 */
export const artifactCoverAspectSchema = Type.Union([
    Type.Literal("wide"),
    Type.Literal("square"),
    Type.String(),
]);
export type ArtifactCoverAspect = Static<typeof artifactCoverAspectSchema>;

/** The pixel size of a file's still preview, served by the preview route. */
export const artifactFilePreviewSchema = Type.Object({
    width: Type.Integer({ minimum: 1 }),
    height: Type.Integer({ minimum: 1 }),
});
export type ArtifactFilePreview = Static<typeof artifactFilePreviewSchema>;

/**
 * The image a feed shows for a version, full width: one of the version's files, served by the
 * file route, with its intrinsic size in pixels decoded by the daemon and the standard shape that
 * size matches. Always a raster image, at most 4096 pixels a side.
 */
export const artifactCoverSchema = Type.Object({
    /** One of `image/png`, `image/jpeg`, `image/webp`, or `image/gif`. */
    mimeType: Type.String(),
    /** The file's `path` in the same version. */
    path: artifactPathSchema,
    /** Shared display measurements, absent on older daemons. */
    kind: Type.Optional(attachmentKindSchema),
    animated: Type.Optional(Type.Literal(true)),
    scale: Type.Optional(Type.Number({ exclusiveMinimum: 1, maximum: 4 })),
    durationMs: Type.Optional(Type.Integer({ minimum: 0 })),
    width: Type.Integer({ minimum: 1 }),
    height: Type.Integer({ minimum: 1 }),
    aspect: artifactCoverAspectSchema,
    /**
     * The first frame's ThumbHash in base64, drawn while the image loads: `null` when the daemon
     * could not decode it, and absent on older daemons.
     */
    thumbhash: Type.Optional(Nullable(Type.String())),
    /**
     * The cover file's still preview, as its file object's `preview`, for a list or grid to load
     * instead of the whole cover; absent when it has none and on older daemons.
     */
    preview: Type.Optional(artifactFilePreviewSchema),
});
export type ArtifactCover = Static<typeof artifactCoverSchema>;

/** A background as a request names it: the same colours in either case, or `null` for none. */
export const artifactBackgroundInputSchema = Nullable(
    Type.String({ pattern: "^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$" }),
);

/** A lowercase hexadecimal SHA-256 digest. */
export const artifactSha256Schema = Type.String({ pattern: "^[0-9a-f]{64}$" });

/**
 * One file of one version. Equal digests mean equal content. The daemon measures the pictures of
 * image and image series versions, every cover, and a video artifact's video; each measurement is
 * optional, absent when the daemon could not take it and on older daemons.
 */
export const artifactFileSchema = Type.Object({
    /** From the artifact path's extension; shared display metadata does not change this type. */
    mimeType: Type.String(),
    path: artifactPathSchema,
    sha256: artifactSha256Schema,
    /** Bytes, at least 1. */
    size: Type.Integer({ minimum: 1 }),
    kind: Type.Optional(attachmentKindSchema),
    animated: Type.Optional(Type.Literal(true)),
    scale: Type.Optional(Type.Number({ exclusiveMinimum: 1, maximum: 4 })),
    /** The picture's or video's pixel size as displayed, after EXIF orientation or rotation. */
    width: Type.Optional(Type.Integer({ minimum: 1 })),
    height: Type.Optional(Type.Integer({ minimum: 1 })),
    /** A video's length in whole milliseconds. */
    durationMs: Type.Optional(Type.Integer({ minimum: 0 })),
    /** The first frame's ThumbHash in standard base64, at most 128 characters. */
    thumbhash: Type.Optional(Type.String({ maxLength: 128, minLength: 1 })),
    /**
     * A still WebP of the first frame, a video's poster included, fitted within 640×640 and never
     * enlarged; load it with `artifactPreviewUrl` or `getArtifactPreview`.
     */
    preview: Type.Optional(artifactFilePreviewSchema),
});
export type ArtifactFile = Static<typeof artifactFileSchema>;

/** Created in a bot's conversation, or in work under it. */
export const artifactBotSourceSchema = Type.Object({
    agentId: Nullable(cuid2Schema),
    botId: cuid2Schema,
    kind: Type.Literal("bot"),
});

/** Created in a task's conversation, or in work under it. */
export const artifactTaskSourceSchema = Type.Object({
    agentId: Nullable(cuid2Schema),
    kind: Type.Literal("task"),
    taskId: cuid2Schema,
});

/** Created in a project's root folder. */
export const artifactProjectSourceSchema = Type.Object({
    agentId: Nullable(cuid2Schema),
    kind: Type.Literal("project"),
    projectId: cuid2Schema,
});

/** Created in a workspace below a project. */
export const artifactWorkspaceSourceSchema = Type.Object({
    agentId: Nullable(cuid2Schema),
    kind: Type.Literal("workspace"),
    projectId: cuid2Schema,
    workspaceId: cuid2Schema,
});

/** Created in a conversation that belongs to no bot, task, project, or workspace. */
export const artifactAgentSourceSchema = Type.Object({
    agentId: cuid2Schema,
    kind: Type.Literal("agent"),
});

/**
 * Where an artifact or one of its versions was made. New kinds may be added: a client treats an
 * unknown `kind` as "made elsewhere" and may still read `agentId`.
 */
export const artifactSourceSchema = Type.Union([
    artifactBotSourceSchema,
    artifactTaskSourceSchema,
    artifactProjectSourceSchema,
    artifactWorkspaceSourceSchema,
    artifactAgentSourceSchema,
]);
export type ArtifactSource = Static<typeof artifactSourceSchema>;
export type ArtifactSourceKind = ArtifactSource["kind"];

/** An agent; `botId` names the bot it works for, or is `null`. */
export const artifactAgentAuthorSchema = Type.Object({
    agentId: cuid2Schema,
    botId: Nullable(cuid2Schema),
    kind: Type.Literal("agent"),
});

/** A person; `null` for the one person of a standalone installation. */
export const artifactUserAuthorSchema = Type.Object({
    kind: Type.Literal("user"),
    userId: Nullable(userIdSchema),
});

/** Who made a change. New kinds may be added; a client shows an unknown one as someone else. */
export const artifactAuthorSchema = Type.Union([
    artifactAgentAuthorSchema,
    artifactUserAuthorSchema,
]);
export type ArtifactAuthor = Static<typeof artifactAuthorSchema>;
export type ArtifactAuthorKind = ArtifactAuthor["kind"];

/**
 * A `rich_document` artifact's place among the installation's important documents: the admin's
 * description, and the display name agents see when the admin gave one.
 */
export const artifactPromptDocumentSchema = Type.Object(
    {
        description: Type.String({ minLength: 1, maxLength: 1_024, pattern: "\\S" }),
        name: Type.Optional(artifactTitleSchema),
    },
    { additionalProperties: false },
);
export type ArtifactPromptDocument = Static<typeof artifactPromptDocumentSchema>;

/** An artifact's picture, shown beside its title: the ThumbHash of the stored WebP. */
export const artifactImageSchema = Type.Object({ thumbhash: Type.String() });
export type ArtifactImage = Static<typeof artifactImageSchema>;

/** A PNG, JPEG, or WebP picture as base64, at most 8 MiB decoded; the daemon stores a WebP. */
export const artifactImageInputSchema = Type.Object(
    { data: Type.String({ minLength: 1, maxLength: 11_184_812 }) },
    { additionalProperties: false },
);
export type ArtifactImageInput = Static<typeof artifactImageInputSchema>;

/** The artifact as its latest version and lifecycle leave it. */
export const artifactSchema = Type.Object({
    /** The latest version's background; `null` for a transparent slot, absent on older daemons. */
    background: Type.Optional(Nullable(artifactBackgroundSchema)),
    /** The latest version's cover; `null` for none, absent on older daemons. */
    cover: Type.Optional(Nullable(artifactCoverSchema)),
    createdAt: timestampSchema,
    createdBy: artifactAuthorSchema,
    deletedAt: Nullable(timestampSchema),
    deletedBy: Nullable(artifactAuthorSchema),
    deletedSource: Nullable(artifactSourceSchema),
    /** The latest version's display preference; `null` leaves it to the client, absent on older daemons. */
    display: Type.Optional(Nullable(artifactDisplaySchema)),
    /** The latest version's entry: the file a client opens to show the artifact. */
    entry: artifactFileSchema,
    /** How many files the latest version holds. */
    fileCount: Type.Integer({ minimum: 1 }),
    id: cuid2Schema,
    /**
     * The artifact's own picture, not a version's: `null` for none, absent on older daemons.
     * Its bytes are served by `GET /v0/artifacts/:artifactId/image`.
     */
    image: Type.Optional(Nullable(artifactImageSchema)),
    /**
     * What it wears, of every kind (`capabilities.entityAvatarsEverywhere`): its
     * picture or icon, as `image` names a picture, or an emoji, for which `image` is null.
     */
    avatar: Type.Optional(Nullable(entityAvatarSchema)),
    /** Whether the caller may change its name and icon (`capabilities.entityCanEdit`). */
    canEdit: Type.Optional(Type.Boolean()),
    /** The latest version's major label, from 1; absent on older daemons. */
    latestMajor: Type.Optional(Type.Integer({ minimum: 1 })),
    /** The latest version's minor label, from 0; absent on older daemons. */
    latestMinor: Type.Optional(Type.Integer({ minimum: 0 })),
    /** The number of the latest version, from 1. */
    latestVersion: Type.Integer({ minimum: 1 }),
    /** Live URL content, or `null` for files; absent on older daemons. */
    live: Type.Optional(Nullable(artifactLiveSchema)),
    /**
     * `rich_document` only: `null` when not an important document. Resolved on read, so it is
     * not covered by `version` and events omit it; other types and older daemons omit it.
     */
    promptDocument: Type.Optional(Nullable(artifactPromptDocumentSchema)),
    /** The latest version's files' bytes together. */
    size: Type.Integer({ minimum: 1 }),
    /** Where the artifact was created. */
    source: Nullable(artifactSourceSchema),
    status: Type.Union([Type.Literal("active"), Type.Literal("deleted")]),
    /** The latest version's summary; `null` for none, absent on older daemons. */
    summary: Type.Optional(Nullable(artifactSummarySchema)),
    title: artifactTitleSchema,
    type: artifactTypeSchema,
    updatedAt: timestampSchema,
    /** Who made the latest change: a version, or the deletion. */
    updatedBy: artifactAuthorSchema,
    updatedSource: Nullable(artifactSourceSchema),
    version: resourceVersionSchema,
});
export type Artifact = Static<typeof artifactSchema>;

/** One immutable version and its whole manifest. */
export const artifactVersionSchema = Type.Object({
    artifactId: cuid2Schema,
    /** The colour behind this version's content; `null` for a transparent slot, absent on older daemons. */
    background: Type.Optional(Nullable(artifactBackgroundSchema)),
    /** The image a feed shows for this version; `null` for none, absent on older daemons. */
    cover: Type.Optional(Nullable(artifactCoverSchema)),
    createdAt: timestampSchema,
    createdBy: artifactAuthorSchema,
    /** How this version's author wants it shown; `null` leaves it to the client, absent on older daemons. */
    display: Type.Optional(Nullable(artifactDisplaySchema)),
    /** One of `files`: the file a client opens to show this version. */
    entry: artifactFileSchema,
    /** Every file, in `path` order by Unicode code point. */
    files: Type.Array(artifactFileSchema),
    /** This version's URL and the artifact's original network; `null` for files, absent on older daemons. */
    live: Type.Optional(Nullable(artifactLiveSchema)),
    /** The major part of the version's `major.minor` label, from 1; absent on older daemons. */
    major: Type.Optional(Type.Integer({ minimum: 1 })),
    /** The minor part of the version's label, from 0; absent on older daemons. */
    minor: Type.Optional(Type.Integer({ minimum: 0 })),
    /** The version's identity within its artifact, from 1, whatever its label. */
    number: Type.Integer({ minimum: 1 }),
    source: Nullable(artifactSourceSchema),
    /** Post-like text shown under the title; `null` for none, absent on older daemons. */
    summary: Type.Optional(Nullable(artifactSummarySchema)),
    title: artifactTitleSchema,
});
export type ArtifactVersion = Static<typeof artifactVersionSchema>;

/**
 * Bytes waiting to be placed by one creation or update; they expire unused after 24 hours. An
 * upload has no name or media type: both come from the path it is placed at.
 */
export const artifactUploadSchema = Type.Object({
    createdAt: timestampSchema,
    expiresAt: timestampSchema,
    id: cuid2Schema,
    sha256: artifactSha256Schema,
    size: Type.Integer({ minimum: 1 }),
});
export type ArtifactUpload = Static<typeof artifactUploadSchema>;

/** `GET /v0/artifacts` query parameters. */
export const artifactListQuerySchema = Type.Object({
    /** Only artifacts whose `source.agentId` is this conversation. */
    agentId: Type.Optional(cuid2Schema),
    /** Requires `authorKind`; the creator's `agentId` or `userId`. */
    authorId: Type.Optional(Type.String()),
    /** Matches `createdBy.kind`. */
    authorKind: Type.Optional(Type.String()),
    includeDeleted: Type.Optional(Type.Boolean()),
    limit: Type.Optional(Type.Integer({ maximum: 100, minimum: 1 })),
    pageCursor: Type.Optional(Type.String()),
    /** Requires `sourceKind`; the source's `botId`, `taskId`, `projectId`, `workspaceId`, or `agentId`. */
    sourceId: Type.Optional(Type.String()),
    sourceKind: Type.Optional(Type.String()),
    type: Type.Optional(Type.String()),
});
export type ArtifactListQuery = Static<typeof artifactListQuerySchema>;

/** `GET /v0/artifacts` — newest created first. */
export const artifactListResponseSchema = Type.Object({
    artifacts: Type.Array(artifactSchema),
    /** The event cursor captured before the first read. */
    cursor: eventCursorSchema,
    nextPageCursor: Nullable(Type.String()),
});
export type ArtifactListResponse = Static<typeof artifactListResponseSchema>;

/** Every single-artifact route answers with the artifact. */
export const artifactResponseSchema = Type.Object({ artifact: artifactSchema });
export type ArtifactResponse = Static<typeof artifactResponseSchema>;

/** `GET /v0/artifacts/:artifactId/versions` query parameters. */
export const artifactVersionListQuerySchema = Type.Object({
    limit: Type.Optional(Type.Integer({ maximum: 100, minimum: 1 })),
    pageCursor: Type.Optional(Type.String()),
});
export type ArtifactVersionListQuery = Static<typeof artifactVersionListQuerySchema>;

/** `GET /v0/artifacts/:artifactId/versions` — newest first. */
export const artifactVersionListResponseSchema = Type.Object({
    nextPageCursor: Nullable(Type.String()),
    versions: Type.Array(artifactVersionSchema),
});
export type ArtifactVersionListResponse = Static<typeof artifactVersionListResponseSchema>;

/** A version number, or `latest` for whichever version is latest when the request is answered. */
export type ArtifactVersionSelector = number | "latest";

/** `GET /v0/artifacts/:artifactId/versions/:number` */
export const artifactVersionResponseSchema = Type.Object({ version: artifactVersionSchema });
export type ArtifactVersionResponse = Static<typeof artifactVersionResponseSchema>;

/** `POST /v0/artifact-uploads` */
export const artifactUploadResponseSchema = Type.Object({ upload: artifactUploadSchema });
export type ArtifactUploadResponse = Static<typeof artifactUploadResponseSchema>;

/**
 * A source a person names when creating or changing an artifact. `agentId` may be omitted
 * except on an `agent` source.
 */
export const artifactSourceInputSchema = Type.Union([
    Type.Object({
        agentId: Type.Optional(Nullable(cuid2Schema)),
        botId: cuid2Schema,
        kind: Type.Literal("bot"),
    }),
    Type.Object({
        agentId: Type.Optional(Nullable(cuid2Schema)),
        kind: Type.Literal("task"),
        taskId: cuid2Schema,
    }),
    Type.Object({
        agentId: Type.Optional(Nullable(cuid2Schema)),
        kind: Type.Literal("project"),
        projectId: cuid2Schema,
    }),
    Type.Object({
        agentId: Type.Optional(Nullable(cuid2Schema)),
        kind: Type.Literal("workspace"),
        projectId: Type.Optional(cuid2Schema),
        workspaceId: cuid2Schema,
    }),
    Type.Object({ agentId: cuid2Schema, kind: Type.Literal("agent") }),
]);
export type ArtifactSourceInput = Static<typeof artifactSourceInputSchema>;

/** One file placed at a path in a new version: its whole text, or an upload's bytes. */
export const artifactFileInputSchema = Type.Union([
    Type.Object({ path: artifactPathSchema, text: Type.String({ minLength: 1 }) }),
    Type.Object({ path: artifactPathSchema, uploadId: cuid2Schema }),
]);
export type ArtifactFileInput = Static<typeof artifactFileInputSchema>;

/** `POST /v0/artifacts` for a type whose first version holds the content's files. */
export const createFileArtifactRequestSchema = Type.Object({
    /** The first version's background. Leave it out unless the content needs one fixed canvas. */
    background: Type.Optional(artifactBackgroundInputSchema),
    /**
     * The path of the first version's cover among `files`, or `null` for none. Absent takes the
     * type's default: an image's own file or an image series' first, and none for other types.
     */
    cover: Type.Optional(Nullable(artifactPathSchema)),
    /** Every file of the first version, in any order. */
    files: Type.Array(artifactFileInputSchema, { maxItems: 256, minItems: 1 }),
    /** The retry key: repeating it returns the existing artifact unchanged. */
    id: Type.Optional(cuid2Schema),
    /** The artifact's picture. Daemons with `capabilities.artifactImages`. */
    image: Type.Optional(artifactImageInputSchema),
    mutationId: Type.Optional(mutationIdSchema),
    source: Type.Optional(artifactSourceInputSchema),
    /** The first version's summary; absent or `null` for none. */
    summary: Type.Optional(Nullable(artifactSummaryInputSchema)),
    title: artifactTitleSchema,
    type: fileArtifactTypeSchema,
});
export type CreateFileArtifactRequest = Static<typeof createFileArtifactRequestSchema>;

/**
 * `POST /v0/artifacts` for a todo list, rich document, or calendar: no files, and optional initial
 * Markdown for a rich document. Daemons with `capabilities.collaborativeArtifacts`.
 */
export const createCollaborativeArtifactRequestSchema = Type.Object(
    {
        /** The retry key: repeating it returns the existing artifact unchanged. */
        id: Type.Optional(cuid2Schema),
        /** The artifact's picture. Daemons with `capabilities.artifactImages`. */
        image: Type.Optional(artifactImageInputSchema),
        mutationId: Type.Optional(mutationIdSchema),
        source: Type.Optional(artifactSourceInputSchema),
        /** The first version's summary; absent or `null` for none. */
        summary: Type.Optional(Nullable(artifactSummaryInputSchema)),
        /** `rich_document` only: initial Markdown, at most 262,144 UTF-16 code units, no NUL. */
        text: Type.Optional(Type.String({ maxLength: 262_144, pattern: "^[^\\u0000]*$" })),
        title: artifactTitleSchema,
        type: collaborativeArtifactTypeSchema,
    },
    { additionalProperties: false },
);
export type CreateCollaborativeArtifactRequest = Static<
    typeof createCollaborativeArtifactRequestSchema
>;

/** `POST /v0/artifacts` */
export const createArtifactRequestSchema = Type.Union([
    createFileArtifactRequestSchema,
    createCollaborativeArtifactRequestSchema,
]);
export type CreateArtifactRequest = Static<typeof createArtifactRequestSchema>;

/**
 * `PATCH /v0/artifacts/:artifactId` — requires `If-Match` and at least one of `title`,
 * `background`, `cover`, `summary`, `files`, `remove`, `replaceAll`, and `major`. The new version starts from the
 * latest one's files, or from none with `replaceAll`; `files` adds or replaces paths and `remove`
 * takes paths out.
 */
export const updateArtifactRequestSchema = Type.Object({
    /** A colour sets the new version's background, `null` clears it, and absent keeps it. */
    background: Type.Optional(artifactBackgroundInputSchema),
    /**
     * A path in the new version sets its cover, `null` clears it, and absent keeps it; the kept
     * cover's file must stay in the version.
     */
    cover: Type.Optional(Nullable(artifactPathSchema)),
    files: Type.Optional(Type.Array(artifactFileInputSchema, { maxItems: 256 })),
    /**
     * Make the new version this major version, `major.0`: exactly one more than the latest
     * major, and only while the latest version's minor is above 0. Absent makes the next minor.
     */
    major: Type.Optional(Type.Integer({ minimum: 2 })),
    mutationId: Type.Optional(mutationIdSchema),
    remove: Type.Optional(Type.Array(artifactPathSchema, { maxItems: 256 })),
    replaceAll: Type.Optional(Type.Boolean()),
    /** Where this change is being made. */
    source: Type.Optional(artifactSourceInputSchema),
    /** Text sets the new version's summary, `null` clears it, and absent keeps it. */
    summary: Type.Optional(Nullable(artifactSummaryInputSchema)),
    title: Type.Optional(artifactTitleSchema),
});
export type UpdateArtifactRequest = Static<typeof updateArtifactRequestSchema>;

/** `PUT /v0/artifacts/:artifactId/image` — requires `If-Match`; makes no version. */
export const setArtifactImageRequestSchema = Type.Object(
    { ...artifactImageInputSchema.properties, mutationId: Type.Optional(mutationIdSchema) },
    { additionalProperties: false },
);
export type SetArtifactImageRequest = Static<typeof setArtifactImageRequestSchema>;

/** `DELETE /v0/artifacts/:artifactId/image` — requires `If-Match`; makes no version. */
export const removeArtifactImageRequestSchema = Type.Object(
    { mutationId: Type.Optional(mutationIdSchema) },
    { additionalProperties: false },
);
export type RemoveArtifactImageRequest = Static<typeof removeArtifactImageRequestSchema>;

/** `POST /v0/artifacts/:artifactId/delete` — requires `If-Match`. */
export const deleteArtifactRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    /** Where the deletion is being made. */
    source: Type.Optional(artifactSourceInputSchema),
});
export type DeleteArtifactRequest = Static<typeof deleteArtifactRequestSchema>;
