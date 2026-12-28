import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import type { SignInRecord } from "./signInRecords";

/**
 * What survives a restart of one Happy Cloud server's sign-in: enough to ask
 * for a new access token, and nothing else. The access token itself is never
 * kept.
 */
export interface HappyCloudStoredSession {
    readonly connectionId: string;
    readonly serverUrl: string;
    readonly refreshToken: string;
    readonly refreshUrl: string;
    readonly clientId: string;
    readonly resource: string | null;
}

/** Electron's `safeStorage`, as far as the vault uses it. */
export interface HappyCloudVaultCipher {
    isEncryptionAvailable(): boolean;
    /** Linux only: which secret store backs the cipher. */
    getSelectedStorageBackend?(): string;
    encryptString(plain: string): Buffer;
    decryptString(encrypted: Buffer): string;
}

export interface HappyCloudVault {
    /**
     * Whether sign-ins can be kept: the operating system's own secret store
     * protects them. Without one nothing is written, never plaintext.
     */
    available(): boolean;
    /** What was kept, or `undefined` when a kept file is there but could not be read now. */
    read(): readonly HappyCloudStoredSession[] | undefined;
    write(sessions: readonly HappyCloudStoredSession[]): void;
}

/** One atomic encrypted document. A failed read must never authorize overwriting it. */
export function happyCloudSecretFileCreate(input: {
    readonly path: string;
    readonly cipher: HappyCloudVaultCipher;
}) {
    const available = (): boolean => {
        if (!input.cipher.isEncryptionAvailable()) return false;
        const backend = input.cipher.getSelectedStorageBackend?.();
        return backend === undefined || (backend !== "basic_text" && backend !== "unknown");
    };
    let loaded = false;
    let written: string | undefined;
    return {
        available,
        read(): unknown {
            loaded = false;
            let bytes: Buffer;
            try {
                bytes = readFileSync(input.path);
            } catch (error) {
                if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
                loaded = true;
                return undefined;
            }
            if (!available()) throw new Error("Protected storage is unavailable.");
            const plain = input.cipher.decryptString(bytes);
            const value: unknown = JSON.parse(plain);
            written = plain;
            loaded = true;
            return value;
        },
        write(value: unknown): void {
            if (!loaded || !available()) throw new Error("Protected storage is unavailable.");
            const plain = JSON.stringify(value);
            if (plain === written) return;
            if (plain === undefined) rmSync(input.path, { force: true });
            else {
                const temporary = `${input.path}.tmp`;
                writeFileSync(temporary, input.cipher.encryptString(plain), {
                    mode: 0o600,
                    flush: true,
                });
                renameSync(temporary, input.path);
            }
            written = plain;
        },
    };
}

/** Server grants keep the original encrypted array format, separate from account keys. */
export function happyCloudVaultCreate(input: {
    readonly path: string;
    readonly cipher: HappyCloudVaultCipher;
    /** A locked account directory cannot authorize replacing any of its grants. */
    readonly readOnly?: (connectionId: string) => boolean;
    /** Hears of every sign-in whose newest token could not be saved. */
    readonly record?: (record: SignInRecord) => void;
}): HappyCloudVault {
    const file = happyCloudSecretFileCreate(input);
    let preserved: readonly HappyCloudStoredSession[] = [];
    return {
        available: file.available,
        read() {
            try {
                const parsed = file.read();
                const sessions = Array.isArray(parsed) ? parsed.flatMap(storedSessionParse) : [];
                preserved = sessions.filter((session) => input.readOnly?.(session.connectionId));
                return sessions.filter((session) => !input.readOnly?.(session.connectionId));
            } catch {
                // Let server sessions retry without replacing the unreadable file.
                return undefined;
            }
        },
        write(sessions) {
            if (!file.available()) return;
            try {
                const kept = [
                    ...preserved,
                    ...sessions.filter((session) => !input.readOnly?.(session.connectionId)),
                ];
                file.write(kept.length ? kept : undefined);
            } catch {
                console.error("Happy Cloud sign-ins could not be saved.");
                for (const { connectionId } of sessions)
                    input.record?.({
                        connectionId,
                        path: "storage",
                        outcome: "kept",
                        error: "storage_unwritable",
                        sinceRefreshMs: null,
                    });
            }
        },
    };
}

function storedSessionParse(value: unknown): HappyCloudStoredSession[] {
    if (typeof value !== "object" || value === null) return [];
    const record = value as Record<string, unknown>;
    const text = (key: string): string | undefined =>
        typeof record[key] === "string" && record[key] !== "" ? record[key] : undefined;
    const connectionId = text("connectionId");
    const serverUrl = text("serverUrl");
    const refreshToken = text("refreshToken");
    const refreshUrl = text("refreshUrl");
    const clientId = text("clientId");
    if (!connectionId || !serverUrl || !refreshToken || !refreshUrl || !clientId) return [];
    return [
        {
            connectionId,
            serverUrl,
            refreshToken,
            refreshUrl,
            clientId,
            resource: text("resource") ?? null,
        },
    ];
}
