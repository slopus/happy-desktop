import { afterEach, expect, it, vi } from "vitest";
import { analyticsRuleOf } from "./analyticsCatalog";
import {
    ANALYTICS_ENVELOPE_PROPERTY_NAMES,
    analyticsClientCreate,
    analyticsEnvelope,
    analyticsFlagProperties,
} from "./analyticsClient";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/** What `app_opened` carries, with fields the catalog does not allow mixed in. */
const appOpened = {
    client: "desktop",
    device_class: "desktop",
    app_version: "1.2.3",
    flavor: "standard",
    os: "mac",
    os_version: "15.6",
    arch: "arm64",
    agent_os: null,
    agent_location: null,
    happy_agent_version: null,
    is_cold_start: true,
    happy_identity: null,
    account_kind: "none",
    connection_hash: null,
    member_role: null,
    agents_connected: "2",
    $current_url: "file:///Users/alice/Happy.app/index.html",
    $referrer: "https://example.com",
    message: "Alice's private note",
} as never;

it("sends a failed event once and never again, before or after analytics is turned off", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => {
        throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetch);
    let enabled = true;
    const client = analyticsClientCreate({
        apiKey: "phc_test",
        distinctId: () => INSTALL_ID,
        enabled: () => enabled,
    });

    client.track("app_opened", appOpened);
    await vi.advanceTimersByTimeAsync(1_000);
    enabled = false;
    client.track("app_opened", appOpened);
    // Longer than any retry backoff an SDK would wait.
    await vi.advanceTimersByTimeAsync(60 * 60_000);

    expect(fetch).toHaveBeenCalledTimes(1);
});

it("sends only catalog properties inside the fixed envelope, without cookies or a referrer", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    const client = analyticsClientCreate({
        apiKey: "phc_test",
        distinctId: () => INSTALL_ID,
        enabled: () => true,
    });

    client.track("app_opened", appOpened);

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://us.i.posthog.com/batch/");
    expect(init).toMatchObject({
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
    });
    const body = JSON.parse(init.body as string) as {
        api_key: string;
        batch: { event: string; timestamp: string; properties: Record<string, unknown> }[];
    };
    expect(Object.keys(body).sort()).toEqual(["api_key", "batch"]);
    expect(body.batch).toHaveLength(1);
    const [sent] = body.batch;
    expect(Object.keys(sent!).sort()).toEqual(["event", "properties", "timestamp"]);
    expect(sent!.event).toBe("app_opened");
    for (const name of Object.keys(sent!.properties))
        expect(
            analyticsRuleOf("app_opened", name) !== undefined ||
                ANALYTICS_ENVELOPE_PROPERTY_NAMES.has(name),
            name,
        ).toBe(true);
    expect(sent!.properties).not.toHaveProperty("agents_connected");
    expect(sent!.properties).toMatchObject({
        happy_identity: INSTALL_ID,
        account_kind: "none",
        distinct_id: INSTALL_ID,
        $lib: "happy-desktop",
        $process_person_profile: false,
        $ip: null,
        $geoip_disable: true,
    });
    expect(sent!.properties.$insert_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent!.timestamp).toMatch(/:[0-9]{2}\.000Z$/);
    expect(JSON.stringify(body)).not.toContain("alice");
    expect(JSON.stringify(body)).not.toContain("Alice");
});

it("sends nothing to a host override that is neither https nor http on this machine", () => {
    const fetch = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    for (const host of [
        "http://capture.example.com",
        "https://user:secret@capture.example.com",
        "ftp://127.0.0.1",
    ])
        analyticsClientCreate({
            apiKey: "phc_test",
            host,
            distinctId: () => INSTALL_ID,
            enabled: () => true,
        }).track("app_opened", appOpened);

    expect(fetch).not.toHaveBeenCalled();
});

it("sends no event that misses a required property or whose identity is not one account's", () => {
    const envelope = {
        distinctId: INSTALL_ID,
        insertId: "11111111-1111-4111-8111-111111111111",
        timestamp: "2026-12-04T00:00:00.000Z",
    };
    const valid = appOpened as Record<string, unknown>;
    const hash = "5557bc1b55d86ecf107cc178cc656c3d";
    expect(analyticsEnvelope("app_opened", valid, envelope)).toBeDefined();
    expect(
        analyticsEnvelope(
            "app_opened",
            {
                ...valid,
                happy_identity: hash,
                account_kind: "my_computer",
                connection_hash: "ae1a514e954a010911c973b46fc98173",
            },
            envelope,
        ),
    ).toBeDefined();
    const { happy_identity: _identity, ...noIdentity } = valid;
    const { account_kind: _kind, ...noKind } = valid;
    const { member_role: _role, ...noRole } = valid;
    const { is_cold_start: _cold, ...noOwnProperty } = valid;
    const malformed: readonly (readonly [string, Record<string, unknown>])[] = [
        ["no happy_identity", noIdentity],
        ["no account_kind", noKind],
        ["no member_role", noRole],
        ["no is_cold_start", noOwnProperty],
        ["an identity that is no hash", { ...valid, happy_identity: "alice@example.com" }],
        [
            "an uppercase hash",
            { ...valid, account_kind: "my_computer", happy_identity: hash.toUpperCase() },
        ],
        ["an unknown kind", { ...valid, account_kind: "happy_relay" }],
        ["a hash on no account", { ...valid, happy_identity: hash }],
        ["a server hash on no account", { ...valid, connection_hash: hash }],
        ["a role on no account", { ...valid, member_role: "owner" }],
        ["a role on a computer", { ...valid, account_kind: "my_computer", member_role: "owner" }],
        [
            "another UUID as identity",
            { ...valid, happy_identity: "22222222-2222-4222-8222-222222222222" },
        ],
        [
            "a malformed connection hash",
            { ...valid, account_kind: "my_computer", connection_hash: "abc" },
        ],
    ];
    for (const [name, properties] of malformed)
        expect(analyticsEnvelope("app_opened", properties, envelope), name).toBeUndefined();
    for (const distinctId of [
        "",
        "install",
        "ABCDEF00-0000-4000-8000-000000000000",
        `${INSTALL_ID} `,
    ])
        expect(
            analyticsEnvelope("app_opened", valid, { ...envelope, distinctId }),
            distinctId,
        ).toBeUndefined();
});

it("asks for flags with the common event fields as person properties, nothing else", async () => {
    const fetch = vi.fn(
        async (_url: string, _init: RequestInit) =>
            new Response(JSON.stringify({ flags: { "flag-a": { enabled: true } } })),
    );
    vi.stubGlobal("fetch", fetch);
    const client = analyticsClientCreate({
        apiKey: "phc_test",
        distinctId: () => INSTALL_ID,
        enabled: () => true,
    });

    const on = await client.flagsAsk!(["flag-a", "flag-b"], appOpened);

    expect([...on]).toEqual(["flag-a"]);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://us.i.posthog.com/flags?v=2");
    expect(JSON.parse(init.body as string)).toEqual({
        api_key: "phc_test",
        distinct_id: INSTALL_ID,
        flag_keys_to_evaluate: ["flag-a", "flag-b"],
        // Null fields are left out; the install's own identity stands for no account.
        person_properties: {
            client: "desktop",
            device_class: "desktop",
            app_version: "1.2.3",
            flavor: "standard",
            os: "mac",
            os_version: "15.6",
            arch: "arm64",
            happy_identity: INSTALL_ID,
            account_kind: "none",
        },
    });
});

it("asks for flags with a Happy Cloud server's hashes under the events' names", () => {
    const hash = "a".repeat(32);
    expect(
        analyticsFlagProperties(
            {
                ...(appOpened as object),
                os: "win",
                account_kind: "happy_cloud",
                happy_identity: hash,
                connection_hash: hash,
                member_role: "owner",
            },
            INSTALL_ID,
        ),
    ).toMatchObject({
        os: "win",
        happy_identity: hash,
        connection_hash: hash,
        member_role: "owner",
    });
});

it("asks for flags without person properties that would not pass as an event's", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    const client = analyticsClientCreate({
        apiKey: "phc_test",
        distinctId: () => INSTALL_ID,
        enabled: () => true,
    });

    // A team server never carries a server hash.
    await client.flagsAsk!(["flag-a"], {
        ...(appOpened as object),
        account_kind: "team_server",
        connection_hash: "a".repeat(32),
    });
    await client.flagsAsk!(["flag-a"]);

    for (const [, init] of fetch.mock.calls)
        expect(JSON.parse(init.body as string)).not.toHaveProperty("person_properties");
});
