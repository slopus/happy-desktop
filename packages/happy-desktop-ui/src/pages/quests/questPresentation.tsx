import {
    QUEST_PREDICATE_DUE,
    happyAgentEntityTile,
    type HappyMessagingPerson,
    type QuestArtifactName,
    type QuestAttachment,
    type QuestAuthor,
    type QuestNode,
    type QuestNodeKind,
    type QuestNodeName,
    type QuestOpenNeeds,
    type QuestProgress,
    type QuestStatusCategory,
    type QuestStatusView,
    type QuestTone,
    type QuestWorker,
} from "happy-desktop-state";
import { formatList, formatNumber, t } from "happy-desktop-i18n";
import { Avatar, type AvatarSize } from "../../Avatar";
import type { FileLinkOpenHandler } from "../../fileReference";
import { Icon } from "../../Icon";
import { localDaysFrom, type LocalTimeZone } from "../../localTime";
import type { LinkOpenHandler } from "../../MessageMarkdown";
import type { MessageReferences } from "../../messageReferences";
import { Ionicon, type IoniconName } from "../../vectorIcons/VectorIcon";
import { initialsOf } from "../surfaces/surfacePresentation";

/** A person as a quest draws them. */
export interface QuestPersonView {
    readonly name: string;
    readonly imageUrl?: string;
}

/**
 * What the window around a quest supplies to everything drawn of it: the
 * clock, who people and agents are, and where links and files open.
 */
export interface QuestHost {
    readonly now: number;
    readonly zone?: LocalTimeZone;
    /** The reader, once known. */
    readonly viewerId: string | null;
    /** Everyone who may be picked, in the order to list them. */
    readonly people: readonly HappyMessagingPerson[];
    /** Someone by user ID; absent for one this window does not know. */
    readonly person: (userId: string) => QuestPersonView | undefined;
    /** An agent's name by its ID; absent for one this window does not know. */
    readonly agentName: (agentId: string) => string | undefined;
    /** Opens an agent's conversation. Without it an agent is only named. */
    readonly onAgentOpen?: (agentId: string) => void;
    /** What the Happy links in what people wrote read as, and where they open. */
    readonly references?: MessageReferences;
    readonly onLinkOpen?: LinkOpenHandler;
    readonly onFileLinkOpen?: FileLinkOpenHandler;
    /** Where a picture's or a video's bytes are read from. */
    readonly attachmentUrl: (attachmentId: string) => string;
    /** Shows a picture or a video in the window's viewer, among the others it stands with. */
    readonly onAttachmentOpen: (
        attachment: QuestAttachment,
        among: readonly QuestAttachment[],
    ) => void;
    readonly onAttachmentSave: (attachment: QuestAttachment) => void;
    readonly onArtifactOpen: (artifact: QuestArtifactName) => void;
}

/* ---- Words ---------------------------------------------------------------- */

export const questNodeTitle = (node: Pick<QuestNodeName, "kind" | "title">): string =>
    node.title.trim() || t().quests.untitled({ kind: node.kind });

export const questPersonName = (host: QuestHost, userId: string): string =>
    host.person(userId)?.name ?? t().quests.workers.unknownPerson;

export const questPeopleNames = (host: QuestHost, userIds: readonly string[]): string =>
    formatList(
        userIds.map((id) => questPersonName(host, id)),
        { type: "conjunction" },
    );

export function questAuthorName(host: QuestHost, author: QuestAuthor): string {
    if (author.hidden) return t().quests.workers.hiddenAgent;
    if (author.kind === "user") return questPersonName(host, author.id);
    return host.agentName(author.id) ?? author.title ?? t().quests.workers.agent;
}

export function questWorkerName(worker: QuestWorker): string {
    return worker.kind === "hidden"
        ? t().quests.workers.hidden({ count: worker.count })
        : worker.title.trim() || t().quests.workers.agent;
}

/** Whether a node still to be done is past the day it is due. */
export function questOverdue(host: QuestHost, node: QuestNode): boolean {
    const due = node.fields[QUEST_PREDICATE_DUE];
    return (
        typeof due === "number" &&
        node.category !== "done" &&
        node.category !== "canceled" &&
        localDaysFrom(host.now, due, host.zone) < 0
    );
}

/* ---- Marks ---------------------------------------------------------------- */

/** Each category has a shape of its own, so a status is told without its colour. */
const CATEGORY_GLYPH: Record<QuestStatusCategory, IoniconName> = {
    todo: "ellipse-outline",
    active: "contrast-outline",
    blocked: "remove-circle",
    done: "checkmark-circle",
    canceled: "close-circle-outline",
};

/** A status's mark: the shape of its category in the tone its view gives it. */
export function QuestStatusGlyph(props: {
    category: QuestStatusCategory;
    tone: QuestTone;
    size?: 12 | 14 | 16;
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-quest-status-glyph"
            data-category={props.category}
            data-tone={props.tone}
        >
            <Ionicon name={CATEGORY_GLYPH[props.category]} size={props.size ?? 14} />
        </span>
    );
}

/** The status a node has, as its view names it; one the view lost reads as its own ID. */
export function questStatusOf(
    node: Pick<QuestNode, "status" | "category">,
    statuses: readonly QuestStatusView[],
): Pick<QuestStatusView, "label" | "category" | "tone"> {
    return (
        statuses.find((status) => status.id === node.status) ?? {
            label: node.status || t().quests.field.noStatus,
            category: node.category,
            tone: "neutral",
        }
    );
}

const KIND_GLYPH: Record<QuestNodeKind, IoniconName> = {
    quest: "map-outline",
    mission: "flag-outline",
    task: "footsteps-outline",
};

export function QuestKindGlyph(props: { kind: QuestNodeKind; size?: 14 | 16 | 18 }) {
    return (
        <span aria-hidden="true" className="happy-quest-kind-glyph" data-kind={props.kind}>
            <Ionicon name={KIND_GLYPH[props.kind]} size={props.size ?? 16} />
        </span>
    );
}

/** What leads a node wherever it stands: a quest's own picture, else its kind's glyph. */
export function QuestNodeMark(props: { node: QuestNode; size?: AvatarSize }) {
    const avatar = props.node.quest?.avatar;
    if (!avatar) return <QuestKindGlyph kind={props.node.kind} />;
    const tile = happyAgentEntityTile(avatar.icon);
    return (
        <Avatar
            aria-hidden="true"
            imageUrl={avatar.url}
            {...(tile ? { imageTile: tile } : {})}
            initials=""
            size={props.size ?? "xs"}
            type="agent"
        />
    );
}

/** A person's face, or the mark an agent wears where no picture of it is known. */
export function QuestFace(props: {
    host: QuestHost;
    actor: { readonly kind: "user" | "agent"; readonly id: string };
    size?: AvatarSize;
}) {
    const { actor, host } = props;
    if (actor.kind === "agent")
        return (
            <Avatar
                aria-hidden="true"
                icon="agents"
                initials=""
                size={props.size ?? "xs"}
                type="agent"
            />
        );
    const person = host.person(actor.id);
    return (
        <Avatar
            aria-hidden="true"
            initials={initialsOf(person?.name ?? "")}
            placeholderSeed={actor.id}
            size={props.size ?? "xs"}
            {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
        />
    );
}

/* ---- Progress ------------------------------------------------------------- */

/** The parts of a progress bar, in the order work goes through them. */
export const QUEST_PROGRESS_PARTS = ["done", "active", "people", "blocked", "todo"] as const;
export type QuestProgressPart = (typeof QUEST_PROGRESS_PARTS)[number];

export function questProgressCount(progress: QuestProgress, part: QuestProgressPart): number {
    switch (part) {
        case "done":
            return progress.done;
        case "active":
            return progress.active;
        case "people":
            return progress.blockedOnPeople;
        case "blocked":
            return progress.blocked - progress.blockedOnPeople;
        case "todo":
            return progress.todo;
    }
}

export function questProgressPartText(part: QuestProgressPart, count: number): string {
    const words = t().quests.progress;
    switch (part) {
        case "done":
            return words.doneCount({ count });
        case "active":
            return words.active({ count });
        case "people":
            return words.onPeople({ count });
        case "blocked":
            return words.blocked({ count });
        case "todo":
            return words.todo({ count });
    }
}

/** All of a progress in words: how much is done, then every other part there is. */
export function questProgressText(progress: QuestProgress): string {
    const words = t().quests.progress;
    if (progress.total === 0) return words.none;
    return formatList(
        [
            words.done({
                done: formatNumber(progress.done),
                total: formatNumber(progress.total),
            }),
            ...(["active", "blocked", "people"] as const).flatMap((part) => {
                const count = questProgressCount(progress, part);
                return count === 0 ? [] : [questProgressPartText(part, count)];
            }),
        ],
        { type: "unit", style: "short" },
    );
}

/**
 * How far a quest or a mission is, as one bar. Each part has a texture of its
 * own: done is solid, active is striped, blocked is hollow, and blocked on a
 * person is hollow with a bar in it. What is still to do is the empty track.
 */
export function QuestProgressBar(props: { progress: QuestProgress; className?: string }) {
    const { progress } = props;
    return (
        <span
            aria-label={questProgressText(progress)}
            className={["happy-quest-progress", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="quest-progress"
            role="img"
        >
            {QUEST_PROGRESS_PARTS.map((part) => {
                const count = questProgressCount(progress, part);
                return part === "todo" || count === 0 ? null : (
                    <span
                        className="happy-quest-progress__part"
                        data-part={part}
                        key={part}
                        style={{ width: `${String((count / progress.total) * 100)}%` }}
                    />
                );
            })}
        </span>
    );
}

/* ---- At work, and open questions ------------------------------------------ */

const workersCount = (workers: readonly QuestWorker[]): number =>
    workers.reduce((count, worker) => count + (worker.kind === "hidden" ? worker.count : 1), 0);

/** Everyone at work on a node, by name, saying who runs right now. */
export function questWorkersText(workers: readonly QuestWorker[]): string {
    const words = t().quests.workers;
    return formatList(
        workers.map((worker) =>
            worker.kind === "hidden"
                ? questWorkerName(worker)
                : worker.running
                  ? words.running({ name: questWorkerName(worker) })
                  : words.idle({ name: questWorkerName(worker) }),
        ),
        { type: "unit" },
    );
}

/** How many agents work on a node; lit while one of them runs. */
export function QuestWorkersMark(props: { workers: readonly QuestWorker[] }) {
    const count = workersCount(props.workers);
    if (count === 0) return null;
    const running = props.workers.some((worker) => worker.kind === "agent" && worker.running);
    const text = questWorkersText(props.workers);
    return (
        <span
            aria-label={text}
            className="happy-quest-mark"
            data-happy-desktop-ui="quest-workers"
            data-running={running ? "" : undefined}
            role="img"
            title={text}
        >
            <Icon name={running ? "zap" : "agents"} size={14} />
            <span aria-hidden="true">{formatNumber(count)}</span>
        </span>
    );
}

/** Questions waiting in a node and below it; the reader's own stand out. */
export function QuestNeedsMark(props: { needs: QuestOpenNeeds }) {
    const { needs } = props;
    const mine = needs.me;
    const count = mine > 0 ? mine : needs.people + needs.human;
    if (count === 0) return null;
    const words = t().quests.needs;
    const text = mine > 0 ? words.me({ count }) : words.open({ count });
    return (
        <span
            aria-label={text}
            className="happy-quest-mark"
            data-happy-desktop-ui="quest-needs"
            data-mine={mine > 0 ? "" : undefined}
            role="img"
            title={text}
        >
            <Icon name="question" size={14} />
            <span aria-hidden="true">{formatNumber(count)}</span>
        </span>
    );
}
