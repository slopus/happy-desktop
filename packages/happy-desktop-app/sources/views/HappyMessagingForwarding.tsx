import type { HappyMessagingChannelId, HappyMessagingStore } from "happy-desktop-state";
import { MessageForwardingContext, type MessageForwarding } from "happy-desktop-ui";
import { useSyncExternalStore, type ReactNode } from "react";
import { messagingChannelNames } from "./HappyMessagingView";

/** The channel names each messaging store last had, kept while none changed. */
const namesHeld = new WeakMap<HappyMessagingStore, ReadonlyMap<HappyMessagingChannelId, string>>();

function channelNamesOf(store: HappyMessagingStore): ReadonlyMap<HappyMessagingChannelId, string> {
    const held = namesHeld.get(store);
    const names = messagingChannelNames(store.get());
    if (held?.size === names.size && [...names].every(([id, name]) => held.get(id) === name))
        return held;
    namesHeld.set(store, names);
    return names;
}

/**
 * Gives the agents' chats under it what they say of a message forwarded to
 * them, by the people and channels messaging holds. Read here so that a new
 * message anywhere draws none of them again.
 */
export function HappyMessagingForwardingProvider(props: {
    store: HappyMessagingStore;
    sourceOf: MessageForwarding["sourceOf"];
    onOriginOpen: NonNullable<MessageForwarding["onOriginOpen"]>;
    onPlaceOpen: NonNullable<MessageForwarding["onPlaceOpen"]>;
    children: ReactNode;
}) {
    const { store, sourceOf, onOriginOpen, onPlaceOpen } = props;
    const people = useSyncExternalStore(store.subscribe, () => store.get().people);
    const viewerId = useSyncExternalStore(store.subscribe, () => store.get().viewerId);
    const channelNames = useSyncExternalStore(store.subscribe, () => channelNamesOf(store));
    return (
        <MessageForwardingContext
            value={{
                people,
                channelNames,
                sourceOf,
                onOriginOpen,
                onPlaceOpen,
                ...(viewerId === undefined ? {} : { viewerId }),
            }}
        >
            {props.children}
        </MessageForwardingContext>
    );
}
