import { useSyncExternalStore } from "react";
import type {
    HappyAgentAgentSettingsStore,
    HappyAgentAgentSettingsTarget,
    HappyAgentAgentUsageStore,
} from "happy-desktop-state";
import {
    HappyAgentAgentSettingsDialog,
    HappyAgentAgentUsage,
    type EntityEdit,
    type HappyAgentAgentSettingsDialogProps,
} from "happy-desktop-ui";
import { reactFrameInputUpdate, reactFrameSubscribe } from "../reactFrameSubscribe";

/** What the window knows of whose settings are open, beside what the store keeps. */
export interface HappyAgentAgentSettingsAbout {
    readonly face: HappyAgentAgentSettingsDialogProps["icon"]["face"];
    /** The picker of its icon; absent where its server keeps none. */
    readonly edit?: EntityEdit | undefined;
    /** Takes a task off the reader's list, where they are in it. */
    readonly onLeave?: () => void;
    /** Ends a task, or puts a bot away, where the reader may. */
    readonly onArchive?: () => void;
    readonly mute?: HappyAgentAgentSettingsDialogProps["mute"];
}

/**
 * The settings of a task, a bot or an automaton, over whatever screen they
 * were opened from: one dialog for the window, whose store keeps what is typed.
 */
export function HappyAgentAgentSettingsWindow(props: {
    readonly store: HappyAgentAgentSettingsStore;
    readonly aboutOf: (target: HappyAgentAgentSettingsTarget) => HappyAgentAgentSettingsAbout;
    /** Whether the server can take a change now. */
    readonly online: () => boolean;
    /** Why it cannot, while it cannot. */
    readonly unavailable?: string;
    /** Opens the conversation of an agent in the tree. */
    readonly onAgentOpen?: (agentId: string) => void;
    readonly onHandbookOpen?: () => void;
}) {
    const { store } = props;
    const { open } = useSyncExternalStore(reactFrameSubscribe(store), store.get, store.get);
    if (!open) return null;
    const about = props.aboutOf(open.target);
    const typed = (update: () => void): void => reactFrameInputUpdate(store, update);
    /** Somewhere else is opened from the dialog: it gives way, and keeps what was typed. */
    const leave = (then: () => void) => (): void => {
        store.settingsLeave();
        then();
    };
    /** Leaving or ending it closes its settings with it. */
    const ending = (act: () => void) => (): void => {
        if (!props.online()) return;
        store.settingsClose();
        act();
    };
    const edit = about.edit;
    const onAgentOpen = props.onAgentOpen;
    return (
        <HappyAgentAgentSettingsDialog
            icon={{
                face: about.face,
                ...(edit
                    ? {
                          edit: {
                              disabled: edit.disabled,
                              onOpen: (at) => edit.open(at, true),
                          },
                      }
                    : {}),
            }}
            onClose={store.settingsClose}
            onInstructionsChange={(value) => typed(() => store.instructionsUpdate(value))}
            onNameChange={(value) => typed(() => store.nameUpdate(value))}
            onNetworkHostsChange={(value) => typed(() => store.networkHostsUpdate(value))}
            onNetworkModeChange={store.networkModeUpdate}
            onNetworkPackageManagersChange={store.networkPackageManagersUpdate}
            onReviewGuidanceChange={(value) => typed(() => store.reviewGuidanceUpdate(value))}
            onSectionSelect={store.sectionSelect}
            onSubmit={() => {
                if (props.online()) store.settingsSubmit();
            }}
            settings={open}
            {...(about.onLeave ? { onLeave: ending(about.onLeave) } : {})}
            {...(about.onArchive ? { onArchive: ending(about.onArchive) } : {})}
            {...(about.mute ? { mute: about.mute } : {})}
            {...(props.onHandbookOpen ? { onHandbookOpen: leave(props.onHandbookOpen) } : {})}
            {...(props.unavailable === undefined
                ? {}
                : { submitDisabledReason: props.unavailable })}
            {...(store.offered()
                ? {
                      usage: (
                          <AgentUsageSurface
                              rootName={open.currentName}
                              store={store.usage(open.agentId)}
                              {...(onAgentOpen
                                  ? {
                                        onAgentOpen: (agentId: string) =>
                                            leave(() => onAgentOpen(agentId))(),
                                    }
                                  : {})}
                          />
                      ),
                  }
                : {})}
        />
    );
}

/** Follows the usage store only while its section is on screen, which is what polls it. */
function AgentUsageSurface(props: {
    readonly store: HappyAgentAgentUsageStore;
    readonly rootName: string;
    readonly onAgentOpen?: (agentId: string) => void;
}) {
    const usage = useSyncExternalStore(
        reactFrameSubscribe(props.store),
        props.store.get,
        props.store.get,
    );
    const onAgentOpen = props.onAgentOpen;
    return (
        <HappyAgentAgentUsage
            rootName={props.rootName}
            usage={usage}
            {...(onAgentOpen ? { agentOpen: (agent) => () => onAgentOpen(agent.agentId) } : {})}
        />
    );
}
