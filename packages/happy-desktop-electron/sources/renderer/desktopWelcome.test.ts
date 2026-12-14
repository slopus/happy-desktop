import { afterEach, expect, it, vi } from "vitest";
import {
    welcomeStoreCreate,
    type HappyAgentOnboardingSnapshot,
    type ServerSession,
} from "happy-desktop-state";
import type { HappyAgentDirectoryEntry } from "./happyAgentDirectoryStore";
import { desktopWelcomeCloudRestore, desktopWelcomePersistence } from "./desktopWelcome";

function observable<T>(initial: T) {
    const listeners = new Set<() => void>();
    let value = initial;
    return {
        get: () => value,
        set(next: T) {
            value = next;
            for (const listener of listeners) listener();
        },
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        listeners,
    };
}
const server = "cloud-acme";
const id = `connection:${server}`;
const binding = "a".repeat(43);
const sessionsOf = (state: ServerSession["state"], connectionId = server) => ({
    loaded: true,
    sessions: new Map([[connectionId, { connectionId, state }]]),
});
const answer = (state: "desktop" | "paired" | "complete" | "none", available = true) => ({
    available,
    pending: false,
    invites: { email: "", sent: [] },
    state: {
        completed: state === "complete",
        desktopHandoff: { state, required: state === "desktop", sessionBinding: binding },
        steps: {
            profile: { done: true },
            project: { done: true },
            providers: { done: state !== "desktop", signedIn: [] },
        },
    },
});
function restored(activeHappyAgentId: string | undefined, initial = sessionsOf("restoring")) {
    // The per-connection welcome made it to disk but the global one did not.
    const storage = new Map([
        [`happy.welcome.v1:${id}`, JSON.stringify({ welcomeAcknowledged: true })],
    ]);
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => storage.get(key),
        setItem: (key: string, value: string) => storage.set(key, value),
    });
    const welcome = welcomeStoreCreate(desktopWelcomePersistence());
    const sessions = observable(initial);
    const onboarding = observable<HappyAgentOnboardingSnapshot>({
        available: false,
        pending: false,
        invites: { email: "", sent: [] },
    });
    const entry = {
        id,
        remoteId: server,
        happyCloud: true,
        setup: { onboarding },
    } as unknown as HappyAgentDirectoryEntry;
    const directory = observable({ activeHappyAgentId, happyAgents: [entry] });
    const runtime = observable({
        phase: "off" as const,
        targets: [],
        update: { status: "idle" as const },
    });
    const connect = observable<{ kind: "deviceCode" } | undefined>(undefined);
    const open = vi.fn(() => welcome.welcomeAcknowledge());
    const stop = desktopWelcomeCloudRestore({
        welcome,
        sessions,
        directory,
        runtime,
        connect,
        open,
    });
    const listening = () =>
        [directory, sessions, runtime, connect, onboarding].some(
            (source) => source.listeners.size > 0,
        );
    return { sessions, directory, onboarding, welcome, connect, open, stop, listening };
}
afterEach(() => vi.unstubAllGlobals());

it.each(["desktop", "paired", "complete"] as const)(
    "recovers a %s target whose window welcome was lost on process exit",
    (state) => {
        const app = restored(id);
        expect(app.welcome.get().welcomeAcknowledged).toBe(false);
        app.sessions.set(sessionsOf("signedIn"));
        app.onboarding.set(answer(state, false));
        expect(app.open).not.toHaveBeenCalled();
        app.onboarding.set(answer(state));
        expect(app.open).toHaveBeenCalledExactlyOnceWith(server);
        expect(welcomeStoreCreate(desktopWelcomePersistence()).get().welcomeAcknowledged).toBe(
            true,
        );
        expect(app.listening()).toBe(false);
    },
);

it.each([undefined, "local", ""])(
    "resumes the only restored server with no prior cloud selection (%s)",
    (selection) => {
        const app = restored(selection);
        app.onboarding.set(answer("desktop"));
        expect(app.open).not.toHaveBeenCalled();
        app.sessions.set(sessionsOf("signedIn"));
        expect(app.open).toHaveBeenCalledExactlyOnceWith(server);
        app.stop();
    },
);

it.each([
    "another server",
    "a new sign-in",
    "local setup",
    "revocation",
    "a replacement",
    "a closed window",
])("a late restore cannot take over after %s", (change) => {
    const app = restored(id);
    switch (change) {
        case "another server":
            app.directory.set({
                ...app.directory.get(),
                activeHappyAgentId: "connection:cloud-other",
            });
            break;
        case "a new sign-in":
            app.connect.set({ kind: "deviceCode" });
            app.connect.set(undefined);
            break;
        case "local setup":
            app.welcome.welcomeAcknowledge();
            break;
        case "revocation":
            app.sessions.set(sessionsOf("signedOut"));
            break;
        case "a replacement":
            app.sessions.set(sessionsOf("signedIn", "cloud-other"));
            break;
        case "a closed window":
            app.stop();
            break;
    }
    app.sessions.set(sessionsOf("signedIn"));
    app.onboarding.set(answer("desktop"));
    expect(app.open).not.toHaveBeenCalled();
    expect(app.listening()).toBe(false);
});

it("never chooses a server by list order or resumes a brand new sign-in", () => {
    const two = sessionsOf("signedIn");
    two.sessions.set("cloud-other", { connectionId: "cloud-other", state: "signedIn" });
    for (const initial of [two, { loaded: true, sessions: new Map() }]) {
        const app = restored(undefined, initial);
        app.sessions.set(sessionsOf("signedIn"));
        app.onboarding.set(answer("complete"));
        expect(app.open).not.toHaveBeenCalled();
        expect(app.listening()).toBe(false);
    }
});
