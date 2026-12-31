import type { ReactNode } from "react";
import {
    CloudOnboardingPhoneHandoff,
    CloudOnboardingScreen,
    type CloudOnboardingScreenProps,
    type CloudOnboardingStep,
} from "../../src/CloudOnboardingScreen";
import type { CloudOnboardingPhoneSignIn } from "../../src/CloudOnboardingPhoneSignIn";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "P-046";

const WINDOWS = [
    { height: 760, width: 1100 },
    { height: 640, width: 720 },
] as const;
const noop = () => undefined;
const photoUrl = new URL("../assets/profile-photo.webp", import.meta.url).href;
/** The ThumbHash of `profile-photo.webp`, drawn while a suggested photo's bytes are read. */
const photoThumbhash = "HfkJRw53iVdwioiHeYZot3iIiAK3CHIJ";

/* The bar as the app groups it: creating the server and the profile are one
   segment, AI, tools and computer another, and the phone is a last screen
   off the bar, once the bar is full. */
const SERVER_GROUP = { id: "server-group", label: "Server" };
const SETUP_GROUP = { id: "setup-group", label: "AI & tools" };
const STEPS: readonly Omit<CloudOnboardingStep, "done">[] = [
    { id: "server", label: "Create your server", group: SERVER_GROUP },
    { id: "profile", label: "Profile", group: SERVER_GROUP },
    { id: "inference", label: "AI", group: SETUP_GROUP },
    { id: "plugins", label: "Tools", group: SETUP_GROUP },
    { id: "computer", label: "Computer", group: SETUP_GROUP },
    { id: "teammates", label: "Team" },
    { id: "paymentMethod", label: "Payment" },
    { id: "payment", label: "Credit" },
    { id: "mobileApp", label: "Phone", barHidden: true },
];

/** The bar for someone walking forward: every step before `current` is finished. */
function stepsBefore(current: string): readonly CloudOnboardingStep[] {
    const index = STEPS.findIndex((step) => step.id === current);
    return STEPS.map((step, position) => ({ ...step, done: position < index }));
}
const APP_STORE = "https://apps.apple.com/us/app/happy-claude-code-client/id6748571505";
/** A sample phone code from the backend contract; opaque. */
const PLAY_STORE = "https://play.google.com/store/apps/details?id=com.ex3ndr.happy";
/** A sample phone code; opaque. */
const PHONE_LINK = "https://link.happy.page/#1/phone?q2X8yR0pLkV3m9TfWc1nZb7Ha4Ue6sJdGo5iBtNwPxE";
const PHONE_EMOJI = ["🐶", "🍕", "🚀", "🌵"] as const;

/** The phone step while it signs the phone in from here, on its page and over the chat. */
function phoneScreens(id: string, label: string, phone: CloudOnboardingPhoneSignIn): Screen[] {
    return [
        {
            id: `mobile-${id}`,
            label: `Phone · ${label}`,
            props: {
                currentStep: "mobileApp",
                serverLabel: "Acme",
                action: { label: "Continue", disabled: true, onSelect: noop },
                skip: { onSelect: noop },
                view: {
                    kind: "mobileApp",
                    appStoreUrl: APP_STORE,
                    playStoreUrl: PLAY_STORE,
                    registered: false,
                    phone,
                },
            },
        },
        {
            id: `mobile-chat-${id}`,
            label: `Phone over the chat · ${label}`,
            props: {
                currentStep: "mobileApp",
                serverLabel: "Acme",
                view: { kind: "notice", reason: "unavailable", step: "Phone" },
            },
            dialog: (
                <CloudOnboardingPhoneHandoff
                    appStoreUrl={APP_STORE}
                    onClose={noop}
                    phone={phone}
                    playStoreUrl={PLAY_STORE}
                    serverLabel="Acme"
                    skip={{ onSelect: noop }}
                />
            ),
        },
    ];
}

type Screen = {
    readonly id: string;
    readonly label: string;
    readonly props: Omit<CloudOnboardingScreenProps, "appearance" | "steps">;
    /** A dialog open over the gate. */
    readonly dialog?: ReactNode;
};

const screens: readonly Screen[] = [
    {
        id: "profile",
        label: "Profile",
        props: {
            currentStep: "profile",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            view: {
                kind: "profile",
                busy: false,
                name: "Steve Korshakov",
                placeholderSeed: "acme",
                onNameChange: noop,
                onSubmit: noop,
                onPhotoChoose: noop,
                onPhotoCropCancel: noop,
                onPhotoCropConfirm: noop,
            },
        },
    },
    {
        id: "profile-suggested",
        label: "Profile · suggested photo",
        props: {
            currentStep: "profile",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            view: {
                kind: "profile",
                busy: false,
                name: "Steve Korshakov",
                photoUrl,
                photoThumbhash,
                placeholderSeed: "acme",
                onNameChange: noop,
                onSubmit: noop,
                onPhotoChoose: noop,
                onPhotoRemove: noop,
                onPhotoCropCancel: noop,
                onPhotoCropConfirm: noop,
            },
        },
    },
    {
        id: "profile-suggested-loading",
        label: "Profile · suggested photo loading",
        props: {
            currentStep: "profile",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            view: {
                kind: "profile",
                busy: false,
                name: "Steve Korshakov",
                photoThumbhash,
                placeholderSeed: "acme",
                onNameChange: noop,
                onSubmit: noop,
                onPhotoChoose: noop,
                onPhotoRemove: noop,
                onPhotoCropCancel: noop,
                onPhotoCropConfirm: noop,
            },
        },
    },
    {
        id: "inference",
        label: "AI",
        props: {
            currentStep: "inference",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "inference",
                rows: [
                    { id: "chatgpt", accounts: [], onOpen: noop },
                    {
                        id: "claude",
                        accounts: Array.from({ length: 1 }, (_, i) => ({
                            id: String(i),
                            label: `maya${String(i + 1)}@example.com`,
                        })),
                        onOpen: noop,
                    },
                    { id: "xai", accounts: [], onOpen: noop },
                    { id: "bedrock", accounts: [], onOpen: noop },
                    { id: "custom", accounts: [], onOpen: noop },
                ],
            },
        },
    },
    {
        id: "inference-required",
        label: "AI · required, none connected and nothing else to do first",
        props: {
            currentStep: "inference",
            serverLabel: "Acme",
            action: { label: "Continue", disabled: true, onSelect: noop },
            footnote: "Connect one to continue.",
            view: {
                kind: "inference",
                discover: { kind: "ask", none: false, onSearch: noop },
                rows: (["chatgpt", "claude", "xai", "gemini", "bedrock", "custom"] as const).map(
                    (id) => ({
                        id,
                        accounts: [],
                        onOpen: noop,
                    }),
                ),
            },
        },
    },
    {
        id: "plugins",
        label: "Plugins",
        props: {
            currentStep: "plugins",
            serverLabel: "Acme",
            action: { label: "Continue", disabled: true, onSelect: noop },
            footnote: "Connect GitHub to continue.",
            view: {
                kind: "plugins",
                github: { image: null, connected: false, app: true, onConnect: noop },
                jobs: [
                    {
                        id: "ship",
                        title: "Ship",
                        kind: "job",
                        tools: [
                            {
                                id: "vercel",
                                name: "Vercel",
                                image: null,
                                summary: "Deployments, logs and domains",
                                needs: "Access token",
                                connected: false,
                            },
                        ],
                        onOpen: noop,
                    },
                    {
                        id: "rest",
                        title: "",
                        kind: "rest",
                        tools: [
                            {
                                id: "linear",
                                name: "Linear",
                                image: null,
                                summary: "",
                                needs: "",
                                connected: true,
                            },
                        ],
                        onOpen: noop,
                    },
                ],
            },
        },
    },
    {
        id: "teammates",
        label: "Team",
        props: {
            currentStep: "teammates",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "teammates",
                email: "kirill@acme.dev",
                busy: false,
                invites: [
                    { id: "i2", email: "anna@acme.dev", delivery: "sent" },
                    { id: "i1", email: "lee@acme.dev", delivery: "failed" },
                ],
                onEmailChange: noop,
                onInvite: noop,
                onLinkCreate: noop,
            },
        },
    },
    {
        id: "teammates-many",
        label: "Team · a link and more invites than the room holds",
        props: {
            currentStep: "teammates",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            view: {
                kind: "teammates",
                email: "",
                busy: false,
                invites: [
                    { id: "i6", email: "sam@acme.dev", delivery: "sent" },
                    { id: "i5", email: "mira@acme.dev", delivery: "sent" },
                    { id: "i4", email: "olga@acme.dev", delivery: "sent" },
                    { id: "i3", email: "kirill@acme.dev", delivery: "sent" },
                    { id: "i2", email: "anna@acme.dev", delivery: "sent" },
                    { id: "i1", email: "lee@acme.dev", delivery: "failed" },
                ],
                link: "https://happybases.com/join#7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8",
                onEmailChange: noop,
                onInvite: noop,
                onLinkCreate: noop,
            },
        },
    },
    {
        id: "teammates-link",
        label: "Team · email unavailable",
        props: {
            currentStep: "teammates",
            serverLabel: "Acme",
            action: { label: "Continue", onSelect: noop },
            view: {
                kind: "teammates",
                email: "",
                busy: false,
                invites: [],
                link: "https://happybases.com/join#7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8",
                error: "This server can't send email. Share this link instead.",
                onEmailChange: noop,
                onInvite: noop,
            },
        },
    },
    ...phoneScreens("offered", "get Happy first", { kind: "offered", onShow: noop }),
    ...phoneScreens("making", "making the code", { kind: "making" }),
    ...phoneScreens("code", "sign-in code", {
        kind: "code",
        link: PHONE_LINK,
        expiresAt: 252_000,
        now: 0,
    }),
    ...phoneScreens("claimed", "do the emoji match?", {
        kind: "claimed",
        emoji: PHONE_EMOJI,
        onMatch: noop,
        onMismatch: noop,
    }),
    ...phoneScreens("problem", "another phone scanned it", {
        kind: "claimed",
        emoji: PHONE_EMOJI,
        problem: "Another phone scanned the code. Check the emoji again.",
        onMatch: noop,
        onMismatch: noop,
    }),
    ...phoneScreens("approved", "waiting for the phone", { kind: "approved" }),
    ...phoneScreens("redeemed", "signed in", { kind: "redeemed" }),
    ...phoneScreens("expired", "code expired", {
        kind: "ended",
        reason: "expired",
        onRetry: noop,
    }),
    ...phoneScreens("failed", "failed", {
        kind: "failed",
        message: "Happy Cloud isn't reachable right now. Try again.",
        onRetry: noop,
    }),
    {
        id: "mobile-manual",
        label: "Phone · download and sign in (no sign-in code)",
        props: {
            currentStep: "mobileApp",
            serverLabel: "Acme",
            action: { label: "Continue", disabled: true, onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "mobileApp",
                appStoreUrl: APP_STORE,
                playStoreUrl: PLAY_STORE,
                registered: false,
                email: "olga@acme.com",
            },
        },
    },
    {
        id: "opening-conversation",
        label: "Phone · opening conversation",
        props: {
            currentStep: "mobileApp",
            serverLabel: "Acme",
            action: { label: "Continue", busy: true, onSelect: noop },
            completionStatus: "Opening your conversation…",
            view: {
                kind: "mobileApp",
                appStoreUrl: APP_STORE,
                playStoreUrl: PLAY_STORE,
                registered: true,
            },
        },
    },
    {
        id: "payment-method",
        label: "Payment method",
        props: {
            currentStep: "paymentMethod",
            serverLabel: "Acme",
            action: { label: "Add a card", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "payment",
                ask: "method",
                method: null,
                balance: null,
                detail: "With it on file, adding credit later takes one step.",
                testMode: true,
                waiting: false,
            },
        },
    },
    {
        id: "payment-method-promotion",
        label: "Card offer with perks",
        props: {
            currentStep: "paymentMethod",
            serverLabel: "Acme",
            action: { label: "Add card", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "payment",
                ask: "method",
                method: null,
                balance: null,
                detail: "With it on file, adding credit later takes one step.",
                promotion: {
                    offer: { headline: "$10 to try everything", credit: "$10", expiresInDays: 30 },
                    perks: [
                        {
                            emoji: "🎨",
                            title: "Image generation",
                            detail: "Nano Banana Pro, Seedream and more",
                        },
                        {
                            emoji: "🎬",
                            title: "Video models",
                            detail: "Veo, Kling, Seedance and Wan",
                        },
                        { emoji: "🧠", title: "Frontier AI", detail: "Claude, GPT and Gemini" },
                        { emoji: "🌐", title: "Browsers", detail: "Agents browse the web for you" },
                        { emoji: "📦", title: "Sandboxes", detail: "Run code safely in the cloud" },
                        {
                            emoji: "🎙️",
                            title: "Voice and music",
                            detail: "Speech, sound and songs",
                        },
                    ],
                },
                testMode: false,
                waiting: false,
            },
        },
    },
    {
        id: "payment-method-perks",
        label: "Card step, bonus already claimed",
        props: {
            currentStep: "paymentMethod",
            serverLabel: "Acme",
            action: { label: "Add card", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "payment",
                ask: "method",
                method: null,
                balance: null,
                detail: "With it on file, adding credit later takes one step.",
                promotion: {
                    perks: [
                        {
                            emoji: "🤖",
                            title: "AI for your agents",
                            detail: "Happy Inference: GPT, Gemini, Grok, DeepSeek and Kimi, no API key needed",
                        },
                        {
                            emoji: "🎨",
                            title: "Image generation",
                            detail: "Nano Banana Pro, Seedream and more",
                        },
                        {
                            emoji: "🎬",
                            title: "Video generation",
                            detail: "Veo, Kling, Seedance and Wan",
                        },
                    ],
                },
                testMode: false,
                waiting: false,
            },
        },
    },
    {
        id: "payment-credit-required",
        label: "Credit, required for AI",
        props: {
            currentStep: "payment",
            serverLabel: "Acme",
            action: { label: "Add $10", onSelect: noop },
            view: {
                kind: "payment",
                ask: "credit",
                required: true,
                method: null,
                balance: "$0.00",
                detail: "Credit pays for Happy Inference: the AI your agents run on. Owners can cap monthly spend in Settings.",
                testMode: false,
                amounts: [
                    { id: "500", label: "$5" },
                    { id: "1000", label: "$10" },
                    { id: "2000", label: "$20" },
                ],
                onAmountSelect: noop,
                amount: "1000",
                waiting: false,
            },
        },
    },
    {
        id: "payment-credit-optional",
        label: "Credit, optional",
        props: {
            currentStep: "payment",
            serverLabel: "Acme",
            action: { label: "Add $20", onSelect: noop },
            skip: { onSelect: noop },
            view: {
                kind: "payment",
                ask: "credit",
                required: false,
                method: "Visa •••• 4242",
                balance: "$0.00",
                detail: "Credit pays for Happy Inference: the AI your agents run on. Owners can cap monthly spend in Settings.",
                testMode: false,
                amounts: [
                    { id: "500", label: "$5" },
                    { id: "1000", label: "$10" },
                    { id: "2000", label: "$20" },
                ],
                onAmountSelect: noop,
                amount: "2000",
                waiting: false,
            },
        },
    },
    {
        id: "payment-credit-waiting",
        label: "Credit, waiting on Stripe",
        props: {
            currentStep: "payment",
            serverLabel: "Acme",
            action: { label: "Add $10", busy: true, onSelect: noop },
            view: {
                kind: "payment",
                ask: "credit",
                required: true,
                method: null,
                balance: "$0.00",
                detail: "Credit pays for Happy Inference: the AI your agents run on. Owners can cap monthly spend in Settings.",
                testMode: true,
                amounts: [
                    { id: "500", label: "$5" },
                    { id: "1000", label: "$10" },
                    { id: "2000", label: "$20" },
                ],
                onAmountSelect: noop,
                amount: "1000",
                waiting: true,
            },
        },
    },
    {
        id: "wait-for-admin",
        label: "Waiting for your admin",
        props: {
            currentStep: "plugins",
            serverLabel: "Acme",
            view: {
                kind: "notice",
                reason: "waitForAdmin",
                step: "Plugins",
                owners: ["Olga Petrova"],
            },
        },
    },
    {
        id: "update",
        label: "Update Happy",
        props: {
            currentStep: "plugins",
            serverLabel: "Acme",
            view: { kind: "notice", reason: "update", step: "Plugins" },
        },
    },
    {
        id: "unavailable",
        label: "Not checkable yet",
        props: {
            currentStep: "paymentMethod",
            serverLabel: "Acme",
            view: { kind: "notice", reason: "unavailable", step: "Payment" },
        },
    },
];

/** Contains the fixed page and any dialog inside the window-sized viewport. */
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

export function CloudOnboardingFlowPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A Happy Cloud server's onboarding gates, one page each in the server's order, with the step bar across the top."
            title="Cloud onboarding"
        >
            {modes.flatMap((mode) =>
                WINDOWS.flatMap((window) =>
                    screens.map((screen, index) => {
                        const number = String(index + 1).padStart(2, "0");
                        const size = `${String(window.width)}x${String(window.height)}`;
                        return (
                            <FullScreenSpecimen
                                detail={`${mode} · ${size}`}
                                key={`${mode}-${size}-${screen.id}`}
                                label={`${screen.label} · ${mode}`}
                                number={number}
                                screen={`${mode}-${number}-${screen.id}-${size}`}
                                window={window}
                            >
                                {frame(
                                    <ThemeScope mode={mode}>
                                        <CloudOnboardingScreen
                                            appearance={mode}
                                            steps={stepsBefore(screen.props.currentStep)}
                                            {...screen.props}
                                        />
                                        {screen.dialog}
                                    </ThemeScope>,
                                )}
                            </FullScreenSpecimen>
                        );
                    }),
                ),
            )}
        </ComponentPage>
    );
}
