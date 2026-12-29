import type {
    HappyDeviceLocationHost,
    HappyDeviceLocationPersistence,
    HappyDeviceLocationReading,
    HappyDeviceLocationRecord,
} from "happy-desktop-state";
import { desktopEnvironmentWatch } from "./desktopEnvironment";

/**
 * What a shell has to offer for this device's location to be read at all. On macOS the page
 * cannot bring up the system's question itself, so a request made before it was answered times
 * out. No shell offers this yet, and the setting stays hidden until one does.
 */
export interface DesktopDeviceLocationShell {
    readonly deviceLocation?: {
        /**
         * Whether the system lets Happy read the location while it is in use. Shows the system's
         * question only when `ask` is true and it was never answered.
         */
        access(ask: boolean): Promise<boolean>;
    };
}

const STORAGE_KEY = "happy.device-location.v1";
/** How long the system may take to find out where the device is. */
const READING_LIMIT_MS = 30_000;

/**
 * The choice on this device, per server and account, in the window's own storage. It holds no
 * location. A window that cannot keep it shares nothing past its own life.
 */
export function desktopDeviceLocationPersistence(
    target: Pick<Window, "localStorage" | "addEventListener" | "removeEventListener">,
): HappyDeviceLocationPersistence {
    const listeners = new Set<() => void>();
    let memory: Record<string, HappyDeviceLocationRecord> = {};
    const load = (): Record<string, HappyDeviceLocationRecord> => {
        try {
            const value: unknown = JSON.parse(target.localStorage.getItem(STORAGE_KEY) ?? "{}");
            if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
            return Object.fromEntries(
                Object.entries(value).flatMap(([key, entry]: [string, unknown]) => {
                    if (typeof entry !== "object" || entry === null) return [];
                    const record = entry as Partial<Record<string, unknown>>;
                    return [
                        [
                            key,
                            {
                                sharing: record.sharing === true,
                                held: record.held === true,
                                denied: record.denied === true,
                                ...(typeof record.reportedAt === "number"
                                    ? { reportedAt: record.reportedAt }
                                    : {}),
                            },
                        ],
                    ];
                }),
            );
        } catch {
            return memory;
        }
    };
    const save = (records: Record<string, HappyDeviceLocationRecord>): void => {
        memory = records;
        try {
            target.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
        } catch {
            // Kept for this run only.
        }
        for (const listener of listeners) listener();
    };
    const stored = (event: StorageEvent): void => {
        if (event.key === STORAGE_KEY || event.key === null)
            for (const listener of listeners) listener();
    };
    return {
        read: (key) => load()[key],
        write: (key, record) => save({ ...load(), [key]: record }),
        permissionLost() {
            save(
                Object.fromEntries(
                    Object.entries(load()).map(([key, record]) => [
                        key,
                        record.sharing ? { ...record, sharing: false, denied: true } : record,
                    ]),
                ),
            );
        },
        subscribe(listener) {
            if (listeners.size === 0) target.addEventListener("storage", stored);
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) target.removeEventListener("storage", stored);
            };
        },
    };
}

/** One approximate reading, new rather than cached, and nothing followed after it. */
function readingTake(geolocation: Geolocation): Promise<HappyDeviceLocationReading> {
    return new Promise((resolve) => {
        geolocation.getCurrentPosition(
            ({ coords, timestamp }) =>
                resolve(
                    Number.isFinite(coords.accuracy) &&
                        coords.accuracy >= 0 &&
                        coords.accuracy <= 20_000_000
                        ? {
                              kind: "position",
                              position: {
                                  latitude: coords.latitude,
                                  longitude: coords.longitude,
                                  accuracyMeters: coords.accuracy,
                                  observedAt: Math.round(timestamp),
                              },
                          }
                        : { kind: "unavailable" },
                ),
            (error) =>
                resolve({
                    kind: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
                }),
            { enableHighAccuracy: false, maximumAge: 0, timeout: READING_LIMIT_MS },
        );
    });
}

let persistence: HappyDeviceLocationPersistence | undefined;

/** This window's location service for one server, or nothing where the shell offers none. */
export function desktopDeviceLocation(
    target: Window,
    serverId: string,
    environment: HappyDeviceLocationHost["environment"],
): HappyDeviceLocationHost | undefined {
    const shell = (target.happyDesktop as DesktopDeviceLocationShell | undefined)?.deviceLocation;
    if (shell === undefined) return undefined;
    return {
        serverId,
        persistence: (persistence ??= desktopDeviceLocationPersistence(target)),
        access: (ask) => shell.access(ask),
        read: () => readingTake(target.navigator.geolocation),
        environment,
        foreground: {
            active: () =>
                target.document.visibilityState === "visible" && target.document.hasFocus(),
            subscribe: (listener) => desktopEnvironmentWatch(target, listener),
        },
    };
}
