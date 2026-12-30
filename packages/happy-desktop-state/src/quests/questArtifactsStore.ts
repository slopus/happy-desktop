import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questRefusal, questWrite, type QuestEdits } from "./questEdits.js";
import type { QuestArtifactChoice } from "./questFeedStore.js";
import { questPartConcerns } from "./questFeedStore.js";
import { questSubscribers } from "./questFollow.js";
import { questArtifactsPageRead } from "./questNodeRead.js";
import type { QuestArtifact } from "./questNodeTypes.js";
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
    const path = (nodeId: string, artifactId?: string): string =>
        `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(nodeId))}/artifacts${
            artifactId === undefined ? "" : `/${encodeURIComponent(artifactId)}`
        }`;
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
        path: () => path(deps.nodeId),
        read: questArtifactsPageRead,
        keyOf: (artifact) => artifact.artifactId,
        // Linking one is told as feed news; a title changes with its artifact.
        concerns: questPartConcerns("feed", deps.questId),
        changed,
    });
    const subscribers = questSubscribers(pages.follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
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
            const known = new Set(list.items.map((item) => item.artifactId));
            snapshot = {
                ...list,
                items:
                    unlinking.length === 0
                        ? list.items
                        : list.items.filter((item) => !unlinking.includes(item.artifactId)),
                linking: linking.filter((one) => !known.has(one.artifactId)),
                failure,
            };
            return snapshot;
        },
        subscribe: subscribers.subscribe,
        olderLoad: pages.olderLoad,
        artifactsRetry: pages.retry,
        artifactLink(artifact) {
            if (linking.some((one) => one.artifactId === artifact.artifactId)) return;
            const mutationId = deps.idCreate();
            linking = [artifact, ...linking];
            failure = null;
            changed();
            void questWrite(life.signal, () =>
                deps.request("PUT", path(deps.nodeId, artifact.artifactId), { mutationId }),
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
            const id = artifact.artifactId;
            if (unlinking.includes(id)) return;
            const mutationId = deps.idCreate();
            unlinking = [...unlinking, id];
            linking = linking.filter((one) => one.artifactId !== id);
            failure = null;
            changed();
            void questWrite(life.signal, () =>
                deps.request(
                    "DELETE",
                    `${path(artifact.node.id, id)}?mutationId=${encodeURIComponent(mutationId)}`,
                ),
            )
                .then(
                    () => pages.remove(id),
                    (error: unknown) => {
                        if (unlinking.includes(id))
                            failure = { title: artifact.title, error: questRefusal(error) };
                    },
                )
                .finally(() => {
                    if (life.signal.aborted) return;
                    unlinking = unlinking.filter((one) => one !== id);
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
