export interface ConversationPersonTitleProps {
    readonly name: string;
    /** Their status emoji, after the name. */
    readonly emoji?: string;
    /**
     * What the second line leads with, already worded: whether they are
     * online, or what is going on instead, such as typing.
     */
    readonly state?: { readonly text: string; readonly active?: boolean };
    /** What they say they are up to, after `state`. */
    readonly statusText?: string;
    readonly className?: string;
}

/**
 * The title of a one-to-one direct message: the person's name with their
 * status emoji, and under it whether they are online and what they say they
 * are up to. It stands at the start of the pane's band (`TabbedPane`'s
 * `leading`). The second line keeps its height while it says nothing, so the
 * name stays where it is as their presence arrives. A long name, and then a
 * long status, give way; the emoji and whether they are online stay whole.
 */
export function ConversationPersonTitle(props: ConversationPersonTitleProps) {
    const { state, statusText } = props;
    return (
        <div
            className={["happy-conversation-person-title", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="conversation-person-title"
        >
            <div className="happy-conversation-person-title__name-row">
                <h1 className="happy-conversation-person-title__name">{props.name}</h1>
                {props.emoji ? (
                    <span className="happy-conversation-person-title__emoji">{props.emoji}</span>
                ) : null}
            </div>
            <div className="happy-conversation-person-title__line">
                {state ? (
                    <span
                        className="happy-conversation-person-title__state"
                        data-active={state.active ? "" : undefined}
                    >
                        {state.text}
                    </span>
                ) : null}
                {statusText ? (
                    <span className="happy-conversation-person-title__status">
                        {state ? `· ${statusText}` : statusText}
                    </span>
                ) : null}
            </div>
        </div>
    );
}
