import {
    QUEST_PREDICATE_ASSIGNEE,
    QUEST_PREDICATE_BLOCKED_ON,
    QUEST_PREDICATE_BLOCKED_REASON,
    QUEST_PREDICATE_OWNER,
    QUEST_PREDICATE_STATUS,
    type QuestActorRef,
    type QuestFieldLink,
    type QuestFieldScalar,
    type QuestFieldValue,
    type QuestFieldView,
    type QuestNode,
    type QuestNodeChange,
} from "happy-desktop-state";
import { formatList, formatNumber, formatPercent, t } from "happy-desktop-i18n";
import { localDayStart, localLaneDate, localShortDate } from "../../localTime";
import { questPeopleNames, questPersonName, type QuestHost } from "./questPresentation";

/*
 * How a node's fields read and change, whatever they are called: a field is
 * known by its component and its value's type, both from the resolved view.
 * The few that are properties of a node rather than entries of its `fields`
 * are told apart here alone.
 */

const HOUR_MS = 3_600_000;

/** Whether a field names people or agents, which are drawn and picked by face. */
export const questFieldOfPeople = (field: QuestFieldView): boolean =>
    field.component === "people" ||
    field.predicate === QUEST_PREDICATE_ASSIGNEE ||
    field.predicate === QUEST_PREDICATE_OWNER ||
    field.predicate === QUEST_PREDICATE_BLOCKED_ON;

/** Whether a field takes one person rather than several. */
export const questFieldOfOne = (field: QuestFieldView): boolean =>
    field.predicate === QUEST_PREDICATE_OWNER ||
    (!field.many &&
        field.predicate !== QUEST_PREDICATE_ASSIGNEE &&
        field.predicate !== QUEST_PREDICATE_BLOCKED_ON);

export const questFieldList = (
    value: QuestFieldValue | null | undefined,
): readonly QuestFieldScalar[] =>
    value === null || value === undefined
        ? []
        : Array.isArray(value)
          ? (value as readonly QuestFieldScalar[])
          : [value as QuestFieldScalar];

const isLink = (value: QuestFieldScalar): value is QuestFieldLink =>
    typeof value === "object" && "id" in value;

const linkActor = (link: QuestFieldLink): QuestActorRef | undefined =>
    link.baseId === null
        ? undefined
        : link.baseType === "user"
          ? { kind: "user", id: link.baseId }
          : link.baseType === "session"
            ? { kind: "agent", id: link.baseId }
            : undefined;

/** Who a field of people names on a node. */
export function questFieldActors(node: QuestNode, field: QuestFieldView): readonly QuestActorRef[] {
    switch (field.predicate) {
        case QUEST_PREDICATE_ASSIGNEE:
            return node.assignees;
        case QUEST_PREDICATE_OWNER:
            return node.ownerUserId === null ? [] : [{ kind: "user", id: node.ownerUserId }];
        case QUEST_PREDICATE_BLOCKED_ON:
            return node.blockedOn.map((id) => ({ kind: "user", id }));
        default:
            return questFieldList(node.fields[field.predicate]).flatMap((value) => {
                const actor = isLink(value) ? linkActor(value) : undefined;
                return actor ? [actor] : [];
            });
    }
}

/** A field's own value on a node; the reason it is blocked is a property of its own. */
export const questFieldValueOf = (
    node: QuestNode,
    field: QuestFieldView,
): QuestFieldValue | undefined =>
    field.predicate === QUEST_PREDICATE_BLOCKED_REASON
        ? (node.blockedReason ?? undefined)
        : node.fields[field.predicate];

export function questFieldEmpty(node: QuestNode, field: QuestFieldView): boolean {
    if (field.predicate === QUEST_PREDICATE_STATUS) return false;
    return questFieldOfPeople(field)
        ? questFieldActors(node, field).length === 0
        : questFieldList(questFieldValueOf(node, field)).length === 0;
}

/** The change that gives a field of people these. */
export function questFieldActorsChange(
    field: QuestFieldView,
    actors: readonly QuestActorRef[],
    host: QuestHost,
): QuestNodeChange {
    switch (field.predicate) {
        case QUEST_PREDICATE_ASSIGNEE:
            return { assignees: actors };
        case QUEST_PREDICATE_OWNER:
            return { ownerUserId: actors[0]?.id ?? null };
        case QUEST_PREDICATE_BLOCKED_ON:
            return { blockedOn: actors.map((actor) => actor.id) };
        default: {
            const links = actors.map(
                (actor): QuestFieldLink => ({
                    id: `${actor.kind === "user" ? "user" : "session"}:${actor.id}`,
                    name:
                        actor.kind === "user"
                            ? questPersonName(host, actor.id)
                            : (host.agentName(actor.id) ?? null),
                    baseType: actor.kind === "user" ? "user" : "session",
                    baseId: actor.id,
                }),
            );
            return questFieldValueChange(field, field.many ? links : (links[0] ?? null));
        }
    }
}

/** The change that gives a field this value; `null` clears it. */
export const questFieldValueChange = (
    field: QuestFieldView,
    value: QuestFieldValue | null,
): QuestNodeChange =>
    field.predicate === QUEST_PREDICATE_BLOCKED_REASON
        ? { blockedReason: typeof value === "string" && value !== "" ? value : null }
        : {
              fields: {
                  [field.predicate]: Array.isArray(value) && value.length === 0 ? null : value,
              },
          };

/** One value in words, as its component reads it; `row` for a list's narrow lane. */
export function questFieldScalarText(
    host: QuestHost,
    field: Pick<QuestFieldView, "component" | "options" | "valueType">,
    value: QuestFieldScalar,
    place: "row" | "detail" = "detail",
): string {
    const option = field.options?.find((choice) => choice.value === String(value));
    if (option) return option.label;
    if (typeof value === "boolean") return value ? t().quests.field.yes : t().quests.field.no;
    if (typeof value === "number") {
        if (field.component === "date" || field.valueType === "timestamp")
            return (place === "row" ? localLaneDate : localShortDate)(value, host.now, host.zone);
        return field.component === "progress" ? formatPercent(value) : formatNumber(value);
    }
    if (typeof value === "string") return value;
    if ("json" in value) return value.json;
    const actor = linkActor(value);
    return actor?.kind === "user"
        ? questPersonName(host, actor.id)
        : (value.name ?? t().quests.field.unnamed);
}

/** A field's whole value in words; empty when it has none. */
export function questFieldText(
    host: QuestHost,
    node: QuestNode,
    field: QuestFieldView,
    place: "row" | "detail" = "detail",
): string {
    if (questFieldOfPeople(field)) {
        const actors = questFieldActors(node, field);
        return actors.every((actor) => actor.kind === "user")
            ? questPeopleNames(
                  host,
                  actors.map((actor) => actor.id),
              )
            : formatList(actors.map((actor) => questActorName(host, node, actor)));
    }
    return formatList(
        questFieldList(questFieldValueOf(node, field)).map((value) =>
            questFieldScalarText(host, field, value, place),
        ),
        { type: "unit" },
    );
}

/** Someone a field names: an agent at work on the node may be known only from there. */
export function questActorName(host: QuestHost, node: QuestNode, actor: QuestActorRef): string {
    if (actor.kind === "user") return questPersonName(host, actor.id);
    const working = node.workers.find(
        (worker) => worker.kind === "agent" && worker.agentId === actor.id,
    );
    return (
        host.agentName(actor.id) ??
        (working?.kind === "agent" ? working.title : t().quests.workers.agent)
    );
}

/** A moment's local day as a date field takes it, `YYYY-MM-DD`. */
export function questDateText(at: number): string {
    const day = new Date(at);
    return [
        String(day.getFullYear()).padStart(4, "0"),
        String(day.getMonth() + 1).padStart(2, "0"),
        String(day.getDate()).padStart(2, "0"),
    ].join("-");
}

/**
 * The moment a chosen day is kept as: its local noon, which is the same day
 * for nearly everyone who reads it. Nothing for a year still being typed.
 */
export function questDateParse(text: string): number | undefined {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(text);
    if (!match || Number(match[1]) < 1900) return undefined;
    const at = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12).getTime();
    return Number.isNaN(at) ? undefined : localDayStart(at) + 12 * HOUR_MS;
}

export type QuestFieldParsed =
    | { readonly kind: "value"; readonly value: QuestFieldValue | null }
    | { readonly kind: "invalid" };

const numberParse = (text: string): number | undefined => {
    // A number is typed as people write one: grouped, or with a decimal comma.
    const plain = text.replace(/[\s'’_%]/gu, "").replace(/,(?=\d{3}(\D|$))/gu, "");
    const value = Number(plain.replace(",", "."));
    return plain === "" || !Number.isFinite(value) ? undefined : value;
};

/** What a field's text means, one value a line where it holds several. */
export function questFieldParse(field: QuestFieldView, text: string): QuestFieldParsed {
    const lines = (field.many ? text.split("\n") : [text])
        .map((line) => line.trim())
        .filter(Boolean);
    if (lines.length === 0) return { kind: "value", value: null };
    if (field.valueType !== "number")
        return { kind: "value", value: field.many ? lines : (lines[0] ?? null) };
    const numbers = lines.map(numberParse);
    if (numbers.some((value) => value === undefined)) return { kind: "invalid" };
    const values = (numbers as readonly number[]).map((value) =>
        // A share is written as a percent and kept between 0 and 1.
        field.component === "progress" ? Math.min(1, Math.max(0, value / 100)) : value,
    );
    return { kind: "value", value: field.many ? values : (values[0] ?? null) };
}

/** A field's value as the text its editor starts from. */
export const questFieldEditText = (node: QuestNode, field: QuestFieldView): string =>
    questFieldList(questFieldValueOf(node, field))
        .map((value) =>
            typeof value === "number" && field.component === "progress"
                ? String(Math.round(value * 100))
                : typeof value === "object"
                  ? ""
                  : String(value),
        )
        .join("\n");
