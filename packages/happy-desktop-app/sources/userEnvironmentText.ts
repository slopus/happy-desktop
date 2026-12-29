import {
    formatDate,
    formatList,
    formatLocale,
    formatNumber,
    formatTime,
    t,
} from "happy-desktop-i18n";
import type { UserLocation, UserSharedEnvironment } from "happy-desktop-state";
import { localAgoTime, type HappyAgentUserProfileEnvironment } from "happy-desktop-ui";

/** How many of someone's languages are named; the rest are ones they rarely want. */
const LANGUAGES_SHOWN = 3;

/** A language's or country's name in the window's language, or nothing for a code it does not know. */
function nameOf(type: "language" | "region", code: string): string | undefined {
    try {
        return new Intl.DisplayNames(formatLocale(), { type, fallback: "none" }).of(code);
    } catch {
        return undefined;
    }
}

/** The language alone, with its script where that tells two apart, and not whose variant it is. */
function languageOf(code: string): string | undefined {
    try {
        const { language, script } = new Intl.Locale(code);
        return nameOf("language", script === undefined ? language : `${language}-${script}`);
    } catch {
        return undefined;
    }
}

/** "3:40 PM · Central European Time", led by the weekday where it is another day there. */
function localTimeText(timeZone: string, now: number): string | undefined {
    try {
        const day = (zone?: string) =>
            formatDate(now, { day: "numeric", ...(zone ? { timeZone: zone } : {}) });
        const time = formatTime(now, {
            hour: "numeric",
            minute: "2-digit",
            timeZone,
            ...(day(timeZone) === day() ? {} : { weekday: "short" }),
        });
        const zone = new Intl.DateTimeFormat(formatLocale(), {
            timeZone,
            timeZoneName: "longGeneric",
        })
            .formatToParts(now)
            .find((part) => part.type === "timeZoneName")?.value;
        return [time, zone].filter(Boolean).join(" · ");
    } catch {
        // A zone this runtime does not know.
        return undefined;
    }
}

function distanceText(meters: number): string {
    const kilometers = meters >= 1_000;
    return formatNumber(kilometers ? meters / 1_000 : Math.max(1, Math.round(meters)), {
        style: "unit",
        unit: kilometers ? "kilometer" : "meter",
        unitDisplay: "short",
        maximumFractionDigits: meters >= 10_000 || !kilometers ? 0 : 1,
    });
}

/** Where they are and how precisely that is known, or nothing when it names nothing. */
function locationText(location: UserLocation): string | undefined {
    const words = t().app.profile;
    const country =
        location.country === null
            ? undefined
            : (nameOf("region", location.country) ?? location.country);
    const city = location.city ?? location.region ?? undefined;
    const place =
        city !== undefined && country !== undefined
            ? words.cityCountry({ city, country })
            : (city ?? country);
    if (location.source === "network") return place ? words.placeNetwork({ place }) : undefined;
    if (location.accuracyMeters === null) return place ? words.placeDevice({ place }) : undefined;
    const distance = distanceText(location.accuracyMeters);
    return place ? words.placeDeviceWithin({ place, distance }) : words.deviceWithin({ distance });
}

/** What a profile says of someone's device, time, languages and place; what is unknown is left out. */
export function userEnvironmentText(
    environment: UserSharedEnvironment,
    now: number,
): HappyAgentUserProfileEnvironment | undefined {
    const { deviceKind, lastActiveAt, location, timeZone } = environment;
    const devices = t().app.devices;
    const localTime = timeZone === null ? undefined : localTimeText(timeZone, now);
    const languages = [
        ...new Set((environment.languages ?? []).flatMap((code) => languageOf(code) ?? [])),
    ].slice(0, LANGUAGES_SHOWN);
    const device = [
        deviceKind === null
            ? undefined
            : {
                  phone: devices.phone,
                  tablet: devices.tablet,
                  desktop: devices.computer,
                  web: devices.browser,
              }[deviceKind],
        lastActiveAt === null ? undefined : localAgoTime(lastActiveAt, now),
    ]
        .filter(Boolean)
        .join(" · ");
    const place = location === null ? undefined : locationText(location);
    const coordinates =
        location === null || location.latitude === null || location.longitude === null
            ? undefined
            : [location.latitude, location.longitude]
                  .map((degrees) =>
                      formatNumber(degrees, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                      }),
                  )
                  .join(" · ");
    const shown = {
        ...(localTime ? { localTime } : {}),
        ...(languages.length > 0 ? { languages: formatList(languages) } : {}),
        ...(device ? { device } : {}),
        ...(place ? { location: place } : {}),
        ...(coordinates ? { coordinates } : {}),
    };
    return Object.keys(shown).length === 0 ? undefined : shown;
}
