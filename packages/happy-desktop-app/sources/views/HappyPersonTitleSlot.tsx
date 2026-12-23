import { useSyncExternalStore } from "react";
import { t } from "happy-desktop-i18n";
import type {
    HappyAgentClockStore,
    HappyTypingSnapshot,
    HappyTypingStore,
    HappyUserPresenceSnapshot,
    HappyUserPresenceStore,
} from "happy-desktop-state";
import { ConversationPersonTitle, presenceText } from "happy-desktop-ui";

const TYPING_NONE: HappyTypingSnapshot = { typists: [] };
const typingNone = () => TYPING_NONE;
const subscribeNone = () => () => undefined;

/**
 * What a person's presence reads as now, moving with the clock. The clock
 * ticks every second and the words rarely change: only a change redraws.
 */
export function usePresenceText(
    presence: HappyUserPresenceSnapshot["presence"],
    clock: HappyAgentClockStore,
): string | undefined {
    const text = () => presenceText(presence, clock.get());
    return useSyncExternalStore(clock.subscribe, text, text);
}

/**
 * The title of a one-to-one direct message: who it is with, and under the name
 * whether they are online and what they say they are up to. Typing, and this
 * window having no connection, take that line over while they last.
 */
export function HappyPersonTitleSlot(props: {
    readonly name: string;
    readonly userId: string;
    readonly store: HappyUserPresenceStore;
    readonly clock: HappyAgentClockStore;
    readonly typing?: HappyTypingStore;
    readonly connected: boolean;
}) {
    const { store } = props;
    const { presence, status } = useSyncExternalStore(store.subscribe, store.get, store.get);
    const typing = useSyncExternalStore(
        props.typing?.subscribe ?? subscribeNone,
        props.typing?.get ?? typingNone,
        props.typing?.get ?? typingNone,
    );
    const presenceSaid = usePresenceText(presence, props.clock);
    const words = t().shell.presence;
    const emoji = status?.emoji ? { emoji: status.emoji } : {};
    if (!props.connected)
        return (
            <ConversationPersonTitle
                name={props.name}
                {...emoji}
                state={{ text: words.connecting }}
            />
        );
    if (typing.typists.includes(props.userId))
        return (
            <ConversationPersonTitle
                name={props.name}
                {...emoji}
                state={{ text: words.typing, active: true }}
            />
        );
    return (
        <ConversationPersonTitle
            name={props.name}
            {...emoji}
            {...(presenceSaid === undefined
                ? {}
                : { state: { text: presenceSaid, active: presence?.online === true } })}
            {...(status?.text ? { statusText: status.text } : {})}
        />
    );
}
