import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { messagingRecordOf } from "../messaging/messagingRead.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { UserError } from "../types.js";
import {
    callAnswerRead,
    callEventTargetRead,
    callRefusalMoot,
    callSessionRead,
    callUserError,
} from "./callsRead.js";
import type {
    HappyCall,
    HappyVoiceOffer,
    HappyMessagingCall,
    HappyCallId,
    HappyCallMedia,
    HappyCallMediaHandlers,
    HappyCallMediaOpen,
    HappyCallMediaSession,
    HappyCallMicrophone,
    HappyCallParticipantId,
    HappyCallPeerMedia,
} from "./callsTypes.js";
import { t, voiceRateText } from "happy-desktop-i18n";

/** The events that say a call, or its recording, may have changed, or that it was deleted. */
export const HAPPY_CALLS_EVENT_TYPES = [
    "calls.call.updated",
    "calls.recording.updated",
    "calls.call.deleted",
] as const;

/** How long a direct message rings before the server calls it missed. */
export const HAPPY_CALL_RING_MS = 45_000;

export function happyCallPath(callId: HappyCallId): string {
    return `v0/calls/${encodeURIComponent(callId)}`;
}

/** A channel's or direct message's own call routes. */
export function happyCallsChannelPath(channelId: HappyMessagingChannelId): string {
    return `v0/messaging/channels/${encodeURIComponent(channelId)}`;
}

/**
 * Where this window's own call stands.
 *
 * - `starting`: the server has not answered the start or join yet.
 * - `connecting`: joined; the media is opening or has not reached the relay.
 * - `live`: the media is connected.
 * - `reconnecting`: the media lost the relay and is dialing it again, or is
 *   waiting for a renewed credential the relay will take. The call goes on
 *   meanwhile: it ends here only when the reader leaves or the server ends it.
 */
export type HappyCallActivePhase = "starting" | "connecting" | "live" | "reconnecting";

export interface HappyCallActive {
    /** An agent call has no messaging channel. */
    readonly channelId: HappyMessagingChannelId | null;
    /** Absent while `starting` a new call, whose ID the server has not said. */
    readonly callId?: HappyCallId;
    readonly phase: HappyCallActivePhase;
    /** The call as the server last said, once it has. */
    readonly call?: HappyCall;
    /** This window's own place in the call, once joined. */
    readonly selfParticipantId?: HappyCallParticipantId;
    /** The reader's own choice; a microphone that is not `on` sends nothing either way. */
    readonly muted: boolean;
    /** Whether the microphone feeds the call; without it the reader listens. */
    readonly microphone: HappyCallMicrophone;
    /** When the media first connected, in epoch milliseconds. */
    readonly since?: number;
    /** What the media hears of everyone else, by their place in the call. */
    readonly peers: ReadonlyMap<HappyCallParticipantId, HappyCallPeerMedia>;
    readonly selfSpeaking: boolean;
}

export interface HappyCallsSnapshot {
    /** The one call this window is in, or joining. */
    readonly active?: HappyCallActive;
    /** Direct-message calls ringing for the reader, the newest first. */
    readonly incoming: readonly HappyMessagingCall[];
    /** Why the last start, join, leave or decline failed, or why the call dropped. */
    readonly failure?: UserError;
}

/**
 * The window's calls: the one call it is in, with its media, and the direct
 * message calls ringing for the reader.
 *
 * The constructor opens nothing. The first subscriber follows `calls.*`
 * events, each a hint to read that call again from the server; a reconnect
 * reads every call held again.
 */
export interface HappyCallsStore {
    get(): HappyCallsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Starts the channel's call, or joins the one in progress there, leaving
     * any other call first. Resolves once joined and the media is open;
     * rejects with why not.
     */
    callStart(channelId: HappyMessagingChannelId): Promise<void>;
    /** Calls Happy from Home or with a particular conversation in focus. */
    agentCallStart(
        offer: HappyVoiceOffer,
        agentId?: string,
        sidebarSpaceId?: string,
    ): Promise<void>;
    /** The foreground conversation in the calling window, or null outside an agent. */
    agentCallFocusUpdate(agentId: string | null, sidebarSpaceId?: string): void;
    /** Joins a call by its ID, such as one ringing, leaving any other call first. */
    callJoin(callId: HappyCallId): Promise<void>;
    /** Leaves this window's call at once; the server is told in the background. */
    callLeave(): void;
    /** Stops a call ringing for the reader. */
    callDecline(callId: HappyCallId): void;
    microphoneMutedUpdate(muted: boolean): void;
    /**
     * Asks for the microphone again while it is unavailable, and speaks from
     * it once it opens, in the same call.
     */
    microphoneRetry(): void;
    /** A voice's level, 0 to 1, read on demand: `self` for the reader's own. */
    levelRead(participantId: HappyCallParticipantId | "self"): number;
    failureDismiss(): void;
    /**
     * Whether calls are offered here. Off, nothing rings, nothing new is
     * started or joined, and events are followed only until a call going on
     * ends. On, which the store starts as, it follows them again.
     */
    availableUpdate(available: boolean): void;
    [Symbol.dispose](): void;
}

export interface HappyCallsStoreDeps {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** Which one the reader is. */
    readonly team: () => HappyAgentTeamRoster;
    readonly mediaOpen: HappyCallMediaOpen;
    readonly voiceOffer?: () => HappyVoiceOffer | undefined;
    readonly voiceRead?: () => Promise<HappyVoiceOffer | undefined>;
    readonly voiceInvalidate?: () => void;
    /** Whether a call's channel is a named channel or a direct message, where known. */
    readonly channelKind?: (channelId: HappyMessagingChannelId) => "channel" | "dm" | undefined;
    readonly now?: () => number;
}

const NO_CALLS: readonly HappyMessagingCall[] = [];
const NO_PEERS: ReadonlyMap<HappyCallParticipantId, HappyCallPeerMedia> = new Map();

/** How long before the relay's credential expires a new one is asked for. */
export const HAPPY_CALL_RELAY_RENEW_LEAD_MS = 120_000;

/** How often a window whose media is connected tells the server it is still in the call. */
export const HAPPY_CALL_HEARTBEAT_MS = 15_000;

/**
 * How long after the relay refuses the session, or a credential could not be
 * renewed, a new one is asked for: at once the first time, then doubling to
 * the most, for as long as the call lasts.
 */
const RENEW_RETRY_MIN_MS = 2_000;
const RENEW_RETRY_MAX_MS = 30_000;

/**
 * The longest a join waits for the join or leave sent before it in the same
 * channel, should the server never answer that one.
 */
const PLACE_WAIT_MS = 10_000;

const MICROPHONE_OPENING: HappyCallMicrophone = { status: "opening" };

/** Everyone in a call but the given place, who has not left it. */
function othersOf(
    call: HappyCall,
    self: HappyCallParticipantId | undefined,
): HappyCallParticipantId[] {
    return call.participants.flatMap((participant) =>
        participant.leftAt === null && participant.participantId !== self
            ? [participant.participantId]
            : [],
    );
}

interface AgentCallFocus {
    readonly agentId: string | null;
    readonly sidebarSpaceId?: string;
}

/** The call this window is in, with everything it holds for it. */
interface Attempt {
    readonly controller: AbortController;
    /** An agent call has no messaging channel. */
    readonly channelId: HappyMessagingChannelId | null;
    /** Whether its start or join went out to the server. */
    sent: boolean;
    /** The start request names the initial view. While sending a change, keep only the latest. */
    focus?: { sent: AgentCallFocus; latest: AgentCallFocus; sending: boolean };
    callId?: HappyCallId;
    session?: HappyCallMediaSession;
    media?: HappyCallMedia;
    /** Repeats while connected, including during an agent call’s media reconnect. */
    heartbeat?: ReturnType<typeof setInterval>;
    /** Asks for the relay's next credential ahead of its expiry, or after a refusal. */
    renew?: ReturnType<typeof setTimeout>;
    /** Credentials asked for in a row without the relay taking one; reset once connected. */
    retries: number;
}

export function happyCallsStoreCreate(deps: HappyCallsStoreDeps): HappyCallsStore {
    const now = deps.now ?? Date.now;
    let snapshot: HappyCallsSnapshot = { incoming: NO_CALLS };
    const listeners = new Set<() => void>();
    /** Every call not yet ended that the server has told this window of, by ID. */
    const calls = new Map<HappyCallId, HappyCall>();
    const declined = new Set<HappyCallId>();
    /** Calls being read again, and whether another read was asked for meanwhile. */
    const reading = new Map<HappyCallId, { again: boolean }>();
    let attempt: Attempt | undefined;
    /**
     * The last start, join or leave sent in each channel, until it is
     * answered. The server leaves every place the reader has in a call, so a
     * leave must be over before the next join, or it would end that one.
     */
    const placing = new Map<HappyMessagingChannelId, Promise<void>>();
    /** Counts what the reader asked for last, so a call read for a join yields to it. */
    let asked = 0;
    let follow: AbortController | undefined;
    let ringTimer: ReturnType<typeof setTimeout> | undefined;
    /** Whether calls are offered here; see `availableUpdate`. */
    let available = true;
    let disposed = false;

    const publish = (next: Partial<HappyCallsSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };
    const activeUpdate = (change: Partial<HappyCallActive>): void => {
        if (snapshot.active === undefined) return;
        publish({ active: { ...snapshot.active, ...change } });
    };
    const activeClear = (failure?: UserError): void => {
        const { active: _ended, ...rest } = snapshot;
        snapshot = failure === undefined ? rest : { ...rest, failure };
        publish({});
    };
    const failureClear = (): void => {
        if (snapshot.failure === undefined) return;
        const { failure: _failure, ...rest } = snapshot;
        snapshot = rest;
    };

    /** Whether the call rings for the reader now, and until when. */
    const ringsUntil = (call: HappyCall): number | undefined => {
        const viewerId = deps.team().viewerId;
        if (
            !available ||
            call.status !== "ringing" ||
            viewerId === undefined ||
            call.startedBy === viewerId ||
            declined.has(call.id) ||
            call.declinedBy.includes(viewerId) ||
            call.id === attempt?.callId ||
            call.participants.some(
                (participant) => participant.userId === viewerId && participant.leftAt === null,
            )
        )
            return undefined;
        const until = call.startedAt + HAPPY_CALL_RING_MS;
        return until > now() ? until : undefined;
    };

    /** The ringing list, and a timer that takes each call out when it stops ringing. */
    const incomingUpdate = (): void => {
        if (ringTimer !== undefined) clearTimeout(ringTimer);
        ringTimer = undefined;
        let next: number | undefined;
        const ringing: HappyMessagingCall[] = [];
        for (const call of calls.values()) {
            if (call.kind !== "messaging") continue;
            const until = ringsUntil(call);
            if (until === undefined) continue;
            ringing.push(call);
            next = next === undefined ? until : Math.min(next, until);
        }
        ringing.sort((left, right) => right.startedAt - left.startedAt);
        const same =
            ringing.length === snapshot.incoming.length &&
            ringing.every((call, index) => snapshot.incoming[index] === call);
        if (!same) publish({ incoming: ringing.length === 0 ? NO_CALLS : ringing });
        if (next !== undefined && listeners.size > 0 && !disposed)
            ringTimer = setTimeout(incomingUpdate, Math.max(0, next - now()));
    };

    /** Ends this window's part in its call here: media, timers and the snapshot. */
    const attemptEnd = (current: Attempt, failure?: UserError): void => {
        if (attempt !== current) return;
        attempt = undefined;
        current.controller.abort();
        if (current.heartbeat !== undefined) clearInterval(current.heartbeat);
        if (current.renew !== undefined) clearTimeout(current.renew);
        current.media?.close();
        if (current.channelId === null && current.callId !== undefined)
            calls.delete(current.callId);
        activeClear(failure);
        incomingUpdate();
        followSync();
    };

    const callFailure = (call: HappyCall): UserError | undefined =>
        call.kind === "agent" && (call.endReason === "failed" || call.endReason === "timeout")
            ? new UserError(t().app.voice.callDropped)
            : undefined;

    /** Takes a call as the server answered it. */
    const callTake = (call: HappyCall): void => {
        if (disposed || (call.kind === "agent" && attempt?.callId !== call.id)) return;
        if (call.status === "ended") calls.delete(call.id);
        else calls.set(call.id, call);
        const current = attempt;
        const active = snapshot.active;
        if (current?.callId === call.id && active !== undefined) {
            const self = call.participants.find(
                (participant) => participant.participantId === active.selfParticipantId,
            );
            // Ended, or left from somewhere else: the call is over here too.
            if (call.status === "ended" || (self !== undefined && self.leftAt !== null)) {
                attemptEnd(current, callFailure(call));
                return;
            }
            // A direct message's call, once answered, is over for the reader
            // when everyone else has hung up; the server keeps it until they do.
            const viewerId = deps.team().viewerId;
            if (
                call.kind === "messaging" &&
                call.answeredAt !== null &&
                deps.channelKind?.(call.channelId) === "dm" &&
                !call.participants.some(
                    (participant) => participant.leftAt === null && participant.userId !== viewerId,
                )
            ) {
                attemptEnd(current);
                leaveSend(call.channelId, call.id);
                return;
            }
            activeUpdate({ call });
            current.media?.participantsUpdate(othersOf(call, active.selfParticipantId));
        }
        incomingUpdate();
    };

    const callRead = (callId: HappyCallId): void => {
        const held = reading.get(callId);
        if (held) {
            held.again = true;
            return;
        }
        const entry = { again: false };
        reading.set(callId, entry);
        void deps
            .request("GET", happyCallPath(callId))
            .then(
                (answer) => {
                    const call = callAnswerRead(answer);
                    if (call?.id === callId) callTake(call);
                },
                (error: unknown) => {
                    // Deleted while this window was not hearing of it.
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        (error.status === 404 || error.status === 403)
                    )
                        callGone(callId);
                },
            )
            .finally(() => {
                reading.delete(callId);
                if (entry.again && !disposed) callRead(callId);
            });
    };

    /**
     * Forgets a call the server deleted with its message: one going on here
     * is over, and one ringing stops.
     */
    const callGone = (callId: HappyCallId): void => {
        if (disposed) return;
        calls.delete(callId);
        const current = attempt;
        if (current?.callId === callId) attemptEnd(current);
        else incomingUpdate();
    };

    const reconcile = (): void => {
        const ids = new Set(calls.keys());
        if (attempt?.callId !== undefined) ids.add(attempt.callId);
        for (const id of ids) callRead(id);
        // Resume with a new relay credential, never a second start or join.
        if (attempt?.channelId === null && attempt.session) renewAfter(attempt, 0);
    };

    /**
     * Follows `calls.*` events while someone watches and calls are offered,
     * or while a call goes on here, which must hear its own end.
     */
    const followSync = (): void => {
        const wanted = !disposed && listeners.size > 0 && (available || attempt !== undefined);
        if (wanted) followStart();
        else if (follow) {
            follow.abort();
            follow = undefined;
        }
    };

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let dropped = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...HAPPY_CALLS_EVENT_TYPES],
            })) {
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    dropped = false;
                    reconcile();
                    continue;
                }
                if (input.kind !== "update") continue;
                const update = input.update;
                if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
                else if (update.kind === "connected") {
                    if (dropped) reconcile();
                    dropped = false;
                } else if (update.kind === "event") {
                    // The published client does not name these events; their payload is read here.
                    const event = update.event as {
                        readonly type: string;
                        readonly payload: unknown;
                    };
                    const target = callEventTargetRead(event.payload);
                    if (target === undefined || (target.agent && target.callId !== attempt?.callId))
                        continue;
                    if (event.type === "calls.call.updated") callRead(target.callId);
                    else if (event.type === "calls.call.deleted") callGone(target.callId);
                }
            }
        })().catch(() => undefined);
    };

    const placeHold = (channelId: HappyMessagingChannelId, sent: Promise<unknown>): void => {
        const held = sent.then(
            () => undefined,
            () => undefined,
        );
        placing.set(channelId, held);
        void held.then(() => {
            if (placing.get(channelId) === held) placing.delete(channelId);
        });
    };

    /** Waits until nothing sent in the channel is unanswered, for a while at most. */
    const placeSettled = async (channelId: HappyMessagingChannelId): Promise<void> => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        let late = false;
        const bound = new Promise<void>((resolve) => {
            timer = setTimeout(() => {
                late = true;
                resolve();
            }, PLACE_WAIT_MS);
        });
        for (
            let held = placing.get(channelId);
            held !== undefined && !late;
            held = placing.get(channelId)
        )
            await Promise.race([held, bound]);
        clearTimeout(timer);
    };

    const leaveSend = (channelId: HappyMessagingChannelId | null, callId: HappyCallId): void => {
        const sent = deps.request(
            "POST",
            `${happyCallPath(callId)}/leave`,
            channelId === null ? {} : undefined,
        );
        if (channelId !== null) placeHold(channelId, sent);
        void sent.then(
            (answer) => {
                const call = callAnswerRead(answer);
                if (call) callTake(call);
            },
            (error: unknown) => {
                // A call that already ended, or that this window already left, is left.
                if (!disposed && !callRefusalMoot(error))
                    publish({ failure: callUserError(error) });
            },
        );
    };

    /** Stop the microphone immediately on a terminal answer. A conflict may be the
     * first sign of a spoken hang-up. Read its reason before showing an error. */
    const terminalRefusal = (current: Attempt, error: unknown): boolean => {
        if (
            current.channelId === null &&
            error instanceof HappyCloudRequestRefusal &&
            (error.status === 403 || error.status === 404 || callRefusalMoot(error))
        ) {
            const id = current.callId;
            const turn = asked;
            attemptEnd(current);
            if (id !== undefined && error.status === 409)
                void deps.request("GET", happyCallPath(id)).then(
                    (answer) => {
                        const call = callAnswerRead(answer);
                        const failure = call?.id === id ? callFailure(call) : undefined;
                        if (failure && !disposed && turn === asked) publish({ failure });
                    },
                    () => undefined,
                );
            return true;
        }
        if (!callRefusalMoot(error)) return false;
        attemptEnd(current, callUserError(error));
        return true;
    };

    /**
     * Tells the server this window is still in its call. The relay reports no
     * presence, so the server's `connected` is these heartbeats.
     */
    const heartbeatSend = (current: Attempt): void => {
        const callId = current.callId;
        if (attempt !== current || callId === undefined) return;
        void deps
            .request(
                "POST",
                `${happyCallPath(callId)}/heartbeat`,
                undefined,
                undefined,
                current.controller.signal,
            )
            .catch((error: unknown) => {
                if (attempt !== current) return;
                // The server no longer has this window in the call: it is over here.
                if (terminalRefusal(current, error)) return;
                // A server without heartbeats stops being told; any other miss waits for the next.
                if (error instanceof HappyCloudRequestRefusal && error.status === 404)
                    heartbeatStop(current);
            });
    };

    /**
     * Asks for the relay's next credential after `delay`, for as long as the
     * call lasts, and hands it to the media, which redials where it must. A
     * call the server no longer has this window in is over here; any other
     * miss asks again, sooner while the old credential lasts.
     */
    const renewAfter = (current: Attempt, delay: number): void => {
        if (attempt !== current) return;
        if (current.renew !== undefined) clearTimeout(current.renew);
        current.renew = setTimeout(() => {
            current.renew = undefined;
            const callId = current.callId;
            if (attempt !== current || callId === undefined) return;
            void deps
                .request(
                    "POST",
                    `${happyCallPath(callId)}/token`,
                    undefined,
                    undefined,
                    current.controller.signal,
                )
                .then((answer) => {
                    const renewed = callSessionRead(messagingRecordOf(answer)?.session);
                    if (attempt !== current) return;
                    if (renewed === undefined) throw new UserError(t().desktop.calls.noSession);
                    if (
                        current.channelId === null &&
                        (renewed.participantId !== current.session?.participantId ||
                            renewed.media.key !== current.session.media.key)
                    ) {
                        attemptEnd(current, new UserError(t().app.voice.callDropped));
                        leaveSend(null, callId);
                        return;
                    }
                    current.session = renewed;
                    current.media?.relayUpdate(renewed.relay);
                    renewSchedule(current);
                })
                .catch((error: unknown) => {
                    if (attempt !== current) return;
                    // No longer in the call, or it ended: it is over here too.
                    if (terminalRefusal(current, error)) return;
                    renewRetry(current);
                });
        }, delay);
    };

    /** Renews the relay's credential ahead of its expiry. */
    const renewSchedule = (current: Attempt): void => {
        const session = current.session;
        if (session === undefined) return;
        renewAfter(
            current,
            Math.max(5_000, session.relay.expiresAt - HAPPY_CALL_RELAY_RENEW_LEAD_MS - now()),
        );
    };

    /** Asks for a credential again, backing off while none is taken. */
    const renewRetry = (current: Attempt): void => {
        const delay =
            current.retries === 0
                ? 0
                : Math.min(RENEW_RETRY_MAX_MS, RENEW_RETRY_MIN_MS * 2 ** (current.retries - 1));
        current.retries += 1;
        renewAfter(current, delay);
    };

    const heartbeatStart = (current: Attempt): void => {
        if (current.heartbeat !== undefined) return;
        heartbeatSend(current);
        current.heartbeat = setInterval(() => heartbeatSend(current), HAPPY_CALL_HEARTBEAT_MS);
    };

    const heartbeatStop = (current: Attempt): void => {
        if (current.channelId === null) return;
        if (current.heartbeat !== undefined) clearInterval(current.heartbeat);
        current.heartbeat = undefined;
    };

    const handlersOf = (current: Attempt): HappyCallMediaHandlers => ({
        connectionUpdated(status) {
            if (attempt !== current) return;
            if (status === "connected") {
                current.retries = 0;
                heartbeatStart(current);
            } else heartbeatStop(current);
            if (status === "connected")
                activeUpdate({
                    phase: "live",
                    ...(snapshot.active?.since === undefined ? { since: now() } : {}),
                });
            else activeUpdate({ phase: status === "connecting" ? "connecting" : "reconnecting" });
        },
        peerUpdated(participantId, peer) {
            const active = snapshot.active;
            if (attempt !== current || active === undefined) return;
            const held = active.peers.get(participantId);
            if (
                peer === null
                    ? held === undefined
                    : held?.heard === peer.heard && held.speaking === peer.speaking
            )
                return;
            const peers = new Map(active.peers);
            if (peer === null) peers.delete(participantId);
            else peers.set(participantId, peer);
            activeUpdate({ peers });
        },
        selfSpeakingUpdated(speaking) {
            if (attempt !== current || snapshot.active?.selfSpeaking === speaking) return;
            activeUpdate({ selfSpeaking: speaking });
        },
        relayRefused() {
            if (attempt !== current) return;
            heartbeatStop(current);
            // The call goes on: a fresh credential, or the server saying the
            // call is over, decides what comes next.
            activeUpdate({
                phase: snapshot.active?.since === undefined ? "connecting" : "reconnecting",
            });
            renewRetry(current);
        },
        microphoneUpdated(microphone) {
            const active = snapshot.active;
            if (attempt !== current || active === undefined) return;
            if (
                active.microphone.status === microphone.status &&
                (microphone.status !== "unavailable" ||
                    (active.microphone.status === "unavailable" &&
                        active.microphone.error === microphone.error))
            )
                return;
            activeUpdate({
                microphone,
                ...(microphone.status === "on" ? {} : { selfSpeaking: false }),
            });
        },
    });

    const focusSend = (current: Attempt): void => {
        const { focus, callId } = current;
        if (attempt !== current || !focus || !callId || focus.sending) return;
        if (
            focus.sent.agentId === focus.latest.agentId &&
            focus.sent.sidebarSpaceId === focus.latest.sidebarSpaceId
        )
            return;
        focus.sending = true;
        focus.sent = focus.latest;
        // A missed focus hint never interrupts media or retries an old view.
        void deps
            .request(
                "POST",
                `${happyCallPath(callId)}/focus`,
                focus.sent,
                undefined,
                current.controller.signal,
            )
            .catch(() => undefined)
            .finally(() => {
                focus.sending = false;
                focusSend(current);
            });
    };

    const rateChanged = (offer: HappyVoiceOffer): UserError =>
        new UserError(
            t().conversation.call.voicePriceChanged({
                rate: voiceRateText(offer.pricePerMinuteMicros),
            }),
            "voice_price_changed",
        );

    /** Joins through `send`, which answers `{ call, session }`, then opens the media. */
    const join = async (
        channelId: HappyMessagingChannelId | null,
        callId: HappyCallId | undefined,
        send: () => Promise<unknown>,
        initialFocus?: AgentCallFocus,
        voiceOffer?: HappyVoiceOffer,
    ): Promise<void> => {
        if (disposed) throw new UserError(t().desktop.calls.closed);
        if (
            !available ||
            (channelId === null && (!voiceOffer || voiceOffer !== deps.voiceOffer?.()))
        )
            throw new UserError(t().desktop.calls.turnedOff);
        if (attempt) store.callLeave();
        failureClear();
        asked += 1;
        const current: Attempt = {
            controller: new AbortController(),
            channelId,
            sent: false,
            ...(initialFocus
                ? { focus: { sent: initialFocus, latest: initialFocus, sending: false } }
                : {}),
            retries: 0,
        };
        attempt = current;
        if (callId !== undefined) declined.delete(callId);
        publish({
            active: {
                channelId,
                ...(callId === undefined ? {} : { callId }),
                phase: "starting",
                muted: false,
                microphone: MICROPHONE_OPENING,
                peers: NO_PEERS,
                selfSpeaking: false,
            },
        });
        let call: HappyCall | undefined;
        let session: HappyCallMediaSession | undefined;
        if (channelId !== null && placing.has(channelId)) {
            await placeSettled(channelId);
            // Left, or replaced, before anything was sent.
            if (attempt !== current) return;
        }
        try {
            if (voiceOffer) {
                const fresh = await deps.voiceRead?.();
                if (attempt !== current) return;
                if (
                    !fresh ||
                    fresh !== deps.voiceOffer?.() ||
                    fresh.viewerId !== voiceOffer.viewerId
                )
                    throw new UserError(t().conversation.call.voiceUnavailable);
                if (
                    fresh.pluginId !== voiceOffer.pluginId ||
                    fresh.pricePerMinuteMicros !== voiceOffer.pricePerMinuteMicros
                )
                    throw rateChanged(fresh);
            }
            current.sent = true;
            const sent = send();
            if (channelId !== null) placeHold(channelId, sent);
            const answer = await sent;
            call = callAnswerRead(answer);
            session = callSessionRead(messagingRecordOf(answer)?.session);
            if (call === undefined || call.channelId !== channelId || session === undefined)
                throw new UserError(t().desktop.calls.noCall);
        } catch (error) {
            let refusal = callUserError(error);
            if (channelId === null && error instanceof HappyCloudRequestRefusal) {
                const words = t().conversation.call;
                if (error.code === "voice_price_changed" && attempt === current) {
                    // Never replay a paid start. The next dial uses the newly displayed rate.
                    const next = await deps.voiceRead?.();
                    refusal =
                        next && next.viewerId === voiceOffer?.viewerId
                            ? rateChanged(next)
                            : new UserError(words.voiceUnavailable);
                } else if (error.code === "voice_disabled") {
                    deps.voiceInvalidate?.();
                    refusal = new UserError(words.voiceUnavailable, error.code);
                } else if (error.code === "voice_payment_required") {
                    refusal = new UserError(words.voicePaymentRequired, error.code);
                } else refusal = new UserError(error.message, error.code);
            }
            attemptEnd(current, refusal);
            if (call !== undefined) leaveSend(channelId, call.id);
            throw refusal;
        }
        if (attempt !== current) {
            // Left, or replaced, while the server answered. A later join already
            // sent in this channel took the place over, and leaving would end it.
            if (channelId === null || attempt?.channelId !== channelId || !attempt.sent)
                leaveSend(channelId, call.id);
            return;
        }
        current.callId = call.id;
        current.session = session;
        activeUpdate({
            callId: call.id,
            call,
            selfParticipantId: session.participantId,
            phase: "connecting",
        });
        callTake(call);
        if (attempt !== current) return;
        if (channelId === null) {
            heartbeatStart(current);
            focusSend(current);
            // A change could have arrived before the start response identified our call.
            callRead(call.id);
        }
        renewSchedule(current);
        let media: HappyCallMedia;
        try {
            media = await deps.mediaOpen(session, handlersOf(current), current.controller.signal);
        } catch (error) {
            const refusal = happyAgentUserError(error);
            if (attempt === current) {
                attemptEnd(current, refusal);
                leaveSend(channelId, call.id);
            }
            throw refusal;
        }
        if (attempt !== current) {
            media.close();
            return;
        }
        current.media = media;
        media.microphoneMutedUpdate(snapshot.active?.muted ?? false);
        const held = snapshot.active?.call;
        if (held !== undefined) media.participantsUpdate(othersOf(held, session.participantId));
    };

    const store: HappyCallsStore = {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (listeners.size === 1) followSync();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
                if (ringTimer !== undefined) clearTimeout(ringTimer);
                ringTimer = undefined;
            };
        },
        callStart(channelId) {
            return join(channelId, undefined, () =>
                deps.request("POST", `${happyCallsChannelPath(channelId)}/call`),
            );
        },
        agentCallStart(offer, agentId, sidebarSpaceId) {
            if (attempt?.channelId === null) return Promise.resolve();
            const path =
                agentId === undefined
                    ? "v0/calls/agent"
                    : `v0/agents/${encodeURIComponent(agentId)}/call`;
            const space = sidebarSpaceId === undefined ? {} : { sidebarSpaceId };
            return join(
                null,
                undefined,
                () =>
                    deps.request("POST", path, {
                        mutationId: crypto.randomUUID(),
                        pluginId: offer.pluginId,
                        pricePerMinuteMicros: offer.pricePerMinuteMicros,
                        ...space,
                    }),
                { agentId: agentId ?? null, ...space },
                offer,
            );
        },
        agentCallFocusUpdate(agentId, sidebarSpaceId) {
            if (!attempt?.focus) return;
            attempt.focus.latest = {
                agentId,
                ...(sidebarSpaceId === undefined ? {} : { sidebarSpaceId }),
            };
            focusSend(attempt);
        },
        async callJoin(callId) {
            let known = calls.get(callId);
            if (known === undefined && available && !disposed) {
                // Begun before this window followed calls: no event named it, so it is read first.
                const turn = ++asked;
                try {
                    known = callAnswerRead(await deps.request("GET", happyCallPath(callId)));
                    if (known === undefined || known.status === "ended")
                        throw new UserError(t().desktop.calls.callGone);
                } catch (error) {
                    const refusal = callUserError(error);
                    if (turn === asked && !disposed) publish({ failure: refusal });
                    throw refusal;
                }
                // Another call was asked for, or this one left, meanwhile.
                if (turn !== asked) return;
                callTake(known);
            }
            if (known === undefined || known.kind === "agent")
                throw new UserError(t().desktop.calls.callGone);
            return join(known.channelId, callId, () =>
                deps.request("POST", `${happyCallPath(callId)}/join`),
            );
        },
        callLeave() {
            const current = attempt;
            if (current === undefined) return;
            const callId = current.callId;
            asked += 1;
            attemptEnd(current);
            // A join the server has not answered yet is left once it answers.
            if (callId !== undefined) leaveSend(current.channelId, callId);
        },
        availableUpdate(next) {
            if (disposed || available === next) return;
            available = next;
            incomingUpdate();
            followSync();
            // Turned back on: the calls it knows are read again, as after a lost connection.
            if (next && follow) reconcile();
        },
        callDecline(callId) {
            if (disposed || declined.has(callId) || calls.get(callId)?.kind === "agent") return;
            failureClear();
            declined.add(callId);
            incomingUpdate();
            void deps.request("POST", `${happyCallPath(callId)}/decline`).then(
                (answer) => {
                    const call = callAnswerRead(answer);
                    if (call) callTake(call);
                },
                (error: unknown) => {
                    // A call that stopped ringing meanwhile needs no declining.
                    if (!disposed && !callRefusalMoot(error))
                        publish({ failure: callUserError(error) });
                },
            );
        },
        microphoneMutedUpdate(muted) {
            if (disposed || snapshot.active === undefined || snapshot.active.muted === muted)
                return;
            activeUpdate({ muted });
            attempt?.media?.microphoneMutedUpdate(muted);
        },
        microphoneRetry() {
            const active = snapshot.active;
            if (disposed || active?.microphone.status !== "unavailable") return;
            const media = attempt?.media;
            if (media === undefined) return;
            activeUpdate({ microphone: { status: "opening", after: active.microphone.error } });
            media.microphoneRetry();
        },
        levelRead(participantId) {
            return attempt?.media?.levelRead(participantId) ?? 0;
        },
        failureDismiss() {
            if (disposed || snapshot.failure === undefined) return;
            failureClear();
            publish({});
        },
        [Symbol.dispose]() {
            if (disposed) return;
            store.callLeave();
            disposed = true;
            follow?.abort();
            follow = undefined;
            if (ringTimer !== undefined) clearTimeout(ringTimer);
            listeners.clear();
        },
    };
    return store;
}
