import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type {
    DesktopHappyCloudAccountsSnapshot,
    DesktopHappyCloudProfile,
} from "../shared/desktopContract";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    HAPPY_CLOUD_API_URL,
    HAPPY_CLOUD_IDENTITY_URL,
    happyCloudConnectionId,
    happyCloudServerNameValid,
    happyCloudServerUrl,
    type HappyCloudServer,
} from "../shared/happyCloud";
import { happyCloudSecretFileCreate, type HappyCloudVaultCipher } from "./happyCloudVault";
import {
    HappyAgentOAuthError,
    oauthRefreshRefused,
    refreshOAuthCredential,
    type OAuthCredential,
} from "./oauthSignIn";
import { signInFailureRead, type SignInRecord } from "./signInRecords";

const text = Type.String({ minLength: 1 });
const profile = Type.Object({
    id: text,
    email: Type.String(),
    name: Type.Optional(text),
    username: Type.Optional(text),
    serverWaitlist: Type.Optional(Type.Boolean()),
});
const stored = Type.Object({
    api: Type.Literal(HAPPY_CLOUD_API_URL),
    issuer: Type.Literal(HAPPY_CLOUD_IDENTITY_URL),
    accounts: Type.Array(
        Type.Object({
            profile,
            refreshToken: Type.Union([text, Type.Null()]),
            servers: Type.Array(Type.Object({ id: text, name: text })),
        }),
    ),
});

type Stored = Static<typeof stored>["accounts"][number];
interface Account {
    readonly revision: number;
    stored: Stored;
    access?: OAuthCredential;
    refreshAt: number;
    /** When this run last had its tokens issued. */
    issuedAt?: number;
    retry: number;
    refreshing?: Promise<void>;
    timer?: ReturnType<typeof setTimeout>;
}

const RETRY_MS = 3_000;
const TIMEOUT_MS = 15_000;
const storageError = () => new Error("Happy couldn't save this account in protected storage.");

/** Account data comes from the directory, never from an email or a server's user ID. */
export function happyCloudProfileRead(
    json: Record<string, unknown>,
): Static<typeof profile> | undefined {
    const value = json.account;
    if (!value || typeof value !== "object") return undefined;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.id || item.id.length > 256) return undefined;
    return {
        id: item.id,
        email: typeof item.email === "string" ? item.email : "",
        ...(typeof item.name === "string" && item.name ? { name: item.name } : {}),
        ...(typeof item.username === "string" && item.username ? { username: item.username } : {}),
        ...(json.server_waitlist === true ? { serverWaitlist: true } : {}),
    };
}

/** Account credentials have no route to the server transport, even during restoration. */
export function happyCloudAccountsCreate(input: {
    readonly path: string;
    readonly cipher: HappyCloudVaultCipher;
    readonly fetch: typeof globalThis.fetch;
    readonly changed: () => void;
    /** Hears of every failed refresh and every ended account sign-in. */
    readonly record?: (record: SignInRecord) => void;
}) {
    const file = happyCloudSecretFileCreate(input);
    const accounts = new Map<string, Account>();
    let loaded = false;
    let closed = false;
    let generation = 0;
    const ended = new Map<string, number>();
    const current = (account: Account) =>
        !closed && accounts.get(account.stored.profile.id) === account;
    const protectedStorage = () => loaded && file.available();
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
        if (!loaded) return;
        file.write(
            accounts.size
                ? {
                      api: HAPPY_CLOUD_API_URL,
                      issuer: HAPPY_CLOUD_IDENTITY_URL,
                      accounts: [...accounts.values()].map((account) => account.stored),
                  }
                : undefined,
        );
        clearTimeout(saveTimer);
        saveTimer = undefined;
    };
    // A rotation already delivered by Cluster cannot be rolled back. Keep its newest
    // token in memory and retry the encrypted write without rotating it again.
    const saveRotation = () => {
        const retrying = saveTimer !== undefined;
        try {
            save();
            if (retrying) input.changed();
        } catch {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(saveRotation, RETRY_MS);
            saveTimer.unref?.();
            if (!retrying) input.changed();
        }
    };
    const snapshot = (): DesktopHappyCloudAccountsSnapshot => ({
        protectedStorage: protectedStorage() && !saveTimer,
        profiles: [...accounts.values()].map(
            ({ stored, revision }): DesktopHappyCloudProfile => ({
                revision,
                ...stored.profile,
                signedIn: stored.refreshToken !== null,
                connections: stored.servers.map((server) =>
                    happyCloudConnectionId(server.name, {
                        accountId: stored.profile.id,
                        serverId: server.id,
                    }),
                ),
            }),
        ),
    });
    const revoke = async (token: string) => {
        await input
            .fetch(new URL("revoke", HAPPY_CLOUD_API_URL), {
                method: "POST",
                redirect: "error",
                credentials: "omit",
                signal: AbortSignal.timeout(TIMEOUT_MS),
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({ client_id: "happy", token }).toString(),
            })
            .catch(() => undefined);
    };
    const record = (
        account: Account,
        about: Omit<SignInRecord, "connectionId" | "sinceRefreshMs">,
    ) =>
        input.record?.({
            connectionId: `${HAPPY_CLOUD_ACCOUNT_ID}:${account.stored.profile.id}`,
            sinceRefreshMs: account.issuedAt === undefined ? null : Date.now() - account.issuedAt,
            ...about,
        });
    const schedule = (account: Account, delay: number) => {
        clearTimeout(account.timer);
        account.timer = setTimeout(() => void refresh(account), Math.max(1000, delay));
        account.timer.unref?.();
    };
    const hold = (account: Account, credential: OAuthCredential) => {
        account.access = credential;
        account.stored.refreshToken = credential.refreshToken;
        account.retry = RETRY_MS;
        account.issuedAt = Date.now();
        const delay = (credential.expiresAt! - Date.now()) * 0.8;
        account.refreshAt = Date.now() + delay;
        schedule(account, delay);
    };
    const refresh = (account: Account): Promise<void> => {
        const refreshToken = account.stored.refreshToken;
        if (!refreshToken || !current(account)) return Promise.resolve();
        if (account.refreshing) return account.refreshing;
        const grant: OAuthCredential = {
            accessToken: "",
            expiresAt: 0,
            refreshToken,
            refreshUrl: new URL("token", HAPPY_CLOUD_API_URL).href,
            clientId: "happy",
            resource: HAPPY_CLOUD_API_URL,
            serverUrl: HAPPY_CLOUD_API_URL,
        };
        account.refreshing = refreshOAuthCredential(grant, {
            fetch: (url, init) =>
                input.fetch(url, {
                    ...init,
                    credentials: "omit",
                    signal: AbortSignal.timeout(TIMEOUT_MS),
                }),
        })
            .then((fresh) => {
                if (!current(account)) {
                    if (!closed && fresh.refreshToken) void revoke(fresh.refreshToken);
                    return;
                }
                if (!fresh.expiresAt || !fresh.refreshToken)
                    throw new HappyAgentOAuthError(
                        "invalid_response",
                        "These tokens can't be kept.",
                    );
                hold(account, fresh);
                saveRotation();
            })
            .catch((error: unknown) => {
                if (!current(account)) return;
                const failure = { path: "account", ...signInFailureRead(error) } as const;
                if (oauthRefreshRefused(error)) {
                    record(account, { ...failure, outcome: "ended", reason: "refused" });
                    clearTimeout(account.timer);
                    delete account.access;
                    account.stored.refreshToken = null;
                    saveRotation();
                    input.changed();
                    return;
                }
                record(account, { ...failure, outcome: "kept" });
                // In particular, a lost response must retry inside the rotation grace
                // period, which for an account is 60 seconds.
                schedule(account, account.retry);
                account.retry = Math.min(account.retry * 2, 30_000);
            })
            .finally(() => {
                delete account.refreshing;
            });
        return account.refreshing;
    };
    const wake = () => {
        for (const account of accounts.values())
            if (account.refreshAt <= Date.now() || account.retry > RETRY_MS) void refresh(account);
    };
    const restore = () => {
        if (closed || loaded || !file.available()) return;
        try {
            const value = file.read();
            if (value !== undefined) {
                if (!Value.Check(stored, value)) return;
                for (const record of value.accounts) {
                    // Accept only the declared grant fields and public directory profile.
                    const about = happyCloudProfileRead({
                        account: record.profile,
                        server_waitlist: record.profile.serverWaitlist,
                    });
                    if (
                        !about ||
                        Object.keys(record).some(
                            (key) => !["profile", "refreshToken", "servers"].includes(key),
                        )
                    )
                        continue;
                    accounts.set(about.id, {
                        stored: {
                            profile: about,
                            refreshToken: record.refreshToken,
                            servers: record.servers,
                        },
                        revision: ++generation,
                        retry: RETRY_MS,
                        refreshAt: 0,
                    });
                }
            }
            loaded = true;
            wake();
        } catch {
            // Never replace an unreadable vault with an empty one.
        }
    };
    const signIn = async (
        credential: OAuthCredential,
        started: number,
        valid: () => boolean,
    ): Promise<string> => {
        const token = credential.refreshToken;
        if (!token || !credential.expiresAt) throw new Error();
        try {
            const response = await input.fetch(new URL("v1/me", HAPPY_CLOUD_API_URL), {
                headers: {
                    authorization: `Bearer ${credential.accessToken}`,
                    accept: "application/json",
                },
                credentials: "omit",
                redirect: "error",
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            const about = response.ok ? happyCloudProfileRead(await response.json()) : undefined;
            if (!about || !valid() || closed || (ended.get(about.id) ?? 0) > started)
                throw new Error();
            const previous = accounts.get(about.id);
            const account: Account = {
                revision: generation + 1,
                stored: {
                    profile: about,
                    refreshToken: token,
                    servers: previous?.stored.servers ?? [],
                },
                refreshAt: 0,
                retry: RETRY_MS,
            };
            accounts.set(about.id, account);
            try {
                save();
            } catch {
                if (previous) accounts.set(about.id, previous);
                else accounts.delete(about.id);
                throw storageError();
            }
            clearTimeout(previous?.timer);
            ended.set(about.id, ++generation);
            hold(account, credential);
            if (previous?.stored.refreshToken && previous.stored.refreshToken !== token)
                void revoke(previous.stored.refreshToken);
            input.changed();
            return about.id;
        } catch {
            void revoke(token);
            throw new Error("Happy couldn't finish signing in to this account.");
        }
    };
    return {
        restore,
        loaded: () => loaded,
        wake,
        snapshot,
        signIn,
        generation: () => generation,
        session: (id: string) => accounts.get(id),
        current,
        async access(account: Account, rejected?: string) {
            if (!current(account) || !account.stored.refreshToken) return undefined;
            if (
                !account.access ||
                account.access.expiresAt! <= Date.now() ||
                account.access.accessToken === rejected
            )
                await refresh(account);
            return current(account) &&
                account.access &&
                account.access.expiresAt! > Date.now() &&
                account.access.accessToken !== rejected
                ? account.access.accessToken
                : undefined;
        },
        servers() {
            const map = new Map<string, string>();
            for (const { stored } of accounts.values())
                for (const { id, name } of stored.servers)
                    if (happyCloudServerNameValid(name))
                        map.set(
                            happyCloudConnectionId(name, {
                                accountId: stored.profile.id,
                                serverId: id,
                            }),
                            happyCloudServerUrl(name),
                        );
            return map;
        },
        serverAdd(accountId: string, server: HappyCloudServer) {
            const account = accounts.get(accountId);
            if (!account?.stored.refreshToken) throw new Error("Sign in again.");
            const servers = account.stored.servers;
            if (servers.some((entry) => entry.id === server.id && entry.name === server.name))
                return;
            account.stored.servers = [...servers, { id: server.id, name: server.name }];
            try {
                save();
            } catch {
                account.stored.servers = servers;
                throw storageError();
            }
            input.changed();
        },
        serverRemove(connectionId: string) {
            for (const { stored } of accounts.values()) {
                const servers = stored.servers;
                const next = servers.filter(
                    (server) =>
                        happyCloudConnectionId(server.name, {
                            accountId: stored.profile.id,
                            serverId: server.id,
                        }) !== connectionId,
                );
                if (next.length === servers.length) continue;
                stored.servers = next;
                try {
                    save();
                } catch {
                    stored.servers = servers;
                    throw storageError();
                }
                input.changed();
                return;
            }
        },
        signOut(id: string) {
            const account = accounts.get(id);
            if (!account) throw new Error("Unknown account.");
            const { refreshToken } = account.stored;
            accounts.delete(id);
            try {
                save();
            } catch {
                accounts.set(id, account);
                throw storageError();
            }
            if (refreshToken)
                record(account, { path: "app", outcome: "ended", reason: "account_signed_out" });
            ended.set(id, ++generation);
            clearTimeout(account.timer);
            input.changed();
            if (refreshToken) void revoke(refreshToken);
        },
        close() {
            closed = true;
            clearTimeout(saveTimer);
            for (const account of accounts.values()) clearTimeout(account.timer);
            accounts.clear();
        },
    };
}

export type HappyCloudAccounts = ReturnType<typeof happyCloudAccountsCreate>;
