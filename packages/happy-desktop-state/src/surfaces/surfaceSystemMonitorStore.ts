import {
    HappyAgentApiError,
    type HappyAgentClient,
    type SystemMonitorSnapshot,
} from "happy-desktop-client";
import type { HappyAgentSurfaceCatalogStore } from "./surfaceCatalogStore.js";
import type { HappyAgentSurfaceSupportStore } from "./surfaceSupportStore.js";
import type { HappyAgentSurfaceId } from "./surfaceTypes.js";
import type {
    HappyAgentSystemMonitorSample,
    HappyAgentSystemMonitorSnapshot,
    HappyAgentSystemMonitorProcessColumn,
    HappyAgentSystemMonitorProcessRow,
} from "./surfaceSystemMonitorTypes.js";
import {
    HAPPY_AGENT_SYSTEM_MONITOR_PROCESS_SORT,
    happyAgentSystemMonitorProcessesFilter,
    happyAgentSystemMonitorProcessesSort,
} from "./surfaceSystemMonitorProcesses.js";
import { t } from "happy-desktop-i18n";

export interface HappyAgentSystemMonitorStore {
    get(): HappyAgentSystemMonitorSnapshot;
    subscribe(listener: () => void): () => void;
    processFilterUpdate(value: string): void;
    processSortUpdate(column: HappyAgentSystemMonitorProcessColumn): void;
    [Symbol.dispose](): void;
}

/** Where a monitor's samples are read from. */
export type HappyAgentSystemMonitorSource =
    /** One System Monitor Surface, once it exists. */
    | {
          readonly kind: "surface";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly surfaceCreated?: Promise<void>;
      }
    /**
     * The Happy Agent's own machine, read directly where its health says it
     * serves that. An older daemon serves the telemetry only under a System
     * Monitor Surface, so there this reads through the first one the catalog
     * lists, and says so while it lists none; it never makes one.
     */
    | {
          readonly kind: "machine";
          readonly support: Pick<HappyAgentSurfaceSupportStore, "get" | "subscribe">;
          /** Absent on Happy Cloud, which has no System Monitor Surface to read through. */
          readonly catalog?: Pick<HappyAgentSurfaceCatalogStore, "get" | "subscribe">;
      };

export interface HappyAgentSystemMonitorDeps {
    readonly client: Pick<HappyAgentClient, "getSystemMonitor" | "getHostSystemMonitor">;
    readonly source: HappyAgentSystemMonitorSource;
}

/**
 * Where the machine's telemetry is read: from the daemon directly, through the
 * System Monitor Surface the catalog lists, or nowhere yet.
 */
function machineSourceOf(
    source: Extract<HappyAgentSystemMonitorSource, { kind: "machine" }>,
): HappyAgentSurfaceId | "host" | "checking" | "unsupported" | "none" {
    const host = source.support.get().hostSystemMonitor;
    if (host === "supported") return "host";
    if (host === "checking") return "checking";
    if (source.catalog === undefined) return "unsupported";
    const snapshot = source.catalog.get();
    if (snapshot.availability === "checking") return "checking";
    if (snapshot.availability === "unsupported") return "unsupported";
    return (
        snapshot.surfaces.find((surface) => surface.type.kind === "system_monitor")?.id ?? "none"
    );
}

/** Explicitly owns the product contract, independently of the daemon's wire envelope. */
function sampleProject(wire: SystemMonitorSnapshot): HappyAgentSystemMonitorSample {
    return {
        sampledAt: wire.sampledAt,
        intervalMs: wire.intervalMs,
        host: {
            hostname: wire.host.hostname,
            platform: wire.host.platform,
            arch: wire.host.arch,
            osName: wire.host.osName,
            uptimeSeconds: wire.host.uptimeSeconds,
        },
        cpu: {
            model: wire.cpu.model,
            logicalCores: wire.cpu.logicalCores,
            usagePercent: wire.cpu.usagePercent,
            perCoreUsagePercent:
                wire.cpu.perCoreUsagePercent === null ? null : [...wire.cpu.perCoreUsagePercent],
            loadAverage:
                wire.cpu.loadAverage === null
                    ? null
                    : [wire.cpu.loadAverage[0], wire.cpu.loadAverage[1], wire.cpu.loadAverage[2]],
            speedMhz: wire.cpu.speedMhz,
            temperatureCelsius: wire.cpu.temperatureCelsius,
        },
        memory: {
            totalBytes: wire.memory.totalBytes,
            usedBytes: wire.memory.usedBytes,
            availableBytes: wire.memory.availableBytes,
            cachedBytes: wire.memory.cachedBytes,
            swapTotalBytes: wire.memory.swapTotalBytes,
            swapUsedBytes: wire.memory.swapUsedBytes,
        },
        gpus: wire.gpus.map((gpu) => ({
            name: gpu.name,
            vendor: gpu.vendor,
            usagePercent: gpu.usagePercent,
            memoryTotalBytes: gpu.memoryTotalBytes,
            memoryUsedBytes: gpu.memoryUsedBytes,
            temperatureCelsius: gpu.temperatureCelsius,
            powerWatts: gpu.powerWatts,
        })),
        disks: wire.disks.map((disk) => ({
            mountPoint: disk.mountPoint,
            device: disk.device,
            fileSystem: disk.fileSystem,
            totalBytes: disk.totalBytes,
            usedBytes: disk.usedBytes,
            availableBytes: disk.availableBytes,
        })),
        diskIo:
            wire.diskIo === null
                ? null
                : {
                      readBytesPerSecond: wire.diskIo.readBytesPerSecond,
                      writeBytesPerSecond: wire.diskIo.writeBytesPerSecond,
                  },
        processes:
            wire.processes === null
                ? null
                : {
                      total: wire.processes.total,
                      threads: wire.processes.threads,
                      items: wire.processes.items.map((process) => ({
                          pid: process.pid,
                          parentPid: process.parentPid,
                          name: process.name,
                          user: process.user,
                          state: process.state,
                          cpuPercent: process.cpuPercent,
                          memoryBytes: process.memoryBytes,
                          threads: process.threads,
                          startedAt: process.startedAt,
                      })),
                  },
        history: wire.history.map((point) => ({
            sampledAt: point.sampledAt,
            cpuPercent: point.cpuPercent,
            memoryUsedBytes: point.memoryUsedBytes,
            gpuPercent: point.gpuPercent,
            diskReadBytesPerSecond: point.diskReadBytesPerSecond,
            diskWriteBytesPerSecond: point.diskWriteBytesPerSecond,
        })),
    };
}

/** What one read of a monitor's source found, and when to read again. */
export type HappyAgentSystemMonitorRead =
    | { readonly kind: "sample"; readonly sample: HappyAgentSystemMonitorSample }
    | {
          readonly kind: "unavailable";
          /** Null keeps the status shown, as while a catalog is still being read. */
          readonly status: Exclude<
              HappyAgentSystemMonitorSnapshot["status"],
              "loading" | "ready"
          > | null;
          readonly error: string | null;
          /**
           * `timer` reads again after `ms`, `watch` once the source says it may
           * have changed, and `stop` not again while the monitor stays subscribed.
           */
          readonly next:
              | { readonly kind: "timer"; readonly ms: number }
              | { readonly kind: "watch" }
              | { readonly kind: "stop" };
      };

/** Where a monitor store reads its samples, independently of how it ranks them. */
export interface HappyAgentSystemMonitorReader {
    /** Reads one sample, or says why there is none; it never throws. */
    read(signal: AbortSignal): Promise<HappyAgentSystemMonitorRead>;
    /** Calls `changed` when a read that answered `watch` may now find more; returns its release. */
    watch?(changed: () => void): () => void;
}

/** How long a read waits before it counts as a lost connection. */
export const HAPPY_AGENT_SYSTEM_MONITOR_READ_TIMEOUT_MS = 10_000;

const RECONNECT_DELAY_MS = 5000;

/** Reads a monitor through one Happy Agent's own System Monitor Surfaces. */
function happyAgentSystemMonitorReaderCreate(
    deps: HappyAgentSystemMonitorDeps,
): HappyAgentSystemMonitorReader {
    const source = deps.source;
    return {
        async read(signal) {
            try {
                let from: HappyAgentSurfaceId | "host";
                if (source.kind === "surface") {
                    await source.surfaceCreated;
                    from = source.surfaceId;
                } else {
                    const found = machineSourceOf(source);
                    if (found === "unsupported")
                        return {
                            kind: "unavailable",
                            status: "unsupported",
                            error: null,
                            next: { kind: "stop" },
                        };
                    // Read again as soon as the health or the catalog changes.
                    if (found === "checking")
                        return {
                            kind: "unavailable",
                            status: null,
                            error: null,
                            next: { kind: "watch" },
                        };
                    if (found === "none")
                        return {
                            kind: "unavailable",
                            status: "absent",
                            error: null,
                            next: { kind: "watch" },
                        };
                    from = found;
                }
                const options = {
                    signal: AbortSignal.any([
                        signal,
                        AbortSignal.timeout(HAPPY_AGENT_SYSTEM_MONITOR_READ_TIMEOUT_MS),
                    ]),
                };
                const wire =
                    from === "host"
                        ? await deps.client.getHostSystemMonitor(options)
                        : await deps.client.getSystemMonitor(from, options);
                return { kind: "sample", sample: sampleProject(wire) };
            } catch (error) {
                const status = error instanceof HappyAgentApiError ? error.status : undefined;
                if (status === 404 || status === 410)
                    return {
                        kind: "unavailable",
                        status: "missing",
                        error: null,
                        next: { kind: "stop" },
                    };
                if (status === 501 || status === 405)
                    return {
                        kind: "unavailable",
                        status: "unsupported",
                        error: null,
                        next: { kind: "stop" },
                    };
                return {
                    kind: "unavailable",
                    status: "reconnecting",
                    error: t().desktop.systemMonitor.unreachable,
                    next: { kind: "timer", ms: RECONNECT_DELAY_MS },
                };
            }
        },
        ...(source.kind === "machine"
            ? {
                  watch: (changed: () => void) => {
                      const releases = [
                          source.support.subscribe(changed),
                          ...(source.catalog ? [source.catalog.subscribe(changed)] : []),
                      ];
                      return () => releases.forEach((release) => release());
                  },
              }
            : {}),
    };
}

/** Polls only while subscribed. Browser visibility is handled by the framework binding. */
export function happyAgentSystemMonitorStoreCreate(
    deps: HappyAgentSystemMonitorDeps,
): HappyAgentSystemMonitorStore {
    return happyAgentSystemMonitorReaderStoreCreate(happyAgentSystemMonitorReaderCreate(deps));
}

/**
 * The monitor every source shares: it reads while subscribed, keeps the last
 * sample through outages, and ranks process rows in five-second windows.
 */
export function happyAgentSystemMonitorReaderStoreCreate(
    reader: HappyAgentSystemMonitorReader,
): HappyAgentSystemMonitorStore {
    let snapshot: HappyAgentSystemMonitorSnapshot = {
        status: "loading",
        sample: null,
        error: null,
        processFilter: "",
        processSort: HAPPY_AGENT_SYSTEM_MONITOR_PROCESS_SORT,
        processRows: [],
    };
    const listeners = new Set<() => void>();
    let active: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    /** Holds the source's watch open while subscribed. */
    let watchRelease: (() => void) | undefined;
    /** Set while the last read waits for the source to change. */
    let watching = false;
    let processRows: readonly HappyAgentSystemMonitorProcessRow[] = [];
    let lastRankedAt = 0;
    const set = (next: HappyAgentSystemMonitorSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const sampleShow = (sample: HappyAgentSystemMonitorSample): void => {
        const needsInitialRanking = processRows.length === 0;
        const previous = new Map(processRows.map((row) => [row.process.pid, row]));
        const next = new Map(
            (sample.processes?.items ?? []).map((process) => {
                const before = previous.get(process.pid);
                const same =
                    before?.process.startedAt === process.startedAt &&
                    before?.process.name === process.name;
                const row: HappyAgentSystemMonitorProcessRow = {
                    process,
                    cpuHistory: [...(same ? before.cpuHistory : []), process.cpuPercent].slice(-60),
                };
                return [process.pid, row] as const;
            }),
        );
        // Hold row positions between five-second ranking windows. Values and
        // tiny histories still update every sample; explicit sorting is immediate.
        const retained = processRows.flatMap((row) => {
            const current = next.get(row.process.pid);
            return current ? [current] : [];
        });
        processRows = [
            ...retained,
            ...[...next.values()].filter((row) => !previous.has(row.process.pid)),
        ];
        const now = Date.now();
        if (needsInitialRanking || lastRankedAt === 0 || now - lastRankedAt >= 5_000) {
            processRows = happyAgentSystemMonitorProcessesSort(processRows, snapshot.processSort);
            lastRankedAt = now;
        }
        set({
            ...snapshot,
            status: "ready",
            sample,
            error: null,
            processRows: happyAgentSystemMonitorProcessesFilter(
                processRows,
                snapshot.processFilter,
            ),
        });
    };
    const read = async (signal: AbortSignal): Promise<void> => {
        watching = false;
        const found: HappyAgentSystemMonitorRead = await reader.read(signal).catch(() => ({
            kind: "unavailable",
            status: "reconnecting",
            error: t().desktop.systemMonitor.unreachable,
            next: { kind: "timer", ms: RECONNECT_DELAY_MS },
        }));
        if (signal.aborted) return;
        let delay: number;
        if (found.kind === "sample") {
            sampleShow(found.sample);
            delay = Math.max(1000, found.sample.intervalMs);
        } else {
            if (found.status !== null)
                set({ ...snapshot, status: found.status, error: found.error });
            if (found.next.kind === "watch") watching = true;
            if (found.next.kind !== "timer") return;
            delay = found.next.ms;
        }
        timer = setTimeout(() => {
            void read(signal);
        }, delay);
    };
    const stop = (): void => {
        active?.abort();
        active = undefined;
        watchRelease?.();
        watchRelease = undefined;
        watching = false;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        lastRankedAt = 0;
    };
    return {
        get: () => snapshot,
        processFilterUpdate(value) {
            if (disposed || value === snapshot.processFilter) return;
            set({
                ...snapshot,
                processFilter: value,
                processRows: happyAgentSystemMonitorProcessesFilter(processRows, value),
            });
        },
        processSortUpdate(column) {
            if (disposed) return;
            const current = snapshot.processSort;
            const direction =
                current.column === column
                    ? current.direction === "ascending"
                        ? "descending"
                        : "ascending"
                    : column === "cpu" || column === "memory" || column === "threads"
                      ? "descending"
                      : "ascending";
            const processSort = { column, direction } as const;
            processRows = happyAgentSystemMonitorProcessesSort(processRows, processSort);
            lastRankedAt = Date.now();
            set({
                ...snapshot,
                processSort,
                processRows: happyAgentSystemMonitorProcessesFilter(
                    processRows,
                    snapshot.processFilter,
                ),
            });
        },
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (!active) {
                const controller = new AbortController();
                active = controller;
                watchRelease = reader.watch?.(() => {
                    if (!watching || controller.signal.aborted) return;
                    void read(controller.signal);
                });
                void read(controller.signal);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}
