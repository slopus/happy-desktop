import type { HappyAgentPluginImage } from "happy-desktop-state";
import { formatPercent, t } from "happy-desktop-i18n";
import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { ContextMenu } from "../../ContextMenu";
import { IconTile, type IconTileProps } from "../../IconTile";
import {
    localClockTime,
    localDaysFrom,
    localDayTime,
    localShortDate,
    type LocalTimeZone,
} from "../../localTime";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PoolDial } from "../../PoolDial";
import { PluginMark } from "../plugins/pluginPresentation";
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

/** The resets an account has banked at its vendor. */
export interface HappyAgentCloudAccountResets {
    readonly available: number;
    /** When the first of them is lost unused; null where the vendor did not say. */
    readonly expiresAt: number | null;
}

export interface HappyAgentCloudAccount {
    readonly id: string;
    readonly label: string;
    /** Its address at the vendor, said under its name where the name does not already say it. */
    readonly email?: string;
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
    /** Absent where the vendor has none, or they were never read. */
    readonly resets?: HappyAgentCloudAccountResets;
    /** Whether the reader may use one of its resets now. */
    readonly canReset?: boolean;
}

/** One vendor's accounts in a group: a table of their own, with that vendor's windows. */
export interface HappyAgentCloudSection {
    readonly id: string;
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
    /** Another member's own: how much of it is used is not shown, and the rows say so. */
    readonly usagePrivate?: boolean;
    /** Why no accounts are listed, such as only managers seeing the team's. */
    readonly accountsHidden?: string;
    /** A plugin-backed provider has team models in place of credentials. */
    readonly plugin?: {
        readonly models: readonly string[];
        /** The plugin's picture, in place of the section's tile; the tile where it has none. */
        readonly image?: HappyAgentPluginImage | null;
        readonly onManage?: () => void;
    };
    /** One account's actions, in the menu its row's edit button opens. */
    readonly accountMenu?: (accountId: string) => readonly MenuItem[];
    onAccountMenuSelect?: (accountId: string, id: string) => void;
    /** Pauses an account or takes it back into the pool; absent where the reader may not. */
    onAccountEnabledChange?: (accountId: string, enabled: boolean) => void;
    /** Asks to use one of an account's resets, where its `canReset` says the reader may. */
    onAccountReset?: (accountId: string) => void;
    /**
     * Keeps the accounts in a new order, dragged into it; absent where they
     * may not be reordered. The order is the list's alone, not which is used first.
     */
    onAccountsOrder?: (accountIds: readonly string[]) => void;
    /**
     * The other group an account may be moved to from its row's right-click
     * menu: the team's, or the reader's own. Absent where none may be moved.
     */
    readonly moveTo?: "team" | "private";
    /** Whether this one account may be moved to `moveTo`; every one where absent. */
    readonly accountMovable?: (accountId: string) => boolean;
    onAccountMove?: (accountId: string) => void;
}

export interface HappyAgentCloudAccountsProps {
    readonly id: string;
    readonly name: string;
    readonly tile: IconTileProps;
    /** Whose it is and what it holds, already worded: "Team pool · 7 accounts". */
    readonly meta: string;
    /** Now, in milliseconds: every reset is told from it. */
    readonly now: number;
    /** Its accounts, one table per vendor. */
    readonly sections: readonly HappyAgentCloudSection[];
    /** Said where it holds no account yet, beside the button that adds one. */
    readonly empty?: string;
    /** Adds an account to this group; absent where the reader may not. */
    onAccountAdd?: () => void;
    /** Whose clock resets are told on; the viewer's own when absent. */
    readonly zone?: LocalTimeZone;
}

/** The pool's accounts and windows in one line: "3 accounts · 5 hours 30% · Week 41%". */
export function happyAgentCloudPoolDetail(pool: HappyAgentCloudPool): string {
    const words = t().settingsAccess.cloudAccounts;
    return [
        words.accounts({ count: pool.accounts }),
        ...pool.windows.map((window) =>
            words.windowUsed({ window: window.id, percent: percent(window.utilization) }),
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
    const words = t().settingsAccess.cloudAccounts;
    return {
        left: lefts.length > 0 ? Math.min(...lefts.map((entry) => entry.left)) : 100,
        detail: [
            words.accounts({ count: pool.accounts }),
            ...lefts.map((entry) =>
                words.columnLeft({ window: entry.id, percent: percent(entry.left) }),
            ),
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

function columnLabel(id: HappyAgentCloudWindowId): string {
    return t().settingsAccess.cloudAccounts.column({ window: id });
}

function authLabel(auth: HappyAgentCloudAccountAuth): string {
    return t().settingsAccess.cloudAccounts.auth({ auth });
}

/** Every row is this tall, one line under another, so a dragged row's slot is known. */
const ROW_HEIGHT = 44;

/**
 * One group of Happy Cloud accounts, read inline in Settings: the team's
 * pool or someone's own. Its header says whose it is and, in a dial per
 * vendor marked with its logo, what that vendor's tightest window has left,
 * as its Average row reads it. Under it one table per vendor:
 * a row per account with its name and how it signs in, then what is left of
 * each quota window and when that resets, under the vendor's average. Every
 * account is listed. A hovered row shows an edit button with the account's
 * actions and, where the order may be changed, a drag handle at its very
 * right edge; what they cover fades. Every table keeps room for three
 * windows, so Weekly and Session line up from table to table.
 */
export function HappyAgentCloudAccounts(props: HappyAgentCloudAccountsProps) {
    const sections = props.sections.filter(
        (section) =>
            section.accounts.length > 0 ||
            section.accountsHidden !== undefined ||
            section.plugin !== undefined,
    );
    return (
        <section
            className="happy-agent-cloud-accounts"
            data-happy-agent-cloud-group={props.id}
            data-happy-desktop-ui="happy-agent-cloud-accounts"
        >
            {/* The group's mark, each vendor's dial, then whose it is. */}
            <Box className="happy-agent-cloud-accounts__header">
                <IconTile {...props.tile} />
                {sections.flatMap((section) => {
                    // A vendor with no window read yet has no dial: it would read as full.
                    if (section.pool === null || section.pool.windows.length === 0) return [];
                    const { left } = happyAgentCloudPoolSummary(section.pool);
                    const label = t().settingsAccess.cloudAccounts.dialLeft({
                        name: section.name,
                        percent: percent(left),
                    });
                    return [
                        <Tooltip
                            className="happy-agent-cloud-accounts__dial-tip"
                            key={section.id}
                            label={label}
                        >
                            <span
                                className="happy-agent-cloud-accounts__dial"
                                data-happy-desktop-ui="happy-agent-cloud-accounts-dial"
                            >
                                <PoolDial
                                    label={label}
                                    measure="left"
                                    size="summary"
                                    value={left}
                                />
                                <IconTile
                                    {...section.tile}
                                    className="happy-agent-cloud-accounts__dial-mark"
                                    size="small"
                                />
                            </span>
                        </Tooltip>,
                    ];
                })}
                <span className="happy-agent-provider-list__text">
                    <span className="happy-agent-cloud-accounts__name">{props.name}</span>
                    <span className="happy-agent-provider-list__line">
                        <span className="happy-agent-provider-list__line-text">{props.meta}</span>
                    </span>
                </span>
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
                        <span>{props.empty ?? t().settingsAccess.cloudAccounts.empty}</span>
                        {props.onAccountAdd ? (
                            <Button
                                aria-label={t().settingsAccess.accountAdd.title}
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
                            now={props.now}
                            section={section}
                            zone={props.zone}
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
                        <span>{t().settingsAccess.accountAdd.title}</span>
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
    // Resets take a column after the windows. It keeps its place once the last is used.
    const resetsKnown = section.accounts.some((account) => account.resets !== undefined);
    const resetsShown = section.accounts.some((account) => (account.resets?.available ?? 0) > 0);
    const tracks = section.columns.length + (resetsKnown ? 1 : 0);
    return (
        <Box
            className="happy-agent-cloud-section"
            data-happy-desktop-ui="happy-agent-cloud-section"
            data-quota={tracks === 0 ? "none" : undefined}
            style={
                {
                    "--happy-agent-cloud-quota-columns": section.columns.length,
                    "--happy-agent-cloud-columns": tracks,
                } as CSSProperties
            }
        >
            <span className="happy-agent-cloud-section__head">
                {section.plugin?.image ? (
                    <PluginMark image={section.plugin.image} size="badge" />
                ) : (
                    <IconTile {...section.tile} size="small" />
                )}
                <span className="happy-agent-cloud-section__name">{section.name}</span>
            </span>
            {section.plugin ? (
                <div className="happy-agent-cloud-accounts__empty">
                    <span>
                        {t().settingsAccess.cloudAccounts.pluginModels({
                            models: section.plugin.models.join(" · "),
                        })}
                    </span>
                    {section.plugin.onManage ? (
                        <Button size="small" variant="secondary" onClick={section.plugin.onManage}>
                            {t().settingsAccess.cloudAccounts.manageModels}
                        </Button>
                    ) : null}
                </div>
            ) : section.accountsHidden !== undefined ? (
                <span className="happy-agent-cloud-accounts__note">{section.accountsHidden}</span>
            ) : (
                <>
                    <TableHead columns={section.columns} resets={resetsShown} />
                    {pool ? (
                        <AverageRow columns={section.columns} pool={pool} tiled={tiled} />
                    ) : null}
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
                                reorderable={reorder !== undefined}
                                section={section}
                                tiled={tiled}
                                zone={props.zone}
                            />
                        )}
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
                </>
            )}
        </Box>
    );
}

/** The table's column names: the account, each quota window, and resets where any are banked. */
function TableHead(props: {
    readonly columns: readonly HappyAgentCloudWindowId[];
    readonly resets: boolean;
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-agent-cloud-table-head"
            data-happy-desktop-ui="happy-agent-cloud-table-head"
        >
            <span className="happy-agent-cloud-table-head__account">
                {t().settingsAccess.cloudAccounts.account}
            </span>
            {props.columns.map((id) => (
                <span className="happy-agent-cloud-table-head__window" key={id}>
                    {columnLabel(id)}
                </span>
            ))}
            {props.resets ? (
                <span className="happy-agent-cloud-table-head__window">
                    {t().settingsAccess.cloudAccounts.resetsColumn}
                </span>
            ) : null}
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
                    <span className="happy-agent-cloud-account__name">
                        {t().settingsAccess.cloudAccounts.average}
                    </span>
                    <span className="happy-agent-cloud-account__sub">
                        {t().settingsAccess.cloudAccounts.mean({ count: pool.accounts })}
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
                        t().settingsAccess.cloudAccounts.resetting
                    ) : (
                        <>
                            <span className="happy-agent-cloud-quota__reset-word">
                                {`${t().settingsAccess.cloudAccounts.resets} `}
                            </span>
                            {resetTime(window.resetsAt, props.now, props.zone)}
                        </>
                    )}
                </span>
            )}
        </span>
    );
}

/** A window's reset: its weekday and time within the week, its date where a weekday would mislead. */
function resetTime(at: number, now: number, zone: LocalTimeZone | undefined): string {
    return localDaysFrom(now, at, zone) >= 7
        ? localShortDate(at, now, zone)
        : localDayTime(at, now, zone);
}

/** A date this near says itself without its year, even over New Year. */
const YEAR_UNSAID_MS = 180 * 24 * 3_600_000;

/** When a banked reset is lost: "expires Jan 12", with its year only where it is far off. */
export function happyAgentCloudResetExpiry(
    at: number,
    now: number,
    zone: LocalTimeZone | undefined,
): string {
    const near = Math.abs(at - now) < YEAR_UNSAID_MS;
    return t().settingsAccess.cloudAccounts.resetExpires({
        date: localShortDate(at, near ? at : now, zone),
    });
}

/** "1 reset available · expires Jan 12": the first to expire, where the vendor said when. */
function resetsNote(
    resets: HappyAgentCloudAccountResets,
    now: number,
    zone: LocalTimeZone | undefined,
): string {
    const words = t().settingsAccess.cloudAccounts;
    return [
        words.resetsNote({ count: resets.available }),
        ...(resets.expiresAt === null
            ? []
            : [happyAgentCloudResetExpiry(resets.expiresAt, now, zone)]),
    ].join(" · ");
}

/** The resets an account has banked and when the first is lost, whole in a tooltip. */
function ResetsCell(props: {
    readonly resets: HappyAgentCloudAccountResets;
    readonly now: number;
    readonly zone: LocalTimeZone | undefined;
}) {
    const { resets, now, zone } = props;
    const words = t().settingsAccess.cloudAccounts;
    return (
        <Tooltip
            align="end"
            className="happy-agent-cloud-resets"
            label={resetsNote(resets, now, zone)}
        >
            <span
                className="happy-agent-cloud-quota"
                data-happy-desktop-ui="happy-agent-cloud-resets"
            >
                <span className="happy-agent-cloud-quota__left">
                    {words.resetsAvailable({ count: resets.available })}
                </span>
                {resets.expiresAt === null ? null : (
                    <span className="happy-agent-cloud-quota__reset">
                        {happyAgentCloudResetExpiry(resets.expiresAt, now, zone)}
                    </span>
                )}
            </span>
        </Tooltip>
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
    const name = happyAgentCloudAccountName(account.label, props.section.name);
    const email = happyAgentCloudAccountEmail(name, account.email);
    const note = rowNote(account, props.section.usagePrivate === true);
    const resets = account.resets && account.resets.available > 0 ? account.resets : undefined;
    const { onAccountReset } = props.section;
    const sub = subWords(account, email, zone);
    const auth = authLabel(account.auth);
    const menu = accountMenu(account, props.section);
    const columns = props.columns;
    // Where the row was right-clicked, while its move menu is open.
    const [pointer, setPointer] = useState<{ readonly x: number; readonly y: number }>();
    const { moveTo, onAccountMove } = props.section;
    const movable =
        moveTo !== undefined &&
        onAccountMove !== undefined &&
        (props.section.accountMovable?.(account.id) ?? true) &&
        account.saving !== true;
    return (
        <div
            aria-label={[
                name,
                ...(email === undefined ? [] : [email]),
                rowSummary(account, props.columns, note),
                ...(resets ? [resetsNote(resets, now, zone)] : []),
                auth,
            ].join(", ")}
            className="happy-agent-cloud-account__row"
            data-happy-desktop-ui="happy-agent-cloud-account"
            data-menu-open={pointer ? "" : undefined}
            data-paused={note?.tone === "off" ? "" : undefined}
            onContextMenu={
                movable
                    ? (event: MouseEvent<HTMLDivElement>) => {
                          event.preventDefault();
                          setPointer({ x: event.clientX, y: event.clientY });
                      }
                    : undefined
            }
            role="group"
        >
            {pointer && movable ? (
                <ContextMenu
                    data-testid="happy-agent-cloud-account-move-menu"
                    items={[
                        {
                            kind: "item",
                            id: "move",
                            label: t().settingsAccess.secretEdit.move({
                                owner: moveTo === "team" ? "team" : "me",
                            }),
                        },
                    ]}
                    onClose={() => setPointer(undefined)}
                    onSelect={() => {
                        setPointer(undefined);
                        onAccountMove(account.id);
                    }}
                    x={pointer.x}
                    y={pointer.y}
                />
            ) : null}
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
                            >
                                {sub}
                            </span>
                        </Tooltip>
                    ) : (
                        <ClippedText
                            className="happy-agent-cloud-account__sub"
                            part="happy-agent-cloud-account-sub"
                            text={sub}
                        />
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
            {resets ? <ResetsCell now={now} resets={resets} zone={zone} /> : null}
            {/* Over the row's right edge while it is hovered or holds focus; what is under them fades. */}
            <span className="happy-agent-cloud-account__actions">
                {account.canReset === true && onAccountReset ? (
                    <span {...REORDERING_LIST_STATIC} className="happy-agent-cloud-account__edit">
                        <Button
                            aria-label={t().settingsAccess.cloudAccounts.useResetNamed({ name })}
                            disabled={account.saving === true}
                            onClick={() => onAccountReset(account.id)}
                            size="small"
                            variant="secondary"
                        >
                            {t().settingsAccess.cloudAccounts.useReset}
                        </Button>
                    </span>
                ) : null}
                {menu.length > 0 ? (
                    <span {...REORDERING_LIST_STATIC} className="happy-agent-cloud-account__edit">
                        <MenuButton
                            align="end"
                            disabled={account.saving === true}
                            icon="edit"
                            iconSize={12}
                            items={menu}
                            label={t().settingsAccess.cloudAccounts.editNamed({ name })}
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
    const words = t().settingsAccess.cloudAccounts;
    const pool: MenuItem = account.enabled
        ? { kind: "item", id: POOL_ITEM, label: words.pause, icon: "pause" }
        : { kind: "item", id: POOL_ITEM, label: words.resume, icon: "play" };
    return own.length > 0 ? [pool, { kind: "separator" }, ...own] : [pool];
}

function AccountName(props: { readonly name: string }) {
    return <ClippedText className="happy-agent-cloud-account__name" text={props.name} />;
}

/**
 * One line of an account's own words, ending in an ellipsis only where its
 * column is truly too narrow, and then whole in a tooltip.
 */
function ClippedText(props: {
    readonly className: string;
    readonly text: string;
    readonly part?: string;
}) {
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
            label={props.text}
        >
            <span
                className={props.className}
                data-happy-desktop-ui={props.part}
                key={props.text}
                ref={measure}
            >
                {props.text}
            </span>
        </Tooltip>
    );
}

/**
 * The name without its provider's: "Claude Code Kirill" under Claude Code
 * reads "Kirill". A name that is only the provider's stays whole.
 */
export function happyAgentCloudAccountName(label: string, provider: string): string {
    if (!label.toLowerCase().startsWith(`${provider.toLowerCase()} `)) return label;
    const rest = label
        .slice(provider.length)
        .replace(/^[\s\-–—·:]+/u, "")
        .trim();
    return rest.length > 0 ? rest : label;
}

/** The account's address, only where its name does not already say it. */
export function happyAgentCloudAccountEmail(
    name: string,
    email: string | undefined,
): string | undefined {
    return email === undefined || name.toLowerCase().includes(email.toLowerCase())
        ? undefined
        : email;
}

/**
 * What stands in for the quota columns where there is nothing to read:
 * signed out, paused, billed per use, another member's own, or not read yet.
 */
function rowNote(
    account: HappyAgentCloudAccount,
    usagePrivate: boolean,
): { readonly tone: "critical" | "off" | "muted"; readonly text: string } | undefined {
    const words = t().settingsAccess.cloudAccounts;
    if (account.state === "invalid") return { tone: "critical", text: words.signedOut };
    if (!account.enabled || account.state === "disabled")
        return { tone: "off", text: words.paused };
    if (account.windows.length > 0 && !usagePrivate) return undefined;
    if (account.auth === "apiKey" || account.auth === "awsKeys")
        return { tone: "muted", text: words.noQuota };
    return { tone: "muted", text: usagePrivate ? words.usagePrivate : words.noUsage };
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
                      t().settingsAccess.cloudAccounts.columnLeft({
                          window: id,
                          percent: percent(100 - usagePercentClamp(window.utilization)),
                      }),
                  ]
                : [];
        })
        .join(", ");
}

/**
 * Under its name: its address where the name is another, the plan, how it
 * signs in and what it is doing — "Max · Sign-in · Resting until 3:10 PM".
 * Every account has the second line.
 */
function subWords(
    account: HappyAgentCloudAccount,
    email: string | undefined,
    zone: LocalTimeZone | undefined,
): string {
    const words = t().settingsAccess.cloudAccounts;
    const resting =
        account.state === "cooling" && account.enabled
            ? account.coolingUntil === undefined
                ? words.resting
                : words.restingUntil({ time: localClockTime(account.coolingUntil, zone) })
            : undefined;
    return [email, account.plan, authLabel(account.auth), resting]
        .filter((part): part is string => part !== undefined && part !== "")
        .join(" · ");
}

function percent(value: number): string {
    return formatPercent(Math.round(value) / 100);
}
