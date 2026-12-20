import { formatDate, t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type {
    HappyAgentArtifactPeopleStore,
    HappyMessagePin,
    HappyMessagePinsStore,
    HappyMessagingChannelStore,
} from "happy-desktop-state";
import { PinnedMessages, type PinnedMessage } from "happy-desktop-ui";

const PEOPLE_NONE_MAP: ReadonlyMap<string, string> = new Map();
const PEOPLE_NONE = () => PEOPLE_NONE_MAP;
const PEOPLE_SUBSCRIBE_NONE = () => () => undefined;

/** Who wrote a pinned message, by the names the conversation knows. */
export interface PinnedMessagesNames {
    /** A person's name; `undefined` while it is not known yet. */
    readonly person: (userId: string) => string | undefined;
    /** An agent's name. */
    readonly agent: (agentId: string | null) => string;
}

export function pinnedMessagesOf(
    pins: readonly HappyMessagePin[],
    names: PinnedMessagesNames,
): readonly PinnedMessage[] {
    return pins.map((pin) => ({
        messageId: pin.messageId,
        authorName:
            pin.preview.authorKind === "agent"
                ? names.agent(pin.preview.authorId)
                : ((pin.preview.authorId === null
                      ? undefined
                      : names.person(pin.preview.authorId)) ?? t().app.who.someone),
        text: pin.preview.text,
        time: formatDate(pin.preview.createdAt, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        }),
    }));
}

/**
 * The header's pinned messages of one conversation, counted on a button that
 * lists them. Nothing while none is pinned and the reader can't pin.
 */
export function PinnedMessagesSlot(props: {
    readonly store: HappyMessagePinsStore;
    /** The people the server knows, by ID, read as they are asked for. */
    readonly people?: HappyAgentArtifactPeopleStore;
    /** What an agent that wrote a pinned message is called. */
    readonly agentName: (agentId: string | null) => string;
    readonly onOpen: (messageId: string) => void;
    /** The reader may change the pins. */
    readonly editable: boolean;
}) {
    const { store, people } = props;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const names = useSyncExternalStore(
        people?.subscribe ?? PEOPLE_SUBSCRIBE_NONE,
        people?.get ?? PEOPLE_NONE,
        people?.get ?? PEOPLE_NONE,
    );
    if (snapshot.status !== "ready" || snapshot.pins.length === 0) return null;
    return (
        <PinnedMessages
            onOpen={props.onOpen}
            pins={pinnedMessagesOf(snapshot.pins, {
                person: (userId) => {
                    const name = names.get(userId);
                    // Read once it is asked for; the list shows it when it arrives.
                    if (name === undefined) people?.userNameRequest(userId);
                    return name;
                },
                agent: props.agentName,
            })}
            {...(props.editable ? { onMove: store.pinMove, onUnpin: store.messageUnpin } : {})}
        />
    );
}

/** A channel's pinned messages, changeable by its members. */
export function ChannelPinnedMessagesSlot(
    props: Omit<Parameters<typeof PinnedMessagesSlot>[0], "editable"> & {
        readonly channel: HappyMessagingChannelStore;
    },
) {
    const { channel, ...rest } = props;
    const membership = useSyncExternalStore(
        channel.subscribe,
        () => channel.get().membership,
        () => channel.get().membership,
    );
    return <PinnedMessagesSlot {...rest} editable={membership !== null} />;
}
