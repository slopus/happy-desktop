import { Button } from "./Button";
import { HappyCallCard, HappyCallFaces, HappyCallGlyph } from "./HappyCallCard";
import { happyCallPlaybackNotice, HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { gptLiveCallClockRun } from "./gptLiveCallMotion";
import { t } from "happy-desktop-i18n";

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

/**
 * HappyCallJoinBanner — a call in progress in the channel, over its composer,
 * as the same card the call has in the transcript, at the composer's width:
 * how long it has run, who is in it, that it is recorded and who can play it
 * back, and Join. Once the reader is in, it says so in
 * place of the line, and Join goes.
 */
export function HappyCallJoinBanner(props: HappyCallJoinBannerProps) {
    const clock = props.clock ?? Date.now;
    const count = props.people.length;
    const words = t().conversation.call;
    return (
        <HappyCallCard
            aria-label={words.inProgress}
            lead={<HappyCallGlyph icon="call" tone="live" />}
            meta={
                <>
                    <span
                        className="happy-call-card__clock"
                        data-happy-desktop-ui="call-join-time"
                        ref={(node) =>
                            node ? gptLiveCallClockRun(node, props.since, clock) : undefined
                        }
                        role="timer"
                    />
                    {" · "}
                    <span data-happy-desktop-ui="call-recorded-notice">
                        {props.joined
                            ? words.youreIn
                            : props.busy
                              ? words.joiningEnds
                              : happyCallPlaybackNotice()}
                    </span>
                </>
            }
            title={words.inProgressPeople({ count })}
            trailing={
                <>
                    <HappyCallFaces people={props.people} />
                    <HappyCallRecordingBadge />
                    {props.joined ? null : (
                        <Button
                            onClick={(event) => {
                                if (event.isTrusted) props.onJoin();
                            }}
                            size="small"
                            variant="success"
                        >
                            {words.join}
                        </Button>
                    )}
                </>
            }
            variant="banner"
        />
    );
}
