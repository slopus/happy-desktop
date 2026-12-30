import { t } from "happy-desktop-i18n";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import {
    happyMessagingChannelTitle,
    type HappyCall,
    type HappyVoiceOffer,
    type HappyMessagingCall,
    type HappyCallsHistorySnapshot,
    type HappyCallsHistoryStore,
    type HappyCallsSnapshot,
    type HappyCallsStore,
    type HappyMessagingChannelId,
    type HappyMessagingPerson,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
} from "happy-desktop-state";
import {
    HappyCallBar,
    HappyCallButton,
    HappyCallControls,
    HappyCallDock,
    HappyCallIncoming,
    HappyCallJoinBanner,
    HappyCallMicrophoneNotice,
    SidebarErrorNotice,
    type HappyCallPerson,
    type HappyMessagingChannelCalls,
} from "happy-desktop-ui";
import { CALL_MICROPHONE_SYSTEM_DENIED } from "./callMedia";

const SUBSCRIBE_NONE = () => () => undefined;
const CALLS_NONE: HappyCallsSnapshot = { incoming: [] };
const callsNone = () => CALLS_NONE;
const historyNone = () => undefined;

/** Keep a single subscription while the same server is active. Access can change in another window. */
export function useCloudMessagingSnapshot(store: HappyMessagingStore) {
    const subscribe = useCallback(
        (listener: () => void) => {
            const release = store.subscribe(listener);
            window.addEventListener("focus", store.voiceFocus);
            return () => {
                window.removeEventListener("focus", store.voiceFocus);
                release();
            };
        },
        [store],
    );
    return useSyncExternalStore(subscribe, store.get, store.get);
}

/** The window's calls as one subscription; a server without calls reads as none. */
function useCalls(store: HappyCallsStore | undefined): HappyCallsSnapshot {
    return useSyncExternalStore(
        store?.subscribe ?? SUBSCRIBE_NONE,
        store?.get ?? callsNone,
        store?.get ?? callsNone,
    );
}

function useHistory(
    store: HappyCallsHistoryStore | undefined,
): HappyCallsHistorySnapshot | undefined {
    return useSyncExternalStore(
        store?.subscribe ?? SUBSCRIBE_NONE,
        store?.get ?? historyNone,
        store?.get ?? historyNone,
    );
}

/** The channel's or direct message's name, as the sidebar shows it. */
function channelTitleOf(messaging: HappyMessagingSnapshot, channelId: HappyMessagingChannelId) {
    const entry = [...messaging.channels, ...messaging.dms, ...messaging.hidden].find(
        ({ channel }) => channel.id === channelId,
    );
    if (entry === undefined) return t().app.calls.call;
    const title = happyMessagingChannelTitle(entry.channel, messaging.people, messaging.viewerId);
    return entry.channel.kind === "channel" ? `#${title}` : title;
}

function personOf(people: ReadonlyMap<string, HappyMessagingPerson>, userId: string) {
    const person = people.get(userId);
    return {
        id: userId,
        name: person?.name ?? t().app.who.someone,
        ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
    };
}

/** Who is in a call now, each once, in the order they joined. */
function presentOf(people: ReadonlyMap<string, HappyMessagingPerson>, call: HappyMessagingCall) {
    const seen = new Set<string>();
    return call.participants.flatMap((participant) => {
        if (participant.leftAt !== null || seen.has(participant.userId)) return [];
        seen.add(participant.userId);
        return [personOf(people, participant.userId)];
    });
}

/**
 * The left of the status bar while the reader is in a call, or one rings for
 * them: the call bar, and above the row the ringing card, that the call has no
 * microphone, or why the last call could not go on.
 */
export function AppHappyCallStatus(props: {
    agentId: string | null;
    sidebarSpaceId?: string;
    store: HappyCallsStore;
    messaging: HappyMessagingSnapshot;
    onChannelOpen: (channelId: HappyMessagingChannelId) => void;
    /** Opens the system's microphone settings; absent where the host has none to open. */
    onMicrophoneSettingsOpen?: () => Promise<void>;
}) {
    const { store, messaging } = props;
    const state = useCalls(store);
    const active = state.active;
    const ringing = state.incoming[0];
    let bar: ReactNode = null;
    if (active) {
        const peopleById = new Map<string, HappyCallPerson>();
        for (const participant of active.call?.participants ?? []) {
            if (participant.leftAt !== null) continue;
            const self = participant.participantId === active.selfParticipantId;
            const peer = active.peers.get(participant.participantId);
            const identity =
                participant.role === "agent"
                    ? { id: participant.participantId, name: participant.agentTitle }
                    : personOf(messaging.people, participant.userId);
            const known = peopleById.get(identity.id);
            // One person in the call from two windows is shown once, by
            // whichever of their places is heard.
            const person: HappyCallPerson = {
                ...identity,
                connected: self ? active.phase === "live" : (peer?.heard ?? false),
                speaking: self ? active.selfSpeaking && !active.muted : (peer?.speaking ?? false),
                ...(self || participant.userId === messaging.viewerId ? { self: true } : {}),
            };
            if (known === undefined || (!known.connected && person.connected))
                peopleById.set(identity.id, person);
        }
        const phase = active.phase;
        const channelId = active.channelId;
        const title =
            channelId !== null
                ? channelTitleOf(messaging, channelId)
                : active.call?.kind === "agent"
                  ? active.call.agentTitle
                  : t().app.calls.call;
        bar = (
            <HappyCallBar
                {...(channelId === null
                    ? {
                          cardRef: (element: HTMLDivElement | null) => {
                              // Observe the committed foreground route, never a speculative render or a hidden window.
                              const page = element?.ownerDocument;
                              if (page?.visibilityState === "visible" && page.hasFocus())
                                  store.agentCallFocusUpdate(props.agentId, props.sidebarSpaceId);
                          },
                      }
                    : {})}
                {...(channelId === null
                    ? { recording: false }
                    : { onOpen: () => props.onChannelOpen(channelId) })}
                people={[...peopleById.values()]}
                {...(active.since === undefined ? {} : { since: active.since })}
                state={phase === "live" && active.call?.status === "ringing" ? "ringing" : phase}
                title={title}
                controls={
                    <HappyCallControls
                        connecting={phase === "starting" || phase === "connecting"}
                        microphone={active.microphone.status}
                        muted={active.muted}
                        onLeave={store.callLeave}
                        onMicrophoneRetry={store.microphoneRetry}
                        onMutedChange={store.microphoneMutedUpdate}
                    />
                }
            />
        );
    }
    const caller = ringing ? personOf(messaging.people, ringing.startedBy) : undefined;
    const ringingIn = ringing
        ? [...messaging.dms, ...messaging.hidden].find(
              ({ channel }) => channel.id === ringing.channelId,
          )
        : undefined;
    const others = ringingIn?.channel.dmUserIds?.filter((id) => id !== messaging.viewerId) ?? [];
    const microphone = active?.microphone;
    const microphoneError =
        microphone?.status === "unavailable"
            ? microphone.error
            : microphone?.status === "opening"
              ? microphone.after
              : undefined;
    return (
        <HappyCallDock>
            {bar}
            {ringing && caller ? (
                <HappyCallIncoming
                    busy={active !== undefined}
                    caller={caller}
                    key={ringing.id}
                    onAccept={() => void store.callJoin(ringing.id).catch(() => undefined)}
                    onDecline={() => store.callDecline(ringing.id)}
                    {...(others.length > 1
                        ? { title: channelTitleOf(messaging, ringing.channelId) }
                        : {})}
                />
            ) : microphoneError ? (
                <HappyCallMicrophoneNotice
                    {...(microphoneError.code === CALL_MICROPHONE_SYSTEM_DENIED &&
                    props.onMicrophoneSettingsOpen
                        ? {
                              onSettingsOpen: () =>
                                  void props.onMicrophoneSettingsOpen?.().catch(() => undefined),
                          }
                        : {})}
                    onRetry={store.microphoneRetry}
                    reason={microphoneError.message}
                    retrying={microphone?.status === "opening"}
                />
            ) : (
                <SidebarErrorNotice
                    message={state.failure?.message}
                    onDismiss={store.failureDismiss}
                />
            )}
        </HappyCallDock>
    );
}

/**
 * The status bar's voice slot: empty while the reader is in a call, whose mute
 * and leave sit on its own card, else whatever the slot holds without one.
 */
export function AppHappyCallVoice(props: { store: HappyCallsStore; children?: ReactNode }) {
    const active = useCalls(props.store).active;
    return active === undefined ? props.children : null;
}

/** The sidebar phone starts an unrecorded call. Its controls then live on the same bar as any call. */
export function AppHappyAgentCallButton(props: {
    offer: HappyVoiceOffer;
    store: HappyCallsStore;
    agentId?: string;
    sidebarSpaceId?: string;
    unavailable?: string;
}) {
    return (
        <HappyCallButton
            state="idle"
            voiceOffer={props.offer}
            onLeave={props.store.callLeave}
            onStart={() =>
                void props.store
                    .agentCallStart(props.offer, props.agentId, props.sidebarSpaceId)
                    .catch(() => undefined)
            }
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

/** The newest call in progress in a channel, of those its page has read. */
function liveOf(history: HappyCallsHistorySnapshot | undefined): HappyMessagingCall | undefined {
    let live: HappyMessagingCall | undefined;
    for (const state of history?.calls.values() ?? [])
        if (
            state.status === "loaded" &&
            state.call.status !== "ended" &&
            (live === undefined || state.call.startedAt > live.startedAt)
        )
            live = state.call;
    return live;
}

/** The channel strip's call button: start, join, or leave this channel's call. */
export function AppHappyCallButton(props: {
    store: HappyCallsStore;
    history: HappyCallsHistoryStore;
    channelId: HappyMessagingChannelId;
    unavailable?: string;
}) {
    const { store, channelId } = props;
    const active = useCalls(store).active;
    const history = useHistory(props.history);
    const here = active?.channelId === channelId;
    return (
        <HappyCallButton
            busy={active !== undefined && !here}
            onLeave={store.callLeave}
            onStart={() => void store.callStart(channelId).catch(() => undefined)}
            state={here ? "joined" : liveOf(history) ? "inProgress" : "idle"}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

/**
 * What a channel's page shows of its calls: each at its call message, read as
 * its row is drawn, with its recording's player, and a call in progress over
 * the composer.
 */
export function useHappyMessagingChannelCalls(
    calls:
        | { readonly store: HappyCallsStore; readonly history: HappyCallsHistoryStore }
        | undefined,
    channelId: HappyMessagingChannelId,
    people: ReadonlyMap<string, HappyMessagingPerson>,
): HappyMessagingChannelCalls | undefined {
    const state = useCalls(calls?.store);
    const history = useHistory(calls?.history);
    if (calls === undefined || history === undefined) return undefined;
    const { store } = calls;
    const historyStore = calls.history;
    const here = state.active?.channelId === channelId;
    const live = liveOf(history);
    const playback = history.playback;
    const failure = history.playbackFailure;
    return {
        calls: history.calls,
        recordings: history.recordings,
        actions: {
            onCallWant: (callId) => historyStore.callWant(callId as HappyCall["id"]),
            ...(playback
                ? {
                      playback: {
                          callId: playback.callId,
                          status: playback.status,
                          positionRead: historyStore.recordingPositionRead,
                      },
                  }
                : {}),
            ...(failure && playback === undefined
                ? { playbackFailure: { callId: failure.callId, message: failure.error.message } }
                : {}),
            onPlay: (callId) => historyStore.recordingPlay(callId as HappyCall["id"]),
            onPause: historyStore.recordingPause,
            onSeek: (callId, positionMs) =>
                historyStore.recordingSeek(callId as HappyCall["id"], positionMs),
            ...(here
                ? {}
                : {
                      onJoin: (callId: string) =>
                          void store.callJoin(callId as HappyCall["id"]).catch(() => undefined),
                  }),
        },
        ...(live && live.status === "active"
            ? {
                  banner: (
                      <HappyCallJoinBanner
                          busy={state.active !== undefined && !here}
                          joined={here}
                          onJoin={() => void store.callJoin(live.id).catch(() => undefined)}
                          people={presentOf(people, live)}
                          since={live.startedAt}
                      />
                  ),
              }
            : {}),
    };
}
