import { happyAgentEntityAvatarProject } from "../happyAgent/happyAgentEntityIcon.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type {
    QuestActorRef,
    QuestAgent,
    QuestAmounts,
    QuestArtifact,
    QuestAttachment,
    QuestAuthor,
    QuestChange,
    QuestComment,
    QuestFeedItem,
    QuestFeedKind,
    QuestFieldComponent,
    QuestFieldOption,
    QuestFieldScalar,
    QuestFieldValue,
    QuestFieldValueType,
    QuestFieldView,
    QuestGrant,
    QuestGrantCause,
    QuestGrants,
    QuestKindView,
    QuestNeeds,
    QuestNode,
    QuestNodeDetail,
    QuestNodeKind,
    QuestNodeName,
    QuestPerson,
    QuestPost,
    QuestProgress,
    QuestProgressCounts,
    QuestSpend,
    QuestSpendAmounts,
    QuestStatusCategory,
    QuestStatusView,
    QuestTone,
    QuestView,
    QuestWorker,
} from "./questNodeTypes.js";

/*
 * The wire of quests, missions and mission tasks (happy-cluster docs/quests.md),
 * read once here into the types above. A part this build does not know is left
 * out; an answer without its own list or object is no answer.
 */

type Wire = Readonly<Record<string, unknown>>;

export function questWireOf(value: unknown): Wire | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Wire)
        : undefined;
}

const textOf = (value: unknown): string | null => (typeof value === "string" ? value : null);
const idOf = (value: unknown): string | undefined =>
    typeof value === "string" && value.length > 0 ? value : undefined;
const numberOf = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;
const countOf = (value: unknown): number => Math.max(0, numberOf(value) ?? 0);

function listRead<T>(value: unknown, read: (item: unknown) => T | undefined): readonly T[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => {
        const one = read(item);
        return one === undefined ? [] : [one];
    });
}

const stringsRead = (value: unknown): readonly string[] => listRead(value, idOf);

const CATEGORIES: ReadonlySet<unknown> = new Set(["todo", "active", "blocked", "done", "canceled"]);
const TONES: ReadonlySet<unknown> = new Set(["neutral", "info", "success", "warning", "danger"]);
const COMPONENTS: ReadonlySet<unknown> = new Set([
    "text",
    "badge",
    "link",
    "date",
    "number",
    "progress",
    "markdown",
    "entity",
    "people",
]);
const VALUE_TYPES: ReadonlySet<unknown> = new Set([
    "text",
    "number",
    "boolean",
    "timestamp",
    "json",
    "entity",
]);

const toneRead = (value: unknown): QuestTone =>
    TONES.has(value) ? (value as QuestTone) : "neutral";
const kindRead = (value: unknown): QuestNodeKind | undefined =>
    value === "quest" || value === "mission" || value === "task" ? value : undefined;

function statusViewRead(value: unknown): QuestStatusView | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    if (!wire || !id || !CATEGORIES.has(wire.category)) return undefined;
    return {
        id,
        label: textOf(wire.label) ?? id,
        category: wire.category as QuestStatusCategory,
        order: numberOf(wire.order) ?? 0,
        tone: toneRead(wire.tone),
        enabled: wire.enabled !== false,
    };
}

function optionRead(value: unknown): QuestFieldOption | undefined {
    const wire = questWireOf(value);
    if (!wire || typeof wire.value !== "string") return undefined;
    return {
        value: wire.value,
        label: textOf(wire.label) ?? wire.value,
        tone: toneRead(wire.tone),
    };
}

/** What a field's values are where a server's view does not say: what its component shows. */
function valueTypeFor(component: QuestFieldComponent): QuestFieldValueType {
    switch (component) {
        case "date":
            return "timestamp";
        case "number":
        case "progress":
            return "number";
        case "entity":
        case "people":
            return "entity";
        default:
            return "text";
    }
}

function fieldViewRead(value: unknown): QuestFieldView | undefined {
    const wire = questWireOf(value);
    const predicate = idOf(wire?.predicate);
    if (!wire || !predicate) return undefined;
    const component = COMPONENTS.has(wire.component)
        ? (wire.component as QuestFieldComponent)
        : "text";
    const options = Array.isArray(wire.options) ? listRead(wire.options, optionRead) : undefined;
    return {
        predicate,
        label: textOf(wire.label) ?? predicate,
        enabled: wire.enabled !== false,
        order: numberOf(wire.order) ?? 0,
        places: listRead(wire.places, (place) =>
            place === "row" || place === "detail" ? place : undefined,
        ),
        component,
        ...(options === undefined || options.length === 0 ? {} : { options }),
        valueType: VALUE_TYPES.has(wire.valueType)
            ? (wire.valueType as QuestFieldValueType)
            : valueTypeFor(component),
        many: wire.cardinality === "many",
    };
}

/** Equal orders keep the server's order: the sort is stable. */
const byOrder = <T extends { readonly order: number }>(items: readonly T[]): readonly T[] =>
    [...items].sort((left, right) => left.order - right.order);

/** A resolved view; undefined when the answer holds none. */
export function questViewRead(value: unknown): QuestView | undefined {
    const wire = questWireOf(value);
    const fields = questWireOf(wire?.fields);
    const statuses = questWireOf(wire?.statuses);
    if (!fields || !statuses) return undefined;
    const kind = (name: QuestNodeKind): QuestKindView => ({
        fields: byOrder(listRead(fields[name], fieldViewRead)),
        statuses: byOrder(listRead(statuses[name], statusViewRead)),
    });
    return { quest: kind("quest"), mission: kind("mission"), task: kind("task") };
}

function scalarRead(value: unknown): QuestFieldScalar | undefined {
    if (typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    const wire = questWireOf(value);
    if (!wire) return value === null || value === undefined ? undefined : { json: jsonOf(value) };
    const id = idOf(wire.id);
    if (id !== undefined && "baseType" in wire)
        return {
            id,
            name: textOf(wire.name),
            baseType: textOf(wire.baseType),
            baseId: textOf(wire.baseId),
        };
    return { json: jsonOf(value) };
}

const jsonOf = (value: unknown): string => JSON.stringify(value, null, 2);

function fieldValueRead(value: unknown): QuestFieldValue | undefined {
    return Array.isArray(value) ? listRead(value, scalarRead) : scalarRead(value);
}

function fieldsRead(value: unknown): Readonly<Record<string, QuestFieldValue>> {
    const read: Record<string, QuestFieldValue> = {};
    for (const [name, held] of Object.entries(questWireOf(value) ?? {})) {
        const one = fieldValueRead(held);
        if (one !== undefined) read[name] = one;
    }
    return read;
}

function actorRead(value: unknown): QuestActorRef | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    if (!id || (wire?.kind !== "user" && wire?.kind !== "agent")) return undefined;
    return { kind: wire.kind, id };
}

/** An agent the reader may not see, which stands wherever an author does. */
export const AUTHOR_HIDDEN: QuestAuthor = {
    kind: "agent",
    id: "",
    hidden: true,
    userId: null,
    title: null,
};

function authorRead(value: unknown): QuestAuthor | undefined {
    const wire = questWireOf(value);
    if (wire?.hidden === true) return AUTHOR_HIDDEN;
    const actor = actorRead(value);
    return (
        actor && {
            ...actor,
            hidden: false,
            userId: textOf(wire?.userId),
            title: textOf(wire?.title),
        }
    );
}

export function questWorkerRead(value: unknown): QuestWorker | undefined {
    const wire = questWireOf(value);
    if (!wire) return undefined;
    const agentId = idOf(wire.agentId);
    if (!agentId) {
        const count = countOf(wire.hidden);
        return count === 0 ? undefined : { kind: "hidden", count };
    }
    return {
        kind: "agent",
        agentId,
        taskId: textOf(wire.taskId),
        title: textOf(wire.title) ?? "",
        running: wire.running === true,
        note: textOf(wire.note),
        since: numberOf(wire.since),
    };
}

function countsRead(value: Wire): QuestProgressCounts {
    return {
        total: countOf(value.total),
        todo: countOf(value.todo),
        active: countOf(value.active),
        blocked: countOf(value.blocked),
        done: countOf(value.done),
        canceled: countOf(value.canceled),
    };
}

function progressRead(value: unknown): QuestProgress | undefined {
    const wire = questWireOf(value);
    if (!wire) return undefined;
    const missions = questWireOf(wire.missions);
    return {
        ...countsRead(wire),
        blockedOnPeople: countOf(wire.blockedOnPeople),
        blockedOn: listRead(wire.blockedOn, (item) => {
            const one = questWireOf(item);
            const userId = idOf(one?.userId);
            return userId === undefined ? undefined : { userId, count: countOf(one?.count) };
        }),
        ...(missions ? { missions: countsRead(missions) } : {}),
    };
}

/** Money without a word that it is all of it is partial. */
function amountsRead(value: unknown): QuestAmounts {
    const wire = questWireOf(value);
    return {
        costUsd: countOf(wire?.costUsd),
        costComplete: wire?.costComplete === true,
        creditsUsd: countOf(wire?.creditsUsd),
    };
}

export function questNodeRead(endpoint: string, value: unknown): QuestNode | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    const kind = kindRead(wire?.kind);
    if (!wire || !id || !kind || !CATEGORIES.has(wire.category)) return undefined;
    const questId = kind === "quest" ? id : idOf(wire.questId);
    const missionId = kind === "task" ? idOf(wire.missionId) : null;
    if (questId === undefined || missionId === undefined) return undefined;
    const needs = questWireOf(wire.openNeeds);
    const progress = progressRead(wire.progress);
    const taskId = textOf(wire.taskId);
    return {
        id,
        kind,
        questId,
        missionId,
        title: textOf(wire.title) ?? "",
        status: textOf(wire.status) ?? "",
        category: wire.category as QuestStatusCategory,
        fields: fieldsRead(wire.fields),
        blockedOn: stringsRead(wire.blockedOn),
        blockedReason: textOf(wire.blockedReason),
        assignees: listRead(wire.assignees, actorRead),
        ownerUserId: textOf(wire.ownerUserId),
        rank: textOf(wire.rank) ?? "",
        archived: wire.archived === true,
        ...(progress ? { progress } : {}),
        workers: listRead(wire.workers, questWorkerRead),
        openNeeds: {
            me: countOf(needs?.me),
            people: countOf(needs?.people),
            human: countOf(needs?.human),
        },
        createdAt: countOf(wire.createdAt),
        updatedAt: countOf(wire.updatedAt),
        version: countOf(wire.version),
        ...(kind === "quest"
            ? {
                  quest: {
                      taskId,
                      agentId: idOf(wire.agentId) ?? id,
                      avatar:
                          taskId === null
                              ? null
                              : happyAgentEntityAvatarProject(
                                    endpoint,
                                    `/v0/tasks/${encodeURIComponent(taskId)}/avatar`,
                                    wire.avatar,
                                ),
                      private: wire.private === true,
                      spend: amountsRead(wire.spend),
                  },
              }
            : {}),
    };
}

function personRead(endpoint: string, value: unknown): QuestPerson | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    if (!wire || !id) return undefined;
    const thumbhash = textOf(questWireOf(wire.photo)?.thumbhash);
    return {
        id,
        name: textOf(wire.name),
        ...(thumbhash === null
            ? {}
            : {
                  imageUrl: happyAgentImageUrl(
                      endpoint,
                      `/v0/users/${encodeURIComponent(id)}/photo`,
                      thumbhash,
                  ),
              }),
    };
}

/** One page of `GET /v0/quests/tree`: whole quests, everything in the server's order. */
export interface QuestTreePage {
    readonly quests: readonly QuestNode[];
    readonly missions: readonly QuestNode[];
    readonly tasks: readonly QuestNode[];
    readonly teamView: QuestView;
    /** Views of the quests and missions whose own differ from what is above them. */
    readonly nodeViews: ReadonlyMap<string, QuestView>;
    readonly users: readonly QuestPerson[];
    readonly next: string | null;
}

export function questTreePageRead(endpoint: string, answer: unknown): QuestTreePage | undefined {
    const wire = questWireOf(answer);
    const views = questWireOf(wire?.views);
    const teamView = questViewRead(views?.team);
    if (!wire || !Array.isArray(wire.quests) || teamView === undefined) return undefined;
    const node = (value: unknown) => questNodeRead(endpoint, value);
    const nodeViews = new Map<string, QuestView>();
    for (const [id, value] of Object.entries(questWireOf(views?.nodes) ?? {})) {
        const view = questViewRead(value);
        if (view) nodeViews.set(id, view);
    }
    return {
        quests: listRead(wire.quests, node),
        missions: listRead(wire.missions, node),
        tasks: listRead(wire.tasks, node),
        teamView,
        nodeViews,
        users: listRead(wire.users, (user) => personRead(endpoint, user)),
        next: idOf(wire.next) ?? null,
    };
}

function nodeNameRead(value: unknown): QuestNodeName | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    const kind = kindRead(wire?.kind);
    return id && kind ? { id, kind, title: textOf(wire?.title) ?? "" } : undefined;
}

export function questGrantRead(value: unknown): QuestGrant | undefined {
    const wire = questWireOf(value);
    const agent = questWorkerRead(wire?.agent);
    const node = nodeNameRead(wire?.node);
    if (!wire || agent?.kind !== "agent" || !node) return undefined;
    return {
        agent,
        node,
        by: authorRead(wire.by) ?? AUTHOR_HIDDEN,
        at: countOf(wire.at),
        reason: textOf(wire.reason),
    };
}

/** A list with how many of it the reader may not see, which stands among it as one entry. */
const hiddenIn = (list: readonly unknown[]): number =>
    list.reduce<number>((sum, item) => sum + countOf(questWireOf(item)?.hidden), 0);

const grantsRead = (value: unknown): QuestGrants => ({
    given: listRead(value, questGrantRead),
    hidden: Array.isArray(value) ? hiddenIn(value) : 0,
});

/** `granting` is whether this server has grants at all; `canGrant` is absent where nobody said. */
export function questNodeDetailRead(
    endpoint: string,
    answer: unknown,
    granting: boolean,
): (Omit<QuestNodeDetail, "canGrant"> & { readonly canGrant?: boolean }) | undefined {
    const wire = questWireOf(questWireOf(answer)?.node);
    const node = questNodeRead(endpoint, wire);
    const view = questViewRead(wire?.view);
    if (!wire || !node || !view) return undefined;
    const counts = questWireOf(wire.counts);
    return {
        node,
        grants: granting ? grantsRead(wire.grants) : null,
        ...(!granting
            ? { canGrant: false }
            : typeof wire.canGrant === "boolean"
              ? { canGrant: wire.canGrant }
              : {}),
        // The node itself, where a server ends its path with it, is not its own parent.
        path: listRead(wire.path, nodeNameRead).filter((parent) => parent.id !== node.id),
        documentId: idOf(wire.documentId) ?? null,
        workflowDocumentId: idOf(wire.workflowDocumentId) ?? null,
        view,
        viewVersion: countOf(wire.viewVersion),
        counts: {
            feed: countOf(counts?.feed),
            artifacts: countOf(counts?.artifacts),
            posts: countOf(counts?.posts),
        },
    };
}

export function questAttachmentRead(value: unknown): QuestAttachment | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    if (!wire || !id) return undefined;
    const mimeType = textOf(wire.mimeType) ?? "application/octet-stream";
    const width = numberOf(wire.width);
    const height = numberOf(wire.height);
    const thumbhash = textOf(wire.thumbhash);
    return {
        id,
        name: textOf(wire.name) ?? id,
        mimeType,
        size: countOf(wire.size),
        kind:
            wire.kind === "image" || wire.kind === "video" || wire.kind === "file"
                ? wire.kind
                : mimeType.startsWith("image/")
                  ? "image"
                  : mimeType.startsWith("video/")
                    ? "video"
                    : "file",
        ...(width === null || height === null ? {} : { width, height }),
        ...(thumbhash === null ? {} : { thumbhash }),
    };
}

export function questArtifactRead(value: unknown): QuestArtifact | undefined {
    const wire = questWireOf(value);
    const artifactId = idOf(wire?.artifactId);
    const node = nodeNameRead(wire?.node);
    if (!wire || !artifactId || !node) return undefined;
    return {
        kind: questWireOf(wire.taskArtifact) ? "task" : "catalog",
        artifactId,
        title: textOf(wire.title) ?? "",
        type: textOf(wire.type),
        by: authorRead(wire.by) ?? null,
        at: countOf(wire.at),
        node,
    };
}

function changeRead(value: unknown): QuestChange | undefined {
    const wire = questWireOf(value);
    const predicate = idOf(wire?.predicate);
    if (!wire || !predicate) return undefined;
    const fromLabel = textOf(wire.fromLabel);
    const toLabel = textOf(wire.toLabel);
    return {
        predicate,
        label: textOf(wire.label) ?? predicate,
        from: fieldValueRead(wire.from) ?? null,
        to: fieldValueRead(wire.to) ?? null,
        ...(fromLabel === null ? {} : { fromLabel }),
        ...(toLabel === null ? {} : { toLabel }),
    };
}

const FEED_KINDS: ReadonlySet<unknown> = new Set([
    "update",
    "artifact",
    "post",
    "work",
    "member",
    "created",
    "grant",
]);
const GRANT_CAUSES: ReadonlySet<unknown> = new Set(["left", "archived", "moved", "owner_changed"]);

function feedGrantRead(value: unknown): QuestFeedItem["grant"] {
    const wire = questWireOf(value);
    const agent = questWorkerRead(wire?.agent);
    if (!wire || !agent) return null;
    const { action, cause } = wire;
    if (action !== "given" && action !== "taken_back" && action !== "ended") return null;
    return {
        agent,
        action,
        cause: GRANT_CAUSES.has(cause) ? (cause as QuestGrantCause) : null,
        reason: textOf(wire.reason),
    };
}

export function questFeedItemRead(value: unknown): QuestFeedItem | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    const node = nodeNameRead(wire?.node);
    const by = authorRead(wire?.by);
    if (!wire || !id || !node || !by || !FEED_KINDS.has(wire.kind)) return undefined;
    const work = questWireOf(wire.work);
    const workAgent = questWorkerRead(work?.agent);
    const member = questWireOf(wire.member);
    const memberAgent = questWorkerRead(member?.agent);
    const grant = feedGrantRead(wire.grant);
    // It says nothing without what was given.
    if (wire.kind === "grant" && !grant) return undefined;
    return {
        id,
        node,
        at: countOf(wire.at),
        by,
        kind: wire.kind as QuestFeedKind,
        text: textOf(wire.text) ?? "",
        changes: listRead(wire.changes, changeRead),
        artifacts: listRead(wire.artifacts, questArtifactRead),
        attachments: listRead(wire.attachments, questAttachmentRead),
        postId: textOf(wire.postId),
        work:
            work && workAgent
                ? {
                      agent: workAgent,
                      action: work.action === "stopped" ? "stopped" : "started",
                      nodes: listRead(work.nodes, nodeNameRead),
                      note: textOf(work.note),
                  }
                : null,
        member:
            member && memberAgent
                ? { agent: memberAgent, action: member.action === "left" ? "left" : "joined" }
                : null,
        grant,
    };
}

function needsRead(value: unknown): QuestNeeds | null {
    const wire = questWireOf(value);
    if (wire?.kind === "human") return { kind: "human" };
    if (wire?.kind === "user") return { kind: "user", userIds: stringsRead(wire.userIds) };
    return null;
}

export function questPostRead(value: unknown): QuestPost | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    const node = nodeNameRead(wire?.node);
    if (!wire || !id || !node) return undefined;
    const createdAt = countOf(wire.createdAt);
    return {
        id,
        node,
        title: textOf(wire.title) ?? "",
        text: textOf(wire.text) ?? "",
        attachments: listRead(wire.attachments, questAttachmentRead),
        by: authorRead(wire.by) ?? AUTHOR_HIDDEN,
        needs: needsRead(wire.needs),
        resolvedAt: numberOf(wire.resolvedAt),
        resolvedBy: authorRead(wire.resolvedBy) ?? null,
        commentCount: countOf(wire.commentCount),
        lastActivityAt: numberOf(wire.lastActivityAt) ?? createdAt,
        createdAt,
        editedAt: numberOf(wire.editedAt),
        deleted: wire.deleted === true,
    };
}

export function questCommentRead(value: unknown): QuestComment | undefined {
    const wire = questWireOf(value);
    const id = idOf(wire?.id);
    const postId = idOf(wire?.postId);
    if (!wire || !id || !postId) return undefined;
    return {
        id,
        postId,
        parentId: idOf(wire.parentId) ?? null,
        text: textOf(wire.text) ?? "",
        attachments: listRead(wire.attachments, questAttachmentRead),
        by: authorRead(wire.by) ?? AUTHOR_HIDDEN,
        needs: needsRead(wire.needs),
        resolvedAt: numberOf(wire.resolvedAt),
        resolvedBy: authorRead(wire.resolvedBy) ?? null,
        createdAt: countOf(wire.createdAt),
        editedAt: numberOf(wire.editedAt),
        deleted: wire.deleted === true,
    };
}

export interface QuestPage<T> {
    readonly items: readonly T[];
    readonly next: string | null;
}

function pageRead<T>(
    list: unknown,
    next: unknown,
    read: (value: unknown) => T | undefined,
): QuestPage<T> | undefined {
    return Array.isArray(list)
        ? { items: listRead(list, read), next: idOf(next) ?? null }
        : undefined;
}

export const questFeedPageRead = (answer: unknown): QuestPage<QuestFeedItem> | undefined => {
    const wire = questWireOf(answer);
    return pageRead(wire?.items, wire?.next, questFeedItemRead);
};
/** One page of a list, with how many of it the reader may not see. */
export interface QuestPageHidden<T> extends QuestPage<T> {
    readonly hidden: number;
}
export function questGrantsPageRead(answer: unknown): QuestPageHidden<QuestGrant> | undefined {
    const wire = questWireOf(answer);
    const page = pageRead(wire?.grants, wire?.next, questGrantRead);
    return page && { ...page, hidden: grantsRead(wire?.grants).hidden };
}
/** The agent tasks in a quest, its own first. */
export function questMembersPageRead(answer: unknown): QuestPageHidden<QuestAgent> | undefined {
    const wire = questWireOf(answer);
    const page = pageRead(wire?.members, wire?.next, (value) => {
        const one = questWorkerRead(value);
        return one?.kind === "agent" ? one : undefined;
    });
    return page && { ...page, hidden: hiddenIn(wire?.members as readonly unknown[]) };
}
export const questArtifactsPageRead = (answer: unknown): QuestPage<QuestArtifact> | undefined => {
    const wire = questWireOf(answer);
    return pageRead(wire?.artifacts, wire?.next, questArtifactRead);
};
export const questPostsPageRead = (answer: unknown): QuestPage<QuestPost> | undefined => {
    const wire = questWireOf(answer);
    return pageRead(wire?.posts, wire?.next, questPostRead);
};

export function questPostPageRead(
    answer: unknown,
): { readonly post: QuestPost; readonly comments: readonly QuestComment[] } | undefined {
    const wire = questWireOf(answer);
    const post = questPostRead(wire?.post);
    return post && Array.isArray(wire?.comments)
        ? { post, comments: listRead(wire.comments, questCommentRead) }
        : undefined;
}

/**
 * What one model used, as the server meters it. `cacheRead` and `cacheWrite`
 * are parts of `input` and `reasoning` is a part of `output`, so none of them
 * adds to the two; `images` counts pictures, not tokens.
 */
function modelTokensRead(value: unknown): number {
    const counts = questWireOf(value);
    return countOf(counts?.input) + countOf(counts?.output);
}

/** `tokens` is `{ [provider]: { [model]: counts } }`. */
function spendByModelRead(tokens: unknown): QuestSpend["byModel"] {
    return Object.entries(questWireOf(tokens) ?? {}).flatMap(([provider, models]) =>
        Object.entries(questWireOf(models) ?? {}).map(([model, counts]) => ({
            provider,
            model,
            tokens: modelTokensRead(counts),
        })),
    );
}

function spendAmountsRead(value: Wire): QuestSpendAmounts {
    return {
        ...amountsRead(value),
        tokens: spendByModelRead(value.tokens).reduce((sum, { tokens }) => sum + tokens, 0),
    };
}

export function questSpendRead(answer: unknown): QuestSpend | undefined {
    const wire = questWireOf(questWireOf(answer)?.spend);
    if (!wire) return undefined;
    const rows = <T>(value: unknown, read: (row: Wire) => T | undefined): readonly T[] =>
        listRead(value, (item) => {
            const row = questWireOf(item);
            return row && read(row);
        });
    return {
        ...spendAmountsRead(wire),
        byModel: spendByModelRead(wire.tokens),
        byMission: rows(wire.byMission, (row) => ({
            nodeId: textOf(row.nodeId),
            title: textOf(row.title),
            ...spendAmountsRead(row),
        })),
        byTask: rows(wire.byTask, (row) => ({
            taskId: textOf(row.taskId),
            agentId: textOf(row.agentId),
            title: textOf(row.title),
            hidden: countOf(row.hidden),
            ...spendAmountsRead(row),
        })),
        byDay: rows(wire.byDay, (row) => {
            const day = textOf(row.day);
            return day === null ? undefined : { day, ...spendAmountsRead(row) };
        }),
        since: numberOf(wire.since),
    };
}

/** What a `quests.changed` says changed; every part of every quest when it names none. */
export interface QuestHint {
    readonly questId: string | null;
    readonly nodeIds: readonly string[] | null;
    readonly parts: ReadonlySet<string> | null;
    readonly mutationId: string | null;
}

export function questHintRead(event: unknown): QuestHint {
    const wire = questWireOf(event);
    const payload = questWireOf(wire?.payload);
    return {
        questId: idOf(payload?.questId) ?? null,
        nodeIds: Array.isArray(payload?.nodeIds) ? stringsRead(payload.nodeIds) : null,
        parts: Array.isArray(payload?.parts) ? new Set(stringsRead(payload.parts)) : null,
        mutationId: textOf(payload?.mutationId) ?? textOf(wire?.mutationId),
    };
}
