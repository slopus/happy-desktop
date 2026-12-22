import {
    HAPPY_AGENT_PROVIDER_GROUP_KINDS,
    happyAgentChiefOfStaffRequestText,
    happyAgentCloudOperatorProvider,
    happyAgentModelUsesTop,
    happyAgentServiceName,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentCloudCredential,
    type HappyAgentCloudProvidersSnapshot,
    type HappyAgentCloudProvidersStore,
    type HappyAgentCloudUsageAccount,
    type HappyAgentCloudUsageSnapshot,
    type HappyAgentCloudUsageStore,
    type HappyAgentCloudUsageWindowId,
    type HappyAgentMenusSnapshot,
    type HappyAgentModelOption,
    type HappyAgentModelSelection,
    type HappyAgentModelUsesDocument,
    type HappyAgentProviderUsageReading,
    type HappyAgentProviderUsageSnapshot,
    type HappyAgentProviderUsageStore,
    type HappyAgentProviderUsageWindow,
    type HappyAgentSessionId,
    type HappyAgentThinkingLevel,
} from "happy-desktop-state";
import type {
    ComposerModelAccount,
    ComposerModelAccountLimit,
    ComposerModelAccountNotice,
    ComposerModelAccountUsage,
    ComposerModelChoice,
    ComposerModelControlProps,
    ComposerModelPoolMember,
    ComposerModelService,
    ComposerModelServicePool,
    ComposerModelUsage,
    ComposerModelUsageWatch,
    ComposerModelUsageWindow,
} from "./ComposerModelControl";
import {
    happyAgentCloudAccountKind,
    happyAgentCloudAccountName,
} from "./happyAgentCloudAccountName";
import { localDayTime } from "./localTime";
import { happyAgentCloudPoolDetail } from "./pages/settings/HappyAgentCloudAccounts";
import { formatPercent, t } from "happy-desktop-i18n";

/**
 * The picker section a provider's model is listed in. A server that groups its
 * providers, as Happy Cloud does, decides every section, and a provider it puts
 * in no group is a section of its own. Happy Agent groups none, so its accounts
 * are listed by service: every `claude` account under Claude.
 */
function sectionOf(option: HappyAgentModelOption, grouped: boolean): string {
    if (option.group) return option.group.id;
    return grouped ? option.providerId : option.providerType;
}

/** What a section is titled: its server group's name, its provider's, or its service's. */
function sectionLabelOf(option: HappyAgentModelOption, grouped: boolean): string {
    if (option.group) return option.group.name;
    return grouped
        ? (option.providerName ?? option.providerId)
        : happyAgentServiceName(option.providerType);
}

function choiceOf(option: HappyAgentModelOption): ComposerModelChoice {
    return {
        id: option.modelId,
        label: option.name,
        efforts: option.efforts.map((effort) => ({
            id: effort.level,
            label: effort.label,
            ...(effort.level === "xhigh"
                ? { shortLabel: t().conversation.modelControl.effortExtra }
                : {}),
        })),
        effort: option.rememberedEffort ?? option.defaultEffort,
        ...(option.ultrafast ? { ultrafast: true } : {}),
        disabled: option.disabled,
    };
}

/**
 * The notice beside the pill for a selection whose account is not an ordinary
 * choice. An unavailable one carries the exact request it would hand the
 * Chief of Staff, so the reader sees it before asking.
 */
function accountNoticeOf(
    menus: HappyAgentMenusSnapshot,
    sessionId: HappyAgentSessionId | undefined,
    ask: ((request: HappyAgentChiefOfStaffRequest) => Promise<void>) | undefined,
): ComposerModelAccountNotice | undefined {
    if (menus.currentAccount === "hidden") return { kind: "hidden" };
    if (
        menus.currentAccount === "missing" &&
        happyAgentCloudOperatorProvider(menus.currentProviderId)
    )
        return {
            kind: "retired",
            explanation: t().conversation.modelControl.retiredExplanation,
        };
    if (menus.currentAccount === "available" || ask === undefined) return undefined;
    const request: HappyAgentChiefOfStaffRequest = {
        kind: "accountUnavailable",
        providerId: menus.currentProviderId,
        modelId: menus.currentModelId,
        reason: menus.currentAccount,
        ...(sessionId === undefined ? {} : { sessionId }),
    };
    const accountName = menus.currentOption?.providerName ?? menus.currentProviderId;
    return {
        kind: "unavailable",
        explanation:
            menus.currentAccount === "disabled"
                ? t().conversation.modelControl.disabledExplanation({ name: accountName })
                : t().conversation.modelControl.missingExplanation({ name: accountName }),
        request: happyAgentChiefOfStaffRequestText(request),
        onAsk: () => ask(request),
    };
}

/** Manage accounts opens settings where it can, else asks the Chief of Staff. */
function accountsManageOf(
    settingsOpen: (() => void) | undefined,
    ask: ((request: HappyAgentChiefOfStaffRequest) => Promise<void>) | undefined,
): Pick<ComposerModelControlProps, "onAccountsManage"> {
    if (settingsOpen) return { onAccountsManage: async () => settingsOpen() };
    if (ask) return { onAccountsManage: () => ask({ kind: "accountsManage" }) };
    return {};
}

/** A cloud chat's account, as the model picker shows and moves it. */
export interface HappyAgentComposerModelCloudAccount {
    /** The credential the chat is on, or asked to move to; absent until it has one. */
    readonly member?: string | undefined;
    /** Moves the chat to `member` of the connection `pool`, or withdraws the move when absent. */
    readonly onSelect: (pool: string, member: string | undefined) => void;
}

/**
 * Maps a session menu snapshot into props for the shared composer model pill.
 *
 * Each server group is a section titled as the server names it; its
 * providers are the section's accounts, and their models are named as the
 * server names them. From a server that groups none, each service is a
 * section and its providers are its accounts. A hidden provider is not
 * listed, but a selection on it stays, named beside a grey notice; one that
 * is switched off or gone gets a red notice that can ask the Chief of Staff
 * for help. A pool lists the accounts it routes through under it, hidden ones
 * included.
 */
export function happyAgentComposerModelControlProps(
    menus: HappyAgentMenusSnapshot,
    handlers: {
        readonly onModelChange: (selection: HappyAgentModelSelection) => void;
        readonly onEffortChange: (effort?: HappyAgentThinkingLevel) => void;
        readonly disabled?: boolean;
        readonly usageWatch?: ComposerModelUsageWatch;
        /** The conversation the pill belongs to; absent before it is started. */
        readonly sessionId?: HappyAgentSessionId;
        /** Adds a request to the Chief of Staff's draft and opens it. Nothing is sent. */
        readonly onChiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
        /**
         * Opens the Inference settings, where accounts are added and changed.
         * Without it, Manage accounts asks the Chief of Staff instead.
         */
        readonly onAccountsManage?: () => void;
        /**
         * The Happy Cloud account the chat is on, and moving it to another of
         * its provider's accounts. Absent, a provider's accounts are listed for
         * their usage alone.
         */
        readonly cloudAccount?: HappyAgentComposerModelCloudAccount | undefined;
        /** The Chief of Staff bot's live name, while this Happy Agent lists one. */
        readonly chiefOfStaffName?: string;
        /** What this client has sent with, for the menu's quick picks. */
        readonly uses?: HappyAgentModelUsesDocument;
    },
): ComposerModelControlProps {
    // One section per server group: a vendor's subscriptions, pooled; a
    // vendor's keys; one endpoint; one plugin. Subscriptions come first, then
    // keys, then plugins, each kind in the server's order. A provider the
    // server puts in no group is a section of its own, after them. Happy
    // Cloud groups every provider but its retired operator ones; Happy Agent
    // groups none, so there each service is a section, in catalog order.
    const grouped = menus.modelOptions.some(
        (option) =>
            option.group !== undefined || happyAgentCloudOperatorProvider(option.providerId),
    );
    const sections = new Map<
        string,
        ComposerModelService & { accounts: ComposerModelAccount[]; rank: number }
    >();
    const byProvider = new Map<string, ComposerModelAccount>();
    for (const option of menus.modelOptions) {
        const sectionId = sectionOf(option, grouped);
        let section = sections.get(sectionId);
        if (section === undefined) {
            const group = option.group;
            section = {
                id: sectionId,
                label: sectionLabelOf(option, grouped),
                omitSoleAccountName: true,
                account: option.providerId,
                accounts: [],
                rank: group
                    ? HAPPY_AGENT_PROVIDER_GROUP_KINDS.indexOf(group.kind)
                    : HAPPY_AGENT_PROVIDER_GROUP_KINDS.length,
            };
            sections.set(sectionId, section);
        }
        let account = byProvider.get(option.providerId);
        if (account === undefined) {
            account = {
                id: option.providerId,
                label: option.providerName ?? option.providerId,
                models: [],
                ...(option.poolMembers === undefined
                    ? {}
                    : {
                          members: option.poolMembers.map((member) => ({
                              id: member.providerId,
                              label: member.providerName ?? member.providerId,
                          })),
                      }),
            };
            byProvider.set(option.providerId, account);
            section.accounts.push(account);
        }
        if (option.providerId === menus.currentProviderId) section.account = option.providerId;
        account.models = [...account.models, choiceOf(option)];
    }
    const services: ComposerModelService[] = [...sections.values()]
        .sort((left, right) => left.rank - right.rank)
        .map(({ rank: _rank, ...service }) => service);
    /* A section's models in the server's order; one model served by several
     * of its accounts takes a single place. */
    const sectionModels = new Map<string, string[]>();
    for (const option of menus.modelOptions) {
        const models = sectionModels.get(sectionOf(option, grouped)) ?? [];
        if (!models.includes(option.modelId)) models.push(option.modelId);
        sectionModels.set(sectionOf(option, grouped), models);
    }
    const listed = menus.modelOptions.some(
        (option) =>
            option.providerId === menus.currentProviderId &&
            option.modelId === menus.currentModelId,
    );
    const current = menus.currentOption;
    // On Happy Agent, a selection on a model its account no longer offers has
    // no option of its own; it still sits in the service that lists its account.
    const currentListing =
        current ??
        (grouped
            ? undefined
            : menus.modelOptions.find((option) => option.providerId === menus.currentProviderId));
    const accountNotice = accountNoticeOf(menus, handlers.sessionId, handlers.onChiefOfStaffAsk);
    const ask = handlers.onChiefOfStaffAsk;
    const optionOf = (providerId: string, modelId: string) =>
        menus.modelOptions.find(
            (option) =>
                option.providerId === providerId && option.modelId === modelId && !option.disabled,
        );
    const quickPicks =
        handlers.uses === undefined
            ? []
            : happyAgentModelUsesTop(handlers.uses, (use) => {
                  const option = optionOf(use.providerId, use.modelId);
                  if (option === undefined) return undefined;
                  const effort = option.efforts.findIndex(
                      (candidate) => candidate.level === use.effort,
                  );
                  if (option.efforts.length === 0 ? use.effort !== undefined : effort < 0)
                      return undefined;
                  const family = sectionOf(option, grouped);
                  return {
                      family,
                      model: sectionModels.get(family)?.indexOf(option.modelId) ?? 0,
                      effort,
                      account: menus.modelOptions.indexOf(option),
                  };
              }).flatMap((use) => {
                  const option = optionOf(use.providerId, use.modelId);
                  return option === undefined
                      ? []
                      : [
                            {
                                service: sectionOf(option, grouped),
                                account: use.providerId,
                                model: use.modelId,
                                ...(use.effort === undefined ? {} : { effort: use.effort }),
                            },
                        ];
              });
    return {
        disabled: handlers.disabled,
        services,
        ...(quickPicks.length === 0 ? {} : { quickPicks }),
        ...(current === undefined || listed ? {} : { selectionModel: choiceOf(current) }),
        ...(accountNotice === undefined ? {} : { accountNotice }),
        ...(handlers.chiefOfStaffName === undefined
            ? {}
            : { chiefOfStaffName: handlers.chiefOfStaffName }),
        ...accountsManageOf(handlers.onAccountsManage, ask),
        selection: {
            service: currentListing ? sectionOf(currentListing, grouped) : menus.currentProviderId,
            account: menus.currentProviderId,
            model: menus.currentModelId,
            effort: menus.currentEffort ?? current?.defaultEffort,
            ...(handlers.cloudAccount?.member === undefined
                ? {}
                : { member: handlers.cloudAccount.member }),
        },
        ...(handlers.cloudAccount ? { onMemberSelect: handlers.cloudAccount.onSelect } : {}),
        usageWatch: handlers.usageWatch,
        onSelect: (selection) => {
            const effort = [...menus.modelOptions, ...(current === undefined ? [] : [current])]
                .find(
                    (option) =>
                        option.providerId === selection.account &&
                        option.modelId === selection.model,
                )
                ?.efforts.find((candidate) => candidate.level === selection.effort)?.level;
            if (
                selection.account === menus.currentProviderId &&
                selection.model === menus.currentModelId
            )
                handlers.onEffortChange(effort);
            else
                handlers.onModelChange({
                    providerId: selection.account,
                    modelId: selection.model,
                    ...(effort !== undefined ? { effort } : {}),
                });
        },
    };
}

/**
 * A reported window, its reset told in the viewer's local time. One whose reset
 * has passed is lapsed: what it says was spent belongs to the window before,
 * and it holds nothing back until a new reading says so.
 */
function usageWindow(
    label: string,
    window: HappyAgentProviderUsageWindow | undefined,
    blocking: readonly HappyAgentProviderUsageWindow[],
    now: number,
): ComposerModelUsageWindow | undefined {
    if (window === undefined) return undefined;
    const lapsed = window.resetsAt !== undefined && window.resetsAt <= now;
    return {
        label,
        usedPercent: window.usedPercent,
        ...(window.resetsAt === undefined
            ? {}
            : { resets: windowResets(lapsed, localDayTime(window.resetsAt, now)) }),
        ...(window.capturedAt === undefined ? {} : { capturedAt: window.capturedAt }),
        ...(lapsed ? { lapsed: true } : blocking.includes(window) ? { blocking: true } : {}),
    };
}

/**
 * The windows holding a spent account back: every one that is full, since the
 * account stays blocked until each has started over. An account the vendor
 * blocked with no full window waits on its fullest one.
 */
function blockingWindows(reading: HappyAgentProviderUsageReading) {
    if (reading.exhausted !== true) return [];
    const windows = [reading.fiveHour, reading.weekly, reading.monthly].filter(
        (window): window is HappyAgentProviderUsageWindow => window !== undefined,
    );
    const full = windows.filter((window) => window.usedPercent >= 100);
    return full.length > 0
        ? full
        : [...windows].sort((left, right) => right.usedPercent - left.usedPercent).slice(0, 1);
}

/**
 * Whether a spent account is still held back. It is blocked until the latest
 * reset among the windows holding it, and stays blocked with no time when the
 * service gave none. Once that reset has passed, only a new reading can say
 * the account is usable again; until one arrives it is unconfirmed, never
 * usable by the clock alone.
 */
function accountLimit(
    reading: HappyAgentProviderUsageReading,
    blocking: readonly HappyAgentProviderUsageWindow[],
    now: number,
): ComposerModelAccountLimit | undefined {
    if (reading.exhausted !== true) return undefined;
    const resets = blocking.flatMap((window) =>
        window.resetsAt === undefined ? [] : [window.resetsAt],
    );
    if (resets.length === 0) return { state: "blocked" };
    const resetsAt = Math.max(...resets);
    return resetsAt > now
        ? { state: "blocked", resets: localDayTime(resetsAt, now) }
        : { state: "unconfirmed", reset: localDayTime(resetsAt, now) };
}

/**
 * Week and session windows and their freshness per provider account. An
 * account with no plan reading is left unknown, unless it is being read or its
 * read failed, which the picker says in place of its windows.
 */
export function happyAgentComposerModelUsageProject(
    snapshot: HappyAgentProviderUsageSnapshot,
    now: number,
): ReadonlyMap<string, ComposerModelAccountUsage> {
    const usage = new Map<string, ComposerModelAccountUsage>();
    for (const entry of snapshot.providers) {
        const reading = entry.usage;
        const hasPlan =
            reading !== undefined &&
            (reading.fiveHour !== undefined ||
                reading.weekly !== undefined ||
                reading.planName !== undefined);
        // A daemon before protocol 29 says when its reading was taken, not
        // when the account was last read; that is the closest it can tell.
        const updatedAt = entry.refreshedAt ?? (hasPlan ? reading.capturedAt : undefined);
        // Before protocol 29 the daemon's own failed read is the only failure there is.
        const refreshError = entry.refreshError ?? entry.error;
        const signedOut = entry.signIn === "signed_out";
        if (!hasPlan && !entry.refreshing && refreshError === undefined && !signedOut) continue;
        const blocking = hasPlan ? blockingWindows(reading) : [];
        const words = t().conversation.modelControl;
        const week = hasPlan ? usageWindow(words.week, reading.weekly, blocking, now) : undefined;
        const session = hasPlan
            ? usageWindow(words.session, reading.fiveHour, blocking, now)
            : undefined;
        const limit = hasPlan ? accountLimit(reading, blocking, now) : undefined;
        usage.set(entry.providerId, {
            ...(week === undefined ? {} : { week }),
            ...(session === undefined ? {} : { session }),
            ...(updatedAt === undefined ? {} : { updatedAt }),
            ...(entry.refreshing ? { refreshing: true } : {}),
            ...(refreshError === undefined ? {} : { refreshError }),
            ...(signedOut ? { signedOut: true } : {}),
            ...(limit === undefined ? {} : { limit }),
            ...(entry.retryAt !== undefined && entry.retryAt > now
                ? { retryAt: entry.retryAt }
                : {}),
        });
    }
    return usage;
}

/** What the picker knows of Happy Cloud's providers: their pools, and every account in them. */
export interface HappyAgentComposerModelCloudUsage {
    /** Each pooled account by credential ID, and each provider's pool average by its own ID. */
    readonly accounts: ReadonlyMap<string, ComposerModelAccountUsage>;
    /** Each provider's pool for the dial in its header, by the provider's ID. */
    readonly pools: ReadonlyMap<string, ComposerModelServicePool>;
    /** Each provider's accounts in its own order, by the provider's ID. */
    readonly members: ReadonlyMap<string, readonly ComposerModelPoolMember[]>;
}

/** The two windows the picker shows, under the names it gives them everywhere. */
const CLOUD_PICKER_WINDOWS: readonly {
    readonly id: HappyAgentCloudUsageWindowId;
    readonly kind: "week" | "session";
}[] = [
    { id: "weekly", kind: "week" },
    { id: "fiveHour", kind: "session" },
];

/** When a window starts over, or that it already has. */
function windowResets(lapsed: boolean, time: string): string {
    const words = t().conversation.modelControl;
    return lapsed ? words.reset({ time }) : words.resets({ time });
}

/** Whether an account is counted in its pool: on, signed in, and read. */
function cloudCounted(
    credential: HappyAgentCloudCredential,
    read: HappyAgentCloudUsageAccount | undefined,
): read is HappyAgentCloudUsageAccount {
    return read !== undefined && read.active && read.metered && credential.state !== "invalid";
}

/** One credential as the picker lists it under its provider. */
function cloudAccountUsage(
    credential: HappyAgentCloudCredential,
    read: HappyAgentCloudUsageAccount | undefined,
    now: number,
): ComposerModelAccountUsage | undefined {
    const windows: Partial<Record<"week" | "session", ComposerModelUsageWindow>> = {};
    for (const shown of CLOUD_PICKER_WINDOWS) {
        const window = read?.windows.find((candidate) => candidate.id === shown.id);
        if (window === undefined) continue;
        const lapsed = window.resetsAt !== null && window.resetsAt <= now;
        windows[shown.kind] = {
            label: t().conversation.modelControl[shown.kind],
            usedPercent: window.utilization,
            ...(window.resetsAt === null
                ? {}
                : { resets: windowResets(lapsed, localDayTime(window.resetsAt, now)) }),
            ...(lapsed ? { lapsed: true } : {}),
        };
    }
    const signedOut = credential.state === "invalid";
    const paused = !signedOut && (!credential.enabled || credential.state === "disabled");
    const cooling =
        !signedOut &&
        !paused &&
        credential.state === "cooling" &&
        credential.coolingUntil !== null &&
        credential.coolingUntil > now
            ? credential.coolingUntil
            : undefined;
    const billedPerUse = credential.kind === "api_key" || credential.kind === "aws_keys";
    const usage: ComposerModelAccountUsage = {
        ...(billedPerUse ? {} : windows),
        ...(billedPerUse ? { billedPerUse: true } : {}),
        ...(read?.sampledAt == null ? {} : { updatedAt: read.sampledAt }),
        ...(signedOut ? { signedOut: true } : {}),
        ...(paused ? { paused: true } : {}),
        ...(cooling === undefined
            ? {}
            : { limit: { state: "blocked", resets: localDayTime(cooling, now) } }),
    };
    // An account never read has nothing to say: its row keeps its name alone.
    return Object.keys(usage).length === 0 ? undefined : usage;
}

/**
 * Happy Cloud's providers as the picker shows them: every account each one
 * routes through, with its own windows, or that it is signed out or paused;
 * and the pool as a whole, the plain mean of its counted accounts, both on the
 * provider's own row and on the dial in its header. The pool's windows say
 * when the next of its accounts starts over. Every account counts the same.
 */
export function happyAgentComposerModelCloudProject(
    usage: HappyAgentCloudUsageSnapshot,
    providers: HappyAgentCloudProvidersSnapshot,
    now: number,
): HappyAgentComposerModelCloudUsage {
    const accounts = new Map<string, ComposerModelAccountUsage>();
    const pools = new Map<string, ComposerModelServicePool>();
    const members = new Map<string, readonly ComposerModelPoolMember[]>();
    for (const connection of providers.connections) {
        const credentials = connection.credentials ?? [];
        if (credentials.length === 0) continue;
        const reading = usage.readings.get(connection.id)?.usage;
        const reads = new Map(reading?.accounts.map((account) => [account.id, account]));
        members.set(
            connection.id,
            credentials.map((credential) => {
                // "Steve · Max": the account's own name, then its plan or that it is a key.
                const kind = happyAgentCloudAccountKind(
                    credential.kind,
                    reads.get(credential.id)?.plan,
                );
                return {
                    id: credential.id,
                    label:
                        happyAgentCloudAccountName(credential.label, credential.vendor) ??
                        t().conversation.modelControl.unlabeled,
                    ...(kind ? { kind } : {}),
                };
            }),
        );
        for (const credential of credentials) {
            const shown = cloudAccountUsage(credential, reads.get(credential.id), now);
            if (shown) accounts.set(credential.id, shown);
        }
        const pool = reading?.pool;
        if (!pool) continue;
        pools.set(connection.id, {
            value: pool.utilization,
            detail: t().conversation.modelControl.poolDetail({
                percent: formatPercent(pool.utilization / 100),
                detail: happyAgentCloudPoolDetail(pool),
            }),
        });
        const counted = credentials.flatMap((credential) => {
            const read = reads.get(credential.id);
            return cloudCounted(credential, read) ? [read] : [];
        });
        const windows: Partial<Record<"week" | "session", ComposerModelUsageWindow>> = {};
        for (const shown of CLOUD_PICKER_WINDOWS) {
            const window = pool.windows.find((candidate) => candidate.id === shown.id);
            if (window === undefined) continue;
            const next = Math.min(
                ...counted.flatMap((account) =>
                    account.windows.flatMap((candidate) =>
                        candidate.id === shown.id &&
                        candidate.resetsAt !== null &&
                        candidate.resetsAt > now
                            ? [candidate.resetsAt]
                            : [],
                    ),
                ),
            );
            windows[shown.kind] = {
                label: t().conversation.modelControl[shown.kind],
                usedPercent: window.utilization,
                ...(Number.isFinite(next)
                    ? {
                          resets: t().conversation.modelControl.nextReset({
                              time: localDayTime(next, now),
                          }),
                      }
                    : {}),
            };
        }
        accounts.set(connection.id, {
            ...windows,
            ...(reading.sampledAt === null ? {} : { updatedAt: reading.sampledAt }),
        });
    }
    return { accounts, pools, members };
}

/** Happy Cloud's usage and the providers whose credentials it is read for. */
export interface HappyAgentComposerModelCloudFeed {
    readonly usage: HappyAgentCloudUsageStore;
    readonly providers: Pick<HappyAgentCloudProvidersStore, "get" | "connectionsSubscribe">;
}

/**
 * Ages and passed resets are told again this often while the picker is
 * mounted, so "3 min ago" keeps counting and a reset that passes is seen.
 */
const USAGE_AGE_TICK_MS = 15_000;

/**
 * Feeds the picker's accounts, and a failure card's switch, from the
 * provider-usage store. `get` projects the reading the store already holds,
 * so a surface's first frame shows it without waiting on a subscription; one
 * projection is shared by every reader of the watch and told again only when
 * the store's reading changes or the clock moves on. A subscriber is held for
 * as long as it is mounted, so the closed pill can warn of a running-out
 * account: the store follows the daemon's account changes, and the watch
 * passes on the refresh requests the picker makes as its menu opens, which
 * on Happy Cloud also have the server read every account from its vendor
 * when that was last done over an hour ago. The
 * picker shows no token counts, so it does not follow them, and the store
 * keeps following across the remount of every conversation opened in turn
 * rather than reading again. On Happy Cloud it follows each provider's pool
 * and the accounts in it too: the dial beside its name, and every account
 * listed under it.
 */
export function happyAgentComposerModelUsageWatch(
    store: HappyAgentProviderUsageStore,
    cloud?: HappyAgentComposerModelCloudFeed,
): ComposerModelUsageWatch {
    /* One entry per subscription, so a listener subscribed twice is released twice. */
    const listeners = new Set<{ readonly listener: (usage: ComposerModelUsage) => void }>();
    let held:
        | {
              readonly snapshot: HappyAgentProviderUsageSnapshot;
              readonly pools: HappyAgentCloudUsageSnapshot | undefined;
              readonly providers: HappyAgentCloudProvidersSnapshot | undefined;
              readonly usage: ComposerModelUsage;
          }
        | undefined;
    let release: (() => void) | undefined;
    const project = (
        snapshot: HappyAgentProviderUsageSnapshot,
        pools: HappyAgentCloudUsageSnapshot | undefined,
        providers: HappyAgentCloudProvidersSnapshot | undefined,
    ): ComposerModelUsage => {
        const now = Date.now();
        const accounts = happyAgentComposerModelUsageProject(snapshot, now);
        const projected =
            pools === undefined || providers === undefined
                ? undefined
                : happyAgentComposerModelCloudProject(pools, providers, now);
        held = {
            snapshot,
            pools,
            providers,
            usage: projected
                ? {
                      // The provider's own reading names the accounts the picker lists on Happy Cloud.
                      accounts: new Map([...accounts, ...projected.accounts]),
                      pools: projected.pools,
                      members: projected.members,
                      now,
                  }
                : { accounts, now },
        };
        return held.usage;
    };
    // A projection a tick old is told again, so a reset that passed while
    // nothing was subscribed is not shown as still ahead.
    const get = (): ComposerModelUsage => {
        const snapshot = store.get();
        const pools = cloud?.usage.get();
        const providers = cloud?.providers.get();
        return held?.snapshot === snapshot &&
            held.pools === pools &&
            held.providers?.connections === providers?.connections &&
            Date.now() - held.usage.now < USAGE_AGE_TICK_MS
            ? held.usage
            : project(snapshot, pools, providers);
    };
    const notify = (usage: ComposerModelUsage) => {
        for (const entry of listeners) entry.listener(usage);
    };
    return {
        get,
        subscribe(listener) {
            const entry = { listener };
            listeners.add(entry);
            if (release === undefined) {
                // What subscribers were last told of, apart from what `get` has
                // projected: a reader may project a new reading before the
                // store gets round to announcing it here.
                let told = store.get();
                let toldPools = cloud?.usage.get();
                let toldProviders = cloud?.providers.get();
                const changed = () => {
                    const snapshot = store.get();
                    const pools = cloud?.usage.get();
                    const providers = cloud?.providers.get();
                    if (snapshot === told && pools === toldPools && providers === toldProviders)
                        return;
                    told = snapshot;
                    toldPools = pools;
                    toldProviders = providers;
                    notify(get());
                };
                const unsubscribe = store.subscribe(changed);
                // Holding the pools' store is what has it read them.
                const unsubscribePools = cloud?.usage.subscribe(changed);
                const unsubscribeProviders = cloud?.providers.connectionsSubscribe(changed);
                // A reset passing is a change of its own, so the clock projects the reading again.
                const timer = setInterval(
                    () => notify(project(store.get(), cloud?.usage.get(), cloud?.providers.get())),
                    USAGE_AGE_TICK_MS,
                );
                release = () => {
                    clearInterval(timer);
                    unsubscribe();
                    unsubscribePools?.();
                    unsubscribeProviders?.();
                };
            }
            listener(get());
            return () => {
                if (!listeners.delete(entry) || listeners.size > 0) return;
                release?.();
                release = undefined;
            };
        },
        refresh: (accounts) => {
            store.usageRefresh(accounts);
            // Happy Cloud reads its accounts from their vendors at most hourly on its own.
            cloud?.usage.usageRefreshStale();
        },
        // On Happy Cloud every account is the server's to read from its vendor.
        recheck: cloud ? () => cloud.usage.usageRefresh() : () => store.usageRecheck(),
    };
}
