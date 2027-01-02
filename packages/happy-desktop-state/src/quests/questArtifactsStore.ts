import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    taskArtifactAgents,
    taskArtifactsJudged,
    taskArtifactsShown,
    taskArtifactsWithheld,
    type TaskArtifactAccess,
} from "../taskContent/taskArtifactAccess.js";
import type { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import {
    questChangeWrite,
    questRefusal,
    questTriesLate,
    questUnconfirmed,
    questWriteDoubted,
    type QuestEdits,
    type QuestTries,
    type QuestWriteFailure,
} from "./questEdits.js";
import type { QuestArtifactChoice } from "./questFeedStore.js";
import { questAccessConcerns, questAuthorJudged, questPartConcerns } from "./questFeedStore.js";
import { questSubscribers } from "./questFollow.js";
import { questArtifactsPageRead } from "./questNodeRead.js";
import { questArtifactKey, type QuestArtifact, type QuestArtifactName } from "./questNodeTypes.js";
import { questWriteLateWatch } from "./questSameWrite.js";
import { questPagesCreate, type QuestList } from "./questPages.js";

export interface QuestArtifactsSnapshot extends QuestList<QuestArtifact> {
    /** Being linked, shown first until the server answers. */
    readonly linking: readonly QuestArtifactChoice[];
    readonly failure: (QuestWriteFailure & { readonly title: string }) | null;
}

/** One the reader is linking. */
interface QuestLinking {
    /** Of the request that links it. */
    readonly mutationId: string;
    readonly artifact: QuestArtifactChoice;
    /** Once the server took it, how many reads had started: the first after them has its row. */
    readonly taken: number | null;
}

/** One linked or unlinked without anybody knowing what came of it. */
interface QuestLinkDoubted {
    readonly artifact: QuestArtifactChoice;
    readonly on: boolean;
    readonly again: () => void;
    readonly tries: QuestTries;
    /** The list was read since, so it shows as that has it. */
    readonly read: boolean;
}

/** The artifacts of one node and of everything below it. */
export interface QuestArtifactsStore {
    get(): QuestArtifactsSnapshot;
    subscribe(listener: () => void): () => void;
    olderLoad(): void;
    artifactsRetry(): void;
    artifactLink(artifact: QuestArtifactChoice): void;
    /** Takes it off the node it is linked to. The artifact itself stays. */
    artifactUnlink(artifact: QuestArtifact): void;
    /** Sends the one that could not be confirmed again. */
    failureRetry(): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

export function questArtifactsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly taskArtifacts: TaskArtifactAccess;
    readonly idCreate: () => string;
    readonly nodeId: string;
    readonly questId: () => string | null;
}): QuestArtifactsStore {
    /** Holds the writes on their way; another one once the reader lost what they are about. */
    let writes = new AbortController();
    const nodePath = (nodeId: string): string =>
        `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(nodeId))}`;
    const linkPath = (nodeId: string, { artifactId, kind }: QuestArtifactName): string =>
        `${nodePath(nodeId)}/${kind === "task" ? "task-artifacts" : "artifacts"}/${encodeURIComponent(artifactId)}`;
    let linking: readonly QuestLinking[] = [];
    let unlinking: readonly string[] = [];
    let failure: { readonly artifact: QuestArtifactChoice; readonly error: UserError } | null =
        null;
    /** Oldest first; one is said at a time. */
    let doubted: readonly QuestLinkDoubted[] = [];
    let snapshot: QuestArtifactsSnapshot | undefined;
    const changed = (): void => {
        snapshot = undefined;
        subscribers.notify();
    };
    const pages = questPagesCreate<QuestArtifact>({
        request: deps.request,
        sync: deps.sync,
        access: deps.access,
        questId: deps.questId,
        path: () => `${nodePath(deps.nodeId)}/artifacts`,
        read: questArtifactsPageRead,
        keyOf: questArtifactKey,
        // Linking one is told as feed news; a title changes with its artifact.
        concerns: questPartConcerns(["feed", "access"], deps.questId),
        // One unlinked by somebody else can be on any page.
        whole: questAccessConcerns,
        artifacts: {
            access: deps.taskArtifacts,
            of: (item) => taskArtifactAgents([item]),
            judged(item, verdicts) {
                const [one] = taskArtifactsJudged([item], verdicts);
                if (one === undefined) return null;
                const by = one.by && questAuthorJudged(one.by, verdicts);
                return by === one.by ? one : { ...one, by };
            },
        },
        adopted(started) {
            const left = linking.filter(({ taken }) => taken === null || started <= taken);
            if (left.length === linking.length && doubted.length === 0) return;
            linking = left;
            // As the list has it: it was done, whatever became of the answer.
            const there = new Set(pages.get().items.map(questArtifactKey));
            doubted = doubted.flatMap((one) =>
                there.has(questArtifactKey(one.artifact)) === one.on
                    ? []
                    : [{ ...one, read: true }],
            );
            changed();
        },
        changed,
    });
    const subscribers = questSubscribers(pages.follow, deps.access);
    /** Named by nothing but the reader's own unanswered or refused acts. */
    const loose = (): readonly string[] =>
        taskArtifactAgents([
            ...linking.map(({ artifact }) => artifact),
            ...(failure ? [failure.artifact] : []),
            ...doubted.map(({ artifact }) => artifact),
        ]);
    /** What is asked of one now is what counts, whatever became of what was asked before. */
    const overtake = (key: string): void => {
        doubted = doubted.filter((one) => questArtifactKey(one.artifact) !== key);
    };
    /** Sets one aside that nobody knows the outcome of: it shows as asked until the list is read. */
    const setAside = (one: QuestLinkDoubted): void => {
        doubted = [...doubted, one];
        if (one.tries.first) questWriteLateWatch(one.tries.first, writes.signal, changed);
        changed();
        deps.taskArtifacts.changed();
        pages.reread();
    };
    /** The one that is said, as its name is the reader's to see. */
    const doubtSaid = (): QuestLinkDoubted | undefined =>
        doubted.find(({ artifact }) => taskArtifactsShown([artifact]).length > 0);
    const link = (
        own: QuestLinking,
        send: () => Promise<unknown>,
        signal: AbortSignal,
        tries: QuestTries = {},
    ): void => {
        const { artifact, mutationId } = own;
        linking = [own, ...linking];
        changed();
        deps.taskArtifacts.changed();
        void questChangeWrite(signal, send, tries).then(
            () => {
                if (signal.aborted) return;
                // It is the list's to show from the next read on, or not to show.
                const taken = pages.started();
                linking = linking.map((one) =>
                    one.mutationId === mutationId ? { ...one, taken } : one,
                );
                pages.follow.readNow();
            },
            (error: unknown) => {
                const now = linking.find((one) => one.mutationId === mutationId);
                if (signal.aborted || !now) return;
                linking = linking.filter((one) => one !== now);
                if (questWriteDoubted(error)) {
                    const again = (): void => {
                        overtake(questArtifactKey(artifact));
                        link({ ...now, taken: null }, send, signal, tries);
                    };
                    setAside({ artifact: now.artifact, on: true, again, tries, read: false });
                    return;
                }
                changed();
                void refused(now.artifact, error);
            },
        );
    };
    const unlink = (
        artifact: QuestArtifactChoice,
        send: () => Promise<unknown>,
        signal: AbortSignal,
        tries: QuestTries = {},
    ): void => {
        const key = questArtifactKey(artifact);
        unlinking = [...unlinking, key];
        changed();
        const over = (): void => {
            unlinking = unlinking.filter((one) => one !== key);
        };
        void questChangeWrite(signal, send, tries).then(
            () => {
                if (signal.aborted) return;
                pages.remove(key);
                over();
                changed();
            },
            (error: unknown) => {
                if (signal.aborted || !unlinking.includes(key)) return;
                over();
                if (questWriteDoubted(error)) {
                    const again = (): void => {
                        overtake(key);
                        unlink(artifact, send, signal, tries);
                    };
                    setAside({ artifact, on: false, again, tries, read: false });
                    return;
                }
                changed();
                void refused(artifact, error);
            },
        );
    };
    /** Changes, or drops, what the reader's own acts name. */
    const ownChange = (
        change: (own: readonly QuestArtifactChoice[]) => readonly QuestArtifactChoice[],
    ): void => {
        const next = linking.flatMap((one) => {
            const [artifact] = change([one.artifact]);
            if (artifact === one.artifact) return [one];
            return artifact === undefined ? [] : [{ ...one, artifact }];
        });
        const aside = doubted.flatMap((one) => {
            const [artifact] = change([one.artifact]);
            if (artifact === one.artifact) return [one];
            return artifact === undefined ? [] : [{ ...one, artifact }];
        });
        const [refused] = failure ? change([failure.artifact]) : [];
        if (
            next.length === linking.length &&
            next.every((one, index) => one === linking[index]) &&
            aside.length === doubted.length &&
            aside.every((one, index) => one === doubted[index]) &&
            refused === failure?.artifact
        )
            return;
        linking = next;
        doubted = aside;
        failure = failure && refused ? { ...failure, artifact: refused } : null;
        changed();
    };
    const artifactsStop = deps.taskArtifacts.hold({
        held: () => [...pages.artifacts(), ...loose()],
        loose: () => (subscribers.active() ? loose() : []),
        judged(verdicts) {
            pages.judged(verdicts);
            ownChange((own) => taskArtifactsJudged(own, verdicts));
        },
        withheld(agentIds, why) {
            pages.withheld(agentIds);
            ownChange((own) => taskArtifactsWithheld(own, agentIds, why));
        },
        returned: pages.returned,
    });
    /** Says why a write was refused, and nothing of an artifact that is not the reader's to read. */
    const refused = async (artifact: QuestArtifactChoice, error: unknown): Promise<void> => {
        const { signal } = writes;
        const gone = await deps.taskArtifacts
            .check(taskArtifactAgents([artifact]))
            .catch(() => new Set<string>());
        if (gone.size > 0 || signal.aborted) return;
        failure = { artifact, error: questRefusal(error) };
        // Its name goes first when it is hidden at the moment.
        deps.taskArtifacts.changed();
        changed();
    };
    const holdStop = deps.access.hold({
        questId: deps.questId,
        nodeId: () => deps.edits.idOf(deps.nodeId),
        judges: true,
        followed: subscribers.active,
        forget(gone) {
            linking = [];
            unlinking = [];
            failure = null;
            doubted = [];
            snapshot = undefined;
            if (gone) {
                writes.abort();
                writes = new AbortController();
            }
            pages.forget(gone);
        },
    });

    return {
        get() {
            if (snapshot) return snapshot;
            const list = pages.get();
            const known = new Set(list.items.map(questArtifactKey));
            const [refused] = failure ? taskArtifactsShown([failure.artifact]) : [];
            const unread = doubted.filter((one) => !one.read);
            const hidden = new Set([
                ...unlinking,
                ...unread.flatMap(({ artifact, on }) => (on ? [] : [questArtifactKey(artifact)])),
            ]);
            const unsure = doubtSaid();
            snapshot = {
                ...list,
                items:
                    hidden.size === 0
                        ? list.items
                        : list.items.filter((item) => !hidden.has(questArtifactKey(item))),
                linking: taskArtifactsShown([
                    ...unread.flatMap(({ artifact, on }) => (on ? [artifact] : [])),
                    ...linking.map(({ artifact }) => artifact),
                ]).filter((artifact) => !known.has(questArtifactKey(artifact))),
                failure:
                    failure && refused
                        ? { title: refused.title, error: failure.error }
                        : unsure
                          ? {
                                title: unsure.artifact.title,
                                error: questUnconfirmed(),
                                unconfirmed: { retry: !questTriesLate(unsure.tries) },
                            }
                          : null,
            };
            return snapshot;
        },
        subscribe(listener) {
            const stop = subscribers.subscribe(listener);
            deps.taskArtifacts.changed();
            return stop;
        },
        olderLoad: pages.olderLoad,
        artifactsRetry: pages.retry,
        artifactLink(artifact) {
            const key = questArtifactKey(artifact);
            if (linking.some((one) => questArtifactKey(one.artifact) === key)) return;
            const before = doubted.find((one) => one.on && questArtifactKey(one.artifact) === key);
            failure = null;
            // One too old is not sent again: this is a new one.
            if (before && !questTriesLate(before.tries)) {
                before.again();
                return;
            }
            overtake(key);
            const mutationId = deps.idCreate();
            const { signal } = writes;
            // The same request each time, whatever the node is called by then.
            const path = linkPath(deps.nodeId, artifact);
            link(
                { mutationId, artifact, taken: null },
                () => deps.request("PUT", path, { mutationId }, undefined, signal),
                signal,
            );
        },
        artifactUnlink(artifact) {
            const key = questArtifactKey(artifact);
            if (unlinking.includes(key)) return;
            const before = doubted.find((one) => !one.on && questArtifactKey(one.artifact) === key);
            failure = null;
            // One too old is not sent again: this is a new one.
            if (before && !questTriesLate(before.tries)) {
                before.again();
                return;
            }
            overtake(key);
            linking = linking.filter((one) => questArtifactKey(one.artifact) !== key);
            const mutationId = deps.idCreate();
            const { signal } = writes;
            const path = `${linkPath(artifact.node.id, artifact)}?mutationId=${encodeURIComponent(mutationId)}`;
            unlink(
                artifact,
                () => deps.request("DELETE", path, undefined, undefined, signal),
                signal,
            );
        },
        failureRetry() {
            const one = doubtSaid();
            if (!one) return;
            if (!questTriesLate(one.tries)) {
                one.again();
                return;
            }
            changed();
            pages.reread();
        },
        failureDismiss() {
            const one = doubtSaid();
            if (failure) failure = null;
            else doubted = doubted.filter((other) => other !== one);
            changed();
        },
        [Symbol.dispose]() {
            writes.abort();
            holdStop();
            artifactsStop();
            subscribers.dispose();
        },
    };
}
