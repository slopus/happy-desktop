import { createPrivateKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type {
    DesktopHappyCloudAccountsSnapshot,
    DesktopHappyCloudProfile,
    DesktopServerSignInResult,
} from "../shared/desktopContract";
import {
    HAPPY_CLOUD_API_URL,
    HAPPY_CLOUD_IDENTITY_URL,
    happyCloudConnectionId,
    happyCloudServerNameValid,
    happyCloudServerUrl,
    type HappyCloudServer,
} from "../shared/happyCloud";
import { happyCloudSecretFileCreate, type HappyCloudVaultCipher } from "./happyCloudVault";
import { HappyAgentOAuthError, refreshOAuthCredential, type OAuthCredential } from "./oauthSignIn";

const text = Type.String({ minLength: 1 });
const profile = Type.Object({
    id: text,
    email: Type.String(),
    anonymous: Type.Boolean(),
    name: Type.Optional(text),
    username: Type.Optional(text),
    serverWaitlist: Type.Optional(Type.Boolean()),
});
const stored = Type.Object({
    api: Type.Literal(HAPPY_CLOUD_API_URL),
    issuer: Type.Literal(HAPPY_CLOUD_IDENTITY_URL),
    pendingKey: Type.Optional(text),
    accounts: Type.Array(
        Type.Object({
            profile,
            privateKey: Type.Optional(text),
            refreshToken: Type.Union([text, Type.Null()]),
            servers: Type.Array(Type.Object({ id: text, name: text })),
        }),
    ),
});

type Stored = Static<typeof stored>["accounts"][number];
interface Account {
    stored: Stored;
    access?: OAuthCredential;
    refreshAt: number;
    retry: number;
    refreshing?: Promise<void>;
    timer?: ReturnType<typeof setTimeout>;
}

const RETRY_MS = 3_000;
const TIMEOUT_MS = 15_000;
const storageError = () => new Error("Happy couldn't save this account in protected storage.");
const failed = (code: string, message: string) => ({ ok: false as const, code, message });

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
        anonymous: item.anonymous === true,
        ...(typeof item.name === "string" && item.name ? { name: item.name } : {}),
        ...(typeof item.username === "string" && item.username ? { username: item.username } : {}),
        ...(json.server_waitlist === true ? { serverWaitlist: true } : {}),
    };
}

/** The private PKCS#8 key never crosses IPC. Only this fresh proof goes to Accounts. */
function anonymousProof(der: string) {
    const key = createPrivateKey({
        type: "pkcs8",
        format: "der",
        key: Buffer.from(der, "base64url"),
    });
    const publicKey = key.export({ format: "jwk" }).x;
    if (key.asymmetricKeyType !== "ed25519" || !publicKey) throw storageError();
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = randomBytes(32).toString("base64url");
    const payload = [
        "happy-anonymous-auth:v1",
        HAPPY_CLOUD_IDENTITY_URL.replace(/\/$/u, ""),
        publicKey,
        String(timestamp),
        nonce,
    ].join("\n");
    const signature = sign(null, Buffer.from(payload), key).toString("base64url");
    return { publicKey, timestamp, nonce, signature };
}

/** Account credentials have no route to the server transport, even during restoration. */
export function happyCloudAccountsCreate(input: {
    readonly path: string;
    readonly cipher: HappyCloudVaultCipher;
    readonly fetch: typeof globalThis.fetch;
    readonly changed: () => void;
}) {
    const file = happyCloudSecretFileCreate(input);
    const accounts = new Map<string, Account>();
    let pendingKey: string | undefined;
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
            accounts.size || pendingKey
                ? {
                      api: HAPPY_CLOUD_API_URL,
                      issuer: HAPPY_CLOUD_IDENTITY_URL,
                      pendingKey,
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
            ({ stored }): DesktopHappyCloudProfile => ({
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
    const schedule = (account: Account, delay: number) => {
        clearTimeout(account.timer);
        account.timer = setTimeout(() => void refresh(account), Math.max(1000, delay));
        account.timer.unref?.();
    };
    const hold = (account: Account, credential: OAuthCredential) => {
        account.access = credential;
        account.stored.refreshToken = credential.refreshToken;
        account.retry = RETRY_MS;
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
            fetch: async (url, init) => {
                const response = await input.fetch(url, { ...init, credentials: "omit" });
                // Only a definitive OAuth rejection may end this account. A gateway
                // or rate limiter can return a JSON body with the same error field.
                if (!response.ok && response.status !== 400 && response.status !== 401)
                    throw new Error();
                return response;
            },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
            .then((fresh) => {
                if (!current(account)) {
                    if (!closed && fresh.refreshToken) void revoke(fresh.refreshToken);
                    return;
                }
                if (!fresh.expiresAt || !fresh.refreshToken) throw new Error();
                hold(account, fresh);
                saveRotation();
            })
            .catch((error: unknown) => {
                if (!current(account)) return;
                if (error instanceof HappyAgentOAuthError && error.code === "invalid_grant") {
                    clearTimeout(account.timer);
                    delete account.access;
                    account.stored.refreshToken = null;
                    saveRotation();
                    input.changed();
                    return;
                }
                // In particular, a lost response must retry inside the rotation grace period.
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
                pendingKey = value.pendingKey;
                for (const record of value.accounts) {
                    accounts.set(record.profile.id, {
                        stored: record,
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
        key?: string,
        expectedId?: string,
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
            if (
                !about ||
                (expectedId && expectedId !== about.id) ||
                !valid() ||
                closed ||
                (ended.get(about.id) ?? 0) > started
            )
                throw new Error();
            const previous = accounts.get(about.id);
            const privateKey = key ?? previous?.stored.privateKey;
            const account: Account = {
                stored: {
                    profile: { ...about, anonymous: Boolean(privateKey) || about.anonymous },
                    ...(privateKey ? { privateKey } : {}),
                    refreshToken: token,
                    servers: previous?.stored.servers ?? [],
                },
                refreshAt: 0,
                retry: RETRY_MS,
            };
            const pending = pendingKey;
            if (key && key === pending) pendingKey = undefined;
            accounts.set(about.id, account);
            try {
                save();
            } catch {
                pendingKey = pending;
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
    let creating = false;
    const anonymousSignIn = async (
        id: string | undefined,
        exchange: (
            token: unknown,
            key: string,
            started: number,
        ) => Promise<DesktopServerSignInResult<string>>,
    ): Promise<DesktopServerSignInResult<string>> => {
        const started = generation;
        if (!protectedStorage())
            return failed(
                "storage_unavailable",
                "Protected storage is required for anonymous sign-in.",
            );
        if (!id && creating) return failed("busy", "Anonymous sign-in is already in progress.");
        if (!id) creating = true;
        try {
            let key = id ? accounts.get(id)?.stored.privateKey : pendingKey;
            if (!key) {
                if (id) return failed("missing_key", "The key for this account isn't available.");
                key = generateKeyPairSync("ed25519")
                    .privateKey.export({ format: "der", type: "pkcs8" })
                    .toString("base64url");
                // Save before contacting Accounts. An interrupted creation reuses this key.
                pendingKey = key;
            }
            try {
                save();
            } catch {
                return failed("storage_unavailable", storageError().message);
            }
            const answer = await input.fetch(
                new URL("v2/auth/anonymous", HAPPY_CLOUD_IDENTITY_URL),
                {
                    method: "POST",
                    headers: { "content-type": "application/json", accept: "application/json" },
                    body: JSON.stringify(anonymousProof(key)),
                    credentials: "omit",
                    redirect: "error",
                    signal: AbortSignal.timeout(TIMEOUT_MS),
                },
            );
            const json = await answer.json().catch(() => ({}));
            if (answer.status === 429) {
                const seconds = Number(answer.headers.get("retry-after") ?? json.retryAfter) || 60;
                return failed(
                    "rate_limited",
                    `Too many tries. Try again in ${Math.max(1, Math.ceil(seconds / 60))} min.`,
                );
            }
            if (!answer.ok)
                return failed(
                    "invalid_credentials",
                    "Happy couldn't verify this key. Check your computer’s clock and try again.",
                );
            return await exchange(json.id_token, key, started);
        } catch {
            return failed("remote_unavailable", "Happy couldn't sign in. Try again.");
        } finally {
            if (!id) creating = false;
        }
    };
    return {
        restore,
        loaded: () => loaded,
        wake,
        snapshot,
        signIn,
        anonymousSignIn,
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
        signOut(id: string, removeKey: boolean) {
            const account = accounts.get(id);
            if (!account || (removeKey && !account.stored.privateKey))
                throw new Error("Unknown account.");
            const { privateKey, refreshToken, profile } = account.stored;
            if (privateKey && !removeKey)
                accounts.set(id, {
                    stored: { profile, privateKey, refreshToken: null, servers: [] },
                    retry: RETRY_MS,
                    refreshAt: 0,
                });
            else accounts.delete(id);
            try {
                save();
            } catch {
                accounts.set(id, account);
                throw storageError();
            }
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
