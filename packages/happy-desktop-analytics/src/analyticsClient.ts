import {
    ANALYTICS_COMMON_RULES,
    ANALYTICS_EVENT_NAMES,
    ANALYTICS_EVENT_RULES,
    ANALYTICS_INSTALL_ID_PATTERN,
    ANALYTICS_VALUE_PATTERNS,
    analyticsRuleOf,
    analyticsValueAllowed,
    type AnalyticsEventName,
    type AnalyticsEventProperties,
    type AnalyticsPropertyRule,
} from "./analyticsCatalog";

/** PostHog's US ingestion host, shared with the phones' project. */
const POSTHOG_HOST = "https://us.i.posthog.com";

/** Which client sent an event, as the shared spec names it. */
const ANALYTICS_LIB = "happy-desktop";

/** The PostHog fields every event carries beside its catalog properties, and nothing else. */
export const ANALYTICS_ENVELOPE_PROPERTY_NAMES: ReadonlySet<string> = new Set([
    "distinct_id",
    "$insert_id",
    "$lib",
    "$process_person_profile",
    "$ip",
    "$geoip_disable",
]);

export interface AnalyticsTrackOptions {
    /**
     * Sends this one event with `keepalive`, for the moment the window is
     * going away and an ordinary request in flight would be cut off.
     */
    readonly beacon?: boolean;
}

export interface AnalyticsClient {
    track<E extends AnalyticsEventName>(
        event: E,
        properties: AnalyticsEventProperties<E>,
        options?: AnalyticsTrackOptions,
    ): void;
    /**
     * Asks PostHog which of `keys` are on for this installation, describing it
     * with `properties`, the common fields its events carry (see
     * `analyticsFlagProperties`). Absent on a client that cannot ask, such as
     * a test's.
     */
    flagsAsk?(
        keys: readonly string[],
        properties?: Readonly<Record<string, unknown>>,
    ): Promise<ReadonlySet<string>>;
}

export interface AnalyticsClientOptions {
    /** The project's public key. Absent means nothing is ever sent or asked. */
    readonly apiKey: string | undefined;
    /**
     * Where events go instead of PostHog, for checking them: an https host, or
     * an http one on this machine, without credentials. Any other sends nothing.
     */
    readonly host?: string;
    /**
     * This installation's random identity; never derived from anything about
     * the person. Asked for only right before a request that may go.
     */
    readonly distinctId: () => string;
    /** Read right before every request, so turning analytics off stops the next one. */
    readonly enabled: () => boolean;
}

/**
 * Whether a host override is this machine's own capture endpoint. Only such a
 * host may receive what a development or automated window would otherwise
 * never send.
 */
export function analyticsHostLoopback(host: string): boolean {
    const url = urlOf(host);
    return url !== undefined && LOOPBACK_HOSTNAMES.has(url.hostname);
}

function urlOf(host: string): URL | undefined {
    try {
        return new URL(host);
    } catch {
        return undefined;
    }
}

const LOOPBACK_HOSTNAMES: ReadonlySet<string> = new Set(["127.0.0.1", "[::1]", "::1", "localhost"]);

/** An https host, or an http one on this machine, with no credentials in it. */
function hostAllowed(host: string): boolean {
    const url = urlOf(host);
    if (url === undefined || url.username !== "" || url.password !== "") return false;
    return (
        url.protocol === "https:" ||
        (url.protocol === "http:" && LOOPBACK_HOSTNAMES.has(url.hostname))
    );
}

/** Every request: no cookie, no referrer, and no following a redirect anywhere else. */
const REQUEST: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
};

/** One event as `/batch/` takes it. */
export interface AnalyticsBatchEvent {
    readonly event: string;
    readonly timestamp: string;
    readonly properties: Readonly<Record<string, unknown>>;
}

/**
 * Whether the identity fields describe one account as the catalog's
 * `identity` section does: an account with no hash of its own is the install
 * ID's, and only a Happy Cloud server has a role.
 */
function identityConsistent(properties: Readonly<Record<string, unknown>>, distinctId: string) {
    const identity = properties.happy_identity;
    switch (properties.account_kind) {
        case "happy_cloud":
        case "my_computer":
            if (
                identity !== distinctId &&
                !(typeof identity === "string" && ANALYTICS_VALUE_PATTERNS.hash.test(identity))
            )
                return false;
            return properties.account_kind === "happy_cloud" || properties.member_role === null;
        case "team_server":
        case "none":
            return (
                identity === distinctId &&
                properties.connection_hash === null &&
                properties.member_role === null
            );
        default:
            return false;
    }
}

/** Whether every property `rules` requires is present with a value it allows. */
function requiredPresent(
    rules: Readonly<Record<string, AnalyticsPropertyRule>>,
    properties: Readonly<Record<string, unknown>>,
): boolean {
    for (const [name, rule] of Object.entries(rules)) {
        if (rule.optional === true) continue;
        if (!Object.hasOwn(properties, name) || !analyticsValueAllowed(rule, properties[name]))
            return false;
    }
    return true;
}

/**
 * The event as it leaves: only the catalog properties its rules allow on this
 * event, inside the fixed envelope, which keeps the IP and location out and
 * makes no person profile. A null `happy_identity` becomes the install ID.
 * Undefined for an event the catalog does not name, and for one missing a
 * property it requires or whose identity is not one account's: such an event
 * is a bug here, and goes nowhere rather than half-described.
 */
export function analyticsEnvelope(
    event: string,
    properties: Readonly<Record<string, unknown>>,
    envelope: {
        readonly distinctId: string;
        readonly insertId: string;
        readonly timestamp: string;
    },
): AnalyticsBatchEvent | undefined {
    if (!ANALYTICS_EVENT_NAMES.has(event)) return undefined;
    if (!ANALYTICS_INSTALL_ID_PATTERN.test(envelope.distinctId)) return undefined;
    const allowed: Record<string, unknown> = {};
    // An event with no account hash of its own is this install's.
    const identified =
        properties.happy_identity === null
            ? { ...properties, happy_identity: envelope.distinctId }
            : properties;
    if (
        !requiredPresent(ANALYTICS_COMMON_RULES, identified) ||
        !requiredPresent(ANALYTICS_EVENT_RULES[event as AnalyticsEventName], identified) ||
        !identityConsistent(identified, envelope.distinctId)
    )
        return undefined;
    for (const [name, value] of Object.entries(identified)) {
        const rule = analyticsRuleOf(event, name);
        if (rule && analyticsValueAllowed(rule, value)) allowed[name] = value;
    }
    allowed.distinct_id = envelope.distinctId;
    allowed.$insert_id = envelope.insertId;
    allowed.$lib = ANALYTICS_LIB;
    allowed.$process_person_profile = false;
    allowed.$ip = null;
    allowed.$geoip_disable = true;
    return { event, timestamp: envelope.timestamp, properties: allowed };
}

/**
 * The person properties a `/flags` request carries: the common fields every
 * event carries (platform, version, account and server hashes), under the
 * same names and rules, so a flag can be released to some of them without a
 * new build. PostHog matches them on that request alone and keeps no profile.
 * A null field is left out, and a null `happy_identity` becomes the install
 * ID as on events. Undefined when they would not pass as an event's: the
 * flags are then asked without them.
 */
export function analyticsFlagProperties(
    properties: Readonly<Record<string, unknown>>,
    distinctId: string,
): Record<string, unknown> | undefined {
    const identified =
        properties.happy_identity === null
            ? { ...properties, happy_identity: distinctId }
            : properties;
    if (
        !requiredPresent(ANALYTICS_COMMON_RULES, identified) ||
        !identityConsistent(identified, distinctId)
    )
        return undefined;
    const allowed: Record<string, unknown> = {};
    for (const [name, rule] of Object.entries(ANALYTICS_COMMON_RULES)) {
        const value = identified[name];
        if (value !== null && value !== undefined && analyticsValueAllowed(rule, value))
            allowed[name] = value;
    }
    return allowed;
}

/**
 * Sends catalog events to PostHog from this renderer, one request per event,
 * without an SDK. A request that fails is dropped, never kept or sent again,
 * so nothing is sent after analytics is turned off. No cookie or referrer
 * goes with it and no redirect is followed. A window driven by automation
 * sends nothing unless it sends to a capture endpoint on this machine.
 */
export function analyticsClientCreate(options: AnalyticsClientOptions): AnalyticsClient {
    const host = options.host ?? POSTHOG_HOST;
    const allowed = hostAllowed(host);
    const loopback = options.host !== undefined && analyticsHostLoopback(options.host);
    const sendable = (): string | undefined => {
        const apiKey = options.apiKey;
        if (!allowed || apiKey === undefined || apiKey.length === 0 || !options.enabled())
            return undefined;
        if (!loopback && typeof navigator !== "undefined" && navigator.webdriver) return undefined;
        return apiKey;
    };
    return {
        track(event, properties, trackOptions) {
            const apiKey = sendable();
            if (apiKey === undefined) return;
            const batch = analyticsEnvelope(
                event,
                { ...properties },
                {
                    distinctId: options.distinctId(),
                    insertId: crypto.randomUUID(),
                    // Whole seconds: finer times only help tell people apart.
                    timestamp: new Date(Math.floor(Date.now() / 1000) * 1000).toISOString(),
                },
            );
            if (!batch) return;
            void fetch(`${host}/batch/`, {
                ...REQUEST,
                body: JSON.stringify({ api_key: apiKey, batch: [batch] }),
                // Outlives the window it was sent from; best effort, like anything sent at close.
                ...(trackOptions?.beacon ? { keepalive: true } : {}),
            }).catch(() => undefined);
        },
        /**
         * PostHog's `/flags` for `keys` under the same key and install ID as
         * events: the keys whose `enabled` is true. A key it leaves out, any
         * failure, and analytics being off all answer off, and nothing is
         * asked while analytics is off. `properties` go as person properties,
         * only what `analyticsFlagProperties` lets through.
         */
        async flagsAsk(keys, properties) {
            const apiKey = sendable();
            if (apiKey === undefined) return new Set();
            const distinctId = options.distinctId();
            const personProperties =
                properties === undefined
                    ? undefined
                    : analyticsFlagProperties(properties, distinctId);
            try {
                const response = await fetch(`${host}/flags?v=2`, {
                    ...REQUEST,
                    body: JSON.stringify({
                        api_key: apiKey,
                        distinct_id: distinctId,
                        flag_keys_to_evaluate: keys,
                        ...(personProperties === undefined
                            ? {}
                            : { person_properties: personProperties }),
                    }),
                });
                if (!response.ok) return new Set();
                const body = (await response.json()) as {
                    readonly flags?: Readonly<Record<string, { readonly enabled?: unknown }>>;
                };
                return new Set(keys.filter((key) => body.flags?.[key]?.enabled === true));
            } catch {
                return new Set();
            }
        },
    };
}
