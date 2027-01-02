import { t } from "happy-desktop-i18n";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { PopoverButton } from "./PopoverButton";
import { Spinner } from "./Spinner";

/** One endpoint a plugin may connect through. */
export interface EndpointPickerOption {
    /** What picking it answers. Never drawn. */
    readonly id: string;
    readonly name: string;
    /** The host agents use, with its port unless that is 443. */
    readonly address: string;
    /** The Happy tunnel it goes through; `direct` without one; null when that is gone. */
    readonly route: { readonly tunnel: string; readonly online: boolean } | "direct" | null;
    /** Why it can't be picked, in a few words. */
    readonly refusal?: string;
}

/** What there is to pick from, or why there is nothing yet. */
export type EndpointPickerChoices =
    | { readonly status: "loading" }
    | { readonly status: "failed"; readonly message: string; readonly onRetry: () => void }
    | { readonly status: "ready"; readonly options: readonly EndpointPickerOption[] };

export interface EndpointPickerProps {
    readonly label: string;
    readonly choices: EndpointPickerChoices;
    /** The picked option's ID; empty for none. */
    readonly value: string;
    readonly onValueChange: (id: string) => void;
    readonly size?: "small" | "medium";
    readonly required?: boolean;
    readonly disabled?: boolean;
    readonly hint?: string;
    readonly error?: string;
    /** The list is being opened, so what it shows should be read again. */
    readonly onOpen?: () => void;
    /** Goes to where a tunnel's route is added; absent where there is no such page. */
    readonly onTunnelsOpen?: () => void;
    /** Goes to where an endpoint secret is added; absent where there is no such page. */
    readonly onSecretsOpen?: () => void;
    readonly "data-testid"?: string;
}

/** A list longer than this has a search field over it. */
const SEARCH_FROM = 9;

/** `via Office · Online`, or that it is reached directly; the narrow well leaves the tunnel's name out. */
function EndpointRoute(props: {
    readonly route: EndpointPickerOption["route"];
    readonly brief?: boolean;
}) {
    const { route } = props;
    if (route === null) return null;
    const words = t().content.plugins.endpoint;
    if (route === "direct")
        return <span className="happy-endpoint-picker__route">{words.direct}</span>;
    return (
        <span className="happy-endpoint-picker__route">
            {props.brief ? null : (
                <span className="happy-endpoint-picker__tunnel" title={route.tunnel}>
                    {words.via({ tunnel: route.tunnel })}
                </span>
            )}
            <span
                className="happy-endpoint-picker__status"
                data-status={route.online ? "online" : "offline"}
            >
                <span className="happy-endpoint-picker__dot" />
                {t().settingsAccess.tunnels.status({ status: route.online ? "online" : "offline" })}
            </span>
        </span>
    );
}

/**
 * C-427 EndpointPicker — a form field whose value is an endpoint picked from a
 * list: its name, the host agents use, and how it is reached. The well is the
 * text field's own, so it stands in a form beside them, and it keeps one
 * height while the list loads, fails or is empty.
 */
export function EndpointPicker(props: EndpointPickerProps) {
    const id = useId();
    const { choices } = props;
    const words = t().content.plugins.endpoint;
    const options = choices.status === "ready" ? choices.options : [];
    const picked = options.find((option) => option.id === props.value);
    const failed = choices.status === "failed" ? choices : undefined;
    const problem =
        picked?.refusal ||
        (choices.status === "ready" && props.value !== "" && !picked ? words.gone : undefined) ||
        props.error ||
        failed?.message;
    const message = problem ?? props.hint;
    const disabled = props.disabled === true || choices.status !== "ready";
    const labelId = `${id}-label`;
    const messageId = `${id}-message`;
    return (
        <div
            className="happy-endpoint-picker"
            data-disabled={props.disabled ? "" : undefined}
            data-happy-desktop-ui="endpoint-picker"
            data-size={props.size ?? "medium"}
            data-testid={props["data-testid"]}
        >
            <span className="happy-endpoint-picker__label" id={labelId}>
                {props.label}
                {props.required ? (
                    <span aria-hidden="true" className="happy-endpoint-picker__required">
                        *
                    </span>
                ) : null}
            </span>
            <PopoverButton
                className="happy-endpoint-picker__popover"
                label={props.label}
                onOpenChange={(open) => {
                    if (open) props.onOpen?.();
                }}
                trigger={(trigger) => (
                    <button
                        {...trigger}
                        aria-controls={trigger["aria-controls"]}
                        aria-expanded={trigger["aria-expanded"]}
                        aria-busy={choices.status === "loading"}
                        aria-describedby={message ? messageId : undefined}
                        aria-invalid={problem ? true : undefined}
                        aria-labelledby={labelId}
                        aria-required={props.required}
                        className="happy-endpoint-picker__control"
                        data-happy-desktop-ui="endpoint-picker-control"
                        data-invalid={problem ? "" : undefined}
                        disabled={disabled}
                        onKeyDown={(event) => {
                            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                            event.preventDefault();
                            if (!trigger["aria-expanded"]) trigger.onClick();
                        }}
                        role="combobox"
                        type="button"
                    >
                        {picked ? (
                            <>
                                <span className="happy-endpoint-picker__name" title={picked.name}>
                                    {picked.name}
                                </span>
                                <span
                                    className="happy-endpoint-picker__address"
                                    title={picked.address}
                                >
                                    {picked.address}
                                </span>
                                <EndpointRoute brief route={picked.route} />
                            </>
                        ) : (
                            <span className="happy-endpoint-picker__placeholder">
                                {choices.status === "loading"
                                    ? words.loading
                                    : failed
                                      ? words.notLoaded
                                      : options.length === 0
                                        ? words.none
                                        : words.choose}
                            </span>
                        )}
                        <span aria-hidden="true" className="happy-endpoint-picker__chevron">
                            {choices.status === "loading" ? (
                                <Spinner size={14} />
                            ) : (
                                <Icon name="chevron-down" size={16} />
                            )}
                        </span>
                    </button>
                )}
                triggerWidth
            >
                {(close) => (
                    <EndpointChoices
                        close={close}
                        label={props.label}
                        onValueChange={props.onValueChange}
                        options={options}
                        value={props.value}
                        {...(props.onTunnelsOpen ? { onTunnelsOpen: props.onTunnelsOpen } : {})}
                        {...(props.onSecretsOpen ? { onSecretsOpen: props.onSecretsOpen } : {})}
                    />
                )}
            </PopoverButton>
            {message ? (
                <div
                    className="happy-endpoint-picker__message"
                    data-tone={problem ? "error" : "hint"}
                    id={messageId}
                >
                    {message}
                    {failed && !props.error ? (
                        <>
                            {" "}
                            <button
                                className="happy-endpoint-picker__retry"
                                onClick={failed.onRetry}
                                type="button"
                            >
                                {t().common.action.tryAgain}
                            </button>
                        </>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

/** Whether an endpoint can be picked and answers now, as far as the server knows. */
function reachable(option: EndpointPickerOption): boolean {
    return (
        option.refusal === undefined &&
        (option.route === "direct" || (option.route !== null && option.route.online))
    );
}

/** The card: a search over a long list, the endpoints, and where to add another. */
function EndpointChoices(props: {
    readonly label: string;
    readonly options: readonly EndpointPickerOption[];
    readonly value: string;
    readonly onValueChange: (id: string) => void;
    readonly onTunnelsOpen?: () => void;
    readonly onSecretsOpen?: () => void;
    readonly close: () => void;
}) {
    const id = useId();
    const words = t().content.plugins.endpoint;
    const { options } = props;
    /*
     * The rows' order for as long as the card is open. An endpoint added
     * elsewhere goes last, so no row moves from under the pointer; the next
     * opening has the server's own order.
     */
    const [order, setOrder] = useState<readonly string[]>([]);
    const [searchable, setSearchable] = useState(false);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(props.value);
    const added = options.filter((option) => !order.includes(option.id));
    if (added.length > 0) {
        if (order.length === 0) setSearchable(options.length >= SEARCH_FROM);
        setOrder([...order, ...added.map((option) => option.id)]);
    }
    const byId = new Map(options.map((option) => [option.id, option]));
    const needle = query.trim().toLocaleLowerCase();
    const rows = order.flatMap((entry) => {
        const option = byId.get(entry);
        if (!option) return [];
        if (needle === "") return [option];
        const tunnel =
            option.route !== null && option.route !== "direct" ? option.route.tunnel : "";
        return [option.name, option.address, tunnel].some((text) =>
            text.toLocaleLowerCase().includes(needle),
        )
            ? [option]
            : [];
    });
    const activeAt = rows.findIndex((option) => option.id === active);
    // The keys start on a row that works now; a search's start on its first match.
    const at =
        activeAt >= 0 || needle !== ""
            ? Math.max(0, activeAt)
            : Math.max(0, rows.findIndex(reachable));
    const listId = `${id}-list`;
    const rowId = (option: EndpointPickerOption) => `${id}-${String(order.indexOf(option.id))}`;
    const pick = (option: EndpointPickerOption | undefined): void => {
        if (!option || option.refusal !== undefined) return;
        props.onValueChange(option.id);
        props.close();
    };
    const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter" || (event.key === " " && !searchable)) {
            event.preventDefault();
            event.stopPropagation();
            pick(rows[at]);
            return;
        }
        const last = rows.length - 1;
        const next =
            event.key === "ArrowDown"
                ? at === last
                    ? 0
                    : at + 1
                : event.key === "ArrowUp"
                  ? at === 0
                      ? last
                      : at - 1
                  : event.key === "Home" && !searchable
                    ? 0
                    : event.key === "End" && !searchable
                      ? last
                      : undefined;
        const row = next === undefined ? undefined : rows[next];
        if (!row) return;
        event.preventDefault();
        event.stopPropagation();
        setActive(row.id);
        document.getElementById(rowId(row))?.scrollIntoView({ block: "nearest" });
    };
    const activeRow = rows[at];
    const described = activeRow ? { "aria-activedescendant": rowId(activeRow) } : {};
    const adds = props.onTunnelsOpen !== undefined || props.onSecretsOpen !== undefined;
    const footer: ReactNode = adds ? (
        <div className="happy-endpoint-picker__footer">
            {props.onTunnelsOpen ? (
                <Button
                    icon="plus"
                    onClick={props.onTunnelsOpen}
                    size="small"
                    variant={options.length === 0 ? "secondary" : "ghost"}
                >
                    {words.addRoute}
                </Button>
            ) : null}
            {props.onSecretsOpen ? (
                <Button
                    icon="plus"
                    onClick={props.onSecretsOpen}
                    size="small"
                    variant={options.length === 0 ? "secondary" : "ghost"}
                >
                    {words.addSecret}
                </Button>
            ) : null}
        </div>
    ) : null;
    if (options.length === 0)
        return (
            <div className="happy-endpoint-picker__empty">
                <p className="happy-endpoint-picker__empty-title">{words.none}</p>
                <p className="happy-endpoint-picker__empty-text">{words.about}</p>
                {footer}
            </div>
        );
    return (
        <>
            {searchable ? (
                <div className="happy-endpoint-picker__search">
                    <Icon name="search" size={14} />
                    <input
                        {...described}
                        aria-autocomplete="list"
                        aria-controls={listId}
                        aria-expanded
                        aria-label={words.search}
                        autoComplete="off"
                        className="happy-endpoint-picker__search-input"
                        data-popover-focus=""
                        onChange={(event) => {
                            setQuery(event.currentTarget.value);
                            setActive("");
                        }}
                        onKeyDown={keyDown}
                        placeholder={words.search}
                        role="combobox"
                        spellCheck={false}
                        type="text"
                        value={query}
                    />
                </div>
            ) : null}
            <div
                className="happy-endpoint-picker__scroll"
                ref={(scroll) => {
                    // Once, as the list comes: later commits leave the scroll and the focus be.
                    if (!scroll || scroll.dataset.placed === "") return;
                    scroll.dataset.placed = "";
                    // A list that took the empty card's place takes its focus too.
                    scroll.parentElement
                        ?.querySelector<HTMLElement>("[data-popover-focus]")
                        ?.focus({ preventScroll: true });
                    const selected = scroll.querySelector<HTMLElement>('[aria-selected="true"]');
                    if (!selected) return;
                    // At the top, where it shows however short the card is then made to fit.
                    scroll.scrollTop +=
                        selected.getBoundingClientRect().top -
                        scroll.getBoundingClientRect().top -
                        4;
                }}
            >
                <div
                    {...(searchable
                        ? {}
                        : { ...described, "data-popover-focus": "", onKeyDown: keyDown })}
                    aria-label={props.label}
                    className="happy-endpoint-picker__list"
                    id={listId}
                    role="listbox"
                    tabIndex={searchable ? -1 : 0}
                >
                    {rows.map((option) => (
                        // The list, or the search over it, keeps the focus and has the keys.
                        <div
                            aria-disabled={option.refusal !== undefined}
                            aria-selected={option.id === props.value}
                            className="happy-endpoint-picker__option"
                            data-active={option === activeRow ? "" : undefined}
                            data-happy-desktop-ui="endpoint-picker-option"
                            id={rowId(option)}
                            key={option.id}
                            onClick={() => pick(option)}
                            onKeyDown={keyDown}
                            // A press leaves the focus where the keys are.
                            onMouseDown={(event) => event.preventDefault()}
                            onPointerMove={() => {
                                if (option.id !== active) setActive(option.id);
                            }}
                            role="option"
                            tabIndex={-1}
                        >
                            <span className="happy-endpoint-picker__check">
                                {option.id === props.value ? <Icon name="check" size={16} /> : null}
                            </span>
                            <span className="happy-endpoint-picker__text">
                                <span
                                    className="happy-endpoint-picker__option-name"
                                    title={option.name}
                                >
                                    {option.name}
                                </span>
                                <span
                                    className="happy-endpoint-picker__option-address"
                                    title={option.address}
                                >
                                    {option.address}
                                </span>
                                {option.refusal === undefined ? null : (
                                    <span className="happy-endpoint-picker__refusal">
                                        {option.refusal}
                                    </span>
                                )}
                            </span>
                            <EndpointRoute route={option.route} />
                        </div>
                    ))}
                </div>
                {rows.length === 0 ? (
                    <p className="happy-endpoint-picker__no-match" role="status">
                        {words.noMatch({ query: query.trim() })}
                    </p>
                ) : null}
            </div>
            {footer}
        </>
    );
}
