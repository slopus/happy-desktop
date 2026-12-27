import type { ServerSignInHost } from "happy-desktop-state";
import type { DesktopHappyCloud, DesktopServerSignInResult } from "../shared/desktopContract";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    happyCloudConnectionId,
    happyCloudServerNameOf,
} from "../shared/happyCloud";
import { t } from "happy-desktop-i18n";

function cancelled() {
    return { ok: false, message: t().desktop.cloud.signInCancelled, code: "cancelled" } as const;
}

/**
 * Team-server sign-in, with Happy Cloud's servers signed in to through the
 * account: the account signs in at the identity provider, then Happy Cloud
 * issues the server's own sign-in, as when the server was first joined. A
 * Happy Cloud server has no sign-in of its own to open; asking it for one
 * lands on the identity provider's page for apps from before the accounts
 * split. Every other server, and every server in a shell without Happy
 * Cloud, signs in through its own page, unchanged.
 */
export function desktopCloudServerSignInCreate(
    host: ServerSignInHost,
    cloud: Pick<DesktopHappyCloud, "serversList" | "serverConnect" | "accounts"> | undefined,
    openNew?: (connectionId: string) => void,
): ServerSignInHost {
    if (!cloud) return host;
    /** The Happy Cloud server each account attempt was begun for, by attempt. */
    const servers = new Map<
        string,
        { name: string; connectionId: string; owner?: string; local?: true; anonymous?: boolean }
    >();
    return {
        async signInBegin(connectionId) {
            const name = happyCloudServerNameOf(connectionId);
            if (name === undefined) return host.signInBegin(connectionId);
            const owner = (await cloud.accounts?.get())?.profiles.find((profile) =>
                profile.connections.includes(connectionId),
            );
            if (owner && (owner.signedIn || owner.anonymous)) {
                const attemptId = crypto.randomUUID();
                servers.set(attemptId, {
                    name,
                    connectionId,
                    owner: owner.id,
                    local: true,
                    anonymous: !owner.signedIn,
                });
                return { ok: true, value: { attemptId, host: "Happy Cloud" } };
            }
            const begun = await host.signInBegin(HAPPY_CLOUD_ACCOUNT_ID);
            if (begun.ok)
                servers.set(begun.value.attemptId, { name, connectionId, owner: owner?.id });
            return begun;
        },
        async signInFinish(attemptId) {
            const attempt = servers.get(attemptId);
            if (!attempt) return host.signInFinish(attemptId);
            const { name, owner, connectionId } = attempt;
            try {
                let accountId = owner;
                if (attempt.anonymous && cloud.accounts) {
                    const answer = await cloud.accounts.anonymousSignIn(owner);
                    if (!answer.ok) return answer;
                    accountId = answer.value;
                } else if (!attempt.local) {
                    const finished: DesktopServerSignInResult<null> =
                        await host.signInFinish(attemptId);
                    if (!finished.ok) return finished;
                    accountId = finished.accountId;
                }
                if (!servers.has(attemptId)) return cancelled();
                if (cloud.accounts && (!accountId || (owner && accountId !== owner)))
                    return {
                        ok: false,
                        code: "account_changed",
                        message: t().desktop.cloud.accountChanged,
                    };
                const listed = await (cloud.accounts
                    ? cloud.serversList(accountId)
                    : cloud.serversList());
                // Cancelled once the account was signed in: the server is left as it was.
                if (!servers.has(attemptId)) return cancelled();
                if (!listed.ok) return listed;
                const server = listed.value.find((entry) => entry.name === name);
                if (!server)
                    return {
                        ok: false,
                        message: t().desktop.cloud.notMember,
                        code: "not_member",
                    };
                if (
                    owner &&
                    happyCloudConnectionId(name, { accountId: owner, serverId: server.id }) !==
                        connectionId
                )
                    return cancelled();
                const connected = await (cloud.accounts
                    ? cloud.serverConnect(server.id, accountId)
                    : cloud.serverConnect(server.id));
                if (!servers.has(attemptId)) return cancelled();
                // Legacy and QR profiles have no owner. A directory sign-in gets a
                // fresh, scoped workspace instead of taking over their local data.
                if (connected.ok && connected.value !== connectionId) openNew?.(connected.value);
                return connected.ok ? { ok: true, value: null } : connected;
            } finally {
                servers.delete(attemptId);
            }
        },
        async signInCancel(attemptId) {
            const local = servers.get(attemptId)?.local;
            servers.delete(attemptId);
            if (!local) await host.signInCancel(attemptId);
        },
    };
}
