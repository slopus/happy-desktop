import {
    createContext,
    useContext,
    type CSSProperties,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
} from "react";
import type { ConversationCall, ConversationCallEntry } from "happy-desktop-state";
import { Button } from "./Button";
import {
    HappyCallCard,
    HappyCallCardSection,
    HappyCallFaces,
    HappyCallGlyph,
    HappyCallSlot,
    type HappyCallTone,
} from "./HappyCallCard";
import { happyCallEntryBand } from "./happyCallGeometry";
import { happyCallPlaybackNotice, HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { Icon, type IconName } from "./Icon";
import { Message, type MessagePeer } from "./Message";
import type { ConversationMessagePeople } from "./conversationRowHeight";
import { gptLiveCallClockRun, gptLiveCallDurationFormat } from "./gptLiveCallMotion";
import { personNameTone } from "./personHue";
import { initialsOf } from "./pages/surfaces/surfacePresentation";
import { t } from "happy-desktop-i18n";

/** The one recording this window is playing, as a call row shows it. */
export interface HappyCallRowPlayback {
    readonly callId: string;
    readonly status: "loading" | "playing" | "paused";
    /** Where playback is, in milliseconds, read while the row is on screen. */
    readonly positionRead: () => number;
}

/** What a channel's call rows can do, given by the page that holds them. */
export interface HappyCallRowActions {
    readonly playback?: HappyCallRowPlayback;
    /** Why the last recording would not play, on the row of that call. */
    readonly playbackFailure?: { readonly callId: string; readonly message: string };
    onPlay(callId: string): void;
    onPause(): void;
    /** Moves a recording's playback, starting it there when it is not the one playing. */
    onSeek(callId: string, positionMs: number): void;
    /** Joins a call still in progress; absent where this window is already in it. */
    onJoin?(callId: string): void;
    /** Reads the call a row on screen stands for, which it does not hold yet. */
    onCallWant?(callId: string): void;
    /** The clock a call in progress counts on; a fixture pins it. */
    readonly clock?: () => number;
}

/** A transcript's call rows' actions; absent, rows show the recording without a player. */
export const HappyCallRowActionsContext = createContext<HappyCallRowActions | undefined>(undefined);

/** A call's length as the card's meta line says it: `45 s`, `12 min`, `1 h 5 min`. */
export function happyCallLengthText(milliseconds: number): string {
    const words = t().conversation.call;
    const seconds = Math.max(0, Math.round(milliseconds / 1000));
    if (seconds < 60) return words.lengthSeconds({ count: seconds });
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return words.lengthMinutes({ count: minutes });
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0
        ? words.lengthHours({ count: hours })
        : words.lengthHoursMinutes({ hours, minutes: rest });
}

function headOf(
    entry: ConversationCallEntry,
    own: boolean,
): { readonly title: string; readonly icon: IconName; readonly tone: HappyCallTone } {
    const words = t().conversation.call;
    const call = entry.call;
    // Until it is read, a call message is what it says it is.
    if (call.status === "loading") return { title: words.voiceCall, icon: "call", tone: "ended" };
    if (call.status === "unavailable")
        return { title: words.unavailable, icon: "call-end", tone: "ended" };
    if (call.status === "ringing")
        return { title: own ? words.calling : words.incoming, icon: "call", tone: "live" };
    if (call.status === "active") return { title: words.inProgress, icon: "call", tone: "live" };
    if (call.outcome === "missed") return { title: words.missed, icon: "call-end", tone: "failed" };
    if (call.outcome === "declined")
        return { title: words.declined, icon: "call-end", tone: "failed" };
    if (call.outcome === "notConnected")
        return { title: words.notConnected, icon: "call-end", tone: "failed" };
    return { title: words.voiceCall, icon: "call", tone: "ended" };
}

export interface HappyCallEntryCardProps {
    readonly entry: ConversationCallEntry;
    /** The reader started the call. */
    readonly own?: boolean;
    /** When it started, as the transcript writes a time. */
    readonly time?: string;
    /** The clock a call in progress counts on; a fixture pins it. */
    readonly clock?: () => number;
}

/**
 * HappyCallEntryCard — a call in a transcript as one card: how it went and
 * when, who was in it, and under a hairline what it offers — joining while it
 * goes on, and once it has ended its recording, with a player. A call that
 * never connected says so and has nothing under its head. One not read yet is
 * its head alone, asking for the call as it is drawn; one the server no
 * longer has says it is unavailable.
 */
export function HappyCallEntryCard(props: HappyCallEntryCardProps) {
    const entry = props.entry;
    const call = entry.call;
    const actions = useContext(HappyCallRowActionsContext);
    const head = headOf(entry, props.own === true);
    const band = happyCallEntryBand(entry);
    const clock = props.clock ?? actions?.clock ?? Date.now;
    const want = actions?.onCallWant;
    const meta =
        call.status === "loading" ? (
            <span ref={(node) => (node && want ? want(entry.callId) : undefined)}>
                {props.time}
            </span>
        ) : call.status === "active" ? (
            <>
                <span
                    className="happy-call-card__clock"
                    data-happy-desktop-ui="call-card-clock"
                    ref={(node) =>
                        node ? gptLiveCallClockRun(node, call.startedAt, clock) : undefined
                    }
                    role="timer"
                />
                {props.time ? t().conversation.call.started({ time: props.time }) : null}
            </>
        ) : call.status === "ended" && call.outcome === "connected" && call.durationMs !== null ? (
            [props.time, happyCallLengthText(call.durationMs)].filter(Boolean).join(" · ")
        ) : (
            props.time
        );
    const join = actions?.onJoin;
    const section =
        band === "join" ? (
            <>
                <HappyCallRecordingBadge />
                <span className="happy-call-card__note">
                    {join ? happyCallPlaybackNotice() : t().conversation.call.youreIn}
                </span>
                {join ? (
                    <Button
                        onClick={(event) => {
                            if (event.isTrusted) join(entry.callId);
                        }}
                        size="small"
                        variant="success"
                    >
                        {t().conversation.call.join}
                    </Button>
                ) : null}
            </>
        ) : band === "recording" && call.status === "ended" ? (
            <HappyCallRecordingBand actions={actions} call={call} callId={entry.callId} />
        ) : undefined;
    const people = call.status === "loading" || call.status === "unavailable" ? [] : call.people;
    return (
        <HappyCallCard
            aria-label={head.title}
            lead={<HappyCallGlyph icon={head.icon} tone={head.tone} />}
            meta={meta}
            title={head.title}
            {...(people.length > 0
                ? {
                      trailing: (
                          <HappyCallFaces
                              people={people.map((person) => ({
                                  id: person.userId,
                                  name: person.name,
                                  ...(person.imageUrl ? { imageUrl: person.imageUrl } : {}),
                              }))}
                          />
                      ),
                  }
                : {})}
        >
            {section === undefined ? null : <HappyCallCardSection>{section}</HappyCallCardSection>}
        </HappyCallCard>
    );
}

/** How far an arrow key moves a recording, in milliseconds. */
const SEEK_STEP_MS = 5_000;

/** The scrubber's position, as a share of the recording, from a pointer over its track. */
function shareAt(track: HTMLElement, clientX: number): number {
    const box = track.getBoundingClientRect();
    return box.width <= 0 ? 0 : Math.min(1, Math.max(0, (clientX - box.left) / box.width));
}

/** Draws where playback is: the scrubber's fill and the elapsed time. */
function playerDraw(player: HTMLElement, positionMs: number, totalMs: number): void {
    const share = totalMs <= 0 ? 0 : Math.min(1, Math.max(0, positionMs / totalMs));
    player.style.setProperty("--happy-call-progress", String(share));
    const elapsed = player.querySelector<HTMLElement>("[data-elapsed]");
    const text = gptLiveCallDurationFormat(positionMs);
    if (elapsed && elapsed.textContent !== text) elapsed.textContent = text;
    const slider = player.querySelector<HTMLElement>("[role=slider]");
    slider?.setAttribute("aria-valuenow", String(Math.round(positionMs)));
    slider?.setAttribute("aria-valuetext", text);
}

/**
 * Keeps the player showing where playback is: every frame while it plays,
 * once while it is paused. A drag on the scrubber owns the drawing until it
 * lets go. Returns the cleanup.
 */
function playerRun(
    player: HTMLElement,
    read: () => number,
    totalMs: number,
    playing: boolean,
): () => void {
    let frame: number | undefined;
    const step = (): void => {
        if (player.dataset.scrubbing === undefined) playerDraw(player, read(), totalMs);
        frame = playing ? requestAnimationFrame(step) : undefined;
    };
    step();
    return () => {
        if (frame !== undefined) cancelAnimationFrame(frame);
    };
}

/** The recording band of an ended call: where its recording stands, or its player. */
function HappyCallRecordingBand(props: {
    readonly call: ConversationCall;
    readonly callId: string;
    readonly actions: HappyCallRowActions | undefined;
}) {
    const { call, callId, actions } = props;
    const recording = call.recording;
    if (recording.status === "recording" || recording.status === "processing")
        return (
            <>
                <HappyCallSlot>
                    <Icon name="clock" size={16} />
                </HappyCallSlot>
                <span className="happy-call-card__note">
                    {recording.status === "recording"
                        ? t().conversation.call.savingRecording
                        : t().conversation.call.preparingRecording}
                </span>
            </>
        );
    if (recording.status !== "ready")
        return (
            <>
                <HappyCallSlot tone="failed">
                    <Icon name="alert" size={16} />
                </HappyCallSlot>
                <span className="happy-call-card__note">
                    {t().conversation.call.recordingUnavailable}
                </span>
            </>
        );
    const totalMs = recording.durationMs;
    const playback = actions?.playback?.callId === callId ? actions.playback : undefined;
    const failure =
        actions?.playbackFailure?.callId === callId ? actions.playbackFailure.message : undefined;
    const playing = playback?.status === "playing" || playback?.status === "loading";
    const label = playing
        ? t().conversation.call.pauseRecording
        : t().conversation.call.playRecording;
    const seek = (positionMs: number): void =>
        actions?.onSeek(callId, Math.min(totalMs, Math.max(0, positionMs)));
    const scrubStart = (event: PointerEvent<HTMLElement>): void => {
        if (actions === undefined || event.button !== 0) return;
        const track = event.currentTarget;
        const player = track.closest<HTMLElement>(".happy-call-player");
        if (!player) return;
        track.setPointerCapture(event.pointerId);
        player.dataset.scrubbing = "";
        playerDraw(player, shareAt(track, event.clientX) * totalMs, totalMs);
    };
    const scrubMove = (event: PointerEvent<HTMLElement>): void => {
        const track = event.currentTarget;
        const player = track.closest<HTMLElement>(".happy-call-player");
        if (player?.dataset.scrubbing === undefined) return;
        playerDraw(player, shareAt(track, event.clientX) * totalMs, totalMs);
    };
    const scrubEnd = (event: PointerEvent<HTMLElement>): void => {
        const track = event.currentTarget;
        const player = track.closest<HTMLElement>(".happy-call-player");
        if (player?.dataset.scrubbing === undefined) return;
        delete player.dataset.scrubbing;
        if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
        seek(shareAt(track, event.clientX) * totalMs);
    };
    const scrubKey = (event: KeyboardEvent<HTMLElement>): void => {
        const at = playback?.positionRead() ?? 0;
        const target =
            event.key === "ArrowLeft" || event.key === "ArrowDown"
                ? at - SEEK_STEP_MS
                : event.key === "ArrowRight" || event.key === "ArrowUp"
                  ? at + SEEK_STEP_MS
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? totalMs
                      : undefined;
        if (target === undefined) return;
        event.preventDefault();
        seek(target);
    };
    return (
        <>
            <HappyCallSlot>
                <Button
                    aria-label={label}
                    aria-pressed={playing}
                    className="happy-call-play"
                    data-happy-desktop-ui="call-play"
                    disabled={actions === undefined}
                    iconOnly
                    loading={playback?.status === "loading"}
                    onClick={() => (playing ? actions?.onPause() : actions?.onPlay(callId))}
                    size="small"
                    variant="secondary"
                >
                    <Icon name={playing ? "pause" : "play"} size={14} />
                </Button>
            </HappyCallSlot>
            {failure === undefined ? (
                <span
                    className="happy-call-player"
                    data-happy-desktop-ui="call-player"
                    ref={(node) =>
                        node
                            ? playback
                                ? playerRun(
                                      node,
                                      playback.positionRead,
                                      totalMs,
                                      playback.status === "playing",
                                  )
                                : playerDraw(node, 0, totalMs)
                            : undefined
                    }
                    style={{ "--happy-call-progress": "0" } as CSSProperties}
                >
                    <span
                        aria-disabled={actions === undefined ? true : undefined}
                        aria-label={t().conversation.call.recordingPosition}
                        aria-valuemax={Math.round(totalMs)}
                        aria-valuemin={0}
                        aria-valuenow={0}
                        className="happy-call-scrubber"
                        data-happy-desktop-ui="call-scrubber"
                        onKeyDown={scrubKey}
                        onLostPointerCapture={scrubEnd}
                        onPointerCancel={scrubEnd}
                        onPointerDown={scrubStart}
                        onPointerMove={scrubMove}
                        onPointerUp={scrubEnd}
                        role="slider"
                        tabIndex={actions === undefined ? -1 : 0}
                    >
                        <span className="happy-call-scrubber__track">
                            <span className="happy-call-scrubber__fill" />
                        </span>
                        <span className="happy-call-scrubber__thumb" />
                    </span>
                    <span className="happy-call-player__time">
                        <span data-elapsed="">00:00</span>
                        {` / ${gptLiveCallDurationFormat(totalMs)}`}
                    </span>
                </span>
            ) : (
                <span className="happy-call-card__note" data-tone="failed" role="alert">
                    {failure}
                </span>
            )}
        </>
    );
}

export interface HappyCallRowProps {
    readonly entry: ConversationCallEntry;
    /**
     * Where the call stands among people, as a message of whoever started it
     * would: the same value its row was sized from. Absent, the card stands
     * alone at the column's leading edge.
     */
    readonly people?: ConversationMessagePeople;
    /** The reader, whose own calls stand on their side. */
    readonly viewerId?: string;
    /** When it started, as the transcript writes a time. */
    readonly time?: string;
    readonly clock?: () => number;
    /** Opens the profile of whoever started it, from their name. */
    onPersonOpen?(userId: string): void;
    /** Opens its message's menu, such as to delete it, and the call with it. */
    onContextMenu?(event: MouseEvent<HTMLElement>): void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyCallRow — a voice call in a channel's transcript, at its call message,
 * drawn as a message of whoever started it: on their side, under their name
 * and beside their face where the transcript shows them, its card where their
 * attachments stand.
 */
export function HappyCallRow(props: HappyCallRowProps) {
    const entry = props.entry;
    const starter = entry.startedBy;
    const own = props.viewerId !== undefined && starter.userId === props.viewerId;
    const card = (
        <HappyCallEntryCard
            entry={entry}
            own={own}
            {...(props.time === undefined ? {} : { time: props.time })}
            {...(props.clock === undefined ? {} : { clock: props.clock })}
        />
    );
    const people = props.people;
    if (people === undefined)
        return (
            <div
                className={["happy-call-row", props.className].filter(Boolean).join(" ")}
                data-happy-desktop-ui="call-row"
                data-testid={props["data-testid"]}
                onContextMenu={props.onContextMenu}
                style={props.style}
            >
                {card}
            </div>
        );
    const peer: MessagePeer = {
        opens: people.opens,
        closes: people.closes,
        ...(people.named ? { name: personNameTone(starter.userId) } : {}),
        ...(people.lane ? { lane: true } : {}),
        ...(people.face ? { face: true } : {}),
    };
    const open = props.onPersonOpen;
    return (
        <Message
            author={starter.name}
            body=""
            className={["happy-call-message", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="call-row"
            data-testid={props["data-testid"]}
            initials={initialsOf(starter.name)}
            {...(props.onContextMenu ? { onContextMenu: props.onContextMenu } : {})}
            own={own}
            peer={peer}
            placeholderSeed={starter.userId}
            style={props.style}
            {...(starter.imageUrl ? { imageUrl: starter.imageUrl } : {})}
            {...(open ? { onAuthorSelect: () => open(starter.userId) } : {})}
        >
            {card}
        </Message>
    );
}
