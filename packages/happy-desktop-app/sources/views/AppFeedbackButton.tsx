import type { FeedbackContext, FeedbackStore } from "happy-desktop-state";
import { FeedbackButton } from "happy-desktop-ui";
import { useSyncExternalStore } from "react";
import { FEEDBACK_DISCORD_URL, FEEDBACK_X_URL } from "../bugReport";

/** The megaphone and its card, over the one report this window is writing. */
export function AppFeedbackButton(props: {
    readonly store: FeedbackStore;
    /** What goes along with the report when it is sent from here now. */
    readonly context: FeedbackContext;
    readonly align: "start" | "end";
    readonly onLinkOpen: (url: string) => void;
}) {
    const { store } = props;
    const feedback = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <FeedbackButton
            align={props.align}
            context={props.context}
            discordUrl={FEEDBACK_DISCORD_URL}
            feedback={feedback}
            onLinkOpen={props.onLinkOpen}
            onRestart={store.reportRestart}
            onSend={() => store.reportSubmit(props.context)}
            onTextChange={store.textUpdate}
            xPostUrl={FEEDBACK_X_URL}
        />
    );
}
