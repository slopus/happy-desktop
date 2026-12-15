import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { HAPPY_CALL_RECORDED_NOTICE, HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { Icon } from "./Icon";
import { gptLiveCallClockRun } from "./gptLiveCallMotion";
import { initialsOf } from "./pages/surfaces/surfacePresentation";

export interface HappyCallJoinBannerProps {
    /** Who is in the call now. */
    readonly people: readonly {
        readonly id: string;
        readonly name: string;
        readonly imageUrl?: string;
    }[];
    /** When the call started, in epoch milliseconds. */
    readonly since: number;
    readonly clock?: () => number;
    /** This window is in the call. */
    readonly joined: boolean;
    /** Joining leaves the reader's call elsewhere. */
    readonly busy?: boolean;
    onJoin(): void;
}

const FACES = 4;

/**
 * HappyCallJoinBanner — a call in progress in the channel, over its composer:
 * that it is recorded, who is in it and for how long, and Join, with the line
 * every call says before anyone joins. Once the reader is in, it says so in
 * place of the button.
 */
export function HappyCallJoinBanner(props: HappyCallJoinBannerProps) {
    const clock = props.clock ?? Date.now;
    const count = props.people.length;
    return (
        <div
            className="happy-call-join"
            data-happy-desktop-ui="call-join"
            role="group"
            aria-label="Call in progress"
        >
            <span className="happy-call-join__mark">
                <Icon name="call" size={16} />
            </span>
            <span className="happy-call-join__copy">
                <span className="happy-call-join__title">
                    <span>
                        {count === 1
                            ? "Call in progress · 1 person"
                            : `Call in progress · ${String(count)} people`}
                    </span>
                    <span
                        className="happy-call-join__time"
                        ref={(node) =>
                            node ? gptLiveCallClockRun(node, props.since, clock) : undefined
                        }
                        role="timer"
                    />
                </span>
                <span
                    className="happy-call-join__notice"
                    data-happy-desktop-ui="call-recorded-notice"
                >
                    {props.joined
                        ? "You're in this call. It is being recorded."
                        : props.busy
                          ? `Joining ends your current call. ${HAPPY_CALL_RECORDED_NOTICE}`
                          : HAPPY_CALL_RECORDED_NOTICE}
                </span>
            </span>
            <span aria-hidden="true" className="happy-call-join__faces">
                {props.people.slice(0, FACES).map((person) => (
                    <Avatar
                        initials={initialsOf(person.name)}
                        key={person.id}
                        placeholderSeed={person.id}
                        size="xs"
                        {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                    />
                ))}
            </span>
            <HappyCallRecordingBadge />
            {props.joined ? null : (
                <Button
                    onClick={(event) => {
                        if (event.isTrusted) props.onJoin();
                    }}
                    size="small"
                    variant="success"
                >
                    Join
                </Button>
            )}
        </div>
    );
}
