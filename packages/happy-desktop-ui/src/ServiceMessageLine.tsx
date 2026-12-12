import type { CSSProperties, MouseEventHandler } from "react";
import { MessageMention } from "./MessageMention";
import type { MessageReferenceView } from "./messageReferences";

/** The person a service line is about, who leads it by name. */
export interface ServiceMessageLineSubject {
    /** Their `happy://users/…` link, as a mention of them is written. */
    readonly href: string;
    /** How they read now, as a mention of them does. */
    readonly person: Extract<MessageReferenceView, { type: "person" }>;
}

export interface ServiceMessageLineProps {
    /** Who the line is about; absent, `text` is the whole sentence. */
    subject?: ServiceMessageLineSubject;
    /** What it says, after the subject's name when there is one. */
    text: string;
    /** Opens the subject's profile from their name; absent, the name only shows their card. */
    onSubjectOpen?: () => void;
    /** When it was posted, as the reader reads times; shown on hover and in its label. */
    time?: string;
    /** Opens the line's actions, such as deleting it; absent, it has none. */
    onContextMenu?: MouseEventHandler<HTMLDivElement>;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * ServiceMessageLine — something the server says in a conversation rather
 * than anyone writing it, such as someone joining: one centered, italic,
 * faded line with no bubble and no author column, standing apart from the
 * messages around it. A line about a person leads with their name, which
 * shows the same card a mention of them does and opens their profile. It is always one 20px line in
 * a 36px row, ending in an ellipsis when it is too long, so it never changes
 * the height a transcript gave it.
 */
export function ServiceMessageLine(props: ServiceMessageLineProps) {
    const subject = props.subject;
    const sentence = subject ? `${subject.person.name} ${props.text}` : props.text;
    return (
        <div
            aria-label={props.time ? `${sentence} ${props.time}` : sentence}
            className={["happy-service-message", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="service-message"
            data-testid={props["data-testid"]}
            onContextMenu={props.onContextMenu}
            role="note"
            style={props.style}
            title={sentence}
        >
            <span
                className="happy-service-message__text"
                data-happy-desktop-ui="service-message-text"
            >
                {subject ? (
                    <>
                        <MessageMention
                            className="happy-service-message__name"
                            href={subject.href}
                            {...(props.onSubjectOpen ? { onOpen: props.onSubjectOpen } : {})}
                            person={subject.person}
                        >
                            {subject.person.name}
                        </MessageMention>{" "}
                    </>
                ) : null}
                {props.text}
            </span>
            {props.time ? (
                <span
                    aria-hidden="true"
                    className="happy-service-message__time"
                    data-happy-desktop-ui="service-message-time"
                >
                    {props.time}
                </span>
            ) : null}
        </div>
    );
}
