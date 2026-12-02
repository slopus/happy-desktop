import {
    analyticsHostAllowed,
    analyticsHostLoopback,
    ANALYTICS_REQUEST,
    POSTHOG_HOST,
} from "./analyticsClient";

/** Every PostHog feature flag the desktop asks for. Nothing else is evaluated or kept. */
export const ANALYTICS_FLAG_KEYS = ["happy-cloud-onboarding"] as const;

export type AnalyticsFlagKey = (typeof ANALYTICS_FLAG_KEYS)[number];

/** What the flags were for one install ID: on or off for each key, off for any it did not say. */
export type AnalyticsFlags = Readonly<Record<AnalyticsFlagKey, boolean>>;

export interface AnalyticsFlagsReader {
    /**
     * Asks once for this install ID and keeps the answer in memory; asked
     * again, for the same install ID, it answers from memory. Undefined when
     * nothing may be asked or the request failed; a failure is not retried.
     */
    read(): Promise<AnalyticsFlags | undefined>;
}

export interface AnalyticsFlagsOptions {
    /** The project's public key. Absent means nothing is ever asked. */
    readonly apiKey: string | undefined;
    /** As `AnalyticsClientOptions.host`: an https host, or an http one on this machine. */
    readonly host?: string;
    /** This installation's random identity, asked for only right before the request. */
    readonly distinctId: () => string;
    /** Read right before the request, so analytics turned off asks nothing. */
    readonly enabled: () => boolean;
}

const FLAGS_OFF: AnalyticsFlags = Object.fromEntries(
    ANALYTICS_FLAG_KEYS.map((key) => [key, false]),
) as Record<AnalyticsFlagKey, boolean>;

/** Only the keys the desktop asks for, and only a plain `true` turns one on. */
function flagsOf(body: unknown): AnalyticsFlags | undefined {
    if (typeof body !== "object" || body === null) return undefined;
    const flags = (body as { readonly flags?: unknown }).flags;
    if (typeof flags !== "object" || flags === null) return undefined;
    const read: Record<AnalyticsFlagKey, boolean> = { ...FLAGS_OFF };
    for (const key of ANALYTICS_FLAG_KEYS) {
        const flag = (flags as Readonly<Record<string, unknown>>)[key];
        read[key] =
            typeof flag === "object" &&
            flag !== null &&
            (flag as { readonly enabled?: unknown }).enabled === true;
    }
    return read;
}

/**
 * The desktop's feature flags: one direct `POST /flags/?v=2` with the install
 * ID and nothing else about the person, under the same rules as every event
 * (no cookie, no referrer, no redirect, no location, no person profile, and
 * nothing from a window driven by automation). Asked once per install ID; the
 * answer lives in memory only.
 */
export function analyticsFlagsCreate(options: AnalyticsFlagsOptions): AnalyticsFlagsReader {
    const host = options.host ?? POSTHOG_HOST;
    const allowed = analyticsHostAllowed(host);
    const loopback = options.host !== undefined && analyticsHostLoopback(options.host);
    let asked: {
        readonly distinctId: string;
        readonly answer: Promise<AnalyticsFlags | undefined>;
    } = { distinctId: "", answer: Promise.resolve(undefined) };
    return {
        read() {
            const apiKey = options.apiKey;
            if (!allowed || apiKey === undefined || apiKey.length === 0 || !options.enabled())
                return Promise.resolve(undefined);
            if (!loopback && typeof navigator !== "undefined" && navigator.webdriver)
                return Promise.resolve(undefined);
            const distinctId = options.distinctId();
            if (asked.distinctId === distinctId) return asked.answer;
            const answer = fetch(`${host}/flags/?v=2`, {
                ...ANALYTICS_REQUEST,
                body: JSON.stringify({
                    api_key: apiKey,
                    distinct_id: distinctId,
                    flag_keys_to_evaluate: ANALYTICS_FLAG_KEYS,
                    geoip_disable: true,
                }),
            })
                .then(async (response) =>
                    response.ok ? flagsOf(await response.json()) : undefined,
                )
                .catch(() => undefined);
            asked = { distinctId, answer };
            return answer;
        },
    };
}
