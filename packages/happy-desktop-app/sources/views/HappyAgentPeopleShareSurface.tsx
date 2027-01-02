import { useSyncExternalStore } from "react";
import type { HappyAgentPeopleShareStore, HappyMessagingSnapshot } from "happy-desktop-state";
import { HappyAgentPeopleShareDialog } from "happy-desktop-ui";

/**
 * Share folder or Share document of one connection, while it is open: the
 * people on the server but the reader, by name, and who has it already.
 */
export function HappyAgentPeopleShareSurface(props: {
    readonly shares: HappyAgentPeopleShareStore;
    readonly messaging: HappyMessagingSnapshot;
}) {
    const { messaging, shares } = props;
    const { dialog } = useSyncExternalStore(shares.subscribe, shares.get, shares.get);
    if (!dialog) return null;
    return (
        <HappyAgentPeopleShareDialog
            dialog={dialog}
            onClose={shares.shareClose}
            onQueryChange={shares.queryUpdate}
            onRemove={shares.personRemove}
            onShare={shares.peopleShare}
            onToggle={shares.personToggle}
            people={[...messaging.people.values()]
                .filter((person) => person.id !== messaging.viewerId)
                .sort((left, right) => left.name.localeCompare(right.name))}
        />
    );
}
