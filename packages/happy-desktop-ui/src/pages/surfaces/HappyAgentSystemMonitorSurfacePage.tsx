import type { CSSProperties, ReactNode } from "react";
import type {
    HappyAgentSystemMonitorSnapshot,
    HappyAgentSystemMonitorProcessColumn,
} from "happy-desktop-state";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { ScrollArea } from "../../Scrollbar";
import {
    SystemMonitorHistoryChart as Trend,
    SystemMonitorAsciiMeter as Meter,
    SystemMonitorAsciiCores,
} from "./systemMonitorGraphics";
import { HappyAgentSystemMonitorProcessesPanel } from "./HappyAgentSystemMonitorProcessesPanel";
import { DitherChart } from "../../dither/DitherChart";
import {
    systemMonitorBytes as bytes,
    systemMonitorPercent as percent,
    systemMonitorRatio as ratio,
} from "./systemMonitorFormat";
import { formatNumber, formatTime, t } from "happy-desktop-i18n";

export interface HappyAgentSystemMonitorSurfacePageProps {
    monitor: HappyAgentSystemMonitorSnapshot;
    onProcessFilterChange: (value: string) => void;
    onProcessSortChange: (column: HappyAgentSystemMonitorProcessColumn) => void;
    /**
     * Whose telemetry this is, for how its states are worded: a Happy Agent's
     * own machine (the default), or a Happy Cloud computer.
     */
    subject?: "happyAgent" | "computer";
    className?: string;
    style?: CSSProperties;
}

const rate = (value: number | null) =>
    value === null ? "—" : t().surfaces.systemMonitor.unit.perSecond({ size: bytes(value) });
const temperature = (value: number | null) =>
    value === null
        ? "—"
        : t().surfaces.systemMonitor.unit.celsius({ value: formatNumber(Math.round(value)) });
/** A moment on the monitor's clock, to the second. */
const clock = (at: number) =>
    formatTime(at, { hour: "numeric", minute: "2-digit", second: "2-digit" });

function uptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor(seconds / 3600) % 24;
    const minutes = Math.floor(seconds / 60) % 60;
    const words = t().surfaces.systemMonitor.unit;
    return days > 0
        ? words.uptimeDays({ days: String(days), hours: String(hours) })
        : words.uptimeHours({ hours: String(hours), minutes: String(minutes) });
}

function Detail(props: { label: string; value: string; meter?: number | null }) {
    return (
        <div className="system-monitor__detail">
            <span>{props.label}</span>
            {props.meter === undefined ? (
                <span>{props.value}</span>
            ) : (
                <div className="system-monitor__detail-metric">
                    <Meter value={props.meter} label={props.label} compact />
                    <span>{props.value}</span>
                </div>
            )}
        </div>
    );
}

function Card(props: {
    title: string;
    icon: "hardware-chip-outline" | "layers-outline" | "cube-outline" | "server-outline";
    tone: string;
    value: string;
    subtitle: string;
    chart: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="system-monitor__card" data-tone={props.tone}>
            <div className="system-monitor__card-heading">
                <span className="system-monitor__glyph">
                    <Ionicon name={props.icon} size={18} />
                </span>
                <h2>{props.title}</h2>
            </div>
            <div className="system-monitor__summary">
                <div className="system-monitor__reading">
                    <strong>{props.value}</strong>
                    <span title={props.subtitle}>{props.subtitle}</span>
                </div>
                {props.chart}
            </div>
            <div className="system-monitor__details">{props.children}</div>
        </section>
    );
}

/**
 * A Happy Agent machine's live telemetry, as Settings › System monitor shows
 * it, including its last known sample during reconnects.
 */
export function HappyAgentSystemMonitorSurfacePage(props: HappyAgentSystemMonitorSurfacePageProps) {
    const { sample, status } = props.monitor;
    const history = sample?.history ?? [];
    const gpuValues =
        sample?.gpus
            .map((gpu) => gpu.usagePercent)
            .filter((value): value is number => value !== null) ?? [];
    const gpuUsage = gpuValues.length ? Math.max(...gpuValues) : null;
    const diskTotal = sample?.disks.reduce((sum, disk) => sum + disk.totalBytes, 0) ?? 0;
    const diskUsed = sample?.disks.reduce((sum, disk) => sum + disk.usedBytes, 0) ?? 0;
    const computer = props.subject === "computer";
    const words = t().surfaces.systemMonitor;
    const unit = words.unit;
    const notice = words.notice;
    const notices: Record<HappyAgentSystemMonitorSnapshot["status"], string> = {
        loading: computer ? notice.connectingComputer : notice.connectingMachine,
        ready: notice.live,
        reconnecting: notice.reconnecting,
        offline: sample ? notice.offlineLast : notice.offline,
        missing: computer ? notice.missingComputer : notice.missing,
        unsupported: computer ? notice.unsupportedComputer : notice.unsupported,
        absent: notice.absent,
    };
    return (
        <div
            className={["system-monitor", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="system-monitor"
            style={props.style}
        >
            <ScrollArea
                className="system-monitor__scroll"
                viewportClassName="system-monitor__viewport"
            >
                <div className="system-monitor__content">
                    <div className="system-monitor__host">
                        <div className="system-monitor__host-copy">
                            <span className="system-monitor__eyebrow">{words.overview}</span>
                            <h1>
                                {sample?.host.hostname ?? t().surfaces.surface.type.systemMonitor}
                            </h1>
                            <span className="system-monitor__host-meta">
                                {sample
                                    ? words.hostMeta({
                                          os: sample.host.osName,
                                          arch: sample.host.arch,
                                          uptime: uptime(sample.host.uptimeSeconds),
                                      })
                                    : words.hostPlaceholder}
                            </span>
                        </div>
                        <span
                            className="system-monitor__status"
                            data-live={status === "ready"}
                            role="status"
                        >
                            <span />
                            {notices[status]}
                        </span>
                    </div>
                    {props.monitor.error ? (
                        <p className="system-monitor__notice">{props.monitor.error}</p>
                    ) : null}
                    <div className="system-monitor__cards">
                        <Card
                            title={words.cpu.title}
                            icon="hardware-chip-outline"
                            tone="cpu"
                            value={sample ? percent(sample.cpu.usagePercent) : "—"}
                            subtitle={sample?.cpu.model ?? words.cpu.waiting}
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.cpuPercent,
                                    }))}
                                    maximum={100}
                                    label={words.cpu.history}
                                />
                            }
                        >
                            <SystemMonitorAsciiCores
                                values={sample?.cpu.perCoreUsagePercent ?? null}
                            />
                            <Detail
                                label={words.cpu.cores}
                                value={sample ? formatNumber(sample.cpu.logicalCores) : "—"}
                            />
                            <Detail
                                label={words.cpu.frequency}
                                value={
                                    sample?.cpu.speedMhz == null
                                        ? "—"
                                        : unit.gigahertz({
                                              value: formatNumber(sample.cpu.speedMhz / 1000, {
                                                  minimumFractionDigits: 2,
                                                  maximumFractionDigits: 2,
                                              }),
                                          })
                                }
                            />
                            <Detail
                                label={words.temperature}
                                value={temperature(sample?.cpu.temperatureCelsius ?? null)}
                            />
                        </Card>
                        <Card
                            title={words.gpu.title}
                            icon="cube-outline"
                            tone="gpu"
                            value={percent(gpuUsage)}
                            subtitle={
                                sample
                                    ? sample.gpus.length
                                        ? sample.gpus.map((gpu) => gpu.name).join(" · ")
                                        : words.gpu.none
                                    : words.gpu.waiting
                            }
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.gpuPercent,
                                    }))}
                                    maximum={100}
                                    label={words.gpu.history}
                                />
                            }
                        >
                            {sample?.gpus.length ? (
                                sample.gpus.map((gpu, index) => (
                                    <div
                                        className="system-monitor__device"
                                        key={`${gpu.name}-${index}`}
                                    >
                                        {sample.gpus.length > 1 ? (
                                            <Detail
                                                label={gpu.name}
                                                value={percent(gpu.usagePercent)}
                                            />
                                        ) : null}
                                        <Detail
                                            label={words.gpu.memory}
                                            value={
                                                gpu.memoryTotalBytes === null
                                                    ? "—"
                                                    : unit.usedOfTotal({
                                                          used: bytes(gpu.memoryUsedBytes),
                                                          total: bytes(gpu.memoryTotalBytes),
                                                      })
                                            }
                                        />
                                        <Detail
                                            label={words.temperature}
                                            value={temperature(gpu.temperatureCelsius)}
                                        />
                                        <Detail
                                            label={words.gpu.power}
                                            value={
                                                gpu.powerWatts === null
                                                    ? "—"
                                                    : unit.watts({
                                                          value: formatNumber(gpu.powerWatts, {
                                                              minimumFractionDigits: 1,
                                                              maximumFractionDigits: 1,
                                                          }),
                                                      })
                                            }
                                        />
                                    </div>
                                ))
                            ) : (
                                <p className="system-monitor__empty">
                                    {sample ? words.gpu.unavailable : words.gpu.pending}
                                </p>
                            )}
                        </Card>
                        <Card
                            title={words.memory.title}
                            icon="layers-outline"
                            tone="memory"
                            value={sample ? bytes(sample.memory.usedBytes) : "—"}
                            subtitle={
                                sample
                                    ? words.memory.ofTotal({
                                          total: bytes(sample.memory.totalBytes),
                                      })
                                    : words.memory.waiting
                            }
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.memoryUsedBytes,
                                    }))}
                                    {...(sample ? { maximum: sample.memory.totalBytes } : {})}
                                    label={words.memory.history}
                                    valueFormat={bytes}
                                />
                            }
                        >
                            <Meter
                                value={
                                    sample
                                        ? ratio(sample.memory.usedBytes, sample.memory.totalBytes)
                                        : null
                                }
                                label={words.memory.used}
                            />
                            <Detail
                                label={words.memory.available}
                                value={bytes(sample?.memory.availableBytes ?? null)}
                            />
                            {sample && sample.memory.cachedBytes !== null ? (
                                <Detail
                                    label={words.memory.cached}
                                    value={bytes(sample.memory.cachedBytes)}
                                    meter={ratio(
                                        sample.memory.cachedBytes,
                                        sample.memory.totalBytes,
                                    )}
                                />
                            ) : null}
                            <Detail
                                label={words.memory.swap}
                                meter={
                                    sample?.memory.swapTotalBytes == null ||
                                    sample.memory.swapUsedBytes === null
                                        ? null
                                        : ratio(
                                              sample.memory.swapUsedBytes,
                                              sample.memory.swapTotalBytes,
                                          )
                                }
                                value={
                                    sample?.memory.swapTotalBytes == null
                                        ? "—"
                                        : unit.usedOfTotal({
                                              used: bytes(sample.memory.swapUsedBytes),
                                              total: bytes(sample.memory.swapTotalBytes),
                                          })
                                }
                            />
                        </Card>
                        <Card
                            title={words.disk.title}
                            icon="server-outline"
                            tone="disk"
                            value={sample?.disks.length ? percent(ratio(diskUsed, diskTotal)) : "—"}
                            subtitle={
                                sample?.disks.length
                                    ? words.disk.used({
                                          used: bytes(diskUsed),
                                          total: bytes(diskTotal),
                                      })
                                    : words.disk.none
                            }
                            chart={
                                <div className="system-monitor__io-history">
                                    <div className="system-monitor__io-legend">
                                        <span>{words.disk.readIo}</span>
                                        <span>{words.disk.writeIo}</span>
                                    </div>
                                    <DitherChart
                                        label={words.disk.history}
                                        series={[
                                            {
                                                id: "read",
                                                label: words.disk.read,
                                                color: "blue",
                                                points: history.map((point) => ({
                                                    x: point.sampledAt,
                                                    value: point.diskReadBytesPerSecond,
                                                })),
                                            },
                                            {
                                                id: "write",
                                                label: words.disk.write,
                                                color: "orange",
                                                points: history.map((point) => ({
                                                    x: point.sampledAt,
                                                    value: point.diskWriteBytesPerSecond,
                                                })),
                                            },
                                        ]}
                                        valueFormat={rate}
                                        xFormat={clock}
                                    />
                                </div>
                            }
                        >
                            <div className="system-monitor__throughput">
                                <Detail
                                    label={words.disk.read}
                                    value={rate(sample?.diskIo?.readBytesPerSecond ?? null)}
                                />
                                <Detail
                                    label={words.disk.write}
                                    value={rate(sample?.diskIo?.writeBytesPerSecond ?? null)}
                                />
                            </div>
                            {sample?.disks.map((disk) => (
                                <div
                                    className="system-monitor__volume"
                                    key={`${disk.device}:${disk.mountPoint}`}
                                >
                                    <Detail
                                        label={disk.mountPoint}
                                        value={words.disk.free({
                                            size: bytes(disk.availableBytes),
                                        })}
                                    />
                                    <Meter
                                        value={ratio(disk.usedBytes, disk.totalBytes)}
                                        label={words.disk.storageUsed({ mount: disk.mountPoint })}
                                    />
                                    <span className="system-monitor__volume-meta">
                                        {disk.fileSystem ?? words.disk.unknownFileSystem} ·{" "}
                                        {bytes(disk.totalBytes)}
                                    </span>
                                </div>
                            ))}
                        </Card>
                    </div>
                    <HappyAgentSystemMonitorProcessesPanel
                        monitor={props.monitor}
                        onProcessFilterChange={props.onProcessFilterChange}
                        onProcessSortChange={props.onProcessSortChange}
                    />
                    <div className="system-monitor__footer">
                        <span>
                            {history.length > 1
                                ? words.activitySeconds({
                                      count: Math.round(
                                          ((history.at(-1)?.sampledAt ?? 0) -
                                              (history[0]?.sampledAt ?? 0)) /
                                              1000,
                                      ),
                                  })
                                : words.collecting}
                        </span>
                        <span>
                            {sample
                                ? words.sampled({
                                      time: clock(sample.sampledAt),
                                      seconds: formatNumber(sample.intervalMs / 1000),
                                  })
                                : words.waitingFirst}
                        </span>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
