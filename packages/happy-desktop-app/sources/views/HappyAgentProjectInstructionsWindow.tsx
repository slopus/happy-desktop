import { useSyncExternalStore } from "react";
import type { HappyAgentTeamProjectInstructionsStore } from "happy-desktop-state";
import { HappyAgentProjectInstructionsDialog } from "happy-desktop-ui";
import { reactFrameInputUpdate, reactFrameSubscribe } from "../reactFrameSubscribe";

/** The instructions of whichever project's `…` asked for them: one dialog for the window. */
export function HappyAgentProjectInstructionsWindow(props: {
    readonly store: HappyAgentTeamProjectInstructionsStore;
    readonly personName: (userId: string) => string;
    /** Whether the server can take a change now. */
    readonly online: () => boolean;
    /** Why it cannot, while it cannot. */
    readonly unavailable?: string;
}) {
    const { store } = props;
    const { open } = useSyncExternalStore(reactFrameSubscribe(store), store.get, store.get);
    if (!open) return null;
    return (
        <HappyAgentProjectInstructionsDialog
            instructions={open}
            onBack={store.pageBack}
            onClose={store.instructionsClose}
            onDiscard={store.textDiscard}
            onHistoryMore={store.historyMore}
            onHistoryOpen={store.historyOpen}
            onRestore={() => {
                if (props.online()) store.revisionRestore();
            }}
            onRevisionOpen={store.revisionOpen}
            onSubmit={() => {
                if (props.online()) store.textSubmit();
            }}
            onTextChange={(text) => reactFrameInputUpdate(store, () => store.textUpdate(text))}
            personName={props.personName}
            {...(props.unavailable === undefined
                ? {}
                : { submitDisabledReason: props.unavailable })}
        />
    );
}
