import type {
    HappyAgentWorkspaceStore,
    HappyMessagingChannelId,
    HappyMessagingStore,
} from "happy-desktop-state";
import {
    MessageForwardedPlacesContext,
    MessageForwardingContext,
    type MessageForwardedPlaces,
    type MessageForwarding,
} from "happy-desktop-ui";
import { useSyncExternalStore, type ReactNode } from "react";
import { messageReferenceChannelNames, messageReferenceEntities } from "../messageReferences";
import { messagingChannelNamesOf } from "../sharesContext";
import { messagingChannelNames } from "./HappyMessagingView";

/** A map read from a messaging store, kept while a new snapshot holds the same names. */
function namesHeldBy<Id extends string>(
    read: (snapshot: ReturnType<HappyMessagingStore["get"]>) => ReadonlyMap<Id, string>,
): (store: HappyMessagingStore) => ReadonlyMap<Id, string> {
    const namesHeld = new WeakMap<HappyMessagingStore, ReadonlyMap<Id, string>>();
    return (store) => {
        const held = namesHeld.get(store);
        const names = read(store.get());
        if (held?.size === names.size && [...names].every(([id, name]) => held.get(id) === name))
            return held;
        namesHeld.set(store, names);
        return names;
    };
}

const channelNamesOf = namesHeldBy<HappyMessagingChannelId>(messagingChannelNames);
/** Every channel the reader can see, public ones they are not in included. */
const channelNamesSeenOf = namesHeldBy(messageReferenceChannelNames);
/** The channels and direct messages they are in, as the sidebar titles them. */
const chatTitlesOf = namesHeldBy(messagingChannelNamesOf);

/**
 * Gives the agents' chats under it what they say of a message forwarded to
 * them, by the people and channels messaging holds. Read here so that a new
 * message anywhere draws none of them again.
 */
export function HappyMessagingForwardingProvider(props: {
    store: HappyMessagingStore;
    /** Names the conversations messages were forwarded from; absent, none is. */
    workspace: HappyAgentWorkspaceStore | undefined;
    sourceOf: MessageForwarding["sourceOf"];
    onOriginOpen: NonNullable<MessageForwarding["onOriginOpen"]>;
    onPlaceOpen: MessageForwardedPlaces["onOpen"];
    children: ReactNode;
}) {
    const { store, workspace, sourceOf, onOriginOpen, onPlaceOpen } = props;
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
                ...(viewerId === undefined ? {} : { viewerId }),
            }}
        >
            <ForwardedPlacesProvider onOpen={onPlaceOpen} store={store} workspace={workspace}>
                {props.children}
            </ForwardedPlacesProvider>
        </MessageForwardingContext>
    );
}

const subscribeNone = () => () => undefined;

/**
 * What the places forwarded messages are from are called for this reader: a
 * conversation as their list has it, or as the host answers them when asked by
 * its id, and a channel or direct message they can see. Anything else is
 * unnamed, and opens nothing.
 */
function ForwardedPlacesProvider(props: {
    store: HappyMessagingStore;
    workspace: HappyAgentWorkspaceStore | undefined;
    onOpen: MessageForwardedPlaces["onOpen"];
    children: ReactNode;
}) {
    const { store, workspace, onOpen } = props;
    const titlesStore = workspace?.agentTitles();
    const list = useSyncExternalStore(
        workspace?.subscribe ?? subscribeNone,
        () => workspace?.get().list,
    );
    const titles = useSyncExternalStore(titlesStore?.subscribe ?? subscribeNone, () =>
        titlesStore?.get(),
    );
    const channels = useSyncExternalStore(store.subscribe, () => channelNamesSeenOf(store));
    const chats = useSyncExternalStore(store.subscribe, () => chatTitlesOf(store));
    const { agents } = messageReferenceEntities(list);
    const placeOf: MessageForwardedPlaces["placeOf"] = (place) => {
        if (place.type === "channel") {
            const channel = channels.get(place.channelId);
            if (channel !== undefined) return { kind: "channel", name: channel };
            const chat = chats.get(place.channelId);
            return chat === undefined ? undefined : { kind: "dm", name: chat };
        }
        const listed = agents.get(place.agentId);
        if (listed) return { kind: "conversation", name: listed.label };
        const read = titles?.get(place.agentId);
        if (read === undefined) titlesStore?.request([place.agentId]);
        return read?.type === "ready" ? { kind: "conversation", name: read.title } : undefined;
    };
    return (
        <MessageForwardedPlacesContext value={{ placeOf, onOpen }}>
            {props.children}
        </MessageForwardedPlacesContext>
    );
}
