import type { HappyAgentClient } from "happy-desktop-client";
import { HappyAgentApiError } from "happy-desktop-client";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { spacePath } from "../spaces/spaceRead.js";
import type { UserError } from "../types.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentProfilePhotoRead } from "./happyAgentProfilePhoto.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentAvatarImage, HappyAgentTaskId } from "./happyAgentTypes.js";

/**
 * What can wear an icon of its own, a picture a person or an agent put on it,
 * with the name a refusal calls it by.
 */
export type HappyAgentEntityAvatarTarget =
    | { readonly kind: "task"; readonly taskId: HappyAgentTaskId; readonly name: string }
    | { readonly kind: "space"; readonly spaceId: string; readonly name: string }
    | {
          readonly kind: "channel";
          readonly channelId: HappyMessagingChannelId;
          readonly name: string;
      }
    | {
          readonly kind: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          readonly name: string;
      };

export interface HappyAgentEntityAvatarsSnapshot {
    /** Why the last icon change was refused, and what it was for, until the next one. */
    readonly failure?: { readonly name: string; readonly error: UserError };
}

/**
 * Changing the icon of a task, a Happy Space, a channel, or an artifact, on a
 * server that says `capabilities.entityAvatars`. Nothing here is the icon
 * itself: the host's update event for the thing brings it back to wherever it
 * is drawn, as it does when an agent sets one. A refusal is kept until the
 * next change or its dismissal.
 */
export interface HappyAgentEntityAvatarsStore {
    get(): HappyAgentEntityAvatarsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Puts a picture the reader picked on the target, once the file is one an
     * icon can be. A newer choice or removal for the same target supersedes it.
     */
    avatarChoose(target: HappyAgentEntityAvatarTarget, file: Blob): void;
    avatarRemove(target: HappyAgentEntityAvatarTarget): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentEntityAvatarsDeps {
    readonly request: HappyCloudRequest;
    readonly client: Pick<
        HappyAgentClient,
        "getArtifact" | "setArtifactImage" | "removeArtifactImage"
    >;
    readonly connectActions: Pick<
        HappyAgentConnection,
        "setTaskAvatar" | "deleteTaskAvatar" | "avatarWait"
    >;
}

function targetKey(target: HappyAgentEntityAvatarTarget): string {
    switch (target.kind) {
        case "task":
            return `task:${target.taskId}`;
        case "space":
            return `space:${target.spaceId}`;
        case "channel":
            return `channel:${target.channelId}`;
        case "artifact":
            return `artifact:${target.artifactId}`;
    }
}

function base64Of(data: ArrayBuffer): string {
    const bytes = new Uint8Array(data);
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
}

export function happyAgentEntityAvatarsStoreCreate(
    deps: HappyAgentEntityAvatarsDeps,
): HappyAgentEntityAvatarsStore {
    let snapshot: HappyAgentEntityAvatarsSnapshot = {};
    const listeners = new Set<() => void>();
    let disposed = false;
    /** The newest change asked for each target, so an older answer says nothing. */
    const latest = new Map<string, object>();
    const publish = (next: HappyAgentEntityAvatarsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** An artifact's picture is guarded by its version, read fresh, and read again once if it moved. */
    const artifactSend = async (
        artifactId: HappyAgentArtifactId,
        image: HappyAgentAvatarImage | null,
    ): Promise<void> => {
        const attempt = async (): Promise<void> => {
            const { artifact } = await deps.client.getArtifact(artifactId);
            if (image === null)
                await deps.client.removeArtifactImage(artifactId, { ifMatch: artifact.version });
            else
                await deps.client.setArtifactImage(
                    artifactId,
                    { data: base64Of(image.data) },
                    { ifMatch: artifact.version },
                );
        };
        try {
            await attempt();
        } catch (error) {
            if (!(error instanceof HappyAgentApiError) || error.status !== 409) throw error;
            await attempt();
        }
    };

    const send = async (
        target: HappyAgentEntityAvatarTarget,
        image: HappyAgentAvatarImage | null,
    ): Promise<void> => {
        switch (target.kind) {
            case "task":
                return await deps.connectActions.avatarWait(
                    image === null
                        ? deps.connectActions.deleteTaskAvatar(target.taskId)
                        : deps.connectActions.setTaskAvatar(target.taskId, image),
                );
            case "space":
            case "channel": {
                const path =
                    target.kind === "space"
                        ? `${spacePath(target.spaceId)}/avatar`
                        : `v0/messaging/channels/${encodeURIComponent(target.channelId)}/avatar`;
                if (image === null) await deps.request("DELETE", path);
                else
                    await deps.request(
                        "PUT",
                        path,
                        new Blob([image.data], { type: image.contentType }),
                    );
                return;
            }
            case "artifact":
                return await artifactSend(target.artifactId, image);
        }
    };

    const change = (
        target: HappyAgentEntityAvatarTarget,
        read: () => Promise<HappyAgentAvatarImage | null>,
    ) => {
        if (disposed) return;
        const key = targetKey(target);
        const own = {};
        latest.set(key, own);
        if (snapshot.failure !== undefined) publish({});
        void read()
            .then((image) => {
                if (disposed || latest.get(key) !== own) return;
                return send(target, image);
            })
            .then(
                () => {
                    if (latest.get(key) === own) latest.delete(key);
                },
                (error: unknown) => {
                    if (disposed || latest.get(key) !== own) return;
                    latest.delete(key);
                    publish({ failure: { name: target.name, error: happyAgentUserError(error) } });
                },
            );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        avatarChoose: (target, file) => change(target, () => happyAgentProfilePhotoRead(file)),
        avatarRemove: (target) => change(target, () => Promise.resolve(null)),
        failureDismiss() {
            if (snapshot.failure !== undefined) publish({});
        },
        [Symbol.dispose]() {
            disposed = true;
            latest.clear();
            listeners.clear();
        },
    };
}
