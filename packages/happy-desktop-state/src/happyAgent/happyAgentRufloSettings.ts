import type { UserSettingValue } from "@slopus/happy-agent-client";
import type { UserError } from "../types.js";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsSource,
} from "./happyAgentUserSettings.js";

/** The only usage limit Ruflo knows: stay on the standard rate and stop at the mission's limit. */
export type HappyAgentRufloUsageLimit = "standard-stop";
/** The only way Ruflo stops: keep work and checkpoints, and resume natively. */
export type HappyAgentRufloOnDisable = "keep-resume";

/** One person's Ruflo preference, shared by every device they sign in on. */
export interface HappyAgentRufloSettings {
    /** The general switch. Off by default; while off, no Ruflo process starts anywhere. */
    readonly enabled: boolean;
    /** Extra agents Ruflo may run per mission. */
    readonly maxAgents: number;
    readonly usageLimit: HappyAgentRufloUsageLimit;
    /** Projects Ruflo may work in; none until some are chosen. */
    readonly projects: readonly string[];
    readonly onDisable: HappyAgentRufloOnDisable;
}

export type HappyAgentRufloSettingsSnapshot =
    | { readonly status: "loading"; readonly error?: UserError }
    | { readonly status: "unsupported" }
    | {
          readonly status: "ready";
          readonly settings: HappyAgentRufloSettings;
          readonly online: boolean;
          readonly saving: boolean;
          readonly error?: UserError;
          readonly saveError?: UserError;
      };

/** The authenticated person's Ruflo preference on one Happy Agent. */
export interface HappyAgentRufloSettingsStore {
    get(): HappyAgentRufloSettingsSnapshot;
    subscribe(listener: () => void): () => void;
    rufloEnabledUpdate(enabled: boolean): void;
    [Symbol.dispose](): void;
}

/** The person's Ruflo user setting, for every client that shows Ruflo; absent or `null` is the default. */
export const HAPPY_AGENT_RUFLO_SETTING_KEY = "happy-desktop.ruflo";

export const HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT: HappyAgentRufloSettings = {
    enabled: false,
    maxAgents: 4,
    usageLimit: "standard-stop",
    projects: [],
    onDisable: "keep-resume",
};

/** Reads a stored value field by field; a field it cannot read keeps its default. */
export function happyAgentRufloSettingsParse(value: UserSettingValue | undefined) {
    const fallback = HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT;
    if (typeof value !== "object" || value === null || Array.isArray(value)) return fallback;
    const maxAgents = value["maxAgents"];
    const projects = value["projects"];
    return {
        enabled: value["enabled"] === true,
        maxAgents:
            typeof maxAgents === "number" && Number.isInteger(maxAgents) && maxAgents >= 1
                ? maxAgents
                : fallback.maxAgents,
        usageLimit: fallback.usageLimit,
        projects: Array.isArray(projects)
            ? projects.filter((project): project is string => typeof project === "string")
            : fallback.projects,
        onDisable: fallback.onDisable,
    } satisfies HappyAgentRufloSettings;
}

function settingsEqual(left: HappyAgentRufloSettings, right: HappyAgentRufloSettings): boolean {
    return (
        left.enabled === right.enabled &&
        left.maxAgents === right.maxAgents &&
        left.usageLimit === right.usageLimit &&
        left.onDisable === right.onDisable &&
        left.projects.length === right.projects.length &&
        left.projects.every((project, index) => project === right.projects[index])
    );
}

/** The default is stored as a clear, so a person who never changed it holds nothing. */
function settingsEncode(settings: HappyAgentRufloSettings): UserSettingValue {
    if (settingsEqual(settings, HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT)) return null;
    return {
        enabled: settings.enabled,
        maxAgents: settings.maxAgents,
        usageLimit: settings.usageLimit,
        projects: [...settings.projects],
        onDisable: settings.onDisable,
    };
}

const CONNECTION = "connection";
const LOADING: HappyAgentRufloSettingsSnapshot = { status: "loading" };
const UNSUPPORTED: HappyAgentRufloSettingsSnapshot = { status: "unsupported" };

/** No device fallback: the preference follows the person, so only the server keeps it. */
export function happyAgentRufloSettingsStoreCreate(
    source: HappyAgentUserSettingsSource,
): HappyAgentRufloSettingsStore {
    const key = HAPPY_AGENT_RUFLO_SETTING_KEY;
    const driver = happyAgentUserSettingsCreate<HappyAgentRufloSettings>({
        empty: HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT,
        equal: settingsEqual,
        keyAccept: (candidate) => candidate === key,
        decode: (values) => happyAgentRufloSettingsParse(values.get(key)),
        encode: (settings) => new Map([[key, settingsEncode(settings)]]),
        deviceParse: () => HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT,
        deviceSerialize: () => undefined,
    });
    const listeners = new Set<() => void>();
    let disposed = false;
    let starting = false;
    let stop: (() => void) | undefined;
    let previous: ReturnType<typeof driver.get> | undefined;
    let snapshot: HappyAgentRufloSettingsSnapshot = LOADING;
    const get = (): HappyAgentRufloSettingsSnapshot => {
        const current = driver.get();
        if (previous === current) return snapshot;
        previous = current;
        const entry = current.connections.get(CONNECTION);
        if (!entry || entry.support === "unknown")
            snapshot = entry?.readError ? { status: "loading", error: entry.readError } : LOADING;
        else if (entry.support === "unsupported") snapshot = UNSUPPORTED;
        else
            snapshot = {
                status: "ready",
                settings: entry.choices,
                online: entry.online,
                saving: entry.saving,
                ...(entry.readError ? { error: entry.readError } : {}),
                ...(entry.saveError ? { saveError: entry.saveError } : {}),
            };
        return snapshot;
    };
    const release = (): void => {
        const releaseFollow = stop;
        stop = undefined;
        releaseFollow?.();
    };
    const saving = (): boolean => driver.get().connections.get(CONNECTION)?.saving === true;
    const unsubscribe = driver.subscribe(() => {
        for (const listener of listeners) listener();
        // Keep a submitted write alive if every reader closes before the server acknowledges it.
        if (listeners.size === 0 && !saving()) release();
    });
    return {
        get,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (!stop && !starting) {
                starting = true;
                try {
                    const releaseFollow = driver.connectionFollow(CONNECTION, source);
                    // Starting the driver notifies synchronously, so a listener may
                    // already have disposed the store or released the last lease.
                    if (disposed || (listeners.size === 0 && !saving())) releaseFollow();
                    else stop = releaseFollow;
                } finally {
                    starting = false;
                }
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0 && !saving()) release();
            };
        },
        rufloEnabledUpdate(enabled) {
            const current = get();
            if (disposed || current.status !== "ready" || !current.online || current.saving) return;
            driver.choicesUpdate(CONNECTION, { ...current.settings, enabled });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            unsubscribe();
            listeners.clear();
            release();
        },
    };
}
