import type { DaemonConfig } from "happy-desktop-client";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import { happyAgentEntityAvatarProject } from "./happyAgentEntityIcon.js";
import type { HappyAgentEntityIcon } from "./happyAgentTypes.js";

/** How one Happy Agent installation presents itself: its own name and picture. */
export interface HappyAgentNodeIdentity {
    readonly name: string;
    /** Present when the installation has a picture; the bytes are fetched separately. */
    readonly avatar?: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    };
}

export interface HappyAgentNodeSnapshot {
    /** Absent until the daemon has reported its config, or on a daemon too old to have one. */
    readonly node?: HappyAgentNodeIdentity;
    /**
     * The daemon said it runs no workspaces (`config.features.workspaces`),
     * such as a cloud server with no compute. Absent while it has not said so.
     */
    readonly workspacesUnavailable?: true;
}

export interface HappyAgentNodeStore {
    get(): HappyAgentNodeSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

function identityProject(
    endpoint: string,
    config: DaemonConfig,
): HappyAgentNodeIdentity | undefined {
    const node = config.node;
    if (node === undefined) return undefined;
    const avatar = happyAgentEntityAvatarProject(endpoint, "/v0/node/avatar", node.avatar);
    return {
        name: node.name,
        ...(avatar === null ? {} : { avatar }),
    };
}

function identitiesEqual(
    left: HappyAgentNodeIdentity | undefined,
    right: HappyAgentNodeIdentity | undefined,
): boolean {
    if (left === undefined || right === undefined) return left === right;
    return (
        left.name === right.name &&
        left.avatar?.url === right.avatar?.url &&
        left.avatar?.thumbhash === right.avatar?.thumbhash &&
        JSON.stringify(left.avatar?.icon) === JSON.stringify(right.avatar?.icon)
    );
}

/** The rail projects the connection's configuration only while watched. */
export function happyAgentNodeStoreCreate(
    endpoint: string,
    connection: Pick<HappyAgentConnection, "config" | "configSubscribe">,
): HappyAgentNodeStore {
    let snapshot: HappyAgentNodeSnapshot = {};
    const listeners = new Set<() => void>();
    let unsubscribe: (() => void) | undefined;
    const adopt = (config: DaemonConfig): void => {
        const node = identityProject(endpoint, config);
        const workspacesUnavailable = config.features?.workspaces === false;
        if (
            identitiesEqual(snapshot.node, node) &&
            workspacesUnavailable === (snapshot.workspacesUnavailable === true)
        )
            return;
        snapshot = {
            ...(node === undefined ? {} : { node }),
            ...(workspacesUnavailable ? { workspacesUnavailable } : {}),
        };
        for (const listener of listeners) listener();
    };
    const stop = () => {
        unsubscribe?.();
        unsubscribe = undefined;
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (!unsubscribe) {
                unsubscribe = connection.configSubscribe(adopt);
                const current = connection.config();
                if (current) adopt(current);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        [Symbol.dispose]() {
            stop();
            listeners.clear();
        },
    };
}
