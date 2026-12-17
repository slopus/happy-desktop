import { once } from "node:events";
import { createServer, type ServerResponse } from "node:http";
import { HappyAgentClient } from "@slopus/happy-agent-client";
import {
    connectHappyAgent,
    happyAgentOnboardingStoreCreate,
    happyCloudRequestCreate,
    type HappyAgentOnboardingState,
} from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { afterEach, expect, it, vi } from "vitest";

// Keep the server in memory while the SDK, bootstrap, HTTP failures and SSE
// reconnects use real sockets. A new window retains only its last saved answer.
const cleanup: (() => void)[] = [];
afterEach(() => {
    for (const close of cleanup.splice(0).reverse()) close();
});
const wait = (check: () => void) => vi.waitFor(check, { timeout: 5_000, interval: 20 });

const chatFirst = { version: 1, model: "fable", prompt: "ask" } as const;
async function clusterOpen(starter = false) {
    const fixture = fakeHappyAgentDaemonCreate();
    const bootstrap = await fixture.client.getDesktopBootstrap();
    let stream: ServerResponse | undefined;
    const requests: string[] = [];
    const submissions: unknown[] = [];
    const server = {
        binding: "a".repeat(43),
        required: true,
        complete: false,
        started: false,
        failure: "none" as "before" | "after" | "hold" | "none",
        refused: false,
        streamUnavailable: false,
        streams: 0,
        requests,
        submissions,
        disconnect: () => stream?.destroy(),
        hint: () =>
            stream?.write(
                'id: z\nevent: onboarding.updated\ndata: {"type":"onboarding.updated","cursor":"z"}\n\n',
            ),
    };
    const state = () => ({
        ...bootstrap.onboarding,
        completed: starter || server.complete,
        finished: server.complete,
        ...(starter
            ? {
                  chatFirst,
                  person: { finished: server.complete },
                  steps: {
                      ...bootstrap.onboarding.steps,
                      chiefOfStaff: { started: server.started },
                  },
              }
            : {}),
        gates: starter
            ? []
            : [
                  { id: "mobileApp", requirement: "optional", status: "open" },
                  {
                      id: "inference",
                      requirement: "required",
                      status: server.required ? "open" : "done",
                  },
              ],
        desktopHandoff: {
            state: server.complete ? "complete" : starter ? "none" : "desktop",
            required: !starter && server.required,
            sessionBinding: server.binding,
        },
    });
    const http = createServer(async (request, response) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        requests.push(`${request.method} ${url.pathname}`);
        function json(body: unknown, status = 200) {
            response.writeHead(status, { "content-type": "application/json" });
            response.end(JSON.stringify(body));
        }
        if (server.refused || request.headers.authorization !== "Bearer fixture")
            return json({ code: "unauthorized" }, 401);
        switch (url.pathname) {
            case "/v0/bootstrap/desktop":
                return json({ ...bootstrap, onboarding: state() });
            case "/v0/health":
                return json(bootstrap.health);
            case "/v0/onboarding":
                return json(state());
            case "/v0/events/stream": {
                server.streams++;
                if (server.streamUnavailable) return json({ code: "unavailable" }, 503);
                stream = response;
                response.writeHead(200, {
                    "content-type": "text/event-stream",
                    "cache-control": "no-cache",
                });
                const hello = {
                    cursor: bootstrap.cursor,
                    resumed: false,
                    gap: url.searchParams.has("after"),
                };
                response.write(`event: hello\ndata: ${JSON.stringify(hello)}\n\n`);
                return;
            }
            case "/v0/onboarding/complete": {
                let data = "";
                for await (const chunk of request) data += String(chunk);
                const body = data ? (JSON.parse(data) as { sessionBinding?: string }) : {};
                submissions.push(body);
                if (body.sessionBinding !== server.binding)
                    return json({ code: "onboarding_session_changed" }, 409);
                if (server.failure === "hold") return;
                if (server.failure === "before") return response.destroy();
                const firstCompletion = !server.complete;
                server.complete = true;
                server.started = true;
                if (server.failure === "after") return response.destroy();
                if (starter)
                    return json({
                        completed: true,
                        firstCompletion,
                        chiefStarted: true,
                        chatFirst,
                        landOn: "chief",
                        landingAgentId: "chief-agent",
                    });
                return json({ completed: true, landOn: "home" });
            }
            default:
                return json({ code: "not_found" }, 404);
        }
    });
    http.listen(0, "127.0.0.1");
    await once(http, "listening");
    cleanup.push(() => {
        http.close();
        http.closeAllConnections();
    });
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("Expected a loopback address");
    const endpoint = `http://127.0.0.1:${address.port}/`;
    let cached: HappyAgentOnboardingState | undefined;
    const windowOpen = () => {
        const options = { endpoint, token: "fixture" };
        const client = new HappyAgentClient(options);
        const connection = connectHappyAgent({ ...options, client });
        const replaced = vi.fn();
        const opened = vi.fn();
        const completed = vi.fn();
        const store = happyAgentOnboardingStoreCreate(client, connection.sync, {
            initialState: cached,
            cloudRequest: happyCloudRequestCreate(options),
            onStateChange: (state) => {
                cached = state;
            },
            onSessionChanged: replaced,
            onFinished: opened,
            onCompleted: completed,
        });
        store.subscribe(() => undefined);
        store.onboardingShow(true);
        connection.connectGroups({ onChange: () => undefined, onError: () => undefined });
        const close = () => {
            store[Symbol.dispose]();
            connection.close();
        };
        cleanup.push(close);
        const current = () => store.get().flow?.current;
        return { store, current, close, replaced, opened, completed };
    };
    return { server, windowOpen };
}

it("observes completion elsewhere while Continue is enabled and SSE is unavailable from boot", async () => {
    const { server, windowOpen } = await clusterOpen();
    server.streamUnavailable = true;
    const window = windowOpen();
    await wait(() => expect(window.current()?.blocking).toBe(true));
    server.required = false;
    await vi.waitFor(() => expect(window.current()?.status).toBe("done"), { timeout: 8_000 });
    server.complete = true;
    await vi.waitFor(
        () => expect(window.store.get().state?.desktopHandoff?.state).toBe("complete"),
        { timeout: 13_000 },
    );
    expect(window.current()).toBeUndefined();
    expect(server.streams).toBeGreaterThan(0);
    expect(server.submissions).toHaveLength(0);
}, 30_000);

it("recovers a lost provider event across an SSE gap and confirms a dropped completion reply on reload", async () => {
    const { server, windowOpen } = await clusterOpen();
    const first = windowOpen();
    await wait(() => expect(first.current()?.blocking).toBe(true));
    await wait(() => expect(server.streams).toBe(1));
    server.disconnect();
    server.required = false;
    await wait(() => expect(server.streams).toBeGreaterThan(1));
    await wait(() => expect(first.current()).toMatchObject({ id: "inference", status: "done" }));
    expect(server.submissions).toHaveLength(0);
    server.failure = "after";
    first.store.gateContinue("inference");
    await wait(() => expect(first.store.get().state?.desktopHandoff?.state).toBe("complete"));
    first.close();
    const restarted = windowOpen();
    await wait(() => expect(restarted.store.get().state?.desktopHandoff?.state).toBe("complete"));
    expect(server.submissions).toEqual([{ sessionBinding: server.binding, chiefIntro: true }]);
    expect(restarted.current()).toBeUndefined();
});

it("resumes a write lost before commit and rejects an old login after server credentials change", async () => {
    const { server, windowOpen } = await clusterOpen();
    server.required = false;
    server.failure = "before";
    const first = windowOpen();
    await wait(() => expect(server.submissions).toHaveLength(1));
    first.close();
    server.failure = "none";
    const resumed = windowOpen();
    await wait(() => expect(resumed.store.get().state?.desktopHandoff?.state).toBe("complete"));
    expect(server.submissions).toEqual([
        { sessionBinding: server.binding, chiefIntro: true },
        { sessionBinding: server.binding, chiefIntro: true },
    ]);
    server.binding = "b".repeat(43);
    server.required = true;
    server.complete = false;
    server.hint();
    await wait(() => expect(resumed.replaced).toHaveBeenCalledOnce());
    expect(resumed.store.get().state).toBeUndefined();
    expect(server.complete).toBe(false);
});

it("rejects the previous binding if a different sign-in replaces it just before Continue", async () => {
    const { server, windowOpen } = await clusterOpen();
    const window = windowOpen();
    await wait(() => expect(window.current()?.blocking).toBe(true));
    server.required = false;
    window.store.onboardingRead();
    await wait(() => expect(window.current()?.status).toBe("done"));
    const first = server.binding;
    server.binding = "c".repeat(43);
    window.store.gateContinue("inference");
    await wait(() => expect(window.replaced).toHaveBeenCalledOnce());
    expect(server.submissions).toEqual([{ sessionBinding: first, chiefIntro: true }]);
    expect(server.complete).toBe(false);
});

it("parks a revoked sign-in and checks the current session upon restoration", async () => {
    const { server, windowOpen } = await clusterOpen();
    const window = windowOpen();
    await wait(() => expect(window.current()?.blocking).toBe(true));
    server.refused = true;
    window.store.onboardingRead();
    await wait(() => expect(window.store.get().error).toBeDefined());
    window.store.gateContinue("inference");
    server.binding = "d".repeat(43);
    server.required = false;
    server.refused = false;
    window.store.onboardingRead();
    await wait(() => expect(window.replaced).toHaveBeenCalledOnce());
    expect(server.submissions).toHaveLength(0);
});

it("resumes on a new connection after disposing a window during a stalled completion", async () => {
    const { server, windowOpen } = await clusterOpen();
    server.failure = "hold";
    server.required = false;
    const first = windowOpen();
    await wait(() => expect(server.submissions).toHaveLength(1));
    first.close();
    server.failure = "none";
    const next = windowOpen();
    await wait(() => expect(next.store.get().state?.desktopHandoff?.state).toBe("complete"));
    expect(server.submissions).toEqual([
        { sessionBinding: server.binding, chiefIntro: true },
        { sessionBinding: server.binding, chiefIntro: true },
    ]);
});

it("opens the starter conversation after a lost HTTP response and leaves a completed reader alone on relaunch", async () => {
    const { server, windowOpen } = await clusterOpen(true);
    server.failure = "after";
    const first = windowOpen();
    await wait(() => expect(first.store.get().chatFirstError).toBeTruthy());
    expect(server.submissions).toEqual([{ sessionBinding: server.binding }]);
    expect(first.opened).not.toHaveBeenCalled();
    expect(first.completed).not.toHaveBeenCalled();
    server.failure = "none";
    first.store.chatFirstRetry();
    await wait(() => expect(first.opened).toHaveBeenCalledTimes(1));
    expect(first.completed).toHaveBeenCalledExactlyOnceWith({
        landing: { agentId: "chief-agent" },
        first: false,
        chatFirst,
    });
    expect(first.store.get().chiefIntro).toBeUndefined();
    first.close();
    const next = windowOpen();
    await wait(() => expect(next.store.get().available).toBe(true));
    expect(next.opened).not.toHaveBeenCalled();
    expect(server.submissions).toEqual([
        { sessionBinding: server.binding },
        { sessionBinding: server.binding },
    ]);
});

it("resumes an unfinished first turn and stops when the bound session changes", async () => {
    const { server, windowOpen } = await clusterOpen(true);
    server.complete = true;
    server.failure = "before";
    const first = windowOpen();
    await wait(() => expect(first.store.get().chatFirstError).toBeTruthy());
    server.binding = "b".repeat(43);
    server.failure = "none";
    first.store.chatFirstRetry();
    await wait(() => expect(first.replaced).toHaveBeenCalled());
    expect(first.opened).not.toHaveBeenCalled();
    expect(first.completed).not.toHaveBeenCalled();
    expect(server.started).toBe(false);
});
