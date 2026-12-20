import { t } from "happy-desktop-i18n";
import type {
    HappyAgentCloudAccountNotice,
    HappyAgentCloudAccountWindow,
    HappyAgentCloudChatAccount,
} from "happy-desktop-state";
import { happyAgentCloudAccountName } from "./happyAgentCloudAccountName";
import { localDayTime } from "./localTime";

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
    const words = t().onboarding.cloudAccount;
    if (account.label === null) return start ? words.privateAccountStart : words.privateAccount;
    return start ? words.unlabeledAccountStart : words.unlabeledAccount;
}

/**
 * What kept the account from serving, said of `account`, its reset told from
 * when it happened.
 */
function reasonText(notice: HappyAgentCloudAccountNotice, account: string) {
    const words = t().onboarding.cloudAccount;
    const until = notice.until === null ? undefined : localDayTime(notice.until, notice.at);
    switch (notice.reason) {
        case "usage_limit": {
            const window: HappyAgentCloudAccountWindow | "usage" = notice.window ?? "usage";
            return until === undefined
                ? words.usageLimit({ window, account })
                : words.usageLimitUntil({ window, account, time: until });
        }
        case "rate_limited":
            return until === undefined
                ? words.rateLimited({ account })
                : words.rateLimitedUntil({ account, time: until });
        case "signed_out":
            return words.signedOut({ account });
        case "disabled":
            return words.disabled({ account });
        case "removed":
            return words.removed({ account });
        case "not_allowed":
            return words.notAllowed({ account });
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
    const words = t().onboarding.cloudAccount;
    const [lead, subject] =
        notice.kind === "account_switched"
            ? [words.switchedTo({ account: accountName(notice.to) }), notice.from]
            : [words.stayedOn({ account: accountName(notice.current) }), notice.account];
    // The account that refused starts its clause, so "a private account" does too, capitalized.
    const reason = reasonText(notice, accountName(subject, true));
    if (reason === undefined) return lead;
    return words.notice({ lead, reason });
}
