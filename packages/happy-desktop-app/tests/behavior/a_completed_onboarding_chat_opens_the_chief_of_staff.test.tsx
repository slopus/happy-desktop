import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import {
    appearanceStoreCreate,
    happyAgentClockStoreCreate,
    happyAgentOnboardingStoreCreate,
    type HappyAgentProfileStore,
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
    type WelcomeStore,
} from "happy-desktop-state";
import { happyAgentSyncCreate } from "../../../happy-desktop-state/src/happyAgentConnection/happyAgentSync.js";
import { HappyAgentOnboardingBoundary } from "../../sources/components/HappyAgentOnboardingBoundary";

/*
 * A server's onboarding chat, completed in the server's own window, ends in
 * the reader's conversation with the Chief of Staff, which starts by itself.
 * The server announces what completing changed before it answers the window's
 * own Complete, so the window hears of it first.
 */

beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
    // jsdom lays nothing out and scrolls nothing.
    Element.prototype.scrollTo ??= () => undefined;
});
afterEach(() => {
    vi.unstubAllGlobals();
});

const settle = (ms = 60) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

/** Happy Cloud's `/v0/onboarding…`, as hc-api answers it for the person who made the server. */
function serverCreate() {
    let chat: "completable" | "completed" = "completable";
    // Nothing is pending, and the reader's onboarding is recorded finished, a moment apart.
    let finished = false;
    let recorded = false;
    let started = false;
    const calls: string[] = [];
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
        answer = resolve;
    });
    const view = { id: "server", name: "acme", display_name: "Acme" };
    const onboarding = () => ({
        completed: true,
        finished,
        gates: [
            {
                id: "mobileApp",
                scope: "member",
                requirement: "optional",
                status: finished ? "skipped" : "open",
                blocking: false,
                canComplete: true,
                data: {},
            },
        ],
        steps: {
            profile: { done: true },
            project: { done: false },
            providers: { done: true, signedIn: [] },
            chiefOfStaff: { done: true, name: "Robin", botId: "bot", started },
        },
        person: { finished: recorded, gates: ["mobileApp"] },
        chat: { status: chat === "completed" ? "completed" : "open" },
        desktopHandoff: {
            state: recorded ? "complete" : "none",
            required: false,
            sessionBinding: "b".repeat(43),
        },
    });
    const request: HappyCloudRequest = async (method, path, _body, _headers, signal) => {
        const route = `${method} ${path.split("?")[0]}`;
        calls.push(route);
        switch (route) {
            case "GET v0/onboarding/chat":
                if (path.includes("after="))
                    await new Promise((_, reject) =>
                        signal?.addEventListener("abort", () => reject(signal.reason)),
                    );
                return {
                    status: chat,
                    items: [{ id: "1", role: "agent", text: "All set.", created_at: "2026-12-21" }],
                    input: { kind: "none" },
                    awaiting: null,
                    text_open: false,
                    cursor: "1.1",
                    server: view,
                };
            case "POST v0/onboarding/chat/complete":
                await answered;
                return { server: view };
            case "POST v0/onboarding/chief/start":
                if (!recorded)
                    throw new HappyCloudRequestRefusal(
                        "Finish setup first.",
                        "onboarding_incomplete",
                        409,
                        {},
                    );
                started = true;
                return { agentId: "chief-agent", messageId: "first", started: true };
            case "POST v0/onboarding/complete":
                finished = true;
                recorded = true;
                return {
                    completed: true,
                    firstCompletion: false,
                    landOn: "chief",
                    landingAgentId: "chief-agent",
                    chiefStarted: started,
                };
            default:
                throw new Error(`Not served: ${route}`);
        }
    };
    return {
        calls,
        onboarding,
        request,
        /** The chat is over in the directory; the setup it finishes is not finished yet. */
        chatEnd: () => {
            chat = "completed";
        },
        /** Every step was answered in the chat, before Complete. */
        stepsAnswer: () => {
            finished = true;
        },
        /** Another device of the reader's started the Chief of Staff first. */
        chiefStartElsewhere: () => {
            started = true;
        },
        /** Its optional steps are skipped and the reader's onboarding is recorded finished. */
        setupFinish: () => {
            finished = true;
            recorded = true;
        },
        completeAnswer: () => answer(),
    };
}

async function windowOpen(server = serverCreate()) {
    const { source, writer } = happyAgentSyncCreate();
    const opened: string[] = [];
    const store = happyAgentOnboardingStoreCreate(
        {
            endpoint: "https://acme.example/",
            getOnboarding: async () => server.onboarding(),
        } as never,
        source,
        {
            setupActive: true,
            cloudRequest: server.request,
            onFinished: ({ agentId }) => {
                opened.push(agentId);
            },
        },
    );
    onTestFinished(() => store[Symbol.dispose]());
    const still = <T,>(value: T) => ({ get: () => value, subscribe: () => () => undefined });
    const view = render(
        <HappyAgentOnboardingBoundary
            appearance={appearanceStoreCreate()}
            clock={happyAgentClockStoreCreate()}
            online
            onRetry={() => undefined}
            placeholderSeed="acme"
            profile={
                still({
                    name: "Ann",
                    email: "",
                    loading: false,
                    saving: false,
                }) as unknown as HappyAgentProfileStore
            }
            store={store}
            welcome={still({ welcomeAcknowledged: true }) as unknown as WelcomeStore}
        >
            <p>workspace</p>
        </HappyAgentOnboardingBoundary>,
    );
    onTestFinished(() => view.unmount());
    act(() => {
        store.onboardingShow(true);
        writer.onboardingReceived({
            onboarding: server.onboarding() as never,
            profile: null as never,
            suggestedPhoto: null,
        });
    });
    /** The server's live event, heard over the connection. */
    const event = async (type: string) => {
        await act(async () => {
            writer.updateReceived({ kind: "event", event: { type } } as never);
        });
        await settle();
    };
    const complete = async () => {
        const button = await waitFor(() => view.getByRole("button", { name: /complete/iu }), {
            timeout: 5_000,
        });
        fireEvent.click(button);
        await waitFor(() => expect(server.calls).toContain("POST v0/onboarding/chat/complete"));
    };
    const landed = async () => {
        await waitFor(() => expect(opened).toEqual(["chief-agent"]), { timeout: 2_000 });
        await waitFor(() => expect(view.queryByText("workspace")).toBeTruthy(), {
            timeout: 2_000,
        });
        expect(
            server.calls.filter((call) => call === "POST v0/onboarding/chief/start"),
        ).toHaveLength(1);
    };
    return { server, view, event, complete, landed, opened, store };
}

it("starts and opens it when Complete is answered before anything is announced", async () => {
    const { server, event, complete, landed } = await windowOpen();
    await complete();
    server.chatEnd();
    server.setupFinish();
    server.completeAnswer();
    await settle();
    await event("onboarding.updated");
    await landed();
});

it("starts and opens it when the finished setup is announced before Complete is answered", async () => {
    const { server, event, complete, landed } = await windowOpen();
    await complete();
    server.chatEnd();
    server.setupFinish();
    await event("onboarding.updated");
    server.completeAnswer();
    await landed();
});

it("starts and opens it when the bot is renamed before the setup is finished", async () => {
    const { server, event, complete, landed } = await windowOpen();
    await complete();
    server.chatEnd();
    await event("bot.updated");
    server.setupFinish();
    await event("onboarding.updated");
    server.completeAnswer();
    await landed();
});

it("does not start it before the server recorded the setup finished", async () => {
    const server = serverCreate();
    server.stepsAnswer();
    const { event, complete, landed } = await windowOpen(server);
    await complete();
    server.chatEnd();
    await event("bot.updated");
    expect(server.calls).not.toContain("POST v0/onboarding/chief/start");
    server.setupFinish();
    await event("onboarding.updated");
    server.completeAnswer();
    await landed();
});

it("starts and opens it when another device completed the chat shown here", async () => {
    const { server, event, landed, view } = await windowOpen();
    await waitFor(() => view.getByRole("button", { name: /complete/iu }), { timeout: 5_000 });
    server.chatEnd();
    server.setupFinish();
    expect(server.onboarding()).toMatchObject({
        finished: true,
        steps: { chiefOfStaff: { started: false } },
        desktopHandoff: { state: "complete" },
    });
    await event("onboarding.updated");
    await landed();
});

it("opens it when another device completed the chat and started it first", async () => {
    const { server, event, landed, view } = await windowOpen();
    await waitFor(() => view.getByRole("button", { name: /complete/iu }), { timeout: 5_000 });
    server.chatEnd();
    server.setupFinish();
    server.chiefStartElsewhere();
    await event("onboarding.updated");
    await landed();
});

it("starts and opens it after a restart between Complete and the first prompt", async () => {
    const server = serverCreate();
    server.chatEnd();
    server.setupFinish();
    const { landed } = await windowOpen(server);
    await landed();
});
