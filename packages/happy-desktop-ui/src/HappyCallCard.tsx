import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Icon, type IconName } from "./Icon";
import { initialsOf } from "./pages/surfaces/surfacePresentation";

/**
 * What the leading glyph says: `live` for a call ringing or going on,
 * `ended` for one that ran, `failed` for one that never connected anyone,
 * and `warning` for something in the call that needs the reader.
 */
export type HappyCallTone = "live" | "ended" | "failed" | "warning";

export interface HappyCallCardProps {
    /**
     * `message` sits in a transcript, at a chat card's width; `banner` takes
     * the width it is given; `floating` stands over other content, lifted.
     */
    readonly variant?: "message" | "banner" | "floating";
    /** The head's 40px slot: `HappyCallGlyph`, or a face. */
    readonly lead: ReactNode;
    readonly title: ReactNode;
    /** The quiet line under the title. */
    readonly meta?: ReactNode;
    /** At the head's trailing edge: the people in it, an action. */
    readonly trailing?: ReactNode;
    /** Bands under the head (`HappyCallCardSection`): the recording, or what to do. */
    readonly children?: ReactNode;
    readonly role?: "group" | "alertdialog" | "status";
    readonly "aria-label"?: string;
    readonly "data-testid"?: string;
}

/**
 * HappyCallCard — a call as one of the chat's own cards: the frame a file
 * card has in a message, its glyph in the same 40px slot and its title and
 * meta beside it, and under hairlines the bands a call needs, such as its
 * recording. Every band has a fixed height, so the card is as tall as its
 * shape says (`happyCallCardHeight`) before anything in it loads.
 */
export function HappyCallCard(props: HappyCallCardProps) {
    return (
        <div
            aria-label={props["aria-label"]}
            className="happy-call-card"
            data-happy-desktop-ui="call-card"
            data-testid={props["data-testid"]}
            data-variant={props.variant ?? "message"}
            role={props.role ?? "group"}
        >
            <div className="happy-call-card__head" data-happy-desktop-ui="call-card-head">
                <span className="happy-call-card__lead">{props.lead}</span>
                <span className="happy-call-card__copy">
                    <span className="happy-call-card__title">{props.title}</span>
                    {props.meta === undefined ? null : (
                        <span className="happy-call-card__meta">{props.meta}</span>
                    )}
                </span>
                {props.trailing === undefined ? null : (
                    <span className="happy-call-card__trailing">{props.trailing}</span>
                )}
            </div>
            {props.children}
        </div>
    );
}

/** A band under a call card's head, under a hairline, 28px of content 11px from every edge. */
export function HappyCallCardSection(props: { readonly children: ReactNode }) {
    return (
        <div className="happy-call-card__section" data-happy-desktop-ui="call-card-section">
            {props.children}
        </div>
    );
}

/** The call's glyph in the head's slot, on the neutral chip every chat card leads with. */
export function HappyCallGlyph(props: { readonly icon: IconName; readonly tone: HappyCallTone }) {
    return (
        <span
            aria-hidden="true"
            className="happy-call-glyph"
            data-happy-desktop-ui="call-glyph"
            data-tone={props.tone}
        >
            <Icon name={props.icon} size={18} />
        </span>
    );
}

/**
 * A band's 40 × 28 leading slot, under the head's glyph: a control such as
 * play, or a still glyph saying where the band stands.
 */
export function HappyCallSlot(props: {
    readonly children: ReactNode;
    readonly tone?: HappyCallTone;
}) {
    return (
        <span className="happy-call-slot" data-tone={props.tone}>
            {props.children}
        </span>
    );
}

/** How many faces a stack shows before it counts the rest. */
const FACES = 3;

/**
 * The people in a call as overlapping faces, each ringed in the card's own
 * surface, then how many more there are.
 */
export function HappyCallFaces(props: {
    readonly people: readonly {
        readonly id: string;
        readonly name: string;
        readonly imageUrl?: string;
    }[];
}) {
    const people = props.people;
    const extra = people.length - FACES;
    return (
        <span
            className="happy-call-faces"
            data-happy-desktop-ui="call-faces"
            title={people.map((person) => person.name).join(", ")}
        >
            {people.slice(0, FACES).map((person) => (
                <span className="happy-call-faces__face" key={person.id}>
                    <Avatar
                        initials={initialsOf(person.name)}
                        placeholderSeed={person.id}
                        size="xs"
                        {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                    />
                </span>
            ))}
            {extra > 0 ? (
                <span className="happy-call-faces__more">{`+${String(extra)}`}</span>
            ) : null}
        </span>
    );
}
