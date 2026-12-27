import { Button } from "../../Button";

export interface HappyAgentTaskContentChatEmptyProps {
    /** What the agent can do here, in one line. */
    text: string;
    /** What to ask, in the reader's own words; choosing one hands it over. */
    suggestions: readonly string[];
    suggestionsLabel: string;
    onSuggestionChoose: (text: string) => void;
}

/**
 * HappyAgentTaskContentChatEmpty — the conversation beside what a task holds,
 * before its first message: what it is for, and a few things to ask.
 */
export function HappyAgentTaskContentChatEmpty(props: HappyAgentTaskContentChatEmptyProps) {
    return (
        <div
            className="happy-task-content-chat-empty"
            data-happy-desktop-ui="happy-task-content-chat-empty"
        >
            <p className="happy-task-content-chat-empty__text">{props.text}</p>
            <div
                aria-label={props.suggestionsLabel}
                className="happy-task-content-chat-empty__suggestions"
                role="group"
            >
                {props.suggestions.map((suggestion) => (
                    <Button
                        data-testid="happy-task-content-suggestion"
                        key={suggestion}
                        onClick={() => props.onSuggestionChoose(suggestion)}
                        size="small"
                        variant="secondary"
                    >
                        {suggestion}
                    </Button>
                ))}
            </div>
        </div>
    );
}
