import {
    QUEST_PREDICATE_ASSIGNEE,
    QUEST_PREDICATE_BLOCKED_ON,
    QUEST_PREDICATE_BLOCKED_REASON,
    QUEST_PREDICATE_OWNER,
    QUEST_PREDICATE_STATUS,
    questFieldList,
    type QuestChange,
    type QuestFieldView,
    type QuestNodeChange,
    type QuestView,
} from "happy-desktop-state";
import { formatList, t } from "happy-desktop-i18n";
import { questFieldScalarText } from "./questFieldValues";
import type { QuestHost } from "./questPresentation";

/** Whether an edit says something about a field. */
export function questChangeHas(change: QuestNodeChange, field: QuestFieldView): boolean {
    switch (field.predicate) {
        case QUEST_PREDICATE_STATUS:
            return change.status !== undefined;
        case QUEST_PREDICATE_ASSIGNEE:
            return change.assignees !== undefined;
        case QUEST_PREDICATE_OWNER:
            return change.ownerUserId !== undefined;
        case QUEST_PREDICATE_BLOCKED_ON:
            return change.blockedOn !== undefined;
        case QUEST_PREDICATE_BLOCKED_REASON:
            return change.blockedReason !== undefined;
        default:
            return change.fields !== undefined && field.predicate in change.fields;
    }
}

/** An edit that leaves a field as it is. Whom a status waits for goes with the status. */
export function questChangeWithout(
    change: QuestNodeChange,
    field: QuestFieldView,
): QuestNodeChange {
    const drop = (...keys: readonly (keyof QuestNodeChange)[]): QuestNodeChange =>
        Object.fromEntries(
            Object.entries(change).filter(([key]) => !keys.includes(key as keyof QuestNodeChange)),
        );
    switch (field.predicate) {
        case QUEST_PREDICATE_STATUS:
            return drop("status", "blockedOn", "blockedReason");
        case QUEST_PREDICATE_ASSIGNEE:
            return drop("assignees");
        case QUEST_PREDICATE_OWNER:
            return drop("ownerUserId");
        case QUEST_PREDICATE_BLOCKED_ON:
            return drop("blockedOn");
        case QUEST_PREDICATE_BLOCKED_REASON:
            return drop("blockedReason");
        default: {
            const fields = Object.fromEntries(
                Object.entries(change.fields ?? {}).filter(([name]) => name !== field.predicate),
            );
            return Object.keys(fields).length === 0 ? drop("fields") : { ...change, fields };
        }
    }
}

/** A field change as an update tells it: "Status: To do → In progress". */
export function questChangeText(
    host: QuestHost,
    change: QuestChange,
    view: QuestView[keyof QuestView],
): string {
    const words = t().quests.feed;
    const field = view.fields.find((one) => one.predicate === change.predicate) ?? {
        component: "text" as const,
        valueType: "text" as const,
    };
    const text = (value: QuestChange["from"], label: string | undefined): string | undefined => {
        if (label !== undefined) return label;
        const values = questFieldList(value);
        return values.length === 0
            ? undefined
            : formatList(
                  values.map((one) => questFieldScalarText(host, field, one)),
                  { type: "unit" },
              );
    };
    const from = text(change.from, change.fromLabel);
    const to = text(change.to, change.toLabel);
    const { label } = change;
    if (to === undefined) return words.cleared({ label });
    return from === undefined ? words.set({ label, to }) : words.changed({ label, from, to });
}
