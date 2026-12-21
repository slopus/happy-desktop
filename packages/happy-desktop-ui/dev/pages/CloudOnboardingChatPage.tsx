import type { ReactNode } from "react";
import { CloudConnectScreen, type CloudConnectScreenProps } from "../../src/CloudConnectScreen";
import type {
    CloudOnboardingChatMessage,
    CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-405";

const WINDOW = { height: 760, width: 1100 } as const;
const noop = () => undefined;

/** Contains the fixed window inside its window-sized viewport. */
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

const HELLO: CloudOnboardingChatMessage = {
    id: "a1",
    role: "agent",
    text: "Hi! I'm **Happy**. I'll set up your team's server with you. It takes about a minute.\n\nWhat's your team called?",
};
const TEAM: CloudOnboardingChatMessage = { id: "u1", role: "user", text: "Acme Robotics" };
const WORK: CloudOnboardingChatMessage = {
    id: "a2",
    role: "agent",
    text: "Nice to meet *Acme Robotics*. What will your agents mostly work on?",
};
const PICKED: CloudOnboardingChatMessage = { id: "u2", role: "user", text: "Code" };
const NAME: CloudOnboardingChatMessage = {
    id: "a3",
    role: "agent",
    text: "Great. I'd name your server **@acme-robotics**. It will live at [acme-robotics.happy.engineering](https://acme-robotics.happy.engineering) and you can:\n\n- invite your team\n- connect your computers\n- pick the AI your agents use",
};
const DONE: CloudOnboardingChatMessage = {
    id: "a4",
    role: "agent",
    text: "All set. Your server **@acme-robotics** is ready. Press Complete to open it.",
};

const asset = (name: string) => new URL(`../assets/onboarding-chat/${name}`, import.meta.url).href;
const WELCOME: CloudOnboardingChatMessage = {
    id: "a5",
    role: "agent",
    text: "Here's what your team's day in Happy looks like, and a quick tour.",
    attachments: [
        { kind: "image", image: { url: asset("welcome.webp"), width: 768, height: 512 } },
        { kind: "video", url: asset("tour.webm"), title: "A quick tour" },
    ],
};
const TOUR: CloudOnboardingChatMessage = {
    id: "a8",
    role: "agent",
    text: "Here's a quick tour of your team's day in Happy.",
    attachments: [{ kind: "video", url: asset("tour.webm"), title: "A quick tour" }],
};
const YOUTUBE: CloudOnboardingChatMessage = {
    id: "a9",
    role: "agent",
    text: "Before we start, here's a short film our team loves.",
    attachments: [
        {
            kind: "youtube",
            url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
            id: "aqz-KE-bpKQ",
            title: "Big Buck Bunny",
        },
    ],
};
const READING: CloudOnboardingChatMessage = {
    id: "a6",
    role: "agent",
    text: "Two things worth a look before we start:",
    attachments: [
        { kind: "link", url: "https://happy.engineering/docs", title: "How Happy works" },
        { kind: "file", url: "https://happy.engineering/security.pdf", title: "Security overview" },
    ],
};
const FACE: CloudOnboardingChatMessage = {
    id: "a7",
    role: "agent",
    text: "Your Chief of Staff is **Ada**. Pick a face for them:",
};
const TERMS: CloudOnboardingChatMessage = {
    ...DONE,
    attachments: [{ kind: "link", url: "https://happy.engineering/terms", title: "Terms of use" }],
};
const WORK_SEVERAL: CloudOnboardingChatMessage = {
    ...WORK,
    text: "Nice to meet *Acme Robotics*. What will your agents work on? Pick all that apply.",
};

type Chat = Omit<CloudOnboardingChatProps, "appearance">;
const HANDLERS = {
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onComplete: noop,
    onRetry: noop,
    onOptionToggle: noop,
    onOptionsSubmit: noop,
} as const;

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    /** Absent: the chat starting, before its first read. */
    readonly chat?: Chat;
}[] = [
    {
        label: "Starting",
        detail: "the temporary server is being made · the agent typing, nothing to answer",
    },
    {
        label: "Working",
        detail: "status working · the dots at the top of the dock, nothing to answer with",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM],
            working: true,
            input: { kind: "none" },
        },
    },
    {
        label: "Text input",
        detail: "waiting for words · the field at the top of the dock, the placeholder the agent gave, and Send",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "none" },
            composer: { value: "", placeholder: "Your team's name" },
        },
    },
    {
        label: "Options",
        detail: "waiting for an option · each one sends its id; no field: this question is answered by a tap",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK],
            working: false,
            input: {
                kind: "options",
                options: [
                    { id: "code", label: "Code" },
                    { id: "research", label: "Research" },
                    { id: "ops", label: "Operations" },
                    { id: "other", label: "Something else" },
                ],
            },
        },
    },
    {
        label: "Options or words",
        detail: "waiting for an option or typed words · the field under the options, the transcript where it was",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK],
            working: false,
            input: {
                kind: "options",
                options: [
                    { id: "code", label: "Code" },
                    { id: "research", label: "Research" },
                    { id: "ops", label: "Operations" },
                    { id: "other", label: "Something else" },
                ],
            },
            composer: { value: "" },
        },
    },
    {
        label: "Several options",
        detail: "multiple · ticks toggle, Continue sends them together; the field still answers in words",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK_SEVERAL],
            working: false,
            input: {
                kind: "options",
                multiple: true,
                picked: ["code", "research"],
                options: [
                    { id: "code", label: "Code" },
                    { id: "research", label: "Research" },
                    { id: "ops", label: "Operations" },
                    { id: "support", label: "Customer support" },
                ],
            },
            composer: { value: "" },
        },
    },
    {
        label: "Video only",
        detail: "one recording · the message's full width, as a message's photos take it; opens full size",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, TOUR],
            working: false,
            input: { kind: "none" },
            composer: { value: "" },
        },
    },
    {
        label: "YouTube",
        detail: "a YouTube video · YouTube's own player and branding, 16:9 across the message, its thumbnail until it loads",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, YOUTUBE],
            working: false,
            input: { kind: "none" },
            composer: { value: "" },
        },
    },
    {
        label: "Picture and video",
        detail: "attachments · drawn by ConversationMedia under the words, sharing the message's width, each opening full size",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WELCOME],
            working: false,
            input: { kind: "none" },
            composer: { value: "" },
        },
    },
    {
        label: "Links",
        detail: "link and file · a ResultCard row each, opening as any link in the app does",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, READING],
            working: false,
            input: { kind: "none" },
            composer: { value: "" },
        },
    },
    {
        label: "Picture options",
        detail: "options with pictures · square tiles, the label under each; a plain option as a pill",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, FACE],
            working: false,
            input: {
                kind: "options",
                options: [
                    { id: "calm", label: "Calm", image: { url: asset("avatar-calm.webp") } },
                    { id: "bright", label: "Bright", image: { url: asset("avatar-bright.webp") } },
                    {
                        id: "focused",
                        label: "Focused",
                        image: { url: asset("avatar-focused.webp") },
                    },
                    { id: "again", label: "Try again" },
                ],
            },
            composer: { value: "" },
        },
    },
    {
        label: "Picture options several",
        detail: "options with pictures, multiple · a tick in each tile's corner, the ring on the ticked",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, FACE],
            working: false,
            input: {
                kind: "options",
                multiple: true,
                picked: ["bright"],
                options: [
                    { id: "calm", label: "Calm", image: { url: asset("avatar-calm.webp") } },
                    { id: "bright", label: "Bright", image: { url: asset("avatar-bright.webp") } },
                    { id: "focused", label: "Focused", image: {} },
                ],
            },
        },
    },
    {
        label: "Input none",
        detail: "waiting with nothing asked · the dock empty, its room kept, so nothing moved",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME],
            working: false,
            input: { kind: "none" },
        },
    },
    {
        label: "Completable",
        detail: "completable · Complete at the top of the dock",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME, DONE],
            working: false,
            input: { kind: "none" },
            complete: {},
        },
    },
    {
        label: "Completable with terms",
        detail: "completable · the terms of use row under the last words, over Complete",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME, TERMS],
            working: false,
            input: { kind: "none" },
            complete: {},
        },
    },
    {
        label: "Completing",
        detail: "Complete tapped · its spinner until the server's real name is back",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME, DONE],
            working: false,
            input: { kind: "none" },
            complete: { busy: true },
        },
    },
    {
        label: "Reconnecting",
        detail: "an answer on its way through several unanswered tries · sent again by itself, said quietly",
        chat: {
            ...HANDLERS,
            messages: [HELLO, { ...TEAM, id: "pending", sending: true }],
            working: false,
            input: { kind: "none" },
            trouble: "network",
        },
    },
    {
        label: "Server trouble",
        detail: "Happy Cloud answers with errors · the transcript stays, the answer is sent again by itself",
        chat: {
            ...HANDLERS,
            messages: [HELLO, { ...TEAM, id: "pending", sending: true }],
            working: false,
            input: { kind: "none" },
            trouble: "server",
        },
    },
    {
        label: "Error",
        detail: "an answer the chat refused for good · said inline, the words back in the field",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "none" },
            composer: { value: "Acme Robotics" },
            error: { message: "That's more than this chat takes. Try a shorter answer." },
        },
    },
    {
        label: "Text typed",
        detail: "the account's only server · Send filled once there is text, no Back",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "none" },
            composer: { value: "Acme Robotics" },
        },
    },
    {
        label: "Back",
        detail: "a chat opened from a list with other servers · Back to the list; never on the only server",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "none" },
            composer: { value: "Acme Robotics" },
            back: { onSelect: noop },
        },
    },
];

export function CloudOnboardingChatPage() {
    const specimens = (["light", "dark"] as const).flatMap((mode) =>
        SPECIMENS.map((specimen) => ({ ...specimen, mode })),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud's onboarding chat, in the Cloud connect screen on the onboarding sky: the agent's messages, the person's, and exactly the input the chat asks for."
            title="CloudOnboardingChat"
        >
            {specimens.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                const slug = specimen.label.toLowerCase().replace(/ /gu, "-");
                const props: CloudConnectScreenProps = {
                    appearance: specimen.mode,
                    view: { kind: "chat" },
                    ...(specimen.chat ? { chat: specimen.chat } : {}),
                    onClose: noop,
                    onContinue: noop,
                    onSignIn: noop,
                    onServerPick: noop,
                    onServersRetry: noop,
                    onCreateOpen: noop,
                    onCreateNameChange: noop,
                    onCreate: noop,
                    onLogoPress: noop,
                    onTestLoginChange: noop,
                    onTestPasswordChange: noop,
                    onTestSignIn: noop,
                    onEmailOpen: noop,
                    onEmailChange: noop,
                    onEmailCodeSend: noop,
                    onEmailCodeChange: noop,
                    onEmailCodeVerify: noop,
                    onEmailCodeResend: noop,
                    onEmailChangeOpen: noop,
                };
                return (
                    <FullScreenSpecimen
                        detail={`${specimen.mode} · ${specimen.detail}`}
                        key={`${specimen.mode}-${specimen.label}`}
                        label={`${specimen.label} · ${specimen.mode}`}
                        number={number}
                        screen={`${number}-${slug}-${specimen.mode}`}
                        window={WINDOW}
                    >
                        {frame(
                            <ThemeScope mode={specimen.mode}>
                                <CloudConnectScreen {...props} />
                            </ThemeScope>,
                        )}
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
