import { createStore } from "zustand/vanilla";
import { UserError } from "../types.js";
import { happyAgentCloudRouteMissing } from "./happyAgentCloudProviders.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { deepEqual } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

export type HappyCloudDeviceKind = "phone" | "tablet" | "desktop" | "web";

/** A server one of the device's sign-ins is for. */
export interface HappyCloudDeviceServer {
    readonly id: string;
    readonly name: string;
}

/**
 * One device signed in to the person's Happy account, as `GET /v0/me/devices`
 * lists it: its sign-ins grouped by the installation that made them. The
 * description is what the device said of itself; an old sign-in has none.
 */
export interface HappyCloudDevice {
    readonly id: string;
    /** One of its sign-ins is the one this window is signed in with. */
    readonly current: boolean;
    readonly name?: string;
    readonly kind?: HappyCloudDeviceKind;
    readonly platform?: string;
    readonly model?: string;
    readonly osVersion?: string;
    readonly appVersion?: string;
    /** The servers it is signed in to. */
    readonly servers: readonly HappyCloudDeviceServer[];
    /** It also holds a session for the account itself. */
    readonly account: boolean;
    /** When its first sign-in began (epoch ms). */
    readonly createdAt: number;
    /** When it last used any of its sign-ins (epoch ms), to within 15 minutes. */
    readonly lastUsedAt: number;
}

export interface HappyCloudDevicesSnapshot {
    /** Until the first answer lands. */
    readonly loading: boolean;
    /** Most recently used first. */
    readonly devices: readonly HappyCloudDevice[];
    /** When the list last landed (epoch ms), what its last-use times are told against. */
    readonly readAt?: number;
    /** Why the last read failed; the last list read stays. */
    readonly error?: UserError;
}

/**
 * Settings › Devices on Happy Cloud: every device signed in to the person's
 * account. The server has no realtime channel for sign-ins, so this reads the
 * list while it is watched, and again every half minute, and stops when the
 * page is left.
 */
export interface HappyCloudDevicesStore {
    get(): HappyCloudDevicesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the list at once while it is watched, as after signing a phone in from here. */
    devicesChanged(): void;
    [Symbol.dispose](): void;
}

export interface HappyCloudDevicesStoreDeps {
    readonly request: HappyCloudRequest;
    /** How often the list is read again while watched. */
    readonly intervalMs?: number;
}

const DEVICES_INTERVAL_MS = 30_000;
const KINDS: ReadonlySet<string> = new Set(["phone", "tablet", "desktop", "web"]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function text(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

function timeOf(value: unknown): number | undefined {
    if (typeof value !== "string") return undefined;
    const at = Date.parse(value);
    return Number.isFinite(at) ? at : undefined;
}

function serverRead(value: unknown): HappyCloudDeviceServer | undefined {
    const server = recordOf(value);
    const id = text(server?.id);
    const name = text(server?.name);
    return id && name ? { id, name } : undefined;
}

/** A device from the list; one the page can't read is left out. */
function deviceRead(value: unknown): HappyCloudDevice | undefined {
    const device = recordOf(value);
    if (!device) return undefined;
    const id = text(device.id);
    const createdAt = timeOf(device.createdAt);
    const lastUsedAt = timeOf(device.lastUsedAt);
    if (!id || createdAt === undefined || lastUsedAt === undefined) return undefined;
    const name = text(device.name);
    const kind = text(device.kind);
    const platform = text(device.platform);
    const model = text(device.model);
    const osVersion = text(device.osVersion);
    const appVersion = text(device.appVersion);
    const servers = Array.isArray(device.servers)
        ? device.servers
              .map(serverRead)
              .filter((server): server is HappyCloudDeviceServer => server !== undefined)
        : [];
    return {
        id,
        current: device.current === true,
        ...(name ? { name } : {}),
        ...(kind && KINDS.has(kind) ? { kind: kind as HappyCloudDeviceKind } : {}),
        ...(platform ? { platform } : {}),
        ...(model ? { model } : {}),
        ...(osVersion ? { osVersion } : {}),
        ...(appVersion ? { appVersion } : {}),
        servers,
        account: device.account === true,
        createdAt,
        lastUsedAt,
    };
}

function devicesRead(value: unknown): readonly HappyCloudDevice[] {
    const list = recordOf(value)?.devices;
    if (!Array.isArray(list)) throw new UserError(t().desktop.providerCredentials.noDeviceList);
    return list
        .map(deviceRead)
        .filter((device): device is HappyCloudDevice => device !== undefined);
}

function errorOf(error: unknown): UserError {
    if (happyAgentCloudRouteMissing(error))
        return new UserError(t().desktop.devices.unsupported, "unsupported");
    return error instanceof UserError
        ? error
        : new UserError(t().desktop.devices.unreadable, undefined, error);
}

const LOADING: HappyCloudDevicesSnapshot = { loading: true, devices: [] };

export function happyCloudDevicesStoreCreate(
    deps: HappyCloudDevicesStoreDeps,
): HappyCloudDevicesStore {
    const store = createStore<HappyCloudDevicesSnapshot>()(() => LOADING);
    const listeners = new Set<() => void>();
    const intervalMs = deps.intervalMs ?? DEVICES_INTERVAL_MS;
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    /** Only the newest answer may land, and none after the page is left. */
    let ticket = 0;

    const landError = (error: unknown): void => {
        const current = store.getState();
        store.setState(
            {
                loading: false,
                devices: current.devices,
                ...(current.readAt === undefined ? {} : { readAt: current.readAt }),
                error: errorOf(error),
            },
            true,
        );
    };

    const read = (): void => {
        const mine = ++ticket;
        void deps.request("GET", "v0/me/devices").then(
            (answer) => {
                if (disposed || mine !== ticket) return;
                let devices: readonly HappyCloudDevice[];
                try {
                    devices = devicesRead(answer);
                } catch (error) {
                    landError(error);
                    return;
                }
                const current = store.getState();
                // An equal list keeps its identity, so nothing downstream redraws.
                const next = deepEqual(current.devices, devices) ? current.devices : devices;
                store.setState({ loading: false, devices: next, readAt: Date.now() }, true);
            },
            (error: unknown) => {
                if (disposed || mine !== ticket) return;
                landError(error);
            },
        );
    };

    const start = (): void => {
        if (disposed || timer !== undefined) return;
        read();
        timer = setInterval(read, intervalMs);
    };

    const stop = (): void => {
        if (timer !== undefined) clearInterval(timer);
        timer = undefined;
        ticket++;
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) start();
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        devicesChanged() {
            if (timer !== undefined) read();
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}

/** A store for where there is no Happy Cloud: nothing is ever read. */
export const happyCloudDevicesStoreNoop: HappyCloudDevicesStore = {
    get: () => LOADING,
    subscribe: () => () => undefined,
    devicesChanged: () => undefined,
    [Symbol.dispose]: () => undefined,
};
