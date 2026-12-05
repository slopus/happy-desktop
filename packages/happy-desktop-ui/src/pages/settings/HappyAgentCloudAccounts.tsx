import { useState } from "react";
import { Box } from "../../Box";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import { localClockTime, localDayTime, type LocalTimeZone } from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PoolDial } from "../../PoolDial";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { usagePercentClamp, usageWindowTone } from "../../usageTone";

export type HappyAgentCloudWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

/** One window across the pool: the plain mean of its accounts' used shares. */
export interface HappyAgentCloudPoolWindow {
    readonly id: HappyAgentCloudWindowId;
    /** Null where the vendor did not say; windows are told apart by `id`. */
    readonly durationMs: number | null;
    readonly utilization: number;
}

/**
 * A connection's active, metered accounts as one pool, every account counted
 * the same. Shares are 0–100 used.
 */
export interface HappyAgentCloudPool {
    /** Metered, active accounts counted. */
    readonly accounts: number;
    /** The plain mean of the accounts' used shares. */
    readonly utilization: number;
    /** Short to long. */
    readonly windows: readonly HappyAgentCloudPoolWindow[];
}

export interface HappyAgentCloudAccountWindow extends HappyAgentCloudPoolWindow {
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
    /** Short to long. */
    readonly windows: readonly HappyAgentCloudAccountWindow[];
}

export interface HappyAgentCloudAccountsProps {
    readonly name: string;
    readonly tile: IconTileProps;
    /** Whose it is and what it holds, already worded: "Team · 9 accounts, 7 pooled". */
    readonly meta: string;
    /** Now, in milliseconds: every reset is told from it. */
    readonly now: number;
    /** Null while nothing is read yet, or where the server keeps no usage. */
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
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
    /** Whose clock resets are told on; the viewer's own when absent. */
    readonly zone?: LocalTimeZone;
}

/** The pool's accounts and windows in one line: "3 accounts · 5 hours 30% · Week 41%". */
export function happyAgentCloudPoolDetail(pool: HappyAgentCloudPool): string {
    return [
        `${String(pool.accounts)} ${pool.accounts === 1 ? "account" : "accounts"}`,
        ...pool.windows.map(
            (window) => `${WINDOW_LABELS[window.id]} ${percent(window.utilization)}`,
        ),
    ].join(" · ");
}

/** Accounts shown before "Show all". */
const FOLDED_COUNT = 5;

const WINDOW_LABELS: Record<HappyAgentCloudWindowId, string> = {
    fiveHour: "5 hours",
    weekly: "Week",
    monthly: "Month",
    fableWeekly: "Fable week",
};

/**
 * One Happy Cloud provider and the accounts it pools, read inline in
 * Settings. On top, the pool's total — the plain mean of its accounts' used
 * shares — on a dial, with each window's share on a bar beside it. Under it,
 * one single-line row per account: its name, what it has used on a bar and
 * in numbers. Five rows until "Show all"; a row opens the account's own
 * windows, each with its bar and when it resets.
 *
 * A provider with fewer than two metered accounts has no pool to speak of: its
 * rows stand alone, without the total.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const [expanded, setExpanded] = useState(props.defaultExpanded ?? false);
    const [open, setOpen] = useState<string | undefined>(props.defaultOpenAccountId);
    const foldable = props.accounts.length > FOLDED_COUNT;
    const shown = foldable && !expanded ? props.accounts.slice(0, FOLDED_COUNT) : props.accounts;
    const pool = props.pool !== null && props.pool.accounts >= 2 ? props.pool : undefined;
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
                {pool ? <HappyAgentCloudPoolTotal pool={pool} /> : null}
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

/** The pool's total on its dial, and each window's share beside it. */
export function HappyAgentCloudPoolTotal(props: { readonly pool: HappyAgentCloudPool }) {
    const { pool } = props;
    return (
        <Box
            className="happy-agent-cloud-accounts__pool"
            data-happy-desktop-ui="happy-agent-cloud-pool"
        >
            <PoolDial caption="Used" value={pool.utilization} />
            <Box className="happy-agent-cloud-accounts__total">
                <span className="happy-agent-cloud-accounts__total-head">
                    <span className="happy-agent-cloud-accounts__total-title">Total</span>
                    <span className="happy-agent-cloud-accounts__total-count">
                        {`Mean of ${String(pool.accounts)} accounts`}
                    </span>
                </span>
                <HappyAgentCloudWindowBars windows={pool.windows} />
            </Box>
        </Box>
    );
}

/**
 * Each window on its own line: its name, its share on a bar and in numbers,
 * and, for an account's, when it resets.
 */
export function HappyAgentCloudWindowBars(props: {
    readonly windows: readonly (HappyAgentCloudPoolWindow & {
        readonly resetsAt?: number | null;
    })[];
    readonly now?: number;
    readonly zone?: LocalTimeZone | undefined;
}) {
    return (
        <Box className="happy-agent-cloud-windows">
            {props.windows.map((window) => {
                const used = usagePercentClamp(window.utilization);
                return (
                    <span
                        className="happy-agent-cloud-window"
                        data-happy-desktop-ui="happy-agent-cloud-window"
                        data-tone={usageWindowTone(used)}
                        key={window.id}
                    >
                        <span className="happy-agent-cloud-window__label">
                            {WINDOW_LABELS[window.id]}
                        </span>
                        <UsageBar used={used} />
                        <span className="happy-agent-cloud-window__used">{percent(used)}</span>
                        {window.resetsAt === undefined || props.now === undefined ? null : (
                            <span
                                className="happy-agent-cloud-window__reset"
                                data-happy-desktop-ui="happy-agent-cloud-window-reset"
                            >
                                {window.resetsAt === null
                                    ? "starting over"
                                    : `resets ${localDayTime(window.resetsAt, props.now, props.zone)}`}
                            </span>
                        )}
                    </span>
                );
            })}
        </Box>
    );
}

function UsageBar(props: { readonly used: number }) {
    return (
        <span aria-hidden="true" className="happy-agent-cloud-bar">
            <span
                className="happy-agent-cloud-bar__fill"
                style={{ width: `${String(props.used)}%` }}
            />
        </span>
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
    const end = rowEnd(account);
    return (
        <Box
            className="happy-agent-cloud-account"
            data-happy-desktop-ui="happy-agent-cloud-account"
            data-open={props.open ? "" : undefined}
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
                <span className="happy-agent-cloud-account__usage" data-tone={end.tone}>
                    {end.used === undefined ? null : <UsageBar used={end.used} />}
                </span>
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
    const { now, zone } = props.props;
    const menu = props.props.accountMenu?.(account.id) ?? [];
    const plan = planWords(account, zone);
    return (
        <Box
            className="happy-agent-cloud-account__detail"
            data-happy-desktop-ui="happy-agent-cloud-account-detail"
        >
            {plan ? (
                <span
                    className="happy-agent-cloud-account__plan"
                    data-happy-desktop-ui="happy-agent-cloud-account-plan"
                >
                    {plan}
                </span>
            ) : null}
            {account.windows.length > 0 ? (
                <HappyAgentCloudWindowBars now={now} windows={account.windows} zone={zone} />
            ) : (
                <span className="happy-agent-cloud-account__note">
                    It reports no plan windows, so it is not counted in the pool.
                </span>
            )}
            <Box className="happy-agent-cloud-account__actions">
                <Switch
                    checked={account.enabled}
                    disabled={!props.props.onAccountEnabledChange || account.saving === true}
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
    );
}

/** What a row ends with: how much it has used, toned by that share, or why it has nothing to say. */
function rowEnd(account: HappyAgentCloudAccount): {
    readonly tone: "ample" | "warning" | "critical" | "off";
    readonly used?: number;
    readonly short: string;
    readonly text: string;
} {
    if (account.state === "invalid")
        return { tone: "critical", short: "Sign in", text: "needs sign-in" };
    if (!account.enabled || account.state === "disabled")
        return { tone: "off", short: "Off", text: "off" };
    if (account.utilization === null)
        return { tone: "off", short: account.plan ?? "", text: account.plan ?? "not metered" };
    const used = usagePercentClamp(account.utilization);
    return {
        tone: usageWindowTone(used),
        used,
        short: percent(used),
        text: `${percent(used)} used`,
    };
}

/** The plan and what the account is doing on one line: "Plus · Resting until 3:10 PM". */
function planWords(
    account: HappyAgentCloudAccount,
    zone: LocalTimeZone | undefined,
): string | undefined {
    const parts = [account.plan, stateWords(account, zone)].filter(
        (part) => part !== undefined && part !== "",
    );
    return parts.length > 0 ? parts.join(" · ") : undefined;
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

function percent(value: number): string {
    return `${String(Math.round(value))}%`;
}
