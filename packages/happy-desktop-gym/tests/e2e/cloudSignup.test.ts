import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit, type Page } from "playwright";
import { expect, it } from "vitest";
import { createClusterLeaveFixture } from "../../perf/clusterLeaveFixture.js";
import { testDepthBrowsers, testDepthRead } from "../../sources/testDepth.js";

const renderer = fileURLToPath(
    new URL("../../../happy-desktop-electron/dist/renderer", import.meta.url),
);
const chatFirst = { version: 2, model: "deepseek", prompt: "show" };
const binding = "s".repeat(43);

// Replace only the native boundary. The renderer runs its real account,
// connection, onboarding and conversation stores against the local fixture.
async function installAccountBridge(page: Page) {
    await page.addInitScript(() => {
        const subscriptions = new Set<() => void>();
        const subscribe = () => () => {};
        let account = false,
            connected = false;
        const creates: string[] = [];
        const unexpected: string[] = [];
        const expired = {
            ok: false,
            code: "sign_in_required",
            message: "Sign in.",
        };
        const server = {
            id: "starter-id",
            name: "test-space",
            displayName: "Test space",
            url: "https://test-space.example",
        };
        const connectionId = "cloud-test-space";
        Object.assign(window, {
            creates,
            unexpected,
            happyDesktop: {
                doNotTrack: true,
                subscribe,
                guestKeySubscribe: subscribe,
                windowStateSubscribe: subscribe,
                cloudAuthCallbackSubscribe: subscribe,
                navigationStepSubscribe: subscribe,
                browserOpenSubscribe: subscribe,
                browserStatusSubscribe: subscribe,
                zoomSubscribe: subscribe,
                daemonSubscribe: subscribe,
                onboardingSubscribe: subscribe,
                desktopConfigGet: async () => ({
                    version: 1,
                    appearance: "system",
                    defaultEffort: "medium",
                    defaultPermissionMode: "auto",
                    modelPreferences: [],
                    scrollbarVisibility: "automatic",
                }),
                runtimeGet: async () => ({
                    phase: "off",
                    directHttpUrl: location.origin,
                    targets: [],
                    update: { status: "idle" },
                }),
                onboardingGet: async () => ({
                    stage: "welcome",
                    busy: false,
                    freshness: "fresh",
                }),
                windowStateGet: async () => ({ fullScreen: false }),
                daemonGet: async () => ({
                    install: { phase: "idle" },
                    installation: "absent",
                    managed: false,
                    operation: "idle",
                    runtime: "off",
                    updateAvailable: false,
                    versions: [],
                }),
                cloudAuthCallbackPending: async () => false,
                cloudAuthCallbackTake: async () => undefined,
                appearanceSet: () => {},
                keepAwakeSet: () => {},
                dockUnreadSet: () => {},
                serverSignInBegin: async () => expired,
                serverSignInFinish: async () => expired,
                serverSignInCancel: async () => {},
                serverSessionsGet: async () =>
                    connected ? [{ state: "signedIn", connectionId }] : [],
                serverSessionsSubscribe: (listener: () => void) => {
                    subscriptions.add(listener);
                    return () => subscriptions.delete(listener);
                },
                happyCloud: {
                    accountSignOut: async () => {
                        account = false;
                    },
                    accountRead: async () =>
                        account
                            ? {
                                  ok: true,
                                  value: {
                                      email: "owner@example.org",
                                      name: "Owner",
                                  },
                              }
                            : expired,
                    emailCodeStart: async () => ({ ok: true }),
                    emailCodeVerify: async () => {
                        account = true;
                        return { ok: true };
                    },
                    serversList: async () => (account ? { ok: true, value: [] } : expired),
                    serverCreate: async (name: string) => {
                        creates.push(name);
                        return { ok: true, value: server };
                    },
                    serverConnect: async (id: string) => {
                        if (id !== server.id) throw new Error("Wrong server");
                        connected = true;
                        for (const listener of subscriptions) listener();
                        return { ok: true, value: connectionId };
                    },
                },
            },
        });
        new MutationObserver(() => {
            for (const title of [
                "Create your server",
                "Create your profile",
                "Meet your Chief of Staff",
            ])
                if (document.body?.innerText.includes(title)) unexpected.push(title);
        }).observe(document, { subtree: true, childList: true });
    });
}

async function serveSignup(
    page: Page,
    fixture: Awaited<ReturnType<typeof createClusterLeaveFixture>>,
    retry: boolean,
) {
    const origin = new URL(fixture.baseUrl).origin;
    const completions: unknown[] = [];
    const calls: string[] = [];
    let finished = false;
    const answers: unknown[] = [];
    const question = {
        id: "review",
        agentId: "fixturechiefagent",
        toolCallId: "tool-contact",
        status: "pending",
        createdAt: Date.now(),
        autoResolveAt: null,
        answers: null,
        answeredAt: null,
        context: "```text\nTo: happy@example.org\nSubject: Feedback\n\nShare this draft.\n```",
        questions: [
            {
                id: "contact_happy",
                header: "Contact Happy",
                question: "Send this email to the people building Happy?",
                multiSelect: false,
                options: [
                    { label: "Send to Happy", description: "Send the email" },
                    { label: "Edit first", description: "Make changes in chat" },
                    { label: "Don't send", description: "Cancel" },
                ],
            },
        ],
    };
    await page.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== origin) return route.abort();
        const prefix = "/v0/connections/cloud-test-space/api";
        if (!url.pathname.startsWith(prefix + "/")) {
            const path = resolve(
                renderer,
                "." + (url.pathname === "/" ? "/index.html" : url.pathname),
            );
            if (!path.startsWith(renderer + sep)) return route.abort();
            return route.fulfill({ path });
        }
        url.pathname = url.pathname.slice(prefix.length);
        const path = url.pathname;
        calls.push(`${request.method()} ${path}`);
        const direct = {
            url: url.href,
            headers: {
                ...request.headers(),
                authorization: `Bearer ${fixture.accessToken}`,
            },
        };
        if (path === "/v0/server/access") return route.fulfill({ json: { access: "active" } });
        if (path === "/v0/bootstrap/desktop" || path === "/v0/onboarding") {
            const json = await (await route.fetch(direct)).json();
            const state = json.onboarding ?? json;
            state.finished = state.person.finished = finished;
            state.steps.chiefOfStaff.started = finished;
            state.chatFirst = chatFirst;
            state.desktopHandoff = {
                state: finished ? "complete" : "none",
                required: false,
                sessionBinding: binding,
            };
            return route.fulfill({ json });
        }
        if (path === "/v0/onboarding/complete") {
            completions.push(request.postDataJSON());
            finished = true;
            if (retry && completions.length === 1)
                return route.fulfill({
                    status: 503,
                    json: { code: "unavailable", message: "Try again" },
                });
            return route.fulfill({
                json: {
                    completed: true,
                    firstCompletion: !retry,
                    landOn: "chief",
                    landingAgentId: "fixturechiefagent",
                    chiefStarted: true,
                    chatFirst,
                },
            });
        }
        if (path === "/v0/agents/fixturechiefagent/bootstrap") {
            const state = await (await route.fetch(direct)).json();
            state.agent.pendingQuestionId = question.id;
            return route.fulfill({ json: state });
        }
        if (path === "/v0/agents/fixturechiefagent/messages") {
            const state = await (await route.fetch(direct)).json();
            state.runs[0].messages[0].content.push({
                type: "tool_call",
                id: question.toolCallId,
                name: "contact_happy",
                arguments: { message: "Share this draft." },
                status: "running",
            });
            return route.fulfill({ json: state });
        }
        if (path === "/v0/agents/fixturechiefagent/question")
            return route.fulfill({
                json: { question: answers.length ? null : question },
            });
        if (path === "/v0/agents/fixturechiefagent/question/review/answer") {
            answers.push(request.postDataJSON());
            return route.fulfill({
                json: {
                    question: {
                        ...question,
                        status: "answered",
                        answers: request.postDataJSON().answers,
                        answeredAt: Date.now(),
                    },
                },
            });
        }
        return route.continue(direct);
    });
    return { origin, completions, calls, answers };
}

async function reviewContact(
    page: Page,
    answers: unknown[],
    choice: "Send to Happy" | "Edit first" | "Don't send",
) {
    const submit = page.getByRole("button", { name: "Submit", exact: true });
    await submit.waitFor();

    expect(await page.locator("code").innerText()).toContain(
        "To: happy@example.org\nSubject: Feedback\n\nShare this draft.",
    );
    expect(await page.getByRole("checkbox", { name: "Send to Happy" }).isChecked()).toBe(false);
    expect(await submit.isDisabled()).toBe(true);

    await page.getByRole("checkbox", { name: choice }).check();
    expect(answers).toEqual([]);
    await submit.click();
    await expect
        .poll(() => answers)
        .toEqual([
            {
                answers: { contact_happy: [choice] },
                mutationId: expect.any(String),
            },
        ]);
}

// Drive the built Desktop renderer. The in-memory account bridge replaces
// native sign-in and a local Cluster replay answers the server requests.
for (const engine of testDepthBrowsers(testDepthRead(process.env.HAPPY_TEST_DEPTH))) {
    it.each([false, true])(
        `${engine}: a fresh Cloud sign-in opens the Chief's chat without a walkthrough (retry: %s)`,
        async (retry) => {
            const browser = await { chromium, webkit }[engine].launch();
            try {
                const fixture = await createClusterLeaveFixture({ taskCount: 2, runningAgents: 0 });
                try {
                    const page = await browser.newPage({
                        viewport: { width: 1280, height: 800 },
                        deviceScaleFactor: 2,
                        serviceWorkers: "block",
                    });
                    const errors: string[] = [];
                    page.on("pageerror", (e) => errors.push(e.message));
                    page.setDefaultTimeout(6000);
                    const { origin, completions, calls, answers } = await serveSignup(
                        page,
                        fixture,
                        retry,
                    );
                    await installAccountBridge(page);
                    try {
                        await page.goto(origin, { waitUntil: "domcontentloaded" });
                        await page.getByRole("radio", { name: /Happy Cloud/ }).click();
                        await page.getByRole("button", { name: "Get started" }).click();
                        await page.getByRole("button", { name: /with email/i }).click();
                        await page.locator("input[type=email]").fill("owner@example.org");
                        await page.getByRole("button", { name: "Send code", exact: true }).click();
                        await page.locator("input[autocomplete=one-time-code]").fill("123456");
                        await page.getByRole("button", { name: "Sign in", exact: true }).click();
                        if (retry) await page.getByRole("button", { name: "Try again" }).click();
                        await page.getByRole("heading", { name: "Chief of Staff" }).waitFor();
                        await reviewContact(page, answers, retry ? "Edit first" : "Send to Happy");
                        expect(calls).toContain("GET /v0/agents/fixturechiefagent/question");
                        expect(completions).toEqual(
                            Array(retry ? 2 : 1).fill({ sessionBinding: binding }),
                        );
                        expect(await page.evaluate(() => Reflect.get(window, "creates"))).toEqual([
                            "@starter",
                        ]);
                        expect(
                            await page.evaluate(() => Reflect.get(window, "unexpected")),
                        ).toEqual([]);
                        expect(errors).toEqual([]);
                    } finally {
                        await page.close();
                    }
                } finally {
                    await fixture.close();
                }
            } finally {
                await browser.close();
            }
        },
        35000,
    );
}
