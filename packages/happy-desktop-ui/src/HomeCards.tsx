import { t } from "happy-desktop-i18n";
import { useState, type CSSProperties } from "react";
import { Button } from "./Button";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

/**
 * What a home card wears beside its title: an emoji, or a picture painted
 * over its ThumbHash, transparency kept, until the picture loads.
 */
export type HomeCardIcon =
    | { readonly kind: "emoji"; readonly emoji: string }
    | { readonly kind: "image"; readonly url: string; readonly thumbhash: string };

/** One suggestion, as the home screen shows it. */
export interface HomeCardItem {
    readonly id: string;
    readonly title: string;
    readonly text: string;
    readonly icon?: HomeCardIcon;
    /** What the card's one button says. */
    readonly actionLabel: string;
}

export interface HomeCardsProps {
    /** In the order they are shown; with none, nothing is drawn. */
    readonly cards: readonly HomeCardItem[];
    /** Takes a card's action: the host starts its chat and opens it. */
    onAction(cardId: string): void;
    /** Why no action can be taken right now, such as the server being away. */
    readonly disabledReason?: string;
    /** Opens the list at first, as a blueprint or test shows it. */
    readonly defaultExpanded?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/** How many cards peek out from behind the first while the stack is closed. */
const PEEK_MAX = 2;

/**
 * The card's mark. A picture is painted over its ThumbHash, transparency kept,
 * and shown only once it has loaded, when the placeholder goes; one that does
 * not load leaves the placeholder.
 */
function HomeCardMark(props: { readonly icon: HomeCardIcon | undefined }) {
    const icon = props.icon;
    // The picture's own address, so a new picture starts over its own placeholder.
    const [loadedUrl, setLoadedUrl] = useState<string | undefined>(undefined);
    const loaded = icon?.kind === "image" && loadedUrl === icon.url;
    const placeholder =
        icon?.kind === "image" && icon.thumbhash && !loaded
            ? thumbhashDataUrl(icon.thumbhash)
            : undefined;
    return (
        <span
            aria-hidden="true"
            className="happy-home-cards__icon"
            data-happy-desktop-ui="home-card-icon"
            data-kind={icon?.kind ?? "none"}
            data-loaded={loaded ? "" : undefined}
            style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}
        >
            {icon?.kind === "image" ? (
                <img
                    alt=""
                    draggable={false}
                    onLoad={() => setLoadedUrl(icon.url)}
                    src={icon.url}
                />
            ) : icon?.kind === "emoji" ? (
                icon.emoji
            ) : null}
        </span>
    );
}

/**
 * C-413 HomeCards — the server's suggestions on the home screen.
 *
 * Closed, they are one stack: the first card's title and text on one line
 * each, with up to two cards peeking out beneath it to say there are more.
 * Pressing the stack opens the list: every card in full, its title and text
 * wrapping, and under them a full-width button with its action. A close
 * control at the list's top-right folds it back into the stack.
 *
 * The list scrolls inside the space the host gives it, and a host may give
 * it more while it is open, as a new thread's page does by gliding its header
 * up. Whether it is open is this component's own state; the cards and what an
 * action does are the host's.
 */
export function HomeCards(props: HomeCardsProps) {
    const [expanded, setExpanded] = useState(props.defaultExpanded === true);
    const first = props.cards[0];
    if (!first) return null;
    const disabled = props.disabledReason !== undefined;
    const peeks = Math.min(PEEK_MAX, props.cards.length - 1);
    return (
        <section
            aria-label={t().shell.homeCards.suggestions}
            className={["happy-home-cards", props.className].filter(Boolean).join(" ")}
            data-expanded={expanded ? "" : undefined}
            data-happy-desktop-ui="home-cards"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {expanded ? (
                <>
                    <div className="happy-home-cards__bar" data-happy-desktop-ui="home-cards-bar">
                        <span className="happy-home-cards__heading">
                            {t().shell.homeCards.suggestions}
                        </span>
                        <Button
                            aria-label={t().shell.homeCards.close}
                            icon="close"
                            iconOnly
                            onClick={() => setExpanded(false)}
                            size="small"
                            variant="ghost"
                        />
                    </div>
                    <ul className="happy-home-cards__list" data-happy-desktop-ui="home-cards-list">
                        {props.cards.map((card) => (
                            <li
                                className="happy-home-cards__card"
                                data-happy-desktop-ui="home-card"
                                key={card.id}
                            >
                                <div className="happy-home-cards__head">
                                    <HomeCardMark icon={card.icon} />
                                    <span className="happy-home-cards__title">{card.title}</span>
                                </div>
                                {card.text ? (
                                    <p className="happy-home-cards__text">{card.text}</p>
                                ) : null}
                                <Button
                                    disabled={disabled}
                                    fullWidth
                                    onClick={() => props.onAction(card.id)}
                                    size="medium"
                                    title={props.disabledReason}
                                    variant="secondary"
                                >
                                    {card.actionLabel}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                <button
                    aria-expanded={false}
                    aria-label={
                        props.cards.length > 1
                            ? t().shell.homeCards.stack({
                                  title: first.title,
                                  count: props.cards.length - 1,
                              })
                            : first.title
                    }
                    className="happy-home-cards__stack"
                    data-happy-desktop-ui="home-cards-stack"
                    data-peeks={peeks}
                    onClick={() => setExpanded(true)}
                    type="button"
                >
                    {Array.from({ length: peeks }, (_, index) => (
                        <span
                            aria-hidden="true"
                            className="happy-home-cards__peek"
                            data-depth={index + 1}
                            data-happy-desktop-ui="home-cards-peek"
                            key={index}
                        />
                    ))}
                    <span
                        className="happy-home-cards__front"
                        data-happy-desktop-ui="home-card-front"
                    >
                        <HomeCardMark icon={first.icon} />
                        <span className="happy-home-cards__lines">
                            <span className="happy-home-cards__title" data-line="one">
                                {first.title}
                            </span>
                            {first.text ? (
                                <span className="happy-home-cards__text" data-line="one">
                                    {first.text}
                                </span>
                            ) : null}
                        </span>
                    </span>
                </button>
            )}
        </section>
    );
}
