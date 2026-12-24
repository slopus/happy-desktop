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
    avatar: Type.Optional(
        Type.Union([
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
        ]),
    ),
    forkedFrom: Type.Union([
        Type.Object({ spaceId: Type.String(), version: revision }),
        Type.Null(),
    ]),
});
const detail = Type.Object({ space });
const page = Type.Object({
    spaces: Type.Array(space),
    nextPageCursor: Type.Union([Type.String(), Type.Null()]),
});
const version = Type.Object({
    space,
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

export function spaceRead(answer: unknown, id?: string): HappyAgentSpace {
    if (
        !Value.Check(detail, answer) ||
        !happyAgentSpaceIdValid(answer.space.id) ||
        (id !== undefined && answer.space.id !== id)
    )
        invalid();
    return answer.space;
}

export function spacePageRead(answer: unknown): DeepReadonly<Static<typeof page>> {
    if (
        !Value.Check(page, answer) ||
        !answer.spaces.every((item) => happyAgentSpaceIdValid(item.id))
    )
        invalid();
    return answer;
}

export function spaceMembershipRead(answer: unknown, id: string): boolean {
    if (!Value.Check(membership, answer) || answer.spaceId !== id) invalid();
    return answer.joined;
}

export function spaceVersionRead(
    answer: unknown,
    id: string,
    preview: boolean,
): DeepReadonly<Static<typeof version>> {
    if (
        !Value.Check(version, answer) ||
        answer.space.id !== id ||
        answer.version.spaceId !== id ||
        answer.version.number !==
            (preview ? answer.space.draftVersion : answer.space.publishedVersion)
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
    return answer;
}
