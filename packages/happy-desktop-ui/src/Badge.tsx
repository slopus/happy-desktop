import { Icon, type IconName } from "./Icon";
export type BadgeVariant =
    | "neutral"
    | "accent"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "outline";
export type BadgeProps = {
    className?: string;
    icon?: IconName;
    label: string;
    variant?: BadgeVariant;
};
/** Status pill: NEEDS REVIEW, AGENT, IN PROGRESS… 18px mono uppercase. */
export function Badge(props: BadgeProps) {
    return (
        <span
            className={["happy-badge", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="badge"
            data-variant={props.variant ?? "neutral"}
        >
            {props.icon
                ? ((name) => (
                      <span className="happy-badge__icon" data-happy-desktop-ui="badge-icon">
                          <Icon name={name} size={12} />
                      </span>
                  ))(props.icon)
                : null}
            <span className="happy-badge__label" data-happy-desktop-ui="badge-label">
                {props.label}
            </span>
        </span>
    );
}
export type CountBadgeProps = {
    className?: string;
    count: number;
    /** The largest count spelled out; a larger one reads as this and a plus, "99+". */
    max?: number;
    /** It counts mentions of the reader, and says so with an `@` before the number. */
    mention?: boolean;
    tone?: "accent" | "neutral" | "unread";
};
/** Unread-count pill: 18px round with mono lining/tabular figures. */
export function CountBadge(props: CountBadgeProps) {
    /* Stepped integral width (18/25/32…) instead of the intrinsic text width:
     * digit advances are fractional, and a fractional-width pill lands
     * right-aligned boxes off the device-pixel grid, visibly shifting the
     * rasterized digits. */
    const label = () =>
        (props.mention === true ? "@" : "") +
        (props.max !== undefined && props.count > props.max
            ? `${String(props.max)}+`
            : String(props.count));
    const width = () => 18 + (label().length - 1) * 7;
    return (
        <span
            className={["happy-count-badge", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="count-badge"
            data-mention={props.mention === true ? "" : undefined}
            data-tone={props.tone ?? "accent"}
            style={{ width: `${width()}px` }}
        >
            <span className="happy-count-badge__label" data-happy-desktop-ui="count-badge-label">
                {label()}
            </span>
        </span>
    );
}
export type ReactionChipProps = {
    active?: boolean;
    /**
     * The chip stands inside a message's bubble, tinted for whose it is: the
     * reader's own filled one, or anyone else's. Absent, it stands on the page.
     */
    bubble?: "own" | "other";
    className?: string;
    count: number;
    emoji: string;
    onSelect?: () => void;
    /** Only says who reacted, where the reader can't react: no button. */
    readOnly?: boolean;
    /** Told of the chip's element as it comes and goes. */
    onMounted?: (chip: HTMLElement | null) => void;
};
/** The set width of one digit of a chip's count, on the page and in a bubble. */
const REACTION_DIGIT_WIDTH = { page: 7, bubble: 8 } as const;
/**
 * Emoji reaction pill of a message, in its bubble or under it: 24px, toggles
 * an accent active state.
 */
export function ReactionChip(props: ReactionChipProps) {
    const { onMounted } = props;
    const className = ["happy-reaction-chip", props.className].filter(Boolean).join(" ");
    const content = (
        <>
            <span
                className="happy-reaction-chip__emoji"
                data-happy-desktop-ui="reaction-chip-emoji"
            >
                <span
                    className="happy-reaction-chip__emoji-glyph"
                    data-happy-desktop-ui="reaction-chip-emoji-glyph"
                >
                    {props.emoji}
                </span>
            </span>
            {/* As wide as its digits, so a row's chips wrap where its height was worked out. */}
            <span
                className="happy-reaction-chip__count"
                data-happy-desktop-ui="reaction-chip-count"
                style={{
                    width: `${String(String(props.count).length * REACTION_DIGIT_WIDTH[props.bubble === undefined ? "page" : "bubble"])}px`,
                }}
            >
                {props.count}
            </span>
        </>
    );
    if (props.readOnly === true)
        return (
            <span
                aria-label={`${props.emoji} ${props.count}`}
                className={className}
                data-active={props.active ? "" : undefined}
                data-bubble={props.bubble}
                data-happy-desktop-ui="reaction-chip"
                data-readonly=""
                ref={onMounted}
                role="img"
            >
                {content}
            </span>
        );
    return (
        <button
            aria-label={`${props.emoji} ${props.count}`}
            aria-pressed={props.active ? "true" : "false"}
            className={className}
            data-active={props.active ? "" : undefined}
            data-bubble={props.bubble}
            data-happy-desktop-ui="reaction-chip"
            ref={onMounted}
            onClick={() => props.onSelect?.()}
            type="button"
        >
            {content}
        </button>
    );
}
export type KeyCapProps = {
    className?: string;
    /** Removes the cap from the accessibility tree when its owner announces the shortcut. */
    decorative?: boolean;
    keys: string;
};
/** The modifier keys macOS names with a symbol, drawn from the system font that has them. */
const shortcutSymbols = new Set(["⌘", "⇧", "⌥", "⌃"]);
/** Keyboard shortcut hint, e.g. ⌘K in the title-bar search field. */
export function KeyCap(props: KeyCapProps) {
    return (
        <kbd
            aria-hidden={props.decorative ? "true" : undefined}
            aria-label={props.decorative ? undefined : props.keys}
            className={["happy-key-cap", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="key-cap"
        >
            <span className="happy-key-cap__label" data-happy-desktop-ui="key-cap-label">
                {Array.from(props.keys).map((key, index) => (
                    <span
                        className="happy-key-cap__key"
                        data-kind={shortcutSymbols.has(key) ? "symbol" : "text"}
                        data-modifier={shortcutSymbols.has(key) ? key : undefined}
                        key={`${key}-${index}`}
                        data-happy-desktop-ui="key-cap-key"
                    >
                        <span
                            className={
                                shortcutSymbols.has(key)
                                    ? "happy-key-cap__symbol"
                                    : "happy-key-cap__text"
                            }
                            data-happy-desktop-ui={
                                shortcutSymbols.has(key) ? "key-cap-symbol" : "key-cap-text"
                            }
                        >
                            {key}
                        </span>
                    </span>
                ))}
            </span>
        </kbd>
    );
}
