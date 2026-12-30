import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Icon, type IconName } from "../../Icon";
import { SearchField } from "../../TitleBar";
import { QuestChoice, QuestChoices } from "./QuestFields";

export interface QuestFindItem {
    readonly id: string;
    readonly label: string;
    readonly detail?: string;
    readonly icon?: IconName;
}

/** The most rows drawn at once: past it, words narrow the list faster than scrolling does. */
const SHOWN_MOST = 60;

/**
 * QuestFindList — a list to pick from by name, under a field that narrows it:
 * the team's artifacts, memory's records and fields, handbook pages. It opens
 * in a PopoverButton's card.
 */
export function QuestFindList(props: {
    label: string;
    placeholder: string;
    items: readonly QuestFindItem[];
    /** Those chosen already, which are ticked. */
    chosen?: readonly string[];
    /** More than one may be chosen, so the list stays open. */
    many?: boolean;
    loading?: boolean;
    error?: string;
    noneLabel: string;
    /** Said where the words typed find nothing; `noneLabel` when absent. */
    foundNone?: (query: string) => string;
    /** Asked for as the words change, where the owner finds more of them than it holds. */
    onQuery?: (query: string) => void;
    onChoose: (item: QuestFindItem) => void;
}) {
    const [query, setQuery] = useState("");
    const needle = query.trim().toLowerCase();
    const found = props.items.filter(
        (item) =>
            item.label.toLowerCase().includes(needle) ||
            (item.detail?.toLowerCase().includes(needle) ?? false),
    );
    return (
        <div className="happy-quest-editor" data-happy-desktop-ui="quest-find">
            <div className="happy-quest-editor__search">
                <SearchField
                    onChange={(text) => {
                        setQuery(text);
                        props.onQuery?.(text);
                    }}
                    placeholder={props.placeholder}
                    shortcutHint={false}
                    value={query}
                />
            </div>
            {found.length === 0 ? (
                <p className="happy-quest-editor__none">
                    {props.error ??
                        (props.loading
                            ? t().common.state.loading
                            : needle !== "" && props.foundNone
                              ? props.foundNone(query.trim())
                              : props.noneLabel)}
                </p>
            ) : (
                <QuestChoices label={props.label}>
                    {found.slice(0, SHOWN_MOST).map((item) => (
                        <QuestChoice
                            {...(props.chosen ? { checked: props.chosen.includes(item.id) } : {})}
                            {...(item.detail === undefined ? {} : { detail: item.detail })}
                            key={item.id}
                            label={item.label}
                            many={props.many === true}
                            {...(item.icon ? { mark: <Icon name={item.icon} size={14} /> } : {})}
                            onChoose={() => props.onChoose(item)}
                        />
                    ))}
                </QuestChoices>
            )}
        </div>
    );
}
