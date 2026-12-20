import { useRef, useState, type CSSProperties } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { compareText } from "happy-desktop-i18n";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryValue,
} from "happy-desktop-state";
import { Icon } from "../../Icon";
import { ScrollArea } from "../../Scrollbar";
import {
    memoryDateText,
    memoryEntityLabel,
    memoryValueText,
    type MemoryColumn,
    type MemoryModel,
} from "./memoryPresentation";

export interface MemoryTableLabels {
    readonly table: string;
    readonly name: string;
    readonly classes: string;
    readonly updated: string;
    readonly required: string;
    readonly undeclared: string;
    readonly disabled: string;
    readonly none: string;
    readonly yes: string;
    readonly no: string;
    readonly more: (count: number) => string;
}

export interface MemoryTableProps {
    readonly model: MemoryModel;
    /** The records it lists, already filtered. */
    readonly records: readonly HappyAgentMemoryEntity[];
    /** Its columns; `null` for the table of every class, which shows each record's classes. */
    readonly columns: readonly MemoryColumn[] | null;
    readonly selectedId: string | null;
    readonly onEntitySelect: (id: HappyAgentMemoryEntityId) => void;
    readonly labels: MemoryTableLabels;
    readonly className?: string;
    readonly style?: CSSProperties;
}

/** The column a table is sorted by: its name, when it was updated, or a field. */
type MemorySort = { readonly by: "name" | "updated" | string; readonly descending: boolean };

const ROW_HEIGHT = 40;
const NAME_WIDTH = 240;
const CLASSES_WIDTH = 200;
const UPDATED_WIDTH = 128;
const LINKS_SHOWN = 2;

const WIDTH: Record<HappyAgentMemoryValue["kind"], number> = {
    text: 208,
    number: 104,
    boolean: 96,
    timestamp: 128,
    json: 208,
    entity: 200,
};

/** A link to another record: its hue's dot and its name; it selects that record. */
function MemoryEntityChip(props: {
    readonly model: MemoryModel;
    readonly id: HappyAgentMemoryEntityId;
    readonly onSelect: (id: HappyAgentMemoryEntityId) => void;
}) {
    const entity = props.model.entities.get(props.id);
    const label = memoryEntityLabel(entity, props.id);
    return (
        <button
            className="happy-memory-chip"
            data-happy-desktop-ui="memory-entity-chip"
            data-tone={props.model.toneOf(props.id)}
            onClick={(event) => {
                // The chip selects what it names, not the row it sits in.
                event.stopPropagation();
                props.onSelect(props.id);
            }}
            title={label}
            type="button"
        >
            <span aria-hidden="true" className="happy-memory-chip__dot" />
            <span className="happy-memory-chip__label">{label}</span>
        </button>
    );
}

function sortValue(
    model: MemoryModel,
    record: HappyAgentMemoryEntity,
    by: string,
): string | number | null {
    if (by === "name") return memoryEntityLabel(record, record.id).toLocaleLowerCase();
    if (by === "updated") return record.updatedAt;
    const first = model.values.get(record.id)?.get(by as never)?.[0]?.value;
    if (!first) return null;
    switch (first.kind) {
        case "number":
            return first.number;
        case "timestamp":
            return first.at;
        case "boolean":
            return first.boolean ? 1 : 0;
        default:
            return memoryValueText(first, (id) =>
                memoryEntityLabel(model.entities.get(id), id),
            ).toLocaleLowerCase();
    }
}

/**
 * MemoryTable — one class's records as rows, its fields as columns: the name
 * leads and stays while the table scrolls sideways, links read as chips that
 * select the record they name, and the header sorts. Without a class it lists
 * every record with its classes. Rows are drawn only while on screen, so a
 * class of thousands scrolls as lightly as one of ten.
 */
export function MemoryTable(props: MemoryTableProps) {
    const viewport = useRef<HTMLDivElement | null>(null);
    const [sort, sortSet] = useState<MemorySort>({ by: "name", descending: false });
    const { model, labels } = props;
    const columns = props.columns ?? [];
    const rows = [...props.records].sort((left, right) => {
        const a = sortValue(model, left, sort.by);
        const b = sortValue(model, right, sort.by);
        // Records without a value go last, whichever way the column is sorted.
        if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
        const order =
            typeof a === "number" && typeof b === "number"
                ? a - b
                : compareText(String(a), String(b), { numeric: true });
        return (sort.descending ? -order : order) || compareText(left.id, right.id);
    });
    const width =
        NAME_WIDTH +
        (props.columns === null ? CLASSES_WIDTH : 0) +
        columns.reduce((sum, column) => sum + WIDTH[column.kind], 0) +
        UPDATED_WIDTH;

    // TanStack Virtual deliberately owns mutable measurement functions. Keep
    // this leaf outside compiler memoization, as FileTree does.
    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: rows.length,
        estimateSize: () => ROW_HEIGHT,
        getItemKey: (index) => rows[index]?.id ?? index,
        getScrollElement: () => viewport.current,
        initialRect: { width: 0, height: 480 },
        // The header row is sticky above the rows, inside the same scrollport.
        scrollMargin: ROW_HEIGHT,
        overscan: 8,
        useFlushSync: false,
    });

    const header = (
        by: string,
        label: string,
        cellWidth: number,
        title?: string,
        undeclared?: boolean,
    ) => {
        const sorted = sort.by === by;
        return (
            <div
                aria-sort={sorted ? (sort.descending ? "descending" : "ascending") : "none"}
                className="happy-memory-table__cell happy-memory-table__heading"
                data-column={by === "name" ? "name" : undefined}
                data-undeclared={undeclared ? "" : undefined}
                key={by}
                role="columnheader"
                style={{ width: cellWidth }}
                title={title}
            >
                <button
                    className="happy-memory-table__sort"
                    onClick={() =>
                        sortSet((current) =>
                            current.by === by
                                ? { by, descending: !current.descending }
                                : { by, descending: by === "updated" },
                        )
                    }
                    type="button"
                >
                    <span className="happy-memory-table__heading-label">{label}</span>
                    <span aria-hidden="true" className="happy-memory-table__sort-mark">
                        {sorted ? (
                            <Icon
                                name={sort.descending ? "chevron-down" : "chevron-up"}
                                size={12}
                            />
                        ) : null}
                    </span>
                </button>
            </div>
        );
    };

    const values = (assertions: readonly HappyAgentMemoryAssertion[] | undefined) => {
        if (!assertions || assertions.length === 0)
            return <span className="happy-memory-table__none">{labels.none}</span>;
        const links = assertions.flatMap((assertion) =>
            assertion.value.kind === "entity" ? [assertion.value.entityId] : [],
        );
        if (links.length > 0)
            return (
                <span className="happy-memory-table__chips">
                    {links.slice(0, LINKS_SHOWN).map((id) => (
                        <MemoryEntityChip
                            id={id}
                            key={id}
                            model={model}
                            onSelect={props.onEntitySelect}
                        />
                    ))}
                    {links.length > LINKS_SHOWN ? (
                        <span className="happy-memory-table__more">
                            {labels.more(links.length - LINKS_SHOWN)}
                        </span>
                    ) : null}
                </span>
            );
        const first = assertions[0]?.value;
        if (first?.kind === "boolean")
            return first.boolean ? (
                <span className="happy-memory-table__flag" title={labels.yes}>
                    <Icon aria-label={labels.yes} name="check" size={14} />
                </span>
            ) : (
                <span className="happy-memory-table__none">{labels.no}</span>
            );
        const text = assertions
            .map((assertion) =>
                memoryValueText(assertion.value, (id) =>
                    memoryEntityLabel(model.entities.get(id), id),
                ),
            )
            .join(", ");
        return (
            <span className="happy-memory-table__text" data-kind={first?.kind} title={text}>
                {text}
            </span>
        );
    };

    return (
        <ScrollArea
            axes="both"
            className={["happy-memory-table", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="memory-table"
            style={props.style}
            viewportClassName="happy-memory-table__viewport"
            viewportRef={viewport}
        >
            <div
                aria-label={labels.table}
                aria-rowcount={rows.length + 1}
                className="happy-memory-table__grid"
                role="table"
                style={{ width }}
            >
                <div className="happy-memory-table__head" role="rowgroup">
                    <div className="happy-memory-table__row" role="row" style={{ width }}>
                        {header("name", labels.name, NAME_WIDTH)}
                        {props.columns === null ? (
                            <div
                                className="happy-memory-table__cell happy-memory-table__heading"
                                role="columnheader"
                                style={{ width: CLASSES_WIDTH }}
                            >
                                <span className="happy-memory-table__heading-label">
                                    {labels.classes}
                                </span>
                            </div>
                        ) : null}
                        {columns.map((column) =>
                            header(
                                column.predicateId,
                                column.label,
                                WIDTH[column.kind],
                                [
                                    column.description,
                                    column.required ? labels.required : "",
                                    column.declared ? "" : labels.undeclared,
                                ]
                                    .filter(Boolean)
                                    .join("\n") || undefined,
                                !column.declared,
                            ),
                        )}
                        {header("updated", labels.updated, UPDATED_WIDTH)}
                    </div>
                </div>
                <div
                    className="happy-memory-table__body"
                    role="rowgroup"
                    style={{ height: virtualizer.getTotalSize() }}
                >
                    {virtualizer.getVirtualItems().map((item) => {
                        const record = rows[item.index];
                        if (!record) return null;
                        const fields = model.values.get(record.id);
                        const label = memoryEntityLabel(record, record.id);
                        return (
                            <div
                                aria-rowindex={item.index + 2}
                                aria-selected={record.id === props.selectedId}
                                className="happy-memory-table__row"
                                data-disabled={record.disabled ? "" : undefined}
                                data-entity-id={record.id}
                                data-selected={record.id === props.selectedId ? "" : undefined}
                                key={item.key}
                                onClick={() => props.onEntitySelect(record.id)}
                                onKeyDown={(event) => {
                                    if (event.target !== event.currentTarget) return;
                                    if (event.key !== "Enter" && event.key !== " ") return;
                                    event.preventDefault();
                                    props.onEntitySelect(record.id);
                                }}
                                role="row"
                                tabIndex={-1}
                                style={{
                                    width,
                                    transform: `translateY(${String(item.start - ROW_HEIGHT)}px)`,
                                }}
                            >
                                <div
                                    className="happy-memory-table__cell"
                                    data-column="name"
                                    role="cell"
                                    style={{ width: NAME_WIDTH }}
                                >
                                    <button
                                        className="happy-memory-table__name"
                                        data-tone={model.classTone(record.classIds[0] ?? null)}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            props.onEntitySelect(record.id);
                                        }}
                                        title={label}
                                        type="button"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="happy-memory-table__dot"
                                        />
                                        <span className="happy-memory-table__name-label">
                                            {label}
                                        </span>
                                    </button>
                                    {record.disabled ? (
                                        <span className="happy-memory-table__tag">
                                            {labels.disabled}
                                        </span>
                                    ) : null}
                                </div>
                                {props.columns === null ? (
                                    <div
                                        className="happy-memory-table__cell"
                                        role="cell"
                                        style={{ width: CLASSES_WIDTH }}
                                    >
                                        {record.types.length > 0 ? (
                                            <span
                                                className="happy-memory-table__text"
                                                title={record.types.join(", ")}
                                            >
                                                {record.types.join(", ")}
                                            </span>
                                        ) : (
                                            <span className="happy-memory-table__none">
                                                {labels.none}
                                            </span>
                                        )}
                                    </div>
                                ) : null}
                                {columns.map((column) => (
                                    <div
                                        className="happy-memory-table__cell"
                                        data-kind={column.kind}
                                        key={column.predicateId}
                                        role="cell"
                                        style={{ width: WIDTH[column.kind] }}
                                    >
                                        {values(fields?.get(column.predicateId))}
                                    </div>
                                ))}
                                <div
                                    className="happy-memory-table__cell"
                                    data-kind="timestamp"
                                    role="cell"
                                    style={{ width: UPDATED_WIDTH }}
                                >
                                    <span className="happy-memory-table__text">
                                        {memoryDateText(record.updatedAt)}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </ScrollArea>
    );
}
