import { useState, type CSSProperties } from "react";
import { Box } from "../../Box";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import { localClockTime, localDayTime, type LocalTimeZone } from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { Spinner } from "../../Spinner";
import { Tooltip } from "../../Tooltip";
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

/** How an account authenticates: a pasted setup token, a sign-in, or keys. */
export type HappyAgentCloudAccountAuth = "setupToken" | "signIn" | "apiKey" | "awsKeys";

export interface HappyAgentCloudAccount {
    readonly id: string;
    readonly label: string;
    /** The account's own vendor mark, only where it differs from its provider's. */
    readonly tile?: IconTileProps;
    /** The vendor's plan, where it said one: "Max", "Pro". */
    readonly plan?: string;
    readonly auth: HappyAgentCloudAccountAuth;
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
    /** Whose it is and what it holds, already worded: "Team · 7 accounts · 1 signed out". */
    readonly meta: string;
    /** Now, in milliseconds: every reset is told from it. */
    readonly now: number;
    /** Null while nothing is read yet, or where the server keeps no usage. */
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    /**
     * The quota windows its vendors keep, in table order
     * (`happyAgentCloudColumns`): Codex has no Fable week, an API key none.
     */
    readonly columns: readonly HappyAgentCloudWindowId[];
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
    /** The provider's own actions, such as renaming it, in its one menu. */
    readonly menu?: readonly MenuItem[];
    onMenuSelect?: (id: string) => void;
    /** One account's actions, in the menu its row's edit button opens. */
    readonly accountMenu?: (accountId: string) => readonly MenuItem[];
    onAccountMenuSelect?: (accountId: string, id: string) => void;
    /** Pauses an account or takes it back into the pool; absent where the reader may not. */
    onAccountEnabledChange?: (accountId: string, enabled: boolean) => void;
    /** Adds an account to this provider; absent where the reader may not. */
    onAccountAdd?: () => void;
    /** Fixtures pin every row shown; in the app the list starts folded. */
    readonly defaultExpanded?: boolean;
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

/**
 * A pool summed up by what it has left, as its table's Average row reads it:
 * its tightest window's share left, and each window's in table order —
 * "7 accounts · Weekly 53% left · Session 72% left".
 */
export function happyAgentCloudPoolSummary(pool: HappyAgentCloudPool): {
    readonly left: number;
    readonly detail: string;
} {
    const lefts = happyAgentCloudColumns(pool.windows.map((window) => window.id)).map((id) => {
        const window = pool.windows.find((entry) => entry.id === id)!;
        return { id, left: Math.round(100 - usagePercentClamp(window.utilization)) };
    });
    return {
        left: lefts.length > 0 ? Math.min(...lefts.map((entry) => entry.left)) : 100,
        detail: [
            `${String(pool.accounts)} ${pool.accounts === 1 ? "account" : "accounts"}`,
            ...lefts.map((entry) => `${COLUMN_LABELS[entry.id]} ${String(entry.left)}% left`),
        ].join(" · "),
    };
}

/** Quota windows as a table's columns: each once, Weekly and Session first, then the optional ones. */
export function happyAgentCloudColumns(
    windows: Iterable<HappyAgentCloudWindowId>,
): readonly HappyAgentCloudWindowId[] {
    const present = new Set(windows);
    return COLUMNS.filter((id) => present.has(id));
}

/** Accounts shown before "Show all". */
const FOLDED_COUNT = 5;

/** Every vendor's week and session first; the windows only some keep after them. */
const COLUMNS: readonly HappyAgentCloudWindowId[] = [
    "weekly",
    "fiveHour",
    "fableWeekly",
    "monthly",
];

const WINDOW_LABELS: Record<HappyAgentCloudWindowId, string> = {
    fiveHour: "5 hours",
    weekly: "Week",
    monthly: "Month",
    fableWeekly: "Fable week",
};

const COLUMN_LABELS: Record<HappyAgentCloudWindowId, string> = {
    fiveHour: "Session",
    weekly: "Weekly",
    monthly: "Monthly",
    fableWeekly: "Weekly Fable",
};

const AUTH_LABELS: Record<HappyAgentCloudAccountAuth, string> = {
    setupToken: "Setup token",
    signIn: "Sign-in",
    apiKey: "API key",
    awsKeys: "AWS keys",
};

/**
 * One Happy Cloud provider and the accounts it pools, read inline in
 * Settings as one table: a row per account with its name and how it signs
 * in, then how much of each quota window it has left and when that resets.
 * Above the rows, the pool's average left in each window. Five rows until
 * "Show all"; a hovered row shows an edit button with the account's actions.
 * Every provider's card keeps room for three windows, so Weekly and Session
 * line up from card to card whichever windows each vendor keeps.
 *
 * A provider with fewer than two metered accounts has no pool to speak of: its
 * rows stand alone, without the average.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const [expanded, setExpanded] = useState(props.defaultExpanded ?? false);
    const foldable = props.accounts.length > FOLDED_COUNT;
    const shown = foldable && !expanded ? props.accounts.slice(0, FOLDED_COUNT) : props.accounts;
    const pool = props.pool !== null && props.pool.accounts >= 2 ? props.pool : undefined;
    const columns = props.columns;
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
            <Box
                className="happy-agent-cloud-accounts__card"
                data-quota={columns.length === 0 ? "none" : undefined}
                style={{ "--happy-agent-cloud-quota-columns": columns.length } as CSSProperties}
            >
                <Box
                    className="happy-agent-cloud-accounts__list"
                    data-happy-desktop-ui="happy-agent-cloud-accounts-list"
                >
                    {props.accounts.length === 0 ? (
                        <span className="happy-agent-cloud-accounts__note">
                            {props.accountsHidden ?? "No accounts yet."}
                        </span>
                    ) : (
                        <TableHead columns={columns} />
                    )}
                    {pool && props.accounts.length > 0 ? (
                        <AverageRow columns={columns} pool={pool} tiled={tiled} />
                    ) : null}
                    {shown.map((account) => (
                        <AccountRow
                            account={account}
                            columns={columns}
                            key={account.id}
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

/** The table's column names: the account and each quota window. */
function TableHead(props: { readonly columns: readonly HappyAgentCloudWindowId[] }) {
    return (
        <span
            aria-hidden="true"
            className="happy-agent-cloud-table-head"
            data-happy-desktop-ui="happy-agent-cloud-table-head"
        >
            <span className="happy-agent-cloud-table-head__account">Account</span>
            {props.columns.map((id) => (
                <span className="happy-agent-cloud-table-head__window" key={id}>
                    {COLUMN_LABELS[id]}
                </span>
            ))}
            <span />
        </span>
    );
}

/** The pool's mean in each window, as what is left: 100% is every account fresh. */
function AverageRow(props: {
    readonly pool: HappyAgentCloudPool;
    readonly columns: readonly HappyAgentCloudWindowId[];
    readonly tiled: boolean;
}) {
    const { pool } = props;
    return (
        <span
            className="happy-agent-cloud-account__row happy-agent-cloud-account__row--average"
            data-happy-desktop-ui="happy-agent-cloud-pool"
        >
            <span className="happy-agent-cloud-account__name-cell">
                {props.tiled ? <span className="happy-agent-cloud-account__mark" /> : null}
                <span className="happy-agent-cloud-account__name-stack">
                    <span className="happy-agent-cloud-account__name">Average</span>
                    <span className="happy-agent-cloud-account__sub">
                        {`Mean of ${String(pool.accounts)} accounts`}
                    </span>
                </span>
            </span>
            {props.columns.map((id) => (
                <QuotaCell key={id} window={pool.windows.find((window) => window.id === id)} />
            ))}
            <span />
        </span>
    );
}

/** What is left of one window, toned by what is spent, and when it starts over. */
function QuotaCell(props: {
    readonly window:
        | (HappyAgentCloudPoolWindow & { readonly resetsAt?: number | null })
        | undefined;
    readonly now?: number;
    readonly zone?: LocalTimeZone | undefined;
}) {
    const { window } = props;
    if (window === undefined)
        return (
            <span
                className="happy-agent-cloud-quota"
                data-happy-desktop-ui="happy-agent-cloud-window"
                data-tone="none"
            >
                <span className="happy-agent-cloud-quota__left">—</span>
            </span>
        );
    const used = usagePercentClamp(window.utilization);
    return (
        <span
            className="happy-agent-cloud-quota"
            data-happy-desktop-ui="happy-agent-cloud-window"
            data-tone={usageWindowTone(used)}
        >
            <span className="happy-agent-cloud-quota__left">{percent(100 - used)}</span>
            {window.resetsAt === undefined || props.now === undefined ? null : (
                <span
                    className="happy-agent-cloud-quota__reset"
                    data-happy-desktop-ui="happy-agent-cloud-window-reset"
                >
                    {window.resetsAt === null ? (
                        "Resetting"
                    ) : (
                        <>
                            <span className="happy-agent-cloud-quota__reset-word">resets </span>
                            {localDayTime(window.resetsAt, props.now, props.zone)}
                        </>
                    )}
                </span>
            )}
        </span>
    );
}

function AccountRow(props: {
    readonly account: HappyAgentCloudAccount;
    readonly columns: readonly HappyAgentCloudWindowId[];
    readonly tiled: boolean;
    readonly props: HappyAgentCloudAccountsProps;
}) {
    const { account } = props;
    const { now, zone } = props.props;
    const name = accountName(account.label, props.props.name);
    const note = rowNote(account);
    const auth = AUTH_LABELS[account.auth];
    const menu = accountMenu(account, props.props);
    const columns = props.columns;
    return (
        <div
            aria-label={[name, rowSummary(account, props.columns, note), auth].join(", ")}
            className="happy-agent-cloud-account__row"
            data-happy-desktop-ui="happy-agent-cloud-account"
            data-paused={note?.tone === "off" ? "" : undefined}
            role="group"
        >
            <span className="happy-agent-cloud-account__name-cell">
                {props.tiled ? (
                    <span className="happy-agent-cloud-account__mark">
                        {account.tile ? <IconTile {...account.tile} size="small" /> : null}
                    </span>
                ) : null}
                <span className="happy-agent-cloud-account__name-stack">
                    <AccountName name={name} />
                    <span
                        className="happy-agent-cloud-account__sub"
                        data-happy-desktop-ui="happy-agent-cloud-account-sub"
                    >
                        {subWords(account, zone)}
                    </span>
                </span>
                {account.saving ? <Spinner size={12} /> : null}
            </span>
            {columns.length === 0 ? null : note ? (
                <span
                    className="happy-agent-cloud-account__status"
                    data-happy-desktop-ui="happy-agent-cloud-account-status"
                    data-tone={note.tone}
                >
                    {note.text}
                </span>
            ) : (
                props.columns.map((id) => (
                    <QuotaCell
                        key={id}
                        now={now}
                        window={account.windows.find((window) => window.id === id)}
                        zone={zone}
                    />
                ))
            )}
            {/* Shown while the row is hovered or holds focus, in a place every row keeps. */}
            <span className="happy-agent-cloud-account__edit">
                {menu.length > 0 ? (
                    <MenuButton
                        align="end"
                        disabled={account.saving === true}
                        icon="edit"
                        iconSize={12}
                        items={menu}
                        label={`Edit ${name}`}
                        onSelect={(id) => {
                            if (id === POOL_ITEM)
                                props.props.onAccountEnabledChange?.(account.id, !account.enabled);
                            else props.props.onAccountMenuSelect?.(account.id, id);
                        }}
                        size="small"
                        variant="ghost"
                    />
                ) : null}
            </span>
        </div>
    );
}

/** The menu item that pauses an account or takes it back. */
const POOL_ITEM = "happy-agent-cloud-account-pool";

/** An account's actions: pausing it first, where the reader may, then the app's own. */
function accountMenu(
    account: HappyAgentCloudAccount,
    props: HappyAgentCloudAccountsProps,
): readonly MenuItem[] {
    const own = props.accountMenu?.(account.id) ?? [];
    if (!props.onAccountEnabledChange) return own;
    const pool: MenuItem = account.enabled
        ? { kind: "item", id: POOL_ITEM, label: "Pause", icon: "pause" }
        : { kind: "item", id: POOL_ITEM, label: "Resume", icon: "play" };
    return own.length > 0 ? [pool, { kind: "separator" }, ...own] : [pool];
}

/**
 * An account's name, ending in an ellipsis only where its column is truly too
 * narrow, and then whole in a tooltip.
 */
function AccountName(props: { readonly name: string }) {
    const [clipped, setClipped] = useState(false);
    const measure = (element: HTMLSpanElement | null) => {
        if (element === null) return;
        const check = () => setClipped(element.scrollWidth > element.clientWidth);
        check();
        const observer = new ResizeObserver(check);
        observer.observe(element);
        return () => observer.disconnect();
    };
    return (
        <Tooltip
            align="start"
            className={
                clipped
                    ? "happy-agent-cloud-account__name-tip"
                    : "happy-agent-cloud-account__name-tip happy-agent-cloud-account__name-tip--fits"
            }
            label={props.name}
        >
            <span className="happy-agent-cloud-account__name" key={props.name} ref={measure}>
                {props.name}
            </span>
        </Tooltip>
    );
}

/**
 * The name without its provider's: "Claude Code Kirill" under Claude Code
 * reads "Kirill". A name that is only the provider's stays whole.
 */
function accountName(label: string, provider: string): string {
    if (!label.toLowerCase().startsWith(`${provider.toLowerCase()} `)) return label;
    const rest = label
        .slice(provider.length)
        .replace(/^[\s\-–—·:]+/u, "")
        .trim();
    return rest.length > 0 ? rest : label;
}

/**
 * What stands in for the quota columns where there is nothing to read:
 * signed out, paused, billed per use, or not read yet.
 */
function rowNote(
    account: HappyAgentCloudAccount,
): { readonly tone: "critical" | "off" | "muted"; readonly text: string } | undefined {
    if (account.state === "invalid") return { tone: "critical", text: "Signed out" };
    if (!account.enabled || account.state === "disabled") return { tone: "off", text: "Paused" };
    if (account.windows.length > 0) return undefined;
    if (account.auth === "apiKey" || account.auth === "awsKeys")
        return { tone: "muted", text: "No quota · billed per use" };
    return { tone: "muted", text: "No usage yet" };
}

/** The row as a screen reader hears it: each window's share left, or why there is none. */
function rowSummary(
    account: HappyAgentCloudAccount,
    columns: readonly HappyAgentCloudWindowId[],
    note: { readonly text: string } | undefined,
): string {
    if (note) return note.text;
    return columns
        .flatMap((id) => {
            const window = account.windows.find((entry) => entry.id === id);
            return window
                ? [
                      `${COLUMN_LABELS[id]} ${percent(100 - usagePercentClamp(window.utilization))} left`,
                  ]
                : [];
        })
        .join(", ");
}

/**
 * Under its name: the plan, how it signs in and what it is doing —
 * "Max · Sign-in · Resting until 3:10 PM". Every account has the second line.
 */
function subWords(account: HappyAgentCloudAccount, zone: LocalTimeZone | undefined): string {
    const resting =
        account.state === "cooling" && account.enabled
            ? account.coolingUntil === undefined
                ? "Resting"
                : `Resting until ${localClockTime(account.coolingUntil, zone)}`
            : undefined;
    return [account.plan, AUTH_LABELS[account.auth], resting]
        .filter((part): part is string => part !== undefined && part !== "")
        .join(" · ");
}

function percent(value: number): string {
    return `${String(Math.round(value))}%`;
}
