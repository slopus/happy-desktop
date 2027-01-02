import type {
    ConversationGenUiDocument,
    ConversationGenUiImage,
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "happy-desktop-state";
import type { CSSProperties } from "react";
import { Avatar, type AvatarProps } from "./Avatar";
import { GenUiIcon } from "./genUi/GenUiIcon";
import { genUiMessageDocumentParse } from "./genUi/genUiMessageDocument";
import { genUiIconNames, type GenUiActionType, type GenUiIconName } from "./genUi/genUiRender";
import { GenUiRenderView, type GenUiActionHandler } from "./genUi/GenUiRenderView";
import { t } from "happy-desktop-i18n";

/**
 * The tone a status pill is painted in. It always follows the activity's
 * real state and outcome, never the words the agent chose for it.
 */
export type HappyAgentActivityTone = "accent" | "warning" | "neutral" | "success" | "danger";

/** What an activity's state and outcome say, the facts the pill's tone and default words follow. */
export interface HappyAgentActivityCondition {
    readonly state: HappyAgentActivityState;
    /** `null` while open. */
    readonly outcome: HappyAgentActivityOutcome | null;
    /** The agent's own words and glyph for the pill; presentation only. */
    readonly status: HappyAgentActivityStatus | null;
}

/** The pill's tone, from the state and outcome alone. */
export function happyAgentActivityTone(
    condition: Pick<HappyAgentActivityCondition, "state" | "outcome">,
): HappyAgentActivityTone {
    switch (condition.state) {
        case "ongoing":
            return "accent";
        case "blocked":
            return "warning";
        case "paused":
            return "neutral";
        case "completed":
            return condition.outcome === "success"
                ? "success"
                : condition.outcome === "failure"
                  ? "danger"
                  : "neutral";
    }
}

/** The pill's default words for a state or an outcome. */
function defaultLabel(condition: Pick<HappyAgentActivityCondition, "state" | "outcome">): string {
    const words = t().conversation.activityCard;
    switch (condition.state) {
        case "ongoing":
            return words.ongoing;
        case "blocked":
            return words.blocked;
        case "paused":
            return words.paused;
        case "completed":
            return condition.outcome === "success"
                ? words.succeeded
                : condition.outcome === "failure"
                  ? words.failed
                  : words.canceled;
    }
}

/** The pill's words: the agent's own when it set them, the default otherwise. */
export function happyAgentActivityLabel(condition: HappyAgentActivityCondition): string {
    return condition.status?.label ?? defaultLabel(condition);
}

const ICONS: ReadonlySet<string> = new Set(genUiIconNames);

/** The agent's glyph for the pill, when it names one the shared Gen UI set has. */
function statusIcon(status: HappyAgentActivityStatus | null): GenUiIconName | undefined {
    const icon = status?.icon;
    return icon !== undefined && ICONS.has(icon) ? (icon as GenUiIconName) : undefined;
}

/**
 * HappyAgentActivityStatusPill — where an activity stands, in one pill. Its
 * tone is the real state or outcome: ongoing is the accent, blocked the
 * warning, paused and canceled neutral, success green and failure red. Its
 * words and glyph are the agent's own when it set them (`status`), from the
 * shared Gen UI icon set; otherwise the default words and a dot.
 */
export function HappyAgentActivityStatusPill(props: HappyAgentActivityCondition) {
    const icon = statusIcon(props.status);
    return (
        <span
            className="happy-agent-activity-pill"
            data-happy-desktop-ui="happy-agent-activity-pill"
            data-tone={happyAgentActivityTone(props)}
        >
            <span className="happy-agent-activity-pill__mark" aria-hidden="true">
                {icon === undefined ? (
                    <span className="happy-agent-activity-pill__dot" />
                ) : (
                    <GenUiIcon name={icon} size={12} />
                )}
            </span>
            <span className="happy-agent-activity-pill__label">
                {happyAgentActivityLabel(props)}
            </span>
        </span>
    );
}

/** How long ago `at` was, in the card footer's words. */
export function happyAgentActivityUpdatedText(at: number, now: number): string {
    const words = t().conversation.activityCard;
    const seconds = Math.max(0, Math.floor((now - at) / 1000));
    if (seconds < 30) return words.updatedJustNow;
    if (seconds < 60) return words.updatedSeconds({ count: seconds });
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return words.updatedMinutes({ count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return words.updatedHours({ count: hours });
    return words.updatedDays({ count: Math.floor(hours / 24) });
}

/** The agent an activity belongs to, as its card's header names it. */
export interface HappyAgentActivityAgent {
    readonly name: string;
    readonly face: Pick<
        AvatarProps,
        | "grayscale"
        | "icon"
        | "imageTile"
        | "imageUrl"
        | "initials"
        | "placeholderSeed"
        | "tint"
        | "type"
    >;
    /** Where it lives, such as "Bot", "Task · Steve", or "Subtask of Sidebar polish". */
    readonly place: string;
}

/** What a card's buttons can do, from the host; without it every action is drawn unavailable. */
export interface HappyAgentActivityCardActions {
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    readonly onAction: GenUiActionHandler;
}

export interface HappyAgentActivityCardProps extends HappyAgentActivityCondition {
    /** The activity's own short title, which names the card to assistive technology. */
    title: string;
    agent: HappyAgentActivityAgent;
    /**
     * Whether the header names the agent with its face, name and place:
     * `hidden` where the surface already says whose work it is, such as an
     * automaton's canvas. Without a `caption` there is then no header, and the
     * status pill stands in the footer.
     */
    author?: "shown" | "hidden";
    /** With the author hidden, a small muted line before the pill, such as a subtask's name. */
    caption?: string;
    /** The compiled Gen UI document the agent draws its progress on. */
    render: ConversationGenUiDocument;
    /**
     * The pictures its `image` elements name, by `file`; one not given keeps
     * its placeholder.
     */
    images?: readonly ConversationGenUiImage[];
    updatedAt: number;
    /** The moment "Updated 2m ago" is told against. */
    now: number;
    /** Opens the agent; the header is then a control. */
    onAgentOpen?: () => void;
    actions?: HappyAgentActivityCardActions;
    /** Holds every loop of the card on one frame, for fixtures and screenshots. */
    still?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const NO_ACTIONS: ReadonlySet<GenUiActionType> = new Set();
/* An address that never loads: a picture the card was not given keeps its placeholder. */
const MISSING_FILE = "data:,";

/**
 * HappyAgentActivityCard — an agent's live progress card. The header names the
 * agent (its face, its name, where it lives) beside a status pill; the body
 * is the agent's own Gen UI document, drawn as the card's content; the footer
 * says when it last changed. A blocked activity wears an amber rim.
 */
export function HappyAgentActivityCard(props: HappyAgentActivityCardProps) {
    const document = genUiMessageDocumentParse(props.render);
    const files = new Map((props.images ?? []).map((image) => [image.file, image.url]));
    const who = (
        <>
            <Avatar {...props.agent.face} size="sm" />
            <span className="happy-agent-activity-card__who">
                <span className="happy-agent-activity-card__name">{props.agent.name}</span>
                <span className="happy-agent-activity-card__place">{props.agent.place}</span>
            </span>
        </>
    );
    // A header holding nothing but the pill would be an empty row over the
    // agent's own first line, which is its document's to lay out.
    const headed = props.author !== "hidden" || Boolean(props.caption);
    const pill = (
        <HappyAgentActivityStatusPill
            outcome={props.outcome}
            state={props.state}
            status={props.status}
        />
    );
    return (
        <article
            aria-label={props.title}
            className={["happy-agent-activity-card", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-activity-card"
            data-state={props.state}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {headed ? (
                <header
                    className="happy-agent-activity-card__header"
                    data-author={props.author === "hidden" ? "hidden" : undefined}
                >
                    {props.author === "hidden" ? (
                        <span className="happy-agent-activity-card__caption">{props.caption}</span>
                    ) : props.onAgentOpen ? (
                        <button
                            aria-label={t().conversation.activityCard.openNamed({
                                name: props.agent.name,
                            })}
                            className="happy-agent-activity-card__agent"
                            data-happy-desktop-ui="happy-agent-activity-card-agent"
                            onClick={props.onAgentOpen}
                            type="button"
                        >
                            {who}
                        </button>
                    ) : (
                        <span className="happy-agent-activity-card__agent">{who}</span>
                    )}
                    {pill}
                </header>
            ) : null}
            <div
                className="happy-agent-activity-card__body"
                data-happy-desktop-ui="happy-agent-activity-card-body"
            >
                <GenUiRenderView
                    actionsSupported={props.actions?.actionsSupported ?? NO_ACTIONS}
                    document={document}
                    fileUrl={(path) => files.get(path) ?? MISSING_FILE}
                    inCard
                    {...(props.actions ? { onAction: props.actions.onAction } : {})}
                    {...(props.still ? { still: true } : {})}
                />
            </div>
            <footer className="happy-agent-activity-card__footer">
                <span className="happy-agent-activity-card__updated">
                    {happyAgentActivityUpdatedText(props.updatedAt, props.now)}
                </span>
                {headed ? null : pill}
            </footer>
        </article>
    );
}
