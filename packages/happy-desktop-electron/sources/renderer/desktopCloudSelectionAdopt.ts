import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { HappyAgentDirectorySnapshot } from "./happyAgentDirectoryStore";

/**
 * The Happy Cloud server on show is the person's: whatever the connect flow
 * saved to ask it, it no longer removes it. Returns the way to stop following.
 */
export function desktopCloudSelectionAdopt(
    directory: {
        readonly get: () => HappyAgentDirectorySnapshot;
        readonly subscribe: (listener: () => void) => () => void;
    },
    adopt: (connectionId: string) => void,
): () => void {
    const follow = (): void => {
        const snapshot = directory.get();
        const connectionId = snapshot.happyAgents.find(
            (entry) => entry.id === snapshot.activeHappyAgentId,
        )?.remoteId;
        if (connectionId !== undefined && happyCloudServerNameOf(connectionId) !== undefined)
            adopt(connectionId);
    };
    follow();
    return directory.subscribe(follow);
}
