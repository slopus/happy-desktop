import { createContext, useContext, type CSSProperties } from "react";
import type { ConversationCallEntry } from "happy-desktop-state";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { gptLiveCallClockRun, gptLiveCallDurationFormat } from "./gptLiveCallMotion";
import { initialsOf } from "./pages/surfaces/surfacePresentation";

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
    /** Joins a call still in progress; absent where this window is already in it. */
    onJoin?(callId: string): void;
}

/** A transcript's call rows' actions; absent, rows show the recording without a player. */
export const HappyCallRowActionsContext = createContext<HappyCallRowActions | undefined>(undefined);

/** How many faces a call row shows before the rest are only named. */
const FACES = 3;

export interface HappyCallRowProps {
    readonly entry: ConversationCallEntry;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

function titleOf(entry: ConversationCallEntry): string {
    if (entry.status === "ringing") return "Calling…";
    if (entry.status === "active") return "Call in progress";
    if (entry.endReason === "missed" || entry.endReason === "timeout") return "Missed call";
    if (entry.endReason === "declined") return "Declined call";
    return entry.durationMs === null
        ? "Call"
        : `Call · ${gptLiveCallDurationFormat(entry.durationMs)}`;
}

/**
 * HappyCallRow — a voice call in a channel's transcript, in its place by when
 * it started: how it went, who was in it, and its recording. While the call
 * is on it offers to join; once its recording is ready it plays it, every
 * voice aligned where it spoke. It is one framed row of a fixed height in
 * every state, so a call ending or its recording finishing moves nothing.
 */
export function HappyCallRow(props: HappyCallRowProps) {
    const entry = props.entry;
    const actions = useContext(HappyCallRowActionsContext);
    const names = entry.people.map((person) => person.name);
    const missed =
        entry.endReason === "missed" ||
        entry.endReason === "timeout" ||
        entry.endReason === "declined";
    const playback = actions?.playback?.callId === entry.id ? actions.playback : undefined;
    const failure =
        actions?.playbackFailure?.callId === entry.id ? actions.playbackFailure.message : undefined;
    const recording = entry.recording;
    const trailing = (() => {
        if (entry.status !== "ended") {
            const join = actions?.onJoin;
            return (
                <>
                    {entry.recording.status === "none" ? null : <HappyCallRecordingBadge />}
                    {join ? (
                        <Button onClick={() => join(entry.id)} size="small" variant="success">
                            Join
                        </Button>
                    ) : null}
                </>
            );
        }
        if (recording.status === "processing")
            return <span className="happy-call-row__status">Preparing recording…</span>;
        if (recording.status === "recording")
            return <span className="happy-call-row__status">Saving recording…</span>;
        if (recording.status === "failed")
            return <span className="happy-call-row__status">Recording unavailable</span>;
        if (recording.status !== "ready" || actions === undefined) return null;
        const playing = playback?.status === "playing" || playback?.status === "loading";
        const label = playing ? "Pause recording" : "Play recording";
        return (
            <>
                <span
                    className="happy-call-row__time"
                    data-happy-desktop-ui="call-row-time"
                    ref={(node) =>
                        node && playback
                            ? gptLiveCallClockRun(node, 0, playback.positionRead)
                            : undefined
                    }
                >
                    {playback ? null : gptLiveCallDurationFormat(recording.durationMs)}
                </span>
                <Tooltip label={failure ?? label}>
                    <Button
                        aria-label={label}
                        aria-pressed={playing}
                        className="happy-call-row__play"
                        iconOnly
                        loading={playback?.status === "loading"}
                        onClick={() => (playing ? actions.onPause() : actions.onPlay(entry.id))}
                        size="small"
                        variant="ghost"
                    >
                        <Icon name={playing ? "pause" : "play"} size={14} />
                    </Button>
                </Tooltip>
            </>
        );
    })();
    return (
        <div
            className={["happy-call-row", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="call-row"
            data-status={entry.status}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <div className="happy-call-row__frame" data-happy-desktop-ui="call-row-frame">
                <span
                    className="happy-call-row__mark"
                    data-missed={missed ? "" : undefined}
                    data-status={entry.status}
                >
                    <Icon name={missed ? "call-end" : "call"} size={16} />
                </span>
                <span className="happy-call-row__title">{titleOf(entry)}</span>
                <span aria-hidden="true" className="happy-call-row__faces">
                    {entry.people.slice(0, FACES).map((person) => (
                        <Avatar
                            initials={initialsOf(person.name)}
                            key={person.userId}
                            placeholderSeed={person.userId}
                            size="xs"
                            {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                        />
                    ))}
                </span>
                <span className="happy-call-row__people" title={names.join(", ")}>
                    {names.join(", ")}
                </span>
                <span className="happy-call-row__trailing">{trailing}</span>
            </div>
        </div>
    );
}
