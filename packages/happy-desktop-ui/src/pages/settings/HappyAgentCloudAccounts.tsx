import { useState } from "react";
import { Box } from "../../Box";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import {
    localClockTime,
    localDayAfter,
    localDayLabel,
    localDayTime,
    localDaysFrom,
    localWeekdayShort,
    localWeekStart,
    type LocalTimeZone,
} from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PoolDial, type PoolDialStatus } from "../../PoolDial";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { Tooltip } from "../../Tooltip";
import {
    UsageHistoryChart,
    type UsageHistoryFrame,
    type UsageHistoryTone,
} from "../../UsageHistoryChart";

export type HappyAgentCloudStatus = "normal" | "warn" | "bad";

/**
 * A connection's metered accounts as one pool. Shares are 0–100 used. What
 * hangs on the forecast is null while too little use has been seen to make
 * one: never zero.
 */
export interface HappyAgentCloudPool {
    /** When the worker worked this out: older than half an hour, the dial is dimmed and says so. */
    readonly computedAt: number;
    /** Metered, active accounts counted. */
    readonly accounts: number;
    /** Share of them whose demand is known, 0–1. */
    readonly coverage: number;
    /** Some account's pace is unknown, so the forecast rests on the rest. */
    readonly partial: boolean;
    /** What the pool has used now: the mean of its accounts'. */
    readonly utilization: number;
    /** The burn rate: the forecast's mean over the next 7 days. The dial's value. */
    readonly burn: number | null;
    /** The forecast's highest point over the next 7 days, and when. */
    readonly peak: number | null;
    readonly peakAt: number | null;
    /** From the burn: fine under 75, tight from 75, running out from 90. The dial's tone. */
    readonly status: HappyAgentCloudStatus | null;
    /**
     * Whether the pool will be there when asked: `bad` when no account can
     * take work now or that starts within a day, `warn` when it starts later
     * in the week. The sentence's tone, never the dial's.
     */
    readonly availability: HappyAgentCloudStatus | null;
    /** When no account can take work, first, within the next 7 days; now when none can already. */
    readonly saturatesAt: number | null;
    /** How long, over the next 7 days, no account can take work. */
    readonly blockedHours: number | null;
}

export type HappyAgentCloudWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

export interface HappyAgentCloudAccountWindow {
    readonly id: HappyAgentCloudWindowId;
    readonly durationMs: number;
    readonly utilization: number;
    /** Null once its reset has passed and before the next reading. */
    readonly resetsAt: number | null;
}

export interface HappyAgentCloudAccount {
    readonly id: string;
    readonly label: string;
    /** The account's own vendor mark, only where it differs from its provider's. */
    readonly tile?: IconTileProps;
    /** Its plan, or what kind of token it is when no plan is known: "Pro", "API key". */
    readonly plan?: string;
    /**
     * Where the vendor named no plan, as for a setup token, or not its size:
     * the plan its use says it is on, "Max 20x", said in place of `plan` as
     * predicted.
     */
    readonly planPredicted?: string;
    readonly state: "ready" | "cooling" | "disabled" | "invalid";
    readonly enabled: boolean;
    /** A change to it is out and not answered yet. */
    readonly saving?: boolean;
    /** When a cooling account is tried again. */
    readonly coolingUntil?: number;
    /** False for an API key or an account never read: it has no share to show. */
    readonly metered: boolean;
    /** The highest of its windows' used shares; null when not metered. */
    readonly utilization: number | null;
    readonly burn: number | null;
    readonly peak: number | null;
    /**
     * How much one percent of its week buys against its vendor's base plan,
     * `juiceBase`: 18 with "Pro" is eighteen Pro accounts' worth, 1.4 with
     * "typical" is against a typical account where no plan is known. Null, or
     * no base, where nothing can be said of it.
     */
    readonly juice: number | null;
    readonly juiceBase: string | null;
    /** The multiplier is worked out from its plan rather than measured from its use. */
    readonly juiceEstimated: boolean;
    /** What one percent of its week costs of its subscription, in US dollars; null until known. */
    readonly costPerPercent: number | null;
    /** Short to long. */
    readonly windows: readonly HappyAgentCloudAccountWindow[];
    /** From its own burn, as the pool's is. */
    readonly status: HappyAgentCloudStatus | "unknown";
}

/** One worker run's reading: what was used, and the burn rate worked out then. */
export interface HappyAgentCloudObserved {
    readonly at: number;
    readonly utilization: number;
    /** Null where too little use had been seen to forecast. */
    readonly burn: number | null;
}

export interface HappyAgentCloudForecast {
    readonly at: number;
    readonly utilization: number;
}

/** A window that started over, or is expected to. */
export interface HappyAgentCloudReset {
    readonly at: number;
    readonly windowId: HappyAgentCloudWindowId;
    readonly predicted: boolean;
    /** How far the account's used share fell with it. */
    readonly gained: number;
}

export interface HappyAgentCloudSeries {
    readonly observed: readonly HappyAgentCloudObserved[];
    /** Starts at the last observed point and runs past the frame's end. */
    readonly forecast: readonly HappyAgentCloudForecast[];
}

export interface HappyAgentCloudAccountSeries extends HappyAgentCloudSeries {
    readonly resets: readonly HappyAgentCloudReset[];
}

/** The series over the frame `happyAgentCloudUsageFrame` names. */
export interface HappyAgentCloudHistory {
    readonly pool: HappyAgentCloudSeries;
    readonly accounts: ReadonlyMap<string, HappyAgentCloudAccountSeries>;
}

export interface HappyAgentCloudAccountsProps {
    readonly name: string;
    readonly tile: IconTileProps;
    /** Whose it is and what it holds, already worded: "Team · 9 accounts, 7 pooled". */
    readonly meta: string;
    /** Now, in milliseconds: the frame and every reset are told from it. */
    readonly now: number;
    /** Null while nothing is worked out yet, or where the server keeps no usage. */
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
    /** The series over this week's frame; absent until read. */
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
    /** Whose clock days and weeks are told on; the viewer's own when absent. */
    readonly zone?: LocalTimeZone;
}

/**
 * What the dial and the chart call the burn rate. Still Kirill's to settle
 * between this and "Expected load, 7 days": one word to change.
 */
export const HAPPY_AGENT_CLOUD_BURN_LABEL = "Burn rate";

/** What the burn rate means, in plain words, under the pool's chart and behind its label. */
export const HAPPY_AGENT_CLOUD_BURN_MEANING =
    "Burn rate — how full this pool is on average over the next 7 days. Near 90% you'll run out.";

/** What the dashed line is, in plain words, under the pool's chart. */
export const HAPPY_AGENT_CLOUD_FORECAST_MEANING =
    "Dashed: predicted, from your usage patterns and upcoming resets.";

/**
 * The pool's state in one sentence, in the availability's tone: "Fine this
 * week", "Tight by Thu", "Runs out Thu 2 PM for ~6 h".
 */
export function happyAgentCloudPoolSentence(
    pool: HappyAgentCloudPool,
    now: number,
    zone?: LocalTimeZone,
): string {
    if (pool.saturatesAt !== null) {
        const length =
            pool.blockedHours !== null && pool.blockedHours >= 1
                ? ` for ~${hoursWords(pool.blockedHours)}`
                : "";
        return pool.saturatesAt <= now
            ? `Out now${length}`
            : `Runs out ${dayWord(pool.saturatesAt, now, zone)} ${localClockTime(pool.saturatesAt, zone)}${length}`;
    }
    if (pool.burn === null) return "Too new to forecast";
    if (pool.status === "normal" || pool.peakAt === null) return "Fine this week";
    return `Tight by ${dayWord(pool.peakAt, now, zone)}`;
}

/** What the pool uses now and where the forecast peaks: "54% used now, peaks 88% Thu". */
export function happyAgentCloudPoolNow(
    pool: HappyAgentCloudPool,
    now: number,
    zone?: LocalTimeZone,
): string {
    const peak =
        pool.peak === null || pool.peakAt === null
            ? ""
            : `, peaks ${percent(pool.peak)} ${dayWord(pool.peakAt, now, zone)}`;
    return `${percent(pool.utilization)} used now${peak}`;
}

/**
 * How old the reading is past half an hour, and what share of the accounts
 * it rests on: "Updated 3 h ago", "Based on 2 of 9 accounts". Empty when it
 * is fresh and rests on all of them.
 */
function poolBasis(pool: HappyAgentCloudPool, now: number): readonly string[] {
    const known = Math.round(pool.coverage * pool.accounts);
    return [
        ...(poolStale(pool, now) ? [`Updated ${agoWords(now - pool.computedAt)}`] : []),
        ...(pool.partial && known < pool.accounts
            ? [`Based on ${String(known)} of ${String(pool.accounts)} accounts`]
            : []),
    ];
}

/** Whether the reading is older than half an hour: the worker has stopped coming round. */
function poolStale(pool: HappyAgentCloudPool, now: number): boolean {
    return now - pool.computedAt > STALE_MS;
}

/** The pool's burn rate and peak as one line, for a tooltip. */
export function happyAgentCloudPoolDetail(
    pool: Pick<HappyAgentCloudPool, "burn" | "peak" | "peakAt">,
    now: number,
    zone?: LocalTimeZone,
): string {
    if (pool.burn === null)
        return `${HAPPY_AGENT_CLOUD_BURN_LABEL}, next 7 days: not known until the pool has been used for an hour.`;
    const peak =
        pool.peak === null || pool.peakAt === null
            ? ""
            : ` Peaks ${percent(pool.peak)} ${dayWord(pool.peakAt, now, zone)}.`;
    return `${HAPPY_AGENT_CLOUD_BURN_LABEL}, next 7 days: ${percent(pool.burn)}.${peak}`;
}

/**
 * The 17 days a chart shows around `now`: the last three of last week, this
 * week and next, on the viewer's calendar. It moves on at Monday midnight.
 */
export function happyAgentCloudUsageFrame(
    now: number,
    zone?: LocalTimeZone,
): { readonly from: number; readonly to: number } {
    const monday = localWeekStart(now, zone);
    return { from: localDayAfter(monday, -3, zone), to: localDayAfter(monday, 14, zone) };
}

/** A row's used share turns amber here, and red here, as the chart's guides do. */
const WARNING_USED = 75;
const CRITICAL_USED = 90;
/** Accounts shown before "Show all". */
const FOLDED_COUNT = 5;
const DAY = 24 * 3_600_000;
const WEEK_DAYS = 7;
const WEEK = WEEK_DAYS * DAY;
/** The span the burn rate averages the forecast over. */
const BURN_SPAN = 7 * DAY;
/** The worker comes round every ten minutes; past this it has not for a while. */
const STALE_MS = 30 * 60_000;

const WINDOW_LABELS: Record<HappyAgentCloudWindowId, string> = {
    fiveHour: "5 hours",
    weekly: "Week",
    monthly: "Month",
    fableWeekly: "Fable week",
};

const TONES: Record<PoolDialStatus, UsageHistoryTone> = {
    normal: "neutral",
    warn: "warning",
    bad: "critical",
};

/**
 * One Happy Cloud provider and the accounts it pools, read inline in
 * Settings in two columns. On the left, the pool's dial — its burn rate, the
 * share it is expected to use on average over the next seven days — with one
 * sentence on it; on the right, its chart over this week, the last three days
 * of the one before and all of the next. Under them, one single-line row per
 * account on one shared grid: its name, how long until its week starts over
 * in words and on a seven-day track, and right after it how much it has used. Five rows until "Show all"; a row opens the
 * account's own chart under it, with what one percent of its week is worth.
 *
 * A provider with fewer than two metered accounts has no pool to speak of: its
 * rows stand alone, without dial or chart.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const [expanded, setExpanded] = useState(props.defaultExpanded ?? false);
    const [open, setOpen] = useState<string | undefined>(props.defaultOpenAccountId);
    const foldable = props.accounts.length > FOLDED_COUNT;
    const shown = foldable && !expanded ? props.accounts.slice(0, FOLDED_COUNT) : props.accounts;
    const hiddenLow = foldable
        ? props.accounts
              .slice(FOLDED_COUNT)
              .filter((account) => account.status === "warn" || account.status === "bad").length
        : 0;
    const pool = props.pool !== null && props.pool.accounts >= 2 ? props.pool : undefined;
    const frame = pool && props.history ? frameOf(props.now, props.zone) : undefined;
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
                {pool ? <PoolSummary frame={frame} pool={pool} props={props} /> : null}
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

/**
 * The pool's dial and its sentence in the left column, its chart in the
 * right: what was used, the forecast after now, and the burn rate.
 */
function PoolSummary(props: {
    readonly props: HappyAgentCloudAccountsProps;
    readonly pool: HappyAgentCloudPool;
    readonly frame: UsageHistoryFrame | undefined;
}) {
    const { pool, frame } = props;
    const { now, zone, history } = props.props;
    const tone = pool.status ?? "normal";
    const basis = poolBasis(pool, now);
    return (
        <Box
            className="happy-agent-cloud-accounts__pool"
            data-happy-desktop-ui="happy-agent-cloud-pool"
            data-status={tone}
        >
            <Box
                className="happy-agent-cloud-accounts__aside"
                data-stale={poolStale(pool, now) ? "" : undefined}
            >
                <PoolDial
                    caption={HAPPY_AGENT_CLOUD_BURN_LABEL}
                    status={tone}
                    {...(pool.burn === null ? {} : { value: pool.burn })}
                />
                <span
                    className="happy-agent-cloud-accounts__verdict"
                    data-happy-desktop-ui="happy-agent-cloud-pool-verdict"
                    data-status={pool.availability ?? "normal"}
                >
                    {happyAgentCloudPoolSentence(pool, now, zone)}
                </span>
                <span
                    className="happy-agent-cloud-accounts__now"
                    data-happy-desktop-ui="happy-agent-cloud-pool-now"
                >
                    {happyAgentCloudPoolNow(pool, now, zone)}
                </span>
                {basis.length > 0 ? (
                    <span
                        className="happy-agent-cloud-accounts__basis"
                        data-happy-desktop-ui="happy-agent-cloud-pool-basis"
                    >
                        {/* Each part whole: a narrow column breaks the line between them. */}
                        {basis.map((part, index) => (
                            <span key={part}>
                                {index > 0 ? " · " : ""}
                                <span className="happy-agent-cloud-accounts__basis-part">
                                    {part}
                                </span>
                            </span>
                        ))}
                    </span>
                ) : null}
            </Box>
            {frame && history ? (
                <Box className="happy-agent-cloud-accounts__plot">
                    <ForecastChart
                        explanation={HAPPY_AGENT_CLOUD_BURN_MEANING}
                        frame={frame}
                        label={`${props.props.name}: what the pool used, and is expected to`}
                        series={history.pool}
                        tone={TONES[tone]}
                        value={pool.burn}
                        zone={zone}
                    />
                    <span
                        className="happy-agent-cloud-accounts__legend"
                        data-happy-desktop-ui="happy-agent-cloud-pool-legend"
                    >
                        <span>{HAPPY_AGENT_CLOUD_BURN_MEANING}</span>
                        <span>{HAPPY_AGENT_CLOUD_FORECAST_MEANING}</span>
                    </span>
                </Box>
            ) : null}
        </Box>
    );
}

function ForecastChart(props: {
    readonly label: string;
    /** What the burn rate is, behind its label. */
    readonly explanation: string;
    readonly frame: UsageHistoryFrame;
    readonly series: HappyAgentCloudSeries;
    readonly value: number | null;
    readonly tone: UsageHistoryTone;
    readonly zone: LocalTimeZone | undefined;
}) {
    const { frame, series } = props;
    const days = Array.from({ length: Math.round((frame.to - frame.from) / DAY) }, (_, index) => {
        const start = localDayAfter(frame.from, index, props.zone);
        const middle = start + DAY / 2;
        return { at: middle, ...localDayLabel(middle, props.zone) };
    });
    return (
        <UsageHistoryChart
            className="happy-agent-cloud-accounts__chart"
            days={days}
            forecast={series.forecast
                .filter((point) => point.at <= frame.to)
                .map((point) => ({ at: point.at, value: point.utilization }))}
            frame={frame}
            label={props.label}
            observed={series.observed.map((point) => ({
                at: point.at,
                value: point.utilization,
            }))}
            tone={props.tone}
            {...(props.value === null
                ? {}
                : {
                      burn: {
                          // A step without a burn is a gap in its line.
                          points: series.observed.flatMap((point) =>
                              point.burn === null ? [] : [{ at: point.at, value: point.burn }],
                          ),
                          value: props.value,
                          spanMs: BURN_SPAN,
                          label: `${HAPPY_AGENT_CLOUD_BURN_LABEL} ${percent(props.value)}`,
                          explanation: props.explanation,
                      },
                  })}
        />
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
    const end = rowEnd(account);
    return (
        <Box
            className="happy-agent-cloud-account"
            data-happy-desktop-ui="happy-agent-cloud-account"
            data-open={props.open ? "" : undefined}
            data-status={account.status}
        >
            <button
                aria-expanded={props.open}
                aria-label={`${account.label}, ${end.text}`}
                className="happy-agent-cloud-account__row"
                onClick={props.onToggle}
                type="button"
            >
                <span className="happy-agent-cloud-account__name-cell">
                    {props.tiled ? (
                        <span className="happy-agent-cloud-account__mark">
                            {account.tile ? <IconTile {...account.tile} size="small" /> : null}
                        </span>
                    ) : null}
                    <span className="happy-agent-cloud-account__name">{account.label}</span>
                    {account.saving ? <Spinner size={12} /> : null}
                </span>
                <ResetWait now={now} week={weekOf(account)} zone={zone} />
                <span
                    className="happy-agent-cloud-account__end"
                    data-happy-desktop-ui="happy-agent-cloud-account-end"
                    data-tone={end.tone}
                >
                    {end.short}
                </span>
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
    const { history, now, zone } = props.props;
    const series = history?.accounts.get(account.id);
    const menu = props.props.accountMenu?.(account.id) ?? [];
    const frame = series ? frameOf(now, zone) : undefined;
    return (
        <Box
            className="happy-agent-cloud-account__detail"
            data-happy-desktop-ui="happy-agent-cloud-account-detail"
        >
            {planWords(account, zone) ? (
                <span
                    className="happy-agent-cloud-account__plan"
                    data-happy-desktop-ui="happy-agent-cloud-account-plan"
                >
                    {planWords(account, zone)}
                </span>
            ) : null}
            <Box className="happy-agent-cloud-account__columns">
                <Box className="happy-agent-cloud-accounts__aside">
                    {account.windows.length > 0 ? (
                        <Box className="happy-agent-cloud-account__windows">
                            {account.windows.map((window) => (
                                <span
                                    className="happy-agent-cloud-account__window"
                                    data-happy-desktop-ui="happy-agent-cloud-account-window"
                                    key={window.id}
                                >
                                    <span className="happy-agent-cloud-account__window-head">
                                        <span>{WINDOW_LABELS[window.id]}</span>
                                        <span className="happy-agent-cloud-account__window-used">
                                            {`${percent(window.utilization)} used`}
                                        </span>
                                    </span>
                                    <span className="happy-agent-cloud-account__window-reset">
                                        {window.resetsAt === null
                                            ? "starting over"
                                            : `resets ${localDayTime(window.resetsAt, now, zone)}`}
                                    </span>
                                </span>
                            ))}
                        </Box>
                    ) : (
                        <span className="happy-agent-cloud-account__note">
                            It reports no plan windows, so it is not counted in the pool.
                        </span>
                    )}
                    <Box className="happy-agent-cloud-account__actions">
                        <Switch
                            checked={account.enabled}
                            disabled={
                                !props.props.onAccountEnabledChange || account.saving === true
                            }
                            label="In the pool"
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
                {series && frame ? (
                    <Box className="happy-agent-cloud-account__chart">
                        <ForecastChart
                            explanation="Burn rate — how full this account is on average over the next 7 days. Near 90% it runs out."
                            frame={frame}
                            label={`${account.label}: what it used, and is expected to`}
                            series={series}
                            tone={account.status === "unknown" ? "neutral" : TONES[account.status]}
                            value={account.burn}
                            zone={zone}
                        />
                    </Box>
                ) : null}
            </Box>
        </Box>
    );
}

/** The frame, with this week and next ruled and named. */
function frameOf(now: number, zone: LocalTimeZone | undefined): UsageHistoryFrame {
    const { from, to } = happyAgentCloudUsageFrame(now, zone);
    const monday = localWeekStart(now, zone);
    return {
        from,
        to,
        now,
        weeks: [
            { at: monday, label: "This week" },
            { at: localDayAfter(monday, 7, zone), label: "Next week" },
        ],
    };
}

/** The account's weekly window, the one whose reset its row counts down to. */
function weekOf(account: HappyAgentCloudAccount): HappyAgentCloudAccountWindow | undefined {
    return account.windows.find((window) => window.durationMs === WEEK);
}

/**
 * How long an account waits for its week to start over: said in words —
 * "Resets in 2.5 days", "Resets in 5 h" — then drawn on a seven-day track
 * from its right end, a bar a day still to wait and part of one for part of
 * a day. Days already gone are not drawn at all. The exact moment is behind
 * it. An account with no weekly window keeps the place empty, so every row's
 * columns line up.
 */
function ResetWait(props: {
    readonly week: HappyAgentCloudAccountWindow | undefined;
    readonly now: number;
    readonly zone: LocalTimeZone | undefined;
}) {
    const { week, now, zone } = props;
    if (!week) return <span aria-hidden="true" className="happy-agent-cloud-account__reset" />;
    const left =
        week.resetsAt === null ? 0 : Math.min(WEEK, Math.max(0, week.resetsAt - now)) / DAY;
    // Tenths of a day, as the words say it.
    const tenths = Math.round(left * 10);
    const whole = Math.floor(tenths / 10);
    const part = (tenths % 10) / 10;
    const label =
        week.resetsAt === null
            ? "Week starting over"
            : `Week resets ${localDayTime(week.resetsAt, now, zone)}`;
    return (
        <Tooltip className="happy-agent-cloud-account__reset" label={label} placement="top">
            <span
                className="happy-agent-cloud-account__reset-words"
                data-happy-desktop-ui="happy-agent-cloud-account-reset"
            >
                {week.resetsAt === null ? "Starting over" : resetWords(left)}
            </span>
            <span
                aria-label={label}
                className="happy-agent-cloud-account__days"
                data-happy-desktop-ui="happy-agent-cloud-account-days"
                data-left={tenths / 10}
                role="img"
            >
                {part > 0 ? (
                    <span
                        className="happy-agent-cloud-account__day"
                        data-part=""
                        key="part"
                        // Never under a third, so a short part still reads as a bar.
                        style={{ height: `${String(Math.max(1 / 3, part) * 100)}%` }}
                    />
                ) : null}
                {Array.from({ length: whole }, (_, index) => (
                    <span className="happy-agent-cloud-account__day" key={index} />
                ))}
            </span>
        </Tooltip>
    );
}

/** "Resets in 2.5 days", "Resets in 1 day", or under a day "Resets in 5 h". */
function resetWords(days: number): string {
    if (days < 1) return `Resets in ${String(Math.max(1, Math.round(days * 24)))} h`;
    const tenths = (Math.round(days * 10) / 10).toFixed(1).replace(/\.0$/u, "");
    return `Resets in ${tenths} ${tenths === "1" ? "day" : "days"}`;
}

/** What a row ends with: how much it has used, toned by that share, or why it has nothing to say. */
function rowEnd(account: HappyAgentCloudAccount): {
    readonly tone: "ok" | "warning" | "danger" | "off";
    readonly short: string;
    readonly text: string;
} {
    if (account.state === "invalid")
        return { tone: "danger", short: "Sign in", text: "needs sign-in" };
    if (!account.enabled || account.state === "disabled")
        return { tone: "off", short: "Off", text: "off" };
    if (account.utilization === null)
        return { tone: "off", short: account.plan ?? "", text: account.plan ?? "not metered" };
    const used = percent(account.utilization);
    return {
        tone:
            account.utilization >= CRITICAL_USED
                ? "danger"
                : account.utilization >= WARNING_USED
                  ? "warning"
                  : "ok",
        short: used,
        text: `${used} used`,
    };
}

/**
 * The plan, its worth and what it is doing on one line: "Plus · ≈1.2× ·
 * ~$0.05 per 1% of week". The plan is named once, so a multiplier against it
 * says only the number; against another base it names it: "≈18× Pro",
 * "≈1.4× typical". A plan only reckoned from its use says so: "Max 20x
 * (predicted)". Each part only where it is known.
 */
function planWords(
    account: HappyAgentCloudAccount,
    zone: LocalTimeZone | undefined,
): string | undefined {
    const plan = account.planPredicted ?? account.plan;
    const juice =
        account.juice === null || account.juiceBase === null
            ? undefined
            : `≈${times(account.juice)}×${account.juiceBase === plan ? "" : ` ${account.juiceBase}`}${account.juiceEstimated ? " (estimated)" : ""}`;
    const parts = [
        account.planPredicted === undefined ? account.plan : `${account.planPredicted} (predicted)`,
        juice,
        account.costPerPercent === null
            ? undefined
            : `~${dollars(account.costPerPercent)} per 1% of week`,
        stateWords(account, zone),
    ].filter((part) => part !== undefined && part !== "");
    return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** "18" from ten up, "2.1" under it. */
function times(value: number): string {
    return value >= 10 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/u, "");
}

/** Whole dollars from ten up, cents under one. */
function dollars(value: number): string {
    const digits = value >= 10 ? 0 : value >= 1 ? 1 : 2;
    return `$${value.toFixed(digits).replace(/\.0$/u, "")}`;
}

/** What the account is doing, where it is not simply ready. */
function stateWords(
    account: HappyAgentCloudAccount,
    zone: LocalTimeZone | undefined,
): string | undefined {
    if (account.state === "invalid") return "Needs sign-in";
    if (!account.enabled || account.state === "disabled") return "Off";
    if (account.state === "cooling")
        return account.coolingUntil === undefined
            ? "Resting"
            : `Resting until ${localClockTime(account.coolingUntil, zone)}`;
    return undefined;
}

/** "today", "tomorrow", or the short weekday. */
function dayWord(at: number, now: number, zone: LocalTimeZone | undefined): string {
    const days = localDaysFrom(now, at, zone);
    if (days === 0) return "today";
    if (days === 1) return "tomorrow";
    return localWeekdayShort(at, zone);
}

/** "40 min ago", "3 h ago", "2 days ago". */
function agoWords(ms: number): string {
    const minutes = Math.round(ms / 60_000);
    if (minutes < 60) return `${String(minutes)} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 36) return `${String(hours)} h ago`;
    return `${String(Math.round(hours / 24))} days ago`;
}

/** "6 h", or "2 days" past a day. */
function hoursWords(hours: number): string {
    if (hours < 36) return `${String(Math.round(hours))} h`;
    return `${String(Math.round(hours / 24))} days`;
}

function percent(value: number): string {
    return `${String(Math.round(value))}%`;
}
