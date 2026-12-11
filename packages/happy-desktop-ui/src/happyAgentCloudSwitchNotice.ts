import { localDayTime } from "./localTime";

/**
 * An account a Happy Cloud switch-over names. A team account, or one of the
 * viewer's own, is `named` by its label; another member's private account is
 * never named, only said to be private.
 */
export type HappyAgentCloudSwitchAccount = { kind: "named"; label: string } | { kind: "private" };

/** Why the account the chat was on refused it. */
export type HappyAgentCloudSwitchReason =
    | { kind: "limit"; window: "week" | "session"; resetsAt?: number }
    | { kind: "signedOut" };

/** The cloud moved a chat from one account of its pool to another. */
export type HappyAgentCloudSwitch = {
    from: HappyAgentCloudSwitchAccount;
    to: HappyAgentCloudSwitchAccount;
    reason: HappyAgentCloudSwitchReason;
    /** When it moved, in milliseconds: a reset is told from here. */
    at: number;
};

function accountName(account: HappyAgentCloudSwitchAccount) {
    return account.kind === "named" ? account.label : "a private account";
}

function reasonText(reason: HappyAgentCloudSwitchReason, at: number) {
    if (reason.kind === "signedOut") return "is signed out";
    const limit = `hit its ${reason.window === "week" ? "weekly" : "session"} limit`;
    return reason.resetsAt === undefined
        ? limit
        : `${limit} (resets ${localDayTime(reason.resetsAt, at)})`;
}

/**
 * The transcript's line for a switch-over, such as "Switched to Steve ·
 * Kirill Primary hit its weekly limit (resets Sat 3:40 AM)".
 */
export function happyAgentCloudSwitchNoticeText(change: HappyAgentCloudSwitch): string {
    // The account that refused starts its clause, so "a private account" does too, capitalized.
    const from = change.from.kind === "named" ? change.from.label : "A private account";
    return `Switched to ${accountName(change.to)} · ${from} ${reasonText(change.reason, change.at)}`;
}
