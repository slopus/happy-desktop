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

/** Drawn here, so the page loads nothing: a picture of a team's robot arm, in two tones. */
const picture = (ground: string, ink: string) =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="${ground}"/><path d="M120 330h400M200 330V210l130-90 120 70v60" fill="none" stroke="${ink}" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    )}`;
const FACES = [
    { id: "sand", label: "Sand", image: { url: picture("#e8d9c0", "#6b5534") } },
    { id: "sea", label: "Sea", image: { url: picture("#bfdce6", "#24566b") } },
    { id: "moss", label: "Moss", image: { url: picture("#cbdcc0", "#3d5c2c") } },
] as const;
const SHOWN: CloudOnboardingChatMessage = {
    id: "a3",
    role: "agent",
    text: "Here is what a team like yours built with it.",
    attachments: [
        {
            kind: "image",
            image: { url: picture("#d8d2ee", "#4a3d86"), width: 640, height: 400 },
        },
        {
            kind: "link",
            url: "https://happy.engineering/docs",
            title: "How agents share a workspace",
        },
        { kind: "file", url: "https://happy.engineering/files/plan.pdf", title: "plan.pdf" },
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
        label: "Several choices",
        detail: "one or more ticked, then sent with Continue · a long label wraps inside its pill",
        chat: {
            ...HANDLERS,
            avatar: "founder",
            messages: [HELLO, TEAM, WORK],
            working: false,
            input: {
                kind: "options",
                multiple: true,
                picked: ["code"],
                options: [
                    { id: "code", label: "Code" },
                    { id: "research", label: "Research" },
                    {
                        id: "long",
                        label: "Reading every customer conversation and telling the team what people ask for most often",
                    },
                    { id: "ops", label: "Operations" },
                ],
            },
        },
    },
    {
        label: "Picture options",
        detail: "options with a picture are tiles, the plain one a pill under them",
        chat: {
            ...HANDLERS,
            avatar: "founder",
            messages: [HELLO, TEAM, { ...WORK, text: "Pick a look for your Chief of Staff." }],
            working: false,
            input: { kind: "options", options: [...FACES, { id: "none", label: "Surprise me" }] },
        },
    },
    {
        label: "Attachments",
        detail: "a picture, a link and a file under the words, in the agent's run",
        chat: {
            ...HANDLERS,
            avatar: "founder",
            messages: [HELLO, TEAM, SHOWN],
            working: false,
            input: { kind: "options", options: [{ id: "next", label: "Looks good" }] },
        },
    },
    {
        label: "Theme picker",
        detail: "the agent's question answered with a look, in the lane",
        chat: {
            ...HANDLERS,
            avatar: "founder",
            messages: [HELLO, TEAM, { ...WORK, text: "How should Happy look?" }],
            working: false,
            input: {
                kind: "theme",
                shown: "system",
                themes: [
                    { id: "system", label: "System" },
                    { id: "light", label: "Light" },
                    { id: "dark", label: "Dark" },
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
