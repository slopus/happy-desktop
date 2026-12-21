import {
    CloudOnboardingChat,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import type { CloudOnboardingChatStepProps } from "../../src/CloudOnboardingChatStep";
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

const SPECIMENS: readonly {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly mode: "light" | "dark";
    readonly messages: readonly CloudOnboardingChatMessage[];
}[] = [
    {
        screen: "steps-discovery",
        label: "AI sign-in recovery",
        detail: "Unpaired, waiting, failed, empty and restricted searches keep direct sign-in available.",
        mode: "light",
        messages: (
            [
                { kind: "connect", os: "mac", onConnect: noop },
                {
                    kind: "connect",
                    os: "mac",
                    error: "This server isn't reachable right now.",
                    onConnect: noop,
                },
                { kind: "searching", waiting: true },
                { kind: "ask", failed: true, none: false, onSearch: noop },
                { kind: "ask", none: true, onSearch: noop },
                { kind: "unavailable", reason: "scope" },
            ] as const
        ).map((discover, index) =>
            agent(`ai-${index}`, "", {
                id: "inference",
                kind: "inference",
                view: {
                    kind: "inference",
                    rows: [
                        { id: "chatgpt", accounts: [], onOpen: noop },
                        { id: "claude", accounts: [], onOpen: noop },
                    ],
                    discover,
                },
                later: { onSelect: noop },
            }),
        ),
    },
    ...(["light", "dark"] as const).map((mode) => ({
        screen: `steps-${mode}`,
        label: "Steps in the chat",
        detail: "a card under the message that asked for it: done, skipped, and the open one, at their sizes · 556 wide · 233, 289, 289 high",
        mode,
        messages: OPEN,
    })),
    {
        screen: "steps-other-light",
        label: "Asked again, a body, no server yet",
        detail: "a card asked again points down · the phone's code is a body, not rows · a card whose server is still connecting waits at its size · 289, 352, 289 high",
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
                    window={WINDOW}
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
