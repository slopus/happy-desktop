import { questValuesEdited, type QuestFieldScalar, type QuestFieldView } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../../Icon";
import { TextField } from "../../TextField";
import { questFieldOfDates, questScalarParse, questScalarText } from "./questFieldValues";

/** A day, picked or typed in the platform's own control. */
export function QuestDateInput(props: {
    label: string;
    /** `YYYY-MM-DD`, or nothing. */
    text: string;
    onChange: (text: string) => void;
    onSubmit: () => void;
}) {
    return (
        <span className="happy-quest-date">
            <input
                aria-label={props.label}
                className="happy-quest-date__input"
                defaultValue={props.text}
                onChange={(event) => props.onChange(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") props.onSubmit();
                }}
                type="date"
            />
        </span>
    );
}

/** One value being written; `origin` is the value it is of, absent for one being added. */
interface ValueDraft {
    readonly key: number;
    readonly text: string;
    readonly origin?: QuestFieldScalar;
}

/** The drafts, with an empty one at the end to add another in. */
const draftsOpen = (drafts: readonly ValueDraft[]): readonly ValueDraft[] => {
    const last = drafts.at(-1);
    return last && last.origin === undefined && last.text === ""
        ? drafts
        : [...drafts, { key: Math.max(-1, ...drafts.map((draft) => draft.key)) + 1, text: "" }];
};

/**
 * QuestValuesEditor — the values of a field that holds several, each in a
 * control of its own: one is changed or removed and the rest stay as they are,
 * those somebody else adds meanwhile included. The last control is empty and
 * adds another. What is written is kept as its control is left, unless Escape
 * closes the editor.
 */
export function QuestValuesEditor(props: {
    field: QuestFieldView;
    /** The field's values now. */
    values: readonly QuestFieldScalar[];
    /** Null once none is left. */
    onChange: (values: readonly QuestFieldScalar[] | null) => void;
    close: () => void;
}) {
    const { close, field, values } = props;
    const words = t().quests;
    const dates = questFieldOfDates(field);
    const [drafts, setDrafts] = useState<readonly ValueDraft[]>(() =>
        draftsOpen(
            values.map((origin, key) => ({ key, origin, text: questScalarText(field, origin) })),
        ),
    );
    const settled = useRef(false);
    /** Gives the field what the drafts say, over what it holds now. */
    const commit = (next: readonly ValueDraft[], removed?: QuestFieldScalar): void => {
        if (settled.current) return;
        const parsed = next.map((draft) => ({
            draft,
            value: questScalarParse(field, draft.text, draft.origin),
        }));
        const all = questValuesEdited(values, [
            ...parsed.map(({ draft, value }) => ({
                ...(draft.origin === undefined ? {} : { before: draft.origin }),
                value,
            })),
            ...(removed === undefined ? [] : [{ before: removed, value: null }]),
        ]);
        setDrafts(
            draftsOpen(
                parsed.flatMap(({ draft, value }) =>
                    value === undefined
                        ? [draft]
                        : value === null
                          ? []
                          : [{ ...draft, origin: value }],
                ),
            ),
        );
        if (all) props.onChange(all.length === 0 ? null : all);
    };
    const textSet = (key: number, text: string): readonly ValueDraft[] => {
        const next = draftsOpen(
            drafts.map((draft) => (draft.key === key ? { ...draft, text } : draft)),
        );
        setDrafts(next);
        return next;
    };
    /** On to the next control, as Enter goes in a list; from the empty one, out. */
    const submit = (from: EventTarget | null, draft: ValueDraft): void => {
        if (draft.text.trim() === "" && draft.origin === undefined) {
            close();
            return;
        }
        const own = from instanceof HTMLElement ? from : null;
        const controls = own?.closest("ul")?.querySelectorAll<HTMLElement>("input, textarea");
        const at = controls && own ? [...controls].indexOf(own) : -1;
        controls?.[at + 1]?.focus();
    };
    return (
        <ul
            aria-label={field.label}
            className="happy-quest-values"
            data-escape-own=""
            onKeyDown={(event: KeyboardEvent) => {
                if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                event.stopPropagation();
                settled.current = true;
                close();
            }}
        >
            {drafts.map((draft, index) => {
                const blank = draft.origin === undefined && draft.text === "";
                const label = blank
                    ? words.field.value({ label: field.label, value: words.field.addValue })
                    : field.label;
                const invalid =
                    !dates && questScalarParse(field, draft.text, draft.origin) === undefined;
                return (
                    <li className="happy-quest-values__one" key={draft.key}>
                        <span className="happy-quest-values__control">
                            {dates ? (
                                <QuestDateInput
                                    label={label}
                                    onChange={(text) => {
                                        // A day half typed is no day, not one taken out.
                                        if (text !== "") commit(textSet(draft.key, text));
                                    }}
                                    onSubmit={() => submit(document.activeElement, draft)}
                                    text={draft.text}
                                />
                            ) : (
                                <TextField
                                    aria-label={label}
                                    autoFocus={index === 0}
                                    {...(invalid ? { error: words.field.invalidNumber } : {})}
                                    fullWidth
                                    multiline={
                                        field.component === "markdown" ||
                                        (typeof draft.origin === "string" &&
                                            draft.origin.includes("\n"))
                                    }
                                    onBlur={() => commit(drafts)}
                                    onSubmit={() => submit(document.activeElement, draft)}
                                    onValueChange={(text) => textSet(draft.key, text)}
                                    placeholder={blank ? words.field.addValue : undefined}
                                    size="small"
                                    value={draft.text}
                                />
                            )}
                        </span>
                        <button
                            aria-label={words.feed.remove({ name: draft.text || field.label })}
                            className="happy-quest-writer__remove"
                            data-unused={blank ? "" : undefined}
                            disabled={blank}
                            onClick={() =>
                                commit(
                                    drafts.filter((other) => other.key !== draft.key),
                                    draft.origin,
                                )
                            }
                            type="button"
                        >
                            <Icon name="close" size={12} />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
