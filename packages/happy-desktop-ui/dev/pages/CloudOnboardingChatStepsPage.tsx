import {
    CloudOnboardingChat,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import type { CloudOnboardingChatStepProps } from "../../src/CloudOnboardingChatStep";
import type { CloudOnboardingDiscoveredState } from "../../src/CloudOnboardingProviderRows";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-409";

/** Tall enough for the transcript and every card in it, over the dock. */
const WINDOW = { height: 1500, width: 1100 } as const;
const noop = () => undefined;

const agent = (
    id: string,
    text: string,
    step: CloudOnboardingChatStepProps,
): CloudOnboardingChatMessage => ({ id, role: "agent", text, step });

/** Done, skipped, and the step that is open now, drawn from its server. */
const OPEN: readonly CloudOnboardingChatMessage[] = [
    agent("a1", "Hi Priya. Your agents need a computer to work on, so let’s start there.", {
        id: "computer",
        kind: "computer",
        result: { outcome: "done", label: "Paired Priya’s MacBook Pro" },
    }),
    agent("a2", "Next, the AI they run on.", {
        id: "inference",
        kind: "inference",
        result: { outcome: "skipped", label: "Skipped" },
    }),
    { id: "u1", role: "user", text: "We’re on GitLab." },
    agent("a3", "Then let’s connect GitLab, so they can read your code.", {
        id: "plugins",
        kind: "plugins",
        focus: "gitlab",
        view: {
            kind: "plugins",
            github: { image: null, connected: false, app: true, onConnect: noop },
            gitlab: { image: null, connected: false, busy: false, onConnect: noop },
            jobs: [],
        },
        later: { onSelect: noop },
    }),
];

/** Asked again further down, the phone's code, and a card whose server is still connecting. */
const OTHER: readonly CloudOnboardingChatMessage[] = [
    agent("a1", "Let’s connect your AI.", { id: "inference", kind: "inference", superseded: true }),
    agent("a2", "Happy is on your phone too.", {
        id: "mobileApp",
        kind: "mobileApp",
        serverLabel: "tallyhq",
        view: {
            kind: "mobileApp",
            appStoreUrl: null,
            playStoreUrl: null,
            registered: false,
            email: "priya@tallyhq.io",
        },
        later: { onSelect: noop },
    }),
    agent("a3", "Back to your AI: a plan you already pay for works.", {
        id: "inference",
        kind: "inference",
    }),
];

type ComputerView = Extract<
    NonNullable<CloudOnboardingChatStepProps["view"]>,
    { readonly kind: "computer" }
>;

/** The computer card where the app connects this computer itself, by where that stands. */
const computer = (
    id: string,
    hostOs: ComputerView["hostOs"],
    progress: NonNullable<ComputerView["progress"]>,
    step: Partial<CloudOnboardingChatStepProps> = {},
    view: Partial<ComputerView> = {},
): CloudOnboardingChatMessage =>
    agent(id, "", {
        id,
        kind: "computer",
        ...(hostOs === "windows" ? {} : { thisComputer: hostOs }),
        view: {
            kind: "computer",
            reader: "owner",
            required: false,
            shared: false,
            hostOs,
            setup: "app",
            computers: [],
            progress,
            onUse: noop,
            onRemote: noop,
            ...view,
        },
        later: { onSelect: noop },
        ...step,
    });

/** Each state of the computer card, on a Mac, then on Linux and on Windows. */
const COMPUTER_STATES: readonly CloudOnboardingChatMessage[] = [
    // As it usually comes: connected by the shell already, Continue to be pressed.
    computer("mac-connected", "mac", { kind: "connected" }),
    // Continue pressed: the look was asked for, and the shell asks for access.
    computer("mac-asking", "mac", { kind: "connected" }, {}, { asking: true }),
    // Not connected (removed on the server), then connecting again on Continue.
    computer("mac-idle", "mac", { kind: "idle" }),
    computer("mac-working", "mac", { kind: "working", label: "Joining the server" }),
    computer("mac-failed", "mac", {
        kind: "failed",
        reason: "This server isn’t reachable right now.",
    }),
    computer("mac-moving", "mac", { kind: "connected" }, { complete: true }),
    computer(
        "mac-done",
        "mac",
        { kind: "connected" },
        { result: { outcome: "done", label: "Connected Priya’s MacBook Pro" } },
    ),
    computer(
        "mac-skipped",
        "mac",
        { kind: "idle" },
        { result: { outcome: "skipped", label: "Skipped" } },
    ),
    // The agent's own words for the card, and for its button and Skip.
    computer(
        "mac-agent-words",
        "mac",
        { kind: "idle" },
        {
            copy: {
                title: "Your code stays on this Mac",
                body: "Happy checks your repositories out here and your agents work on them on this Mac, in the background. Nothing is shared with teammates. You can add remote computers later, in Settings.",
                primaryLabel: "Got it",
                skipLabel: "Not now",
            },
        },
    ),
    // Before the chat's server is connected in this window: nothing to press yet.
    agent("mac-waiting", "", {
        id: "mac-waiting",
        kind: "computer",
        thisComputer: "mac",
        later: { onSelect: noop },
    }),
    computer("linux-idle", "linux", { kind: "idle" }),
    computer("windows-idle", "windows", { kind: "idle" }),
    computer(
        "windows-old",
        "windows",
        { kind: "idle" },
        { thisComputer: "windows", withoutSandbox: true },
    ),
    computer(
        "windows-old-done",
        "windows",
        { kind: "connected" },
        {
            thisComputer: "windows",
            withoutSandbox: true,
            result: { outcome: "done", label: "Connected Priya’s PC" },
        },
    ),
];

type AiView = Extract<
    NonNullable<CloudOnboardingChatStepProps["view"]>,
    { readonly kind: "inference" }
>;

/** The AI card, by what its look at this computer and its accounts stand at. */
const ai = (
    id: string,
    view: Partial<AiView>,
    step: Partial<CloudOnboardingChatStepProps> = {},
): CloudOnboardingChatMessage =>
    agent(id, "", {
        id: "inference",
        kind: "inference",
        focus: "chatgpt",
        view: {
            kind: "inference",
            rows: [
                { id: "chatgpt", accounts: [], onOpen: noop },
                { id: "claude", accounts: [], onOpen: noop },
            ],
            ...view,
        },
        later: { onSelect: noop },
        ...step,
    });

/** One account or more connected: Continue is there, and the card's rows stay live. */
const PROCEED = { proceed: { onSelect: noop } } as const;

/** ChatGPT signing in in the browser, which its row waits for. */
const chatGptDialog: NonNullable<AiView["dialog"]> = {
    provider: "chatgpt",
    way: "plan",
    ways: ["plan", "key"],
    planBrowser: true,
    phase: "waiting",
    signIn: { url: "https://auth.openai.com/oauth/authorize" },
    saveTo: "team",
    saveToSwitchable: false,
    regionEditable: true,
    team: "tallyhq",
    onApiKeySubmit: noop,
    onAwsKeysSubmit: noop,
    onClose: noop,
    onExternalOpen: noop,
    onSaveToChange: noop,
    onSetupTokenSubmit: noop,
    onSignInCodeSubmit: noop,
    onSignInStart: noop,
    onWaySelect: noop,
};

const AI_FIND = { kind: "ask", none: false, onSearch: noop } as const;

const AI_ACCOUNT = { id: "a", label: "priya@tallyhq.io", detail: "Team" } as const;

/** Three sign-ins found on this computer, the first of them in `state`, the others waiting. */
const aiFound = (state: CloudOnboardingDiscoveredState, busy = false): AiView["rows"] => {
    const ready = { kind: "ready", busy, onImport: noop } as const;
    return [
        {
            id: "chatgpt",
            accounts: [],
            onOpen: noop,
            found: [
                {
                    id: "codex",
                    provider: "chatgpt",
                    label: "priya@tallyhq.io (Subscription, Pro)",
                    detail: "Codex CLI",
                    signsOut: true,
                    state,
                },
            ],
        },
        {
            id: "claude",
            accounts: [],
            onOpen: noop,
            found: [
                {
                    id: "claude-code",
                    provider: "claude",
                    label: "priya@tallyhq.io (Subscription, Max)",
                    detail: "Claude Code CLI",
                    signsOut: true,
                    state: ready,
                },
            ],
        },
        {
            id: "xai",
            accounts: [],
            onOpen: noop,
            found: [
                {
                    id: "xai-key",
                    provider: "xai",
                    label: "Grok API key",
                    detail: "Terminal",
                    state: ready,
                },
            ],
        },
    ];
};

/** Each state of the AI card, in the order a person can meet them. */
const AI_STATES: readonly CloudOnboardingChatMessage[] = [
    ai("ai-connect", { discover: { kind: "connect", os: "mac", onConnect: noop } }),
    ai("ai-connect-failed", {
        discover: {
            kind: "connect",
            os: "mac",
            error: "This server isn't reachable right now.",
            onConnect: noop,
        },
    }),
    ai("ai-connecting", { discover: { kind: "searching", waiting: true } }),
    ai("ai-find", { discover: AI_FIND }),
    ai("ai-looking", { discover: { kind: "searching" } }),
    ai("ai-found", {
        rows: aiFound({ kind: "ready", busy: false, onImport: noop }),
        discover: { kind: "found", busy: false, onImportAll: noop },
    }),
    ai("ai-importing", {
        rows: aiFound({ kind: "importing" }),
        discover: { kind: "found", busy: false, onImportAll: noop },
    }),
    ai("ai-import-failed", {
        rows: aiFound({
            kind: "failed",
            message: "ChatGPT didn’t accept this sign-in.",
            onRetry: noop,
        }),
        discover: { kind: "found", busy: false, onImportAll: noop },
    }),
    ai(
        "ai-imported",
        {
            rows: aiFound({ kind: "connected", account: AI_ACCOUNT }).map((row) =>
                row.id === "chatgpt" ? { ...row, accounts: [AI_ACCOUNT] } : row,
            ),
            discover: { kind: "found", busy: false, onImportAll: noop },
        },
        PROCEED,
    ),
    ai("ai-none", { discover: { kind: "ask", none: true, onSearch: noop } }),
    ai("ai-failed", { discover: { kind: "ask", failed: true, none: false, onSearch: noop } }),
    ai("ai-denied", {
        discover: { kind: "ask", failed: true, denied: true, none: false, onSearch: noop },
    }),
    ai("ai-restricted", { discover: { kind: "unavailable", reason: "scope" } }),
    ai("ai-account-checking", {
        rows: [
            {
                id: "chatgpt",
                accounts: [],
                offer: "Checking it works…",
                checking: true,
                onOpen: noop,
            },
            { id: "claude", accounts: [], onOpen: noop },
        ],
        discover: AI_FIND,
    }),
    ai("ai-account-broken", {
        rows: [
            {
                id: "chatgpt",
                accounts: [],
                offer: "The saved account isn’t working. Connect it again.",
                onOpen: noop,
            },
            { id: "claude", accounts: [], onOpen: noop },
        ],
        discover: AI_FIND,
    }),
    ai("ai-signing-in", { discover: AI_FIND, signIn: chatGptDialog }),
    ai(
        "ai-connected",
        {
            rows: [
                { id: "chatgpt", accounts: [AI_ACCOUNT], onOpen: noop },
                { id: "claude", accounts: [], onOpen: noop },
            ],
            discover: { kind: "ask", none: true, onSearch: noop },
        },
        PROCEED,
    ),
    ai(
        "ai-continuing",
        {
            rows: [
                { id: "chatgpt", accounts: [AI_ACCOUNT], onOpen: noop },
                { id: "claude", accounts: [{ ...AI_ACCOUNT, id: "b" }], onOpen: noop },
            ],
            discover: { kind: "ask", none: true, onSearch: noop },
        },
        { complete: true },
    ),
    ai(
        "ai-several",
        {
            rows: [
                {
                    id: "chatgpt",
                    accounts: [AI_ACCOUNT, { id: "b", label: "ops@tallyhq.io", detail: "Team" }],
                    onOpen: noop,
                },
                { id: "claude", accounts: [], onOpen: noop },
                {
                    id: "xai",
                    accounts: [{ id: "x", label: "Grok API key", detail: "Team" }],
                    onOpen: noop,
                },
            ],
            discover: { kind: "ask", none: true, onSearch: noop },
            signIn: chatGptDialog,
        },
        PROCEED,
    ),
    ai("ai-sign-in-failed", {
        discover: AI_FIND,
        signIn: { ...chatGptDialog, phase: "idle", error: "ChatGPT closed the sign-in." },
    }),
];

type CodeView = Extract<
    NonNullable<CloudOnboardingChatStepProps["view"]>,
    { readonly kind: "plugins" }
>;

/** The code card, by what its look at this computer and its hosts stand at. */
const code = (
    id: string,
    view: Partial<CodeView>,
    step: Partial<CloudOnboardingChatStepProps> = {},
): CloudOnboardingChatMessage =>
    agent(id, "", {
        id: "plugins",
        kind: "plugins",
        focus: "github",
        view: {
            kind: "plugins",
            github: { image: null, connected: false, app: true, onConnect: noop },
            gitlab: { image: null, connected: false, busy: false, onConnect: noop },
            jobs: [
                {
                    id: "issues",
                    title: "Issues",
                    kind: "job",
                    tools: [
                        {
                            id: "linear",
                            name: "Linear",
                            image: null,
                            summary: "Issues and projects",
                            needs: "API key",
                            connected: false,
                        },
                    ],
                },
            ],
            ...view,
        },
        later: { onSelect: noop },
        ...step,
    });

const QUICK = { state: "offered", account: "octocat", onUse: noop } as const;
const GITHUB_CONNECTED = { image: null, connected: true, app: true, onConnect: noop } as const;

/** Each state of the code card, in the order a person can meet them. */
const CODE_STATES: readonly CloudOnboardingChatMessage[] = [
    code("code-plain", {}),
    code("code-quick", { quickStart: QUICK }),
    code("code-quick-ask", { quickStart: { state: "offered", onUse: noop } }),
    code("code-quick-importing", { quickStart: { ...QUICK, state: "importing" } }),
    code("code-quick-failed", {
        quickStart: { ...QUICK, error: "GitHub did not accept this token." },
    }),
    code(
        "code-quick-imported",
        { github: GITHUB_CONNECTED, quickStart: { ...QUICK, state: "imported" } },
        PROCEED,
    ),
    code("code-signed-in", { github: GITHUB_CONNECTED }, PROCEED),
    code(
        "code-done",
        { github: GITHUB_CONNECTED, quickStart: { ...QUICK, state: "imported" } },
        { result: { outcome: "done", label: "Connected GitHub" } },
    ),
];

const COMPUTER_DETAIL =
    "this Mac: connected already with Continue and Skip, the look asked for and access being asked, not connected, connecting, failed, counted, done, skipped, in the agent's words, waiting for its server; this Linux computer; a Windows PC, which is only paired · 556 × 208";

const SPECIMENS: readonly {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly mode: "light" | "dark";
    readonly messages: readonly CloudOnboardingChatMessage[];
    readonly height?: number;
}[] = [
    ...(["light", "dark"] as const).map((mode) => ({
        screen: `steps-computer-${mode}`,
        label: "The computer card in each state",
        detail: COMPUTER_DETAIL,
        mode,
        messages: COMPUTER_STATES,
        height: 6500,
    })),
    ...(["light", "dark"] as const).map((mode) => ({
        screen: `steps-ai-${mode}`,
        label: "The AI card in each state",
        detail: "this computer not connected, failed to, connecting; Find, looking; found, importing, one refused, one imported, at 556 × 513 for three; nothing found, failed, access denied, not allowed; a saved account being checked, and one that isn't working; ChatGPT signing in; connected · the others 556 × 345",
        mode,
        messages: AI_STATES,
        height: 11200,
    })),
    ...(["light", "dark"] as const).map((mode) => ({
        screen: `steps-code-${mode}`,
        label: "The code card in each state",
        detail: "GitHub CLI not signed in; signed in, and where this computer must allow the look first; importing, refused, imported; GitHub App connected; done",
        mode,
        messages: CODE_STATES,
        height: 3900,
    })),
    ...(["light", "dark"] as const).map((mode) => ({
        screen: `steps-${mode}`,
        label: "Steps in the chat",
        detail: "a card under the message that asked for it: done, skipped, and the open one, at their sizes · 556 wide · 233, 345, 289 high",
        mode,
        messages: OPEN,
    })),
    {
        screen: "steps-other-light",
        label: "Asked again, a body, no server yet",
        detail: "a card asked again points down · the phone's code is a body, not rows · a card whose server is still connecting waits at its size · 345, 352, 345 high",
        mode: "light",
        messages: OTHER,
    },
];

const HANDLERS: Pick<
    CloudOnboardingChatProps,
    "onComplete" | "onOptionPick" | "onTextChange" | "onTextSubmit"
> = { onComplete: noop, onOptionPick: noop, onTextChange: noop, onTextSubmit: noop };

export function CloudOnboardingChatStepsPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A setup step in the onboarding chat: its card stands under the agent message that asked for it, open, then done or skipped in the same place and at the same size."
            title="CloudOnboardingChatStep"
        >
            {SPECIMENS.map((specimen, index) => (
                <FullScreenSpecimen
                    detail={`${specimen.mode} · ${specimen.detail}`}
                    key={specimen.screen}
                    label={`${specimen.label} · ${specimen.mode}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={specimen.screen}
                    window={{ ...WINDOW, height: specimen.height ?? WINDOW.height }}
                >
                    <div
                        style={{
                            height: "100%",
                            overflow: "hidden",
                            position: "relative",
                            transform: "translateZ(0)",
                            width: "100%",
                        }}
                    >
                        <ThemeScope mode={specimen.mode}>
                            <CloudOnboardingChat
                                appearance={specimen.mode}
                                avatar="founder"
                                {...HANDLERS}
                                input={{ kind: "none" }}
                                messages={specimen.messages}
                                working={false}
                            />
                        </ThemeScope>
                    </div>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
