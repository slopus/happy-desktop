/*
 * Recording kit, not for main: a scripted transcript replayed on one mounted
 * chat, with every card in a fixture state, for videos and screenshots. The
 * played page is `pages/CloudOnboardingChatPlayPage.tsx`.
 */
import { useState, type ReactNode } from "react";
import {
    agentAuthor,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationMessageEntry,
} from "happy-desktop-state";
import { AppShell } from "../src/AppShell";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatAvatar,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../src/CloudOnboardingChat";
import type {
    CloudOnboardingChatStepKind,
    CloudOnboardingChatStepProps,
} from "../src/CloudOnboardingChatStep";
import type { CloudOnboardingChatThemeId } from "../src/CloudOnboardingChatThemes";
import { ConversationDock } from "../src/ConversationDock";
import { ConversationView } from "../src/ConversationView";
import { Sidebar } from "../src/Sidebar";
import { themeCrossfade } from "../src/themeCrossfade";
import { ThemeScope } from "../src/ThemeScope";
import { stepCardFixture } from "./cloudOnboardingStepCardFixtures";
import {
    CHAT_V5,
    CHAT_V10,
    CHAT_V8_LEAD,
    type ChatItem,
    type ChatTranscript,
} from "./cloudOnboardingChatTranscripts";
import { ComponentPage, FullScreenSpecimen } from "./kit";

export const componentNumber = "C-409";

export const WINDOW = { height: 760, width: 1100 } as const;
/** A window tall enough for a whole conversation and every card in it. */
const TALL = { height: 3400, width: 1100 } as const;
const noop = () => undefined;

export function frame(children: ReactNode) {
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

/** The card of each step, by the transcript's gate, in `cloudOnboardingStepCardFixtures`. */
const CARD_OF: Readonly<Record<string, string>> = {
    computer: "computer",
    inference: "inference",
    plugins: "plugins",
    mobileApp: "mobileApp",
    teammates: "other",
};

/** A step's card in one of its fixture states. */
function card(step: string, state: string): CloudOnboardingChatStepProps {
    return stepCardFixture(CARD_OF[step] ?? step, state);
}

/** How a step's card first stands when the agent asks for it. */
const OPENING: Readonly<Record<string, string>> = {
    computer: "idle",
    inference: "idle-found",
    plugins: "idle",
    mobileApp: "idle",
    teammates: "idle",
};

/** The fixture state a step's finished card keeps its rows from, where it is not `done`. */
const DONE_FROM: Readonly<Record<string, string>> = {
    // The transcript's result is a copied link: no invite was sent by email.
    teammates: "skipped",
};

/** The state of each step that is still open, by gate, where it is not its opening one. */
export type Live = Partial<Record<string, string>>;

type Chat = Omit<CloudOnboardingChatProps, "appearance">;
const HANDLERS = {
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onThemeChoose: noop,
    onThemePick: noop,
    onComplete: noop,
    onRetry: noop,
} as const;
const avatar: CloudOnboardingChatAvatar = "founder";

interface At {
    /** The state of the open step's card, by gate. */
    readonly live?: Live;
    /** What is typed in the field and not yet sent. */
    readonly typed?: string;
    /** Complete was tapped. */
    readonly completing?: true;
    /** The look the theme picker's choice stands on. */
    readonly theme?: CloudOnboardingChatThemeId;
    /**
     * A device that never drew the cards open: it knows the transcript and
     * the server's words for each result, and nothing of the rows.
     */
    readonly elsewhere?: true;
}

/**
 * The chat after the transcript's first `count` items, as the client draws a
 * read of it: an agent item that asked for a step ends with that step's card,
 * done or skipped once the server's result for it came, pointing further down
 * when the agent asked for it again, and otherwise live; the result itself is
 * no bubble. The dock holds what the last item offers, and the field only
 * where it asks for words.
 */
export function chatAt(chat: ChatTranscript, count: number, at: At = {}): Chat {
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
        const base = { id: item.step, kind, ...focus } as const;
        const known = CARD_OF[item.step] !== undefined && !at.elsewhere;
        const step: CloudOnboardingChatStepProps =
            again !== -1 && (result === -1 || again < result)
                ? { ...(known ? card(item.step, "superseded") : {}), ...base, superseded: true }
                : outcome
                  ? {
                        ...(known
                            ? card(
                                  item.step,
                                  outcome.outcome === "skipped"
                                      ? "skipped"
                                      : (DONE_FROM[item.step] ?? "done"),
                              )
                            : {}),
                        ...base,
                        result: { outcome: outcome.outcome ?? "done", label: outcome.text },
                    }
                  : {
                        ...(CARD_OF[item.step]
                            ? card(item.step, at.live?.[item.step] ?? OPENING[item.step] ?? "idle")
                            : {}),
                        ...base,
                    };
        return [{ id, role: "agent", text: item.text, step }];
    });
    const last = shown.at(-1);
    const complete = last?.kind === "complete";
    return {
        ...HANDLERS,
        avatar,
        messages,
        working: last?.role === "user",
        input:
            last?.role === "agent" && last.options
                ? { kind: "options", options: last.options.map((label) => ({ id: label, label })) }
                : last?.kind === "theme"
                  ? { kind: "theme", themes: THEMES, shown: at.theme ?? "system" }
                  : { kind: "none" },
        // The field is there only where the agent's question takes words: it gave
        // a placeholder, or what Priya did next was type.
        ...(last?.role === "agent" &&
        !at.completing &&
        (last.placeholder !== undefined || chat.items[count]?.kind === "typed")
            ? {
                  composer: {
                      value: at.typed ?? "",
                      ...(last.placeholder ? { placeholder: last.placeholder } : {}),
                  },
              }
            : {}),
        ...(complete
            ? {
                  complete: at.completing
                      ? { busy: true, opening: "Opening your Chief of Staff…" }
                      : {},
              }
            : {}),
    };
}

/** The looks the server's theme picker offers: the ones the theme setting keeps on every device. */
const THEMES = [
    { id: "system", label: "System" },
    { id: "light", label: "Light" },
    { id: "dark", label: "Dark" },
] as const;

/** One moment of the flow: the transcript so far, and how its open card stands. */
interface Moment {
    readonly name: string;
    readonly detail: string;
    /** How many of the transcript's items have been said. */
    readonly count: number;
    readonly at?: At;
    /** Also captured dark, while the app is still in its light look. */
    readonly dark?: true;
    /** The look the app is in by now: dark from the moment Priya's choice moves to Dark. */
    readonly look?: "dark";
}

export const CHAT = CHAT_V8_LEAD;
export const CHAT10 = CHAT_V10;
/** The count of items through the first one that matches. */
const through = (match: (item: ChatItem, index: number) => boolean): number =>
    CHAT.items.findIndex(match) + 1;
const asks = (step: string, nth = 0): number => {
    let seen = -1;
    return through((item) => item.role === "agent" && item.step === step && ++seen === nth);
};
const typedAt = (count: number): string => CHAT.items[count]?.text ?? "";

const PAIR = asks("computer");
const PAIR_AGAIN = asks("computer", 1);
const AI = asks("inference");
const CODE_HOST = through(
    (item) => item.role === "agent" && /Which does your team use/u.test(item.text),
);
const CODE = asks("plugins");
const TEAM = asks("teammates");
const THEME = through((item) => item.kind === "theme");
const PHONE = asks("mobileApp");
const POST = through((item) => item.role === "agent" && /Post on X/u.test(item.text));
const ALL = CHAT.items.length;
/** How many of chat-v8-lead's items have been said by each of its turns. */
export const CHAT_AT = {
    pair: PAIR,
    pairAgain: PAIR_AGAIN,
    ai: AI,
    codeHost: CODE_HOST,
    code: CODE,
    team: TEAM,
    theme: THEME,
    phone: PHONE,
    post: POST,
    all: ALL,
} as const;

/**
 * chat-v8-lead from the greeting to Complete, a frame for every change the
 * person sees. Each frame is the frame before it with one thing changed, so
 * stepping through them on one live chat is the chat itself.
 */
const FLOW: readonly Moment[] = [
    {
        name: "greeting",
        detail: "the agent's first message · its options right under it, in the dock; a first question is answered by a tap",
        count: 1,
        dark: true,
    },
    {
        name: "tapped",
        detail: "an option tapped · it is Priya's bubble; the dots where the options were",
        count: 2,
    },
    { name: "second-question", detail: "the follow-up · five options wrap to two lines", count: 3 },
    { name: "how-she-heard", detail: "how she heard about Happy · seven options", count: 5 },
    {
        name: "pair-card",
        detail: "the agent asks for the computer step · its card under its words, one run, one face; the agent also takes a question here, so the field is in the dock",
        count: PAIR,
        dark: true,
    },
    {
        name: "question-typed",
        detail: "the card is open and waiting · Priya types a price question instead of using it",
        count: PAIR,
        at: { typed: typedAt(PAIR) },
    },
    {
        name: "question-sent",
        detail: "sent · her bubble under the card, which stays as it was; the field is gone, the agent is writing",
        count: PAIR + 1,
    },
    {
        name: "answered-card-again",
        detail: "the agent answers and offers the step again · the first card says Continued below, the open one is under the answer",
        count: PAIR_AGAIN,
    },
    {
        name: "pairing",
        detail: "Use this Mac pressed · the same card, the same size: its button works, the row and the status line say how far",
        count: PAIR_AGAIN,
        at: { live: { computer: "working" } },
    },
    {
        name: "paired-ai-card",
        detail: "paired, done in place · the AI step: Codex and Claude Code are signed in here, one Import each",
        count: AI,
    },
    {
        name: "ai-importing",
        detail: "Import on Claude pressed · its button works in place",
        count: AI,
        at: { live: { inference: "working" } },
    },
    {
        name: "ai-done-code-host",
        detail: "Claude connected, done in place · which code host, in one tap",
        count: CODE_HOST,
    },
    {
        name: "code-card",
        detail: "the code step, GitLab first: the agent's focus",
        count: CODE,
    },
    {
        name: "code-done-team-card",
        detail: "GitLab done in place · the agent asks to invite the team",
        count: TEAM,
    },
    {
        name: "theme-picker",
        detail: "the invite link copied, done in place · pick a look for Happy: the looks as tiles in the dock, which they fill; the app's own one chosen, one button to keep it",
        count: THEME,
        dark: true,
    },
    {
        name: "theme-dark-tried",
        detail: "the choice moved to Dark · the whole window cross-faded to it: the sky, the bubbles, the cards. Nothing changed size or place; only the ring, the dot and the button's words",
        count: THEME,
        at: { theme: "dark" },
        look: "dark",
    },
    {
        name: "theme-picked",
        detail: "Use Dark pressed · kept as her theme, and her answer in her own bubble",
        count: THEME + 1,
        look: "dark",
    },
    {
        name: "phone-card",
        detail: "the phone step · the download code in the card, the steps beside it",
        count: PHONE,
        look: "dark",
    },
    {
        name: "post-on-x",
        detail: "Happy is on her phone, done in place · the offer to post on X: a link in the agent's words that opens in the browser",
        count: POST,
        look: "dark",
    },
    {
        name: "post-link-pasted",
        detail: "posted · the agent asked for the post's link, so the field is back; she pastes it",
        count: POST,
        at: { typed: typedAt(POST) },
        look: "dark",
    },
    {
        name: "post-link-sent",
        detail: "sent · the agent checks it (its tool call is not drawn)",
        count: POST + 1,
        look: "dark",
    },
    {
        name: "complete",
        detail: "the credit is granted · the agent's last line, Complete under it",
        count: ALL,
        look: "dark",
    },
    {
        name: "completing",
        detail: "Complete tapped · in its place, what opens next; nothing moves",
        count: ALL,
        at: { completing: true },
        look: "dark",
    },
];

/* ---- Landing: the Chief of Staff --------------------------------------------- */

const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "onboarding-landing",
    submission: { status: "idle" },
    text: "",
};

/** What the Chief of Staff opens with here: a fixture, not a model's words. */
const CHIEF_FIRST: ConversationMessageEntry = {
    kind: "message",
    source: "server",
    delivery: "sent",
    message: {
        id: "chief-001",
        chatId: "chief-of-staff",
        sequence: "001",
        changePts: "001",
        sender: {
            id: "happy-agent:chief",
            displayName: "Chief of Staff",
            username: "chief",
            kind: "agent",
            agentRole: "default",
        },
        text: "Hi Priya. I'm your Chief of Staff. Setup carried over: your MacBook Pro is paired, agents run on your Claude Max, GitHub is connected as priya, and Happy is on your iPhone.\n\nYou said the first task is reviewing the open pull requests on your API repo. I can start now: go through every open pull request there and bring back one list, oldest first, with what each is waiting on, then review the ones that are ready.\n\nWant me to start with that?",
        attachments: [],
        reactions: [],
        createdAt: "2026-12-18T17:02:00.000Z",
    },
};

/** Where Complete lands: the server's own window, in the Chief of Staff's conversation. */
export function Landing(props: { readonly mode: "light" | "dark" }) {
    return (
        <ThemeScope mode={props.mode}>
            <AppShell
                navigationChrome="integrated"
                sidebar={
                    <Sidebar
                        activeItemId="chief-of-staff"
                        onItemSelect={noop}
                        onSectionAction={noop}
                        sections={[
                            {
                                action: { icon: "plus", label: "Create bot" },
                                id: "bots",
                                label: "Bots",
                                items: [
                                    {
                                        id: "chief-of-staff",
                                        kind: "agent",
                                        label: "Chief of Staff",
                                        icon: "chat",
                                    },
                                ],
                            },
                        ]}
                    />
                }
                sidebarCollapsible
                sidebarDefaultWidth={250}
                windowControls
            >
                <ConversationView
                    agentAuthor={agentAuthor}
                    conversationId="chief-of-staff"
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            composerPlaceholder="Message Chief of Staff…"
                            onComposerSend={noop}
                            onComposerValueChange={noop}
                            running={false}
                        />
                    }
                    entries={[CHIEF_FIRST]}
                    onToolMediaOpen={noop}
                    running={false}
                    style={{ flex: "1 1 auto", minWidth: 0 }}
                    viewerId={happyAgentOwnerAuthor.id}
                />
            </AppShell>
        </ThemeScope>
    );
}

/* ---- One live chat, stepped through ------------------------------------------- */

/**
 * The whole flow on one mounted chat, a moment per press of Next: what a
 * person's own chat does, so what moves between two moments can be measured.
 */
function LiveChat() {
    const [at, atSet] = useState(0);
    // The look tried in the theme picker, as the app would show it.
    const [tried, triedSet] = useState<CloudOnboardingChatThemeId>();
    const moment = FLOW[at]!;
    const next = FLOW[at + 1];
    const mode = tried === "dark" || (tried === undefined && moment.look) ? "dark" : "light";
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button data-live-next={next?.name ?? ""} onClick={() => atSet(at + 1)} type="button">
                Next: {next?.name ?? "the end"}
            </button>
            <div data-live-at={moment.name} data-screen="live" style={WINDOW}>
                {frame(
                    <ThemeScope mode={mode}>
                        <CloudOnboardingChat
                            appearance={mode}
                            {...chatAt(CHAT, moment.count, moment.at)}
                            onThemeChoose={(id, from) => themeCrossfade(() => triedSet(id), from)}
                            onThemePick={() => atSet(at + 1)}
                        />
                    </ThemeScope>,
                )}
            </div>
        </div>
    );
}

interface Specimen {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly mode: "light" | "dark";
    readonly tall?: true;
    readonly body: ReactNode;
}

function chatSpecimen(chat: Chat, mode: "light" | "dark"): ReactNode {
    return (
        <ThemeScope mode={mode}>
            <CloudOnboardingChat appearance={mode} {...chat} />
        </ThemeScope>
    );
}

export function CloudOnboardingChatStepsPage() {
    const flow = FLOW.flatMap((moment, index): Specimen[] => {
        const number = String(index + 1).padStart(2, "0");
        const chat = chatAt(CHAT, moment.count, moment.at);
        const modes = moment.look
            ? ([moment.look] as const)
            : moment.dark
              ? (["light", "dark"] as const)
              : (["light"] as const);
        return modes.map((mode) => ({
            screen: `flow-${number}-${moment.name}-${mode}`,
            label: `${number} ${moment.name}`,
            detail: moment.detail,
            mode,
            body: chatSpecimen(chat, mode),
        }));
    });
    const landing = String(FLOW.length + 1).padStart(2, "0");
    const specimens: readonly Specimen[] = [
        ...flow,
        ...(["dark", "light"] as const).map(
            (mode): Specimen => ({
                screen: `flow-${landing}-chief-of-staff-${mode}`,
                label: `${landing} chief of staff`,
                detail:
                    mode === "dark"
                        ? "the chat cross-fades to the server's window, in the look she picked · the Chief of Staff's conversation, its first message proposing a first task (a fixture, from what she said in the chat)"
                        : "the same landing for someone who kept the light look",
                mode,
                body: <Landing mode={mode} />,
            }),
        ),
        {
            screen: "whole-chat",
            label: "The whole chat",
            detail: "chat-v8-lead from the greeting to Complete, every card where the agent asked for it and as it finished, in the look she picked",
            mode: "dark",
            tall: true,
            body: chatSpecimen(chatAt(CHAT, ALL), "dark"),
        },
        {
            screen: "whole-chat-second-device",
            label: "The whole chat, on a second device",
            detail: "opened fresh on another Desktop · the transcript places every card and the server's words say what became of each; the rows it never saw are their opening lines",
            mode: "light",
            tall: true,
            body: chatSpecimen(chatAt(CHAT, ALL, { elsewhere: true }), "light"),
        },
        ...CHAT_V5.map(
            (chat): Specimen => ({
                screen: `v5-${chat.persona}`,
                label: `v5 ${chat.persona}`,
                detail: `chat-v5-${chat.persona} · another real chat, whole: questions and step cards as the agent interleaved them`,
                mode: "light",
                tall: true,
                body: chatSpecimen(chatAt(chat, chat.items.length), "light"),
            }),
        ),
    ];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One agent-driven onboarding chat that interleaves questions and setup: a step's card stands under the agent message that asked for it, open, then done or skipped in the same place and at the same size; the dock under the transcript keeps its room, with the text field in it only when the agent asks for words."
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
                    {frame(specimen.body)}
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
