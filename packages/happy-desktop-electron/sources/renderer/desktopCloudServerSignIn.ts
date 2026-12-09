import type { ServerSignInHost } from "happy-desktop-state";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import { HAPPY_CLOUD_ACCOUNT_ID, happyCloudServerNameOf } from "../shared/happyCloud";

const CANCELLED = { ok: false, message: "Signing in was cancelled.", code: "cancelled" } as const;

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
    cloud: Pick<DesktopHappyCloud, "serversList" | "serverConnect"> | undefined,
    account?: {
        /** The account was signed in, before its server's own sign-in is issued. */
        readonly renewed: () => void;
        /** It stays signed in: the server's own sign-in was not issued, which would end it. */
        readonly signedIn: () => void;
    },
): ServerSignInHost {
    if (!cloud) return host;
    /** The Happy Cloud server each account attempt was begun for, by attempt. */
    const servers = new Map<string, string>();
    return {
        async signInBegin(connectionId) {
            const name = happyCloudServerNameOf(connectionId);
            if (name === undefined) return host.signInBegin(connectionId);
            const begun = await host.signInBegin(HAPPY_CLOUD_ACCOUNT_ID);
            if (begun.ok) servers.set(begun.value.attemptId, name);
            return begun;
        },
        async signInFinish(attemptId) {
            const name = servers.get(attemptId);
            if (name === undefined) return host.signInFinish(attemptId);
            let issued = false;
            let signedIn = false;
            try {
                const finished = await host.signInFinish(attemptId);
                if (!finished.ok) return finished;
                signedIn = true;
                account?.renewed();
                const listed = await cloud.serversList();
                // Cancelled once the account was signed in: the server is left as it was.
                if (!servers.has(attemptId)) return CANCELLED;
                if (!listed.ok) return listed;
                const server = listed.value.find((entry) => entry.name === name);
                if (!server)
                    return {
                        ok: false,
                        message: "This Happy Cloud account isn't a member of this server.",
                        code: "not_member",
                    };
                const connected = await cloud.serverConnect(server.id);
                issued = connected.ok;
                return connected.ok ? { ok: true, value: null } : connected;
            } finally {
                servers.delete(attemptId);
                if (signedIn && !issued) account?.signedIn();
            }
        },
        signInCancel(attemptId) {
            servers.delete(attemptId);
            return host.signInCancel(attemptId);
        },
    };
}
