import { happyCloudOnboardingChatReadParse } from "happy-desktop-state";
import { opening, followUp } from "../signupQuestions";
import connections from "../assets/genui/22-chatgpt.render.json";
import { genUiConnectionDocumentRead } from "happy-desktop-state";
import { composerSourceOf, composerStoreCreate } from "happy-desktop-state";
import type { ReactNode } from "react";
import { CloudConnectScreen, type CloudConnectScreenProps } from "../../src/CloudConnectScreen";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "../../src/CloudOnboardingChat";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-405";

const WINDOW = { height: 760, width: 1100 } as const;
const noop = () => undefined;
const draft = (text: string) => composerSourceOf(composerStoreCreate("onboarding", { text }));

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
    text: "Nice to meet **Acme Robotics**. What will your agents mostly work on?",
};
const PICKED: CloudOnboardingChatMessage = { id: "u2", role: "user", text: "Code" };
const NAME: CloudOnboardingChatMessage = {
    id: "a3",
    role: "agent",
    text: "Great. I'd name your server @acme-robotics. It will live at acme-robotics.happy.engineering and you can:\n\n- invite your team\n- connect your computers\n- pick the AI your agents use",
};
const DONE: CloudOnboardingChatMessage = {
    id: "a4",
    role: "agent",
    text: "Your server **@acme-robotics** is ready. You can connect your tools now or finish setup first.",
};

type Chat = Omit<CloudOnboardingChatProps, "appearance">;
const HANDLERS = {
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onComplete: noop,
} as const;

const sample = (response: typeof opening | typeof followUp): Chat => {
    const read = happyCloudOnboardingChatReadParse({
        ...response,
        text_reply_to: response.awaiting,
        server: { id: "preview", name: "new-preview" },
    })!;
    return {
        ...HANDLERS,
        messages: read.items,
        ...(read.textReplyTo ? { replyComposer: draft("") } : {}),
        working: false,
        input: read.input.kind === "options" ? read.input : { kind: "none" },
    };
};
const answers: readonly CloudOnboardingChatMessage[] = [
    ...sample(followUp).messages,
    { id: "3", role: "user", text: "Just an idea" },
    {
        id: "4",
        role: "agent",
        text: "Happy can use ChatGPT to turn your idea into a first version you can try on your phone.",
    },
];

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    /** Absent: the chat starting, before its first read. */
    readonly chat?: Chat;
    readonly history?: boolean;
}[] = [
    {
        label: "Starting",
        detail: "the temporary server is being made · the agent typing, nothing to answer",
    },
    {
        label: "Working",
        detail: "status working · the typing indicator, no input at all",
        chat: { ...HANDLERS, messages: [HELLO, TEAM], working: true, input: { kind: "none" } },
    },
    {
        label: "Text input",
        detail: "waiting for text · the placeholder the agent gave, and Send",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "text", composer: draft(""), placeholder: "Your team's name" },
        },
    },
    {
        label: "Options",
        detail: "waiting for an option · each one sends its id",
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
        label: "Input none",
        detail: "waiting with input none · no field or options",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME],
            working: false,
            input: { kind: "none" },
        },
    },
    {
        label: "Completable",
        detail: "completable · Complete under the last agent message, nothing else to answer",
        chat: {
            ...HANDLERS,
            messages: [HELLO, TEAM, WORK, PICKED, NAME, DONE],
            working: false,
            input: { kind: "none" },
            complete: {},
        },
    },
    {
        label: "Opening question",
        detail: "An account chat with a compiled list of five choices",
        chat: sample(opening),
    },
    {
        label: "Follow up",
        detail: "The next question reuses the compiler keys with new option IDs",
        chat: sample(followUp),
    },
    {
        label: "Connect ChatGPT",
        detail: "The selected setup connection and Skip for now",
        chat: {
            ...HANDLERS,
            messages: answers,
            replyComposer: draft(""),
            working: false,
            input: { kind: "none" },
            complete: { setupUi: genUiConnectionDocumentRead(connections) },
        },
    },
    {
        label: "History",
        detail: "External → Happy Team · the same transcript, read-only",
        history: true,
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
            input: { kind: "text", composer: draft("Acme Robotics") },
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
            input: { kind: "text", composer: draft("Acme Robotics") },
        },
    },
    {
        label: "Back",
        detail: "a chat opened from a list with other servers · Back to the list; never on the only server",
        chat: {
            ...HANDLERS,
            messages: [HELLO],
            working: false,
            input: { kind: "text", composer: draft("Acme Robotics") },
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
            summary="Happy Cloud's onboarding chat, in the Cloud connect screen using the workspace transcript and composer, with a read-only history."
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
                                {specimen.history ? (
                                    <CloudOnboardingChat
                                        history
                                        loading={false}
                                        messages={answers}
                                    />
                                ) : (
                                    <CloudConnectScreen {...props} />
                                )}
                            </ThemeScope>,
                        )}
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
