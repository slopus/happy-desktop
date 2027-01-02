import {
    feedbackStoreCreate,
    type FeedbackAnswer,
    type FeedbackContext,
} from "happy-desktop-state";
import { useState, useSyncExternalStore } from "react";
import { FeedbackButton, FeedbackCard } from "../src/FeedbackButton";

const WRITTEN =
    "The sidebar forgets which folders I had open when I restart the app. I expected them to stay as I left them.";

/** How far a fixture's report has come. `long` is past what one may hold. */
export type FeedbackFixtureState =
    | "empty"
    | "written"
    | "sending"
    | "sent"
    | "failed"
    | "offline"
    | "busy"
    | "long";

export const FEEDBACK_FROM_CHAT: FeedbackContext = {
    agentVersion: "2026.12.7",
    place: {
        kind: "chat",
        serverName: "acme",
        serverId: "k3x9q2m7p0a4b8c1d5e6f7g2",
        link: "happy://agents/example",
    },
};
export const FEEDBACK_FROM_PAGE: FeedbackContext = {
    agentVersion: "2026.12.7",
    place: {
        kind: "page",
        serverName: "acme",
        serverId: "k3x9q2m7p0a4b8c1d5e6f7g2",
        link: "happy://artifacts/example",
    },
};
/** No chat or page open, and no Happy Agent connected. */
export const FEEDBACK_FROM_NOWHERE: FeedbackContext = { agentVersion: null, place: null };

const POSTS: Partial<Record<FeedbackFixtureState, () => Promise<FeedbackAnswer>>> = {
    sending: () => new Promise(() => undefined),
    failed: () => Promise.resolve({ status: 503 }),
    offline: () => Promise.reject(new Error("offline")),
    busy: () => Promise.resolve({ status: 429, retryAfterSeconds: 240 }),
};

/** A real store whose sends answer as the fixture's state says, and the card's props over it. */
function useFeedbackFixture(state: FeedbackFixtureState, context: FeedbackContext) {
    const [store] = useState(() => {
        const made = feedbackStoreCreate({
            appVersion: "2026.12.5",
            os: "macOS 15.6.0",
            post: () => (POSTS[state] ?? (() => Promise.resolve({ status: 204 })))(),
        });
        if (state !== "empty") made.textUpdate(state === "long" ? "a".repeat(10_001) : WRITTEN);
        if (state !== "empty" && state !== "written" && state !== "long")
            made.reportSubmit(context);
        return made;
    });
    const feedback = useSyncExternalStore(store.subscribe, store.get);
    return {
        context,
        discordUrl: "https://discord.gg/fX9WBAhyfD",
        feedback,
        onLinkOpen: () => undefined,
        onRestart: store.reportRestart,
        onSend: () => store.reportSubmit(context),
        onTextChange: store.textUpdate,
        xPostUrl: "https://x.com/intent/post?text=%40happy__eng",
    } as const;
}

/** The megaphone, closed, with an empty report behind it. */
export function FeedbackFixture(props: {
    readonly align?: "start" | "end";
    readonly state?: FeedbackFixtureState;
}) {
    return (
        <FeedbackButton
            align={props.align ?? "start"}
            {...useFeedbackFixture(props.state ?? "empty", FEEDBACK_FROM_CHAT)}
        />
    );
}

/** The card alone, on the popover's own surface, standing in the page rather than over it. */
export function FeedbackCardFixture(props: {
    readonly state: FeedbackFixtureState;
    readonly context: FeedbackContext;
}) {
    return (
        <div
            className="happy-popover-button__card"
            data-kind="dialog"
            style={{ position: "static", width: "360px" }}
        >
            <FeedbackCard {...useFeedbackFixture(props.state, props.context)} />
        </div>
    );
}
