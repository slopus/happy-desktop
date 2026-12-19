import type { CloudOnboardingChatStepProps } from "../src/CloudOnboardingChatStep";
import type { CloudOnboardingComputerBodyProps } from "../src/CloudOnboardingComputer";
import type { CloudOnboardingProviderDialogProps } from "../src/CloudOnboardingProviderDialog";
import type {
    CloudOnboardingDiscoveredItem,
    CloudOnboardingProviderRow,
} from "../src/CloudOnboardingProviderRows";
import type { CloudOnboardingView } from "../src/CloudOnboardingScreen";

/*
 * Every state of every setup step's card, as fixture props: the one list the
 * card's own Blueprint page and the chat's page both draw from, so a state
 * reviewed alone is the state reviewed in the chat.
 */

const noop = () => undefined;
const SERVER = "tallyhq";

type InferenceView = Extract<CloudOnboardingView, { readonly kind: "inference" }>;
type Found = CloudOnboardingDiscoveredItem["state"];

const READY: Found = { kind: "ready", busy: false, onImport: noop };
const CLAUDE_MAX = {
    id: "acct-claude",
    label: "Claude Max (priya@tallyhq.io)",
    detail: "Claude Code",
} as const;

/** The server's providers, with what a look at this computer found for the two plans. */
function providers(found?: {
    readonly chatgpt?: Found;
    readonly claude?: Found;
}): CloudOnboardingProviderRow[] {
    const claude = found?.claude;
    return [
        {
            id: "chatgpt",
            accounts: [],
            onOpen: noop,
            ...(found?.chatgpt
                ? {
                      found: [
                          {
                              id: "f-codex",
                              provider: "chatgpt",
                              label: "Subscription (priya@tallyhq.io, Plus)",
                              detail: "Codex CLI",
                              state: found.chatgpt,
                          },
                      ],
                  }
                : {}),
        },
        {
            id: "claude",
            accounts: claude?.kind === "connected" ? [claude.account] : [],
            onOpen: noop,
            ...(claude
                ? {
                      found: [
                          {
                              id: "f-claude",
                              provider: "claude",
                              label: CLAUDE_MAX.label,
                              detail: CLAUDE_MAX.detail,
                              state: claude,
                          },
                      ],
                  }
                : {}),
        },
        { id: "xai", accounts: [], onOpen: noop },
        { id: "bedrock", accounts: [], onOpen: noop },
        { id: "custom", accounts: [], onOpen: noop },
    ];
}

const CHATGPT_SIGN_IN: CloudOnboardingProviderDialogProps = {
    provider: "chatgpt",
    ways: ["plan", "key"],
    way: "plan",
    team: SERVER,
    saveTo: "team",
    saveToSwitchable: false,
    phase: "waiting",
    planBrowser: true,
    signIn: { url: "https://chatgpt.com/auth" },
    regionEditable: false,
    onWaySelect: noop,
    onSaveToChange: noop,
    onClose: noop,
    onSignInStart: noop,
    onSignInCodeSubmit: noop,
    onSetupTokenSubmit: noop,
    onApiKeySubmit: noop,
    onAwsKeysSubmit: noop,
};

function ai(
    view: Partial<InferenceView>,
    connected = false,
    required = false,
): CloudOnboardingChatStepProps {
    return {
        id: "inference",
        kind: "inference",
        serverLabel: SERVER,
        view: { kind: "inference", rows: providers(), ...view },
        ...(connected ? { complete: true } : {}),
        ...(required
            ? {
                  action: { label: "Continue", disabled: true, onSelect: noop },
                  footnote: "Connect one to continue.",
              }
            : { later: { onSelect: noop } }),
    };
}

function computer(body: Partial<CloudOnboardingComputerBodyProps>): CloudOnboardingChatStepProps {
    return {
        id: "computer",
        kind: "computer",
        serverLabel: SERVER,
        view: {
            kind: "computer",
            reader: "owner",
            required: false,
            shared: false,
            hostOs: "mac",
            setup: "app",
            computers: [],
            progress: { kind: "idle" },
            onUse: noop,
            onRemote: noop,
            ...body,
        },
        later: { onSelect: noop },
    };
}

type PluginsView = Extract<CloudOnboardingView, { readonly kind: "plugins" }>;

function code(
    gitlab: { connected?: boolean; busy?: boolean } = {},
    view: Partial<PluginsView> = {},
    focus: "github" | "gitlab" | null = "gitlab",
): CloudOnboardingChatStepProps {
    const connected = gitlab.connected ?? false;
    return {
        id: "plugins",
        kind: "plugins",
        serverLabel: SERVER,
        ...(focus ? { focus } : {}),
        view: {
            kind: "plugins",
            github: {
                image: null,
                connected,
                app: true,
                busy: gitlab.busy ?? false,
                onConnect: noop,
            },
            gitlab: { image: null, connected: false, busy: false, onConnect: noop },
            jobs: [
                {
                    id: "issues",
                    title: "Issues and projects",
                    kind: "job",
                    tools: [
                        {
                            id: "linear",
                            name: "Linear",
                            image: null,
                            summary: "Issues and projects",
                            needs: "Linear sign-in",
                            connected: false,
                        },
                    ],
                    onOpen: noop,
                },
            ],
            ...view,
        },
        ...(connected ? { complete: true } : {}),
        later: { onSelect: noop },
    };
}

function phone(registered = false): CloudOnboardingChatStepProps {
    return {
        id: "mobileApp",
        kind: "mobileApp",
        serverLabel: SERVER,
        view: {
            kind: "mobileApp",
            appStoreUrl: "https://apps.apple.com/app/happy-coding/id6748571505",
            playStoreUrl: "https://play.google.com/store/apps/details?id=com.slopus.happy",
            registered,
            email: "priya@tallyhq.io",
        },
        ...(registered ? { complete: true } : {}),
        later: { onSelect: noop },
    };
}

function teammates(invites: number): CloudOnboardingChatStepProps {
    return {
        id: "teammates",
        kind: "teammates",
        serverLabel: SERVER,
        view: {
            kind: "teammates",
            email: "",
            busy: false,
            invites: Array.from({ length: invites }, (_, index) => ({
                id: `i${String(index)}`,
                email: `dev${String(index + 1)}@tallyhq.io`,
                delivery: "sent" as const,
            })),
            onEmailChange: noop,
            onInvite: noop,
            onLinkCreate: noop,
        },
        ...(invites > 0 ? { complete: true } : {}),
        later: { onSelect: noop },
    };
}

const CREDIT: CloudOnboardingChatStepProps = {
    id: "payment",
    kind: "payment",
    serverLabel: SERVER,
    view: {
        kind: "payment",
        ask: "credit",
        method: "Visa •••• 4242",
        balance: "$0.00",
        detail: "Credit pays for Happy Inference: the AI your agents run on.",
        testMode: false,
        required: true,
        amounts: [
            { id: "1000", label: "$10" },
            { id: "2000", label: "$20" },
            { id: "5000", label: "$50" },
        ],
        onAmountSelect: noop,
        waiting: false,
    },
    action: { label: "Add credit", disabled: true, onSelect: noop },
    footnote: "Pick an amount to continue.",
};

/**
 * A card once it is no longer open. `had` is the step as the card last drew
 * it on this device, whose rows it keeps; a second device, which never drew
 * it open, knows only the server's words (`elsewhere`).
 */
const settled = (
    kind: CloudOnboardingChatStepProps["kind"],
    label: string,
    had: {
        readonly done: CloudOnboardingChatStepProps;
        readonly skipped: CloudOnboardingChatStepProps;
    },
    focus?: "github" | "gitlab",
) => {
    const base = { id: kind, kind, ...(focus ? { focus } : {}) } as const;
    const kept = (step: CloudOnboardingChatStepProps) => ({
        ...base,
        ...(step.view ? { view: step.view } : {}),
        ...(step.serverLabel ? { serverLabel: step.serverLabel } : {}),
    });
    return {
        done: {
            ...kept(had.done),
            result: { outcome: "done", label },
        } satisfies CloudOnboardingChatStepProps,
        elsewhere: {
            ...base,
            result: { outcome: "done", label },
        } satisfies CloudOnboardingChatStepProps,
        skipped: {
            ...kept(had.skipped),
            result: { outcome: "skipped", label: "Skipped" },
        } satisfies CloudOnboardingChatStepProps,
        superseded: {
            ...kept(had.skipped),
            superseded: true,
        } satisfies CloudOnboardingChatStepProps,
        unavailable: base satisfies CloudOnboardingChatStepProps,
    };
};

/** One state of one card. */
export interface StepCardFixture {
    /** The card state it shows, as the design names it. */
    readonly state: string;
    readonly detail: string;
    readonly step: CloudOnboardingChatStepProps;
}

/** One card and every state its step goes through, in the order a person meets them. */
export interface StepCardFixtureSet {
    readonly card: string;
    readonly title: string;
    readonly states: readonly StepCardFixture[];
}

const AI_FOUND = ai({ rows: providers({ claude: READY }) });
const AI_CONNECTED = ai(
    { rows: providers({ claude: { kind: "connected", account: CLAUDE_MAX } }) },
    true,
);
const COMPUTER_PAIRED = computer({ progress: { kind: "connected" } });
const COMPUTER_SETTLED = settled("computer", "Paired Priya’s MacBook Pro", {
    done: COMPUTER_PAIRED,
    skipped: computer({}),
});
const AI_SETTLED = settled("inference", "Imported Claude Max (Claude Code)", {
    done: AI_CONNECTED,
    skipped: AI_FOUND,
});
const CODE_SETTLED = settled(
    "plugins",
    "Connected GitLab (tallyhq)",
    { done: code({ connected: true }), skipped: code() },
    "gitlab",
);
const PHONE_SETTLED = settled("mobileApp", "Happy is on Priya’s iPhone", {
    done: phone(true),
    skipped: phone(),
});
const TEAM_SETTLED = settled("teammates", "Invited 2 teammates", {
    done: teammates(2),
    skipped: teammates(0),
});

export const STEP_CARD_FIXTURES: readonly StepCardFixtureSet[] = [
    {
        card: "computer",
        title: "Pair your computer",
        states: [
            {
                state: "unavailable",
                detail: "the server is still being set up",
                step: COMPUTER_SETTLED.unavailable,
            },
            { state: "idle", detail: "the app can pair this Mac itself", step: computer({}) },
            {
                state: "working",
                detail: "Use this Mac pressed: the runner says where it is",
                step: computer({ progress: { kind: "working", label: "Downloading 42%" } }),
            },
            {
                state: "working-paired",
                detail: "paired; the chat moves on by itself",
                step: COMPUTER_PAIRED,
            },
            {
                state: "failed",
                detail: "the runner stopped: why, and Try again",
                step: computer({
                    progress: {
                        kind: "failed",
                        reason: "Happy couldn’t reach Happy Cloud. Check your connection.",
                    },
                }),
            },
            {
                state: "idle-command",
                detail: "Advanced, or no runner: another machine by its command",
                step: computer({ setup: "command", command: { kind: "minting" }, onLocal: noop }),
            },
            {
                state: "working-command",
                detail: "the command was run there: the machine is joining",
                step: computer({
                    setup: "command",
                    command: { kind: "minting" },
                    computers: [
                        {
                            id: "c1",
                            name: "build-box-2",
                            os: "linux",
                            state: { kind: "joining" },
                        },
                    ],
                }),
            },
            {
                state: "done",
                detail: "the server's result; the row as it was",
                step: COMPUTER_SETTLED.done,
            },
            {
                state: "done-elsewhere",
                detail: "the same result on a second device",
                step: COMPUTER_SETTLED.elsewhere,
            },
            { state: "skipped", detail: "left for later", step: COMPUTER_SETTLED.skipped },
            {
                state: "superseded",
                detail: "asked again further down",
                step: COMPUTER_SETTLED.superseded,
            },
        ],
    },
    {
        card: "inference",
        title: "Connect your AI",
        states: [
            {
                state: "unavailable",
                detail: "the server is still being set up",
                step: AI_SETTLED.unavailable,
            },
            {
                state: "loading",
                detail: "looking for sign-ins on this computer",
                step: ai({ discover: { kind: "searching" } }),
            },
            {
                state: "idle",
                detail: "nothing found: each plan's own sign-in",
                step: ai({ discover: { kind: "ask", none: true, onSearch: noop } }),
            },
            {
                state: "idle-found",
                detail: "Codex and Claude Code signed in here: one Import each",
                step: AI_FOUND,
            },
            {
                state: "idle-required",
                detail: "a required step has no Later; the status line says what it needs",
                step: ai({ rows: providers({ claude: READY }) }, false, true),
            },
            {
                state: "working",
                detail: "Import pressed on Claude: its button works in place",
                step: ai({ rows: providers({ claude: { kind: "importing" } }) }),
            },
            {
                state: "working-sign-in",
                detail: "ChatGPT's sign-in is open in the browser",
                step: ai({ dialog: CHATGPT_SIGN_IN }),
            },
            {
                state: "failed",
                detail: "the sign-in did not finish",
                step: ai({
                    dialog: {
                        ...CHATGPT_SIGN_IN,
                        phase: "idle",
                        error: "ChatGPT didn’t answer in time.",
                    },
                }),
            },
            {
                state: "working-connected",
                detail: "Claude connected, the step is done: the chat moves on by itself",
                step: AI_CONNECTED,
            },
            {
                state: "done",
                detail: "the server's result; the rows as they were",
                step: AI_SETTLED.done,
            },
            {
                state: "done-elsewhere",
                detail: "the same result on a second device, which never saw the rows",
                step: AI_SETTLED.elsewhere,
            },
            {
                state: "skipped",
                detail: "left for later; the rows as they were",
                step: AI_SETTLED.skipped,
            },
            {
                state: "superseded",
                detail: "asked again further down",
                step: AI_SETTLED.superseded,
            },
        ],
    },
    {
        card: "plugins",
        title: "Connect your code",
        states: [
            {
                state: "unavailable",
                detail: "the server is still being set up",
                step: CODE_SETTLED.unavailable,
            },
            {
                state: "loading",
                detail: "the server's plugins are being read",
                step: code({}, { github: undefined, gitlab: undefined, loading: true }),
            },
            { state: "idle", detail: "GitLab first: the agent's focus", step: code() },
            {
                state: "idle-no-focus",
                detail: "no focus: GitHub first, neither suggested",
                step: code({}, {}, null),
            },
            {
                state: "working",
                detail: "Connect pressed on GitLab: its sign-in is in the browser",
                step: code({ busy: true }),
            },
            {
                state: "failed",
                detail: "the server refused the connection",
                step: code({}, { error: "GitLab didn’t accept that sign-in. Try again." }),
            },
            {
                state: "working-connected",
                detail: "GitLab connected, the step is done: the chat moves on by itself",
                step: code({ connected: true }),
            },
            {
                state: "done",
                detail: "the server's result; the rows as they were",
                step: CODE_SETTLED.done,
            },
            {
                state: "done-elsewhere",
                detail: "the same result on a second device, which never saw the rows",
                step: CODE_SETTLED.elsewhere,
            },
            { state: "skipped", detail: "left for later", step: CODE_SETTLED.skipped },
            {
                state: "superseded",
                detail: "asked again further down",
                step: CODE_SETTLED.superseded,
            },
        ],
    },
    {
        card: "mobileApp",
        title: "Get Happy on your phone",
        states: [
            {
                state: "unavailable",
                detail: "the server is still being set up",
                step: PHONE_SETTLED.unavailable,
            },
            { state: "idle", detail: "the code to scan and how to sign in", step: phone() },
            {
                state: "working-connected",
                detail: "signed in on the phone: the chat moves on by itself",
                step: phone(true),
            },
            { state: "done", detail: "the server's result", step: PHONE_SETTLED.done },
            { state: "skipped", detail: "left for later", step: PHONE_SETTLED.skipped },
            {
                state: "superseded",
                detail: "asked again further down",
                step: PHONE_SETTLED.superseded,
            },
        ],
    },
    {
        card: "other",
        title: "Every other step",
        states: [
            {
                state: "unavailable",
                detail: "teammates · the server is still being set up",
                step: TEAM_SETTLED.unavailable,
            },
            {
                state: "idle",
                detail: "teammates · its form opens over the chat",
                step: teammates(0),
            },
            {
                state: "link",
                detail: "teammates · the link made, in its form",
                step: {
                    ...teammates(0),
                    view: {
                        ...teammates(0).view,
                        link: "https://happy.engineering/join/tallyhq/k7f2-9qxm",
                    } as CloudOnboardingView,
                },
            },
            {
                state: "working-invited",
                detail: "teammates · two invited, the step is done: the chat moves on by itself",
                step: teammates(2),
            },
            {
                state: "idle-required",
                detail: "credit · required, its action waits on an amount",
                step: CREDIT,
            },
            {
                state: "working",
                detail: "credit · Stripe's page is open in the browser",
                step: {
                    ...CREDIT,
                    view: { ...CREDIT.view, waiting: true } as CloudOnboardingView,
                    action: { label: "Add $20", busy: true, onSelect: noop },
                },
            },
            {
                state: "failed",
                detail: "teammates · an invite was refused",
                step: {
                    ...teammates(1),
                    view: {
                        ...teammates(1).view,
                        error: "That address isn’t one Happy Cloud can invite.",
                    } as CloudOnboardingView,
                },
            },
            {
                state: "unavailable-notice",
                detail: "profile · only an owner can finish it",
                step: {
                    id: "profile",
                    kind: "profile",
                    serverLabel: SERVER,
                    view: {
                        kind: "notice",
                        reason: "waitForAdmin",
                        step: "Profile",
                        owners: ["Priya"],
                    },
                },
            },
            { state: "done", detail: "teammates · the server's result", step: TEAM_SETTLED.done },
            { state: "skipped", detail: "teammates · left for later", step: TEAM_SETTLED.skipped },
            {
                state: "superseded",
                detail: "teammates · asked again further down",
                step: TEAM_SETTLED.superseded,
            },
        ],
    },
];

/** One state's step, by card and state. */
export function stepCardFixture(card: string, state: string): CloudOnboardingChatStepProps {
    const found = STEP_CARD_FIXTURES.find((set) => set.card === card)?.states.find(
        (entry) => entry.state === state,
    );
    if (!found) throw new Error(`No step card fixture ${card}/${state}`);
    return found.step;
}
