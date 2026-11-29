import { useState } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import { localClockTime, localDayTime, type LocalTimeZone } from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PoolDial, type PoolDialStatus } from "../../PoolDial";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import {
    UsageHistoryChart,
    type UsageHistoryMarker,
    type UsageHistoryTone,
} from "../../UsageHistoryChart";
import { UsageRing, type UsageRingTone } from "../../UsageRing";

/** The pool behind a Happy Cloud provider, as the server sums it. Shares are 0–100 of the whole pool. */
export interface HappyAgentCloudPool {
    /** Metered, enabled accounts counted. */
    readonly accounts: number;
    /** What the pool could spend right now. The dial's reading. */
    readonly capacity: number;
    /** Share of the pool spent an hour, smoothed; resets excluded. */
    readonly burnPerHour: number;
    /** Where the pool stands when the horizon ends at this burn. The dial's line. */
    readonly projected: number;
    readonly status: PoolDialStatus;
    /** When the projection empties the pool, if it does within a day. */
    readonly emptyAt: number | null;
    /** The next reset that gives back a meaningful share, and how much by then. */
    readonly nextResetAt: number | null;
    readonly nextResetRegen: number | null;
}

export type HappyAgentCloudWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

export interface HappyAgentCloudAccountWindow {
    readonly id: HappyAgentCloudWindowId;
    readonly remaining: number;
    /** Null once its reset has passed and it reads full until the next reading. */
    readonly resetsAt: number | null;
}

export interface HappyAgentCloudAccount {
    readonly id: string;
    readonly label: string;
    /** The account's own vendor mark, only where it differs from its provider's. */
    readonly tile?: IconTileProps;
    /** Its plan, or what kind of token it is when no plan is known: "Pro", "API key". */
    readonly plan?: string;
    readonly state: "ready" | "cooling" | "disabled" | "invalid";
    readonly enabled: boolean;
    /** A change to it is out and not answered yet. */
    readonly saving?: boolean;
    /** When a cooling account is tried again. */
    readonly coolingUntil?: number;
    /** False for an API key or an account never read: it has no share to show. */
    readonly metered: boolean;
    /** The lowest of its windows; null when not metered. */
    readonly remaining: number | null;
    /** Short to long. */
    readonly windows: readonly HappyAgentCloudAccountWindow[];
    /** When its binding window starts over. */
    readonly resetsAt: number | null;
    /** The server's word on it: low under 20% left, bad when spent or cooling. */
    readonly status: "normal" | "warn" | "bad" | "unknown";
}

/** One point of the pool's history, on the server's grid. */
export interface HappyAgentCloudPoolPoint {
    readonly at: number;
    readonly capacity: number;
    readonly burnPerHour: number;
    readonly projected: number;
    readonly status: PoolDialStatus;
}

/** One reading of one account, as we gathered it. */
export interface HappyAgentCloudAccountSample {
    readonly at: number;
    readonly remaining: number;
}

export interface HappyAgentCloudHistory {
    /** Where the readings start. */
    readonly from: number;
    readonly pool: readonly HappyAgentCloudPoolPoint[];
    readonly accounts: ReadonlyMap<string, readonly HappyAgentCloudAccountSample[]>;
    /** Windows that started over and gave their account something back, oldest first. */
    readonly resets: readonly {
        readonly accountId: string;
        readonly at: number;
        readonly gained: number;
    }[];
}

export interface HappyAgentCloudAccountsProps {
    readonly name: string;
    readonly tile: IconTileProps;
    /** Whose it is and what it holds, already worded: "Team · 9 accounts, 7 pooled". */
    readonly meta: string;
    /** Now, in milliseconds: resets and spans are told from it. */
    readonly now: number;
    /** The projection horizon. */
    readonly horizonMs: number;
    /** Null while no metered account has a reading, or where the server keeps none. */
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
    /** The gathered readings, for the charts; absent until read. */
    readonly history?: HappyAgentCloudHistory;
    /** The provider's own actions, such as renaming it, in its one menu. */
    readonly menu?: readonly MenuItem[];
    onMenuSelect?: (id: string) => void;
    /** One account's actions, in the menu of its open detail. */
    readonly accountMenu?: (accountId: string) => readonly MenuItem[];
    onAccountMenuSelect?: (accountId: string, id: string) => void;
    /** Switches an account in or out of the pool; absent where the reader may not. */
    onAccountEnabledChange?: (accountId: string, enabled: boolean) => void;
    /** Adds an account to this provider; absent where the reader may not. */
    onAccountAdd?: () => void;
    /** Fixtures pin what starts open; in the app everything starts shut. */
    readonly defaultExpanded?: boolean;
    readonly defaultOpenAccountId?: string;
    readonly defaultHistoryOpen?: boolean;
    /** Whose clock times are told on; the viewer's own when absent. */
    readonly zone?: LocalTimeZone;
}

/** Accounts shown before "Show all". */
const FOLDED_COUNT = 5;
/** A reset that gave its account less than this back is not worth a mark. */
const RESET_WORTH = 5;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const WINDOW_LABELS: Record<HappyAgentCloudWindowId, string> = {
    fiveHour: "5 hours",
    weekly: "Week",
    monthly: "Month",
    fableWeekly: "Fable week",
};

const STATUS_TONES: Record<PoolDialStatus, UsageHistoryTone> = {
    normal: "neutral",
    warn: "warning",
    bad: "critical",
};

/** One tone decision for an account: the server's status, read the same by its ring and its line. */
const RING_TONES: Record<"normal" | "warn" | "bad", UsageRingTone> = {
    normal: "ample",
    warn: "low",
    bad: "critical",
};

/**
 * One Happy Cloud provider and the accounts it pools, read inline in
 * Settings: its pool dial with what the burn means, then its accounts, five
 * of them until "Show all" opens the rest in place, and one row to add another.
 *
 * Nothing is repeated down the list. A row is one account — its name, one
 * line, how much it has left — and the whole row opens its detail under it:
 * its windows, what it had left over the last day, and its switch and one
 * menu for everything else. A provider with fewer than two accounts in its
 * pool has no pool to speak of, and shows its rows alone.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const [expanded, setExpanded] = useState(props.defaultExpanded ?? false);
    const [open, setOpen] = useState<string | undefined>(props.defaultOpenAccountId);
    const [historyOpen, setHistoryOpen] = useState(props.defaultHistoryOpen ?? false);
    const foldable = props.accounts.length > FOLDED_COUNT;
    const shown = foldable && !expanded ? props.accounts.slice(0, FOLDED_COUNT) : props.accounts;
    const hiddenLow = foldable
        ? props.accounts
              .slice(FOLDED_COUNT)
              .filter((account) => account.status === "warn" || account.status === "bad").length
        : 0;
    const pooled = props.pool !== null && props.pool.accounts >= 2;
    // One account's own mark means every row keeps the mark's place, so names stay in one column.
    const tiled = props.accounts.some((account) => account.tile !== undefined);
    return (
        <section
            className="happy-agent-cloud-accounts"
            data-happy-desktop-ui="happy-agent-cloud-accounts"
        >
            <Box className="happy-agent-cloud-accounts__header">
                <IconTile {...props.tile} />
                <span className="happy-agent-provider-list__text">
                    <span className="happy-agent-cloud-accounts__name">{props.name}</span>
                    <span className="happy-agent-provider-list__line">
                        <span className="happy-agent-provider-list__line-text">{props.meta}</span>
                    </span>
                </span>
                {props.menu && props.menu.length > 0 ? (
                    <MenuButton
                        align="end"
                        icon="more"
                        items={props.menu}
                        label={`${props.name} actions`}
                        onSelect={(id) => props.onMenuSelect?.(id)}
                        size="small"
                        variant="ghost"
                    />
                ) : null}
            </Box>
            <Box className="happy-agent-cloud-accounts__card">
                {pooled && props.pool ? (
                    <PoolSummary
                        historyOpen={historyOpen}
                        onHistoryToggle={() => setHistoryOpen(!historyOpen)}
                        pool={props.pool}
                        props={props}
                    />
                ) : null}
                {pooled && historyOpen ? <PoolHistory props={props} /> : null}
                <Box
                    className="happy-agent-cloud-accounts__list"
                    data-happy-desktop-ui="happy-agent-cloud-accounts-list"
                >
                    {props.accounts.length === 0 ? (
                        <span className="happy-agent-cloud-accounts__note">
                            {props.accountsHidden ?? "No accounts yet."}
                        </span>
                    ) : null}
                    {shown.map((account) => (
                        <AccountRow
                            account={account}
                            key={account.id}
                            onToggle={() => setOpen(open === account.id ? undefined : account.id)}
                            open={open === account.id}
                            props={props}
                            tiled={tiled}
                        />
                    ))}
                    {foldable ? (
                        <button
                            aria-expanded={expanded}
                            className="happy-agent-cloud-accounts__more"
                            data-happy-desktop-ui="happy-agent-cloud-accounts-more"
                            onClick={() => setExpanded(!expanded)}
                            type="button"
                        >
                            <span>
                                {expanded
                                    ? "Show fewer"
                                    : `Show all ${String(props.accounts.length)} accounts`}
                            </span>
                            {!expanded && hiddenLow > 0 ? (
                                <span
                                    className="happy-agent-cloud-accounts__more-low"
                                    data-happy-desktop-ui="happy-agent-cloud-accounts-more-low"
                                >
                                    {`${String(hiddenLow)} more low`}
                                </span>
                            ) : null}
                        </button>
                    ) : null}
                    {props.onAccountAdd ? (
                        <button
                            className="happy-agent-cloud-accounts__more"
                            data-happy-desktop-ui="happy-agent-cloud-accounts-add"
                            onClick={props.onAccountAdd}
                            type="button"
                        >
                            <Icon name="plus" size={14} />
                            <span>Add account</span>
                        </button>
                    ) : null}
                </Box>
            </Box>
        </section>
    );
}

function PoolSummary(props: {
    readonly props: HappyAgentCloudAccountsProps;
    readonly pool: HappyAgentCloudPool;
    readonly historyOpen: boolean;
    onHistoryToggle: () => void;
}) {
    const { pool } = props;
    const { now, horizonMs, zone } = props.props;
    const horizon = spanWords(horizonMs);
    return (
        <Box
            className="happy-agent-cloud-accounts__pool"
            data-happy-desktop-ui="happy-agent-cloud-pool"
            data-status={pool.status}
        >
            <PoolDial
                capacity={pool.capacity}
                forecast={forecast(pool, now, horizonMs)}
                projected={pool.projected}
                status={pool.status}
            />
            <Box className="happy-agent-cloud-accounts__facts">
                <span
                    className="happy-agent-cloud-accounts__verdict"
                    data-happy-desktop-ui="happy-agent-cloud-pool-verdict"
                    data-status={pool.status}
                >
                    {verdict(pool, horizon)}
                </span>
                <span className="happy-agent-cloud-accounts__next">
                    {pool.nextResetAt === null
                        ? "No reset gives much back soon"
                        : `Next reset ${resetWords(pool.nextResetAt, now, zone)}${pool.nextResetRegen === null ? "" : `, +${String(Math.round(pool.nextResetRegen))}%`}`}
                </span>
                {props.props.history ? (
                    <Box className="happy-agent-cloud-accounts__fact-actions">
                        <Button
                            aria-expanded={props.historyOpen}
                            onClick={props.onHistoryToggle}
                            size="small"
                            trailingIcon={props.historyOpen ? "chevron-up" : "chevron-down"}
                            variant="ghost"
                        >
                            History
                        </Button>
                    </Box>
                ) : null}
            </Box>
        </Box>
    );
}

/**
 * The pool's last day and the horizon after it, on one axis: what was left,
 * the burn as the share it eats over the horizon, and each forecast drawn at
 * the moment it was for. Where a forecast's moment has passed, its gap to
 * what was left then is how wrong it was; past now, it is what the dial says.
 */
function PoolHistory(props: { readonly props: HappyAgentCloudAccountsProps }) {
    const { history, now, horizonMs, zone } = props.props;
    if (!history) return null;
    const hours = horizonMs / HOUR;
    const horizon = shortSpan(horizonMs);
    const last = history.pool.at(-1);
    const to = now + horizonMs;
    return (
        <Box
            className="happy-agent-cloud-accounts__history"
            data-happy-desktop-ui="happy-agent-cloud-pool-history"
        >
            <UsageHistoryChart
                from={history.from}
                label="The pool over the last day, and its forecast"
                markers={resetMarkers(history, undefined, zone)}
                now={now}
                series={[
                    {
                        id: "capacity",
                        label: "Left",
                        kind: "area",
                        tone: "muted",
                        points: history.pool.map((point) => ({
                            at: point.at,
                            value: point.capacity,
                        })),
                    },
                    {
                        id: "projected",
                        label: "Forecast",
                        kind: "line",
                        tone: "neutral",
                        points: history.pool.flatMap((point) =>
                            point.at + horizonMs > to
                                ? []
                                : [
                                      {
                                          at: point.at + horizonMs,
                                          value: point.projected,
                                          tone: STATUS_TONES[point.status],
                                      },
                                  ],
                        ),
                    },
                    {
                        id: "burn",
                        label: `Burn over ${horizon}`,
                        kind: "dashed",
                        tone: "muted",
                        points: history.pool.map((point) => ({
                            at: point.at,
                            value: point.burnPerHour * hours,
                        })),
                        ...(last ? { current: `${last.burnPerHour.toFixed(1)}%/h` } : {}),
                    },
                ]}
                ticks={hourTicks(history.from, to, zone)}
                to={to}
            />
            <p className="happy-agent-cloud-accounts__formula">
                {`Forecast = left + resets due − burn over ${horizon}, drawn at the moment it is for.`}
            </p>
        </Box>
    );
}

function AccountRow(props: {
    readonly account: HappyAgentCloudAccount;
    readonly open: boolean;
    readonly tiled: boolean;
    onToggle: () => void;
    readonly props: HappyAgentCloudAccountsProps;
}) {
    const { account } = props;
    const { now, zone } = props.props;
    const line = accountLine(account, now, zone, props.open);
    const remaining = account.remaining;
    const ringTone = account.status === "unknown" ? "ample" : RING_TONES[account.status];
    return (
        <Box
            className="happy-agent-cloud-account"
            data-happy-desktop-ui="happy-agent-cloud-account"
            data-open={props.open ? "" : undefined}
            data-status={account.status}
            data-tiled={props.tiled ? "" : undefined}
        >
            <button
                aria-expanded={props.open}
                aria-label={`${account.label}, ${line.text}${remaining === null ? "" : `, ${String(Math.round(remaining))}% left`}`}
                className="happy-agent-cloud-account__row"
                onClick={props.onToggle}
                type="button"
            >
                {props.tiled ? (
                    <span className="happy-agent-cloud-account__mark">
                        {account.tile ? <IconTile {...account.tile} size="small" /> : null}
                    </span>
                ) : null}
                <span className="happy-agent-provider-list__text">
                    <span className="happy-agent-provider-list__name">{account.label}</span>
                    <span
                        className="happy-agent-provider-list__line"
                        data-happy-desktop-ui="happy-agent-cloud-account-line"
                        data-tone={line.tone}
                    >
                        {line.tone === "ok" ? null : (
                            <span
                                aria-hidden="true"
                                className="happy-agent-provider-list__dot"
                                data-tone={line.tone}
                            />
                        )}
                        <span className="happy-agent-provider-list__line-text">{line.text}</span>
                    </span>
                </span>
                {account.saving ? <Spinner size={14} /> : null}
                {remaining === null ? null : (
                    <span
                        className="happy-agent-cloud-account__left"
                        data-happy-desktop-ui="happy-agent-cloud-account-left"
                    >
                        {`${String(Math.round(remaining))}%`}
                        <UsageRing left={remaining} tone={ringTone} />
                    </span>
                )}
            </button>
            {props.open ? <AccountDetail account={account} props={props.props} /> : null}
        </Box>
    );
}

function AccountDetail(props: {
    readonly account: HappyAgentCloudAccount;
    readonly props: HappyAgentCloudAccountsProps;
}) {
    const { account } = props;
    const { history, now, horizonMs, zone } = props.props;
    const samples = history?.accounts.get(account.id) ?? [];
    const menu = props.props.accountMenu?.(account.id) ?? [];
    const to = now + horizonMs;
    const next = account.windows
        .flatMap((window) =>
            window.resetsAt !== null && window.resetsAt > now && window.resetsAt <= to
                ? [window.resetsAt]
                : [],
        )
        .sort((left, right) => left - right)[0];
    const markers: UsageHistoryMarker[] = history
        ? [
              ...resetMarkers(history, account.id, zone),
              ...(next === undefined
                  ? []
                  : [
                        {
                            id: "next",
                            at: next,
                            kind: "predicted" as const,
                            label: `Resets ${localClockTime(next, zone)}`,
                        },
                    ]),
          ]
        : [];
    return (
        <Box
            className="happy-agent-cloud-account__detail"
            data-happy-desktop-ui="happy-agent-cloud-account-detail"
        >
            {account.windows.length > 0 ? (
                <Box className="happy-agent-cloud-account__windows">
                    {account.windows.map((window) => (
                        <span
                            className="happy-agent-cloud-account__window"
                            data-binding={
                                account.remaining !== null && window.remaining === account.remaining
                                    ? ""
                                    : undefined
                            }
                            data-happy-desktop-ui="happy-agent-cloud-account-window"
                            key={window.id}
                        >
                            <span className="happy-agent-cloud-account__window-label">
                                {WINDOW_LABELS[window.id]}
                            </span>
                            <span className="happy-agent-cloud-account__window-left">
                                {`${String(Math.round(window.remaining))}%`}
                            </span>
                            <span className="happy-agent-cloud-account__window-reset">
                                {window.resetsAt === null
                                    ? "starting over"
                                    : `resets ${resetWords(window.resetsAt, now, zone)}`}
                            </span>
                        </span>
                    ))}
                </Box>
            ) : (
                <span className="happy-agent-cloud-account__note">
                    It reports no plan windows, so it is not counted in the pool.
                </span>
            )}
            {history && samples.length > 0 ? (
                <UsageHistoryChart
                    from={history.from}
                    height={96}
                    label={`What ${account.label} had left over the last day`}
                    markers={markers}
                    now={now}
                    series={[
                        {
                            id: "remaining",
                            label: "Left",
                            kind: "step",
                            filled: true,
                            dots: true,
                            tone: account.status === "bad" ? "critical" : "muted",
                            points: samples.map((sample) => ({
                                at: sample.at,
                                value: sample.remaining,
                            })),
                        },
                    ]}
                    ticks={hourTicks(history.from, to, zone)}
                    to={to}
                />
            ) : null}
            <Box className="happy-agent-cloud-account__actions">
                <Switch
                    checked={account.enabled}
                    disabled={!props.props.onAccountEnabledChange || account.saving === true}
                    label="Use in the pool"
                    onChange={(enabled) =>
                        props.props.onAccountEnabledChange?.(account.id, enabled)
                    }
                    size="small"
                />
                {menu.length > 0 ? (
                    <MenuButton
                        align="end"
                        disabled={account.saving === true}
                        icon="more"
                        items={menu}
                        label={`${account.label} actions`}
                        onSelect={(id) => props.props.onAccountMenuSelect?.(account.id, id)}
                        size="small"
                        variant="ghost"
                    />
                ) : null}
            </Box>
        </Box>
    );
}

/**
 * The one line under an account's name: what needs doing, or its plan and
 * next reset. An open row leaves the reset to its detail.
 */
function accountLine(
    account: HappyAgentCloudAccount,
    now: number,
    zone: LocalTimeZone | undefined,
    open: boolean,
): { readonly tone: "ok" | "warning" | "danger" | "off"; readonly text: string } {
    if (account.state === "invalid") return { tone: "danger", text: "Needs sign-in" };
    if (!account.enabled || account.state === "disabled") return { tone: "off", text: "Off" };
    if (account.state === "cooling") {
        const until = account.coolingUntil ?? account.resetsAt;
        return {
            tone: account.status === "bad" ? "danger" : "warning",
            text: until === null ? "Resting" : `Resting until ${localClockTime(until, zone)}`,
        };
    }
    return {
        tone: "ok",
        text: [
            account.plan,
            open || account.resetsAt === null
                ? undefined
                : `resets ${resetWords(account.resetsAt, now, zone)}`,
        ]
            .filter(Boolean)
            .join(" · "),
    };
}

/** The dial's words under its reading: where the pool will be, or when it runs out. */
function forecast(pool: HappyAgentCloudPool, now: number, horizonMs: number): string {
    if (pool.status === "bad")
        return pool.emptyAt === null || pool.emptyAt <= now
            ? "empty now"
            : `empty in ${shortSpan(pool.emptyAt - now)}`;
    return `${String(Math.round(pool.projected))}% in ${shortSpan(horizonMs)}`;
}

/** The verdict beside the dial, in its line's colour. */
function verdict(pool: HappyAgentCloudPool, horizon: string): string {
    if (pool.status === "bad") return "Runs dry before a reset refills it";
    if (pool.status === "warn") return `Gets low within ${horizon}`;
    return `Holds for the next ${horizon}`;
}

/** "in 1h 40m" within a day, then the weekday and time. */
function resetWords(at: number, now: number, zone: LocalTimeZone | undefined): string {
    return at - now < DAY ? `in ${spanWords(at - now)}` : localDayTime(at, now, zone);
}

/** "40m", "1h 40m", "5 hours" for a whole number of hours, "2d 4h". */
function spanWords(milliseconds: number): string {
    const minutes = Math.max(1, Math.round(milliseconds / 60_000));
    const hours = Math.floor(minutes / 60);
    if (hours > 0 && hours < 24 && minutes % 60 === 0)
        return `${String(hours)} ${hours === 1 ? "hour" : "hours"}`;
    return shortSpan(milliseconds);
}

/** "40m", "5h", "2h 25m", "2d 4h". */
function shortSpan(milliseconds: number): string {
    const minutes = Math.max(1, Math.round(milliseconds / 60_000));
    if (minutes < 60) return `${String(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours < 24) return rest === 0 ? `${String(hours)}h` : `${String(hours)}h ${String(rest)}m`;
    const days = Math.floor(hours / 24);
    return hours % 24 === 0 ? `${String(days)}d` : `${String(days)}d ${String(hours % 24)}h`;
}

/**
 * Where windows started over and gave something back: one account's as
 * labelled rules, or every account's as ticks on the pool's baseline.
 */
function resetMarkers(
    history: HappyAgentCloudHistory,
    accountId: string | undefined,
    zone: LocalTimeZone | undefined,
): UsageHistoryMarker[] {
    return history.resets
        .filter(
            (reset) =>
                reset.gained >= RESET_WORTH &&
                (accountId === undefined || reset.accountId === accountId),
        )
        .map((reset) =>
            accountId === undefined
                ? { id: `${reset.accountId}:${String(reset.at)}`, at: reset.at, kind: "tick" }
                : {
                      id: `${reset.accountId}:${String(reset.at)}`,
                      at: reset.at,
                      kind: "rule",
                      label: `Reset ${localClockTime(reset.at, zone)}`,
                  },
        );
}

/** A label every six hours on the viewer's clock, such as "6 AM". */
function hourTicks(from: number, to: number, zone: LocalTimeZone | undefined) {
    const hour = new Intl.DateTimeFormat(zone?.locale, {
        hour: "numeric",
        ...(zone?.timeZone === undefined ? {} : { timeZone: zone.timeZone }),
    });
    const hour24 = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h23",
        ...(zone?.timeZone === undefined ? {} : { timeZone: zone.timeZone }),
    });
    const ticks: { at: number; label: string }[] = [];
    // Whole hours in every zone Happy runs in; half-hour zones label the half hour.
    for (let at = Math.ceil(from / HOUR) * HOUR; at <= to - HOUR; at += HOUR)
        if (Number(hour24.format(at)) % 6 === 0) ticks.push({ at, label: hour.format(at) });
    return ticks;
}
