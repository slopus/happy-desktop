import type { UserDeviceKind, UserLocation, UserSharedEnvironment } from "happy-desktop-client";

const KINDS: ReadonlySet<string> = new Set(["phone", "tablet", "desktop", "web"]);
const PRECISIONS: ReadonlySet<string> = new Set([
    "exact",
    "approximate",
    "city",
    "region",
    "country",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

function numberOf(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function locationRead(value: unknown, own: boolean): UserLocation | null {
    const location = recordOf(value);
    const source = location?.source;
    const precision = location?.precision;
    const observedAt = numberOf(location?.observedAt);
    if (
        location === undefined ||
        (source !== "device" && source !== "network") ||
        typeof precision !== "string" ||
        !PRECISIONS.has(precision) ||
        observedAt === null
    )
        return null;
    return {
        source,
        precision: precision as UserLocation["precision"],
        accuracyMeters: source === "device" ? numberOf(location.accuracyMeters) : null,
        latitude: own ? numberOf(location.latitude) : null,
        longitude: own ? numberOf(location.longitude) : null,
        city: textOf(location.city),
        region: textOf(location.region),
        country: textOf(location.country),
        observedAt,
    };
}

/**
 * The `environment` of a profile, or nothing where the server gives none. Coordinates are kept
 * only for the reader's `own`, whatever the server sent.
 */
export function userEnvironmentRead(
    value: unknown,
    own: boolean,
): UserSharedEnvironment | undefined {
    const environment = recordOf(value);
    if (environment === undefined) return undefined;
    const kind = environment.deviceKind;
    const languages = Array.isArray(environment.languages)
        ? environment.languages.filter(
              (language): language is string => typeof language === "string" && language !== "",
          )
        : [];
    return {
        deviceKind: typeof kind === "string" && KINDS.has(kind) ? (kind as UserDeviceKind) : null,
        lastActiveAt: numberOf(environment.lastActiveAt),
        timeZone: textOf(environment.timeZone),
        languages: languages.length === 0 ? null : languages,
        location: locationRead(environment.location, own),
    };
}
