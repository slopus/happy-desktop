import { Avatar } from "./Avatar";
import { HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { gptLiveCallClockRun } from "./gptLiveCallMotion";
import { initialsOf } from "./pages/surfaces/surfacePresentation";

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
    /**
     * `ringing` while a direct message call waits for an answer; `connecting`
     * and `reconnecting` while the audio is not through.
     */
    readonly state: "starting" | "ringing" | "connecting" | "live" | "reconnecting";
    /** What the call is in: `#name`, or the other people's names. */
    readonly title: string;
    readonly people: readonly HappyCallPerson[];
    /** When the call went live here, in epoch milliseconds. */
    readonly since?: number;
    /** The clock its length is counted on; a fixture pins it. */
    readonly clock?: () => number;
    /** Shows the channel the call is in. */
    onOpen?(): void;
}

/** How many faces the bar shows before it only counts the rest. */
const FACES = 3;

const STATE_WORDS = {
    starting: "Joining…",
    ringing: "Ringing…",
    connecting: "Connecting…",
    reconnecting: "Reconnecting…",
} as const;

/**
 * HappyCallBar — the window's Happy call, at the left of the status bar,
 * wherever the reader is: that it is recorded, where it is, how long it has
 * run, and a face for each person in it, ringed while they speak. Mute and
 * hang-up live in the row's voice slot (`GptLivePhone`), so nothing this bar
 * writes moves a button. Where the bar is too narrow the title goes first,
 * then the length; the recording badge always stays.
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
            <span className="happy-call-bar__time">{STATE_WORDS[props.state]}</span>
        );
    const content = (
        <>
            <HappyCallRecordingBadge />
            <span className="happy-call-bar__faces" data-happy-desktop-ui="call-bar-faces">
                {people.slice(0, FACES).map((person) => (
                    <span
                        className="happy-call-bar__face"
                        data-connected={person.connected ? "" : undefined}
                        data-speaking={person.speaking ? "" : undefined}
                        key={person.id}
                        title={person.self ? `${person.name} (you)` : person.name}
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
            {status}
            <span className="happy-call-bar__title">{props.title}</span>
        </>
    );
    const label = `Call in ${props.title}, recorded`;
    return props.onOpen ? (
        <button
            aria-label={label}
            className="happy-call-bar"
            data-happy-desktop-ui="call-bar"
            data-state={props.state}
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
            data-state={props.state}
            role="group"
        >
            {content}
        </div>
    );
}
