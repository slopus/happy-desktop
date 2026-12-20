import type { HappyMessagingChannelSnapshot } from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { initialsOf } from "../surfaces/surfacePresentation";
import { happyMessagingMemberCountText } from "./HappyMessagingDialogs";
import { t } from "happy-desktop-i18n";

/** How many faces stand for the people in it before the rest are only counted. */
const FACES = 3;

export interface HappyMessagingChannelAboutProps {
    /** The channel as its store holds it. */
    readonly channel: HappyMessagingChannelSnapshot;
    /** Opens the channel's topic and settings. Absent for a direct message, which has none. */
    readonly onAboutOpen?: () => void;
    /** Opens who is in the channel. Absent for a direct message. */
    readonly onMembersOpen?: () => void;
    readonly className?: string;
    readonly "data-testid"?: string;
}

/**
 * HappyMessagingChannelAbout — what a channel's tab strip says about it
 * beyond its name: its topic, and the faces and number of the people in it.
 *
 * It rides the trailing lane of the strip, where an agent session shows who
 * else is looking, so the page under it is only the conversation. The topic
 * opens the channel's settings and the faces open its members. A direct
 * message has neither: with several people it shows their faces and nothing
 * to press, and with one other person, whose face its tab already wears, it
 * draws nothing.
 */
export function HappyMessagingChannelAbout(props: HappyMessagingChannelAboutProps) {
    const snapshot = props.channel;
    const channel = snapshot.channel;
    if (channel === undefined) return null;
    const dm = channel.kind === "dm";
    const memberIds = snapshot.members.map((member) => member.userId);
    // A direct message is named by the others in it, so theirs are its faces.
    const ids = dm ? memberIds.filter((id) => id !== snapshot.viewerId) : memberIds;
    if (dm && ids.length < 2) return null;
    const faces = ids.slice(0, FACES).map((userId) => {
        const person = snapshot.people.get(userId);
        return (
            <Avatar
                initials={initialsOf(person?.name ?? t().surfaces.messaging.someone)}
                key={userId}
                placeholderSeed={userId}
                size="xs"
                {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
            />
        );
    });
    const count = dm ? ids.length : channel.memberCount;
    const members = (
        <>
            <span
                aria-hidden="true"
                className="happy-messaging-about__faces"
                data-happy-desktop-ui="messaging-about-faces"
            >
                {faces}
            </span>
            <span className="happy-messaging-about__count">{String(count)}</span>
        </>
    );
    return (
        <div
            className={["happy-messaging-about", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="messaging-about"
            data-testid={props["data-testid"]}
        >
            {!dm && channel.topic !== "" ? (
                props.onAboutOpen ? (
                    <button
                        aria-label={t().surfaces.messaging.about.topicLabel({
                            topic: channel.topic,
                        })}
                        className="happy-messaging-about__topic"
                        data-happy-desktop-ui="messaging-about-topic"
                        onClick={props.onAboutOpen}
                        title={channel.topic}
                        type="button"
                    >
                        {channel.topic}
                    </button>
                ) : (
                    <span
                        className="happy-messaging-about__topic"
                        data-happy-desktop-ui="messaging-about-topic"
                        title={channel.topic}
                    >
                        {channel.topic}
                    </span>
                )
            ) : null}
            {!dm && props.onMembersOpen ? (
                <button
                    aria-label={t().surfaces.messaging.about.membersLabel({
                        members: happyMessagingMemberCountText(count),
                    })}
                    className="happy-messaging-about__members"
                    data-happy-desktop-ui="messaging-about-members"
                    onClick={props.onMembersOpen}
                    title={t().surfaces.messaging.about.members}
                    type="button"
                >
                    {members}
                </button>
            ) : (
                <span
                    aria-label={
                        dm
                            ? t().surfaces.messaging.people({ count })
                            : happyMessagingMemberCountText(count)
                    }
                    className="happy-messaging-about__members"
                    data-happy-desktop-ui="messaging-about-members"
                    role="img"
                >
                    {members}
                </span>
            )}
        </div>
    );
}
