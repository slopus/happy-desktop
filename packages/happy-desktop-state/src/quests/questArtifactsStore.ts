import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questRefusal, questWrite, type QuestEdits } from "./questEdits.js";
import type { QuestArtifactChoice } from "./questFeedStore.js";
import { questPartConcerns } from "./questFeedStore.js";
import { questSubscribers } from "./questFollow.js";
import { questArtifactsPageRead } from "./questNodeRead.js";
import { questArtifactKey, type QuestArtifact, type QuestArtifactName } from "./questNodeTypes.js";
import { questPagesCreate, type QuestList } from "./questPages.js";

export interface QuestArtifactsSnapshot extends QuestList<QuestArtifact> {
    /** Being linked, shown first until the server answers. */
    readonly linking: readonly QuestArtifactChoice[];
    readonly failure: { readonly title: string; readonly error: UserError } | null;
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
    readonly idCreate: () => string;
    readonly nodeId: string;
    readonly questId: () => string | null;
}): QuestArtifactsStore {
    const life = new AbortController();
    const nodePath = (nodeId: string): string =>
        `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(nodeId))}`;
    const linkPath = (nodeId: string, { artifactId, kind }: QuestArtifactName): string =>
        `${nodePath(nodeId)}/${kind === "task" ? "task-artifacts" : "artifacts"}/${encodeURIComponent(artifactId)}`;
    let linking: readonly QuestArtifactChoice[] = [];
    let unlinking: readonly string[] = [];
    let failure: QuestArtifactsSnapshot["failure"] = null;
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
        concerns: questPartConcerns("feed", deps.questId),
        changed,
    });
    const subscribers = questSubscribers(pages.follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
        nodeId: () => deps.edits.idOf(deps.nodeId),
        followed: subscribers.active,
        forget(gone) {
            linking = [];
            unlinking = [];
            failure = null;
            snapshot = undefined;
            pages.forget(gone);
        },
    });

    return {
        get() {
            if (snapshot) return snapshot;
            const list = pages.get();
            const known = new Set(list.items.map(questArtifactKey));
            snapshot = {
                ...list,
                items:
                    unlinking.length === 0
                        ? list.items
                        : list.items.filter((item) => !unlinking.includes(questArtifactKey(item))),
                linking: linking.filter((one) => !known.has(questArtifactKey(one))),
                failure,
            };
            return snapshot;
        },
        subscribe: subscribers.subscribe,
        olderLoad: pages.olderLoad,
        artifactsRetry: pages.retry,
        artifactLink(artifact) {
            if (linking.some((one) => questArtifactKey(one) === questArtifactKey(artifact))) return;
            const mutationId = deps.idCreate();
            linking = [artifact, ...linking];
            failure = null;
            changed();
            void questWrite(life.signal, () =>
                deps.request("PUT", linkPath(deps.nodeId, artifact), { mutationId }),
            ).then(
                () => pages.follow.readNow(),
                (error: unknown) => {
                    if (life.signal.aborted || !linking.includes(artifact)) return;
                    linking = linking.filter((one) => one !== artifact);
                    failure = { title: artifact.title, error: questRefusal(error) };
                    changed();
                },
            );
        },
        artifactUnlink(artifact) {
            const key = questArtifactKey(artifact);
            if (unlinking.includes(key)) return;
            const mutationId = deps.idCreate();
            unlinking = [...unlinking, key];
            linking = linking.filter((one) => questArtifactKey(one) !== key);
            failure = null;
            changed();
            void questWrite(life.signal, () =>
                deps.request(
                    "DELETE",
                    `${linkPath(artifact.node.id, artifact)}?mutationId=${encodeURIComponent(mutationId)}`,
                ),
            )
                .then(
                    () => pages.remove(key),
                    (error: unknown) => {
                        if (unlinking.includes(key))
                            failure = { title: artifact.title, error: questRefusal(error) };
                    },
                )
                .finally(() => {
                    if (life.signal.aborted) return;
                    unlinking = unlinking.filter((one) => one !== key);
                    changed();
                });
        },
        failureDismiss() {
            failure = null;
            changed();
        },
        [Symbol.dispose]() {
            life.abort();
            holdStop();
            subscribers.dispose();
        },
    };
}
