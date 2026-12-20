import { t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type { HappyAgentSharesStore, HappyAgentTeamRoster } from "happy-desktop-state";
import { HAPPY_AGENT_SHARE_LIMITS } from "happy-desktop-state";
import { HappyAgentShareDialog } from "happy-desktop-ui";

/**
 * The Share dialog of one connection, while one is open: the people on the
 * server but the reader to pick from, and who it went to by name.
 */
export function HappyAgentShareSurface(props: {
    readonly shares: HappyAgentSharesStore;
    readonly team: HappyAgentTeamRoster;
}) {
    const { shares, team } = props;
    const snapshot = useSyncExternalStore(shares.subscribe, shares.get, shares.get);
    const dialog = snapshot.dialog;
    if (!dialog) return null;
    const people = team.members
        .filter((member) => member.id !== team.viewerId)
        .map((member) => ({
            id: member.id,
            name: member.name,
            ...(member.imageUrl ? { imageUrl: member.imageUrl } : {}),
        }));
    const nameOf = (userId: string) =>
        team.members.find((member) => member.id === userId)?.name ?? t().app.who.someone;
    return (
        <HappyAgentShareDialog
            full={dialog.selected.length >= HAPPY_AGENT_SHARE_LIMITS.people}
            granted={dialog.granted.length > 0}
            kind={dialog.item.startsWith("space:") ? "space" : "automaton"}
            message={dialog.message}
            onClose={shares.shareClose}
            onErrorDismiss={shares.errorDismiss}
            onMessageChange={shares.messageUpdate}
            onQueryChange={shares.queryUpdate}
            onSubmit={shares.shareSubmit}
            onToggle={shares.personToggle}
            people={people}
            phase={dialog.phase}
            query={dialog.query}
            selected={dialog.selected}
            sharedWith={dialog.sharedWith.map(nameOf)}
            title={dialog.title}
            {...(dialog.error ? { error: dialog.error.message } : {})}
        />
    );
}
