import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";

/*
 * A Happy Cloud server's calls held in memory, answering `/v0/calls` and the
 * channel call routes as the Happy Calls contract says. Every change is told
 * through `event`, as the cluster's `calls.call.updated` and
 * `calls.recording.updated` hints are.
 */

export interface FakeCallsCall {
    readonly method: string;
    readonly path: string;
    readonly body: unknown;
}

interface FakeParticipant {
    readonly participantId: string;
    readonly userId: string;
    readonly joinedAt: number;
    leftAt: number | null;
    connected: boolean;
}

interface FakeCall {
    readonly id: string;
    readonly channelId: string;
    status: "ringing" | "active" | "ended";
    endReason?: "hangup" | "missed" | "declined" | "timeout";
    readonly startedBy: string;
    readonly startedAt: number;
    answeredAt?: number;
    endedAt?: number;
    readonly participants: FakeParticipant[];
    declinedBy: Set<string>;
}

interface FakeRecordingTrack {
    readonly participantId: string;
    readonly userId: string;
    readonly track: string;
    readonly codec: string;
    readonly mime: string;
    readonly startOffsetMs: number;
    readonly durationMs: number;
    readonly size: number;
    readonly finished: boolean;
}

interface FakeRecording {
    status: "recording" | "processing" | "ready" | "failed";
    durationMs?: number;
    tracks: FakeRecordingTrack[];
}

export interface FakeCallsCluster {
    readonly request: HappyCloudRequest;
    readonly requests: FakeCallsCall[];
    /** The call each heartbeat this window sent named, in order. */
    readonly heartbeats: readonly string[];
    /** Adds a channel or direct message with its members, the reader included where they are. */
    channelAdd(input: {
        readonly id: string;
        readonly kind: "channel" | "dm";
        readonly members: readonly string[];
    }): void;
    /** Someone else starts a call, or joins the one in progress; returns its ID. */
    callStart(channelId: string, userId: string): string;
    callJoin(callId: string, userId: string): void;
    callLeave(callId: string, userId: string): void;
    /** The relay says whether someone's media is connected. */
    connectedUpdate(callId: string, userId: string, connected: boolean): void;
    /** The recorder moves a call's recording on, with its tracks once they are written. */
    recordingUpdate(
        callId: string,
        status: FakeRecording["status"],
        tracks?: readonly FakeRecordingTrack[],
    ): void;
    /** A recorded voice's bytes, served by its participant and track, as the server does. */
    trackAdd(callId: string, participantId: string, track: string, bytes: Blob): void;
    /** The call as the server holds it. */
    call(callId: string): unknown;
    /** The next request to the route is refused, or never answered. */
    refuseNext(method: string, pathStart: string, status: number, body: unknown): void;
    failNext(method: string, pathStart: string): void;
    /** Turns the `voice_calls` feature flag on or off, announced as `config.updated`. */
    voiceCallsUpdate(on: boolean): void;
    /** Moves the clock: a direct message's ring past 45 s is missed. */
    advance(milliseconds: number): void;
}

export interface FakeCallsClusterOptions {
    /** The reader, whose requests these are. */
    readonly viewerId: string;
    /** The relay endpoint each session's URL starts with. */
    readonly relayUrl?: string;
    /** How long each session's relay credential lasts. */
    readonly relayTtlMs?: number;
    /** Each change, as the cluster publishes it. */
    readonly event?: (
        type: "calls.call.updated" | "calls.recording.updated" | "config.updated",
        payload: unknown,
    ) => void;
    /** Whether `GET /v0/config` lists the `voice_calls` feature flag; on unless said. */
    readonly voiceCalls?: boolean;
    readonly now?: number;
}

const RING_MS = 45_000;

export function fakeCallsClusterCreate(options: FakeCallsClusterOptions): FakeCallsCluster {
    let clock = options.now ?? 1_800_000_000_000;
    let serial = 0;
    const relayUrl = options.relayUrl ?? "https://relay.happy.test";
    const channels = new Map<string, { kind: "channel" | "dm"; members: Set<string> }>();
    const calls = new Map<string, FakeCall>();
    const recordings = new Map<string, FakeRecording>();
    /** Recorded tracks' bytes, by `<call>/<participant>/<track>`. */
    const trackBytes = new Map<string, Blob>();
    const requests: FakeCallsCall[] = [];
    /** The calls each heartbeat named, in order. */
    const heartbeats: string[] = [];
    const refusals: { method: string; pathStart: string; status: number; body: unknown }[] = [];
    const failures: { method: string; pathStart: string }[] = [];

    let voiceCalls = options.voiceCalls ?? true;
    const idNext = (prefix: string) => `${prefix}_${String(++serial)}`;
    const wire = (call: FakeCall) => ({
        id: call.id,
        channelId: call.channelId,
        status: call.status,
        endReason: call.endReason ?? null,
        startedBy: call.startedBy,
        startedAt: call.startedAt,
        answeredAt: call.answeredAt ?? null,
        endedAt: call.endedAt ?? null,
        declinedBy: [...call.declinedBy],
        recording: true,
        participants: call.participants.map((participant) => ({
            participantId: participant.participantId,
            userId: participant.userId,
            joinedAt: participant.joinedAt,
            leftAt: participant.leftAt,
            connected: participant.connected,
        })),
    });
    const changed = (call: FakeCall) => options.event?.("calls.call.updated", { call: wire(call) });
    const recordingWire = (callId: string, recording: FakeRecording) => ({
        callId,
        status: recording.status,
        durationMs: recording.durationMs ?? null,
        tracks: recording.tracks,
    });
    const end = (call: FakeCall, reason: NonNullable<FakeCall["endReason"]>) => {
        call.status = "ended";
        call.endReason = reason;
        call.endedAt = clock;
        for (const participant of call.participants) {
            participant.leftAt ??= clock;
            participant.connected = false;
        }
        const recording = recordings.get(call.id);
        if (recording && recording.status === "recording") {
            recording.status = "processing";
            options.event?.("calls.recording.updated", { callId: call.id, status: "processing" });
        }
    };
    const inCall = (call: FakeCall) =>
        call.participants.filter((participant) => participant.leftAt === null);
    const joinAs = (call: FakeCall, userId: string): FakeParticipant => {
        const held = call.participants.find(
            (participant) => participant.userId === userId && participant.leftAt === null,
        );
        if (held) return held;
        const participant: FakeParticipant = {
            participantId: idNext("participant"),
            userId,
            joinedAt: clock,
            leftAt: null,
            connected: false,
        };
        call.participants.push(participant);
        // A direct message's call is answered when someone other than its caller joins.
        if (call.status === "ringing" && userId !== call.startedBy) {
            call.status = "active";
            call.answeredAt = clock;
        }
        return participant;
    };
    /** Each call's media key, the same for everyone in it and across `/token`. */
    const keys = new Map<string, string>();
    const keyOf = (callId: string): string => {
        let key = keys.get(callId);
        if (key === undefined) {
            const bytes = crypto.getRandomValues(new Uint8Array(32));
            key = btoa(String.fromCharCode(...bytes));
            keys.set(callId, key);
        }
        return key;
    };
    const session = (callId: string, participant: FakeParticipant) => ({
        relay: {
            // A new credential in the URL's path with each session, as a shared relay's.
            url: `${relayUrl}/relay_token_${String(++serial)}`,
            protocols: ["moq-transport-18"],
            expiresAt: clock + (options.relayTtlMs ?? 3_600_000),
        },
        namespace: `calls/${callId}`,
        publish: `calls/${callId}/${participant.participantId}`,
        participantId: participant.participantId,
        codecs: { preferred: "mp4a.40.2", fallback: "opus" },
        media: { scheme: "happy-calls-frame-v1", key: keyOf(callId) },
    });
    const start = (channelId: string, userId: string) => {
        const channel = channels.get(channelId);
        if (!channel?.members.has(userId))
            throw new HappyCloudRequestRefusal(
                "Not a member of this channel.",
                "forbidden",
                403,
                {},
            );
        let call = [...calls.values()].find(
            (entry) => entry.channelId === channelId && entry.status !== "ended",
        );
        if (!call) {
            call = {
                id: idNext("call"),
                channelId,
                status: channel.kind === "dm" ? "ringing" : "active",
                startedBy: userId,
                startedAt: clock,
                // A channel's call is answered as it starts.
                ...(channel.kind === "dm" ? {} : { answeredAt: clock }),
                participants: [],
                declinedBy: new Set(),
            };
            calls.set(call.id, call);
            recordings.set(call.id, { status: "recording", tracks: [] });
        }
        const participant = joinAs(call, userId);
        changed(call);
        return { call, participant };
    };
    const leave = (call: FakeCall, userId: string) => {
        for (const participant of call.participants)
            if (participant.userId === userId && participant.leftAt === null) {
                participant.leftAt = clock;
                participant.connected = false;
            }
        // It ends with its last participant: missed if it still rang.
        if (call.status !== "ended" && inCall(call).length === 0)
            end(call, call.status === "ringing" ? "missed" : "hangup");
        changed(call);
    };
    const callOf = (id: string): FakeCall => {
        const call = calls.get(id);
        if (!call) throw new HappyCloudRequestRefusal("No such call.", "not_found", 404, {});
        return call;
    };

    const request: HappyCloudRequest = async (method, path, body) => {
        requests.push({ method, path, body });
        const failure = failures.findIndex(
            (entry) => entry.method === method && path.startsWith(entry.pathStart),
        );
        if (failure >= 0) {
            failures.splice(failure, 1);
            return new Promise<never>(() => undefined);
        }
        const refusal = refusals.findIndex(
            (entry) => entry.method === method && path.startsWith(entry.pathStart),
        );
        if (refusal >= 0) {
            const { status, body: answer } = refusals.splice(refusal, 1)[0]!;
            throw new HappyCloudRequestRefusal("Refused.", undefined, status, answer);
        }
        await Promise.resolve();
        const [route, search = ""] = path.split("?");
        const parts = (route ?? "").split("/").map(decodeURIComponent);
        const viewer = options.viewerId;
        if (method === "GET" && route === "v0/config")
            return { config: { featureFlags: voiceCalls ? ["voice_calls"] : [] } };
        // v0/messaging/channels/{id}/call and /calls
        if (parts[1] === "messaging" && parts[2] === "channels" && parts[3] !== undefined) {
            const channelId = parts[3];
            if (method === "POST" && parts[4] === "call") {
                const { call, participant } = start(channelId, viewer);
                return { call: wire(call), session: session(call.id, participant) };
            }
            if (method === "GET" && parts[4] === "calls") {
                if (!channels.get(channelId)?.members.has(viewer))
                    throw new HappyCloudRequestRefusal("Forbidden.", "forbidden", 403, {});
                const query = new URLSearchParams(search);
                const limit = Number(query.get("limit") ?? "30");
                const before = query.get("before");
                const all = [...calls.values()]
                    .filter((call) => call.channelId === channelId)
                    .sort((left, right) => right.startedAt - left.startedAt);
                const from = before === null ? 0 : all.findIndex((call) => call.id === before) + 1;
                const page = all.slice(from, from + limit);
                const more = from + limit < all.length;
                return {
                    calls: page.map(wire),
                    next: more && page.length > 0 ? page.at(-1)!.id : null,
                };
            }
        }
        if (parts[1] === "calls" && parts[2] !== undefined) {
            const call = callOf(parts[2]);
            const action = parts[3];
            if (method === "GET" && action === undefined) return { call: wire(call) };
            if (method === "POST" && action === "join") {
                if (call.status === "ended")
                    throw new HappyCloudRequestRefusal(
                        "This call has ended.",
                        "call_ended",
                        409,
                        {},
                    );
                const participant = joinAs(call, viewer);
                changed(call);
                return { call: wire(call), session: session(call.id, participant) };
            }
            if (method === "POST" && action === "token") {
                const participant = call.participants.find(
                    (entry) => entry.userId === viewer && entry.leftAt === null,
                );
                if (call.status === "ended")
                    throw new HappyCloudRequestRefusal(
                        "This call has ended.",
                        "call_ended",
                        409,
                        {},
                    );
                if (!participant)
                    throw new HappyCloudRequestRefusal("Not in this call.", "not_in_call", 409, {});
                return { session: session(call.id, participant) };
            }
            if (method === "POST" && action === "heartbeat") {
                if (call.status === "ended")
                    throw new HappyCloudRequestRefusal(
                        "This call has ended.",
                        "call_ended",
                        409,
                        {},
                    );
                const participant = call.participants.find(
                    (entry) => entry.userId === viewer && entry.leftAt === null,
                );
                if (!participant)
                    throw new HappyCloudRequestRefusal("Not in this call.", "not_in_call", 409, {});
                heartbeats.push(call.id);
                if (!participant.connected) {
                    participant.connected = true;
                    changed(call);
                }
                return {};
            }
            if (method === "POST" && action === "leave") {
                leave(call, viewer);
                return { call: wire(call) };
            }
            if (method === "POST" && action === "decline") {
                if (channels.get(call.channelId)?.kind !== "dm")
                    throw new HappyCloudRequestRefusal(
                        "Channel calls don't ring.",
                        "not_ringing",
                        409,
                        {},
                    );
                if (call.startedBy === viewer)
                    throw new HappyCloudRequestRefusal(
                        "You started this call.",
                        "invalid",
                        400,
                        {},
                    );
                // Declining a call that no longer rings changes nothing.
                if (call.status !== "ringing") return { call: wire(call) };
                call.declinedBy.add(viewer);
                const others = [...(channels.get(call.channelId)?.members ?? [])].filter(
                    (id) => id !== call.startedBy,
                );
                if (call.status === "ringing" && others.every((id) => call.declinedBy.has(id))) {
                    end(call, "declined");
                }
                changed(call);
                return { call: wire(call) };
            }
            if (method === "GET" && action === "recording") {
                const recording = recordings.get(call.id);
                if (!recording)
                    throw new HappyCloudRequestRefusal("No recording.", "not_found", 404, {});
                if (parts[4] === "tracks" && parts[5] !== undefined && parts[6] !== undefined) {
                    const bytes = trackBytes.get(`${call.id}/${parts[5]}/${parts[6]}`);
                    if (!bytes)
                        throw new HappyCloudRequestRefusal(
                            "No such track in this call's recording.",
                            "not_found",
                            404,
                            {},
                        );
                    return bytes;
                }
                return { recording: recordingWire(call.id, recording) };
            }
        }
        throw new HappyCloudRequestRefusal("No such route.", "not_found", 404, {});
    };

    return {
        request,
        requests,
        heartbeats,
        channelAdd(input) {
            channels.set(input.id, { kind: input.kind, members: new Set(input.members) });
        },
        callStart(channelId, userId) {
            return start(channelId, userId).call.id;
        },
        callJoin(callId, userId) {
            const call = callOf(callId);
            joinAs(call, userId);
            changed(call);
        },
        callLeave(callId, userId) {
            leave(callOf(callId), userId);
        },
        connectedUpdate(callId, userId, connected) {
            const call = callOf(callId);
            for (const participant of call.participants)
                if (participant.userId === userId && participant.leftAt === null)
                    participant.connected = connected;
            changed(call);
        },
        recordingUpdate(callId, status, tracks) {
            const recording = recordings.get(callId) ?? { status, tracks: [] };
            recording.status = status;
            if (tracks) {
                recording.tracks = [...tracks];
                recording.durationMs = Math.max(
                    0,
                    ...tracks.map((track) => track.startOffsetMs + track.durationMs),
                );
            }
            recordings.set(callId, recording);
            options.event?.("calls.recording.updated", { callId, status });
        },
        voiceCallsUpdate(on) {
            voiceCalls = on;
            options.event?.("config.updated", {});
        },
        trackAdd(callId, participantId, track, bytes) {
            trackBytes.set(`${callId}/${participantId}/${track}`, bytes);
        },
        call(callId) {
            return wire(callOf(callId));
        },
        refuseNext(method, pathStart, status, body) {
            refusals.push({ method, pathStart, status, body });
        },
        failNext(method, pathStart) {
            failures.push({ method, pathStart });
        },
        advance(milliseconds) {
            clock += milliseconds;
            for (const call of calls.values())
                if (call.status === "ringing" && clock - call.startedAt >= RING_MS) {
                    end(call, "missed");
                    changed(call);
                }
        },
    };
}
