import type {
    HappyAgentSystemMonitorSnapshot,
    HappyAgentSystemMonitorProcessColumn,
} from "happy-desktop-state";
import { TextField } from "../../TextField";
import { Icon } from "../../Icon";
import { SystemMonitorAsciiMeter, SystemMonitorProcessSpark } from "./systemMonitorGraphics";
import {
    systemMonitorBytes,
    systemMonitorPercent,
    systemMonitorRatio,
} from "./systemMonitorFormat";
import { t } from "happy-desktop-i18n";

export interface HappyAgentSystemMonitorProcessesPanelProps {
    monitor: HappyAgentSystemMonitorSnapshot;
    onProcessFilterChange: (value: string) => void;
    onProcessSortChange: (column: HappyAgentSystemMonitorProcessColumn) => void;
}

function columns(): readonly { column: HappyAgentSystemMonitorProcessColumn; label: string }[] {
    const words = t().surfaces.systemMonitor.processes.column;
    return [
        { column: "pid", label: words.pid },
        { column: "name", label: words.name },
        { column: "user", label: words.user },
        { column: "cpu", label: words.cpu },
        { column: "memory", label: words.memory },
        { column: "state", label: words.state },
        { column: "threads", label: words.threads },
    ];
}

/** A controlled process list: its store owns ordering, filter, and bounded PID histories. */
export function HappyAgentSystemMonitorProcessesPanel(
    props: HappyAgentSystemMonitorProcessesPanelProps,
) {
    const { sample, processFilter, processSort, processRows } = props.monitor;
    const processes = sample?.processes;
    const words = t().surfaces.systemMonitor.processes;
    return (
        <section
            className="system-monitor__process-panel"
            data-happy-desktop-ui="system-monitor-processes"
        >
            <div className="system-monitor__process-toolbar">
                <div className="system-monitor__process-heading">
                    <h2>{words.title}</h2>
                    <span>
                        {processes
                            ? processes.threads === null
                                ? words.count({ count: processes.total })
                                : words.countWithThreads({
                                      count: processes.total,
                                      threads: words.threads({ count: processes.threads }),
                                  })
                            : words.placeholder}
                        {processes && props.monitor.status !== "ready" ? words.lastSample : ""}
                    </span>
                </div>
                <TextField
                    aria-label={words.filter}
                    type="search"
                    leadingIcon="search"
                    placeholder={words.filterPlaceholder}
                    value={processFilter}
                    onValueChange={props.onProcessFilterChange}
                    size="small"
                />
            </div>
            {processes == null ? (
                <div className="system-monitor__process-empty">
                    <span className="system-monitor__ascii-muted" aria-hidden="true">
                        [ · · · ]
                    </span>
                    <strong>{sample ? words.unavailableTitle : words.waitingTitle}</strong>
                    <p>{sample ? words.unavailable : words.waiting}</p>
                </div>
            ) : (
                <>
                    <div
                        className="system-monitor__process-table"
                        role="table"
                        aria-label={words.tableLabel}
                        aria-rowcount={processRows.length + 1}
                    >
                        <div role="rowgroup" className="system-monitor__process-header">
                            <div
                                className="system-monitor__process-row system-monitor__process-columns"
                                role="row"
                            >
                                {columns().map(({ column, label }) => (
                                    <div
                                        className={`system-monitor__process-cell system-monitor__process-${column}`}
                                        role="columnheader"
                                        key={column}
                                        aria-sort={
                                            column === processSort.column
                                                ? processSort.direction
                                                : "none"
                                        }
                                    >
                                        <button onClick={() => props.onProcessSortChange(column)}>
                                            {label}
                                            {processSort.column === column ? (
                                                <Icon
                                                    name={
                                                        processSort.direction === "descending"
                                                            ? "chevron-down"
                                                            : "chevron-up"
                                                    }
                                                    size={12}
                                                />
                                            ) : null}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div role="rowgroup">
                            {processRows.map(({ process, cpuHistory }) => (
                                <div
                                    className="system-monitor__process-row"
                                    role="row"
                                    key={process.pid}
                                    data-process-pid={process.pid}
                                >
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-pid"
                                    >
                                        {process.pid}
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-name"
                                        title={process.name}
                                    >
                                        <span className="system-monitor__process-label">
                                            {process.name}
                                        </span>
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-user"
                                        title={process.user ?? undefined}
                                    >
                                        <span className="system-monitor__process-label">
                                            {process.user ?? "—"}
                                        </span>
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-cpu"
                                    >
                                        <div className="system-monitor__process-reading">
                                            <SystemMonitorAsciiMeter
                                                value={process.cpuPercent}
                                                label={words.cpuUsage({ name: process.name })}
                                                compact
                                            />
                                            <span>{systemMonitorPercent(process.cpuPercent)}</span>
                                        </div>
                                        <SystemMonitorProcessSpark
                                            values={cpuHistory}
                                            label={words.cpuHistory({ name: process.name })}
                                        />
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-memory"
                                    >
                                        <span>{systemMonitorBytes(process.memoryBytes)}</span>
                                        <SystemMonitorAsciiMeter
                                            value={
                                                sample
                                                    ? systemMonitorRatio(
                                                          process.memoryBytes,
                                                          sample.memory.totalBytes,
                                                      )
                                                    : null
                                            }
                                            label={words.memoryShare({ name: process.name })}
                                            compact
                                        />
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-state"
                                    >
                                        {process.state ?? "—"}
                                    </div>
                                    <div
                                        role="cell"
                                        className="system-monitor__process-cell system-monitor__process-threads"
                                    >
                                        {process.threads ?? "—"}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {processRows.length === 0 ? (
                        <div className="system-monitor__process-empty">
                            <strong>
                                {processFilter.trim() ? words.noMatchTitle : words.noneTitle}
                            </strong>
                            <p>{processFilter.trim() ? words.noMatch : words.none}</p>
                        </div>
                    ) : null}
                    <div className="system-monitor__process-footer">
                        <span>
                            {words.sampledCount({
                                shown: processRows.length,
                                count: processes.items.length,
                            })}
                        </span>
                        <span>{words.footerNote}</span>
                    </div>
                </>
            )}
        </section>
    );
}
