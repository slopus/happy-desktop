import type { ReactNode } from "react";
import {
    agentAuthor,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationEntry,
    type ConversationFailure,
    type ConversationFailureProvider,
    type ConversationRetrying,
} from "happy-desktop-state";
import {
    ComposerModelControl,
    type ComposerModelAccountUsage,
    type ComposerModelChoice,
    type ComposerModelControlPreview,
    type ComposerModelService,
    type ComposerModelUsageWatch,
} from "../../src/ComposerModelControl";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView, type ConversationFailureCredits } from "../../src/ConversationView";
import { CreditTopUpDialog, type CreditTopUpProps } from "../../src/CreditTopUpDialog";
import type { ConversationSwitchSource } from "../../src/conversationSwitchTargets";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { conversationEntries } from "./happyAgentChatFixtures";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-023";

const noop = () => undefined;

/** The reviewed blueprints' frame, and the smallest window Happy allows. */
const windows = [
    { id: "reference", width: 856, height: 720 },
    { id: "minimum", width: 720, height: 640 },
] as const;

/* Reset times are told on a pinned viewer clock so the page is deterministic:
   the reader is in Los Angeles at 2:05 PM on 19 October 2026. */
const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;
const NOW = Date.UTC(2026, 9, 19, 21, 5);
const RESETS = Date.UTC(2026, 9, 19, 22, 40);
const CLOCK = { now: NOW, zone: ZONE };

const CLAUDE: ConversationFailureProvider = {
    id: "claude",
    type: "claude",
    vendorName: "Claude",
    label: "claude",
};

const choice = (id: string, label: string): ComposerModelChoice => ({
    id,
    label,
    efforts: [{ id: "high", label: "High" }],
    effort: "high",
});
const OPUS = choice("opus-5-5", "Opus 5.5");
const SONNET = choice("sonnet-5", "Sonnet 5");
const account = (id: string, label: string, models: readonly ComposerModelChoice[]) => ({
    id,
    label,
    models,
});

/* The conversation's own model picker: four Claude accounts, the conversation
   on team@ whose week is spent, and two other services. */
const SERVICES: readonly ComposerModelService[] = [
    {
        id: "claude",
        label: "Claude",
        account: "claude_team",
        accounts: [
            account("claude", "Current CLI", [OPUS, SONNET]),
            account("claude_work", "work@example.com", [OPUS, SONNET]),
            account("claude_team", "team@example.com", [OPUS, SONNET]),
            account("claude_spare", "spare@example.com", [OPUS]),
        ],
    },
    {
        id: "codex",
        label: "Codex",
        account: "codex",
        accounts: [account("codex", "codex", [choice("gpt-6.1-sol", "GPT-6.1 Sol")])],
    },
    {
        id: "grok",
        label: "Grok",
        account: "grok",
        accounts: [account("grok", "grok", [choice("grok-4.7", "Grok 4.7")])],
    },
];
const SELECTION = { service: "claude", account: "claude_team", model: "opus-5-5", effort: "high" };

const reading = (week: number, session: number, limit?: string): ComposerModelAccountUsage => ({
    week: {
        label: "Week",
        usedPercent: week,
        resets: "resets Thu 8:00 PM",
        ...(week >= 100 ? { blocking: true } : {}),
    },
    session: { label: "Session", usedPercent: session, resets: "resets 5:50 PM" },
    updatedAt: NOW - 20 * 1_000,
    ...(limit === undefined ? {} : { limit: { state: "blocked", resets: limit } }),
});
const USAGE: ReadonlyMap<string, ComposerModelAccountUsage> = new Map([
    ["claude", reading(50, 12)],
    ["claude_work", reading(57, 31)],
    ["claude_team", reading(99, 100, "5:50 PM")],
    ["claude_spare", reading(100, 4, "Thu 8:00 PM")],
    ["codex", reading(18, 42)],
]);
/** Every Claude account spent, so the switch prefers another service. */
const USAGE_CLAUDE_SPENT: ReadonlyMap<string, ComposerModelAccountUsage> = new Map([
    ...USAGE,
    ["claude", reading(100, 64, "Thu 8:00 PM")],
    ["claude_work", reading(100, 12, "Fri 6:00 AM")],
]);

/**
 * The provider-usage store's held reading, as the picker's watch answers with
 * it at once. Nothing here is read again, so a refresh asks nobody.
 */
function heldUsage(usage: ReadonlyMap<string, ComposerModelAccountUsage>): ComposerModelUsageWatch {
    const held = { accounts: usage, now: NOW };
    return {
        get: () => held,
        subscribe: () => () => undefined,
        refresh: () => undefined,
    };
}
const SOURCE: ConversationSwitchSource = {
    services: SERVICES,
    selection: SELECTION,
    usageWatch: heldUsage(USAGE),
};
const SOURCE_CLAUDE_SPENT: ConversationSwitchSource = {
    ...SOURCE,
    usageWatch: heldUsage(USAGE_CLAUDE_SPENT),
};
/** A machine with one account: nothing to switch to. */
const SOURCE_ALONE: ConversationSwitchSource = {
    services: [{ ...SERVICES[0]!, accounts: [account("claude_team", "team@example.com", [OPUS])] }],
    selection: SELECTION,
    usageWatch: heldUsage(USAGE),
};
const CODEX_KEY = `codex\u0000gpt-6.1-sol`;
const SPARE_KEY = `claude_spare\u0000opus-5-5`;

const before = conversationEntries.slice(0, 3);
/** A turn's end as the projection writes it: its footer, then the failure's own card. */
const failed = (failure: ConversationFailure): readonly ConversationEntry[] => [
    {
        kind: "turnStatus",
        id: "failed-status",
        sequence: "30",
        status: "failed",
        durationMs: 1_000,
    },
    {
        kind: "notice",
        id: "failed",
        sequence: "31",
        variant: "notice",
        level: "error",
        text: failure.message,
        occurredAt: NOW - 60_000,
        failure,
    },
];
/** Buying credit from the card, as its dialog draws each point of it. */
const TOP_UP: CreditTopUpProps = {
    stage: "choose",
    choice: {
        presets: [
            { value: "1000", label: "$10" },
            { value: "2500", label: "$25" },
            { value: "5000", label: "$50" },
            { value: "10000", label: "$100" },
        ],
        selected: "2500",
        custom: "",
        symbol: "$",
    },
    opening: false,
    reopens: false,
    testMode: false,
    onSelect: noop,
    onCustomChange: noop,
    onSubmit: noop,
    onRetry: noop,
};
const topUps: readonly {
    readonly id: string;
    readonly label: string;
    readonly props: CreditTopUpProps;
}[] = [
    { id: "choose", label: "the amounts", props: TOP_UP },
    {
        id: "custom",
        label: "a typed amount out of bounds, in test mode, after a failure",
        props: {
            ...TOP_UP,
            testMode: true,
            error: "Stripe didn't answer. Try again in a moment.",
            choice: {
                ...TOP_UP.choice,
                selected: "custom",
                custom: "2",
                invalid: "From $5 to $1,000",
            },
        },
    },
    {
        id: "paying",
        label: "Stripe's page is open",
        props: { ...TOP_UP, stage: "paying", reopens: true },
    },
    {
        id: "unconfirmed",
        label: "back, and no payment confirmed",
        props: { ...TOP_UP, stage: "unconfirmed", reopens: true },
    },
    { id: "ended", label: "the payment ended", props: { ...TOP_UP, stage: "ended" } },
    {
        id: "unavailable",
        label: "the server takes no payments",
        props: { ...TOP_UP, stage: "unavailable" },
    },
];
const resetNotice: ConversationEntry = {
    kind: "notice",
    id: "reset",
    sequence: "29",
    text: "Context reset",
    variant: "configuration",
    level: "info",
};
const agentReply = conversationEntries[2] as Extract<ConversationEntry, { kind: "message" }>;
const continued: ConversationEntry = {
    ...agentReply,
    message: {
        ...agentReply.message,
        id: "continued",
        sequence: "50",
        changePts: "50",
        text: "Applied the blocking lock in `src/auth/refresh.ts`. The rotation test passes now.",
    },
};

const signinMissing = failed({
    kind: "signin_missing",
    provider: CLAUDE,
    product: "Claude Code",
    command: "claude auth login",
    message: "Claude Code isn't signed in. Run `claude auth login`, then retry.",
});
const usageLimit: ConversationFailure = {
    kind: "usage_limit",
    provider: CLAUDE,
    resetsAt: RESETS,
    message: "Claude usage limit reached.",
};
/* A paid plugin provider the team's Happy credits no longer cover. */
const creditsSpent: ConversationFailure = {
    kind: "usage_limit",
    provider: {
        id: "plugin_inference_gemini",
        type: "custom",
        vendorName: "Happy Inference",
        label: "Happy Inference",
    },
    resetsAt: null,
    creditsSpent: true,
    message: "Happy Inference usage limit reached.",
};
const noAccount = failed({
    kind: "no_account_available",
    poolName: "Claude pool",
    resetsAt: RESETS,
    message: "Every account in “Claude pool” is out of usage.",
});
/* A daemon that names the accounts it set aside: one spent, one signed out. */
const noAccountMembers = failed({
    kind: "no_account_available",
    poolName: "Claude pool",
    resetsAt: RESETS,
    message: "Every account in “Claude pool” is out of usage.",
    members: [
        {
            provider: { ...CLAUDE, id: "claude_extra", label: "work@example.com" },
            reason: "usage_limit",
            command: null,
            resetsAt: RESETS,
        },
        {
            provider: { ...CLAUDE, label: "Current CLI" },
            reason: "signin_missing",
            command: "claude auth login",
            resetsAt: null,
        },
    ],
});

/* River AI's own endpoint, sent the model name as typed, answers that it has
   no such model: the server's sentence, and what Happy sent. */
const riverModelNotFound = failed({
    kind: "provider_error",
    status: 404,
    code: "model_not_found",
    request: { url: "https://api.river.ai/v1/responses", model: "Kimi-K3.1-Pro" },
    message:
        'The endpoint has no model named "Kimi-K3.1-Pro" (HTTP 404, model_not_found). Check the model name in the provider\'s settings.',
});

type Screen = {
    readonly id: string;
    readonly label: string;
    readonly entries: readonly ConversationEntry[];
    readonly running?: boolean;
    readonly retrying?: ConversationRetrying;
    /** The picker the switch reads; the four-account machine when absent. */
    readonly source?: ConversationSwitchSource;
    /** The team's Happy credits, on a server that sells them. */
    readonly credits?: ConversationFailureCredits;
    /** A daemon before protocol 32, which is offered no switch at all. */
    readonly olderDaemon?: boolean;
    /** The Chief of Staff's own conversation, which is offered no handoff to itself. */
    readonly chiefOwn?: boolean;
    /** The composer's model picker, seeded open beside the card. */
    readonly picker?: ComposerModelControlPreview;
    readonly preview?: {
        readonly target?: string;
        readonly menu?: { readonly active?: string };
        readonly details?: boolean;
    };
};

const screens: readonly Screen[] = [
    {
        id: "signin-missing",
        label: "Sign-in missing · Retry, the switch and Ask Chief of Staff",
        entries: [...before, ...signinMissing],
    },
    {
        id: "signin-missing-no-switch",
        label: "Sign-in missing · no other account to switch to",
        entries: [...before, ...signinMissing],
        source: SOURCE_ALONE,
    },
    {
        id: "signin-missing-chief-own",
        label: "Sign-in missing · the Chief of Staff's own conversation, no Ask",
        entries: [...before, ...signinMissing],
        chiefOwn: true,
    },
    {
        id: "usage-limit",
        label: "Usage limit · preset to the account with the most week left",
        entries: [...before, ...failed(usageLimit)],
    },
    {
        id: "usage-limit-menu",
        label: "Usage limit · the picker's accounts and usage, codex hovered",
        entries: [...before, ...failed(usageLimit)],
        preview: { menu: { active: CODEX_KEY } },
    },
    {
        id: "usage-limit-menu-spent",
        label: "Usage limit · a spent account hovered",
        entries: [...before, ...failed(usageLimit)],
        preview: { menu: { active: SPARE_KEY } },
    },
    {
        id: "usage-limit-beside-picker",
        label: "Usage limit · the composer's picker open on the same Claude accounts",
        entries: [...before, ...failed(usageLimit)],
        picker: { accounts: "claude", accountHover: "claude" },
    },
    {
        id: "usage-limit-credits-spent",
        label: "Credits spent · someone who can pay: Add credit, Retry and the switch",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "allowed", topUp: TOP_UP },
    },
    {
        id: "usage-limit-credits-ask",
        label: "Credits spent · someone who can't pay is told whom to ask",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "denied", topUp: TOP_UP },
    },
    {
        id: "usage-limit-capped",
        label: "Spending cap reached · someone who may raise it: Raise cap, Retry and the switch",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "allowed", account: "capped", topUp: TOP_UP },
    },
    {
        id: "usage-limit-capped-ask",
        label: "Spending cap reached · someone who can't raise it is told whom to ask",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "denied", account: "capped", topUp: TOP_UP },
    },
    {
        id: "usage-limit-credits-available",
        label: "Spending cap raised since · the team can spend again, Retry leads",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "allowed", account: "available", topUp: TOP_UP },
    },
    {
        id: "usage-limit-credits-added",
        label: "Credits spent · credit was added since, Retry leads",
        entries: [...before, ...failed(creditsSpent)],
        credits: { access: "allowed", addedAt: NOW, topUp: TOP_UP },
    },
    {
        id: "usage-limit-older-daemon",
        label: "Usage limit · a daemon before protocol 32 offers Retry, not a switch",
        entries: [...before, ...failed(usageLimit)],
        olderDaemon: true,
    },
    {
        id: "usage-limit-picked",
        label: "Usage limit · codex picked",
        entries: [...before, ...failed(usageLimit)],
        preview: { target: CODEX_KEY },
    },
    {
        id: "usage-limit-resolved",
        label: "Usage limit · switched, the card stays in history",
        entries: [
            ...before,
            ...failed({
                ...usageLimit,
                resolution: {
                    action: "switched",
                    at: NOW,
                    providerId: "claude",
                    providerLabel: "Current CLI",
                    modelId: "opus-5-5",
                    modelName: "Opus 5.5",
                },
            }),
            continued,
        ],
    },
    {
        id: "no-account-available",
        label: "No account available · every Claude account spent, Codex preset",
        entries: [...before, ...noAccount],
        source: SOURCE_CLAUDE_SPENT,
    },
    {
        id: "no-account-available-members",
        label: "No account available · each account set aside, and why",
        entries: [...before, ...noAccountMembers],
        source: SOURCE_CLAUDE_SPENT,
    },
    {
        id: "no-account-available-menu",
        label: "No account available · target list open",
        entries: [...before, ...noAccount],
        source: SOURCE_CLAUDE_SPENT,
        preview: { menu: {} },
    },
    {
        id: "provider-error",
        label: "Endpoint error · a team's own endpoint has no such model, Details shut",
        entries: [...before, ...riverModelNotFound],
        source: SOURCE_ALONE,
    },
    {
        id: "provider-error-details",
        label: "Endpoint error · Details open: what Happy sent and what came back, with Copy",
        entries: [...before, ...riverModelNotFound],
        source: SOURCE_ALONE,
        preview: { details: true },
    },
    {
        id: "retrying",
        label: "Auto-retry · live attempt with Stop",
        entries: before,
        running: true,
        retrying: {
            kind: "provider_unavailable",
            attempt: 3,
            maxAttempts: 10,
            vendorName: "Claude",
        },
    },
    {
        id: "retries-exhausted",
        label: "Auto-retry · gave up",
        entries: [
            ...before,
            ...failed({
                kind: "provider_unavailable",
                provider: CLAUDE,
                message: "Claude is overloaded right now.",
            }),
        ],
    },
    {
        id: "context-resetting",
        label: "Context full · resetting, then retrying",
        entries: [...before, resetNotice],
        running: true,
        retrying: { kind: "context_too_long", attempt: 1, maxAttempts: 1, vendorName: "Claude" },
    },
    {
        id: "context-too-long",
        label: "Context too long · New chat on the message line",
        entries: [
            ...before,
            resetNotice,
            ...failed({
                kind: "context_too_long",
                modelId: "opus-5.5",
                modelName: "Opus 5.5",
                message: "This conversation is too long for Opus 5.5, even after a reset.",
            }),
        ],
    },
];

const statusAlignment: Screen = {
    id: "status-alignment",
    label: "Failed turn · footer, then the failure card, then the provider row",
    entries: [
        ...failed({
            ...usageLimit,
            resolution: {
                action: "switched",
                at: NOW,
                providerId: "claude_kirill_for_sms_gmail",
                providerLabel: "Claude Kirill For Sms Gmail",
                modelId: "opus-5-5",
                modelName: "Opus 5.5",
            },
        }),
        {
            kind: "notice",
            variant: "configuration",
            id: "provider-changed",
            sequence: "32",
            level: "info",
            text: "Provider selection changed: Current CLI → Claude Kirill For Sms Gmail",
        },
    ],
};

const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "conversation-failure-flow",
    submission: { status: "idle" },
    text: "",
};

function conversation(screen: Screen): ReactNode {
    return (
        <ConversationView
            activityTreatment="focused"
            agentAuthor={agentAuthor}
            dock={
                <ConversationDock
                    composer={COMPOSER}
                    composerControls={
                        <ComposerModelControl
                            onSelect={noop}
                            selection={SELECTION}
                            services={SERVICES}
                            usageWatch={(screen.source ?? SOURCE).usageWatch}
                            {...(screen.picker ? { preview: screen.picker } : {})}
                        />
                    }
                    composerPlaceholder="Message Happy…"
                    onAbort={noop}
                    onComposerSend={noop}
                    onComposerValueChange={noop}
                    running={screen.running ?? false}
                />
            }
            conversationId={screen.id}
            elapsedMs={41_000}
            entries={screen.entries}
            errorAssistance={
                screen.chiefOwn ? [] : [{ entryId: "failed", assistance: { status: "ready" } }]
            }
            failureActions={{ onNewChat: noop, onRetry: noop, onSwitch: noop }}
            failureClock={CLOCK}
            {...(screen.credits ? { failureCredits: screen.credits } : {})}
            {...(screen.olderDaemon ? {} : { failureSwitch: screen.source ?? SOURCE })}
            {...(screen.preview ? { failurePreview: screen.preview } : {})}
            motion="calm-typed"
            onErrorAssistanceRequest={noop}
            {...(screen.retrying ? { retrying: screen.retrying } : {})}
            running={screen.running ?? false}
            style={{ flex: "1 1 auto", minWidth: 0 }}
            viewerId={happyAgentOwnerAuthor.id}
            workingPhase="thinking"
        />
    );
}

export function ConversationFailureFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Failed turns as the client writes them from the failure's kind: after the turn's footer, a card of its own with the message on top and one row of buttons under it — Retry or New chat, the switch, and Ask Chief of Staff. The switch lists the conversation's model picker's own accounts and live usage, never a list stored with the failure. Reset times are told on the viewer's own clock; this page pins it to Los Angeles. Each viewport is named for `pnpm blueprint:screens`."
            title="Conversation failure flow"
        >
            {[
                { width: 1100, height: 760 },
                { width: 720, height: 640 },
            ].map((window) => (
                <FullScreenSpecimen
                    key={`status-alignment-${String(window.width)}`}
                    detail="The frame stands out from the text column; the footer, the card's icons and the provider row share the content edge."
                    label={statusAlignment.label}
                    number="00"
                    screen={`00-status-alignment-${String(window.width)}x${String(window.height)}`}
                    window={window}
                >
                    <ThemeScope mode="dark">
                        <div style={{ display: "flex", width: "100%", height: "100%" }}>
                            {conversation(statusAlignment)}
                        </div>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
            {(["light", "dark"] as const).flatMap((mode) =>
                topUps.map((topUp) => (
                    <FullScreenSpecimen
                        key={`${mode}-top-up-${topUp.id}`}
                        detail={`856 × 720 · ${mode}`}
                        label={`Add credit · ${topUp.label}`}
                        number="01"
                        screen={`top-up-${topUp.id}-${mode}-856x720`}
                        window={{ width: 856, height: 720 }}
                    >
                        <ThemeScope mode={mode}>
                            {/* Holds the dialog's fixed dim to its own specimen. */}
                            <div
                                style={{
                                    display: "flex",
                                    width: "100%",
                                    height: "100%",
                                    transform: "translateZ(0)",
                                }}
                            >
                                {conversation(
                                    screens.find(
                                        (screen) => screen.id === "usage-limit-credits-spent",
                                    )!,
                                )}
                                <CreditTopUpDialog {...topUp.props} onClose={noop} />
                            </div>
                        </ThemeScope>
                    </FullScreenSpecimen>
                )),
            )}
            {windows.flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    return (
                        <FullScreenSpecimen
                            key={`${window.id}-${screen.id}`}
                            detail={`${String(window.width)} × ${String(window.height)} · ${window.id} window`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${String(window.width)}x${String(window.height)}`}
                            window={window}
                        >
                            <ThemeScope mode="light">
                                <div style={{ display: "flex", width: "100%", height: "100%" }}>
                                    {conversation(screen)}
                                </div>
                            </ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
