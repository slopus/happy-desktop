import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname } from "node:path";
import type { DesktopSignInLoss } from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { SignInAnswer } from "../shared/serverRemoteAuthorization";
import { HappyAgentOAuthError } from "./oauthSignIn";

/** Why a sign-in ended. */
export type SignInEndReason =
    /** The token endpoint answered `invalid_grant`. */
    | "refused"
    /** The server answered 401 to a refreshed token. */
    | "server_refused"
    /** It came with no refresh token, so nothing can renew it. */
    | "refresh_unavailable"
    /** Its server is listed at another address, or its refresh address is no longer ours. */
    | "address_changed"
    /** Its server is no longer listed. */
    | "server_unlisted"
    /** The person signed out of the server, removed it, or signed out of its account. */
    | "signed_out"
    | "server_removed"
    | "account_signed_out"
    /** Happy Cloud's short account pass ran out, as it always does. */
    | "expired"
    /** Happy quit, and this sign-in is not one it keeps. */
    | "app_quit";

/** One failed refresh, one ended sign-in, or one that could not be read or saved. Never holds a token or an answer's body. */
export interface SignInRecord {
    readonly connectionId: string;
    /**
     * What was happening: a sign-in in use being refreshed (`refresh`), one
     * kept from an earlier run (`restore`), the Happy Cloud account's own
     * (`account`), a request a server answered (`request`), the list of
     * servers being read (`servers`), the kept sign-ins being read or saved
     * (`storage`), or something the app itself did (`app`).
     */
    readonly path: "refresh" | "restore" | "account" | "request" | "servers" | "storage" | "app";
    readonly outcome: "kept" | "ended";
    readonly reason?: SignInEndReason;
    /** The OAuth error, or this app's own code for a refresh that failed otherwise. */
    readonly error?: string;
    readonly answer?: SignInAnswer | undefined;
    /** Since the sign-in or its last good refresh; `null` when this run saw neither. */
    readonly sinceRefreshMs: number | null;
}

/** What a failed refresh says about itself, for its record. */
export function signInFailureRead(error: unknown): Pick<SignInRecord, "error" | "answer"> {
    return error instanceof HappyAgentOAuthError
        ? { error: error.code, answer: error.answer }
        : { error: "unexpected" };
}

/** An error code is the server's own text: only plain words pass, which no token is. */
const errorCode = (error: string | undefined): string | null =>
    error === undefined
        ? null
        : /^[a-z]{2,24}(?:_[a-z]{2,24}){0,4}$/u.test(error)
          ? error
          : "other";

const LOG_MAX_BYTES = 1024 * 1024;

/**
 * Appends each record to `path` as one JSON line. The file is started over at
 * a megabyte, and the one before it is kept as `<path>.old`. A log that cannot
 * be written never gets in a sign-in's way.
 */
export function signInLogCreate(input: {
    readonly path: string;
    readonly appVersion: string;
    readonly maxBytes?: number;
}): (record: SignInRecord) => void {
    return (record) => {
        try {
            mkdirSync(dirname(input.path), { recursive: true });
            const size = statSync(input.path, { throwIfNoEntry: false })?.size ?? 0;
            if (size >= (input.maxBytes ?? LOG_MAX_BYTES))
                renameSync(input.path, `${input.path}.old`);
            const line = {
                time: new Date().toISOString(),
                connectionId: record.connectionId,
                path: record.path,
                outcome: record.outcome,
                reason: record.reason ?? null,
                status: record.answer?.status ?? null,
                error: errorCode(record.error),
                cfRay: record.answer?.cfRay ?? null,
                contentType: record.answer?.contentType ?? null,
                sinceRefreshMs: record.sinceRefreshMs,
                appVersion: input.appVersion,
            };
            appendFileSync(input.path, `${JSON.stringify(line)}\n`, { mode: 0o600 });
        } catch (error) {
            console.error("Happy could not write its sign-in log.", error);
        }
    };
}

/** Why a sign-in ended without the person asking for it; nothing when they did. */
function lossReason({
    reason,
    connectionId,
}: SignInRecord): DesktopSignInLoss["reason"] | undefined {
    switch (reason) {
        case "refused":
        case "server_refused":
        case "refresh_unavailable":
            return reason;
        // A team server is moved or removed by editing the host's list, which
        // someone does on purpose. Nobody edits Happy Cloud's here.
        case "address_changed":
        case "server_unlisted":
            return happyCloudServerNameOf(connectionId) === undefined ? undefined : reason;
        default:
            return undefined;
    }
}

/** Losses this close together are counted as one incident. */
const LOSS_WINDOW_MS = 60_000;
const LOSSES_MAX = 32;

/**
 * Lost sign-ins, held in memory until the window takes them for analytics,
 * which only it may send. An older window never does, so only the last few wait.
 */
export function signInLossesCreate(input: {
    readonly appVersion: string;
    readonly changed: () => void;
}) {
    let recent: number[] = [];
    let waiting: DesktopSignInLoss[] = [];
    return {
        add(record: SignInRecord): void {
            const reason = lossReason(record);
            if (reason === undefined) return;
            const time = Date.now();
            recent = [...recent.filter((other) => time - other < LOSS_WINDOW_MS), time];
            waiting = [
                ...waiting,
                {
                    time,
                    connectionId: record.connectionId,
                    reason,
                    status: record.answer?.status ?? null,
                    error: errorCode(record.error),
                    recentCount: recent.length,
                    shellVersion: input.appVersion,
                },
            ].slice(-LOSSES_MAX);
            input.changed();
        },
        take(): readonly DesktopSignInLoss[] {
            const taken = waiting;
            waiting = [];
            return taken;
        },
    };
}
