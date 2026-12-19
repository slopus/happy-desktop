import "../../../../scripts/test-scratch.mjs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ElectronApplication, Page } from "playwright";

import {
    HAPPY_CLOUD_API_URL,
    HAPPY_CLOUD_IDENTITY_URL,
} from "../../../happy-desktop-electron/sources/shared/happyCloud.js";
import {
    fakeHappyCloudAccountCreate,
    type FakeHappyCloudAccount,
} from "../../../happy-desktop-electron/sources/testing/fakeHappyCloudAccount.js";
import { linuxDisplayEnvironment, linuxHeadlessArguments } from "./browserPreview.js";
import {
    gymElectronInvisibleAssert,
    gymElectronLaunch,
    gymElectronVideoRecord,
    type GymElectronVideoResult,
} from "./launch.js";
import { electronEntrypointResolve, workspaceRootResolve } from "./paths.js";

/**
 * Happy Cloud's onboarding chat in the real desktop app, against the fake
 * account API, recorded:
 *
 *     pnpm --dir packages/happy-desktop-gym gym:electron:onboarding-chat [--out <dir>]
 *
 * The app is launched hidden through `gymElectronLaunch`, with throwaway user
 * data and home. Its main process sends Happy Cloud's identity provider and
 * account API to a loopback server in this process, which answers as the fake
 * account (`fakeHappyCloudAccount`): the app's own shell, IPC, store and
 * screen are the real ones. It signs in by email code, lands in a new chat,
 * and answers it the ways a person does, each recorded with
 * `gymElectronVideoRecord` while every chat box is read on every frame:
 *
 *   - `multi-line`: a three-line answer typed and sent;
 *   - `options`: a long list of options, one picked;
 *   - `long-reply`: a reply long enough to scroll the transcript;
 *   - `large-window`: the whole chat again on a large window.
 *
 * Each recording's frames are checked as the browser chaos test checks its
 * own (`CloudOnboardingChat.chaos.test.tsx`): no box steps in height, no
 * message moves except by what glided, nothing overlaps. Two more hold on
 * every frame: the dock's foot and left edge stay where they are in the
 * window, and a step's card is the same DOM node from frame to frame.
 * Screenshots of each window size go next to the videos, with `report.json`.
 */

interface Arguments {
    readonly out: string;
}

function argumentsRead(argv: readonly string[]): Arguments {
    const index = argv.indexOf("--out");
    const out = index >= 0 ? argv[index + 1] : undefined;
    return { out: out ?? join(workspaceRootResolve(), ".context", "gym-onboarding-chat") };
}

const LONG_REPLY = [
    "Great, **Acme Robotics** it is. Here is what I'll set up for you, so you know what to expect:",
    "- A server named **@acme-robotics**, at [acme-robotics.happy.engineering](https://acme-robotics.happy.engineering)",
    "- A shared workspace your whole team can open from Happy on any computer",
    "- Agents that work on your code, write and review pull requests, and keep notes as they go",
    "- A place for your team's skills, so every agent learns how you like things done",
    "- Invitations you can send by link or email whenever you're ready",
    "Every one of these can change later in Settings. Nothing is shared outside your team until you say so, and you can add computers, models and people at any time.",
    "One more thing before we finish: how big is the team that will use it?",
].join("\n\n");

/** The conversation the fake account's agent holds, turn by turn. */
function chatScript(account: FakeHappyCloudAccount) {
    account.onboardingChat = true;
    account.chatReplyDelayMs = 1400;
    account.chatTurns = [
        {
            text: "Hi! I'm **Happy**. I'll set up your team's server with you. It takes about a minute.\n\nWhat's your team called, and what does it do?",
            input: { kind: "text", placeholder: "Your team, in a few words" },
        },
        {
            text: "Nice to meet you. What will your agents mostly work on?",
            input: {
                kind: "options",
                // Tap or type: the text field comes under the options.
                text: { placeholder: "Or say it in your own words" },
                options: [
                    "Code",
                    "Research",
                    "Design",
                    "Support",
                    "Operations",
                    "Sales",
                    "Writing",
                    "Data and analytics",
                    "Just me, really?! (solo)",
                ].map((label) => ({ id: label.toLowerCase(), label })),
            },
        },
        {
            text: LONG_REPLY,
            input: {
                kind: "options",
                options: ["Just me", "2–10", "11–50", "More than 50"].map((label) => ({
                    id: label,
                    label,
                })),
            },
        },
    ];
}

const jwt = (claims: Record<string, unknown>) =>
    `${Buffer.from("{}").toString("base64url")}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

async function bodyRead(request: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf8");
}

/**
 * Happy Cloud on loopback: `/auth/…` as the identity provider's email-code
 * sign-in, `/api/v1/session` trading its identity token for a session, and
 * the rest of `/api/…` as the fake account API.
 */
async function cloudServe(account: FakeHappyCloudAccount) {
    const answer = async (request: IncomingMessage, response: ServerResponse) => {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        const body = await bodyRead(request);
        const json = (value: unknown, status = 200) => {
            response.writeHead(status, { "content-type": "application/json" });
            response.end(JSON.stringify(value));
        };
        if (url.pathname === "/auth/v2/auth/email/start") return json({});
        if (url.pathname === "/auth/v2/auth/email/verify") {
            const { email } = JSON.parse(body) as { email: string };
            return json({ id_token: jwt({ aud: "happy", sub: email, email }) });
        }
        if (url.pathname === "/api/v1/session") {
            const { id_token: idToken } = JSON.parse(body) as { id_token: string };
            const claims = JSON.parse(
                Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8"),
            ) as { email: string };
            return json({
                access_token: account.sessionOpen(claims.email),
                refresh_token: "refresh",
                expires_in: 3600,
            });
        }
        if (!url.pathname.startsWith("/api/")) return json({ error: "not_found" }, 404);
        const headers: Record<string, string> = {};
        for (const name of ["authorization", "content-type", "accept"]) {
            const value = request.headers[name];
            if (typeof value === "string") headers[name] = value;
        }
        const reply = await account.fetch(
            new URL(`${url.pathname.slice(5)}${url.search}`, HAPPY_CLOUD_API_URL),
            {
                method: request.method ?? "GET",
                headers,
                ...(body === "" ? {} : { body }),
            },
        );
        response.writeHead(reply.status, {
            "content-type": reply.headers.get("content-type") ?? "application/json",
        });
        response.end(Buffer.from(await reply.arrayBuffer()));
    };
    const server = createServer((request, response) => {
        answer(request, response).catch((error: unknown) => {
            response.writeHead(500);
            response.end(String(error));
        });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No loopback port.");
    return { port: address.port, close: () => server.close() };
}

/** Sends the app's Happy Cloud requests to the loopback server; everything else as it was. */
async function cloudRoute(app: ElectronApplication, port: number) {
    await app.evaluate(
        ({ net, protocol }, routes) => {
            protocol.handle("https", (request) => {
                const url = new URL(request.url);
                for (const [origin, prefix] of routes)
                    if (url.origin === origin)
                        return net.fetch(`${prefix}${url.pathname.slice(1)}${url.search}`, {
                            method: request.method,
                            headers: request.headers,
                            body: request.body,
                            duplex: "half",
                            bypassCustomProtocolHandlers: true,
                        } as RequestInit);
                return net.fetch(request, { bypassCustomProtocolHandlers: true });
            });
        },
        [
            [new URL(HAPPY_CLOUD_API_URL).origin, `http://127.0.0.1:${String(port)}/api/`],
            [new URL(HAPPY_CLOUD_IDENTITY_URL).origin, `http://127.0.0.1:${String(port)}/auth/`],
        ] as const,
    );
}

async function windowSize(app: ElectronApplication, page: Page, width: number, height: number) {
    await app.evaluate(
        ({ BrowserWindow }, size) => {
            for (const window of BrowserWindow.getAllWindows())
                window.setContentSize(size.width, size.height);
        },
        { width, height },
    );
    await page.waitForFunction(
        (size) => window.innerWidth === size.width && window.innerHeight === size.height,
        { width, height },
    );
}

/*
 * Every chat box on every painted frame, read in the window as the browser chaos
 * test reads them: each message and hint by its entry, its contents clipped
 * under the room its gliding box keeps, its box's height and running glide;
 * and the dock with what it holds. Plain script: tsx would name inner
 * functions through a helper the page does not have.
 */
const SAMPLER = `(() => {
    const frames = [];
    const state = { on: true, frames };
    window.__happyChatFrames = state;
    const glideOf = (element) => {
        const glide = element.getAnimations().find((a) => a.id === "glide");
        if (!glide || glide.playState !== "running") return undefined;
        const keys = glide.effect.getKeyframes();
        return { from: parseFloat(keys[0].height), to: parseFloat(keys[keys.length - 1].height),
            time: Number(glide.currentTime) };
    };
    const clip = (content, box) => {
        const rect = content.getBoundingClientRect();
        if (box.dataset.gliding === undefined) return { top: rect.top, bottom: rect.bottom };
        const room = parseFloat(getComputedStyle(box.firstElementChild).paddingTop);
        const top = box.getBoundingClientRect().top + room;
        return { top: Math.max(rect.top, top), bottom: Math.max(top, rect.bottom) };
    };
    const nodes = window.__happyChatNodes || (window.__happyChatNodes = new Map());
    const read = () => {
        const boxes = [];
        const chat = document.querySelector('[data-testid="cloud-onboarding-chat"]');
        if (!chat) return boxes;
        for (const outer of chat.querySelectorAll(".happy-cloud-chat__entry")) {
            const content = outer.querySelector(".happy-cloud-chat__bubble, .happy-cloud-chat__card-slot") ||
                outer.querySelector(".happy-cloud-chat__error, .happy-cloud-chat__reconnecting");
            const glide = glideOf(outer);
            // A step's card: which node it is, numbered as first seen, and its state.
            const card = outer.querySelector('[data-happy-desktop-ui="onboarding-step-card"]');
            if (card && !nodes.has(card)) nodes.set(card, nodes.size + 1);
            boxes.push({ key: outer.dataset.entry, ...clip(content, outer),
                height: outer.getBoundingClientRect().height, glide,
                entering: content.getAnimations().length > 0,
                ...(card ? { card: { node: nodes.get(card), state: card.dataset.state } } : {}) });
        }
        // The dock: one room for the lane and the text field, whatever of them is there.
        const dock = chat.querySelector('[data-happy-desktop-ui="cloud-chat-dock"]');
        const room = dock.getBoundingClientRect();
        boxes.push({ key: "dock", content: "room", ...clip(dock.firstElementChild, dock),
            height: room.height, glide: glideOf(dock), entering: false,
            foot: room.bottom, left: room.left });
        return boxes;
    };
    // Read once the frame has been painted: a task posted from the frame's
    // callback runs after its layout, resize observers and paint, so it sees
    // what the frame showed, not a state between an event and the frame.
    const channel = new MessageChannel();
    let at = 0;
    channel.port1.onmessage = () => {
        if (!state.on) return;
        frames.push({ at, width: innerWidth, height: innerHeight, boxes: read() });
        requestAnimationFrame(loop);
    };
    const loop = (time) => {
        at = time;
        channel.port2.postMessage(0);
    };
    requestAnimationFrame(loop);
})()`;

interface SampledBox {
    readonly key: string;
    readonly top: number;
    readonly bottom: number;
    readonly height: number;
    /** The glide carrying it, and how far into it the animation's own clock is. */
    readonly glide?: { readonly from: number; readonly to: number; readonly time: number };
    readonly entering: boolean;
    readonly content?: string;
    /** The dock's foot and left edge in the window. */
    readonly foot?: number;
    readonly left?: number;
    /** A step's card: which DOM node it is, and the state it shows. */
    readonly card?: { readonly node: number; readonly state: string };
}
interface SampledFrame {
    readonly at: number;
    readonly width: number;
    readonly height: number;
    readonly boxes: readonly SampledBox[];
}

/** The glide curve's steepest slope over its average, with a margin: cubic-bezier(0.2, 0, 0, 1) is 4.05. */
const GLIDE_STEEPEST = 4.2;
const GLIDE_MS = 280;

/** The chaos test's per-frame property, over a recording's frames. */
function jumpsFind(frames: readonly SampledFrame[], typing: boolean): string[] {
    const problems: string[] = [];
    for (let index = 1; index < frames.length; index += 1) {
        const before = new Map(frames[index - 1]!.boxes.map((box) => [box.key, box]));
        const frame = frames[index]!;
        const now = new Map(frame.boxes.map((box) => [box.key, box]));
        const dt = Math.max(1, frame.at - frames[index - 1]!.at);
        const resized =
            Math.abs(frame.width - frames[index - 1]!.width) +
            Math.abs(frame.height - frames[index - 1]!.height);
        let changed = 0;
        for (const was of before.values()) if (!now.has(was.key)) changed += was.height;
        for (const box of now.values()) {
            const was = before.get(box.key);
            const step = Math.abs(box.height - (was?.height ?? 0));
            changed += step;
            if (step <= 0.5) continue;
            const glide = box.glide ?? was?.glide;
            // The glide's own clock, where it ran across both frames: the
            // frames' stamps can lag what a busy compositor painted.
            const ran =
                box.glide && was?.glide && box.glide.to === was.glide.to
                    ? Math.max(dt, box.glide.time - was.glide.time)
                    : dt;
            if (!glide) {
                // The answer field grows with the lines the person types.
                if (!(typing && box.key === "dock"))
                    problems.push(
                        `${box.key} stepped ${step.toFixed(1)}px in height at frame ${String(index)}`,
                    );
                continue;
            }
            const most =
                Math.abs(glide.to - glide.from) * Math.min(1, (GLIDE_STEEPEST * ran) / GLIDE_MS) +
                1;
            if (step > most)
                problems.push(
                    `${box.key} glided ${step.toFixed(1)}px in ${ran.toFixed(0)}ms at frame ${String(index)}`,
                );
        }
        for (const box of now.values()) {
            const was = before.get(box.key);
            if (!was || box.entering || was.entering || box.content !== was.content) continue;
            if (typing && box.key === "dock") continue;
            const move = Math.max(Math.abs(box.top - was.top), Math.abs(box.bottom - was.bottom));
            if (move > changed + resized + 0.5)
                problems.push(
                    `${box.key} jumped ${move.toFixed(1)}px at frame ${String(index)} (heights glided ${changed.toFixed(1)}px, window ${resized.toFixed(1)}px)`,
                );
        }
        // The dock keeps one place in the window, whatever comes and goes above and in it.
        const dock = now.get("dock");
        const dockWas = before.get("dock");
        if (dock?.foot !== undefined && dockWas?.foot !== undefined && resized === 0) {
            const moved = Math.max(
                Math.abs(dock.foot - dockWas.foot),
                Math.abs((dock.left ?? 0) - (dockWas.left ?? 0)),
            );
            if (moved > 0.5)
                problems.push(`the dock moved ${moved.toFixed(1)}px at frame ${String(index)}`);
        }
        // A step's card is one node for its whole life.
        for (const box of now.values()) {
            const was = before.get(box.key);
            if (box.card && was?.card && box.card.node !== was.card.node)
                problems.push(
                    `${box.key}: its card was replaced going from ${was.card.state} to ${box.card.state} at frame ${String(index)}`,
                );
        }
        const shown = [...now.values()]
            .filter((box) => box.bottom - box.top > 1)
            .sort((a, b) => a.top - b.top);
        for (let at = 1; at < shown.length; at += 1)
            if (shown[at]!.top < shown[at - 1]!.bottom - 1)
                problems.push(
                    `${shown[at - 1]!.key} and ${shown[at]!.key} overlap by ${(shown[at - 1]!.bottom - shown[at]!.top).toFixed(1)}px at frame ${String(index)}`,
                );
    }
    return problems;
}

interface Recording {
    readonly video: GymElectronVideoResult;
    readonly frames: number;
    /** Where the dock's foot stood, lowest and highest, over the frames at the first frame's window size. */
    readonly dockFoot: readonly [number, number];
    readonly problems: readonly string[];
}

/** The range the dock's foot stood in, while the window was the size it started at. */
function dockFootRange(frames: readonly SampledFrame[]): readonly [number, number] {
    const first = frames[0];
    const feet = frames
        .filter((frame) => frame.width === first?.width && frame.height === first.height)
        .flatMap((frame) =>
            frame.boxes.flatMap((box) => (box.foot === undefined ? [] : [box.foot])),
        );
    return [Math.min(...feet), Math.max(...feet)];
}

/** Records `act` to `<out>/<name>.webm` while every chat box is read on every frame. */
async function record(
    page: Page,
    out: string,
    name: string,
    act: () => Promise<void>,
    typing = false,
): Promise<Recording> {
    const video = await gymElectronVideoRecord(page, { path: join(out, `${name}.webm`) });
    await page.evaluate(SAMPLER);
    await page.waitForTimeout(400);
    await act();
    const frames = (await page.evaluate(
        "(() => { const s = window.__happyChatFrames; s.on = false; return s.frames; })()",
    )) as SampledFrame[];
    const result = await video.stop();
    return {
        video: result,
        frames: frames.length,
        dockFoot: dockFootRange(frames),
        problems: jumpsFind(frames, typing).slice(0, 20),
    };
}

/** Waits until the agent has spoken `count` times and every box has settled. */
async function agentSpoke(page: Page, count: number) {
    await page.waitForFunction(
        (want) =>
            document.querySelectorAll('.happy-cloud-chat__entry[data-role="agent"]').length >=
                want &&
            document.querySelectorAll(".happy-cloud-chat__glide[data-gliding]").length === 0,
        count,
        { timeout: 30_000, polling: 100 },
    );
    // The words type in after the bubble has opened.
    await page.waitForTimeout(1800);
}

async function appLaunch(root: string, workspaceRoot: string) {
    const home = join(root, "home");
    await mkdir(home, { recursive: true });
    const entry = electronEntrypointResolve(workspaceRoot);
    return gymElectronLaunch({
        args: [
            `--user-data-dir=${join(root, "user-data")}`,
            ...linuxHeadlessArguments(),
            entry.main,
        ],
        cwd: workspaceRoot,
        env: {
            HOME: home,
            HAPPY_HOME_DIR: join(home, ".happy"),
            PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
            TMPDIR: root,
            TEMP: root,
            TMP: root,
            XDG_CONFIG_HOME: join(home, ".config"),
            XDG_CACHE_HOME: join(home, ".cache"),
            XDG_DATA_HOME: join(home, ".local", "share"),
            XDG_STATE_HOME: join(home, ".local", "state"),
            ...linuxDisplayEnvironment(),
        },
        executablePath: entry.executable,
        timeout: 90_000,
    });
}

/** Signs in by email code from the first screen, which lands in a new onboarding chat. */
async function signIn(page: Page, email: string) {
    await page.getByText("Happy Cloud", { exact: true }).click();
    await page.getByRole("button", { name: "Get started" }).click();
    await page.getByRole("button", { name: "Continue with email" }).click();
    await page.waitForTimeout(500);
    await page.keyboard.type(email);
    await page.keyboard.press("Enter");
    await page.getByLabel("Code").fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByTestId("cloud-onboarding-chat").waitFor({ timeout: 30_000 });
    await agentSpoke(page, 1);
}

/** One whole session in a fresh app on a window of `size`: signed in, then `run`. */
async function session(
    workspaceRoot: string,
    scratch: string,
    size: { readonly width: number; readonly height: number },
    run: (page: Page, app: ElectronApplication) => Promise<void>,
) {
    const account = fakeHappyCloudAccountCreate();
    chatScript(account);
    const cloud = await cloudServe(account);
    const root = await mkdtemp(join(scratch, "hdg-chat-"));
    const app = await appLaunch(root, workspaceRoot);
    try {
        await cloudRoute(app, cloud.port);
        const page = await app.firstWindow();
        await page.waitForLoadState("domcontentloaded");
        await gymElectronInvisibleAssert(app);
        await windowSize(app, page, size.width, size.height);
        try {
            await signIn(page, "steve@acme.com");
            await run(page, app);
        } catch (error) {
            await page.screenshot({ path: join(scratch, "failure.png") }).catch(() => undefined);
            const chat = await page
                .getByTestId("cloud-onboarding-chat")
                .innerText()
                .catch(() => "");
            throw new Error(`${String(error)}\nThe chat showed:\n${chat}`);
        }
        await gymElectronInvisibleAssert(app);
    } finally {
        await app.close().catch(() => undefined);
        cloud.close();
    }
}

const SMALL = { width: 900, height: 640 } as const;
const LARGE = { width: 1600, height: 1200 } as const;

async function main(): Promise<number> {
    const options = argumentsRead(process.argv.slice(2));
    await mkdir(options.out, { recursive: true });
    const workspaceRoot = workspaceRootResolve();
    const scratch = process.env.TMPDIR ?? options.out;
    const recordings: Record<string, Recording> = {};
    // A hidden surface with nothing consuming its frames can leave a screenshot
    // waiting for one, as on Linux between recordings: asking again gets it.
    const shot = async (page: Page, name: string) => {
        const path = join(options.out, `${name}.png`);
        await page.screenshot({ path, timeout: 5_000 }).catch(() => page.screenshot({ path }));
    };

    await session(workspaceRoot, scratch, SMALL, async (page) => {
        await shot(page, "small-first-question");
        recordings["multi-line"] = await record(
            page,
            options.out,
            "multi-line",
            async () => {
                await page.keyboard.type("Acme Robotics.", { delay: 40 });
                await page.keyboard.press("Shift+Enter");
                await page.keyboard.type("We build robots", { delay: 40 });
                await page.keyboard.press("Shift+Enter");
                await page.keyboard.type("that build robots.", { delay: 40 });
                await page.waitForTimeout(500);
                await page.keyboard.press("Enter");
                await agentSpoke(page, 2);
            },
            true,
        );
        await shot(page, "small-options");
        recordings.options = await record(page, options.out, "options", async () => {
            await page.getByRole("button", { name: "Data and analytics" }).click();
            await agentSpoke(page, 3);
        });
        recordings["long-reply"] = await record(page, options.out, "long-reply", async () => {
            await page.waitForTimeout(600);
            await page.getByRole("button", { name: "2–10" }).click();
            await agentSpoke(page, 4);
            await page.getByRole("button", { name: "Complete" }).waitFor();
            await page.waitForTimeout(600);
        });
        await shot(page, "small-complete");
    });

    await session(workspaceRoot, scratch, LARGE, async (page, app) => {
        recordings["large-window"] = await record(
            page,
            options.out,
            "large-window",
            async () => {
                await shot(page, "large-first-question");
                await page.keyboard.type("Acme Robotics.", { delay: 30 });
                await page.keyboard.press("Shift+Enter");
                await page.keyboard.type("We build robots that build robots.", { delay: 30 });
                await page.keyboard.press("Enter");
                await agentSpoke(page, 2);
                await shot(page, "large-options");
                await page.getByRole("button", { name: "Code" }).click();
                await agentSpoke(page, 3);
                await page.getByRole("button", { name: "Just me" }).click();
                await agentSpoke(page, 4);
                await shot(page, "large-complete");
                // The person drags the window smaller and back, a few pixels a frame.
                for (let step = 0; step < 40; step += 1) {
                    await app.evaluate(({ BrowserWindow }, at) => {
                        for (const window of BrowserWindow.getAllWindows())
                            window.setContentSize(1600 - at * 12, 1200 - at * 12);
                    }, step);
                    await page.waitForTimeout(16);
                }
                await page.waitForTimeout(800);
            },
            true,
        );
    });

    const report = Object.fromEntries(
        Object.entries(recordings).map(([name, recording]) => [
            name,
            {
                video: recording.video.path,
                durationMs: recording.video.durationMs,
                framesSampled: recording.frames,
                dockFoot: recording.dockFoot,
                problems: recording.problems,
            },
        ]),
    );
    await writeFile(join(options.out, "report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    return Object.values(recordings).some((recording) => recording.problems.length > 0) ? 1 : 0;
}

process.exitCode = await main();
