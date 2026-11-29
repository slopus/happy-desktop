import {
    HAPPY_AGENT_SYSTEM_MONITOR_READ_TIMEOUT_MS,
    happyAgentSystemMonitorReaderStoreCreate,
    type HappyAgentSystemMonitorRead,
    type HappyAgentSystemMonitorStore,
} from "../surfaces/surfaceSystemMonitorStore.js";
import type {
    HappyAgentSystemMonitorProcess,
    HappyAgentSystemMonitorProcessState,
    HappyAgentSystemMonitorSample,
} from "../surfaces/surfaceSystemMonitorTypes.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";

/** How often an offline computer is asked again whether it is back. */
const OFFLINE_DELAY_MS = 10_000;
const RECONNECT_DELAY_MS = 5000;

const UNREACHABLE = "The computer could not be reached. Connection retries automatically.";

/** A field that is not what the sample's contract says, which makes the whole sample unreadable. */
class SampleUnreadable extends Error {}

function recordOf(value: unknown): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new SampleUnreadable();
    return value as Record<string, unknown>;
}

function listOf(value: unknown): readonly unknown[] {
    if (!Array.isArray(value)) throw new SampleUnreadable();
    return value;
}

function numberOf(value: unknown): number {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new SampleUnreadable();
    return value;
}

function numberOrNull(value: unknown): number | null {
    return value === null ? null : numberOf(value);
}

function textOf(value: unknown): string {
    if (typeof value !== "string") throw new SampleUnreadable();
    return value;
}

function textOrNull(value: unknown): string | null {
    return value === null ? null : textOf(value);
}

const PROCESS_STATES: readonly HappyAgentSystemMonitorProcessState[] = [
    "running",
    "sleeping",
    "stopped",
    "zombie",
    "idle",
    "other",
];

function processStateOf(value: unknown): HappyAgentSystemMonitorProcessState | null {
    if (value === null) return null;
    const state = PROCESS_STATES.find((entry) => entry === value);
    if (state === undefined) throw new SampleUnreadable();
    return state;
}

function processRead(value: unknown): HappyAgentSystemMonitorProcess {
    const process = recordOf(value);
    return {
        pid: numberOf(process.pid),
        parentPid: numberOrNull(process.parentPid),
        name: textOf(process.name),
        user: textOrNull(process.user),
        state: processStateOf(process.state),
        cpuPercent: numberOrNull(process.cpuPercent),
        memoryBytes: numberOf(process.memoryBytes),
        threads: numberOrNull(process.threads),
        startedAt: numberOrNull(process.startedAt),
    };
}

/**
 * A computer's sample from `GET /v0/computers/{id}/monitor`, read field by
 * field into the product's own type. hc-api sends every key, so a missing or
 * mistyped one makes the sample unreadable rather than guessed at.
 */
function sampleRead(value: unknown): HappyAgentSystemMonitorSample {
    const sample = recordOf(value);
    const host = recordOf(sample.host);
    const cpu = recordOf(sample.cpu);
    const memory = recordOf(sample.memory);
    const loadAverage = cpu.loadAverage === null ? null : listOf(cpu.loadAverage);
    if (loadAverage !== null && loadAverage.length !== 3) throw new SampleUnreadable();
    const diskIo = sample.diskIo === null ? null : recordOf(sample.diskIo);
    const processes = sample.processes === null ? null : recordOf(sample.processes);
    return {
        sampledAt: numberOf(sample.sampledAt),
        intervalMs: numberOf(sample.intervalMs),
        host: {
            hostname: textOf(host.hostname),
            platform: textOf(host.platform),
            arch: textOf(host.arch),
            osName: textOf(host.osName),
            uptimeSeconds: numberOf(host.uptimeSeconds),
        },
        cpu: {
            model: textOf(cpu.model),
            logicalCores: numberOf(cpu.logicalCores),
            usagePercent: numberOrNull(cpu.usagePercent),
            perCoreUsagePercent:
                cpu.perCoreUsagePercent === null
                    ? null
                    : listOf(cpu.perCoreUsagePercent).map(numberOf),
            loadAverage:
                loadAverage === null
                    ? null
                    : [
                          numberOf(loadAverage[0]),
                          numberOf(loadAverage[1]),
                          numberOf(loadAverage[2]),
                      ],
            speedMhz: numberOrNull(cpu.speedMhz),
            temperatureCelsius: numberOrNull(cpu.temperatureCelsius),
        },
        memory: {
            totalBytes: numberOf(memory.totalBytes),
            usedBytes: numberOf(memory.usedBytes),
            availableBytes: numberOf(memory.availableBytes),
            cachedBytes: numberOrNull(memory.cachedBytes),
            swapTotalBytes: numberOrNull(memory.swapTotalBytes),
            swapUsedBytes: numberOrNull(memory.swapUsedBytes),
        },
        gpus: listOf(sample.gpus).map((entry) => {
            const gpu = recordOf(entry);
            return {
                name: textOf(gpu.name),
                vendor: textOf(gpu.vendor),
                usagePercent: numberOrNull(gpu.usagePercent),
                memoryTotalBytes: numberOrNull(gpu.memoryTotalBytes),
                memoryUsedBytes: numberOrNull(gpu.memoryUsedBytes),
                temperatureCelsius: numberOrNull(gpu.temperatureCelsius),
                powerWatts: numberOrNull(gpu.powerWatts),
            };
        }),
        disks: listOf(sample.disks).map((entry) => {
            const disk = recordOf(entry);
            return {
                mountPoint: textOf(disk.mountPoint),
                device: textOf(disk.device),
                fileSystem: textOrNull(disk.fileSystem),
                totalBytes: numberOf(disk.totalBytes),
                usedBytes: numberOf(disk.usedBytes),
                availableBytes: numberOf(disk.availableBytes),
            };
        }),
        diskIo:
            diskIo === null
                ? null
                : {
                      readBytesPerSecond: numberOf(diskIo.readBytesPerSecond),
                      writeBytesPerSecond: numberOf(diskIo.writeBytesPerSecond),
                  },
        processes:
            processes === null
                ? null
                : {
                      total: numberOf(processes.total),
                      threads: numberOrNull(processes.threads),
                      items: listOf(processes.items).map(processRead),
                  },
        history: listOf(sample.history).map((entry) => {
            const point = recordOf(entry);
            return {
                sampledAt: numberOf(point.sampledAt),
                cpuPercent: numberOrNull(point.cpuPercent),
                memoryUsedBytes: numberOf(point.memoryUsedBytes),
                gpuPercent: numberOrNull(point.gpuPercent),
                diskReadBytesPerSecond: numberOrNull(point.diskReadBytesPerSecond),
                diskWriteBytesPerSecond: numberOrNull(point.diskWriteBytesPerSecond),
            };
        }),
    };
}

const TIMED_OUT = Symbol("timed out");

/** The request's answer, or `TIMED_OUT` once it has taken too long or the read was abandoned. */
function answerWithin(request: Promise<unknown>, signal: AbortSignal): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            resolve(TIMED_OUT);
        }, HAPPY_AGENT_SYSTEM_MONITOR_READ_TIMEOUT_MS);
        const abandon = (): void => {
            clearTimeout(timer);
            resolve(TIMED_OUT);
        };
        signal.addEventListener("abort", abandon, { once: true });
        request.then(
            (answer) => {
                clearTimeout(timer);
                signal.removeEventListener("abort", abandon);
                resolve(answer);
            },
            (error: unknown) => {
                clearTimeout(timer);
                signal.removeEventListener("abort", abandon);
                reject(error);
            },
        );
    });
}

type Unavailable = Extract<HappyAgentSystemMonitorRead, { readonly kind: "unavailable" }>;

function unavailable(
    status: Unavailable["status"],
    error: string | null,
    next: Unavailable["next"],
): Unavailable {
    return { kind: "unavailable", status, error, next };
}

/**
 * Settings › Compute › a computer's monitor on Happy Cloud: that computer's
 * live telemetry, read through the server while subscribed. A computer that is
 * not connected is asked again every ten seconds; one whose supervisor cannot
 * report a monitor, or that is gone, is not asked again until reopened.
 */
export function happyAgentComputerMonitorStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly computerId: string;
}): HappyAgentSystemMonitorStore {
    const path = `v0/computers/${encodeURIComponent(deps.computerId)}/monitor`;
    return happyAgentSystemMonitorReaderStoreCreate({
        async read(signal) {
            try {
                const answer = await answerWithin(deps.request("GET", path), signal);
                if (answer === TIMED_OUT)
                    return unavailable("reconnecting", UNREACHABLE, {
                        kind: "timer",
                        ms: RECONNECT_DELAY_MS,
                    });
                return { kind: "sample", sample: sampleRead(recordOf(answer).sample) };
            } catch (error) {
                if (error instanceof SampleUnreadable)
                    return unavailable(
                        "reconnecting",
                        "Happy Cloud sent a sample this version of Happy can't read. It retries automatically.",
                        { kind: "timer", ms: RECONNECT_DELAY_MS },
                    );
                const status = error instanceof HappyCloudRequestRefusal ? error.status : undefined;
                // A computer the reader may no longer see is as gone as a deleted one.
                if (status === 404 || status === 403)
                    return unavailable("missing", null, { kind: "stop" });
                if (status === 409)
                    return unavailable("offline", null, { kind: "timer", ms: OFFLINE_DELAY_MS });
                if (status === 501) return unavailable("unsupported", null, { kind: "stop" });
                return unavailable("reconnecting", UNREACHABLE, {
                    kind: "timer",
                    ms: RECONNECT_DELAY_MS,
                });
            }
        },
    });
}
