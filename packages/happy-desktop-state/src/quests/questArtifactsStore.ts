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
import { questRefusal, questWrite, type QuestEdits } from "./questEdits.js";
import type { QuestArtifactChoice } from "./questFeedStore.js";
import { questAccessConcerns, questAuthorJudged, questPartConcerns } from "./questFeedStore.js";
import { questSubscribers } from "./questFollow.js";
import { questArtifactsPageRead } from "./questNodeRead.js";
import { questArtifactKey, type QuestArtifact, type QuestArtifactName } from "./questNodeTypes.js";
import { questPagesCreate, type QuestList } from "./questPages.js";

export interface QuestArtifactsSnapshot extends QuestList<QuestArtifact> {
    /** Being linked, shown first until the server answers. */
    readonly linking: readonly QuestArtifactChoice[];
    readonly failure: { readonly title: string; readonly error: UserError } | null;
}

/** One the reader is linking. */
interface QuestLinking {
    /** Of the request that links it. */
    readonly mutationId: string;
    readonly artifact: QuestArtifactChoice;
    /** Once the server took it, how many reads had started: the first after them has its row. */
    readonly taken: number | null;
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
            if (left.length === linking.length) return;
            linking = left;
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
        ]);
    /** Changes, or drops, what the reader's own acts name. */
    const ownChange = (
        change: (own: readonly QuestArtifactChoice[]) => readonly QuestArtifactChoice[],
    ): void => {
        const next = linking.flatMap((one) => {
            const [artifact] = change([one.artifact]);
            if (artifact === one.artifact) return [one];
            return artifact === undefined ? [] : [{ ...one, artifact }];
        });
        const [refused] = failure ? change([failure.artifact]) : [];
        if (
            next.length === linking.length &&
            next.every((one, index) => one === linking[index]) &&
            refused === failure?.artifact
        )
            return;
        linking = next;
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
            snapshot = {
                ...list,
                items:
                    unlinking.length === 0
                        ? list.items
                        : list.items.filter((item) => !unlinking.includes(questArtifactKey(item))),
                linking: taskArtifactsShown(linking.map(({ artifact }) => artifact)).filter(
                    (artifact) => !known.has(questArtifactKey(artifact)),
                ),
                failure: failure && refused ? { title: refused.title, error: failure.error } : null,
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
            const mutationId = deps.idCreate();
            linking = [{ mutationId, artifact, taken: null }, ...linking];
            failure = null;
            changed();
            deps.taskArtifacts.changed();
            const { signal } = writes;
            // The same request each time, whatever the node is called by then.
            const path = linkPath(deps.nodeId, artifact);
            void questWrite(signal, () =>
                deps.request("PUT", path, { mutationId }, undefined, signal),
            ).then(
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
                    const own = linking.find((one) => one.mutationId === mutationId);
                    if (signal.aborted || !own) return;
                    linking = linking.filter((one) => one !== own);
                    changed();
                    void refused(own.artifact, error);
                },
            );
        },
        artifactUnlink(artifact) {
            const key = questArtifactKey(artifact);
            if (unlinking.includes(key)) return;
            const mutationId = deps.idCreate();
            unlinking = [...unlinking, key];
            linking = linking.filter((one) => questArtifactKey(one.artifact) !== key);
            failure = null;
            changed();
            const { signal } = writes;
            const path = `${linkPath(artifact.node.id, artifact)}?mutationId=${encodeURIComponent(mutationId)}`;
            void questWrite(signal, () =>
                deps.request("DELETE", path, undefined, undefined, signal),
            )
                .then(
                    () => {
                        if (!signal.aborted) pages.remove(key);
                    },
                    (error: unknown) => {
                        if (!signal.aborted && unlinking.includes(key))
                            void refused(artifact, error);
                    },
                )
                .finally(() => {
                    if (signal.aborted) return;
                    unlinking = unlinking.filter((one) => one !== key);
                    changed();
                });
        },
        failureDismiss() {
            failure = null;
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
