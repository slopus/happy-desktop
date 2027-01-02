/**
 * Happy links: ordinary Markdown links to Happy URLs, written inline in an agent's Markdown reply.
 * `[Q3 report](happy://artifacts/<id>)` names an entity, and clients that can resolve it show its
 * live title in place of the label. `[Foo.tsx:42](happy://agents/<agentId>/files/Foo.tsx#L42)`
 * names a file in the workspace it lives in, so the link opens the same file wherever the text is
 * read. This one implementation is shared by the daemon and every client so they agree on exactly
 * what a link names.
 *
 * Files have two equally valid forms. Markdown written for agents uses `happy://…/files/…`; the
 * API's canonical form is `happy-file://agents/<agentId>/Foo.tsx#L42`, with the path straight after
 * the target. Both parse to the same `HappyFileLink`, and `formatHappyFileUrl` writes either.
 *
 * The Happy mobile app registers `happy://` for its deep links (`happy://session/…`,
 * `happy://terminal?…`, and others). Every host here is a plural noun, which no mobile route uses,
 * so the two never collide.
 *
 * An instance link, `happy://<instanceId>/artifacts/<id>`, puts an installation's 24-character
 * health `instanceId` in front, so the link keeps naming that one installation outside Happy. The
 * host alone tells the forms apart: no plural noun, and not `oauth`, is a 24-character instance
 * ID. The grammar is strict: anything else under `happy://` is malformed and
 * never partly interpreted, and no client hands a Happy URL to the operating system.
 *
 * A settings link, `happy://settings/providers`, names a page of the client's own settings rather
 * than an entity. Opening it only navigates; it never changes a setting or performs an action.
 * `happy://settings/general?setting=hide-subtasks` names one setting of a page too, by its stable ID:
 * the page opens on that setting, or as it always does when it has no such one to show.
 *
 * Three more kinds name what people share from the apps: a Space, `happy://spaces/<id>`; one
 * message, `happy://agents/<agentId>/messages/<messageId>` in an agent's conversation or
 * `happy://channels/<channelId>/messages/<messageId>` in a channel or direct message (a photo,
 * video, or document attached to a message is shared as its message's link); and a file in a
 * vault, `happy://vaults/<vaultId>/files/<path>`. All three have an instance form and a share
 * form on link.happy.page, which reads the same grammar.
 *
 * A vault is `happy://vaults/<id>`. Vaults were once Surfaces, so `happy://surfaces/<id>`, with the
 * same file suffix, names one too: a Happy Agent's vaults have no other form, link.happy.page reads
 * no other, and older apps open no other.
 *
 * A quest, `happy://quests/<id>`, is a Happy Cloud server's own, which agents make there. A project,
 * `happy://projects/<id>`, is a Happy Agent's: a folder or repository on its computer.
 * `happy://quests/<questId>/nodes/<nodeId>` names one of a quest's missions or mission tasks, or the
 * quest itself by its own ID, opened over whatever is shown rather than as a tab. `?post=<postId>`
 * after it, or straight after `happy://quests/<questId>`, names one post of that node's board.
 *
 * A computer, `happy://computers/<computerId>`, and a repository,
 * `happy://repositories/<repositoryId>`, are a Happy Cloud server's own: one of the machines its
 * agents join, and one of the code sources they check out. Opening either only navigates to it in
 * settings; it never grants, joins, or attaches anything.
 *
 * A sidebar folder, `happy://folders/<folderId>`, names a group of tabs that everyone who has the
 * link may add to their sidebar; its ID is unguessable, so the link is the only way to it. It has
 * an instance and a share form too.
 */

import { type Static, Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { instanceIdSchema } from "./protocol/common.js";

/** The entity kinds a `happy://` URL can name. */
export const HAPPY_REFERENCE_KINDS = [
    "artifact",
    "agent",
    "workspace",
    "project",
    "quest",
    "service",
    "surface",
    "vault",
    "user",
    "channel",
    "computer",
    "repository",
] as const;
export type HappyReferenceKind = (typeof HAPPY_REFERENCE_KINDS)[number];

/**
 * The settings pages a `happy://settings/<page>` link may open. A client without one of them shows
 * the link's label as inert text.
 */
export const HAPPY_SETTINGS_PAGES = [
    "general",
    "account",
    "sharing",
    // Happy’s system notification settings on a phone, independent of sharing.
    "notifications",
    "mobile-access",
    "devices",
    "voice",
    "browser",
    "members",
    "teams",
    "policies",
    "system-monitor",
    "instructions",
    "providers",
    "providers/import",
    "compute",
    "tunnels",
    "repositories",
    "usage",
    "secrets",
    "plugins",
    "skills",
    "administration",
    "payments",
    "danger",
    "file-tiers",
    "experimental",
    "debug",
    // Names pages had before; each still opens the page it became.
    "servers",
    "roles",
    "policy",
    "mcp",
    "computes",
] as const;
export type HappySettingsPage = (typeof HAPPY_SETTINGS_PAGES)[number];

/** The scheme of every Happy URL in Markdown. */
export const HAPPY_URL_SCHEME = "happy";

/** The scheme of the API's canonical file URL, `happy-file://agents/<agentId>/<path>`. */
export const HAPPY_FILE_URL_SCHEME = "happy-file";

/** Which form `formatHappyFileUrl` writes: `happy://…/files/…`, or `happy-file://…`. */
export type HappyFileUrlScheme = typeof HAPPY_URL_SCHEME | typeof HAPPY_FILE_URL_SCHEME;

/** The longest URL, in characters. */
export const MAX_HAPPY_URL_LENGTH = 4096;

const ID_PATTERN = "[A-Za-z0-9_-]{1,128}";
const VERSION_PATTERN = "[1-9][0-9]{0,8}";
const LINES_PATTERN = `#L(${VERSION_PATTERN})(?:-L(${VERSION_PATTERN}))?`;
const ENCODED_PATH_PATTERN = String.raw`[A-Za-z0-9\-._~!$&'*+,;=:@%/]+`;
const MAX_NUMBER = 999_999_999;
// A decoded path segment: never `.` or `..`, and no `/`, `\`, or control character.
const SEGMENT = String.raw`(?!\.\.?(?:/|$))[^/\\\u0000-\u001f\u007f-\u009f]+`;

const idSchema = Type.String({ pattern: `^${ID_PATTERN}$` });
const lineSchema = Type.Integer({ minimum: 1, maximum: MAX_NUMBER });

/**
 * One entity. `version` names an artifact version and appears only on artifacts. `workspaceId` is
 * the workspace a service runs in; a `happy://` service URL always carries it, and only a legacy
 * tag can name a service without it.
 */
export const happyReferenceSchema = Type.Object(
    {
        kind: Type.Union(HAPPY_REFERENCE_KINDS.map((kind) => Type.Literal(kind))),
        id: idSchema,
        version: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_NUMBER })),
        workspaceId: Type.Optional(idSchema),
    },
    { additionalProperties: false },
);
export type HappyReference = Static<typeof happyReferenceSchema>;

/**
 * One file. `path` is decoded and relative to the workspace root; `lines` is inclusive, so `#L42`
 * is `{ start: 42, end: 42 }`. An agent target means that agent's workspace.
 */
export const happyFileLinkSchema = Type.Object(
    {
        target: Type.Union([
            Type.Object(
                { type: Type.Literal("agent"), agentId: idSchema },
                { additionalProperties: false },
            ),
            Type.Object(
                { type: Type.Literal("workspace"), workspaceId: idSchema },
                { additionalProperties: false },
            ),
        ]),
        path: Type.String({
            maxLength: MAX_HAPPY_URL_LENGTH,
            pattern: `^${SEGMENT}(?:/${SEGMENT})*$`,
        }),
        lines: Type.Optional(
            Type.Object({ start: lineSchema, end: lineSchema }, { additionalProperties: false }),
        ),
    },
    { additionalProperties: false },
);
export type HappyFileLink = Static<typeof happyFileLinkSchema>;

/** One message: in an agent's conversation, or in a channel or direct message. */
export interface HappyMessageLinkTarget {
    kind: "agent" | "channel";
    /** The agent's or channel's ID. */
    ownerId: string;
    messageId: string;
}

/** One file in a vault, by its decoded path from the vault's root. */
export interface HappyVaultFileLink {
    vaultId: string;
    path: string;
    /** The form the link is written in: `happy://vaults/…`, or the older `happy://surfaces/…`. */
    host: "vaults" | "surfaces";
}

/**
 * One node of a quest: the quest itself, a mission, or a mission task, and with `postId` one post
 * of its board. A quest's own node has the quest's ID.
 */
export interface HappyQuestNodeLink {
    questId: string;
    nodeId: string;
    postId?: string;
}

/**
 * What a `happy://` URL names: an entity, a file, a settings page, a Space, a sidebar folder, one
 * message, a file in a vault, or a node of a quest. `instanceId` is present only for an instance
 * link, `happy://<instanceId>/…`, which names that installation and no other.
 */
export type HappyLink =
    | { type: "reference"; reference: HappyReference; instanceId?: string }
    | { type: "file"; file: HappyFileLink; instanceId?: string }
    | { type: "settings"; page: HappySettingsPage; setting?: string; instanceId?: string }
    | { type: "space"; spaceId: string; instanceId?: string }
    | { type: "folder"; folderId: string; instanceId?: string }
    | { type: "message"; message: HappyMessageLinkTarget; instanceId?: string }
    | { type: "vaultFile"; vaultFile: HappyVaultFileLink; instanceId?: string }
    | { type: "questNode"; questNode: HappyQuestNodeLink; instanceId?: string };

const HOSTS: Record<HappyReferenceKind, string> = {
    artifact: "artifacts",
    agent: "agents",
    workspace: "workspaces",
    project: "projects",
    quest: "quests",
    service: "services",
    surface: "surfaces",
    vault: "vaults",
    user: "users",
    channel: "channels",
    computer: "computers",
    repository: "repositories",
};

const ENTITY_URL = new RegExp(
    `^happy://(artifacts|agents|workspaces|projects|quests|surfaces|vaults|users|channels|computers|repositories)/(${ID_PATTERN})` +
        `(?:\\?version=(${VERSION_PATTERN}))?$`,
);
const SERVICE_URL = new RegExp(`^happy://workspaces/(${ID_PATTERN})/services/(${ID_PATTERN})$`);
const FILE_URL = new RegExp(
    `^happy://(agents|workspaces)/(${ID_PATTERN})/files/(${ENCODED_PATH_PATTERN})(?:${LINES_PATTERN})?$`,
);
/** The `happy-file://` form, which puts the path straight after the target. */
const HAPPY_FILE_URL = new RegExp(
    `^happy-file://(agents|workspaces)/(${ID_PATTERN})/(${ENCODED_PATH_PATTERN})(?:${LINES_PATTERN})?$`,
);
const SETTINGS_URL = /^happy:\/\/settings\/([a-z][a-z/-]*)(?:\?setting=([a-z0-9-]*))?$/;
/** A setting's stable ID: lowercase words joined by hyphens. */
const SETTING_ID = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SPACE_URL = new RegExp(`^happy://spaces/(${ID_PATTERN})$`);
const FOLDER_URL = new RegExp(`^happy://folders/(${ID_PATTERN})$`);
const MESSAGE_URL = new RegExp(
    `^happy://(agents|channels)/(${ID_PATTERN})/messages/(${ID_PATTERN})$`,
);
const VAULT_FILE_URL = new RegExp(
    `^happy://(vaults|surfaces)/(${ID_PATTERN})/files/(${ENCODED_PATH_PATTERN})$`,
);
/** A quest's node, with or without a post; and a post of the quest's own board. */
const QUEST_NODE_URL = new RegExp(
    `^happy://quests/(${ID_PATTERN})/nodes/(${ID_PATTERN})(?:\\?post=(${ID_PATTERN}))?$`,
);
const QUEST_POST_URL = new RegExp(`^happy://quests/(${ID_PATTERN})\\?post=(${ID_PATTERN})$`);
const HAPPY_URL = /^happy(?:-file)?:/i;
/** An instance link: an installation's health `instanceId` in front of a `happy://` URL. */
const INSTANCE_URL = /^happy:\/\/([a-z][a-z0-9]{23})\/(.*)$/su;

/**
 * Whether `url` uses the `happy` or `happy-file` scheme, in any letter case and whether or not it
 * is well-formed. Such a URL is opened only by Happy, never by the operating
 * system or a browser.
 */
export function isHappyUrl(url: string): boolean {
    return HAPPY_URL.test(url);
}

/**
 * Parses a `happy://` URL, an instance link, or a `happy-file://` URL, and returns undefined for
 * anything that is not exactly a well-formed link.
 */
export function parseHappyUrl(url: string): HappyLink | undefined {
    if (url.length > MAX_HAPPY_URL_LENGTH) return undefined;
    const instance = INSTANCE_URL.exec(url);
    if (instance === null) return parseInstanceFreeUrl(url);
    const [, instanceId = "", rest = ""] = instance;
    // Only the `happy://` forms follow an instance ID; `happy-file://` has no instance form.
    const link = parseInstanceFreeUrl(`${HAPPY_URL_SCHEME}://${rest}`);
    return link === undefined ? undefined : { ...link, instanceId };
}

function parseInstanceFreeUrl(url: string): HappyLink | undefined {
    const settings = SETTINGS_URL.exec(url);
    if (settings !== null) {
        const page = HAPPY_SETTINGS_PAGES.find((candidate) => candidate === settings[1]);
        const setting = settings[2];
        if (page === undefined || !isValidSetting(page, setting)) return undefined;
        return { type: "settings", page, ...(setting === undefined ? {} : { setting }) };
    }
    const space = SPACE_URL.exec(url);
    if (space !== null) return { type: "space", spaceId: space[1] ?? "" };
    const folder = FOLDER_URL.exec(url);
    if (folder !== null) return { type: "folder", folderId: folder[1] ?? "" };
    const message = MESSAGE_URL.exec(url);
    if (message !== null) {
        const [, host, ownerId = "", messageId = ""] = message;
        return {
            type: "message",
            message: { kind: host === "agents" ? "agent" : "channel", ownerId, messageId },
        };
    }
    const vaultFile = VAULT_FILE_URL.exec(url);
    if (vaultFile !== null) {
        const [, host, vaultId = "", encodedPath = ""] = vaultFile;
        const path = decodePath(encodedPath);
        const link: HappyVaultFileLink = {
            vaultId,
            path: path ?? "",
            host: host === "vaults" ? "vaults" : "surfaces",
        };
        return path !== undefined && isValidVaultFileLink(link)
            ? { type: "vaultFile", vaultFile: link }
            : undefined;
    }
    const questNode = QUEST_NODE_URL.exec(url);
    if (questNode !== null) {
        const [, questId = "", nodeId = "", postId] = questNode;
        return {
            type: "questNode",
            questNode: { questId, nodeId, ...(postId === undefined ? {} : { postId }) },
        };
    }
    const questPost = QUEST_POST_URL.exec(url);
    if (questPost !== null) {
        const [, questId = "", postId = ""] = questPost;
        return { type: "questNode", questNode: { questId, nodeId: questId, postId } };
    }
    const entity = ENTITY_URL.exec(url);
    if (entity !== null) {
        const [, host, id = "", version] = entity;
        const kind = HAPPY_REFERENCE_KINDS.find((candidate) => HOSTS[candidate] === host);
        if (kind === undefined || (version !== undefined && kind !== "artifact")) return undefined;
        return {
            type: "reference",
            reference: { kind, id, ...(version === undefined ? {} : { version: Number(version) }) },
        };
    }
    const service = SERVICE_URL.exec(url);
    if (service !== null) {
        const [, workspaceId = "", id = ""] = service;
        return { type: "reference", reference: { kind: "service", id, workspaceId } };
    }
    const file = FILE_URL.exec(url) ?? HAPPY_FILE_URL.exec(url);
    if (file === null) return undefined;
    const [, host, id = "", encodedPath = "", start, end] = file;
    const path = decodePath(encodedPath);
    if (path === undefined) return undefined;
    const link: HappyFileLink = {
        target:
            host === "agents"
                ? { type: "agent", agentId: id }
                : { type: "workspace", workspaceId: id },
        path,
    };
    if (start !== undefined) link.lines = { start: Number(start), end: Number(end ?? start) };
    return isValidFileLink(link) ? { type: "file", file: link } : undefined;
}

/**
 * The canonical URL for a link. Throws a `TypeError` for a link the grammar cannot express, such as
 * a version on anything but an artifact or a service without its workspace.
 */
export function formatHappyUrl(link: HappyLink): string {
    const url = formatInstanceFreeUrl(link);
    if (link.instanceId === undefined) return url;
    if (!Value.Check(instanceIdSchema, link.instanceId)) {
        throw new TypeError("The Happy instance ID is invalid.");
    }
    const prefix = `${HAPPY_URL_SCHEME}://`;
    const instanceUrl = `${prefix}${link.instanceId}/${url.slice(prefix.length)}`;
    if (instanceUrl.length > MAX_HAPPY_URL_LENGTH) {
        throw new TypeError("The Happy link is too long.");
    }
    return instanceUrl;
}

function formatInstanceFreeUrl(link: HappyLink): string {
    switch (link.type) {
        case "reference":
            return formatHappyReferenceUrl(link.reference);
        case "file":
            return formatHappyFileUrl(link.file);
        case "settings":
            return formatHappySettingsUrl(link.page, link.setting);
        case "space":
            if (!Value.Check(idSchema, link.spaceId))
                throw new TypeError("The Space ID is invalid.");
            return `happy://spaces/${link.spaceId}`;
        case "folder":
            if (!Value.Check(idSchema, link.folderId))
                throw new TypeError("The folder ID is invalid.");
            return `happy://folders/${link.folderId}`;
        case "message":
            return formatHappyMessageUrl(link.message);
        case "vaultFile":
            return formatHappyVaultFileUrl(link.vaultFile);
        case "questNode":
            return formatHappyQuestNodeUrl(link.questNode);
    }
}

/** The URL for a quest's node, such as `happy://quests/<questId>/nodes/<nodeId>?post=<postId>`. */
export function formatHappyQuestNodeUrl(node: HappyQuestNodeLink): string {
    if (
        !Value.Check(idSchema, node.questId) ||
        !Value.Check(idSchema, node.nodeId) ||
        (node.postId !== undefined && !Value.Check(idSchema, node.postId))
    ) {
        throw new TypeError("The Happy quest link is invalid.");
    }
    const post = node.postId === undefined ? "" : `?post=${node.postId}`;
    return `happy://quests/${node.questId}/nodes/${node.nodeId}${post}`;
}

/** The URL for one message, such as `happy://channels/<channelId>/messages/<messageId>`. */
export function formatHappyMessageUrl(message: HappyMessageLinkTarget): string {
    if (
        (message.kind !== "agent" && message.kind !== "channel") ||
        !Value.Check(idSchema, message.ownerId) ||
        !Value.Check(idSchema, message.messageId)
    ) {
        throw new TypeError("The Happy message link is invalid.");
    }
    return `happy://${message.kind}s/${message.ownerId}/messages/${message.messageId}`;
}

/** The URL for a file in a vault, `happy://vaults/<vaultId>/files/<path>`, encoded as file links are. */
export function formatHappyVaultFileUrl(file: HappyVaultFileLink): string {
    if (!isValidVaultFileLink(file)) throw new TypeError("The Happy vault file link is invalid.");
    let path: string;
    try {
        path = file.path.split("/").map(encodeSegment).join("/");
    } catch {
        throw new TypeError("The Happy vault file link is invalid.");
    }
    const url = `happy://${file.host}/${file.vaultId}/files/${path}`;
    if (url.length > MAX_HAPPY_URL_LENGTH)
        throw new TypeError("The Happy vault file link is too long.");
    return url;
}

/**
 * The URL for a settings page, such as `happy://settings/providers`, or for one setting of it, such
 * as `happy://settings/general?setting=theme`.
 */
export function formatHappySettingsUrl(page: HappySettingsPage, setting?: string): string {
    if (
        !(HAPPY_SETTINGS_PAGES as readonly string[]).includes(page) ||
        !isValidSetting(page, setting)
    ) {
        throw new TypeError("The Happy settings page is invalid.");
    }
    return `happy://settings/${page}${setting === undefined ? "" : `?setting=${setting}`}`;
}

/** Whether a link to `page` may name `setting`: a well-formed ID, and never on a page inside another. */
function isValidSetting(page: HappySettingsPage, setting: string | undefined): boolean {
    return (
        setting === undefined ||
        (page !== "notifications" && !page.includes("/") && SETTING_ID.test(setting))
    );
}

/** The canonical URL for an entity, such as `happy://artifacts/<id>?version=2`. */
export function formatHappyReferenceUrl(reference: HappyReference): string {
    if (
        !Value.Check(happyReferenceSchema, reference) ||
        (reference.version !== undefined && reference.kind !== "artifact") ||
        (reference.workspaceId === undefined) === (reference.kind === "service")
    ) {
        throw new TypeError("The Happy reference is invalid.");
    }
    if (reference.kind === "service") {
        return `happy://workspaces/${reference.workspaceId ?? ""}/services/${reference.id}`;
    }
    const version = reference.version === undefined ? "" : `?version=${String(reference.version)}`;
    return `happy://${HOSTS[reference.kind]}/${reference.id}${version}`;
}

/**
 * The canonical URL for a file: every byte of a path segment but the unreserved characters is
 * percent-encoded, and a single line is written `#L42`. `scheme` picks the form: `happy`, the
 * default, writes `happy://agents/<id>/files/<path>` for Markdown; `happy-file` writes the API's
 * `happy-file://agents/<id>/<path>`.
 */
export function formatHappyFileUrl(
    file: HappyFileLink,
    scheme: HappyFileUrlScheme = HAPPY_URL_SCHEME,
): string {
    if (!isValidFileLink(file)) throw new TypeError("The Happy file link is invalid.");
    const target =
        file.target.type === "agent"
            ? `agents/${file.target.agentId}`
            : `workspaces/${file.target.workspaceId}`;
    let path: string;
    try {
        path = file.path.split("/").map(encodeSegment).join("/");
    } catch {
        // A lone surrogate has no UTF-8 encoding.
        throw new TypeError("The Happy file link is invalid.");
    }
    const lines =
        file.lines === undefined
            ? ""
            : file.lines.start === file.lines.end
              ? `#L${String(file.lines.start)}`
              : `#L${String(file.lines.start)}-L${String(file.lines.end)}`;
    const url =
        scheme === HAPPY_FILE_URL_SCHEME
            ? `${HAPPY_FILE_URL_SCHEME}://${target}/${path}${lines}`
            : `${HAPPY_URL_SCHEME}://${target}/files/${path}${lines}`;
    if (url.length > MAX_HAPPY_URL_LENGTH) throw new TypeError("The Happy file link is too long.");
    return url;
}

/**
 * A ready-to-paste Markdown link, `[label](happy://…)`, with the label escaped as literal text. An
 * entity link may leave the label empty; clients fill in the live title.
 */
export function formatHappyMarkdownLink(link: HappyLink, label = ""): string {
    return `[${escapeMarkdownText(label)}](${formatHappyUrl(link)})`;
}

/** Words that stand in for an entity nobody can resolve, such as "an unavailable artifact". */
export function happyReferencePlaceholder(reference: HappyReference): string {
    return `an unavailable ${reference.kind}`;
}

export function isKnownHappyReferenceKind(kind: string): kind is HappyReferenceKind {
    return (HAPPY_REFERENCE_KINDS as readonly string[]).includes(kind);
}

/** Escapes text so Markdown shows it literally on one line, as a label in running prose. */
export function escapeMarkdownText(text: string): string {
    return text.replace(/\s*[\r\n]+\s*/g, " ").replace(/[\\`*_[\]<>|~]/g, "\\$&");
}

function decodePath(encodedPath: string): string | undefined {
    const segments: string[] = [];
    for (const segment of encodedPath.split("/")) {
        if (segment === "") return undefined;
        // Also rejects a `%` that starts no escape, and bytes that are not UTF-8.
        let decoded: string;
        try {
            decoded = decodeURIComponent(segment);
        } catch {
            return undefined;
        }
        // An encoded `%2F` is never a separator, and no file name holds a `/`.
        if (decoded.includes("/")) return undefined;
        segments.push(decoded);
    }
    return segments.join("/");
}

const vaultPathSchema = Type.String({
    maxLength: MAX_HAPPY_URL_LENGTH,
    pattern: `^${SEGMENT}(?:/${SEGMENT})*$`,
});

function isValidVaultFileLink(link: HappyVaultFileLink): boolean {
    return Value.Check(idSchema, link.vaultId) && Value.Check(vaultPathSchema, link.path);
}

function isValidFileLink(link: HappyFileLink): boolean {
    return (
        Value.Check(happyFileLinkSchema, link) &&
        (link.lines === undefined || link.lines.end >= link.lines.start)
    );
}

function encodeSegment(segment: string): string {
    return encodeURIComponent(segment).replace(
        /[!'()*]/g,
        (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
}
