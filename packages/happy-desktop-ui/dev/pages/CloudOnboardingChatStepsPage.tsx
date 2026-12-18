import type { ReactNode } from "react";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatAvatar,
    type CloudOnboardingChatInput,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import { useState } from "react";
import type {
    CloudOnboardingChatStepKind,
    CloudOnboardingChatStepProps,
} from "../../src/CloudOnboardingChatStep";
import type { CloudOnboardingComputerBodyProps } from "../../src/CloudOnboardingComputer";
import type {
    CloudOnboardingDiscoveredItem,
    CloudOnboardingProviderRow,
} from "../../src/CloudOnboardingProviderRows";
import type { CloudOnboardingView } from "../../src/CloudOnboardingScreen";
import { ThemeScope } from "../../src/ThemeScope";
import {
    CHAT_V4,
    CHAT_V4_LEAD as CHAT_LEAD,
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
        id: "inference",
        kind: "inference",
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
        id: "computer",
        kind: "computer",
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

const PHONE: CloudOnboardingChatStepProps = {
    id: "mobileApp",
    kind: "mobileApp",
    serverLabel: "tallyhq",
    view: {
        kind: "mobileApp",
        appStoreUrl: "https://apps.apple.com/app/happy-coding/id6748571505",
        playStoreUrl: "https://play.google.com/store/apps/details?id=com.slopus.happy",
        registered: false,
        email: "priya@tallyhq.io",
    },
    later: { onSelect: noop },
};

/** The live state of each step that is still open, by gate. */
type Live = Partial<Record<string, CloudOnboardingChatStepProps>>;

const LIVE: Live = {
    computer: computerStep({}),
    inference: { ...aiStep({}), view: { kind: "inference", rows: FOUND(READY, READY) } },
    mobileApp: PHONE,
};

type Chat = Omit<CloudOnboardingChatProps, "appearance">;
const HANDLERS = {
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onComplete: noop,
    onRetry: noop,
} as const;
const avatar: CloudOnboardingChatAvatar = "founder";

/**
 * The chat after the transcript's first `count` items, as the client draws a
 * read of it: an agent item that asked for a step ends with that step's card,
 * done or skipped once the server's result for it came, pointing further down
 * when the agent asked for it again, and otherwise live; the result itself is
 * no bubble. Under the last item, what it asks for.
 */
function chatAt(chat: ChatTranscript, count: number, live: Live = {}): Chat {
    const shown = chat.items.slice(0, count);
    const messages = shown.flatMap((item, index): CloudOnboardingChatMessage[] => {
        if (item.kind === "step" && item.role === "user") return [];
        const id = `m${String(index)}`;
        if (item.role !== "agent" || !item.step) return [{ id, role: item.role, text: item.text }];
        const after = shown.slice(index + 1);
        const result = after.findIndex((next) => next.kind === "step" && next.step === item.step);
        const again = after.findIndex((next) => next.role === "agent" && next.step === item.step);
        const kind = item.step as CloudOnboardingChatStepKind;
        const outcome = after[result];
        const step: CloudOnboardingChatStepProps =
            again !== -1 && (result === -1 || again < result)
                ? { id: item.step, kind, superseded: true }
                : outcome
                  ? {
                        id: item.step,
                        kind,
                        result: { outcome: outcome.outcome ?? "done", label: outcome.text },
                    }
                  : { id: item.step, kind, ...(live[item.step] ?? LIVE[item.step]) };
        return [{ id, role: "agent", text: item.text, step }];
    });
    const last = shown.at(-1);
    const open = last?.role === "agent" && last.step !== undefined;
    return {
        ...HANDLERS,
        avatar,
        messages,
        working: last?.role === "user",
        input:
            last?.role === "agent" && last.options
                ? { kind: "options", options: last.options.map((label) => ({ id: label, label })) }
                : open
                  ? { kind: "text", value: "", placeholder: "Or ask anything" }
                  : { kind: "none" },
        ...(last?.kind === "complete" ? { complete: {} } : {}),
    };
}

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

const ALL = CHAT_LEAD.items.length;
const IMPORTING = {
    ...aiStep({}),
    view: {
        kind: "inference",
        rows: FOUND({ kind: "importing" }, READY),
    },
} satisfies CloudOnboardingChatStepProps;

/** The lead's chat, moment by moment: each pair of neighbours is one transition. */
const FLOW: readonly Specimen[] = [
    {
        name: "opening",
        label: "a Opening",
        detail: "chat-v4-lead · the agent's first message and its options",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, 1),
    },
    {
        name: "tapped",
        label: "b Tapped",
        detail: "after a · the options give way to Priya's answer, the dots where they were; nothing above moves",
        chat: chatAt(CHAT_LEAD, 2),
    },
    {
        name: "typed-reply",
        label: "c Typed reply",
        detail: "Priya typed her own answer to the options; Happy is writing",
        chat: chatAt(CHAT_LEAD, 4),
    },
    {
        name: "pair-card",
        label: "d Pair card",
        detail: "the agent asks for the computer step mid-conversation: its card under its words, one run, one face; text may still be typed",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, 5),
    },
    {
        name: "pairing",
        label: "e Pairing",
        detail: "Use this Mac tapped · the card works in place",
        chat: chatAt(CHAT_LEAD, 5, {
            computer: computerStep({ progress: { kind: "working", label: "Joining" } }),
        }),
    },
    {
        name: "paired",
        label: "f Paired",
        detail: "after e · the server's result came in a read: the same card, done in place, at the height it had; Happy writes on",
        chat: chatAt(CHAT_LEAD, 6),
    },
    {
        name: "import-ai",
        label: "g Import AI",
        detail: "the agent asks for the AI step: Claude Code and Codex found on this Mac, one Import each",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, 7),
    },
    {
        name: "importing",
        label: "h Importing",
        detail: "Import on Claude Code tapped · the row works in place",
        chat: chatAt(CHAT_LEAD, 7, { inference: IMPORTING }),
    },
    {
        name: "imported",
        label: "i Imported",
        detail: "after h · the card done in place: Imported Claude Max (Claude Code)",
        chat: chatAt(CHAT_LEAD, 8),
    },
    {
        name: "phone-and-question",
        label: "j A question beside a card",
        detail: "the phone card stays live while Priya asks about GitLab and seats",
        chat: chatAt(CHAT_LEAD, 10),
    },
    {
        name: "answered",
        label: "k Answered",
        detail: "the agent answers and asks about the phone with options; the phone card above stays where it was",
        chat: chatAt(CHAT_LEAD, 11),
    },
    {
        name: "complete",
        label: "l Complete",
        detail: "the agent called onboarding_complete, which the server takes only with no required step pending: its send-off, then Complete, which opens the Chief of Staff",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, ALL),
    },
    {
        name: "second-device",
        label: "m Same chat, second device",
        tall: true,
        detail: "opened fresh on another Desktop: the transcript read from the account places every card; each card's state is the server's",
        chat: chatAt(CHAT_LEAD, 8),
    },
];

const SPECIMENS: readonly Specimen[] = [
    ...FLOW,
    ...CHAT_V4.map(
        (chat): Specimen => ({
            name: `v4-${chat.persona}`,
            tall: true,
            label: `v4 ${chat.persona}`,
            detail: `chat-v4-${chat.persona} · the whole chat: questions and step cards as the agent interleaved them`,
            chat: chatAt(chat, chat.items.length),
        }),
    ),
];

/** The transitions, for stepping through on one live chat: each with what it shows after. */
const TRANSITIONS: readonly { readonly name: string; readonly chat: Chat }[] = [
    { name: "opening", chat: chatAt(CHAT_LEAD, 1) },
    { name: "tap-to-reply", chat: chatAt(CHAT_LEAD, 2) },
    { name: "reply-arrives", chat: chatAt(CHAT_LEAD, 3) },
    { name: "pair-card", chat: chatAt(CHAT_LEAD, 5) },
    {
        name: "pairing",
        chat: chatAt(CHAT_LEAD, 5, {
            computer: computerStep({ progress: { kind: "working", label: "Joining" } }),
        }),
    },
    { name: "card-done", chat: chatAt(CHAT_LEAD, 6) },
    { name: "poll-refresh", chat: chatAt(CHAT_LEAD, 6) },
    { name: "ai-card", chat: chatAt(CHAT_LEAD, 7) },
    { name: "importing", chat: chatAt(CHAT_LEAD, 7, { inference: IMPORTING }) },
    { name: "imported", chat: chatAt(CHAT_LEAD, 8) },
];

/** One chat that steps through the transitions on Next, for frame captures. */
function LiveChat() {
    const [at, atSet] = useState(0);
    const moment = TRANSITIONS[at]!;
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
                data-live-next={at + 1 < TRANSITIONS.length ? TRANSITIONS[at + 1]!.name : ""}
                onClick={() => atSet((at + 1) % TRANSITIONS.length)}
                type="button"
            >
                Next: {TRANSITIONS[(at + 1) % TRANSITIONS.length]!.name}
            </button>
            <div data-live-at={moment.name} data-screen="live" style={WINDOW}>
                {frame(
                    <ThemeScope mode="light">
                        <CloudOnboardingChat appearance="light" {...moment.chat} />
                    </ThemeScope>,
                )}
            </div>
        </div>
    );
}

export function CloudOnboardingChatStepsPage() {
    let count = 0;
    const specimens = SPECIMENS.flatMap((specimen) =>
        (specimen.modes ?? ["light"]).map((mode) => {
            // The flow is numbered in its order; each full chat is named for its persona.
            const screen = FLOW.includes(specimen)
                ? `final-${String(++count).padStart(2, "0")}-${specimen.name}-${mode}`
                : specimen.name;
            return { ...specimen, mode, screen };
        }),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One agent-driven onboarding chat that interleaves questions and setup: a step's card stands under the agent message that asked for it, live, then done or skipped in the same place."
            title="CloudOnboardingChatStep"
        >
            <LiveChat />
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
