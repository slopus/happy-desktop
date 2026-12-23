import type { CSSProperties } from "react";
import { channelColors, ownBubbleColors } from "../core/themeMap";
import type { Theme } from "../core/themeValidate";
import "./channel.css";

/**
 * A channel's transcript on a phone: a person's incoming bubbles, an agent's, and the
 * reader's own, on the doodle wallpaper. The two apps draw it alike (happy-ios
 * `ChannelAgentPlan.swift` and `MessagingTokens.swift`, happy-android `chat/PeerBubble.kt`),
 * so one component stands in both phones, set in each one's own face. It has no reference
 * capture: its sizes are the apps' numbers, its positions are not measured.
 */
export function ChannelThread(props: { theme: Theme; style?: CSSProperties }) {
    const own = ownBubbleColors(props.theme);
    const c = channelColors(props.theme);
    const vars = {
        "--c-ground": c.ground,
        "--c-doodle": c.doodle,
        "--c-bubble": c.bubble,
        "--c-agent-bubble": c.agentBubble,
        "--c-text": c.text,
        "--c-meta": c.meta,
        "--c-pill": c.pill,
        "--c-depth": c.depth,
        "--c-own": own.fill,
        "--c-own-text": own.text,
        "--c-own-meta": own.meta,
    } as CSSProperties;
    return (
        <div className="channel" data-audit="floor" style={{ ...vars, ...props.style }}>
            <span className="channel__day">Today</span>
            <Bubble
                closes={false}
                label="incoming bubble"
                name="Olga"
                nameColor={c.personNames[0]}
                time="9:38"
                words="The new colors are in the preview."
            />
            <Bubble label="incoming bubble" time="9:38" words="Can we see them on a phone?" />
            <Bubble
                own
                label="your message's bubble"
                time="9:40"
                words="Yes, on both. @Happy show us"
            />
            <Bubble
                agent
                label="agent bubble"
                name="Happy"
                nameColor={c.agentName}
                note="for you"
                textColor={c.agentText}
                time="9:41"
                words="Saved the theme and opened it on iPhone and Android."
            />
            <Bubble
                label="incoming bubble"
                name="Marek"
                nameColor={c.personNames[1]}
                time="9:42"
                words="Looks good to me."
            />
            <Bubble own label="your message's bubble" time="9:43" words="Shipping it" />
        </div>
    );
}

function Bubble(props: {
    label: string;
    words: string;
    time: string;
    own?: boolean;
    agent?: boolean;
    name?: string;
    nameColor?: string;
    note?: string;
    textColor?: string;
    /** The last of its author's run, which has the author's face beside it. */
    closes?: boolean;
}) {
    const closes = props.closes ?? true;
    return (
        <div
            className="channel__row"
            data-agent={props.agent || undefined}
            data-own={props.own || undefined}
            data-run={!closes || undefined}
        >
            {props.own ? null : (
                <i className="channel__face" data-audit="skip" data-on={closes || undefined} />
            )}
            <div className="channel__bubble" data-audit="panel" data-audit-label={props.label}>
                {props.name ? (
                    <b style={{ color: props.nameColor }}>
                        {props.name}
                        {props.note ? <small> {props.note}</small> : null}
                    </b>
                ) : null}
                <span style={{ color: props.textColor }}>{props.words}</span>
                <time>{props.time}</time>
            </div>
        </div>
    );
}
