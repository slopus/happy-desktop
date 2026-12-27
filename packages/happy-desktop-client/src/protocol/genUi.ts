import { Type, type Static } from "@sinclair/typebox";

/** Direct chat presentations reuse the existing Gen UI render format, not its authoring tree. */
export const MAX_GEN_UI_RENDER_BYTES = 4 * 1024 * 1024;
export const MAX_GEN_UI_RENDER_ELEMENTS = 4_000;

const elementKeySchema = Type.String({ minLength: 1, maxLength: 256 });
const elementKeysSchema = Type.Array(elementKeySchema, { maxItems: MAX_GEN_UI_RENDER_ELEMENTS });

/** Primitive props belong to the Gen UI catalog; clients render unknown primitives leniently. */
export const genUiRenderElementSchema = Type.Object({
    type: Type.String({ minLength: 1, maxLength: 128 }),
    props: Type.Record(Type.String(), Type.Unknown()),
    children: Type.Optional(elementKeysSchema),
    slots: Type.Optional(Type.Record(Type.String(), elementKeysSchema, { maxProperties: 16 })),
});
export type GenUiRenderElement = Static<typeof genUiRenderElementSchema>;

/** The ordered pictures an image's viewer reference opens, including off-grid gallery items. */
const viewerItemSchema = Type.Object({
    file: Type.String(),
    width: Type.Number(),
    height: Type.Number(),
    thumbhash: Type.String(),
    alt: Type.String(),
    caption: Type.Optional(Type.String()),
});

/** The compiled envelope. Renderers also enforce byte/traversal bounds and validate used props. */
export const genUiRenderDocumentSchema = Type.Object({
    genuiRender: Type.Literal(1),
    compiler: Type.String({ minLength: 1, maxLength: 128 }),
    fallback: Type.Optional(Type.String({ maxLength: 256 * 1024 })),
    root: elementKeySchema,
    viewers: Type.Optional(Type.Record(elementKeySchema, Type.Array(viewerItemSchema))),
    elements: Type.Record(elementKeySchema, genUiRenderElementSchema, {
        minProperties: 1,
        maxProperties: MAX_GEN_UI_RENDER_ELEMENTS,
    }),
});
export type GenUiRenderDocument = Static<typeof genUiRenderDocumentSchema>;

/**
 * One picture a card shows: render `image` elements name it by `file` (`media/<n>`), and its
 * bytes are `GET /v0/agents/:agentId/tool-calls/:toolCallId/media/:n`.
 */
export const genUiImageSchema = Type.Object({
    file: Type.String({ minLength: 1, maxLength: 64 }),
    digest: Type.String(),
    mimeType: Type.String(),
    size: Type.Integer({ minimum: 0 }),
    width: Type.Integer({ minimum: 1 }),
    height: Type.Integer({ minimum: 1 }),
    thumbhash: Type.String(),
});
export type GenUiImage = Static<typeof genUiImageSchema>;

/** An immutable generated view owned by one tool call, with no artifact or external resources. */
export const genUiPresentationSchema = Type.Object({
    type: Type.Literal("gen_ui"),
    document: genUiRenderDocumentSchema,
    /** The pictures the call showed, in their `media/<n>` order. */
    images: Type.Optional(Type.Array(genUiImageSchema, { maxItems: 10 })),
    /**
     * Set when the card is a widget a `widget_present` call showed: `document` and `images` are
     * its card when presented, and a client that keeps widgets draws the live one from
     * `GET /v0/widgets/:id` instead, falling back to this snapshot once it is deleted.
     */
    widget: Type.Optional(
        Type.Object({
            id: Type.String({ minLength: 1, maxLength: 128 }),
            name: Type.String({ minLength: 1, maxLength: 64 }),
        }),
    ),
});
export type GenUiPresentation = Static<typeof genUiPresentationSchema>;
