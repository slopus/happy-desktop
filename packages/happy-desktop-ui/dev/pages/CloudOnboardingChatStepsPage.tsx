import type { ReactNode } from "react";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatAvatar,
    type CloudOnboardingChatInput,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import {
    HAPPY_CLOUD_ONBOARDING_CHAT_LANDING,
    happyCloudOnboardingChatSteps,
    type HappyAgentOnboardingGate,
} from "happy-desktop-state";
import type { CloudOnboardingChatStepProps } from "../../src/CloudOnboardingChatStep";
import type { CloudOnboardingComputerBodyProps } from "../../src/CloudOnboardingComputer";
import type {
    CloudOnboardingDiscoveredItem,
    CloudOnboardingProviderRow,
} from "../../src/CloudOnboardingProviderRows";
import type { CloudOnboardingView } from "../../src/CloudOnboardingScreen";
import { ThemeScope } from "../../src/ThemeScope";
import {
    CHAT_V3,
    CHAT_V3_LEAD as CHAT_LEAD,
    type ChatTranscript,
} from "../cloudOnboardingChatTranscripts";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-409";

const WINDOW = { height: 760, width: 1100 } as const;
/** A window tall enough for a whole conversation and the card under it. */
const TALL = { height: 2600, width: 1100 } as const;
const noop = () => undefined;

function frame(children: ReactNode) {
    return (
        <div
            style={{
                height: "100%",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}

/** The transcript's first `count` items, drawn as the chat draws them. */
function messages(chat: ChatTranscript, count = chat.items.length): CloudOnboardingChatMessage[] {
    return chat.items.slice(0, count).map((item, index) => ({
        id: `m${String(index)}`,
        role: item.role,
        text: item.text,
    }));
}

/** What the agent's last shown message asks for. */
function inputAfter(chat: ChatTranscript, count: number): CloudOnboardingChatInput {
    const last = chat.items[count - 1];
    return last?.role === "agent" && last.options
        ? {
              kind: "options",
              options: last.options.map((label) => ({ id: label, label })),
          }
        : { kind: "none" };
}

const agent = (id: string, text: string): CloudOnboardingChatMessage => ({
    id,
    role: "agent",
    text,
});

function rows(chatgpt?: string): CloudOnboardingProviderRow[] {
    return [
        {
            id: "chatgpt",
            accounts: chatgpt
                ? [{ id: "acct-chatgpt", label: chatgpt, detail: "ChatGPT Plus" }]
                : [],
            onOpen: noop,
        },
        { id: "claude", accounts: [], onOpen: noop },
        { id: "xai", accounts: [], onOpen: noop },
        { id: "bedrock", accounts: [], onOpen: noop },
        { id: "custom", accounts: [], onOpen: noop },
    ];
}

const PROVIDER_DIALOG = {
    provider: "chatgpt",
    ways: ["plan", "key"],
    way: "plan",
    team: "tallyhq",
    saveTo: "team",
    saveToSwitchable: false,
    regionEditable: false,
    onWaySelect: noop,
    onSaveToChange: noop,
    onClose: noop,
    onSignInStart: noop,
    onSignInCodeSubmit: noop,
    onSetupTokenSubmit: noop,
    onApiKeySubmit: noop,
    onAwsKeysSubmit: noop,
} as const;

function aiStep(view: Partial<Extract<CloudOnboardingView, { kind: "inference" }>>) {
    return {
        id: "gate-inference",
        serverLabel: "tallyhq",
        view: { kind: "inference", rows: rows(), ...view },
        action: { label: "Continue", onSelect: noop },
        later: { onSelect: noop },
    } satisfies CloudOnboardingChatStepProps;
}

function computerStep(
    body: Partial<CloudOnboardingComputerBodyProps>,
    action?: CloudOnboardingChatStepProps["action"],
): CloudOnboardingChatStepProps {
    return {
        id: "gate-computer",
        serverLabel: "tallyhq",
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
        ...(action ? { action } : {}),
        later: { onSelect: noop },
    };
}

const COMMAND = {
    kind: "ready",
    unix: "curl -fsSL https://tallyhq.happy.engineering/join/7Q2K-9XWM | sh",
    windows: "irm https://tallyhq.happy.engineering/join/7Q2K-9XWM.ps1 | iex",
} as const;

type Gate = HappyAgentOnboardingGate;
const common = {
    scope: "member",
    requirement: "optional",
    blocking: false,
    canComplete: true,
} as const;

/** The server's gates as the account reads them at one moment of Priya's setup. */
function gates(computer: Gate["status"], inference: Gate["status"]): Gate[] {
    return [
        {
            ...common,
            id: "inference",
            kind: "inference",
            status: inference,
            connected: inference === "done" ? ["claude"] : [],
            signedIn: inference === "done" ? ["claude"] : [],
        },
        {
            ...common,
            id: "computer",
            kind: "computer",
            status: computer,
            own: computer === "done",
            shared: false,
            computers:
                computer === "done"
                    ? [
                          {
                              id: "c1",
                              name: "Priya's MacBook Pro",
                              access: "private",
                              status: "online",
                              os: "macos",
                              runsWork: true,
                          },
                      ]
                    : [],
            owner: true,
        },
    ];
}

/**
 * The chat at one moment: the conversation, then the steps as the server's
 * gates say they stand, through the same function every device uses.
 */
function chatAt(
    chat: ChatTranscript,
    at: readonly Gate[],
    pairsHere = true,
): { messages: CloudOnboardingChatMessage[]; current?: Gate; here: boolean } {
    const steps = happyCloudOnboardingChatSteps({ gates: at, pairsHere });
    return {
        messages: [...messages(chat), ...steps.messages],
        ...(steps.current ? { current: steps.current.gate } : {}),
        here: steps.current?.here ?? true,
    };
}

const FOUND = (
    claude: CloudOnboardingDiscoveredItem["state"],
    codex: CloudOnboardingDiscoveredItem["state"],
): CloudOnboardingProviderRow[] => [
    {
        id: "chatgpt",
        accounts: [],
        onOpen: noop,
        found: [
            {
                id: "f-codex",
                provider: "chatgpt",
                label: "Subscription (priya@tallyhq.io, Plus)",
                detail: "Codex CLI",
                state: codex,
            },
        ],
    },
    {
        id: "claude",
        accounts: claude.kind === "connected" ? [claude.account] : [],
        onOpen: noop,
        found: [
            {
                id: "f-claude",
                provider: "claude",
                label: "Claude Max (priya@tallyhq.io)",
                detail: "Claude Code",
                state: claude,
            },
        ],
    },
    { id: "xai", accounts: [], onOpen: noop },
    { id: "bedrock", accounts: [], onOpen: noop },
    { id: "custom", accounts: [], onOpen: noop },
];

const READY = { kind: "ready", busy: false, onImport: noop } as const;

const OPENING = chatAt(CHAT_LEAD, gates("open", "open"));
const PAIRED = chatAt(CHAT_LEAD, gates("done", "open"));
const SKIPPED_PAIRING = chatAt(CHAT_LEAD, gates("skipped", "open"));
const ALL_DONE = chatAt(CHAT_LEAD, gates("done", "done"));

type Chat = Omit<CloudOnboardingChatProps, "appearance">;
const HANDLERS = {
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onComplete: noop,
    onRetry: noop,
} as const;

interface Specimen {
    /** The capture's file name, without the appearance. */
    readonly name: string;
    /** Tall enough for the whole conversation, as a fresh device opens it. */
    readonly tall?: true;
    readonly label: string;
    readonly detail: string;
    readonly chat: Chat;
    readonly modes?: readonly ("light" | "dark")[];
}

const avatar: CloudOnboardingChatAvatar = "founder";
const at = (moment: ReturnType<typeof chatAt>, step?: CloudOnboardingChatStepProps): Chat => ({
    ...HANDLERS,
    avatar,
    messages: moment.messages,
    working: step === undefined,
    input: { kind: "none" },
    ...(step ? { step } : {}),
});

const SPECIMENS: readonly Specimen[] = [
    {
        name: "opening",
        label: "a Opening",
        detail: "chat-lead · the agent's first message and its options",
        modes: ["light", "dark"],
        chat: {
            ...HANDLERS,
            avatar,
            messages: messages(CHAT_LEAD, 1),
            working: false,
            input: inputAfter(CHAT_LEAD, 1),
        },
    },
    {
        name: "typed-reply",
        label: "b Typed reply",
        detail: "chat-lead · Priya typed her own answer; the agent answered it and offers the next step",
        chat: {
            ...HANDLERS,
            avatar,
            messages: messages(CHAT_LEAD, 9),
            working: false,
            input: inputAfter(CHAT_LEAD, 9),
        },
    },
    {
        name: "complete",
        label: "c Complete",
        detail: "chat-lead · onboarding_complete: Complete under the agent's last message",
        chat: {
            ...HANDLERS,
            avatar,
            messages: messages(CHAT_LEAD),
            working: false,
            input: { kind: "none" },
            complete: {},
        },
    },
    {
        name: "pair-computer",
        label: "d Pair computer",
        detail: "after Complete · gates: computer open, AI open · the computer first, on Desktop: Use this Mac, Advanced, Later",
        modes: ["light", "dark"],
        chat: at(OPENING, computerStep({})),
    },
    {
        name: "pairing",
        label: "e Pairing",
        detail: "Use this Mac tapped · the app sets this Mac up and joins it",
        chat: at(OPENING, computerStep({ progress: { kind: "working", label: "Joining" } })),
    },
    {
        name: "pairing-by-command",
        label: "e2 Pairing by command",
        detail: "Advanced · another machine: the one-time command, the machine joining under it",
        chat: at(
            OPENING,
            computerStep(
                {
                    setup: "command",
                    access: "private",
                    command: COMMAND,
                    computers: [
                        { id: "c1", name: "priya-mbp", os: "mac", state: { kind: "joining" } },
                    ],
                    onLocal: noop,
                },
                { label: "Continue", disabled: true, onSelect: noop },
            ),
        ),
    },
    {
        name: "paired-import-ai",
        label: "f Paired, import AI",
        detail: "gates: computer done · Paired, said from the server's computer; the AI step finds Claude Code and Codex signed in on this Mac, one Import each",
        modes: ["light", "dark"],
        chat: at(PAIRED, {
            ...aiStep({}),
            view: { kind: "inference", rows: FOUND(READY, READY) },
        }),
    },
    {
        name: "looking-for-ai",
        label: "f2 Looking",
        detail: "the AI step comes on screen · the look at this Mac, started as the card comes",
        chat: at(PAIRED, {
            ...aiStep({}),
            view: { kind: "inference", rows: rows(), discover: { kind: "searching" } },
        }),
    },
    {
        name: "imported",
        label: "g Imported",
        detail: "Import on Claude Code tapped · the account the agents run on; the step moves on by itself",
        chat: at(PAIRED, {
            ...aiStep({}),
            view: {
                kind: "inference",
                rows: FOUND(
                    {
                        kind: "connected",
                        account: {
                            id: "acct-claude",
                            label: "Claude Max (priya@tallyhq.io)",
                            detail: "Claude Code",
                        },
                    },
                    READY,
                ),
            },
        }),
    },
    {
        name: "landing-chief",
        label: "h Landing",
        detail: "gates: both done · Happy's last line and the dots while the server completes; the next frame is the Chief of Staff's chat",
        modes: ["light", "dark"],
        chat: {
            ...at(ALL_DONE),
            messages: [...ALL_DONE.messages, agent("landing", HAPPY_CLOUD_ONBOARDING_CHAT_LANDING)],
        },
    },
    {
        name: "pairing-skipped",
        label: "i Pairing skipped",
        detail: "gates: computer skipped (the server's skip) · nothing to import: Connect ChatGPT, then Use something else, Later",
        chat: at(SKIPPED_PAIRING, aiStep({})),
    },
    {
        name: "chatgpt-signing-in",
        label: "i2 Signing in",
        detail: "Connect ChatGPT tapped · ChatGPT's own sign-in in the browser; the card waits, with Cancel",
        chat: at(
            SKIPPED_PAIRING,
            aiStep({
                dialog: {
                    ...PROVIDER_DIALOG,
                    planBrowser: true,
                    phase: "waiting",
                    signIn: { url: "https://auth.openai.com/oauth/authorize" },
                },
            }),
        ),
    },
    {
        name: "something-else",
        label: "i3 Something else",
        detail: "Use something else · the other providers, each opening its own form",
        chat: at(SKIPPED_PAIRING, {
            ...aiStep({}),
            view: { kind: "inference", rows: rows().filter((row) => row.id !== "chatgpt") },
        }),
    },
    {
        name: "second-device",
        label: "j Same chat, second device",
        tall: true,
        detail: "opened fresh at f (a restart, a cleared profile, another Desktop): the conversation read from the account, the steps rebuilt from the same gates, the same step on screen",
        // The gates as a second read of GET /v0/onboarding brings them.
        chat: at(chatAt(CHAT_LEAD, JSON.parse(JSON.stringify(gates("done", "open"))) as Gate[]), {
            ...aiStep({}),
            view: { kind: "inference", rows: FOUND(READY, READY) },
        }),
    },
    {
        name: "on-a-phone",
        label: "k On a phone",
        detail: "the model for a device that can't pair · the computer step says where it's done (mobile draws its own card later)",
        chat: (() => {
            const phone = chatAt(CHAT_LEAD, gates("open", "open"), false);
            return { ...at(phone), working: false };
        })(),
    },
    ...CHAT_V3.map(
        (chat): Specimen => ({
            name: `v3-${chat.persona}`,
            tall: true,
            label: `v3 ${chat.persona}`,
            detail: `chat-v3-${chat.persona} · the whole conversation, then the step that follows it: the computer`,
            chat: at(chatAt(chat, gates("open", "open")), {
                ...computerStep({}),
                serverLabel: chat.server,
            }),
        }),
    ),
];

export function CloudOnboardingChatStepsPage() {
    const flow = SPECIMENS.filter((specimen) => !specimen.name.startsWith("v3-"));
    let count = 0;
    const specimens = SPECIMENS.flatMap((specimen) =>
        (specimen.modes ?? ["light"]).map((mode) => {
            // The flow is numbered in its order; each full chat is named for its persona.
            const screen = flow.includes(specimen)
                ? `final-${String(++count).padStart(2, "0")}-${specimen.name}-${mode}`
                : specimen.name;
            return { ...specimen, mode, screen };
        }),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The whole onboarding in the onboarding chat: the conversation, then every setup gate the server still asks for, as cards in the dock, in one fixed order derived from the server's gates."
            title="CloudOnboardingChatStep"
        >
            {specimens.map((specimen, index) => (
                <FullScreenSpecimen
                    detail={`${specimen.mode} · ${specimen.detail}`}
                    key={specimen.screen}
                    label={`${specimen.label} · ${specimen.mode}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={specimen.screen}
                    window={specimen.tall ? TALL : WINDOW}
                >
                    {frame(
                        <ThemeScope mode={specimen.mode}>
                            <CloudOnboardingChat appearance={specimen.mode} {...specimen.chat} />
                        </ThemeScope>,
                    )}
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
