import type { CSSProperties, ReactNode } from "react";
import { type CloudOnboardingProviderDialogProps } from "../../src/CloudOnboardingProviderDialog";
import type {
    CloudOnboardingDiscoveredItem,
    CloudOnboardingProviderRow,
} from "../../src/CloudOnboardingProviderRows";
import { CloudOnboardingScreen } from "../../src/CloudOnboardingScreen";
import { ConnectionShell, type ConnectionShellItem } from "../../src/ConnectionShell";
import { ConnectionSurface } from "../../src/ConnectionSurface";
import { SetupCover } from "../../src/SetupCover";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { cloudOnboardingStepsAt } from "../cloudOnboardingSteps";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "P-061";

const noop = () => undefined;

const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 760, height: 670 },
    { width: 720, height: 640 },
] as const;

type Window = (typeof WINDOWS)[number];

const connections: readonly ConnectionShellItem[] = [
    { id: "local", label: "This Mac", local: true, status: "connected" },
    { id: "acme", label: "@acme", local: false, placeholderSeed: "acme", status: "connected" },
    { id: "lab", label: "@lab", local: false, placeholderSeed: "lab", status: "connected" },
];

/** Fixture-only stand-in for the native macOS traffic lights: 14px at x 14…68, y 13. */
function TrafficLights() {
    const dot = (background: string): CSSProperties => ({
        background,
        borderRadius: "50%",
        height: "14px",
        width: "14px",
    });
    return (
        <span
            aria-hidden="true"
            style={{
                display: "flex",
                gap: "6px",
                left: "14px",
                pointerEvents: "none",
                position: "absolute",
                top: "13px",
                zIndex: 2000,
            }}
        >
            <i style={dot("#ff5f57")} />
            <i style={dot("#febc2e")} />
            <i style={dot("#28c840")} />
        </span>
    );
}

/** How many accounts each provider has, as the server would list them. */
type Accounts = Partial<Record<CloudOnboardingProviderRow["id"], number>>;

const NONE: Accounts = {};
const ONE: Accounts = { chatgpt: 1 };
const TWO_AND_ONE: Accounts = { chatgpt: 2, claude: 1 };

/**
 * What a look at this computer found: a named Happy Agent account, a Claude
 * Code sign-in, and one that couldn't be imported, its error in its Import's
 * place.
 */
const FOUND: readonly CloudOnboardingDiscoveredItem[] = [
    {
        id: "happy-work",
        provider: "claude",
        label: "maya@studio (Subscription)",
        detail: "Happy Agent",
        state: { kind: "ready", busy: false, onImport: noop },
    },
    {
        id: "claude-code",
        provider: "claude",
        label: "maya@example.com (Subscription, Max)",
        detail: "Claude Code CLI",
        state: { kind: "ready", busy: false, onImport: noop },
    },
    {
        id: "codex",
        provider: "chatgpt",
        label: "maya@example.com (Subscription, Plus)",
        detail: "Codex CLI",
        state: {
            kind: "failed",
            message: "OpenAI signed this sign-in out. Sign in to Codex again, then look again.",
        },
    },
];

function rows(accounts: Accounts, found = false): readonly CloudOnboardingProviderRow[] {
    return (["chatgpt", "claude", "xai", "gemini", "bedrock", "custom"] as const).map((id) => {
        const mine = found ? FOUND.filter((item) => item.provider === id) : [];
        return {
            id,
            accounts: [
                { id: "personal", label: "maya@example.com", detail: "Private" },
                { id: "work", label: "maya@studio.example", detail: "Team" },
            ].slice(0, accounts[id] ?? 0),
            onOpen: noop,
            ...(mine.length > 0 ? { found: mine } : {}),
        };
    });
}

/** A dialog's callbacks, which the specimens never call. */
const HANDLERS = {
    onWaySelect: noop,
    onSaveToChange: noop,
    onClose: noop,
    onAddAnother: noop,
    onSignInStart: noop,
    onSignInCodeSubmit: noop,
    onSetupTokenSubmit: noop,
    onApiKeySubmit: noop,
    onAwsKeysSubmit: noop,
    onSignInCodeInstead: noop,
    onSignInAddressSubmit: noop,
} as const;

type DialogState = Omit<
    CloudOnboardingProviderDialogProps,
    keyof typeof HANDLERS | "team" | "regionEditable" | "saveToSwitchable"
>;

/** ChatGPT's device sign-in, waiting on the person at OpenAI with the code the server sent. */
const CHATGPT_PLAN: DialogState = {
    provider: "chatgpt",
    ways: ["plan", "key"],
    way: "plan",
    saveTo: "team",
    phase: "waiting",
    signIn: { url: "https://auth.openai.com/codex/device", userCode: "ABCD-1234" },
};

/** A member's own Grok subscription, before they ask for xAI's code. */
const GROK_PLAN: DialogState = {
    provider: "xai",
    ways: ["plan", "key"],
    way: "plan",
    saveTo: "private",
    phase: "idle",
    grokCode: { onKeyInstead: noop },
};

const SHOTS: readonly {
    readonly id: string;
    readonly label: string;
    readonly accounts: Accounts;
    readonly dialog?: DialogState;
    readonly light?: boolean;
    /** A member, who may keep accounts only for themselves. */
    readonly member?: boolean;
    /** What a look at this computer found, under its providers. */
    readonly found?: boolean;
}[] = [
    { id: "o05-ai", label: "Nothing connected", accounts: NONE, light: true },
    {
        id: "o05b-ai-check-first",
        label: "ChatGPT · Check first",
        accounts: NONE,
        light: true,
        dialog: { ...CHATGPT_PLAN, phase: "idle", signIn: undefined, saveTo: "private" },
    },
    {
        id: "o05c-ai-check-again",
        label: "ChatGPT · Another account",
        accounts: ONE,
        light: true,
        dialog: { ...CHATGPT_PLAN, phase: "idle", signIn: undefined, saveTo: "private" },
        member: true,
    },
    {
        id: "o06-ai-chatgpt",
        label: "ChatGPT, plan, waiting on the code",
        accounts: NONE,
        dialog: CHATGPT_PLAN,
        light: true,
    },
    {
        id: "o07-ai-claude",
        label: "Claude, plan",
        accounts: NONE,
        dialog: {
            provider: "claude",
            ways: ["plan", "token", "key"],
            way: "plan",
            saveTo: "team",
            phase: "waiting",
            signIn: { url: "https://claude.ai/oauth/authorize" },
        },
    },
    {
        id: "o08-ai-key",
        label: "ChatGPT, API key",
        accounts: NONE,
        dialog: {
            provider: "chatgpt",
            ways: ["plan", "key"],
            way: "key",
            saveTo: "team",
            phase: "idle",
        },
    },
    {
        id: "o09-ai-success",
        label: "ChatGPT connected",
        accounts: ONE,
        dialog: { ...CHATGPT_PLAN, phase: "done" },
    },
    { id: "o09a-ai-one-account", label: "One ChatGPT account", accounts: ONE },
    {
        id: "o10-ai-two-and-one",
        label: "Two ChatGPT accounts and one Claude",
        accounts: TWO_AND_ONE,
        light: true,
    },
    {
        id: "o11-ai-add-another",
        label: 'ChatGPT from "Add another": the same form as the first',
        accounts: TWO_AND_ONE,
        dialog: CHATGPT_PLAN,
    },
    {
        id: "o11a-ai-private",
        label: 'ChatGPT after "Keep private instead"',
        accounts: NONE,
        dialog: { ...CHATGPT_PLAN, saveTo: "private" },
    },
    // Real states the mockups do not draw, in their style.
    {
        id: "x01-ai-chatgpt-starting",
        label: "ChatGPT, plan, before the server sends the code",
        accounts: NONE,
        dialog: { ...CHATGPT_PLAN, phase: "busy", signIn: undefined },
    },
    {
        id: "x01b-ai-chatgpt-browser-starting",
        label: "ChatGPT, plan in the browser, before the server sends its page",
        accounts: NONE,
        dialog: { ...CHATGPT_PLAN, planBrowser: true, phase: "busy", signIn: undefined },
    },
    {
        id: "x01c-ai-chatgpt-browser",
        label: "ChatGPT, plan in the browser, waiting for it to come back",
        accounts: NONE,
        dialog: {
            ...CHATGPT_PLAN,
            planBrowser: true,
            signIn: { url: "https://auth.openai.com/oauth/authorize" },
        },
    },
    {
        id: "x01d-ai-chatgpt-browser-refused",
        label: "ChatGPT, plan in the browser, a pasted address refused",
        accounts: NONE,
        dialog: {
            ...CHATGPT_PLAN,
            planBrowser: true,
            signIn: { url: "https://auth.openai.com/oauth/authorize" },
            error: "That address isn’t from this sign-in. Copy the whole address again.",
        },
    },
    {
        id: "x02-ai-chatgpt-failed",
        label: "ChatGPT, plan, the sign-in stopped",
        accounts: NONE,
        dialog: {
            ...CHATGPT_PLAN,
            phase: "idle",
            signIn: undefined,
            error: "The code expired. Try again for a new one.",
        },
    },
    {
        id: "x03-ai-claude-token",
        label: "Claude, setup token",
        accounts: NONE,
        member: true,
        dialog: {
            provider: "claude",
            ways: ["token", "key"],
            way: "token",
            saveTo: "computer",
            phase: "idle",
        },
    },
    {
        id: "x03b-ai-claude-install",
        label: "Claude Code · Install or paste a setup token",
        accounts: NONE,
        member: true,
        dialog: {
            provider: "claude",
            ways: ["token", "key"],
            way: "token",
            saveTo: "computer",
            phase: "idle",
            claudeInstall: { busy: false, onStart: noop },
        },
    },
    {
        id: "x04-ai-key-checking",
        label: "ChatGPT, API key being checked",
        accounts: NONE,
        dialog: {
            provider: "chatgpt",
            ways: ["plan", "key"],
            way: "key",
            saveTo: "team",
            phase: "busy",
        },
    },
    {
        id: "x05-ai-key-refused",
        label: "ChatGPT, API key refused",
        accounts: NONE,
        dialog: {
            provider: "chatgpt",
            ways: ["plan", "key"],
            way: "key",
            saveTo: "team",
            phase: "idle",
            error: "OpenAI did not accept this key. Check it is whole and still active.",
        },
    },
    {
        id: "x06-ai-xai",
        label: "xAI, its key alone",
        accounts: NONE,
        dialog: { provider: "xai", ways: ["key"], way: "key", saveTo: "team", phase: "idle" },
    },
    {
        id: "x11-ai-grok",
        label: "Grok subscription, before its code",
        accounts: NONE,
        dialog: GROK_PLAN,
    },
    {
        id: "x12-ai-grok-code",
        label: "Grok subscription, waiting on the code",
        accounts: NONE,
        light: true,
        dialog: {
            ...GROK_PLAN,
            phase: "waiting",
            signIn: { url: "https://accounts.example.com/activate", userCode: "WXYZ-1234" },
            grokCode: { ...GROK_PLAN.grokCode!, expiresAt: Date.now() + 15 * 60_000 },
        },
    },
    {
        id: "x13-ai-grok-elsewhere",
        label: "Grok subscription, started on another device",
        accounts: NONE,
        dialog: { ...GROK_PLAN, grokCode: { ...GROK_PLAN.grokCode!, elsewhere: true } },
    },
    {
        id: "x14-ai-grok-blocked",
        label: "Grok subscription, refused by xAI",
        accounts: NONE,
        dialog: {
            ...GROK_PLAN,
            error: "xAI isn't letting people connect Grok to Happy right now. You can use an xAI API key instead.",
        },
    },
    {
        id: "x10-ai-gemini",
        label: "Google Gemini, API key",
        accounts: NONE,
        dialog: { provider: "gemini", ways: ["key"], way: "key", saveTo: "team", phase: "idle" },
    },
    {
        id: "x07-ai-bedrock",
        label: "Amazon Bedrock, team only",
        accounts: NONE,
        dialog: { provider: "bedrock", ways: ["key"], way: "key", saveTo: "team", phase: "idle" },
    },
    {
        id: "x09-ai-found",
        label: "Found on this computer: named accounts, one that couldn't be imported",
        accounts: NONE,
        found: true,
        light: true,
    },
    {
        id: "x08-ai-member",
        label: "A member: private only, no switch",
        accounts: NONE,
        member: true,
        dialog: { ...CHATGPT_PLAN, saveTo: "private" },
    },
];

function Screen(props: {
    readonly mode: ThemeMode;
    readonly accounts: Accounts;
    readonly dialog?: DialogState;
    readonly member?: boolean;
    readonly found?: boolean;
}) {
    const connected = Object.values(props.accounts).some((count) => count > 0);
    return (
        <ConnectionShell
            add={{ label: "Connect to Happy Cloud", onAdd: noop }}
            items={connections}
            onSelect={noop}
            selectedId="acme"
            windowControls
        >
            <ConnectionSurface active>
                <SetupCover>
                    <CloudOnboardingScreen
                        action={{ label: "Continue", disabled: !connected, onSelect: noop }}
                        appearance={props.mode}
                        currentStep="inference"
                        serverLabel="Acme"
                        steps={cloudOnboardingStepsAt("inference")}
                        view={{
                            kind: "inference",
                            rows: rows(props.accounts, props.found),
                            ...(props.found
                                ? {
                                      discover: {
                                          kind: "found" as const,
                                          busy: false,
                                          onImportAll: noop,
                                      },
                                  }
                                : {}),
                            ...(props.dialog
                                ? {
                                      dialog: {
                                          ...HANDLERS,
                                          ...props.dialog,
                                          regionEditable: !props.member,
                                          saveToSwitchable: !props.member,
                                          team: "Acme",
                                      },
                                  }
                                : {}),
                        }}
                        {...(connected ? {} : { skip: { onSelect: noop } })}
                    />
                </SetupCover>
            </ConnectionSurface>
        </ConnectionShell>
    );
}

function size(window: Window): string {
    return `${String(window.width)}x${String(window.height)}`;
}

function Specimen(props: {
    readonly number: string;
    readonly shot: (typeof SHOTS)[number];
    readonly mode: ThemeMode;
    readonly window: Window;
    readonly children: ReactNode;
}) {
    return (
        <FullScreenSpecimen
            detail={`${props.mode} · ${size(props.window)}`}
            label={props.shot.label}
            number={props.number}
            screen={`${props.shot.id}-${props.mode}-${size(props.window)}`}
            window={props.window}
        >
            <div
                data-chrome="mac"
                style={{
                    height: "100%",
                    overflow: "hidden",
                    position: "relative",
                    transform: "translateZ(0)",
                    width: "100%",
                }}
            >
                <div style={{ containerType: "size", height: "100%", width: "100%" }}>
                    <ThemeScope mode={props.mode}>{props.children}</ThemeScope>
                </div>
                <TrafficLights />
            </div>
        </FullScreenSpecimen>
    );
}

/**
 * Happy Cloud onboarding's AI step, in the real frame: the real rows and the
 * real per-provider dialog with fixture props, one screen per round 4 mockup,
 * named as the mockups are.
 */
export function CloudOnboardingAiPage() {
    const captures = WINDOWS.flatMap((window) =>
        SHOTS.flatMap((shot) =>
            (["dark", ...(shot.light ? (["light"] as const) : [])] as const).map((mode) => ({
                shot,
                mode,
                window,
            })),
        ),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud onboarding's Connect your AI step: rows on the page, one dialog per provider."
            title="Cloud onboarding AI"
        >
            {captures.map((capture, index) => (
                <Specimen
                    key={`${capture.shot.id}-${capture.mode}-${size(capture.window)}`}
                    mode={capture.mode}
                    number={String(index + 1).padStart(2, "0")}
                    shot={capture.shot}
                    window={capture.window}
                >
                    <Screen
                        mode={capture.mode}
                        accounts={capture.shot.accounts}
                        member={capture.shot.member === true}
                        found={capture.shot.found === true}
                        {...(capture.shot.dialog ? { dialog: capture.shot.dialog } : {})}
                    />
                </Specimen>
            ))}
        </ComponentPage>
    );
}
