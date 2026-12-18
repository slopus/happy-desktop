import type { ReactNode } from "react";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatAvatar,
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
    CHAT_V5,
    CHAT_V5_LEAD,
    type ChatItem,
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
const CLAUDE_MAX = {
    kind: "connected",
    account: { id: "acct-claude", label: "Claude Max (priya@tallyhq.io)", detail: "Claude Code" },
} as const;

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

/** The code step, live: GitHub and GitLab, and the other tools by job. */
function codeStep(
    gitlab: { connected?: boolean; busy?: boolean } = {},
): CloudOnboardingChatStepProps {
    return {
        id: "plugins",
        kind: "plugins",
        serverLabel: "tallyhq",
        view: {
            kind: "plugins",
            github: { image: null, connected: false, app: true, onConnect: noop },
            gitlab: {
                image: null,
                connected: gitlab.connected ?? false,
                busy: gitlab.busy ?? false,
                onConnect: noop,
            },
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
        },
        action: { label: "Continue", onSelect: noop },
        later: { onSelect: noop },
    };
}

/** The live state of each step that is still open, by gate. */
type Live = Partial<Record<string, CloudOnboardingChatStepProps>>;

const LIVE: Live = {
    computer: computerStep({}),
    inference: { ...aiStep({}), view: { kind: "inference", rows: FOUND(READY, READY) } },
    plugins: codeStep(),
    mobileApp: PHONE,
};

/*
 * chat-v5-lead, verbatim, with the code step after the AI one, which the
 * prompt asks for since that transcript was made: the agent's line and the
 * server's result for it are this fixture's, everything else is the model's.
 */
const CODE_OFFER: ChatItem = {
    role: "agent",
    kind: "reply",
    step: "plugins",
    focus: "gitlab",
    text: "Next is your code. Your code is on GitLab, so connect it here and agents can work on your merge requests and follow CI.",
};
const CODE_DONE: ChatItem = {
    role: "user",
    kind: "step",
    step: "plugins",
    outcome: "done",
    text: "Connected GitLab (tallyhq)",
};
const AI_DONE = CHAT_V5_LEAD.items.findIndex(
    (item) => item.role === "user" && item.kind === "step" && item.step === "inference",
);
const CHAT_LEAD: ChatTranscript = {
    ...CHAT_V5_LEAD,
    items: [
        ...CHAT_V5_LEAD.items.slice(0, AI_DONE + 1),
        CODE_OFFER,
        CODE_DONE,
        ...CHAT_V5_LEAD.items.slice(AI_DONE + 1),
    ],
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
        const result = after.findIndex(
            (next) => next.role === "user" && next.kind === "step" && next.step === item.step,
        );
        const again = after.findIndex((next) => next.role === "agent" && next.step === item.step);
        const kind = item.step as CloudOnboardingChatStepKind;
        const focus = item.focus ? { focus: item.focus } : {};
        const outcome = after[result];
        const step: CloudOnboardingChatStepProps =
            again !== -1 && (result === -1 || again < result)
                ? { id: item.step, kind, ...focus, superseded: true }
                : outcome
                  ? {
                        id: item.step,
                        kind,
                        ...focus,
                        result: { outcome: outcome.outcome ?? "done", label: outcome.text },
                    }
                  : {
                        id: item.step,
                        kind,
                        ...(live[item.step] ?? LIVE[item.step]),
                        ...focus,
                    };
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

/** The count of items through the first one that matches. */
const through = (match: (item: ChatItem) => boolean): number =>
    CHAT_LEAD.items.findIndex(match) + 1;
const PAIR = through((item) => item.role === "agent" && item.step === "computer");
const AI = through((item) => item.role === "agent" && item.step === "inference");
const CODE = through((item) => item.role === "agent" && item.step === "plugins");
const PHONE_AT = through((item) => item.role === "agent" && item.step === "mobileApp");
const ALL = CHAT_LEAD.items.length;

const LOOKING: Live = {
    inference: {
        ...aiStep({}),
        view: { kind: "inference", rows: rows(), discover: { kind: "searching" } },
    },
};
const IMPORTING: Live = {
    inference: {
        ...aiStep({}),
        view: { kind: "inference", rows: FOUND({ kind: "importing" }, READY) },
    },
};
const IMPORTED_LIVE: Live = {
    inference: { ...aiStep({}), view: { kind: "inference", rows: FOUND(CLAUDE_MAX, READY) } },
};
const PAIRING: Live = {
    computer: computerStep({ progress: { kind: "working", label: "Joining" } }),
};
const CODE_BUSY: Live = { plugins: codeStep({ busy: true }) };
const CODE_CONNECTED: Live = { plugins: codeStep({ connected: true }) };

/** The lead's chat, moment by moment. */
const FLOW: readonly Specimen[] = [
    {
        name: "opening",
        label: "a Opening",
        detail: "chat-v5-lead · the agent's first message and its options",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, 1),
    },
    {
        name: "tapped",
        label: "b Tapped",
        detail: "the options give way to Priya's answer and the dots, in their room; nothing above moves",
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
        detail: "the agent asks for the computer step: its card under its words, one run, one face",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, PAIR),
    },
    {
        name: "pairing",
        label: "e Pairing",
        detail: "Use this Mac tapped · the same card, working",
        chat: chatAt(CHAT_LEAD, PAIR, PAIRING),
    },
    {
        name: "paired",
        label: "f Paired",
        detail: "the server's result in a read: the same card, the same size, its row now the result",
        chat: chatAt(CHAT_LEAD, PAIR + 1),
    },
    {
        name: "looking-for-ai",
        label: "g Looking",
        detail: "the agent asks for the AI step; the look at this Mac starts, in the rows' room",
        chat: chatAt(CHAT_LEAD, AI, LOOKING),
    },
    {
        name: "found-ai",
        label: "h Found",
        detail: "Claude Code and Codex signed in on this Mac, one Import each, in the same room",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, AI),
    },
    {
        name: "importing",
        label: "i Importing",
        detail: "Import on Claude Code tapped · the row works in place",
        chat: chatAt(CHAT_LEAD, AI, IMPORTING),
    },
    {
        name: "imported-live",
        label: "j Imported",
        detail: "the row Connected; the buttons stay, Continue in Later's place",
        chat: chatAt(CHAT_LEAD, AI, IMPORTED_LIVE),
    },
    {
        name: "imported",
        label: "k Imported (server result)",
        detail: "the server's result in a read: the same card, done in place",
        chat: chatAt(CHAT_LEAD, AI + 1),
    },
    {
        name: "code-card",
        label: "l Connect your code",
        detail: "after the AI, the code step, GitLab first (the agent's focus): GitHub and GitLab as two rows, Other tools, Later",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, CODE),
    },
    {
        name: "code-connecting",
        label: "m Connecting GitLab",
        detail: "Connect on GitLab tapped · its sign-in in the browser; the row works in place",
        chat: chatAt(CHAT_LEAD, CODE, CODE_BUSY),
    },
    {
        name: "code-done",
        label: "n Connected GitLab",
        detail: "the server's result in a read: the same card, done in place",
        chat: chatAt(CHAT_LEAD, CODE + 1),
    },
    {
        name: "phone-and-question",
        label: "o A question beside a card",
        detail: "the phone card stays live while Priya asks about the per-seat price",
        chat: chatAt(CHAT_LEAD, PHONE_AT + 1),
    },
    {
        name: "answered",
        label: "p Answered",
        detail: "the agent answers and asks for the phone again: the card above says Continued below",
        chat: chatAt(CHAT_LEAD, PHONE_AT + 2),
    },
    {
        name: "complete",
        label: "q Complete",
        detail: "the agent called onboarding_complete, which the server takes only with no required step pending: its last line, then Complete, which opens the Chief of Staff",
        modes: ["light", "dark"],
        chat: chatAt(CHAT_LEAD, ALL),
    },
    {
        name: "second-device",
        label: "r Same chat, second device",
        tall: true,
        detail: "opened fresh on another Desktop: the transcript places every card; each card's state is the server's",
        chat: chatAt(CHAT_LEAD, CODE),
    },
];

const SPECIMENS: readonly Specimen[] = [
    ...FLOW,
    ...CHAT_V5.map(
        (chat): Specimen => ({
            name: `v5-${chat.persona}`,
            tall: true,
            label: `v5 ${chat.persona}`,
            detail: `chat-v5-${chat.persona} · the whole chat: questions and step cards as the agent interleaved them`,
            chat: chatAt(
                chat.persona === "lead" ? CHAT_LEAD : chat,
                chat.persona === "lead" ? ALL : chat.items.length,
            ),
        }),
    ),
];

/** The transitions, for stepping through on one live chat. */
const TRANSITIONS: readonly { readonly name: string; readonly chat: Chat }[] = [
    { name: "opening", chat: chatAt(CHAT_LEAD, 1) },
    { name: "tap-to-reply", chat: chatAt(CHAT_LEAD, 2) },
    { name: "reply-arrives", chat: chatAt(CHAT_LEAD, 3) },
    { name: "pair-card", chat: chatAt(CHAT_LEAD, PAIR) },
    { name: "pairing", chat: chatAt(CHAT_LEAD, PAIR, PAIRING) },
    { name: "paired", chat: chatAt(CHAT_LEAD, PAIR + 1) },
    { name: "poll-refresh", chat: chatAt(CHAT_LEAD, PAIR + 1) },
    { name: "ai-looking", chat: chatAt(CHAT_LEAD, AI, LOOKING) },
    { name: "ai-found", chat: chatAt(CHAT_LEAD, AI) },
    { name: "ai-importing", chat: chatAt(CHAT_LEAD, AI, IMPORTING) },
    { name: "ai-imported-live", chat: chatAt(CHAT_LEAD, AI, IMPORTED_LIVE) },
    { name: "ai-imported", chat: chatAt(CHAT_LEAD, AI + 1) },
    { name: "code-card", chat: chatAt(CHAT_LEAD, CODE) },
    { name: "code-connecting", chat: chatAt(CHAT_LEAD, CODE, CODE_BUSY) },
    { name: "code-connected-live", chat: chatAt(CHAT_LEAD, CODE, CODE_CONNECTED) },
    { name: "code-done", chat: chatAt(CHAT_LEAD, CODE + 1) },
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
