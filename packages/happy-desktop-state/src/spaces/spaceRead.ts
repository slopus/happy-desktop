import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { DeepReadonly } from "../deepReadonly.js";
import { UserError } from "../types.js";
import { happyAgentSpaceIdValid } from "./spaceLink.js";
import { t } from "happy-desktop-i18n";

const revision = Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER });
const sharing = Type.Union([
    Type.Object({ kind: Type.Literal("server") }),
    Type.Object({ kind: Type.Literal("users"), userIds: Type.Array(Type.String()) }),
]);
/** The avatars this app knows. A newer server may send others; see `spaceKnown`. */
const avatar = Type.Union([
    Type.Object({ kind: Type.Literal("image"), thumbhash: Type.String({ minLength: 1 }) }),
    Type.Object({
        kind: Type.Literal("icon"),
        source: Type.Literal("catalog"),
        name: Type.String(),
        color: Type.String(),
        darkColor: Type.Optional(Type.String()),
        thumbhash: Type.String({ minLength: 1 }),
    }),
    Type.Object({
        kind: Type.Literal("icon"),
        source: Type.Literal("custom"),
        color: Type.String(),
        darkColor: Type.Optional(Type.String()),
        thumbhash: Type.String({ minLength: 1 }),
    }),
    Type.Object({
        kind: Type.Literal("art"),
        name: Type.String(),
        thumbhash: Type.String({ minLength: 1 }),
    }),
    Type.Object({
        kind: Type.Literal("emoji"),
        emoji: Type.String(),
    }),
    Type.Null(),
]);
const space = Type.Object({
    id: Type.String(),
    type: Type.Literal("html"),
    title: Type.String(),
    ownerUserId: Type.String({ minLength: 1 }),
    version: Type.String({ pattern: "^[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}$" }),
    publishedVersion: Type.Union([revision, Type.Null()]),
    draftVersion: Type.Union([revision, Type.Null()]),
    createdAt: Type.Integer(),
    updatedAt: Type.Integer(),
    joined: Type.Optional(Type.Boolean()),
    sharing: Type.Optional(sharing),
    /** Whether the reader may share it with other people (`POST /v0/shares`); absent, they may not. */
    canShare: Type.Optional(Type.Boolean()),
    /** Whether the reader may change its name and icon (`capabilities.entityCanEdit`). */
    canEdit: Type.Optional(Type.Boolean()),
    /**
     * Its own icon, `null` for none; absent from servers without `capabilities.entityAvatars`.
     * Its bytes are served by `GET /v0/spaces/:spaceId/avatar`.
     */
    avatar: Type.Optional(avatar),
    forkedFrom: Type.Union([
        Type.Object({ spaceId: Type.String(), version: revision }),
        Type.Null(),
    ]),
});
/** A Space inside an answer, read on its own by `spaceKnown`. */
const detail = Type.Object({ space: Type.Unknown() });
const page = Type.Object({
    spaces: Type.Array(Type.Unknown()),
    nextPageCursor: Type.Union([Type.String(), Type.Null()]),
});
const version = Type.Object({
    space: Type.Unknown(),
    version: Type.Object({
        number: revision,
        title: Type.String(),
        spaceId: Type.String(),
        entryPath: Type.Literal("index.html"),
        files: Type.Array(
            Type.Object({
                path: Type.String(),
                mimeType: Type.String(),
                size: Type.Integer({ minimum: 0 }),
                sha256: Type.String(),
            }),
            { minItems: 1, maxItems: 256 },
        ),
    }),
});
const membership = Type.Object({ spaceId: Type.String(), joined: Type.Boolean() });

export type HappyAgentSpace = DeepReadonly<Static<typeof space>>;
export type HappyAgentSpaceSharing = DeepReadonly<Static<typeof sharing>>;
export type SpaceVersion = DeepReadonly<Static<typeof version>["version"]>;

function invalid(): never {
    throw new UserError(t().desktop.space.invalidSpace);
}

export function spacePath(id: string): string {
    if (!happyAgentSpaceIdValid(id)) invalid();
    return `v0/spaces/${id}`;
}

/**
 * One Space as a server sends it, or undefined when this app cannot read it. An avatar of a
 * kind newer than this app reads as none, as it is only how the Space is drawn.
 */
function spaceKnown(value: unknown): HappyAgentSpace | undefined {
    const read =
        typeof value === "object" &&
        value !== null &&
        "avatar" in value &&
        !Value.Check(avatar, value.avatar)
            ? { ...value, avatar: null }
            : value;
    return Value.Check(space, read) && happyAgentSpaceIdValid(read.id) ? read : undefined;
}

export function spaceRead(answer: unknown, id?: string): HappyAgentSpace {
    if (!Value.Check(detail, answer)) invalid();
    const read = spaceKnown(answer.space);
    if (read === undefined || (id !== undefined && read.id !== id)) invalid();
    return read;
}

/** A page of Spaces. One this app cannot read is left out and said in `unread`. */
export interface SpacePage {
    readonly spaces: readonly HappyAgentSpace[];
    /** Why some of the page's Spaces are missing from `spaces`; absent when none are. */
    readonly unread?: UserError;
    readonly nextPageCursor: string | null;
}

export function spacePageRead(answer: unknown): SpacePage {
    if (!Value.Check(page, answer)) invalid();
    const spaces = answer.spaces.flatMap((item) => spaceKnown(item) ?? []);
    return {
        spaces,
        nextPageCursor: answer.nextPageCursor,
        ...(spaces.length === answer.spaces.length
            ? {}
            : { unread: new UserError(t().desktop.space.invalidSpace) }),
    };
}

export function spaceMembershipRead(answer: unknown, id: string): boolean {
    if (!Value.Check(membership, answer) || answer.spaceId !== id) invalid();
    return answer.joined;
}

export function spaceVersionRead(
    answer: unknown,
    id: string,
    preview: boolean,
): { readonly space: HappyAgentSpace; readonly version: SpaceVersion } {
    if (!Value.Check(version, answer)) invalid();
    const space = spaceRead(answer, id);
    if (
        answer.version.spaceId !== id ||
        answer.version.number !== (preview ? space.draftVersion : space.publishedVersion)
    )
        invalid();
    const seen = new Set<string>();
    let bytes = 0;
    for (const file of answer.version.files) {
        const path = file.path;
        // A file is always addressed as path segments under this one version. Reject aliases
        // and encoded separators even if a proxy or server decodes the path a second time.
        if (
            seen.has(path) ||
            /[\\%?#\p{Cc}]/u.test(path) ||
            path.split("/").some((part) => part === "" || part === "." || part === "..")
        )
            invalid();
        seen.add(path);
        bytes += file.size;
        if (
            bytes > 256 * 1024 * 1024 ||
            (/\.(html?|m?js|css|svg)$/iu.test(path) && file.size > 16 * 1024 * 1024)
        )
            invalid();
    }
    if (!seen.has(answer.version.entryPath)) invalid();
    return { space, version: answer.version };
}
