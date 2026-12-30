import type { HappyMessagingPerson } from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { SearchField } from "../../TitleBar";
import { initialsOf } from "../surfaces/surfacePresentation";
import { t } from "happy-desktop-i18n";

/** Someone in the list who has it already: checked for good, with a word on it. */
export interface HappyMessagingPersonStanding {
    /** What they are to it, such as "Owner". */
    readonly note: string;
    /** They are being taken out. */
    readonly removing?: boolean;
    /** Takes them out. Absent, they stay. */
    readonly onRemove?: () => void;
}

export interface HappyMessagingPeoplePickerProps {
    /** Who may be picked, in the order to list them. */
    readonly people: readonly HappyMessagingPerson[];
    readonly query: string;
    readonly selected: readonly string[];
    /** Whether more may be picked; a full pick still lets one be taken out. */
    readonly full?: boolean;
    readonly disabled?: boolean;
    /** Who has it already, by user ID, among the people; none of them can be picked. */
    readonly standing?: ReadonlyMap<string, HappyMessagingPersonStanding>;
    /** What the list says when there is nobody to pick at all. */
    readonly none: string;
    onQueryChange: (value: string) => void;
    onToggle: (userId: string) => void;
}

/** Whether a person answers a typed query, by any part of their name. */
export function happyMessagingPersonMatches(person: HappyMessagingPerson, query: string): boolean {
    const needle = query.trim().toLowerCase();
    return needle === "" || person.name.toLowerCase().includes(needle);
}

/**
 * Picks people on the server for a channel or a direct message: a search
 * field over a list of faces and names, each picked with a checkbox. The
 * whole row picks; the checkbox keeps the keyboard.
 */
export function HappyMessagingPeoplePicker(props: HappyMessagingPeoplePickerProps) {
    const shown = props.people.filter((person) => happyMessagingPersonMatches(person, props.query));
    return (
        <div className="happy-messaging-picker" data-happy-desktop-ui="messaging-picker">
            <div className="happy-messaging-picker__search">
                <SearchField
                    onChange={props.onQueryChange}
                    placeholder={t().surfaces.messaging.picker.search}
                    shortcutHint={false}
                    value={props.query}
                />
            </div>
            {shown.length === 0 ? (
                <div className="happy-messaging-picker__none">
                    {props.people.length === 0
                        ? props.none
                        : t().surfaces.messaging.picker.noMatch({ query: props.query.trim() })}
                </div>
            ) : (
                <div className="happy-messaging-picker__rows">
                    {shown.map((person) => {
                        const standing = props.standing?.get(person.id);
                        const picked = props.selected.includes(person.id);
                        const locked =
                            standing !== undefined ||
                            props.disabled === true ||
                            (props.full === true && !picked);
                        return (
                            <div
                                className="happy-messaging-picker__row"
                                data-happy-desktop-ui="messaging-picker-row"
                                data-picked={picked ? "" : undefined}
                                data-standing={standing ? "" : undefined}
                                key={person.id}
                            >
                                <Checkbox
                                    aria-label={person.name}
                                    checked={picked || standing !== undefined}
                                    disabled={locked}
                                    onChange={() => props.onToggle(person.id)}
                                />
                                <button
                                    className="happy-messaging-picker__label"
                                    disabled={locked}
                                    onClick={() => props.onToggle(person.id)}
                                    tabIndex={-1}
                                    type="button"
                                >
                                    <Avatar
                                        initials={initialsOf(person.name)}
                                        placeholderSeed={person.id}
                                        size="sm"
                                        {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                                    />
                                    <span className="happy-messaging-picker__name">
                                        {person.name}
                                    </span>
                                    {standing ? (
                                        <span className="happy-messaging-picker__standing">
                                            {standing.note}
                                        </span>
                                    ) : null}
                                </button>
                                {standing?.onRemove ? (
                                    <Button
                                        aria-label={t().content.shares.removePerson({
                                            name: person.name,
                                        })}
                                        loading={standing.removing === true}
                                        onClick={standing.onRemove}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {t().common.action.remove}
                                    </Button>
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
