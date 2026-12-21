import { app, nativeTheme, screen } from "electron";
import { availableParallelism, totalmem } from "node:os";
import { happyCloudHardwareRead, happyCloudLabel } from "./happyCloudDevice";

/** The header's JSON may take this many bytes before it is encoded. */
const CONTEXT_BYTES_MAX = 4096;
const VALUE_MAX = 64;
const PREFERRED_LANGUAGES_MAX = 8;

const WEEKDAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
] as const;

type ContextValue = string | number | readonly string[];

/** `Intl.Locale#getWeekInfo`, or the older `weekInfo` getter, where the runtime has either. */
interface LocaleWeekInfo {
    getWeekInfo?: () => { readonly firstDay?: number };
    weekInfo?: { readonly firstDay?: number };
}

function attempt<T>(read: () => T): T | undefined {
    try {
        return read();
    } catch {
        return undefined;
    }
}

/** The system locale, with the system's region when the locale names none. */
function localeRead(systemLocale: string, region: string): Intl.Locale | undefined {
    const locale = attempt(() => new Intl.Locale(systemLocale));
    if (!locale) return undefined;
    return locale.region || !region ? locale : attempt(() => new Intl.Locale(locale, { region }));
}

/**
 * What this computer says about the person's language, region, clock and
 * device, for the onboarding chat's agent: `Happy-Onboarding-Context`, the
 * base64url of its JSON. Only what is known is named; `appLanguage` is the
 * window's own language. Undefined when nothing could be read.
 */
export async function happyCloudOnboardingContextHeader(input: {
    readonly appVersion: string;
    readonly appLanguage?: string;
}): Promise<string | undefined> {
    const context: Record<string, ContextValue> = {};
    const text = (key: string, value: string | undefined) => {
        const kept = value === undefined ? "" : happyCloudLabel(value, VALUE_MAX);
        if (kept) context[key] = kept;
    };
    const whole = (key: string, value: number | undefined) => {
        if (value !== undefined && Number.isSafeInteger(value)) context[key] = value;
    };

    const { model, osVersion } = await happyCloudHardwareRead();
    const systemLocale = attempt(() => app.getSystemLocale()) ?? "";
    const countryCode = (attempt(() => app.getLocaleCountryCode()) ?? "").toUpperCase();
    const region = /^[A-Z]{2}$/u.test(countryCode)
        ? countryCode
        : (attempt(() => new Intl.Locale(systemLocale).region) ?? "");
    const locale = localeRead(systemLocale, region);
    const dates = attempt(() => new Intl.DateTimeFormat(locale?.toString()).resolvedOptions());
    const hourCycle = attempt(
        () =>
            new Intl.DateTimeFormat(locale?.toString(), { hour: "numeric" }).resolvedOptions()
                .hourCycle,
    );
    const week = locale as (Intl.Locale & LocaleWeekInfo) | undefined;
    const firstDay = attempt(() => (week?.getWeekInfo?.() ?? week?.weekInfo)?.firstDay);

    text("app_language", input.appLanguage);
    const preferred = (attempt(() => app.getPreferredSystemLanguages()) ?? [])
        .map((language) => happyCloudLabel(language, VALUE_MAX))
        .filter((language) => language !== "")
        .slice(0, PREFERRED_LANGUAGES_MAX);
    if (preferred.length > 0) context.preferred_languages = preferred;
    text("locale", systemLocale || dates?.locale);
    text("region", /^[A-Z]{2}$/u.test(region) ? region : undefined);
    text("time_zone", dates?.timeZone);
    whole("utc_offset_minutes", -new Date().getTimezoneOffset());
    text(
        "hour_cycle",
        hourCycle === "h11" || hourCycle === "h12"
            ? "h12"
            : hourCycle === "h23" || hourCycle === "h24"
              ? "h23"
              : undefined,
    );
    text("first_day_of_week", firstDay === undefined ? undefined : WEEKDAYS[firstDay - 1]);
    text("calendar", dates?.calendar);

    text("store", process.mas ? "mac_app_store" : app.isPackaged ? "direct" : "dev");
    text(
        "os_name",
        process.platform === "darwin"
            ? "macOS"
            : process.platform === "win32"
              ? "Windows"
              : process.platform === "linux"
                ? "Linux"
                : undefined,
    );
    text("os_version", osVersion);
    text("device_model", model);
    text("device_manufacturer", process.platform === "darwin" ? "Apple" : undefined);
    // An Intel build on Apple silicon still runs on an arm64 computer.
    text("cpu_arch", app.runningUnderARM64Translation ? "arm64" : process.arch);
    whole(
        "cpu_cores",
        attempt(() => availableParallelism()),
    );
    const memory = Math.round(totalmem() / 1024 ** 3);
    if (memory > 0) whole("memory_gb", memory);

    text("app_version", input.appVersion);
    const display = attempt(() => screen.getPrimaryDisplay());
    if (display)
        text(
            "screen",
            `${display.size.width}x${display.size.height}@${Number(display.scaleFactor.toFixed(2))}`,
        );
    text("appearance", nativeTheme.shouldUseDarkColors ? "dark" : "light");

    // Over the limit, the last-named facts go first.
    const keys = Object.keys(context);
    let json = JSON.stringify(context);
    while (keys.length > 0 && Buffer.byteLength(json, "utf8") > CONTEXT_BYTES_MAX) {
        delete context[keys.pop() as string];
        json = JSON.stringify(context);
    }
    return keys.length === 0 ? undefined : Buffer.from(json, "utf8").toString("base64url");
}
