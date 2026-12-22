import { t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type { HappyAgentSharesStore, HappyAgentTeamRoster } from "happy-desktop-state";
import { HAPPY_AGENT_SHARE_LIMITS } from "happy-desktop-state";
import { HappyAgentShareDialog } from "happy-desktop-ui";

/**
 * The Share sheet of one connection, while one is open: its link to copy, the
 * people on the server but the reader to send it to, and who it reached by
 * name.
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
            failed={dialog.failed.map(nameOf)}
            full={dialog.selected.length >= HAPPY_AGENT_SHARE_LIMITS.people}
            granted={dialog.granted.length > 0}
            item={dialog.target.item !== undefined && shares.itemShareable()}
            kind={dialog.target.kind}
            link={dialog.link}
            message={dialog.message}
            onClose={shares.shareClose}
            onCopy={shares.linkCopied}
            onErrorDismiss={shares.errorDismiss}
            onMessageChange={shares.messageUpdate}
            onQueryChange={shares.queryUpdate}
            onSubmit={shares.shareSubmit}
            onToggle={shares.personToggle}
            people={people}
            phase={dialog.phase}
            query={dialog.query}
            selected={dialog.selected}
            sendable={dialog.sendable && people.length > 0}
            sentTo={dialog.sentTo.map(nameOf)}
            title={dialog.target.title}
            {...(dialog.error ? { error: dialog.error.message } : {})}
        />
    );
}
