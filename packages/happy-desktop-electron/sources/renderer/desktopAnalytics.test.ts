import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.hoisted(() => {
    const globals = globalThis as Record<string, unknown>;
    globals.__HAPPY_RENDERER_VERSION__ = "0.0.0-test";
    globals.__HAPPY_POSTHOG_API_KEY__ = null;
    globals.__HAPPY_POSTHOG_HOST__ = null;
    globals.__HAPPY_LOCAL_WEB_BUILD_ID__ = null;
    globals.__HAPPY_LOCAL_WEB_VERSION__ = null;
});

import {
    ANALYTICS_ENVELOPE_PROPERTY_NAMES,
    analyticsEnvelope,
    type AnalyticsClient,
    type AnalyticsTrackOptions,
} from "happy-desktop-analytics";
import type { HappyAgentActivity, WelcomeStore } from "happy-desktop-state";
import {
    desktopAnalyticsCreate,
    setupDownloadFailureOf,
    setupFailureOf,
    type DesktopScreensSource,
} from "./desktopAnalytics";

/** An event as it would leave the window. */
const INSTALL_ID = "0190e0d4-0000-4000-8000-000000000002";
const envelopeOf = (event: string, properties: Readonly<Record<string, unknown>>) =>
    analyticsEnvelope(event, properties, {
        distinctId: INSTALL_ID,
        insertId: "0190e0d4-0000-7000-8000-000000000000",
        timestamp: "2026-01-01T00:00:00.000Z",
    });

// The package index starts code-highlighting workers, which Node cannot run;
// the step mapping is all this needs from it.
vi.mock("happy-desktop-ui", () => import("../../../happy-desktop-ui/src/LocalOnboardingScreen"));
// The directory store's module brings the whole application; its id is enough.
vi.mock("./happyAgentDirectoryStore", () => ({ LOCAL_HAPPY_AGENT_ID: "local" }));
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectorySnapshot,
    HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import {
    localOnboardingView,
    rendererInstallShell,
    type LocalOnboardingStore,
    type LocalOnboardingViewSnapshot,
} from "./localOnboardingStore";
import { localOnboardingInstallCommand } from "../../../happy-desktop-ui/src/LocalOnboardingScreen";
import type {
    DesktopDaemonSnapshot,
    DesktopRuntimeSnapshot,
    LocalOnboardingSnapshot,
} from "../shared/desktopContract";

/** Strings a failing machine may say about itself; none may reach an event. */
const PRIVATE = [
    "/Users/alice/Library/Application Support/Happy",
    "alice-macbook.local",
    "EADDRINUSE 127.0.0.1:4141",
    "Error: spawn EACCES\n    at ChildProcess._handle",
    "C:\\Users\\alice\\AppData",
    "claude_extra",
];
const PRIVATE_TEXT = PRIVATE.join(" ");

interface Captured {
    readonly event: string;
    readonly properties: Record<string, unknown>;
    readonly options?: AnalyticsTrackOptions;
}

function clientCreate(): AnalyticsClient & { readonly captured: Captured[] } {
    const captured: Captured[] = [];
    return {
        captured,
        track(event, properties, options) {
            captured.push({
                event,
                properties: { ...properties },
                ...(options ? { options } : {}),
            });
        },
    };
}

function directoryCreate(entries: readonly Partial<HappyAgentDirectoryEntry>[] = []) {
    let snapshot: HappyAgentDirectorySnapshot = {
        happyAgents: entries as HappyAgentDirectoryEntry[],
    };
    const listeners = new Set<() => void>();
    const store: HappyAgentDirectoryStore & {
        set(next: readonly Partial<HappyAgentDirectoryEntry>[]): void;
    } = {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        happyAgentActivate: () => undefined,
        happyAgentReorder: () => undefined,
        set(next) {
            snapshot = { happyAgents: next as HappyAgentDirectoryEntry[] };
            for (const listener of listeners) listener();
        },
    };
    return store;
}

function onboarding(
    stage: LocalOnboardingSnapshot["stage"],
    extra: Partial<LocalOnboardingSnapshot> = {},
): LocalOnboardingSnapshot {
    return { busy: false, freshness: "checking", stage, ...extra } as LocalOnboardingSnapshot;
}

function daemon(extra: Partial<DesktopDaemonSnapshot>): DesktopDaemonSnapshot {
    return {
        installation: "missing",
        managed: true,
        operation: "idle",
        runtime: "stopped",
        updateAvailable: false,
        versions: [],
        install: { phase: "idle" },
        ...extra,
    } as DesktopDaemonSnapshot;
}

function view(extra: Partial<LocalOnboardingViewSnapshot>): LocalOnboardingViewSnapshot {
    return {
        agentStarting: false,
        chiefOfStaffReady: false,
        pending: false,
        providerAuthentication: { complete: false },
        ...extra,
    };
}

const runtimeError = (code?: "start_timeout"): DesktopRuntimeSnapshot =>
    ({
        phase: "error",
        message: PRIVATE_TEXT,
        ...(code ? { code } : {}),
        request: { mode: "local" },
        retryable: true,
        targets: [],
        update: {},
    }) as unknown as DesktopRuntimeSnapshot;

function storageCreate(): Storage {
    const values = new Map<string, string>();
    return {
        get length() {
            return values.size;
        },
        clear: () => values.clear(),
        getItem: (key) => values.get(key) ?? null,
        key: (index) => [...values.keys()][index] ?? null,
        removeItem: (key) => void values.delete(key),
        setItem: (key, value) => void values.set(key, value),
    };
}

function onboardingCreate() {
    let snapshot = view({ onboarding: onboarding("checking") });
    const listeners = new Set<() => void>();
    const publish = (next: LocalOnboardingViewSnapshot) => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const store = {
        get: () => snapshot,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        connectRetry: () => undefined,
        agentSetupBegin: () => undefined,
        chiefOfStaffSetup: () => undefined,
        assistantsContinue: () => undefined,
        stepBack: () => undefined,
        happyMobileConnect: () => undefined,
        happyMobileSkip: () => undefined,
    } as unknown as LocalOnboardingStore;
    const welcome = {
        get: () => ({ welcomeAcknowledged: true }),
        subscribe: () => () => undefined,
        welcomeAcknowledge: () => undefined,
    } as unknown as WelcomeStore;
    return { store, welcome, publish };
}

let window: EventTarget;

beforeEach(() => {
    window = new EventTarget();
    vi.stubGlobal("window", window);
    vi.stubGlobal("localStorage", storageCreate());
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it("names each Setup failure by the step that failed, never by its message", () => {
    const failure = (cause: "stateRead" | "download" | "start" | "request") => ({
        cause,
        message: PRIVATE_TEXT,
    });
    expect(setupFailureOf(view({ onboarding: onboarding("nodeMissing") }))).toBe("node_missing");
    expect(
        setupFailureOf(view({ onboarding: onboarding("checking"), failure: failure("stateRead") })),
    ).toBe("state_unreadable");
    expect(
        setupFailureOf(
            view({ onboarding: onboarding("daemonDownload"), failure: failure("download") }),
        ),
    ).toBe("download_failed");
    expect(
        setupFailureOf(
            view({
                onboarding: onboarding("daemonDownload"),
                daemon: daemon({ error: PRIVATE_TEXT }),
            }),
        ),
    ).toBe("download_failed");
    expect(
        setupFailureOf(
            view({ onboarding: onboarding("daemonStarting"), failure: failure("start") }),
        ),
    ).toBe("start_failed");
    expect(
        setupFailureOf(
            view({
                onboarding: onboarding("daemonDownload"),
                daemon: daemon({ error: PRIVATE_TEXT, readyVersion: "1.2.3" }),
            }),
        ),
    ).toBe("start_failed");
    expect(
        setupFailureOf(
            view({
                onboarding: onboarding("daemonDownload"),
                daemon: daemon({
                    error: PRIVATE_TEXT,
                    errorCode: "start_timeout",
                    readyVersion: "1.2.3",
                }),
                failure: failure("start"),
            }),
        ),
    ).toBe("start_timeout");
    expect(
        setupFailureOf(
            view({
                onboarding: onboarding("connectFailed"),
                runtime: runtimeError("start_timeout"),
            }),
        ),
    ).toBe("start_timeout");
    expect(setupFailureOf(view({ onboarding: onboarding("connecting") }), true)).toBe(
        "version_mismatch",
    );
    expect(setupFailureOf(view({ onboarding: onboarding("connecting") }))).toBeUndefined();
    expect(setupFailureOf(view({ onboarding: onboarding("daemonDownload") }))).toBeUndefined();
});

it("falls back to the stage when an older shell sends no failure code", () => {
    expect(
        setupFailureOf(view({ onboarding: onboarding("connectFailed"), runtime: runtimeError() })),
    ).toBe("connect_failed");
    expect(
        setupFailureOf(
            view({
                onboarding: onboarding("daemonStarting"),
                daemon: daemon({ error: PRIVATE_TEXT, readyVersion: "1.2.3" }),
            }),
        ),
    ).toBe("start_failed");
});

it("sends app_opened once, as soon as the Happy Agent's version and instance are known", () => {
    vi.useFakeTimers();
    const client = clientCreate();
    const directory = directoryCreate([{ id: "local", status: "connecting", bots: [] }]);
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
    });
    analytics.appOpened();
    expect(client.captured).toEqual([]);

    directory.set([{ id: "local", status: "connected", version: "1.4.0", bots: [] }]);
    expect(client.captured).toEqual([]);
    const instanceId = "h7j3k9m2n5p8q1r4s6t0v3w5";
    directory.set([{ id: "local", status: "connected", version: "1.4.0", instanceId, bots: [] }]);
    directory.set([{ id: "local", status: "connected", version: "1.4.1", instanceId, bots: [] }]);
    vi.advanceTimersByTime(20_000);
    window.dispatchEvent(new Event("pagehide"));

    expect(client.captured).toHaveLength(1);
    expect(client.captured[0]).toMatchObject({
        event: "app_opened",
        properties: {
            app_version: "0.0.0",
            happy_agent_version: "1.4.0",
            happy_identity: "5557bc1b55d86ecf107cc178cc656c3d",
            connection_hash: "ae1a514e954a010911c973b46fc98173",
        },
    });
    analytics.dispose();
});

it("sends app_opened without a version once the wait runs out", () => {
    vi.useFakeTimers();
    const client = clientCreate();
    const directory = directoryCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
    });
    analytics.appOpened();
    vi.advanceTimersByTime(9_999);
    expect(client.captured).toEqual([]);
    vi.advanceTimersByTime(1);
    directory.set([{ id: "local", status: "connected", version: "1.4.0", bots: [] }]);
    window.dispatchEvent(new Event("pagehide"));

    expect(client.captured).toHaveLength(1);
    expect(client.captured[0]).toMatchObject({
        event: "app_opened",
        properties: { happy_agent_version: null },
    });
    expect(client.captured[0]?.options).toBeUndefined();
    analytics.dispose();
});

it("sends a pending app_opened by beacon when the window closes first", () => {
    vi.useFakeTimers();
    const client = clientCreate();
    const directory = directoryCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
    });
    analytics.appOpened();
    window.dispatchEvent(new Event("pagehide"));
    vi.advanceTimersByTime(20_000);
    directory.set([{ id: "local", status: "connected", version: "1.4.0", bots: [] }]);
    window.dispatchEvent(new Event("pagehide"));

    expect(client.captured).toHaveLength(1);
    expect(client.captured[0]).toMatchObject({
        event: "app_opened",
        options: { beacon: true },
    });
    analytics.dispose();
});

it("keeps a DO_NOT_TRACK run silent from its first event, and leaves the Settings choice alone", () => {
    vi.useFakeTimers();
    localStorage.setItem("happy.analytics.install-id.v1", "kept");
    const client = clientCreate();
    const directory = directoryCreate([{ id: "local", status: "connecting", bots: [] }]);
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
        doNotTrack: true,
    });
    analytics.appOpened();
    const { store, welcome, publish } = onboardingCreate();
    // Nothing is wrapped, so nothing observes.
    expect(analytics.onboardingObserve(store, welcome)).toBe(store);
    const unsubscribe = store.subscribe(() => undefined);
    publish(view({ onboarding: onboarding("nodeMissing") }));
    directory.set([{ id: "local", status: "disconnected", version: "1.4.0", bots: [] }]);
    vi.advanceTimersByTime(20_000);
    directory.set([{ id: "local", status: "connected", version: "1.4.0", bots: [] }]);
    analytics.activity("local", { kind: "workspaceCreated", result: { ok: true } });
    window.dispatchEvent(new Event("pagehide"));
    unsubscribe();

    expect(client.captured).toEqual([]);
    // The person's own choice still reads on, and nothing was written or deleted.
    expect(analytics.preference.get().usageAnalyticsEnabled).toBe(true);
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("happy.analytics.install-id.v1")).toBe("kept");
    analytics.dispose();
});

it("drops every property the catalog does not name", () => {
    const common = {
        client: "desktop",
        device_class: "desktop",
        app_version: "1.2.3",
        flavor: "standard",
        os: "mac",
        agent_os: null,
        agent_location: null,
        happy_agent_version: null,
        happy_identity: null,
        account_kind: "none",
        connection_hash: null,
        member_role: null,
    };
    const sent = envelopeOf("app_opened", {
        ...common,
        token: "phc_test",
        distinct_id: "someone-else",
        is_cold_start: true,
        launch_count: 3,
        os_version: "15.6",
        arch: "arm64",
        $current_url: "file:///Users/alice/Happy.app/index.html",
        $host: "alice-macbook.local",
        $pathname: "/Users/alice",
        $referrer: "https://example.com",
        $screen_width: 3024,
        $browser: "Chrome",
        $session_id: "session",
        message: PRIVATE_TEXT,
        provider_id: "claude_extra",
    });

    expect(sent?.properties).toEqual({
        ...common,
        happy_identity: INSTALL_ID,
        is_cold_start: true,
        os_version: "15.6",
        arch: "arm64",
        distinct_id: INSTALL_ID,
        $insert_id: "0190e0d4-0000-7000-8000-000000000000",
        $lib: "happy-desktop",
        $process_person_profile: false,
        $ip: null,
        $geoip_disable: true,
    });
});

it("never sends free text, whatever the machine says about its failures", () => {
    const client = clientCreate();
    const directory = directoryCreate([
        {
            id: "local",
            status: "error",
            message: PRIVATE_TEXT,
            version: "1.4.0",
            bots: [],
            projectsStatus: "ready",
        },
    ]);
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
        system: { osVersion: "15.6.0", arch: "arm64" },
    });
    analytics.appOpened();

    // Setup, failing every way it can with private detail in each message.
    const { store, welcome, publish } = onboardingCreate();
    const observed = analytics.onboardingObserve(store, welcome);
    const unsubscribe = observed.subscribe(() => undefined);
    publish(
        view({
            onboarding: onboarding("checking", { message: PRIVATE_TEXT }),
            failure: { cause: "stateRead", message: PRIVATE_TEXT },
        }),
    );
    publish(
        view({
            onboarding: onboarding("daemonDownload", { message: PRIVATE_TEXT }),
            daemon: daemon({
                error: PRIVATE_TEXT,
                errorCode: "filesystem_locked",
                downloadFailure: { attempts: 1, receivedBytes: 10, totalBytes: 10 },
                message: PRIVATE_TEXT,
            }),
        }),
    );
    publish(
        view({
            onboarding: onboarding("connectFailed", { message: PRIVATE_TEXT }),
            runtime: runtimeError("start_timeout"),
        }),
    );
    publish(
        view({
            onboarding: onboarding("providersMissing", {
                assistants: [
                    { id: "claude", status: "found", command: PRIVATE[0], pathRefreshed: true },
                    { id: "codex", status: "missing" },
                    { id: "grok", status: "missing" },
                ],
                installShell: "powershell",
                localApps: {
                    agyCli: true,
                    antigravityApp: null,
                    claudeDesktop: true,
                    codexDesktop: false,
                },
            }),
        }),
    );
    observed.assistantsContinue();

    const activities: HappyAgentActivity[] = [
        {
            kind: "messageSent",
            target: "bot",
            botSystemKey: "chief_of_staff",
            taskDepth: 1,
            source: "chat",
            model: {
                providerType: "claude",
                modelId: "claude_extra:anthropic/opus-5",
                effort: "high",
            },
            hasAttachment: true,
            steering: false,
        },
        {
            kind: "conversationCreated",
            source: "workspace",
            model: { providerType: "claude", modelId: "custom/alice-private-model" },
        },
        { kind: "projectAdded", source: "open_folder", result: { ok: false, failure: "refused" } },
        { kind: "workspaceCreated", result: { ok: true } },
        { kind: "botCreated", source: "voice", result: { ok: false, failure: "offline" } },
    ];
    for (const activity of activities) analytics.activity("local", activity);
    window.dispatchEvent(new Event("pagehide"));
    unsubscribe();
    analytics.dispose();

    const events = client.captured.map((captured) => captured.event);
    expect(events).toEqual(
        expect.arrayContaining([
            "app_opened",
            "onboarding_step_viewed",
            "onboarding_setup_result",
            "onboarding_assistant_status",
            "message_sent",
            "conversation_created",
            "project_added",
            "workspace_created",
            "bot_created",
        ]),
    );
    expect(events).not.toContain("onboarding_local_apps");
    expect(events).not.toContain("onboarding_subscriptions_exit");
    expect(client.captured.find((c) => c.event === "message_sent")?.properties).toMatchObject({
        model_family: "claude_opus",
    });
    expect(
        client.captured.find((c) => c.event === "conversation_created")?.properties,
    ).toMatchObject({ model_family: "other" });

    const allowedString = [
        /^[a-z][a-z0-9_]*$/, // enums
        /^[0-9]+(\.[0-9]+){0,3}$/, // versions
    ];
    for (const captured of client.captured) {
        const sent = envelopeOf(captured.event, captured.properties);
        expect(sent, captured.event).toBeDefined();
        const serialized = JSON.stringify(sent);
        for (const secret of PRIVATE) expect(serialized).not.toContain(secret);
        expect(serialized).not.toContain("alice");
        for (const [name, value] of Object.entries(sent?.properties ?? {})) {
            // The install's own random ID, or an account hash.
            if (ANALYTICS_ENVELOPE_PROPERTY_NAMES.has(name) || name === "happy_identity") continue;
            if (value === null || typeof value === "boolean" || typeof value === "number") continue;
            expect(typeof value, `${captured.event}.${name}`).toBe("string");
            expect(
                allowedString.some((pattern) => pattern.test(value as string)),
                `${captured.event}.${name} = ${String(value)}`,
            ).toBe(true);
        }
    }
});

it("reports a Setup still running at close as failed, with the last failure it met", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate(),
        client,
    });
    const { store, welcome, publish } = onboardingCreate();
    const unsubscribe = analytics.onboardingObserve(store, welcome).subscribe(() => undefined);
    publish(
        view({ onboarding: onboarding("connectFailed"), runtime: runtimeError("start_timeout") }),
    );
    publish(view({ onboarding: onboarding("connecting") }));
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
    unsubscribe();
    analytics.dispose();

    const results = client.captured.filter((c) => c.event === "onboarding_setup_result");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
        properties: { result: "failed", error_code: "start_timeout" },
        options: { beacon: true },
    });
    expect(results[0]?.properties.duration).toBe("under_10s");
});

it("details a download failure by the shell's code, attempts, and how much arrived", () => {
    const failed = (
        errorCode: DesktopDaemonSnapshot["errorCode"],
        downloadFailure?: DesktopDaemonSnapshot["downloadFailure"],
    ) =>
        setupDownloadFailureOf(
            view({
                onboarding: onboarding("daemonDownload"),
                daemon: daemon({
                    error: PRIVATE_TEXT,
                    ...(errorCode ? { errorCode } : {}),
                    ...(downloadFailure ? { downloadFailure } : {}),
                }),
            }),
        );
    expect(failed("release_lookup_rate_limited")).toEqual({
        error_detail: "release_lookup_rate_limited",
        attempt_count: 0,
        transfer_percent_bucket: "none",
    });
    expect(
        failed("transfer_interrupted", { attempts: 6, receivedBytes: 40, totalBytes: 100 }),
    ).toEqual({
        error_detail: "transfer_interrupted",
        attempt_count: 6,
        transfer_percent_bucket: "under_half",
    });
    expect(
        failed("transfer_timeout", { attempts: 2, receivedBytes: 50, totalBytes: 100 }),
    ).toMatchObject({ transfer_percent_bucket: "over_half" });
    expect(
        failed("filesystem_locked", { attempts: 1, receivedBytes: 100, totalBytes: 100 }),
    ).toMatchObject({ error_detail: "filesystem_locked", transfer_percent_bucket: "complete" });
    // An older shell sends no code, and a start timeout is not a download's.
    expect(failed(undefined)).toBeUndefined();
    expect(failed("start_timeout")).toBeUndefined();
    expect(
        setupDownloadFailureOf(
            view({
                onboarding: onboarding("daemonDownload"),
                daemon: daemon({ errorCode: "disk_full" }),
            }),
        ),
    ).toBeUndefined();
});

it("sends the download detail with a download failure at close, and only with one", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate(),
        client,
    });
    const { store, welcome, publish } = onboardingCreate();
    const unsubscribe = analytics.onboardingObserve(store, welcome).subscribe(() => undefined);
    publish(
        view({
            onboarding: onboarding("daemonDownload"),
            daemon: daemon({
                error: PRIVATE_TEXT,
                errorCode: "transfer_interrupted",
                downloadFailure: { attempts: 6, receivedBytes: 70, totalBytes: 100 },
            }),
        }),
    );
    // The retry clears the shell's error first; the window's own failure stays.
    publish(
        view({
            onboarding: onboarding("daemonDownload"),
            daemon: daemon({ operation: "downloading" }),
            failure: { cause: "download", message: PRIVATE_TEXT },
        }),
    );
    window.dispatchEvent(new Event("pagehide"));
    unsubscribe();
    analytics.dispose();

    const results = client.captured.filter((c) => c.event === "onboarding_setup_result");
    expect(results).toHaveLength(1);
    expect(results[0]?.properties).toMatchObject({
        result: "failed",
        error_code: "download_failed",
        error_detail: "transfer_interrupted",
        attempt_count: 6,
        transfer_percent_bucket: "over_half",
    });

    const later = clientCreate();
    const second = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate(),
        client: later,
    });
    const next = onboardingCreate();
    const stop = second.onboardingObserve(next.store, next.welcome).subscribe(() => undefined);
    next.publish(
        view({
            onboarding: onboarding("daemonDownload"),
            daemon: daemon({ error: PRIVATE_TEXT, errorCode: "disk_full" }),
        }),
    );
    next.publish(
        view({ onboarding: onboarding("connectFailed"), runtime: runtimeError("start_timeout") }),
    );
    window.dispatchEvent(new Event("pagehide"));
    stop();
    second.dispose();
    const properties = later.captured.find(
        (c) => c.event === "onboarding_setup_result",
    )?.properties;
    expect(properties).toMatchObject({ error_code: "start_timeout" });
    expect(properties).not.toHaveProperty("error_detail");
    expect(properties).not.toHaveProperty("attempt_count");
});

it("shows Windows the vendors' PowerShell installers and every other OS their shell one-liners", () => {
    expect(localOnboardingInstallCommand("claude", "powershell")).toBe(
        "irm https://claude.ai/install.ps1 | iex",
    );
    expect(localOnboardingInstallCommand("grok", "powershell")).toBe(
        "irm https://x.ai/cli/install.ps1 | iex",
    );
    expect(localOnboardingInstallCommand("codex", "powershell")).toBe(
        'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"',
    );
    expect(localOnboardingInstallCommand("claude", "posix")).toBe(
        "curl -fsSL https://claude.ai/install.sh | bash",
    );
    expect(localOnboardingInstallCommand("grok", "posix")).toBe(
        "curl -fsSL https://x.ai/cli/install.sh | bash",
    );
    expect(localOnboardingInstallCommand("codex", "posix")).toBe(
        "curl -fsSL https://chatgpt.com/codex/install.sh | sh",
    );
});

it("takes the install shell from the desktop, and from the renderer's OS only on an older shell", () => {
    const subscriptions = (extra: Partial<LocalOnboardingSnapshot>) =>
        localOnboardingView(
            view({
                onboarding: onboarding("assistantsFound", {
                    assistants: [{ id: "claude", status: "missing" }],
                    ...extra,
                }),
            }),
        );
    expect(subscriptions({ installShell: "powershell" })).toMatchObject({
        installShell: "powershell",
    });
    expect(subscriptions({ installShell: "posix" })).toMatchObject({ installShell: "posix" });
    expect(rendererInstallShell("Win32")).toBe("powershell");
    expect(rendererInstallShell("Windows")).toBe("powershell");
    expect(rendererInstallShell("MacIntel")).toBe("posix");
    expect(rendererInstallShell("macOS")).toBe("posix");
    expect(rendererInstallShell("Linux x86_64")).toBe("posix");
    vi.stubGlobal("navigator", { platform: "Win32" });
    expect(subscriptions({})).toMatchObject({ installShell: "powershell" });
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgentData: { platform: "macOS" } });
    expect(subscriptions({})).toMatchObject({ installShell: "posix" });
});

it("reports one Setup and one Subscriptions while Subscriptions reads the configuration", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate([{ id: "local", status: "connected", bots: [] }]),
        client,
    });
    const { store, welcome, publish } = onboardingCreate();
    const unsubscribe = analytics.onboardingObserve(store, welcome).subscribe(() => undefined);
    const ready = {
        activeTarget: { happyAgentHttpUrl: "http://happy-agent.test", mode: "local" },
        activeTargetId: "local",
        connectionId: 1,
        mode: "local",
        phase: "ready",
        targets: [],
        update: { status: "idle" },
    } as unknown as DesktopRuntimeSnapshot;
    const assistants = [
        { id: "claude", status: "found" },
        { id: "codex", status: "missing" },
        { id: "grok", status: "missing" },
    ] as const;
    const unread = { complete: false, custom: { providers: [], read: false, result: "checking" } };
    // Setup starting Happy Agent, then the snapshots the store goes through
    // as Subscriptions opens: the machine examined, the assistants found, and
    // the configuration read.
    publish(view({ onboarding: onboarding("connecting") }));
    publish(view({ onboarding: onboarding("examining"), runtime: ready }));
    publish(view({ onboarding: onboarding("examining", { assistants }), runtime: ready }));
    publish(
        view({
            onboarding: onboarding("assistantsFound", { assistants }),
            providerAuthentication: unread,
            runtime: ready,
        } as Partial<LocalOnboardingViewSnapshot>),
    );
    publish(
        view({
            onboarding: onboarding("assistantsFound", { assistants }),
            providerAuthentication: {
                ...unread,
                custom: { providers: [], read: true, result: "invalid" },
            },
            runtime: ready,
        } as Partial<LocalOnboardingViewSnapshot>),
    );
    unsubscribe();
    analytics.dispose();

    const sent = (event: string, property: string) =>
        client.captured
            .filter((c) => c.event === event)
            .map(({ properties }) => properties[property]);
    expect({
        results: sent("onboarding_setup_result", "result"),
        steps: sent("onboarding_step_viewed", "step"),
    }).toEqual({ results: ["ok"], steps: ["setup", "subscriptions"] });
});

it("reports which installs only a refreshed PATH found, as each check settles", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate([{ id: "local", status: "connected", bots: [] }]),
        client,
    });
    const { store, welcome, publish } = onboardingCreate();
    const observed = analytics.onboardingObserve(store, welcome);
    const unsubscribe = observed.subscribe(() => undefined);
    const subscriptions = () =>
        view({
            onboarding: onboarding("assistantsFound", {
                assistants: [
                    { id: "claude", status: "found", command: "C:\\x", pathRefreshed: true },
                    { id: "codex", status: "found", command: "C:\\y" },
                    { id: "grok", status: "missing" },
                ],
                installShell: "powershell",
            }),
            providerAuthentication: {
                claude: "invalid",
                codex: "valid",
                complete: true,
                custom: { providers: [], read: true, result: "invalid" },
                grok: "invalid",
            },
        });
    publish(subscriptions());
    observed.assistantsContinue();
    expect(
        client.captured
            .filter((c) => c.event === "onboarding_assistant_status")
            .map(({ properties }) => [
                properties.assistant,
                properties.status,
                properties.path_refreshed,
            ]),
    ).toEqual([
        ["claude", "not_signed_in", true],
        ["codex", "signed_in", false],
        ["grok", "not_installed", false],
        ["custom", "not_signed_in", false],
    ]);
    unsubscribe();
    analytics.dispose();
});

it("attributes each event to the account it happened in, else the one on screen, else none", async () => {
    vi.useFakeTimers();
    const SERVER = "k3x9q2m7p0a4b8c1d5e6f7g2";
    const USER = "m4p8q2r6s0t3v7w1x5y9z2a4";
    const AGENT = "h7j3k9m2n5p8q1r4s6t0v3w5";
    const client = clientCreate();
    const entry = (extra: Partial<HappyAgentDirectoryEntry>) =>
        ({ status: "connected", bots: [], ...extra }) as HappyAgentDirectoryEntry;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentDirectorySnapshot = {
        activeHappyAgentId: "cloud-acme",
        happyAgents: [
            entry({ id: "local", instanceId: AGENT }),
            entry({ id: "cloud-acme", happyCloud: true, instanceId: SERVER }),
            entry({ id: "paired", authentication: "bearer", instanceId: "not-an-instance" }),
            entry({ id: "team", authentication: "workos", instanceId: SERVER }),
            // Kept from before the roster described it.
            entry({ id: "unlisted" }),
        ],
    };
    const publish = (next: HappyAgentDirectorySnapshot) => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const directory = {
        ...directoryCreate(),
        get: () => snapshot,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
    let acknowledged = true;
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directory,
        client,
        welcome: { get: () => ({ welcomeAcknowledged: acknowledged }) } as WelcomeStore,
    });
    analytics.cloudObserve("cloud-acme").viewerSource(async () => ({ userId: USER, owner: true }));
    await vi.advanceTimersByTimeAsync(0);

    const sent: HappyAgentActivity = {
        kind: "messageSent",
        target: "session",
        botSystemKey: null,
        taskDepth: 0,
        source: "chat",
        model: {},
        hasAttachment: false,
        steering: false,
    };
    for (const id of ["cloud-acme", "local", "paired", "team", "unlisted", "gone"])
        analytics.activity(id, sent);
    // The Happy Cloud account's sign-in and a failed create belong to no server.
    analytics.cloudConnectReport({ kind: "signInCompleted", surface: "add_account" });
    analytics.cloudConnectReport({
        kind: "serverCreated",
        result: { ok: false, code: "unreachable" },
        durationMs: 2_000,
    });
    // The welcome shows before any account is on screen.
    acknowledged = false;
    analytics.wayChosen("happy_cloud", "start");
    acknowledged = true;

    const identity = ({ properties }: Captured) => ({
        happy_identity: properties.happy_identity,
        account_kind: properties.account_kind,
        connection_hash: properties.connection_hash,
        member_role: properties.member_role,
    });
    const cloud = {
        happy_identity: "d57d4ddd717264c9f15936f7363c2967",
        account_kind: "happy_cloud",
        connection_hash: "b80a0513e78e12adeb67c08224c895fd",
        member_role: "owner",
    };
    const install = (account_kind: string) => ({
        happy_identity: null,
        account_kind,
        connection_hash: null,
        member_role: null,
    });
    expect(client.captured.map(identity)).toEqual([
        cloud,
        {
            happy_identity: "5557bc1b55d86ecf107cc178cc656c3d",
            account_kind: "my_computer",
            connection_hash: "ae1a514e954a010911c973b46fc98173",
            member_role: null,
        },
        // A paired agent whose instance is not an id is unknown, not hashed.
        install("my_computer"),
        // A team server is never hashed, though its instance is known.
        install("team_server"),
        install("none"),
        install("none"),
        install("happy_cloud"),
        install("happy_cloud"),
        install("none"),
    ]);
    expect(client.captured[6]!.properties).not.toHaveProperty("is_new_account");
    client.captured.length = 0;

    // A server made is the new connection's once its server ID is read.
    analytics.cloudConnectReport({
        kind: "serverCreated",
        result: { ok: true, connectionId: "cloud-new" },
        durationMs: 2_000,
    });
    // A server joined whose ID never comes goes with no server.
    analytics.cloudInviteReport({ kind: "joined", connectionId: "cloud-slow" });
    expect(client.captured).toEqual([]);
    publish({
        ...snapshot,
        happyAgents: [
            ...snapshot.happyAgents,
            entry({ id: "cloud-new", happyCloud: true }),
            entry({ id: "cloud-slow", happyCloud: true }),
        ],
    });
    expect(client.captured).toEqual([]);
    publish({
        ...snapshot,
        happyAgents: snapshot.happyAgents.map((item) =>
            item.id === "cloud-new" ? { ...item, instanceId: SERVER } : item,
        ),
    });
    expect(client.captured.map(({ event }) => event)).toEqual(["cloud_server_created"]);
    expect(identity(client.captured[0]!)).toEqual({
        happy_identity: null,
        account_kind: "happy_cloud",
        connection_hash: "b80a0513e78e12adeb67c08224c895fd",
        member_role: null,
    });
    vi.advanceTimersByTime(10_001);
    expect(client.captured.map(({ event }) => event)).toEqual([
        "cloud_server_created",
        "cloud_server_joined",
    ]);
    expect(identity(client.captured[1]!)).toEqual(install("happy_cloud"));
    client.captured.length = 0;

    // The rail: said once the account picked is open, and it is the event's account.
    analytics.accountSelected("team");
    expect(client.captured).toEqual([]);
    publish({ ...snapshot, activeHappyAgentId: "team" });
    publish({ ...snapshot });
    // Picking the open account, or one that never opens, says nothing.
    analytics.accountSelected("team");
    analytics.accountSelected("local");
    vi.advanceTimersByTime(10_001);
    publish({ ...snapshot, activeHappyAgentId: "local" });
    expect(client.captured).toHaveLength(1);
    expect(client.captured[0]).toMatchObject({
        event: "account_switched",
        properties: { from_kind: "happy_cloud", to_kind: "team_server" },
    });
    expect(identity(client.captured[0]!)).toEqual(install("team_server"));
    // The install's own ID goes in as the event leaves.
    const installId = "0190e0d4-0000-4000-8000-000000000001";
    expect(
        analyticsEnvelope("account_switched", client.captured[0]!.properties, {
            distinctId: installId,
            insertId: "0190e0d4-0000-7000-8000-000000000000",
            timestamp: "2026-01-01T00:00:00.000Z",
        })?.properties,
    ).toMatchObject({ happy_identity: installId, account_kind: "team_server" });
    analytics.dispose();
});

it("reports a sign-in begun and left, a phone's code, and a server that could not be joined", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate(),
        client,
        welcome: { get: () => ({ welcomeAcknowledged: true }) } as WelcomeStore,
    });
    analytics.cloudConnectReport({
        kind: "signInStarted",
        surface: "first_launch",
        provider: "github",
    });
    analytics.cloudConnectReport({
        kind: "signInCancelled",
        surface: "first_launch",
        provider: "github",
    });
    analytics.cloudConnectReport({
        kind: "signInStarted",
        surface: "add_account",
        provider: "qr_code",
    });
    analytics.cloudConnectReport({ kind: "signInFailed", code: "expired", provider: "qr_code" });
    analytics.cloudConnectReport({
        kind: "signInCompleted",
        surface: "add_account",
        provider: "qr_code",
    });
    analytics.cloudConnectReport({ kind: "serverJoinFailed", code: "timed_out" });
    analytics.cloudConnectReport({ kind: "serverJoinFailed", code: "forbidden" });
    analytics.cloudInviteReport({ kind: "signInStarted" });
    analytics.cloudInviteReport({ kind: "signInCancelled" });
    for (const reason of [
        "invalid",
        "expired",
        "revoked",
        "exhausted",
        "accepted",
        "emailMismatch",
        "unreachable",
        "failed",
    ] as const)
        analytics.cloudInviteReport({ kind: "joinFailed", reason });

    const own = ({ event, properties }: Captured) => {
        const {
            happy_identity: _identity,
            account_kind,
            connection_hash: _hash,
            member_role: _role,
            client: _client,
            device_class: _class,
            app_version: _version,
            flavor: _flavor,
            os: _os,
            os_version: _osVersion,
            arch: _arch,
            agent_os: _agentOs,
            agent_location: _location,
            happy_agent_version: _agentVersion,
            ...rest
        } = properties;
        expect(account_kind).toBe("happy_cloud");
        return { event, ...rest };
    };
    expect(client.captured.map(own)).toEqual([
        {
            event: "sign_in_started",
            method: "happy_cloud",
            surface: "first_launch",
            sign_in_provider: "github",
        },
        {
            event: "sign_in_cancelled",
            method: "happy_cloud",
            surface: "first_launch",
            sign_in_provider: "github",
        },
        {
            event: "sign_in_started",
            method: "happy_cloud",
            surface: "add_account",
            sign_in_provider: "qr_code",
        },
        {
            event: "sign_in_failed",
            method: "happy_cloud",
            error_code: "expired",
            sign_in_provider: "qr_code",
        },
        {
            event: "sign_in_completed",
            method: "happy_cloud",
            surface: "add_account",
            sign_in_provider: "qr_code",
        },
        { event: "cloud_server_join_failed", via: "sign_in", error_code: "unreachable" },
        { event: "cloud_server_join_failed", via: "sign_in", error_code: "unknown" },
        // The welcome is behind this window: an invitation's sign-in adds an account.
        { event: "sign_in_started", method: "happy_cloud", surface: "add_account" },
        { event: "sign_in_cancelled", method: "happy_cloud", surface: "add_account" },
        ...[
            "invalid",
            "expired",
            "revoked",
            "used_up",
            "already_accepted",
            "email_mismatch",
            "unreachable",
            "unknown",
        ].map((error_code) => ({
            event: "cloud_server_join_failed",
            via: "invite_link",
            error_code,
        })),
    ]);
    // Every one of them is the catalog's, whole, as it leaves.
    for (const { event, properties } of client.captured)
        expect(envelopeOf(event, properties), event).toBeDefined();
    analytics.dispose();
});

it("names a phone's code and an invitation as steps on the way in, once per arrival", () => {
    const client = clientCreate();
    const analytics = desktopAnalyticsCreate({
        development: false,
        happyAgents: directoryCreate(),
        client,
        welcome: { get: () => ({ welcomeAcknowledged: true }) } as WelcomeStore,
    });
    const listeners = new Set<() => void>();
    const notify = () => {
        for (const listener of listeners) listener();
    };
    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };
    let cloud: ReturnType<NonNullable<DesktopScreensSource["cloudConnect"]>["get"]> = {
        kind: "welcome",
    };
    let invite: ReturnType<NonNullable<DesktopScreensSource["invite"]>["get"]>;
    analytics.screensFollow({
        history: () => ({ location: { pathname: "/" }, subscribe: () => () => undefined }),
        routeOf: () => undefined,
        cloudConnect: { get: () => cloud, subscribe, surface: () => "first_launch" },
        invite: { get: () => invite, subscribe },
        localSetupShown: () => false,
        welcomeShown: () => false,
        covered: () => false,
        coveredSubscribe: subscribe,
    });
    cloud = { kind: "deviceCode" };
    notify();
    cloud = { kind: "deviceClaimed", emoji: ["🐶", "🐱", "🦊", "🐻"] };
    notify();
    cloud = { kind: "deviceEnded", reason: "expired" };
    notify();
    invite = { kind: "loading" };
    notify();
    invite = { kind: "failed", message: PRIVATE_TEXT };
    notify();
    invite = { kind: "leaving", invitation: 1, view: invite };
    notify();
    invite = undefined;
    notify();
    const steps = client.captured
        .filter(({ event }) => event === "onboarding_step_viewed")
        .map(({ properties }) => [properties.step, properties.surface]);
    expect(steps).toEqual([
        ["sign_in", "first_launch"],
        ["qr_sign_in", "first_launch"],
        // Over a window whose welcome is behind it: adding an account.
        ["invite", "add_account"],
        // What the invitation stood over arrives again once it is gone.
        ["qr_sign_in", "first_launch"],
    ]);
    analytics.dispose();
});
