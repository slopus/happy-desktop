import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { gptLiveCallClockRun } from "./gptLiveCallMotion";
import { initialsOf } from "./pages/surfaces/surfacePresentation";
import { t } from "happy-desktop-i18n";

/** Someone in the call, as its bar shows them. */
export interface HappyCallPerson {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** Their voice is arriving, or for the reader, their media is connected. */
    readonly connected: boolean;
    readonly speaking: boolean;
    readonly self?: boolean;
}

export interface HappyCallBarProps {
    readonly cardRef?: (element: HTMLDivElement | null) => void;
    /**
     * `ringing` while a direct message call waits for an answer; `connecting`
     * and `reconnecting` while the audio is not through.
     */
    readonly state: "starting" | "ringing" | "connecting" | "live" | "reconnecting";
    /** What the call is in: `#name`, or the other people's names. */
    readonly title: string;
    readonly people: readonly HappyCallPerson[];
    /** Human calls are recorded. Private calls with an agent are not. */
    readonly recording?: boolean;
    /** When the call went live here, in epoch milliseconds. */
    readonly since?: number;
    /** The clock its length is counted on; a fixture pins it. */
    readonly clock?: () => number;
    /** Mute and hang-up, at the card's trailing edge (`HappyCallControls`). */
    readonly controls?: ReactNode;
    /** Shows the channel the call is in. */
    onOpen?(): void;
}

/** How many faces the bar shows before it only counts the rest. */
const FACES = 3;

/**
 * HappyCallBar — the window's Happy call, wherever the reader is: a one-row
 * card standing over the status bar, so the call has the sidebar's whole
 * width rather than what the row's buttons leave. A face for each person in
 * it, ringed while they speak, then where it is over that it is recorded and
 * how long it has run, then mute and hang-up. The card hangs from the sidebar
 * footer inside `HappyCallDock`, so it moves nothing on the row. Where it is
 * too narrow the faces go first, then the length; a recording badge, when present, stays.
 */
export function HappyCallBar(props: HappyCallBarProps) {
    const people = props.people;
    const extra = people.length - FACES;
    const clock = props.clock ?? Date.now;
    const since = props.state === "live" ? props.since : undefined;
    const status =
        props.state === "live" ? (
            since === undefined ? null : (
                <span
                    className="happy-call-bar__time"
                    data-happy-desktop-ui="call-bar-time"
                    ref={(node) => (node ? gptLiveCallClockRun(node, since, clock) : undefined)}
                    role="timer"
                />
            )
        ) : (
            <span className="happy-call-bar__time">{t().conversation.call.state[props.state]}</span>
        );
    const content = (
        <>
            {people.length > 0 ? (
                <span className="happy-call-bar__faces" data-happy-desktop-ui="call-bar-faces">
                    {people.slice(0, FACES).map((person) => (
                        <span
                            className="happy-call-bar__face"
                            data-connected={person.connected ? "" : undefined}
                            data-speaking={person.speaking ? "" : undefined}
                            key={person.id}
                            title={
                                person.self
                                    ? t().conversation.call.you({ name: person.name })
                                    : person.name
                            }
                        >
                            <Avatar
                                initials={initialsOf(person.name)}
                                placeholderSeed={person.id}
                                size="xs"
                                {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                            />
                        </span>
                    ))}
                    {extra > 0 ? (
                        <span className="happy-call-bar__more">{`+${String(extra)}`}</span>
                    ) : null}
                </span>
            ) : null}
            <span className="happy-call-bar__copy">
                <span className="happy-call-bar__title">{props.title}</span>
                <span className="happy-call-bar__meta">
                    {props.recording !== false ? <HappyCallRecordingBadge /> : null}
                    {status}
                </span>
            </span>
        </>
    );
    const label =
        props.recording === false
            ? props.title
            : t().conversation.call.callInRecorded({ title: props.title });
    return (
        <div
            ref={props.cardRef}
            className="happy-call-float happy-call-bar-card"
            data-happy-desktop-ui="call-bar-card"
            data-state={props.state}
        >
            {props.onOpen ? (
                <button
                    aria-label={label}
                    className="happy-call-bar"
                    data-happy-desktop-ui="call-bar"
                    onClick={props.onOpen}
                    type="button"
                >
                    {content}
                </button>
            ) : (
                <div
                    aria-label={label}
                    className="happy-call-bar"
                    data-happy-desktop-ui="call-bar"
                    role="group"
                >
                    {content}
                </div>
            )}
            {props.controls !== undefined ? (
                <span className="happy-call-bar-card__controls">{props.controls}</span>
            ) : null}
        </div>
    );
}

/**
 * HappyCallDock — the call's cards over the status bar, hung from the sidebar
 * footer: the call itself nearest the row, and a call ringing or a microphone
 * notice stacked above it, so no two cards ever cover each other. It draws
 * nothing while it holds nothing.
 */
export function HappyCallDock(props: { readonly children?: ReactNode }) {
    return (
        <div className="happy-call-dock" data-happy-desktop-ui="call-dock">
            {props.children}
        </div>
    );
}

export interface HappyCallControlsProps {
    readonly muted: boolean;
    /**
     * Whether the microphone feeds the call. `unavailable` reads as muted, and
     * the control asks for the microphone again instead of muting.
     */
    readonly microphone?: "opening" | "on" | "unavailable";
    /** The call is not through yet: leaving cancels joining it. */
    readonly connecting?: boolean;
    onMutedChange(muted: boolean): void;
    /** Asks for the microphone again, in the same call. */
    onMicrophoneRetry?(): void;
    onLeave(): void;
}

/**
 * The call card's trailing controls: the microphone's mute, then the red
 * hang-up in the phone's own 28px box, as `GptLivePhone` lays them out.
 */
export function HappyCallControls(props: HappyCallControlsProps) {
    const unavailable = props.microphone === "unavailable";
    const muted = props.muted || unavailable;
    const words = t().conversation.call;
    const muteLabel = unavailable
        ? words.micUnavailableRetry
        : props.muted
          ? words.unmute
          : words.mute;
    const leaveLabel = props.connecting ? words.cancelCall : words.leaveCall;
    return (
        <>
            <Tooltip className="happy-gpt-live-slot" label={muteLabel}>
                <Button
                    aria-label={muteLabel}
                    aria-pressed={unavailable ? undefined : props.muted}
                    className="happy-gpt-live-mute"
                    data-muted={muted ? "" : undefined}
                    data-unavailable={unavailable ? "" : undefined}
                    iconOnly
                    onClick={() =>
                        unavailable
                            ? props.onMicrophoneRetry?.()
                            : props.onMutedChange(!props.muted)
                    }
                    size="small"
                    variant="ghost"
                >
                    <Icon name={muted ? "mic-off" : "mic"} size={14} />
                </Button>
            </Tooltip>
            <Tooltip className="happy-gpt-live-slot" label={leaveLabel}>
                <Button
                    aria-label={leaveLabel}
                    className="happy-gpt-live-phone"
                    data-happy-desktop-ui="call-leave"
                    data-status={props.connecting ? "connecting" : "active"}
                    iconOnly
                    onClick={props.onLeave}
                    size="small"
                    variant="ghost"
                >
                    <Icon name="call-end" size={14} />
                </Button>
            </Tooltip>
        </>
    );
}
