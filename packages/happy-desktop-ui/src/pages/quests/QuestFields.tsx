import {
    QUEST_PREDICATE_BLOCKED_ON,
    QUEST_PREDICATE_BLOCKED_REASON,
    QUEST_PREDICATE_DUE,
    QUEST_PREDICATE_OWNER,
    QUEST_PREDICATE_STATUS,
    type HappyMessagingPerson,
    type QuestActorRef,
    type QuestFieldLink,
    type QuestFieldValue,
    type QuestFieldView,
    type QuestKindView,
    type QuestNode,
    type QuestNodeChange,
    type QuestStatusView,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useRef, useState, type ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { PopoverButton, type PopoverTriggerProps } from "../../PopoverButton";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";
import { initialsOf } from "../surfaces/surfacePresentation";
import {
    questActorName,
    questDateParse,
    questDateText,
    questFieldActors,
    questFieldActorsChange,
    questFieldEditText,
    questFieldEmpty,
    questFieldList,
    questFieldOfOne,
    questFieldOfPeople,
    questFieldParse,
    questFieldScalarText,
    questFieldText,
    questFieldValueChange,
    questFieldValueOf,
} from "./questFieldValues";
import {
    QuestFace,
    QuestStatusGlyph,
    questOverdue,
    questStatusOf,
    type QuestHost,
} from "./questPresentation";

/** How many faces a row shows before the rest become a count. */
const FACES_MOST = 2;
/** With more people than this, the list can be searched. */
const PEOPLE_UNSEARCHED = 7;

export const questFieldIsStatus = (field: QuestFieldView): boolean =>
    field.predicate === QUEST_PREDICATE_STATUS;

/** The fields a node shows in one place, in order; a disabled one shows nowhere. */
export const questFieldsIn = (
    view: QuestKindView,
    place: "row" | "detail",
): readonly QuestFieldView[] =>
    view.fields.filter((field) => field.enabled && field.places.includes(place));

/** The statuses a node may be given, in order. */
export const questStatusesOffered = (view: QuestKindView): readonly QuestStatusView[] =>
    view.statuses.filter((status) => status.enabled);

/* ---- Values --------------------------------------------------------------- */

function QuestFaces(props: {
    host: QuestHost;
    node: QuestNode;
    actors: readonly QuestActorRef[];
    names: boolean;
}) {
    const { actors, host, node } = props;
    if (props.names)
        return (
            <span className="happy-quest-people">
                {actors.map((actor) => (
                    <span className="happy-quest-people__one" key={`${actor.kind}:${actor.id}`}>
                        <QuestFace actor={actor} host={host} />
                        <span className="happy-quest-people__name">
                            {questActorName(host, node, actor)}
                        </span>
                    </span>
                ))}
            </span>
        );
    const rest = actors.length - FACES_MOST;
    return (
        <span className="happy-quest-faces">
            {actors.slice(0, FACES_MOST).map((actor) => (
                <span className="happy-quest-faces__one" key={`${actor.kind}:${actor.id}`}>
                    <QuestFace actor={actor} host={host} />
                </span>
            ))}
            {rest > 0 ? <span className="happy-quest-faces__more">+{String(rest)}</span> : null}
        </span>
    );
}

/** A field's value as its component draws it. */
export function QuestFieldValueView(props: {
    host: QuestHost;
    node: QuestNode;
    view: QuestKindView;
    field: QuestFieldView;
    /** `row` keeps to one short line; `detail` says everything. */
    place: "row" | "detail";
    /** A row too narrow for its status's words keeps the mark. */
    glyphOnly?: boolean;
}) {
    const { field, host, node, place } = props;
    if (questFieldIsStatus(field)) {
        const status = questStatusOf(node, props.view.statuses);
        return (
            <span className="happy-quest-status">
                <QuestStatusGlyph category={status.category} tone={status.tone} />
                {props.glyphOnly ? null : (
                    <span className="happy-quest-status__label">{status.label}</span>
                )}
            </span>
        );
    }
    if (questFieldOfPeople(field))
        return (
            <QuestFaces
                actors={questFieldActors(node, field)}
                host={host}
                names={place === "detail"}
                node={node}
            />
        );
    const values = questFieldList(questFieldValueOf(node, field));
    if (field.options || field.component === "badge")
        return (
            <span className="happy-quest-badges">
                {values.map((value, index) => (
                    <span
                        className="happy-quest-badge"
                        data-tone={
                            field.options?.find((option) => option.value === String(value))?.tone ??
                            "neutral"
                        }
                        key={index}
                    >
                        {questFieldScalarText(host, field, value)}
                    </span>
                ))}
            </span>
        );
    if (field.component === "progress" && typeof values[0] === "number")
        return (
            <span className="happy-quest-share">
                <span aria-hidden="true" className="happy-quest-share__track">
                    <span
                        className="happy-quest-share__done"
                        style={{
                            width: `${String(Math.min(1, Math.max(0, values[0])) * 100)}%`,
                        }}
                    />
                </span>
                {questFieldText(host, node, field)}
            </span>
        );
    const overdue = field.predicate === QUEST_PREDICATE_DUE && questOverdue(host, node);
    return (
        <span className="happy-quest-text" data-overdue={overdue ? "" : undefined}>
            {overdue ? (
                <span
                    aria-label={t().quests.field.overdue}
                    className="happy-quest-text__overdue"
                    role="img"
                    title={t().quests.field.overdue}
                >
                    <Icon name="alert" size={12} />
                </span>
            ) : null}
            <span className="happy-quest-text__words">
                {questFieldText(host, node, field, place)}
            </span>
        </span>
    );
}

/* ---- Choosing ------------------------------------------------------------- */

/** A column of choices in an editor, walked with the arrow keys. */
export function QuestChoices(props: { label: string; children: ReactNode }) {
    return (
        <div aria-label={props.label} className="happy-quest-choices" role="menu">
            {props.children}
        </div>
    );
}

export function QuestChoice(props: {
    label: string;
    detail?: string;
    mark?: ReactNode;
    /** Absent for a row that is an act rather than one of the choices. */
    checked?: boolean;
    many?: boolean;
    disabled?: boolean;
    focused?: boolean;
    onChoose: () => void;
}) {
    return (
        <button
            aria-checked={props.checked}
            className="happy-quest-choices__row"
            data-popover-focus={props.focused ? "" : undefined}
            disabled={props.disabled}
            onClick={(event) => {
                event.stopPropagation();
                props.onChoose();
            }}
            role={
                props.checked === undefined
                    ? "menuitem"
                    : props.many
                      ? "menuitemcheckbox"
                      : "menuitemradio"
            }
            type="button"
        >
            {props.mark === undefined ? null : (
                <span className="happy-quest-choices__mark">{props.mark}</span>
            )}
            <span className="happy-quest-choices__label">{props.label}</span>
            {props.detail === undefined ? null : (
                <span className="happy-quest-choices__detail">{props.detail}</span>
            )}
            <span aria-hidden="true" className="happy-quest-choices__check">
                {props.checked ? <Icon name="check" size={16} /> : null}
            </span>
        </button>
    );
}

/** The people on a server, found by name and picked by face. */
export function QuestPeopleChoices(props: {
    host: QuestHost;
    label: string;
    /** Agents that may be picked beside them, such as those at work here. */
    agents?: readonly { readonly id: string; readonly name: string }[];
    selected: readonly QuestActorRef[];
    /** One person at most, whose pick settles it. */
    single?: boolean;
    onPick: (selected: readonly QuestActorRef[]) => void;
}) {
    const [query, setQuery] = useState("");
    const { host, selected } = props;
    const words = t().quests.field;
    const agents = props.agents ?? [];
    const all: readonly {
        readonly actor: QuestActorRef;
        readonly name: string;
        readonly person?: HappyMessagingPerson;
    }[] = [
        ...host.people.map((person) => ({
            actor: { kind: "user" as const, id: person.id },
            name: person.name,
            person,
        })),
        ...agents.map((agent) => ({
            actor: { kind: "agent" as const, id: agent.id },
            name: agent.name,
        })),
    ];
    const needle = query.trim().toLowerCase();
    const shown = all.filter((one) => one.name.toLowerCase().includes(needle));
    const has = (actor: QuestActorRef): boolean =>
        selected.some((one) => one.kind === actor.kind && one.id === actor.id);
    return (
        <>
            {all.length > PEOPLE_UNSEARCHED ? (
                <div className="happy-quest-editor__search">
                    <SearchField
                        onChange={setQuery}
                        placeholder={words.findPeople}
                        shortcutHint={false}
                        value={query}
                    />
                </div>
            ) : null}
            <QuestChoices label={props.label}>
                {shown.map(({ actor, name, person }) => (
                    <QuestChoice
                        checked={has(actor)}
                        key={`${actor.kind}:${actor.id}`}
                        label={name}
                        many={props.single !== true}
                        mark={
                            person ? (
                                <Avatar
                                    aria-hidden="true"
                                    initials={initialsOf(person.name)}
                                    placeholderSeed={person.id}
                                    size="xs"
                                    {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                                />
                            ) : (
                                <QuestFace actor={actor} host={host} />
                            )
                        }
                        onChoose={() =>
                            props.onPick(
                                props.single
                                    ? has(actor)
                                        ? []
                                        : [actor]
                                    : has(actor)
                                      ? selected.filter(
                                            (one) => one.kind !== actor.kind || one.id !== actor.id,
                                        )
                                      : [...selected, actor],
                            )
                        }
                    />
                ))}
                {shown.length === 0 ? (
                    <p className="happy-quest-editor__none">{words.nobodyFound}</p>
                ) : null}
            </QuestChoices>
        </>
    );
}

/** Text written in an editor's one field. It is kept as the editor closes, unless Escape closes it. */
export function QuestTextEditor(props: {
    label: string;
    value: string;
    hint?: string;
    placeholder?: string;
    multiline?: boolean;
    /** Beside other controls it waits to be reached; alone it takes the caret at once. */
    waits?: boolean;
    /** Why this text cannot be kept; nothing when it can. */
    invalid?: (text: string) => string | undefined;
    onCommit: (text: string) => void;
    close: () => void;
}) {
    const [text, setText] = useState(props.value);
    const settled = useRef(false);
    const error = props.invalid?.(text);
    const commit = (): void => {
        if (settled.current || error !== undefined) return;
        settled.current = true;
        if (text !== props.value) props.onCommit(text);
    };
    return (
        <div
            className="happy-quest-editor__field"
            data-escape-own=""
            onKeyDown={(event) => {
                if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                event.stopPropagation();
                settled.current = true;
                props.close();
            }}
        >
            <TextField
                aria-label={props.label}
                autoFocus={props.waits !== true}
                {...(error === undefined ? {} : { error })}
                fullWidth
                {...(props.hint === undefined || error !== undefined ? {} : { hint: props.hint })}
                multiline={props.multiline === true}
                onBlur={commit}
                onSubmit={() => {
                    if (error !== undefined) return;
                    commit();
                    props.close();
                }}
                onValueChange={setText}
                {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
                {...(props.multiline ? { rows: 4 } : {})}
                size="small"
                value={text}
            />
        </div>
    );
}

/** A list of memory's records to link to, drawn by the window, which alone can read them. */
export interface QuestEntityPick {
    readonly selected: readonly QuestFieldLink[];
    readonly single: boolean;
    readonly onPick: (selected: readonly QuestFieldLink[]) => void;
}

/** What a field's editor needs beyond its node. */
export interface QuestFieldEditing {
    readonly host: QuestHost;
    readonly node: QuestNode;
    readonly view: QuestKindView;
    readonly field: QuestFieldView;
    readonly onChange: (change: QuestNodeChange) => void;
    readonly entityPicker?: (pick: QuestEntityPick) => ReactNode;
}

/** Whether a field can be changed here: structured data is only read, and a quest's owner is its task's. */
export function questFieldEditable(
    node: QuestNode,
    field: QuestFieldView,
    entities: boolean,
): boolean {
    if (field.valueType === "json") return false;
    if (field.predicate === QUEST_PREDICATE_OWNER && node.kind === "quest") return false;
    if (
        field.predicate === QUEST_PREDICATE_BLOCKED_ON ||
        field.predicate === QUEST_PREDICATE_STATUS
    )
        return true;
    if (field.valueType === "entity" && !questFieldOfPeople(field)) return entities;
    return true;
}

const workersOf = (
    editing: QuestFieldEditing,
): readonly { readonly id: string; readonly name: string }[] => {
    const agents = new Map<string, string>();
    for (const worker of editing.node.workers)
        if (worker.kind === "agent") agents.set(worker.agentId, worker.title);
    for (const actor of questFieldActors(editing.node, editing.field))
        if (actor.kind === "agent")
            agents.set(actor.id, questActorName(editing.host, editing.node, actor));
    return [...agents].map(([id, name]) => ({ id, name }));
};

/** What is behind a status that is blocked: who it waits for, and for what. */
function QuestBlockedEditor(props: Omit<QuestFieldEditing, "field"> & { close: () => void }) {
    const words = t().quests.field;
    const { host, node } = props;
    return (
        <div className="happy-quest-editor__section">
            <h3 className="happy-quest-editor__heading">{words.blockedReasonAsk}</h3>
            <QuestTextEditor
                close={props.close}
                label={words.blockedReason}
                onCommit={(text) => props.onChange({ blockedReason: text.trim() || null })}
                placeholder={words.blockedReason}
                value={node.blockedReason ?? ""}
                waits
            />
            <h3 className="happy-quest-editor__heading">{words.blockedOn}</h3>
            <QuestPeopleChoices
                host={host}
                label={words.blockedOn}
                onPick={(actors) => props.onChange({ blockedOn: actors.map((actor) => actor.id) })}
                selected={node.blockedOn.map((id) => ({ kind: "user", id }))}
            />
        </div>
    );
}

/** The statuses of a node, and behind a blocked one, who and what it waits for. */
export function QuestStatusEditor(
    props: Omit<QuestFieldEditing, "field" | "entityPicker"> & { close: () => void },
) {
    const { node, view } = props;
    return (
        <>
            <QuestChoices label={t().quests.field.status}>
                {questStatusesOffered(view).map((status) => (
                    <QuestChoice
                        checked={status.id === node.status}
                        focused={status.id === node.status}
                        key={status.id}
                        label={status.label}
                        mark={<QuestStatusGlyph category={status.category} tone={status.tone} />}
                        onChoose={() => {
                            if (status.id !== node.status)
                                props.onChange({
                                    status: { id: status.id, category: status.category },
                                });
                            // Blocked asks at once who it waits for.
                            if (status.category !== "blocked") props.close();
                        }}
                    />
                ))}
            </QuestChoices>
            {node.category === "blocked" ? <QuestBlockedEditor {...props} /> : null}
        </>
    );
}

export function QuestFieldEditor(props: QuestFieldEditing & { close: () => void }) {
    const { close, field, host, node } = props;
    const words = t().quests.field;
    const value = questFieldValueOf(node, field);
    const set = (next: QuestFieldValue | null): void =>
        props.onChange(questFieldValueChange(field, next));
    if (questFieldIsStatus(field)) return <QuestStatusEditor {...props} />;
    const single = questFieldOfOne(field);
    if (questFieldOfPeople(field))
        return (
            <QuestPeopleChoices
                agents={
                    field.predicate === QUEST_PREDICATE_OWNER ||
                    field.predicate === QUEST_PREDICATE_BLOCKED_ON
                        ? []
                        : workersOf(props)
                }
                host={host}
                label={field.label}
                onPick={(actors) => {
                    props.onChange(questFieldActorsChange(field, actors, host));
                    if (single) close();
                }}
                selected={questFieldActors(node, field)}
                single={single}
            />
        );
    if (field.options) {
        const held = questFieldList(value).map(String);
        return (
            <QuestChoices label={field.label}>
                {field.options.map((option) => (
                    <QuestChoice
                        checked={held.includes(option.value)}
                        key={option.value}
                        label={option.label}
                        many={!single}
                        mark={<span className="happy-quest-tone" data-tone={option.tone} />}
                        onChoose={() => {
                            const has = held.includes(option.value);
                            if (!single) {
                                set(
                                    has
                                        ? held.filter((one) => one !== option.value)
                                        : [...held, option.value],
                                );
                                return;
                            }
                            // Choosing the one it has takes it back, as Clear does.
                            set(has ? null : option.value);
                            close();
                        }}
                    />
                ))}
                {held.length === 0 ? null : (
                    <QuestChoice
                        label={words.clear}
                        mark={<Icon name="close" size={14} />}
                        onChoose={() => {
                            set(null);
                            close();
                        }}
                    />
                )}
            </QuestChoices>
        );
    }
    if (field.valueType === "boolean")
        return (
            <QuestChoices label={field.label}>
                {[true, false].map((one) => (
                    <QuestChoice
                        checked={value === one}
                        key={String(one)}
                        label={one ? words.yes : words.no}
                        onChoose={() => {
                            set(value === one ? null : one);
                            close();
                        }}
                    />
                ))}
            </QuestChoices>
        );
    if (field.valueType === "timestamp" || field.component === "date") {
        const at = questFieldList(value)[0];
        return (
            <div className="happy-quest-editor__field">
                <span className="happy-quest-date">
                    <input
                        aria-label={field.label}
                        className="happy-quest-date__input"
                        defaultValue={typeof at === "number" ? questDateText(at) : ""}
                        onChange={(event) => {
                            const next = questDateParse(event.currentTarget.value);
                            if (next !== undefined) set(field.many ? [next] : next);
                        }}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") close();
                        }}
                        type="date"
                    />
                </span>
                {at === undefined ? null : (
                    <Button
                        onClick={() => {
                            set(null);
                            close();
                        }}
                        size="small"
                        variant="ghost"
                    >
                        {words.clear}
                    </Button>
                )}
            </div>
        );
    }
    if (field.valueType === "entity")
        return props.entityPicker?.({
            selected: questFieldList(value).filter(
                (one): one is QuestFieldLink => typeof one === "object" && "id" in one,
            ),
            single,
            onPick: (links) => {
                set(field.many ? links : (links[0] ?? null));
                if (single) close();
            },
        });
    return (
        <QuestTextEditor
            close={close}
            {...(field.many ? { hint: words.onePerLine } : {})}
            invalid={(text) =>
                questFieldParse(field, text).kind === "invalid" ? words.invalidNumber : undefined
            }
            label={field.label}
            multiline={field.many || field.component === "markdown"}
            onCommit={(text) => {
                const parsed = questFieldParse(field, text);
                if (parsed.kind === "value") set(parsed.value);
            }}
            value={questFieldEditText(node, field)}
        />
    );
}

/**
 * One field of a node as a control: its value, which opens the editor its kind
 * of value has. One that cannot be changed here is its value alone. An empty
 * one keeps its place and offers a quiet plus once its row is reached.
 */
export function QuestFieldControl(props: {
    host: QuestHost;
    node: QuestNode;
    view: QuestKindView;
    field: QuestFieldView;
    place: "row" | "detail";
    glyphOnly?: boolean;
    /** Out of the tab order, in a row that is not the one the keyboard is on. */
    tabIndex?: number;
    onChange?: (change: QuestNodeChange) => void;
    entityPicker?: (pick: QuestEntityPick) => ReactNode;
}) {
    const { field, host, node, place, view } = props;
    const words = t().quests.field;
    const empty = questFieldEmpty(node, field);
    const text = questFieldIsStatus(field)
        ? questStatusOf(node, view.statuses).label
        : questFieldText(host, node, field);
    const label = empty
        ? words.change({ label: field.label })
        : words.value({ label: field.label, value: text });
    const value = empty ? (
        place === "detail" ? (
            <span className="happy-quest-field__none">
                {questFieldOfPeople(field) ? words.nobody : words.none}
            </span>
        ) : null
    ) : (
        <QuestFieldValueView
            field={field}
            {...(props.glyphOnly ? { glyphOnly: true } : {})}
            host={host}
            node={node}
            place={place}
            view={view}
        />
    );
    const { onChange } = props;
    if (!onChange || !questFieldEditable(node, field, props.entityPicker !== undefined))
        return (
            <span
                className="happy-quest-field"
                data-place={place}
                title={empty ? undefined : label}
            >
                {value}
            </span>
        );
    const trigger = (open: PopoverTriggerProps) => (
        <button
            {...open}
            aria-label={label}
            className="happy-quest-field"
            data-editable=""
            data-place={place}
            onClick={(event) => {
                event.stopPropagation();
                open.onClick();
            }}
            tabIndex={props.tabIndex}
            title={label}
            type="button"
        >
            {value ?? (
                <span aria-hidden="true" className="happy-quest-field__add">
                    <Icon name="plus" size={12} />
                </span>
            )}
        </button>
    );
    return (
        <PopoverButton
            className={place === "detail" ? "happy-quest-field-popover" : undefined}
            label={field.label}
            trigger={trigger}
            width={
                questFieldIsStatus(field) || field.options || field.valueType === "boolean"
                    ? 220
                    : 260
            }
        >
            {(close) => (
                <div className="happy-quest-editor" data-happy-desktop-ui="quest-editor">
                    <QuestFieldEditor
                        close={close}
                        {...(props.entityPicker ? { entityPicker: props.entityPicker } : {})}
                        field={field}
                        host={host}
                        node={node}
                        onChange={onChange}
                        view={view}
                    />
                </div>
            )}
        </PopoverButton>
    );
}

/** What a blocked node waits for, in words: who, and the reason it gives. */
export function questBlockedVisible(node: QuestNode, field: QuestFieldView): boolean {
    return (
        node.category === "blocked" ||
        (field.predicate !== QUEST_PREDICATE_BLOCKED_ON &&
            field.predicate !== QUEST_PREDICATE_BLOCKED_REASON)
    );
}
