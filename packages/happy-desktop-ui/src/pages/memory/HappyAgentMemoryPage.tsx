import { useState, type CSSProperties, type ReactNode } from "react";
import { formatNumber, t } from "happy-desktop-i18n";
import type {
    HappyAgentMemoryAvailability,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntityPhase,
    HappyAgentMemoryEntityView,
    HappyAgentMemoryGraph,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import type { HappyAgentActivityCardActions } from "../../HappyAgentActivityCard";
import { IconTile } from "../../IconTile";
import { ScrollArea } from "../../Scrollbar";
import { Spinner } from "../../Spinner";
import { SearchField } from "../../TitleBar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { MemoryEntityPanel } from "./MemoryEntityPanel";
import { MemoryGraph } from "./MemoryGraph";
import {
    memoryColumnsOf,
    memoryEntityLabel,
    memoryModelOf,
    memoryRecordMatches,
} from "./memoryPresentation";
import { MemoryTable } from "./MemoryTable";

/** How the page shows memory: as a drawing of its links, or as a table per class. */
export type HappyAgentMemoryPageView = "graph" | "table";

/** The selected entity's page, as its store holds it. */
export interface HappyAgentMemoryPageEntity {
    readonly phase: HappyAgentMemoryEntityPhase;
    readonly view: HappyAgentMemoryEntityView | null;
    readonly error: string | null;
}

export interface HappyAgentMemoryPageProps {
    readonly availability: HappyAgentMemoryAvailability;
    /** A memory policy's words, when it refused the reader. */
    readonly refusal: string | null;
    /** The last graph read; `null` until one is. */
    readonly graph: HappyAgentMemoryGraph | null;
    /** True until the graph has been read once. */
    readonly loading: boolean;
    /** Why the graph may be out of date; `null` while it is current. */
    readonly error: string | null;
    /** The entity the reader opened, such as one in the address. */
    readonly selectedId: HappyAgentMemoryEntityId | null;
    /** The selected entity's page; `null` while none is selected. */
    readonly entity: HappyAgentMemoryPageEntity | null;
    /** Opens an entity, or closes the one open with `null`. */
    readonly onEntitySelect: (id: HappyAgentMemoryEntityId | null) => void;
    /** What a card's buttons can do; without it they are drawn unavailable. */
    readonly actions?: HappyAgentActivityCardActions;
    /** The view it opens on; the reader switches from there. */
    readonly initialView?: HappyAgentMemoryPageView;
    /** The class it opens on, `null` for every class. */
    readonly initialClassId?: HappyAgentMemoryEntityId | null;
    readonly initialQuery?: string;
    /** Holds every loop on one frame, for fixtures and screenshots. */
    readonly still?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentMemoryPage — what the team's agents remember, read-only: a graph
 * of entities and their links, or a table of each class's records with its
 * fields as columns. A row of class chips (with counts) narrows either view
 * and doubles as the graph's legend; search narrows both. Opening an entity
 * puts its page beside the view: its card, its links both ways, its history.
 */
export function HappyAgentMemoryPage(props: HappyAgentMemoryPageProps) {
    const words = t().surfaces.memory;
    const [view, viewSet] = useState<HappyAgentMemoryPageView>(props.initialView ?? "graph");
    const [classId, classIdSet] = useState<HappyAgentMemoryEntityId | null>(
        props.initialClassId ?? null,
    );
    const [query, querySet] = useState(props.initialQuery ?? "");

    const model = props.graph ? memoryModelOf(props.graph) : null;
    // A class that left memory leaves the chips; the page falls back to every class.
    const chosen = model?.classes.find((entry) => entry.id === classId) ?? null;
    const searching = query.trim() !== "";
    const matching = model
        ? model.records.filter((record) => memoryRecordMatches(model, record, query))
        : [];
    const inClass = chosen
        ? matching.filter((record) => record.classIds.includes(chosen.id))
        : matching;
    const total = model?.records.length ?? 0;
    const selectedSummary =
        props.selectedId === null ? null : (props.graph?.entities.get(props.selectedId) ?? null);

    // The switch is for memory there is to show, or about to be.
    const viewable =
        props.availability !== "unsupported" &&
        props.availability !== "refused" &&
        !(model !== null && total === 0);
    const header = (
        <ArtifactHeader
            className="happy-memory__header"
            mark={<IconTile icon="memory" size="small" tone="indigo" />}
            subtitle={
                props.loading && !model
                    ? t().common.state.loading
                    : model
                      ? words.count({ count: total })
                      : undefined
            }
            title={words.title}
            {...(viewable
                ? {
                      views: {
                          label: words.views,
                          value: view,
                          segments: [
                              { value: "graph", label: words.graph, icon: "pipeline" },
                              { value: "table", label: words.table, icon: "list" },
                          ],
                          onChange: (value: string) => {
                              if (value === "graph" || value === "table") viewSet(value);
                          },
                      },
                  }
                : {})}
        />
    );

    const frame = (body: ReactNode) => (
        <div
            className={["happy-memory", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-memory"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {header}
            {body}
        </div>
    );

    if (props.availability === "unsupported")
        return frame(
            <EmptyState
                description={words.unsupportedDescription}
                icon="plugin"
                size="panel"
                title={words.unsupportedTitle}
            />,
        );
    if (props.availability === "refused")
        return frame(
            <EmptyState
                description={props.refusal ?? words.refusedDescription}
                icon="lock"
                size="panel"
                title={words.refusedTitle}
            />,
        );
    if (!model)
        return frame(
            props.error ? (
                <div className="happy-memory__banners">
                    <Banner title={words.stale} tone="danger">
                        {props.error}
                    </Banner>
                </div>
            ) : (
                <div className="happy-memory__waiting">
                    <Spinner
                        label={t().common.state.loading}
                        size={20}
                        {...(props.still ? { frame: 0 } : {})}
                    />
                </div>
            ),
        );
    if (total === 0)
        return frame(
            <EmptyState
                description={words.emptyDescription}
                icon="book"
                size="panel"
                title={words.emptyTitle}
            />,
        );

    const chip = (
        id: HappyAgentMemoryEntityId | null,
        label: string,
        count: number,
        description?: string,
    ) => {
        const selected = (chosen?.id ?? null) === id;
        return (
            <button
                aria-pressed={selected}
                className="happy-memory__class"
                data-empty={count === 0 ? "" : undefined}
                data-selected={selected ? "" : undefined}
                data-tone={id === null ? undefined : model.classTone(id)}
                key={id ?? "all"}
                onClick={() => classIdSet(id)}
                title={description || undefined}
                type="button"
            >
                {id === null ? null : (
                    <span aria-hidden="true" className="happy-memory__class-dot" />
                )}
                <span className="happy-memory__class-label">{label}</span>
                <span className="happy-memory__class-count">{formatNumber(count)}</span>
            </button>
        );
    };
    const countIn = (id: HappyAgentMemoryEntityId) =>
        searching
            ? matching.filter((record) => record.classIds.includes(id)).length
            : (model.classes.find((entry) => entry.id === id)?.count ?? 0);

    // The graph keeps every record in its place and lets the others recede;
    // the table lists only what matches.
    const focus = searching || chosen ? new Set<string>(inClass.map((record) => record.id)) : null;
    const select = (id: HappyAgentMemoryEntityId | null) => props.onEntitySelect(id);
    const noMatch = inClass.length === 0;

    return frame(
        <>
            <div className="happy-memory__toolbar">
                <div className="happy-memory__search">
                    <SearchField
                        onChange={querySet}
                        placeholder={words.search}
                        shortcutHint={false}
                        value={query}
                    />
                </div>
                <ScrollArea
                    aria-label={words.classes}
                    axes="horizontal"
                    className="happy-memory__classes"
                    role="toolbar"
                    viewportClassName="happy-memory__classes-viewport"
                >
                    <div className="happy-memory__classes-row">
                        {chip(null, words.all, searching ? matching.length : total)}
                        {model.classes.map((entry) =>
                            chip(entry.id, entry.name, countIn(entry.id), entry.description),
                        )}
                    </div>
                </ScrollArea>
            </div>
            {props.error || props.graph?.truncated ? (
                <div className="happy-memory__banners">
                    {props.error ? (
                        <Banner title={words.stale} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.graph?.truncated ? (
                        <Banner title={words.truncatedTitle} tone="warning">
                            {words.truncated}
                        </Banner>
                    ) : null}
                </div>
            ) : null}
            <div className="happy-memory__body">
                <div className="happy-memory__lane">
                    {view === "graph" ? (
                        <MemoryGraph
                            focusIds={focus}
                            labels={{
                                graph: words.graphLabel,
                                zoomIn: words.zoomIn,
                                zoomOut: words.zoomOut,
                                fit: words.fit,
                            }}
                            links={model.links}
                            nodes={model.records.map((record) => ({
                                id: record.id,
                                label: memoryEntityLabel(record, record.id),
                                tone: model.classTone(record.classIds[0] ?? null),
                                group: record.classIds[0] ?? null,
                                muted: record.disabled,
                            }))}
                            onNodeSelect={(id) =>
                                select(id === null ? null : (id as HappyAgentMemoryEntityId))
                            }
                            selectedId={props.selectedId}
                        />
                    ) : noMatch ? (
                        <EmptyState
                            description={words.noMatchDescription({ query: query.trim() })}
                            icon="search"
                            size="panel"
                            title={words.noMatchTitle}
                        />
                    ) : (
                        <MemoryTable
                            columns={
                                chosen ? memoryColumnsOf(model, chosen.definition, inClass) : null
                            }
                            key={chosen?.id ?? "all"}
                            labels={{
                                table: chosen
                                    ? words.tableOf({ name: chosen.name })
                                    : words.tableAll,
                                name: words.columnName,
                                classes: words.columnClasses,
                                updated: words.columnUpdated,
                                required: words.required,
                                undeclared: words.undeclared,
                                disabled: words.disabled,
                                none: "—",
                                yes: words.yes,
                                no: words.no,
                                more: (count) => words.more({ count }),
                            }}
                            model={model}
                            onEntitySelect={select}
                            records={inClass}
                            selectedId={props.selectedId}
                        />
                    )}
                    {view === "graph" && noMatch ? (
                        <div className="happy-memory__lane-note" role="status">
                            {words.noMatchTitle}
                        </div>
                    ) : null}
                </div>
                {props.selectedId !== null && props.entity ? (
                    <MemoryEntityPanel
                        classTone={model.classTone}
                        entities={model.entities}
                        error={props.entity.error}
                        id={props.selectedId}
                        key={props.selectedId}
                        onClose={() => select(null)}
                        onEntitySelect={select}
                        phase={props.entity.phase}
                        summary={selectedSummary}
                        view={props.entity.view}
                        {...(props.actions ? { actions: props.actions } : {})}
                        {...(props.still ? { still: true } : {})}
                    />
                ) : null}
            </div>
        </>,
    );
}
