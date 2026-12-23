import { useSyncExternalStore } from "react";
import type { HappyOwnStatusStore } from "happy-desktop-state";
import { HappyAgentStatusSettings } from "happy-desktop-ui";

/** The reader's own status in Settings › Account, on a server that keeps one. */
export function AppHappyAgentStatusSettings(props: {
    readonly store: HappyOwnStatusStore;
    readonly unavailable?: string;
}) {
    const { store } = props;
    const status = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentStatusSettings
            clearing={status.clearing}
            dirty={status.dirty}
            emoji={status.emoji}
            loading={status.loading}
            onClear={store.statusClear}
            onEmojiChange={store.emojiUpdate}
            onSave={store.statusSave}
            onTextChange={store.textUpdate}
            saving={status.saving}
            stored={status.status !== null}
            text={status.text}
            {...(status.error === undefined ? {} : { error: status.error })}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}
