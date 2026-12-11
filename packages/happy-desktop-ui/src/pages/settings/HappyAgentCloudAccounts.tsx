import { useRef, useState, type CSSProperties } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import { localClockTime, localDayTime, type LocalTimeZone } from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PoolDial } from "../../PoolDial";
import { REORDERING_LIST_STATIC, ReorderingList } from "../../ReorderingList";
import { Spinner } from "../../Spinner";
import { Tooltip } from "../../Tooltip";
import { usagePercentClamp, usageWindowTone } from "../../usageTone";
import { Octicon } from "../../vectorIcons/VectorIcon";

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

/**
 * How an account authenticates: a pasted setup token, a sign-in, keys, or a
 * sign-in copied from one of the reader's computers.
 */
export type HappyAgentCloudAccountAuth =
    | "setupToken"
    | "signIn"
    | "apiKey"
    | "awsKeys"
    | "imported";

export interface HappyAgentCloudAccount {
    readonly id: string;
    readonly label: string;
    /** The account's own vendor mark, only where it differs from its provider's. */
    readonly tile?: IconTileProps;
    /** The vendor's plan, where it said one: "Max", "Pro". */
    readonly plan?: string;
    readonly auth: HappyAgentCloudAccountAuth;
    /** What to know about it beyond its line, shown when its line is pointed at: an imported sign-in's warning. */
    readonly note?: string;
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

/** Whether an account carried over a group may land there, and if not, why. */
export type HappyAgentCloudDrop =
    | { readonly allowed: true }
    | { readonly allowed: false; readonly reason: string };

/** An account carried out of its table, and the group it is over, if any. */
export interface HappyAgentCloudCarry {
    readonly accountId: string;
    /** Its section's vendor: it lands in the target group's table of the same vendor. */
    readonly vendor: string;
    readonly fromGroupId: string;
    readonly over?: {
        readonly groupId: string;
        /** The account it would land before, in that vendor's table there; null at its end. */
        readonly beforeId: string | null;
        readonly drop: HappyAgentCloudDrop;
    };
}

/** One vendor's accounts in a group: a table of their own, with that vendor's windows. */
export interface HappyAgentCloudSection {
    readonly id: string;
    /** The vendor its accounts are of, as the app names it: `claude-code`, `codex`. */
    readonly vendor: string;
    /** Whether its accounts may be carried into another group. */
    readonly movable?: boolean;
    /** The vendor's name, as its accounts' names begin: "Claude Code". */
    readonly name: string;
    readonly tile: IconTileProps;
    /** Null while nothing is read yet, or where the server keeps no usage. */
    readonly pool: HappyAgentCloudPool | null;
    /** In their saved order. */
    readonly accounts: readonly HappyAgentCloudAccount[];
    /**
     * The quota windows the vendor keeps, in table order
     * (`happyAgentCloudColumns`): Codex has no Fable week, an API key none.
     */
    readonly columns: readonly HappyAgentCloudWindowId[];
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
    /** One account's actions, in the menu its row's edit button opens. */
    readonly accountMenu?: (accountId: string) => readonly MenuItem[];
    onAccountMenuSelect?: (accountId: string, id: string) => void;
    /** Pauses an account or takes it back into the pool; absent where the reader may not. */
    onAccountEnabledChange?: (accountId: string, enabled: boolean) => void;
    /**
     * Keeps the accounts in a new order, dragged into it; absent where they
     * may not be reordered. The order is the list's alone, not which is used first.
     */
    onAccountsOrder?: (accountIds: readonly string[]) => void;
}

export interface HappyAgentCloudAccountsProps {
    readonly id: string;
    readonly name: string;
    readonly tile: IconTileProps;
    /** Whose it is and what it holds, already worded: "Team pool · 7 accounts". */
    readonly meta: string;
    /** Now, in milliseconds: every reset is told from it. */
    readonly now: number;
    /** What its tightest window has left, as its dial reads it; absent while nothing is read. */
    readonly left?: number;
    /** Its accounts, one table per vendor. */
    readonly sections: readonly HappyAgentCloudSection[];
    /** Said where it holds no account yet, beside the button that adds one. */
    readonly empty?: string;
    /** The group's own actions, such as renaming it, in its one menu. */
    readonly menu?: readonly MenuItem[];
    onMenuSelect?: (id: string) => void;
    /** Adds an account to this group; absent where the reader may not. */
    onAccountAdd?: () => void;
    /** Whose clock resets are told on; the viewer's own when absent. */
    readonly zone?: LocalTimeZone;
    /**
     * Whether an account carried from another group may land here; absent
     * where none can, so the group is never offered as a place to drop.
     */
    readonly drop?: (accountId: string, vendor: string) => HappyAgentCloudDrop;
    /** The account being carried between groups, wherever it came from. */
    readonly carry?: HappyAgentCloudCarry;
    /** Where a movable section's account is carried, or `undefined` once it is back in its table. */
    onCarry?: (
        accountId: string,
        vendor: string,
        point: { readonly x: number; readonly y: number } | undefined,
    ) => void;
    /** A carried account was let go outside its table. */
    onCarryDrop?: (accountId: string) => void;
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
    imported: "Imported sign-in",
};

/** Every row is this tall, one line under another, so a dragged row's slot is known. */
const ROW_HEIGHT = 44;

/**
 * One group of Happy Cloud accounts, read inline in Settings: the team's
 * pool, a named group or someone's own. Its header says whose it is and, in
 * a dial, what its tightest window has left. Under it one table per vendor:
 * a row per account with its name and how it signs in, then what is left of
 * each quota window and when that resets, under the vendor's average. Every
 * account is listed. A hovered row shows an edit button with the account's
 * actions and, where the order may be changed, a drag handle at its very
 * right edge; what they cover fades. Every table keeps room for three
 * windows, so Weekly and Session line up from table to table.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const sections = props.sections.filter(
        (section) => section.accounts.length > 0 || section.accountsHidden !== undefined,
    );
    const carry = props.carry;
    const over = carry?.over?.groupId === props.id ? carry.over : undefined;
    // Where a carried account lands here: its vendor's table, or after the last one.
    const landing = over?.drop.allowed
        ? (sections.find((section) => section.vendor === carry?.vendor) ?? sections.at(-1))
        : undefined;
    return (
        <section
            className="happy-agent-cloud-accounts"
            data-carry-source={carry?.fromGroupId === props.id ? "" : undefined}
            data-drop={over ? (over.drop.allowed ? "allowed" : "forbidden") : undefined}
            data-happy-agent-cloud-group={props.id}
            data-happy-desktop-ui="happy-agent-cloud-accounts"
        >
            <Box className="happy-agent-cloud-accounts__header">
                <IconTile {...props.tile} />
                <span className="happy-agent-provider-list__text">
                    <span className="happy-agent-cloud-accounts__name">{props.name}</span>
                    {/* Over a group it may not land in, its line says why in the meta's place. */}
                    <span
                        className="happy-agent-provider-list__line"
                        data-happy-desktop-ui="happy-agent-cloud-accounts-meta"
                        data-tone={over && !over.drop.allowed ? "danger" : undefined}
                    >
                        <span className="happy-agent-provider-list__line-text">
                            {over && !over.drop.allowed ? over.drop.reason : props.meta}
                        </span>
                    </span>
                </span>
                {props.left === undefined ? null : (
                    <PoolDial
                        className="happy-agent-cloud-accounts__dial"
                        label={`${percent(props.left)} left`}
                        measure="left"
                        size="summary"
                        value={props.left}
                    />
                )}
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
                data-happy-desktop-ui="happy-agent-cloud-accounts-list"
            >
                {sections.length === 0 ? (
                    <span
                        className="happy-agent-cloud-accounts__empty"
                        data-happy-desktop-ui="happy-agent-cloud-accounts-empty"
                    >
                        <span>{props.empty ?? "No accounts yet."}</span>
                        {props.onAccountAdd ? (
                            <Button
                                aria-label="Add account"
                                icon="plus"
                                iconOnly
                                onClick={props.onAccountAdd}
                                size="small"
                                variant="secondary"
                            />
                        ) : null}
                    </span>
                ) : (
                    sections.map((section) => (
                        <Section
                            key={section.id}
                            {...(section === landing
                                ? {
                                      landing:
                                          section.vendor === carry?.vendor
                                              ? (over?.beforeId ?? null)
                                              : null,
                                  }
                                : {})}
                            now={props.now}
                            section={section}
                            zone={props.zone}
                            {...(section.movable && props.onCarry && props.onCarryDrop
                                ? { onCarry: props.onCarry, onCarryDrop: props.onCarryDrop }
                                : {})}
                        />
                    ))
                )}
                {sections.length > 0 && props.onAccountAdd ? (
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
        </section>
    );
}

/**
 * One vendor's accounts: its name, the column names, its average, and every
 * account. While a row is dragged the others make way live, in an order held
 * here; letting go keeps it through `onAccountsOrder`.
 */
function Section(props: {
    readonly section: HappyAgentCloudSection;
    readonly now: number;
    readonly zone: LocalTimeZone | undefined;
    /** Where an account carried from another group lands: before this one, or at the end. */
    readonly landing?: string | null;
    onCarry?: HappyAgentCloudAccountsProps["onCarry"];
    onCarryDrop?: HappyAgentCloudAccountsProps["onCarryDrop"];
}) {
    const { section } = props;
    const [draft, setDraft] = useState<readonly string[] | undefined>(undefined);
    // The order as last moved, read by a let-go in the same press as its move.
    const moved = useRef<readonly string[] | undefined>(undefined);
    const saved = section.accounts.map((account) => account.id);
    const order = draft
        ? [
              ...draft.filter((id) => saved.includes(id)),
              ...saved.filter((id) => !draft.includes(id)),
          ]
        : saved;
    const accounts = order.map((id) => section.accounts.find((account) => account.id === id)!);
    const pool = section.pool !== null && section.pool.accounts >= 2 ? section.pool : undefined;
    // One account's own mark means every row keeps the mark's place, so names stay in one column.
    const tiled = section.accounts.some((account) => account.tile !== undefined);
    const reorder = section.onAccountsOrder;
    const carried = props.onCarry;
    const dropped = props.onCarryDrop;
    const landingAt =
        props.landing === undefined
            ? undefined
            : props.landing === null || !order.includes(props.landing)
              ? order.length
              : order.indexOf(props.landing);
    return (
        <Box
            className="happy-agent-cloud-section"
            data-happy-desktop-ui="happy-agent-cloud-section"
            data-happy-agent-cloud-vendor={section.vendor}
            data-quota={section.columns.length === 0 ? "none" : undefined}
            style={{ "--happy-agent-cloud-quota-columns": section.columns.length } as CSSProperties}
        >
            <span className="happy-agent-cloud-section__head">
                <IconTile {...section.tile} size="small" />
                <span className="happy-agent-cloud-section__name">{section.name}</span>
            </span>
            {section.accountsHidden !== undefined ? (
                <span className="happy-agent-cloud-accounts__note">{section.accountsHidden}</span>
            ) : (
                <>
                    <TableHead columns={section.columns} />
                    {pool ? (
                        <AverageRow columns={section.columns} pool={pool} tiled={tiled} />
                    ) : null}
                    <span className="happy-agent-cloud-section__slots">
                        <ReorderingList
                            className="happy-agent-cloud-section__rows"
                            gap={0}
                            itemHeight={ROW_HEIGHT}
                            itemKey={(account) => account.id}
                            items={accounts}
                            renderItem={(account) => (
                                <AccountRow
                                    account={account}
                                    columns={section.columns}
                                    now={props.now}
                                    reorderable={reorder !== undefined || carried !== undefined}
                                    section={section}
                                    tiled={tiled}
                                    zone={props.zone}
                                />
                            )}
                            {...(carried && dropped
                                ? {
                                      onCarry: (key: string, point) =>
                                          carried(key, section.vendor, point),
                                      onCarryDrop: dropped,
                                  }
                                : {})}
                            {...(reorder
                                ? {
                                      onMove: (key: string, to: number) => {
                                          const next = (moved.current ?? order).filter(
                                              (id) => id !== key,
                                          );
                                          next.splice(to, 0, key);
                                          moved.current = next;
                                          setDraft(next);
                                      },
                                      onMoveEnd: () => {
                                          const next = moved.current;
                                          moved.current = undefined;
                                          setDraft(undefined);
                                          if (next && next.some((id, index) => id !== saved[index]))
                                              reorder(next);
                                      },
                                  }
                                : {})}
                        />
                        {/* Where a carried account lands: a line over the rows, so nothing moves before the drop. */}
                        {landingAt === undefined ? null : (
                            <span
                                className="happy-agent-cloud-section__landing"
                                data-happy-desktop-ui="happy-agent-cloud-landing"
                                style={{ top: landingAt * ROW_HEIGHT }}
                            />
                        )}
                    </span>
                </>
            )}
        </Box>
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
    readonly section: HappyAgentCloudSection;
    readonly reorderable: boolean;
    readonly now: number;
    readonly zone: LocalTimeZone | undefined;
}) {
    const { account, now, zone } = props;
    const name = accountName(account.label, props.section.name);
    const note = rowNote(account);
    const auth = AUTH_LABELS[account.auth];
    const menu = accountMenu(account, props.section);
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
                    {account.note ? (
                        <Tooltip align="start" label={account.note}>
                            <span
                                className="happy-agent-cloud-account__sub"
                                data-happy-desktop-ui="happy-agent-cloud-account-sub"
                                data-noted=""
                            >
                                {subWords(account, zone)}
                            </span>
                        </Tooltip>
                    ) : (
                        <span
                            className="happy-agent-cloud-account__sub"
                            data-happy-desktop-ui="happy-agent-cloud-account-sub"
                        >
                            {subWords(account, zone)}
                        </span>
                    )}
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
            {/* Over the row's right edge while it is hovered or holds focus; what is under them fades. */}
            <span className="happy-agent-cloud-account__actions">
                {menu.length > 0 ? (
                    <span {...REORDERING_LIST_STATIC} className="happy-agent-cloud-account__edit">
                        <MenuButton
                            align="end"
                            disabled={account.saving === true}
                            icon="edit"
                            iconSize={12}
                            items={menu}
                            label={`Edit ${name}`}
                            onSelect={(id) => {
                                if (id === POOL_ITEM)
                                    props.section.onAccountEnabledChange?.(
                                        account.id,
                                        !account.enabled,
                                    );
                                else props.section.onAccountMenuSelect?.(account.id, id);
                            }}
                            size="small"
                            variant="ghost"
                        />
                    </span>
                ) : null}
                {props.reorderable ? (
                    // Two of the grabber's three-dot columns, a row apart: four rows of two.
                    <span
                        aria-hidden="true"
                        className="happy-agent-cloud-account__drag"
                        data-happy-desktop-ui="happy-agent-cloud-account-drag"
                    >
                        <Octicon name="grabber" size={16} />
                        <Octicon name="grabber" size={16} />
                    </span>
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
    props: HappyAgentCloudSection,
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
