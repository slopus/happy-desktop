import type { CSSProperties, ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { Avatar } from "./Avatar";
import { Icon, type IconName } from "./Icon";
import { Spinner } from "./Spinner";
import { LottieScene, type LottieSceneName } from "./LottieScene";
import { TextField } from "./TextField";

/** What a New Tab starts: a thread with an agent, a channel message, or a direct message. */
export type NewTabKind = "thread" | "channel" | "dm";

/** One place the Thread page offers to go instead of starting anything. */
export type NewTabGoTo = {
    readonly id: string;
    readonly label: string;
    readonly detail: string;
    readonly icon: IconName;
    /** The card's animated mark; absent, it wears `icon`. */
    readonly animation?: LottieSceneName;
    /**
     * Why this place cannot be opened here, such as a server that does not
     * keep it. The card stays, dimmed and saying so, so the rows keep their
     * shape.
     */
    readonly unavailable?: string;
    readonly onOpen: () => void;
};

/**
 * One thing a New Tab makes at once, such as a document. Its card stands with
 * Thread, Channel and DM on every kind, but is a button and never chosen.
 */
export type NewTabCreate = {
    readonly id: string;
    readonly label: string;
    readonly detail: string;
    readonly animation: LottieSceneName;
    /** Why this person may not make one: the card stays, dimmed and saying so. */
    readonly unavailable?: string;
    /** It is being made, and the page goes to it once it is: its card turns until then. */
    readonly making?: boolean;
    /** Makes it. `shown` says whether the page that asked is still on screen. */
    readonly onCreate: (shown: () => boolean) => void;
};

/** One channel, direct message or person a finder lists. */
export type NewTabFinderRow = {
    readonly id: string;
    readonly label: string;
    /** A quieter word after the label, such as a topic or who else is in it. */
    readonly detail?: string;
    /** A glyph for a channel; absent, the row wears `avatar`. */
    readonly icon?: IconName;
    readonly avatar?: {
        readonly initials: string;
        readonly imageUrl?: string;
        readonly seed: string;
    };
    /** Unread messages, shown at the row's end while there are any. */
    readonly unread?: number;
    /** Whether the reader is mentioned among them. */
    readonly mentioned?: boolean;
};

export type NewTabFinderProps = {
    readonly query: string;
    readonly onQueryChange: (query: string) => void;
    readonly placeholder: string;
    /** The row over the list: making something new, or the name typed. */
    readonly action?: {
        readonly label: string;
        readonly icon: IconName;
        readonly onSelect: () => void;
    };
    /** Names the list while nothing is typed, such as "Recent". */
    readonly heading?: string;
    readonly rows: readonly NewTabFinderRow[];
    /** The row the message is going to, marked as chosen. */
    readonly selectedId?: string;
    readonly onRowSelect: (id: string) => void;
    /** Said in place of the list when it has no rows. */
    readonly empty: string;
};

export type NewTabPickerProps = {
    readonly kind: NewTabKind;
    readonly onKindChange: (kind: NewTabKind) => void;
    /**
     * Why channels and direct messages cannot be written here, such as a
     * server without messaging. Their cards stay, unavailable, so the row
     * keeps its shape.
     */
    readonly messagingUnavailable?: string;
    /**
     * A project, made with one press as `create`'s things are, but standing
     * second, right after Thread. Absent, none is offered.
     */
    readonly project?: NewTabCreate;
    /** What else can be started here, made with one press; none, and no row for it. */
    readonly create?: readonly NewTabCreate[];
    /** Why the last of `create` was not made; the page says it in place of its lede. */
    readonly createError?: string;
    /** The Thread page's places to go: Spaces, Plugins, Automations. */
    readonly goTo: readonly NewTabGoTo[];
    /** Held under the places on the Thread page, such as a private thread's timer. */
    readonly threadExtra?: ReactNode;
    readonly channel: NewTabFinderProps;
    readonly dm: NewTabFinderProps;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
};

function kinds(): readonly {
    readonly kind: NewTabKind;
    readonly label: string;
    readonly detail: string;
    readonly animation: LottieSceneName;
}[] {
    const words = t().shell.newTabPicker;
    return [
        {
            kind: "thread",
            label: words.threadLabel,
            detail: words.threadDetail,
            animation: "robot",
        },
        {
            kind: "channel",
            label: words.channelLabel,
            detail: words.channelDetail,
            animation: "mirror-ball",
        },
        { kind: "dm", label: words.dmLabel, detail: words.dmDetail, animation: "open-hands" },
    ];
}

/**
 * A card's mark: one of Happy's scenes in the card's fixed 32px square. It
 * plays once as the page appears, again as the pointer enters it and when its
 * card is chosen, and otherwise holds its still; under reduced motion only the
 * still. It is a picture inside the card's button, never a control of its own.
 */
function CardScene(props: { readonly name: LottieSceneName; readonly chosen?: boolean }) {
    return (
        <LottieScene
            decorative
            name={props.name}
            replayLabel=""
            {...(props.chosen === undefined ? {} : { replayWhen: props.chosen })}
            size={32}
        />
    );
}

/** A thing made with one press: a button among the kinds, never chosen. */
function CreateCard({ entry }: { readonly entry: NewTabCreate }) {
    return (
        <button
            aria-busy={entry.making ? "true" : undefined}
            className="happy-new-tab__card"
            data-create={entry.id}
            data-happy-desktop-ui="new-tab-create"
            disabled={entry.unavailable !== undefined}
            onClick={(event) => {
                if (entry.making) return;
                const card = event.currentTarget;
                entry.onCreate(() => card.isConnected);
            }}
            // The caret stays in the composer, whose draft goes along.
            onMouseDown={(event) => event.preventDefault()}
            title={entry.unavailable}
            type="button"
        >
            <span className="happy-new-tab__card-mark" aria-hidden="true">
                <CardScene name={entry.animation} />
            </span>
            <span className="happy-new-tab__card-lines">
                <span className="happy-new-tab__card-label">{entry.label}</span>
                <span className="happy-new-tab__card-detail">
                    {entry.unavailable ?? entry.detail}
                </span>
            </span>
            <span className="happy-new-tab__card-arrow" aria-hidden="true">
                {entry.making ? (
                    <Spinner size={14} tone="muted" variant="circle" />
                ) : (
                    <Icon name="plus" size={14} />
                )}
            </span>
        </button>
    );
}

function NewTabFinder(props: NewTabFinderProps & { readonly kind: NewTabKind }) {
    const first =
        props.action?.onSelect ??
        (props.rows[0] ? () => props.onRowSelect(props.rows[0]!.id) : undefined);
    return (
        <div
            className="happy-new-tab__finder"
            data-happy-desktop-ui="new-tab-finder"
            data-kind={props.kind}
        >
            <TextField
                aria-label={props.placeholder}
                className="happy-new-tab__search"
                fullWidth
                onSubmit={first}
                onValueChange={props.onQueryChange}
                placeholder={props.placeholder}
                size="medium"
                type="search"
                value={props.query}
            />
            {/* The list scrolls inside the slot and nowhere else, so its length
                never moves the composer or the cards. */}
            <div
                className="happy-new-tab__list"
                data-happy-desktop-ui="new-tab-finder-list"
                role="listbox"
                aria-label={props.placeholder}
            >
                <div className="happy-new-tab__list-content">
                    {props.action ? (
                        <button
                            className="happy-new-tab__row"
                            data-action=""
                            data-happy-desktop-ui="new-tab-finder-action"
                            onClick={props.action.onSelect}
                            type="button"
                        >
                            <span className="happy-new-tab__row-mark" aria-hidden="true">
                                <Icon name={props.action.icon} size={14} />
                            </span>
                            <span className="happy-new-tab__row-label">{props.action.label}</span>
                        </button>
                    ) : null}
                    {props.heading && props.rows.length > 0 ? (
                        <div
                            className="happy-new-tab__list-heading"
                            data-happy-desktop-ui="new-tab-finder-heading"
                        >
                            {props.heading}
                        </div>
                    ) : null}
                    {props.rows.map((row) => (
                        <button
                            aria-selected={props.selectedId === row.id}
                            className="happy-new-tab__row"
                            data-happy-desktop-ui="new-tab-finder-row"
                            data-selected={props.selectedId === row.id ? "" : undefined}
                            key={row.id}
                            onClick={() => props.onRowSelect(row.id)}
                            role="option"
                            type="button"
                        >
                            <span className="happy-new-tab__row-mark" aria-hidden="true">
                                {row.icon || !row.avatar ? (
                                    <Icon name={row.icon ?? "chat"} size={14} />
                                ) : (
                                    <Avatar
                                        initials={row.avatar.initials}
                                        placeholderSeed={row.avatar.seed}
                                        size="xs"
                                        {...(row.avatar.imageUrl
                                            ? { imageUrl: row.avatar.imageUrl }
                                            : {})}
                                    />
                                )}
                            </span>
                            <span className="happy-new-tab__row-label">{row.label}</span>
                            {row.detail ? (
                                <span className="happy-new-tab__row-detail">{row.detail}</span>
                            ) : null}
                            <span className="happy-new-tab__row-end">
                                {row.unread !== undefined && row.unread > 0 ? (
                                    <span
                                        className="happy-new-tab__row-badge"
                                        data-mentioned={row.mentioned ? "" : undefined}
                                    >
                                        {row.mentioned
                                            ? "@"
                                            : row.unread > 99
                                              ? "99+"
                                              : String(row.unread)}
                                    </span>
                                ) : null}
                                {props.selectedId === row.id ? (
                                    <span className="happy-new-tab__row-check" aria-hidden="true">
                                        <Icon name="check" size={14} />
                                    </span>
                                ) : null}
                            </span>
                        </button>
                    ))}
                    {props.rows.length === 0 && !props.action ? (
                        <p
                            className="happy-new-tab__empty"
                            data-happy-desktop-ui="new-tab-finder-empty"
                        >
                            {props.empty}
                        </p>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

/**
 * C-415 NewTabPicker — what a New Tab starts, in the empty page above its
 * composer.
 *
 * Two groups. The first chooses what the composer below writes: a Thread with
 * an agent, a message in a Channel, or a DM; among them, on every kind, stand
 * the things made with one press, where the server keeps them: a project right
 * after Thread, a document and a todo list after the three. The second is one slot of fixed
 * size under it: on Thread, the places a tab can turn into instead (Spaces,
 * Plugins, Automations); on Channel and DM, a finder whose pick is where the
 * message goes. Neither group changes size or position with the choice, so
 * switching moves nothing: the slot's list scrolls inside it.
 *
 * Props only. The host remembers the choice and does what a pick means.
 */
export function NewTabPicker(props: NewTabPickerProps) {
    return (
        <div
            className={["happy-new-tab", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="new-tab-picker"
            data-kind={props.kind}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <div className="happy-new-tab__start">
                <div
                    aria-label={t().shell.newTabPicker.start}
                    className="happy-new-tab__kinds"
                    data-happy-desktop-ui="new-tab-kinds"
                    role="radiogroup"
                >
                    {kinds().map((entry) => {
                        const unavailable =
                            entry.kind !== "thread" ? props.messagingUnavailable : undefined;
                        const card = (
                            <button
                                aria-checked={props.kind === entry.kind}
                                className="happy-new-tab__card"
                                data-happy-desktop-ui="new-tab-kind"
                                data-kind={entry.kind}
                                data-selected={props.kind === entry.kind ? "" : undefined}
                                disabled={unavailable !== undefined}
                                key={entry.kind}
                                onClick={() => props.onKindChange(entry.kind)}
                                role="radio"
                                title={unavailable}
                                type="button"
                            >
                                <span className="happy-new-tab__card-mark" aria-hidden="true">
                                    <CardScene
                                        chosen={props.kind === entry.kind}
                                        name={entry.animation}
                                    />
                                </span>
                                <span className="happy-new-tab__card-lines">
                                    <span className="happy-new-tab__card-label">{entry.label}</span>
                                    <span className="happy-new-tab__card-detail">
                                        {unavailable ?? entry.detail}
                                    </span>
                                </span>
                            </button>
                        );
                        return entry.kind === "thread" && props.project
                            ? [card, <CreateCard entry={props.project} key="project" />]
                            : card;
                    })}
                </div>
                {props.create && props.create.length > 0 ? (
                    <div className="happy-new-tab__creates" data-happy-desktop-ui="new-tab-creates">
                        {props.create.map((entry) => (
                            <CreateCard entry={entry} key={entry.id} />
                        ))}
                    </div>
                ) : null}
            </div>
            <div className="happy-new-tab__slot" data-happy-desktop-ui="new-tab-slot">
                {props.kind === "thread" ? (
                    <div className="happy-new-tab__go" data-happy-desktop-ui="new-tab-go">
                        <div className="happy-new-tab__go-heading">
                            {t().shell.newTabPicker.goTo}
                        </div>
                        <div className="happy-new-tab__go-cards">
                            {props.goTo.map((place) => (
                                <button
                                    className="happy-new-tab__card"
                                    data-happy-desktop-ui="new-tab-go-card"
                                    data-place={place.id}
                                    disabled={place.unavailable !== undefined}
                                    key={place.id}
                                    onClick={place.onOpen}
                                    title={place.unavailable}
                                    type="button"
                                >
                                    <span className="happy-new-tab__card-mark" aria-hidden="true">
                                        {place.animation ? (
                                            <CardScene name={place.animation} />
                                        ) : (
                                            <Icon name={place.icon} size={18} />
                                        )}
                                    </span>
                                    <span className="happy-new-tab__card-lines">
                                        <span className="happy-new-tab__card-label">
                                            {place.label}
                                        </span>
                                        <span className="happy-new-tab__card-detail">
                                            {place.unavailable ?? place.detail}
                                        </span>
                                    </span>
                                    <span className="happy-new-tab__card-arrow" aria-hidden="true">
                                        <Icon name="arrow-right" size={14} />
                                    </span>
                                </button>
                            ))}
                        </div>
                        {props.threadExtra}
                    </div>
                ) : props.kind === "channel" ? (
                    <NewTabFinder {...props.channel} kind="channel" />
                ) : (
                    <NewTabFinder {...props.dm} kind="dm" />
                )}
            </div>
        </div>
    );
}

export type NewTabComposerTargetProps = {
    /** "In" for a channel, "To" for a direct message. */
    readonly label: string;
    /** The channel or people picked; absent, `placeholder` stands in quieter ink. */
    readonly value?: string;
    readonly placeholder: string;
    /** Marks a channel that sending will make. */
    readonly isNew?: boolean;
    /** Puts the pick back, leaving the finder to choose again. */
    readonly onClear?: () => void;
    readonly className?: string;
    readonly style?: CSSProperties;
};

/**
 * Where a New Tab's channel message or DM goes, in the composer's footer row,
 * where the session's own controls stand on a thread. The row is there on
 * every kind, so naming the destination grows nothing and moves no box.
 */
export function NewTabComposerTarget(props: NewTabComposerTargetProps) {
    return (
        <span
            className={["happy-new-tab-target", props.className].filter(Boolean).join(" ")}
            data-empty={props.value === undefined ? "" : undefined}
            data-happy-desktop-ui="new-tab-composer-target"
            style={props.style}
        >
            <span className="happy-new-tab-target__label">{props.label}</span>
            <span className="happy-new-tab-target__value">{props.value ?? props.placeholder}</span>
            {props.isNew ? (
                <span className="happy-new-tab-target__new">{t().shell.newTabPicker.newBadge}</span>
            ) : null}
            {props.value !== undefined && props.onClear ? (
                <button
                    aria-label={t().shell.newTabPicker.clear({ value: props.value })}
                    className="happy-new-tab-target__clear"
                    onClick={props.onClear}
                    type="button"
                >
                    <Icon name="close" size={12} />
                </button>
            ) : null}
        </span>
    );
}
