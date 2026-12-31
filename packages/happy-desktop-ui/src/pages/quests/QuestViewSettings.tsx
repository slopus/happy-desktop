import {
    QUEST_PREDICATE_STATUS,
    type QuestFieldOption,
    type QuestFieldPatch,
    type QuestFieldView,
    type QuestNodeKind,
    type QuestStatusCategory,
    type QuestStatusPatch,
    type QuestStatusView,
    type QuestTone,
    type QuestViewSnapshot,
    type QuestViewStore,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { PopoverButton } from "../../PopoverButton";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { QuestFailureNotice } from "./QuestNoticeStack";
import { QuestPane } from "./QuestNodeView";
import { QuestStatusGlyph } from "./questPresentation";

/** Which layer of the settings is open: each says only where it differs from the one before it. */
export type QuestViewLayer = "team" | "quest" | "mission";

/** What the settings do to their store; the store itself fits. */
export type QuestViewActions = Omit<QuestViewStore, "get" | "subscribe" | symbol>;

/** A list of memory's fields to add one from, drawn by the window, which alone can read them. */
export interface QuestPredicatePick {
    /** Those a view has already, with what it calls each. */
    readonly taken: readonly { readonly predicate: string; readonly label: string }[];
    readonly onPick: (field: Omit<QuestFieldView, "order" | "enabled">) => void;
}

/** The handbook page that says how the team's quests work, and the pages to choose from. */
export interface QuestWorkflowPage {
    /** Its title; undefined for one not read yet, null for none. */
    readonly title: string | null | undefined;
    readonly onOpen?: () => void;
    readonly picker: (pick: { readonly onPick: (itemId: string) => void }) => ReactNode;
}

const KINDS: Record<QuestViewLayer, readonly QuestNodeKind[]> = {
    team: ["quest", "mission", "task"],
    quest: ["quest", "mission", "task"],
    mission: ["mission", "task"],
};
const TONES: readonly QuestTone[] = ["neutral", "info", "success", "warning", "danger"];
/** Work needs a place to start, one to be in and one to end: each kind keeps a status of these. */
const KEPT: readonly QuestStatusCategory[] = ["todo", "active", "done"];
const CATEGORIES: readonly QuestStatusCategory[] = [
    "todo",
    "active",
    "blocked",
    "done",
    "canceled",
];

/**
 * QuestViewSettings — which fields and statuses quests, missions and tasks
 * have, how they are called and in what order they stand. One layer at a time:
 * the team's, a quest's, or a mission's, which takes what it does not say from
 * the one above it. A field turned off keeps its values.
 */
export function QuestViewSettings(props: {
    layer: QuestViewLayer;
    settings: QuestViewSnapshot;
    actions: QuestViewActions;
    predicatePicker?: (pick: QuestPredicatePick) => ReactNode;
    /** The team's workflow page; its layer alone has one. */
    workflowPage?: QuestWorkflowPage;
}) {
    const { actions, layer, settings } = props;
    const kinds = KINDS[layer];
    const [chosen, setChosen] = useState<QuestNodeKind>(layer === "mission" ? "mission" : "quest");
    const [confirming, setConfirming] = useState(false);
    const kind = kinds.includes(chosen) ? chosen : "task";
    const words = t().quests.view;
    if (!settings.view)
        return (
            <QuestPane data-testid="quest-view-settings">
                {settings.gone ? (
                    <EmptyState
                        description={t().quests.modal.goneDescription}
                        icon="settings"
                        title={t().quests.modal.goneTitle}
                    />
                ) : settings.error ? (
                    <EmptyState
                        action={{ label: t().common.action.tryAgain, onClick: actions.viewRetry }}
                        description={settings.error.message}
                        icon="alert"
                        title={words.unreadable}
                    />
                ) : (
                    <EmptyState icon="settings" title={t().common.state.loading} />
                )}
            </QuestPane>
        );
    const { view } = settings;
    const { fields, statuses } = view[kind];
    const own = settings.own[kind];
    const any = kinds.some(
        (one) =>
            settings.own[one].fields.size > 0 ||
            // One made here and turned off already is as far back as it goes.
            [...settings.own[one].statuses].some(
                (id) =>
                    !settings.own[one].statusesAdded.has(id) ||
                    view[one].statuses.some((status) => status.id === id && status.enabled),
            ),
    );
    return (
        <QuestPane
            data-testid="quest-view-settings"
            header={
                <SegmentedControl
                    aria-label={words.appliesTo}
                    onChange={(value) => {
                        const next = kinds.find((one) => one === value);
                        if (next) setChosen(next);
                    }}
                    segments={kinds.map((value) => ({
                        value,
                        label: t().quests.kinds({ kind: value }),
                    }))}
                    size="small"
                    value={kind}
                />
            }
            notice={
                settings.failure ? (
                    <QuestFailureNotice
                        failure={settings.failure}
                        onDismiss={actions.failureDismiss}
                        onRetry={actions.failureRetry}
                        undone={words.changeUndone({ reason: settings.failure.error.message })}
                    />
                ) : null
            }
        >
            <p className="happy-quest-settings__about">
                {layer === "team"
                    ? words.teamDescription
                    : layer === "quest"
                      ? words.questDescription
                      : words.missionDescription}
            </p>
            <section aria-label={words.fields} className="happy-quest-settings__section">
                <header className="happy-quest-settings__head">
                    <h3 className="happy-quest-settings__heading">{words.fields}</h3>
                    {props.predicatePicker ? (
                        <PopoverButton
                            align="end"
                            label={words.addField}
                            trigger={(open) => (
                                <Button {...open} icon="plus" size="small" variant="ghost">
                                    {words.addField}
                                </Button>
                            )}
                            width={320}
                        >
                            {(close) =>
                                props.predicatePicker?.({
                                    taken: fields.map(({ label, predicate }) => ({
                                        label,
                                        predicate,
                                    })),
                                    onPick: (field) => {
                                        actions.fieldAdd(kind, field);
                                        close();
                                    },
                                })
                            }
                        </PopoverButton>
                    ) : null}
                </header>
                <ul className="happy-quest-settings__list">
                    {fields.map((field, index) => (
                        <QuestFieldSetting
                            field={field}
                            key={field.predicate}
                            onMove={(by) =>
                                actions.fieldMove(
                                    kind,
                                    field.predicate,
                                    fields[by < 0 ? index - 2 : index + 1]?.predicate ?? null,
                                )
                            }
                            onPatch={(patch) => actions.fieldPatch(kind, field.predicate, patch)}
                            own={own.fields.has(field.predicate)}
                            place={placeOf(index, fields.length)}
                        />
                    ))}
                </ul>
            </section>
            <section aria-label={words.statuses} className="happy-quest-settings__section">
                <header className="happy-quest-settings__head">
                    <h3 className="happy-quest-settings__heading">{words.statuses}</h3>
                    <PopoverButton
                        align="end"
                        label={words.addStatus}
                        trigger={(open) => (
                            <Button {...open} icon="plus" size="small" variant="ghost">
                                {words.addStatus}
                            </Button>
                        )}
                        width={280}
                    >
                        {(close) => (
                            <QuestStatusMaker
                                onMake={(status) => {
                                    actions.statusAdd(kind, status);
                                    close();
                                }}
                            />
                        )}
                    </PopoverButton>
                </header>
                <ul className="happy-quest-settings__list">
                    {statuses.map((status, index) => (
                        <QuestStatusSetting
                            key={status.id}
                            onMove={(by) =>
                                actions.statusMove(
                                    kind,
                                    status.id,
                                    statuses[by < 0 ? index - 2 : index + 1]?.id ?? null,
                                )
                            }
                            onPatch={(patch) => actions.statusPatch(kind, status.id, patch)}
                            own={own.statuses.has(status.id) && !own.statusesAdded.has(status.id)}
                            only={
                                status.enabled &&
                                KEPT.includes(status.category) &&
                                !statuses.some(
                                    (other) =>
                                        other !== status &&
                                        other.enabled &&
                                        other.category === status.category,
                                )
                            }
                            place={placeOf(index, statuses.length)}
                            status={status}
                        />
                    ))}
                </ul>
            </section>
            {props.workflowPage ? (
                <QuestTeamWorkflow
                    onChange={actions.workflowItemUpdate}
                    page={props.workflowPage}
                />
            ) : null}
            {any ? (
                <div className="happy-quest-settings__reset">
                    {confirming ? (
                        <span className="happy-quest-confirm" role="group">
                            <span className="happy-quest-confirm__question">
                                {words.resetConfirm} {words.resetDescription}
                            </span>
                            <Button
                                autoFocus
                                onClick={() => setConfirming(false)}
                                size="small"
                                variant="ghost"
                            >
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                onClick={() => {
                                    setConfirming(false);
                                    actions.viewReset();
                                }}
                                size="small"
                                variant="danger"
                            >
                                {words.resetAll}
                            </Button>
                        </span>
                    ) : (
                        <Button onClick={() => setConfirming(true)} size="small" variant="ghost">
                            {words.resetAll}
                        </Button>
                    )}
                </div>
            ) : null}
        </QuestPane>
    );
}

interface Place {
    readonly first: boolean;
    readonly last: boolean;
}
const placeOf = (index: number, count: number): Place => ({
    first: index === 0,
    last: index === count - 1,
});

/** The row both a field and a status have: on or off, what it is, its place, and its editor. */
function SettingRow(props: {
    label: string;
    enabled: boolean;
    onEnabledChange?: (enabled: boolean) => void;
    /** Why it stays on. */
    kept?: string;
    own: boolean;
    place: Place;
    onMove: (by: -1 | 1) => void;
    mark?: ReactNode;
    detail: string;
    editor: ReactNode;
}) {
    const { label, place } = props;
    const words = t().quests.view;
    const move = (by: -1 | 1): ReactNode => {
        const name = by < 0 ? words.moveUp({ label }) : words.moveDown({ label });
        return (
            <Button
                aria-label={name}
                disabled={by < 0 ? place.first : place.last}
                icon={by < 0 ? "arrow-up" : "arrow-down"}
                iconOnly
                onClick={() => props.onMove(by)}
                size="small"
                title={name}
                variant="ghost"
            />
        );
    };
    return (
        <li
            className="happy-quest-setting"
            data-off={props.enabled ? undefined : ""}
            title={props.kept}
        >
            <Switch
                aria-label={words.show({ label })}
                checked={props.enabled}
                disabled={!props.onEnabledChange}
                onChange={props.onEnabledChange}
                size="small"
            />
            {props.mark}
            <span className="happy-quest-setting__label">{label}</span>
            <span className="happy-quest-setting__detail">{props.detail}</span>
            {props.own ? <span className="happy-quest-setting__own">{words.own}</span> : null}
            <span className="happy-quest-setting__acts">
                {move(-1)}
                {move(1)}
                <PopoverButton
                    align="end"
                    label={words.edit({ label })}
                    trigger={(open) => (
                        <Button
                            {...open}
                            aria-label={words.edit({ label })}
                            icon="edit"
                            iconOnly
                            size="small"
                            title={words.edit({ label })}
                            variant="ghost"
                        />
                    )}
                    width={300}
                >
                    {() => props.editor}
                </PopoverButton>
            </span>
        </li>
    );
}

/** What a row's card holds: its controls down one column that scrolls when the window is short. */
function SettingEditor(props: { children: ReactNode }) {
    return (
        <div className="happy-quest-editor">
            <div className="happy-quest-settings__editor">{props.children}</div>
        </div>
    );
}

/** A name kept as its field is left, or on Enter. */
function NameField(props: {
    label: string;
    value: string;
    onCommit: (value: string) => void;
    "aria-label"?: string;
}) {
    const [draft, setDraft] = useState<string>();
    const commit = (): void => {
        const next = draft?.trim();
        setDraft(undefined);
        if (next !== undefined && next !== "" && next !== props.value) props.onCommit(next);
    };
    return (
        <TextField
            {...(props["aria-label"]
                ? { "aria-label": props["aria-label"] }
                : { label: props.label })}
            fullWidth
            onBlur={commit}
            onSubmit={commit}
            onValueChange={setDraft}
            size="small"
            value={draft ?? props.value}
        />
    );
}

/** The five tones by name and by look. */
function ToneChoice(props: {
    tone: QuestTone;
    onChange: (tone: QuestTone) => void;
    label: string;
}) {
    const words = t().quests.view;
    return (
        <div aria-label={props.label} className="happy-quest-tones" role="radiogroup">
            {TONES.map((tone) => (
                <button
                    aria-checked={tone === props.tone}
                    aria-label={words.toneName({ tone })}
                    className="happy-quest-tones__one"
                    key={tone}
                    onClick={() => props.onChange(tone)}
                    role="radio"
                    title={words.toneName({ tone })}
                    type="button"
                >
                    <span className="happy-quest-tone" data-tone={tone} />
                </button>
            ))}
        </div>
    );
}

function Inherit(props: { own: boolean; onReset: () => void }) {
    if (!props.own) return null;
    return (
        <Button onClick={props.onReset} size="small" variant="ghost">
            {t().quests.view.reset}
        </Button>
    );
}

function QuestFieldSetting(props: {
    field: QuestFieldView;
    own: boolean;
    place: Place;
    onMove: (by: -1 | 1) => void;
    onPatch: (patch: QuestFieldPatch | null) => void;
}) {
    const { field, onPatch } = props;
    const words = t().quests.view;
    const inRow = field.places.includes("row");
    const inDetail = field.places.includes("detail");
    const place = (one: "row" | "detail", on: boolean): void =>
        onPatch({
            places: (["row", "detail"] as const).filter((each) =>
                each === one ? on : field.places.includes(each),
            ),
        });
    // Choices are of words: a date or a number has its own editor.
    const optioned =
        field.valueType === "text" && (field.component === "badge" || field.component === "text");
    const status = field.predicate === QUEST_PREDICATE_STATUS;
    return (
        <SettingRow
            detail={
                inRow && inDetail
                    ? words.everywhere
                    : inRow
                      ? words.inRow
                      : inDetail
                        ? words.inDetail
                        : words.nowhere
            }
            editor={
                <SettingEditor>
                    <NameField
                        label={words.label}
                        onCommit={(label) => onPatch({ label })}
                        value={field.label}
                    />
                    <Checkbox
                        checked={inRow}
                        disabled={status}
                        label={words.inRow}
                        onChange={(on) => place("row", on)}
                    />
                    <Checkbox
                        checked={inDetail}
                        disabled={status}
                        label={words.inDetail}
                        onChange={(on) => place("detail", on)}
                    />
                    {optioned && !status ? (
                        <OptionsEditor
                            onChange={(options) => onPatch({ options, component: "badge" })}
                            options={field.options ?? []}
                        />
                    ) : null}
                    <Inherit onReset={() => onPatch(null)} own={props.own} />
                </SettingEditor>
            }
            enabled={field.enabled}
            label={field.label}
            // A node always has a status, and shows it.
            {...(status ? {} : { onEnabledChange: (enabled) => onPatch({ enabled }) })}
            onMove={props.onMove}
            own={props.own}
            place={props.place}
        />
    );
}

/** A value for a new choice: its words, made distinct from those there are. */
function optionValue(label: string, options: readonly QuestFieldOption[]): string {
    const plain = label.trim().toLowerCase().replace(/\s+/gu, "_");
    const taken = new Set(options.map((option) => option.value));
    let value = plain;
    for (let next = 2; taken.has(value); next += 1) value = `${plain}_${String(next)}`;
    return value;
}

function OptionsEditor(props: {
    options: readonly QuestFieldOption[];
    onChange: (options: readonly QuestFieldOption[]) => void;
}) {
    const [adding, setAdding] = useState("");
    const { onChange, options } = props;
    const words = t().quests.view;
    const add = (): void => {
        const label = adding.trim();
        if (label === "") return;
        setAdding("");
        onChange([...options, { value: optionValue(label, options), label, tone: "neutral" }]);
    };
    const change = (value: string, next: Partial<QuestFieldOption>): void =>
        onChange(
            options.map((option) => (option.value === value ? { ...option, ...next } : option)),
        );
    return (
        <fieldset className="happy-quest-options">
            <legend className="happy-quest-options__legend">{words.options}</legend>
            {options.map((option) => (
                <div className="happy-quest-options__row" key={option.value}>
                    <NameField
                        aria-label={words.edit({ label: option.label })}
                        label={option.label}
                        onCommit={(label) => change(option.value, { label })}
                        value={option.label}
                    />
                    <PopoverButton
                        align="end"
                        label={words.tone}
                        trigger={(open) => (
                            <button
                                {...open}
                                aria-label={words.toneOf({
                                    label: option.label,
                                    tone: words.toneName({ tone: option.tone }),
                                })}
                                className="happy-quest-tones__one"
                                type="button"
                            >
                                <span className="happy-quest-tone" data-tone={option.tone} />
                            </button>
                        )}
                    >
                        {(close) => (
                            <ToneChoice
                                label={words.tone}
                                onChange={(tone) => {
                                    change(option.value, { tone });
                                    close();
                                }}
                                tone={option.tone}
                            />
                        )}
                    </PopoverButton>
                    <Button
                        aria-label={words.remove({ label: option.label })}
                        icon="close"
                        iconOnly
                        onClick={() =>
                            onChange(options.filter((other) => other.value !== option.value))
                        }
                        size="small"
                        title={words.remove({ label: option.label })}
                        variant="ghost"
                    />
                </div>
            ))}
            <div className="happy-quest-options__row">
                <TextField
                    aria-label={words.addOption}
                    fullWidth
                    onSubmit={add}
                    onValueChange={setAdding}
                    placeholder={words.addOption}
                    size="small"
                    value={adding}
                />
                <Button
                    aria-label={words.addOption}
                    disabled={adding.trim() === ""}
                    icon="plus"
                    iconOnly
                    onClick={add}
                    size="small"
                    variant="ghost"
                />
            </div>
        </fieldset>
    );
}

const categoryOptions = () =>
    CATEGORIES.map((value) => ({ value, label: t().quests.category({ category: value }) }));
const categoryOf = (value: string): QuestStatusCategory | undefined =>
    CATEGORIES.find((one) => one === value);

function QuestStatusSetting(props: {
    status: QuestStatusView;
    /** The only one that counts as what every kind of node needs. */
    only: boolean;
    own: boolean;
    place: Place;
    onMove: (by: -1 | 1) => void;
    onPatch: (patch: QuestStatusPatch | null) => void;
}) {
    const { onPatch, status } = props;
    const words = t().quests.view;
    const category = t().quests.category({ category: status.category });
    const kept = props.only ? words.onlyStatus({ category }) : undefined;
    return (
        <SettingRow
            detail={category}
            editor={
                <SettingEditor>
                    <NameField
                        label={words.label}
                        onCommit={(label) => onPatch({ label })}
                        value={status.label}
                    />
                    <Select
                        disabled={props.only}
                        fullWidth
                        label={words.category}
                        onValueChange={(value) => {
                            const chosen = categoryOf(value);
                            if (chosen) onPatch({ category: chosen });
                        }}
                        options={categoryOptions()}
                        size="small"
                        value={status.category}
                    />
                    {kept ? <p className="happy-quest-settings__kept">{kept}</p> : null}
                    <ToneChoice
                        label={words.tone}
                        onChange={(tone) => onPatch({ tone })}
                        tone={status.tone}
                    />
                    <Inherit onReset={() => onPatch(null)} own={props.own} />
                </SettingEditor>
            }
            enabled={status.enabled}
            label={status.label}
            mark={<QuestStatusGlyph category={status.category} tone={status.tone} />}
            kept={kept}
            onEnabledChange={props.only ? undefined : (enabled) => onPatch({ enabled })}
            onMove={props.onMove}
            own={props.own}
            place={props.place}
        />
    );
}

function QuestStatusMaker(props: {
    onMake: (status: Pick<QuestStatusView, "label" | "category" | "tone">) => void;
}) {
    const [label, setLabel] = useState("");
    const [category, setCategory] = useState<QuestStatusCategory>("active");
    const [tone, setTone] = useState<QuestTone>("info");
    const words = t().quests.view;
    const make = (): void => {
        if (label.trim() !== "") props.onMake({ label: label.trim(), category, tone });
    };
    return (
        <SettingEditor>
            <TextField
                autoFocus
                fullWidth
                label={words.label}
                onSubmit={make}
                onValueChange={setLabel}
                size="small"
                value={label}
            />
            <Select
                fullWidth
                label={words.category}
                onValueChange={(value) => setCategory(categoryOf(value) ?? category)}
                options={categoryOptions()}
                size="small"
                value={category}
            />
            <ToneChoice label={words.tone} onChange={setTone} tone={tone} />
            <Button disabled={label.trim() === ""} fullWidth onClick={make} size="small">
                {words.addStatus}
            </Button>
        </SettingEditor>
    );
}

function QuestTeamWorkflow(props: {
    page: QuestWorkflowPage;
    onChange: (itemId: string | null) => void;
}) {
    const { page } = props;
    const words = t().quests.workflow;
    return (
        <section aria-label={words.teamPage} className="happy-quest-settings__section">
            <header className="happy-quest-settings__head">
                <h3 className="happy-quest-settings__heading">{words.teamPage}</h3>
            </header>
            <p className="happy-quest-settings__about">{words.teamDescription}</p>
            <div className="happy-quest-settings__page">
                <Icon name="book" size={16} />
                {page.title && page.onOpen ? (
                    <button className="happy-quest-link" onClick={page.onOpen} type="button">
                        {page.title}
                    </button>
                ) : (
                    <span className="happy-quest-settings__page-none">
                        {page.title === undefined ? t().common.state.loading : words.noTeamPage}
                    </span>
                )}
                <PopoverButton
                    className="happy-quest-settings__page-pick"
                    label={words.teamPage}
                    trigger={(open) => (
                        <Button {...open} size="small" variant="secondary">
                            {words.choosePage}
                        </Button>
                    )}
                    width={320}
                >
                    {(close) =>
                        page.picker({
                            onPick: (itemId) => {
                                props.onChange(itemId);
                                close();
                            },
                        })
                    }
                </PopoverButton>
                {page.title === null ? null : (
                    <Button onClick={() => props.onChange(null)} size="small" variant="ghost">
                        {words.noTeamPage}
                    </Button>
                )}
            </div>
        </section>
    );
}
