import type {
    HappyAgentCloudAccountNotice,
    HappyAgentCloudAccountWindow,
    HappyAgentCloudChatAccount,
} from "happy-desktop-state";
import { happyAgentCloudAccountName } from "./happyAgentCloudAccountName";
import { localDayTime } from "./localTime";

const WINDOW_NAMES: Record<HappyAgentCloudAccountWindow, string> = {
    session: "session",
    weekly: "weekly",
    fableWeekly: "Fable weekly",
    monthly: "monthly",
};

/**
 * An account by its own name. A private account's label never reaches a chat,
 * so it is only said to be private; one that names nothing beyond its service
 * is unlabeled. `start` capitalizes those for the start of a clause.
 */
function accountName(account: HappyAgentCloudChatAccount, start = false) {
    if (account.label !== null) {
        const name = happyAgentCloudAccountName(account.label, account.vendor);
        if (name !== undefined) return name;
    }
    const said = account.label === null ? "a private account" : "an unlabeled account";
    return start ? `${said[0]!.toUpperCase()}${said.slice(1)}` : said;
}

/** What kept the account from serving, its reset told from when it happened. */
function reasonText(notice: HappyAgentCloudAccountNotice) {
    const until = notice.until === null ? undefined : localDayTime(notice.until, notice.at);
    switch (notice.reason) {
        case "usage_limit": {
            const limit = `hit its ${notice.window ? WINDOW_NAMES[notice.window] : "usage"} limit`;
            return until === undefined ? limit : `${limit} (resets ${until})`;
        }
        case "rate_limited":
            return until === undefined ? "was rate limited" : `was rate limited (until ${until})`;
        case "signed_out":
            return "is signed out";
        case "disabled":
            return "is turned off";
        case "removed":
            return "was removed";
        case "not_allowed":
            return "isn't allowed here";
        case "requested":
            return undefined;
    }
}

/**
 * The transcript's line for a Happy Cloud account notice: "Switched to Steve ·
 * Kirill Primary hit its weekly limit (resets Sat 3:40 AM)", or, when the
 * account asked for could not serve, "Stayed on Kirill Primary · Steve is
 * signed out". A switch the reader asked for says where it went alone.
 */
export function happyAgentCloudAccountNoticeText(notice: HappyAgentCloudAccountNotice): string {
    const [lead, subject] =
        notice.kind === "account_switched"
            ? [`Switched to ${accountName(notice.to)}`, notice.from]
            : [`Stayed on ${accountName(notice.current)}`, notice.account];
    const reason = reasonText(notice);
    if (reason === undefined) return lead;
    // The account that refused starts its clause, so "a private account" does too, capitalized.
    return `${lead} · ${accountName(subject, true)} ${reason}`;
}
