import * as world from "./world.mjs";
import { cuid, nodeAvatarSet, personalOpen, photoSet } from "../team/personal.mjs";
import { phoneOpen } from "../team/phone.mjs";
import { execFile as execFileCallback } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);

/**
 * The whole app, as one window: the server rail, the sidebar, and the new
 * task, in a golden rectangle tall enough to hold the agent's line and its
 * whole diagnosis card in view. Recorded at HAPPY_DEMO_DEVICE_SCALE=2.
 * GENUI_VIEWPORT=WxH tries another size in a rehearsal.
 */
const viewport = (() => {
    const [width, height] = (process.env.GENUI_VIEWPORT ?? "1456x900").split("x").map(Number);
    return { width, height };
})();
/** Kirill's sidebar at the app's own width; a window that kept another is dragged back to it. */
const sidebarWidth = 288;

/** Kirill's computer, opened beside the gym; the window runs on it. */
let personal;
/** Steve's own client into Happy Core: everything he does off the phone goes through it. */
let steve;
let filmed = {};
let framing;
const cues = [];
/** `place` is what a captioned cut may point at: `{ rect }` in CSS pixels or `{ phoneRect }` in phone points. */
const cue = (name, demo, phone, place = {}) => {
    cues.push({ name, seconds: demo.timing.frames / demo.timing.fps, ...place });
    phone?.cue?.(name, demo);
};

async function until(demo, read, label, timeout = 30000, interval = 200) {
    const deadline = Date.now() + timeout;
    for (;;) {
        const value = await Promise.resolve()
            .then(read)
            .catch(() => undefined);
        if (value) return value;
        if (Date.now() > deadline) throw new Error(`Gen UI demo: timed out waiting for ${label}.`);
        await demo.hold(interval);
    }
}

/**
 * The take is shot in two passes on one timeline, so each screen keeps its
 * frame rate: the phone's, with the Simulator running, and then the
 * desktop's, without it. Every moment both screens share is a beat. The
 * phone's pass records when each beat fell; the desktop's pass waits for the
 * same instant on its own clock before acting, so the phone's movie from the
 * first pass lands on the second's frames. `late` is how far the desktop's
 * pass missed a beat it could not reach in time.
 */
function beatsCreate(demo, schedule) {
    const seconds = () => demo.timing.frames / demo.timing.fps;
    const at = {};
    const late = {};
    return {
        at,
        late,
        async beat(name) {
            if (schedule) {
                const target = schedule[name];
                if (target === undefined)
                    throw new Error(`The phone's pass has no "${name}" beat.`);
                const wait = target - seconds();
                if (wait > 0) await demo.hold(wait * 1000);
                late[name] = seconds() - target;
            }
            at[name] = seconds();
        },
        /** A beat the phone set, at the take's second it fell on. */
        record(name, value) {
            at[name] = value;
        },
    };
}

/** About how long Steve's tap takes from his client to Kirill's window, as measured. */
const steveTripSeconds = 0.05;

/**
 * The Gen UI cards in the conversation, in order, each with its box and
 * whether it is in view whole: its top and bottom on screen and under
 * nothing of the window's.
 */
async function genUiCards(page) {
    return page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="conversation-gen-ui"]')].map((card) => {
            const box = card.getBoundingClientRect();
            const inside = (y) => {
                const hit = document.elementFromPoint(box.x + box.width / 2, y);
                return hit !== null && card.contains(hit);
            };
            return {
                y: Math.round(box.y),
                height: Math.round(box.height),
                bottom: Math.round(box.bottom),
                whole:
                    box.top >= 0 &&
                    box.bottom <= window.innerHeight &&
                    inside(box.top + 4) &&
                    inside(box.bottom - 4),
            };
        }),
    );
}

/**
 * A feature the landing page shows as a still: where it is drawn, in CSS
 * pixels of the window, and a lossless shot of it with a margin around, in
 * `stills/<feature>.png`, with each shape it is cut along and that shape's
 * corner radius. The open model picker's menus, the first Gen UI card, or
 * the sidebar section holding a task down to its last row in full view.
 * `bare` leaves the recorder's own pointer out, for a shot before the take.
 */
async function still(page, output, feature, { taskTitle, bare = false } = {}) {
    const found = await page.evaluate(
        ({ feature, taskTitle }) => {
            const box = (element) => {
                const rect = element.getBoundingClientRect();
                const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
                return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, radius };
            };
            const union = (boxes) => {
                const x = Math.min(...boxes.map((b) => b.x));
                const y = Math.min(...boxes.map((b) => b.y));
                const right = Math.max(...boxes.map((b) => b.x + b.width));
                const bottom = Math.max(...boxes.map((b) => b.y + b.height));
                return { x, y, width: right - x, height: bottom - y };
            };
            if (feature === "model-picker") {
                const menus = [
                    ...document.querySelectorAll(
                        '[data-happy-desktop-ui="composer-model-control-menu"], [data-happy-desktop-ui="composer-model-control-models"]',
                    ),
                ].filter((menu) => menu.getClientRects().length > 0);
                return { rect: union(menus.map(box)), parts: menus.map(box) };
            }
            if (feature === "genui-card") {
                const card = document.querySelector('[data-testid="conversation-gen-ui"]');
                // The card's own rounded box, inside the message's wrapper.
                const shape = [card, ...card.querySelectorAll("*")].find(
                    (node) => Number.parseFloat(getComputedStyle(node).borderTopWidth) > 0,
                );
                return { rect: box(shape ?? card), parts: [box(shape ?? card)] };
            }
            const label = [
                ...document.querySelectorAll('[data-happy-desktop-ui="sidebar-item-label"]'),
            ].find((node) => node.textContent === taskTitle);
            const section = label.closest('[data-happy-desktop-ui="sidebar-section"]');
            const rect = box(section);
            let scroller = section.parentElement;
            while (scroller && !/auto|scroll/u.test(getComputedStyle(scroller).overflowY))
                scroller = scroller.parentElement;
            const edge = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
            const rows = [...section.querySelectorAll('[data-happy-desktop-ui="sidebar-item"]')]
                .map((row) => row.getBoundingClientRect())
                .filter((row) => row.height > 0 && row.bottom <= edge);
            const bottom = Math.max(...rows.map((row) => row.bottom)) + 6;
            return { rect: { ...rect, height: bottom - rect.y } };
        },
        { feature, taskTitle },
    );
    const margin = 24;
    const viewport = page.viewportSize();
    const x = Math.max(0, Math.floor(found.rect.x - margin));
    const y = Math.max(0, Math.floor(found.rect.y - margin));
    const shot = {
        x,
        y,
        width: Math.min(viewport.width, Math.ceil(found.rect.x + found.rect.width + margin)) - x,
        height: Math.min(viewport.height, Math.ceil(found.rect.y + found.rect.height + margin)) - y,
    };
    await mkdir(join(output, "stills"), { recursive: true });
    await page.screenshot({
        path: join(output, "stills", `${feature}.png`),
        clip: shot,
        ...(bare ? { style: "#happy-demo-overlay { visibility: hidden !important; }" } : {}),
    });
    return { ...found, shot };
}

/**
 * Every height and place each Gen UI card is drawn at, on the take's clock,
 * from when the first appears: a card that grows, or moves while nothing
 * new arrives, is the jump this take must not have.
 */
function cardsFollow(page, seconds) {
    const seen = [];
    let timer;
    return {
        seen,
        start() {
            timer = setInterval(async () => {
                const cards = await genUiCards(page).catch(() => null);
                if (!cards || cards.length === 0) return;
                const key = JSON.stringify(cards.map((card) => [card.y, card.height]));
                if (key !== seen.at(-1)?.key)
                    seen.push({ seconds: Math.round(seconds() * 1000) / 1000, key, cards });
            }, 50);
        },
        stop() {
            clearInterval(timer);
        },
    };
}

/** The phone's movie from its own pass, at exactly the desktop pass's length. */
async function phoneConform(source, target, frames, fps) {
    await execFile("ffmpeg", [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        source,
        "-vf",
        `fps=${fps},tpad=stop_mode=clone:stop=${frames}`,
        "-frames:v",
        String(frames),
        "-an",
        "-c:v",
        "libx264",
        "-crf",
        "12",
        "-preset",
        "slow",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        target,
    ]);
}

/** Off-camera polling, before the take has a timeline. */
async function wait(read, label, timeout = 90000) {
    const deadline = Date.now() + timeout;
    for (;;) {
        const value = await Promise.resolve()
            .then(read)
            .catch(() => undefined);
        if (value) return value;
        if (Date.now() > deadline) throw new Error(`Gen UI demo: timed out preparing ${label}.`);
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
}

const exists = (path) =>
    access(path).then(
        () => true,
        () => false,
    );

/** A member's profile on Happy Core: their name, their GitHub picture, setup done. */
async function memberPrepare(client, member) {
    const { profile } = await client.getProfile();
    if (profile.name !== member.name || profile.email === null)
        await client.updateProfile(
            { name: member.name, email: member.email, mutationId: randomUUID() },
            { ifMatch: profile.version },
        );
    await photoSet(client, member.photo);
    if (!(await client.getOnboarding()).completed) await client.completeOnboarding();
    return (await client.getProfile()).profile;
}

/**
 * Every project wears its icon from the world's definition, also on a world
 * seeded before that icon changed.
 */
async function projectPicturesSet(client, projectIds) {
    for (const repository of [world.repository, ...world.backgroundRepositories]) {
        const id = projectIds[repository.name];
        const { project } = await client.getProject(id);
        await client.setProjectAvatar(
            id,
            {
                contentType: "image/png",
                data: await readFile(join(import.meta.dirname, "../..", repository.avatar)),
            },
            { ifMatch: project.version },
        );
    }
}

/**
 * The team's bots, made once with their real IDs, each wearing this take's
 * picture of it. The Chief of Staff the server made for itself wears Happy
 * Cloud's current one, whichever the installed daemon bundled.
 */
async function botsPrepare(client) {
    for (const entry of world.bots) {
        let { bots } = await client.listBots();
        let bot = bots.find((candidate) => candidate.username === entry.username);
        if (!bot)
            ({ bot } = await client.createBot({
                id: entry.id,
                name: entry.name,
                username: entry.username,
                isAdmin: false,
            }));
        const picture = world.assetPath(`${entry.username}.png`);
        if (!bot.avatar && (await exists(picture))) {
            await client.setBotAvatar(
                bot.id,
                { contentType: "image/png", data: await readFile(picture) },
                { ifMatch: bot.version },
            );
        }
    }
    const chief = (await client.listBots()).bots.find((bot) => bot.systemKey === "chief_of_staff");
    if (chief)
        await client.setBotAvatar(
            chief.id,
            {
                contentType: "image/png",
                data: await readFile(world.assetPath("chief_of_staff.png")),
            },
            { ifMatch: chief.version },
        );
    // Product Health's earlier subtask, asked once.
    const { bots } = await client.listBots();
    const health = bots.find((bot) => bot.username === world.botWork.bot);
    const history = await client.getMessages(health.agent.id, { limit: 8 });
    if (history.runs.length === 0) {
        await client.sendMessage(health.agent.id, {
            id: cuid(),
            text: world.botWork.message,
            mode: world.seedMode,
        });
        await wait(
            async () =>
                (await client.getAgent(health.agent.id)).agent.subtasks?.length > 0 &&
                (await client.getMessages(health.agent.id, { limit: 8 })).runs.every(
                    (run) => run.status !== "running",
                ),
            "Product Health's subtask",
        );
    }
}

/** A task by name, among the caller's active ones. */
async function taskFind(client, name) {
    const { tasks } = await client.listTasks();
    return tasks.find((task) => task.name === name && task.status === "active");
}

/** Earlier work, made once: each owner's task, its subtask, and the subtask's change. */
async function doneTasksPrepare(clients) {
    for (const entry of world.doneTasks) {
        const client = clients[entry.owner];
        if (await taskFind(client, entry.name)) continue;
        const { task } = await client.createTask({ name: entry.name, mutationId: randomUUID() });
        await client.sendMessage(task.agent.id, {
            id: cuid(),
            text: entry.message,
            mode: world.seedMode,
        });
        await wait(
            async () => {
                const { runs } = await client.getMessages(task.agent.id, { limit: 8 });
                if (runs.length === 0 || runs.some((run) => run.status === "running")) return false;
                if (!entry.subtask) return true;
                const { agent } = await client.getAgent(task.agent.id);
                const subtask = agent.subtasks?.[0];
                if (!subtask) return false;
                const sub = await client.getMessages(subtask.id, { limit: 8 });
                return sub.runs.length > 0 && sub.runs.every((run) => run.status !== "running");
            },
            `the earlier task ${entry.name}`,
            180000,
        );
        process.stdout.write(`    task      ${entry.name}\n`);
    }
}

/** Archives a task and every subtask under it; earlier takes leave theirs behind. */
async function taskArchive(client, task) {
    const { task: current } = await client.getTask(task.id);
    if (current.status === "archived") return;
    await client.archiveTask(current.id, { ifMatch: current.version, mutationId: randomUUID() });
}

/**
 * Steve's live task, fresh for each take: its agent starts three subtasks,
 * each reads its file and waits at its first edit for the camera.
 */
async function liveTaskPrepare(steveClient) {
    const previous = await taskFind(steveClient, world.liveTask.name);
    if (previous) await taskArchive(steveClient, previous);
    const { task } = await steveClient.createTask({
        name: world.liveTask.name,
        mutationId: randomUUID(),
    });
    await steveClient.sendMessage(task.agent.id, {
        id: cuid(),
        text: world.liveTask.message,
        mode: world.seedMode,
    });
    await wait(
        () =>
            world.hasReached("live:coordinator") &&
            ["agent", "desktop", "ios"].every((key) => world.hasReached(`live:${key}:1`)),
        "Steve's three subtasks to start",
        180000,
    );
    return task;
}

/**
 * Each member's sidebar as world.sidebars has it, through their own client:
 * the tasks they left, their order, and the bots they hid, with the same
 * setting the apps write when a person hides a bot. Steve's live task is new
 * each take, so the order is set again each take.
 */
async function sidebarsArrange(clients) {
    for (const [key, sidebar] of Object.entries(world.sidebars)) {
        const client = clients[key];
        const { tasks, memberships } = await client.listTasks();
        const named = (name) => {
            const task = tasks.find((entry) => entry.name === name && entry.status === "active");
            if (!task) throw new Error(`${key}'s sidebar names no active task ${name}.`);
            return task;
        };
        for (const name of sidebar.left ?? []) {
            const task = named(name);
            if (memberships.some((membership) => membership.taskId === task.id))
                await client.leaveTask(task.id, { mutationId: randomUUID() });
        }
        let afterId = null;
        for (const name of sidebar.order ?? []) {
            const task = named(name);
            await client.reorderTask(task.id, { afterId, mutationId: randomUUID() });
            afterId = task.id;
        }
        const { bots } = await client.listBots();
        for (const username of sidebar.hiddenBots ?? []) {
            const bot = bots.find((entry) => entry.username === username);
            if (!bot) throw new Error(`${key}'s sidebar hides no bot ${username}.`);
            await client.saveUserSetting(`happy-desktop.bot.${bot.id}`, {
                value: { muted: false, hidden: true },
                mutationId: randomUUID(),
            });
        }
    }
}

/** Earlier takes' filmed tasks leave the sidebar before the next one. */
async function rehearsalsArchive(client) {
    const keep = new Set([...world.doneTasks.map((task) => task.name), world.liveTask.name]);
    const { tasks } = await client.listTasks();
    for (const task of tasks)
        if (task.status === "active" && !keep.has(task.name)) await taskArchive(client, task);
}

/** An agent and every subtask under it, read. */
async function agentReadAll(client, agentId) {
    await client.markAgentRead(agentId, { mutationId: randomUUID() }).catch(() => undefined);
    const { agent } = await client.getAgent(agentId);
    for (const subtask of agent.subtasks ?? []) await agentReadAll(client, subtask.id);
}

/** Everyone has read everything; only the take's own changes will be new. */
async function readAll(client) {
    const { tasks } = await client.listTasks().catch(() => ({ tasks: [] }));
    for (const task of tasks) {
        if (task.status !== "active") continue;
        await client.markTaskRead(task.id, { mutationId: randomUUID() }).catch(() => undefined);
        await agentReadAll(client, task.agent.id);
    }
    const { bots } = await client.listBots();
    for (const bot of bots) await agentReadAll(client, bot.agent.id);
    await client.markFeedReadAll?.({}).catch(() => undefined);
}

/**
 * Releases a subtask's next edit, if it is waiting for it. Off camera it
 * takes Steve's finished parts to their end; on camera it releases iOS
 * server codes' edits one at a time, so its counts climb while the take runs.
 */
function liveTicker() {
    const step = { agent: 1, desktop: 1, ios: 1 };
    let timer;
    const advance = (key) => {
        if (step[key] > world.liveSteps[key]) return false;
        if (!world.hasReached(`live:${key}:${step[key]}`)) return false;
        world.release(`live:${key}:${step[key]}`);
        step[key] += 1;
        return true;
    };
    return {
        step,
        advance,
        start(intervalMs) {
            timer = setInterval(() => advance("ios"), intervalMs);
        },
        stop() {
            clearInterval(timer);
        },
    };
}

/**
 * Releases the fix's edits one at a time, each once its subtask is waiting
 * for it, so its row's counts climb while the take runs.
 */
function fixTicker() {
    let step = 1;
    let timer;
    return {
        start(intervalMs) {
            timer = setInterval(() => {
                if (step > world.fixEdits.length || !world.hasReached(`fix:${step}`)) return;
                world.release(`fix:${step}`);
                step += 1;
            }, intervalMs);
        },
        stop() {
            clearInterval(timer);
        },
    };
}

/**
 * The new task's subtask row's counts each time they change, on the take's
 * clock, read off the window.
 */
function countsFollow(page, label, seconds) {
    const seen = [];
    let timer;
    return {
        seen,
        start() {
            timer = setInterval(async () => {
                const stats = await sidebarRow(page, label)
                    .locator('[data-happy-desktop-ui="sidebar-item-change-stats"]')
                    .first()
                    .textContent({ timeout: 100 })
                    .catch(() => null);
                if (stats && stats !== seen.at(-1)?.stats)
                    seen.push({ seconds: Math.round(seconds() * 1000) / 1000, stats });
            }, 400);
        },
        stop() {
            clearInterval(timer);
        },
    };
}

/**
 * Steve's parts as the take opens: the agent's and the desktop's done, every
 * edit written and their last word said, so they rest idle with their final
 * counts; iOS server codes under way and still working. Team Servers itself
 * keeps working, coordinating.
 */
async function livePartsPrepare(steveClient, task, ticker) {
    const pause = () => new Promise((settle) => setTimeout(settle, 200));
    for (const key of world.liveIdle) {
        while (ticker.step[key] <= world.liveSteps[key]) if (!ticker.advance(key)) await pause();
        await wait(() => world.hasReached(`live:${key}:done`), `${key}'s last edit`, 120000);
        world.release(`live:${key}:done`);
    }
    while (ticker.step.ios <= world.liveStepsBefore) if (!ticker.advance("ios")) await pause();
    const titles = Object.fromEntries(
        world.liveTask.subtasks.map((subtask) => [subtask.key, subtask.title]),
    );
    return wait(
        async () => {
            const { agent } = await steveClient.getAgent(task.agent.id);
            const status = (key) =>
                agent.subtasks?.find((subtask) => subtask.title === titles[key])?.status;
            const parts = Object.fromEntries(Object.keys(titles).map((key) => [key, status(key)]));
            const ready =
                agent.status !== "idle" &&
                parts.ios !== undefined &&
                parts.ios !== "idle" &&
                world.liveIdle.every((key) => parts[key] === "idle");
            return ready && { coordinator: agent.status, parts };
        },
        "Steve's finished parts to rest",
        120000,
    );
}

/**
 * Every sidebar row's name against what stands at its trailing edge: whether
 * the name is cut short, and the room between its end and the diff stats,
 * in CSS pixels. Rows scrolled out of view are measured too.
 */
async function sidebarFit(page) {
    return page.evaluate(() => {
        const rows = [];
        for (const row of document.querySelectorAll('[data-happy-desktop-ui="sidebar-item"]')) {
            if (row.getClientRects().length === 0) continue;
            const label = row.querySelector('[data-happy-desktop-ui="sidebar-item-label"]');
            if (!label) continue;
            const stats = row.querySelector('[data-happy-desktop-ui="sidebar-item-change-stats"]');
            const trailing = row.querySelector('[data-happy-desktop-ui="sidebar-item-trailing"]');
            const range = document.createRange();
            range.selectNodeContents(label);
            const ink = range.getBoundingClientRect();
            const end = Math.min(ink.right, label.getBoundingClientRect().right);
            rows.push({
                name: label.textContent,
                stats: stats?.textContent ?? null,
                activity:
                    row.querySelector('[data-happy-desktop-ui="sidebar-item-activity"]')?.dataset
                        .activity ?? null,
                truncated: label.scrollWidth > label.clientWidth + 0.5,
                room: trailing
                    ? Math.round((trailing.getBoundingClientRect().left - end) * 10) / 10
                    : null,
            });
        }
        const sidebar = [
            ...document.querySelectorAll(
                '[data-happy-desktop-ui="app-shell-resize-handle"][data-edge="right"]',
            ),
        ]
            .find((handle) => handle.getClientRects().length > 0)
            ?.getAttribute("aria-valuenow");
        return {
            sidebarWidth: Number(sidebar),
            rows,
            fits: rows.every((row) => !row.truncated && (row.room === null || row.room >= 0)),
        };
    });
}

/**
 * Where a placeholder picture is drawn, in CSS pixels: the box of the avatar
 * inside `locator` (its image or placeholder canvas, when it has one), with
 * the avatar's corner radius. A picture that holds still for the whole take
 * can be swapped in the cut without shooting it again.
 */
async function pictureRect(locator) {
    return locator.evaluate((element) => {
        const avatar = element.querySelector('[data-happy-desktop-ui="avatar"]');
        if (!avatar) return null;
        const box = (avatar.querySelector("img, canvas") ?? avatar).getBoundingClientRect();
        return {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            radius: getComputedStyle(avatar).borderTopLeftRadius,
        };
    });
}

/**
 * The take has no feed beat: Kirill watches his own task and Steve opens it
 * from his sidebar, so what it posts to their feeds is read as it lands: the
 * moment each one's own event stream says something is unread, and every
 * tenth of a second besides. The agents `agentIds` names, the new task's
 * subtask once it has one, are kept read the same way: its report lands in
 * the task both are watching.
 */
function feedKeptRead(clients, agentIds = () => []) {
    let timer;
    const stop = new AbortController();
    const follow = async (client) => {
        while (!stop.signal.aborted) {
            try {
                for await (const frame of client.streamEvents({ signal: stop.signal })) {
                    if (
                        frame.kind === "event" &&
                        frame.event.type === "feed.unread.updated" &&
                        frame.event.payload.unread > 0
                    )
                        void client.markFeedReadAll({}).catch(() => undefined);
                }
            } catch {
                // A dropped stream is followed again; the poll covers the gap.
            }
            await new Promise((settle) => setTimeout(settle, 100));
        }
    };
    return {
        start() {
            for (const client of clients) void follow(client);
            timer = setInterval(() => {
                for (const client of clients) {
                    void client.markFeedReadAll({}).catch(() => undefined);
                    for (const agentId of agentIds())
                        void client
                            .markAgentRead(agentId, { mutationId: randomUUID() })
                            .catch(() => undefined);
                }
            }, 100);
        },
        stop() {
            clearInterval(timer);
            stop.abort();
        },
    };
}

/** The filmed task's subtask, once it exists: its agent and its worktree. */
async function fixSubtaskFind(client) {
    const task = await taskFind(client, world.taskTitle);
    if (!task) return undefined;
    const { agent } = await client.getAgent(task.agent.id);
    const subtask = agent.subtasks?.find((entry) => entry.title === world.fixSubtask.title);
    return subtask && { id: subtask.id, workspaceId: subtask.workspaceId };
}

/**
 * The desktop asks Happy Core to watch a new worktree's Git state the moment
 * it is announced, while it is still initializing; Happy Agent v0.4.111
 * refuses that whole request, and the desktop asks again only on its
 * two-minute renewal, so the new row would show no counts for the rest of the
 * take. Once the worktree is ready, the same request the renewal sends, every
 * active project and workspace, goes to Happy Core early, through Kirill's
 * own client. Every count after it is the daemon's own scan.
 */
async function gitWatchRenew(client) {
    const { projects, workspaces } = await client.getDesktopBootstrap();
    const active = (entry) => entry.archivedAt === null && entry.status === "active";
    const workspaceIds = [
        ...new Set([
            ...projects.filter(active).map((project) => project.id),
            ...workspaces.filter(active).map((workspace) => workspace.id),
        ]),
    ];
    const { snapshots } = await client.watchGit({ workspaceIds });
    return { workspaces: workspaceIds.length, snapshots: Object.keys(snapshots).length };
}

const sidebarRow = (page, label) =>
    page.locator('[data-happy-desktop-ui="sidebar-item"]').filter({ hasText: label }).first();

export default {
    id: "genui",
    title: "Gen UI: checkout got slow, and Steve answers a native card from his phone",
    subtitle: "Kirill asks; the agent answers in native UI; Steve taps the fix",
    transitions: "none",
    rawWindow: true,
    inferenceModes: ["screenplay"],
    world,
    protocolOpen: async (gym) => {
        personal = await personalOpen(gym);
        return personal;
    },
    patches: [
        { scope: "shared", source: "browser-daemon.patch" },
        { scope: "demo", source: "../team/patches/gym-provider.patch" },
        // The window reserves macOS's traffic-light lane, as the packaged app does.
        { scope: "demo", source: "../team/patches/window-controls.patch" },
        // Kirill's sign-in to Happy Core, from the gym instead of the browser page.
        { scope: "demo", source: "../team/patches/server-sign-in.patch" },
        // The gym's accounts have no provider to read usage from; their account
        // panel leaves the usage line out instead of showing that failed read.
        { scope: "demo", source: "../team/patches/account-usage.patch" },
    ],
    async run(demo, gym, { output } = {}) {
        world.rehearse();
        world.projectIdsSet(gym.world.projectIds);
        world.projectsRootSet(gym.paths.projects);
        const kirill = gym.client;
        steve = await gym.memberClient(world.steveKey);
        const [kirillProfile, steveProfile] = [
            await memberPrepare(kirill, world.team.members[0]),
            await memberPrepare(steve, world.team.members[1]),
        ];
        filmed.profiles = { kirill: kirillProfile, steve: steveProfile };
        // The agent mentions Steve by his own user link.
        world.steveUserIdSet(steveProfile.userId);
        await nodeAvatarSet(kirill, world.team.picture, world.seedMode);
        await projectPicturesSet(kirill, gym.world.projectIds);
        await botsPrepare(kirill);
        await doneTasksPrepare({ kirill, steve });
        await rehearsalsArchive(kirill);
        const live = await liveTaskPrepare(steve);
        filmed.liveTaskId = live.id;
        await sidebarsArrange({ kirill, steve });
        const ticker = liveTicker();
        filmed.liveParts = await livePartsPrepare(steve, live, ticker);
        const phone =
            process.env.TEAM_PHONE === "1"
                ? await phoneOpen({ output, work: join(output, ".work", "genui") })
                : undefined;
        if (phone) {
            await phone.prepare();
            filmed.phonePairing = await phone.pair(steve);
            process.stdout.write(`    phone     paired (${filmed.phonePairing.paired})\n`);
        }
        for (const client of [kirill, steve, personal.client]) await readAll(client);

        const page = demo.page;
        await page.context().addInitScript(
            (keys) => {
                for (const key of keys)
                    localStorage.setItem(key, JSON.stringify({ welcomeAcknowledged: true }));
            },
            ["happy.welcome.v1", `happy.welcome.v1:${world.connectionId}`],
        );
        await page.setViewportSize(viewport);
        await page.reload({ waitUntil: "domcontentloaded" });
        await mkdir(output, { recursive: true });
        const shell = page.locator('[data-happy-desktop-ui="connection-shell"]');
        await shell.waitFor({ timeout: 60000 }).catch(async (error) => {
            await page.screenshot({ path: join(output, "failed.png") });
            await writeFile(join(output, "failed.txt"), await page.locator("body").innerText());
            throw error;
        });
        const core = page.getByRole("button", { name: new RegExp(`^${world.team.node}, `, "u") });
        await core.waitFor({ timeout: 60000 });
        await core.click();
        await sidebarRow(page, world.liveTask.name).waitFor({ timeout: 60000 });
        for (const subtask of world.liveTask.subtasks)
            await sidebarRow(page, subtask.title)
                .filter({ hasText: /\+\d/u })
                .waitFor({ timeout: 60000 });
        const handle = page
            .locator('[data-happy-desktop-ui="app-shell-resize-handle"][data-edge="right"]:visible')
            .first();
        const handleBox = await handle.boundingBox();
        const handleFrom = Number(await handle.getAttribute("aria-valuenow"));
        if (handleFrom !== sidebarWidth) {
            const grip = {
                x: handleBox.x + handleBox.width / 2,
                y: handleBox.y + handleBox.height / 2,
            };
            await page.mouse.move(grip.x, grip.y);
            await page.mouse.down();
            await page.mouse.move(grip.x - (handleFrom - sidebarWidth) / 2, grip.y, { steps: 4 });
            await page.mouse.move(grip.x - (handleFrom - sidebarWidth), grip.y, { steps: 4 });
            await page.mouse.up();
            await page.mouse.move(viewport.width / 2, viewport.height / 2);
        }
        if (Number(await handle.getAttribute("aria-valuenow")) !== sidebarWidth)
            throw new Error(
                `The sidebar is ${await handle.getAttribute("aria-valuenow")} px wide, not ${sidebarWidth}.`,
            );
        await page.waitForTimeout(1000);
        await page.screenshot({ path: join(output, "prepared-sidebar.png") });

        // The new task's page, its model list opened through the real control.
        await page.getByRole("button", { name: "New task", exact: true }).first().click();
        const composer = page.locator('[data-happy-desktop-ui="composer-textarea"]').first();
        await composer.waitFor();
        const trigger = page
            .locator('[data-happy-desktop-ui="composer-model-control-trigger"]')
            .first();
        if (!(await trigger.innerText()).includes(world.defaultsLabel))
            throw new Error(`New work on Happy Core does not start on ${world.defaultsLabel}.`);
        await page.waitForTimeout(600);
        await trigger.click();
        const modelSetting = page
            .locator('[data-happy-desktop-ui="composer-model-control-model-setting"]')
            .first();
        await modelSetting.click();
        const modelRow = (label) =>
            page
                .locator('[data-happy-desktop-ui="composer-model-control-row"]')
                .filter({ hasText: label })
                .first();
        const scanFrom = modelRow(world.onCamera.scanFrom);
        const choice = modelRow(world.onCamera.model);
        await scanFrom.waitFor();
        await choice.waitFor();
        filmed.sidebarFit = { opening: await sidebarFit(page) };
        if (!filmed.sidebarFit.opening.fits)
            throw new Error(
                `A sidebar name is cut short: ${JSON.stringify(filmed.sidebarFit.opening.rows)}`,
            );
        framing = await demo.framingPrepare(composer, { rawWindow: true });
        await demo.pointerPlace({
            ...(await modelSetting.boundingBox()),
            offset: { x: 0.3, y: 0.5 },
        });
        await page.waitForTimeout(500);
        await writeFile(join(output, "framing.json"), JSON.stringify(framing, null, 2));
        await page.screenshot({ path: join(output, "opening.png") });
        // The picker as it opens the take, before the recording starts.
        filmed.stills = { modelPicker: await still(page, output, "model-picker", { bare: true }) };
        // The desktop's pass follows the phone's: its beats, its phone movie
        // and its phone's cues, from the phone pass's artifacts.
        const scheduleDirectory = process.env.TEAM_SCHEDULE;
        const schedule = scheduleDirectory
            ? JSON.parse(await readFile(join(scheduleDirectory, "beats.json"), "utf8"))
            : undefined;
        if (schedule && phone) throw new Error("The desktop's pass runs without the phone.");
        const beats = beatsCreate(demo, schedule?.beats);
        /* The pause before a beat sets the pace in the phone's pass; the
           desktop's pass waits for the beat's own second instead, so a slow
           moment before it is made up rather than carried. */
        const lead = (ms) => (schedule ? Promise.resolve() : demo.hold(ms));
        if (phone) {
            await phone.start(
                {
                    TEAM_TASK: world.taskTitle,
                    TEAM_QUESTION: world.diagnosisQuestion,
                    TEAM_CHOICE: world.steveChoice,
                    TEAM_TAIL_SECONDS: "120",
                },
                "testGenUiTake",
            );
            process.stdout.write("    phone     Steve's sidebar is up\n");
        }
        ticker.start(3000);
        const fix = fixTicker();
        const keptRead = [];
        const feed = feedKeptRead([kirill, steve], () => keptRead);
        feed.start();
        const seconds = () => demo.timing.frames / demo.timing.fps;
        const takeSeconds = (epochMs) =>
            (epochMs - (performance.timeOrigin + demo.timing.startedAt)) / 1000;
        const counts = countsFollow(page, world.fixSubtask.title, seconds);
        const cards = cardsFollow(page, seconds);
        cards.start();

        const rowPoint = async (row) => ({
            ...(await row.boundingBox()),
            offset: { x: 0.3, y: 0.5 },
        });
        try {
            // ---- Any model, on the subscriptions you already have.
            cue("open", demo, phone);
            await lead(1000);
            await beats.beat("scan");
            await demo.moveTo(await rowPoint(scanFrom), { duration: 600 });
            await demo.hold(150);
            cue("model-scan", demo, phone);
            await demo.moveTo(await rowPoint(choice), { duration: 1500 });
            await beats.beat("model");
            await demo.click(choice, { after: 250 });
            cue("model-chosen", demo, phone);
            if (!(await trigger.innerText()).includes("Opus"))
                throw new Error("The pick did not land on Opus 5.5.");
            await beats.beat("composer");
            await demo.click(composer, { duration: 650, after: 150 });
            await demo.pointerVisible(false);
            await beats.beat("typing");
            cue("typing-started", demo, phone);
            await demo.type(world.prompt, { perKey: 40, after: 0 });
            await lead(150);
            await beats.beat("phone-enter");
            cue("phone-enter", demo, phone);
            await lead(900);
            await beats.beat("sent");
            await demo.press("Enter", { badge: 0, before: 0, after: 150 });
            cue("sent", demo, phone);

            // ---- The task exists only now, on both screens.
            const row = sidebarRow(page, world.taskTitle);
            await until(demo, () => row.isVisible(), "the new task's row", 20000, 50);
            cue("task-created", demo, phone, { rect: await row.boundingBox() });

            // ---- It investigates with real tools in its checkout.
            await until(demo, () => world.hasReached("log"), "git log", 20000);
            await lead(1200);
            await beats.beat("log");
            world.release("log");
            cue("working", demo, phone);
            await until(demo, () => world.hasReached("read"), "the read", 20000);
            await lead(1100);
            await beats.beat("read");
            world.release("read");
            await until(demo, () => world.hasReached("bench"), "the benchmark", 20000);
            await lead(1000);
            await beats.beat("bench");
            world.release("bench");

            // ---- Its answer: one line, and the native card under it.
            await until(demo, () => world.hasReached("card"), "the card", 20000);
            await lead(1100);
            await beats.beat("card");
            world.release("card");
            await until(
                demo,
                async () => (await genUiCards(page)).length === 1,
                "the diagnosis card",
                20000,
                50,
            );
            cue("card", demo, phone);
            filmed.diagnosisCard = (await genUiCards(page))[0];
            // The card alone for a moment, then its takeaway under it, asking Steve.
            await until(demo, () => world.hasReached("mention"), "the takeaway", 20000, 50);
            await lead(1300);
            await beats.beat("mention");
            world.release("mention");
            await until(
                demo,
                () => page.getByText(world.diagnosisLead.slice(0, 30)).first().isVisible(),
                "the takeaway",
                20000,
                50,
            );
            cue("mention", demo, phone);
            // Long enough to read the card before Steve's phone comes forward.
            await demo.hold(2200);
            filmed.diagnosisCardSettled = (await genUiCards(page))[0];
            filmed.stills.genuiCard = {
                seconds: seconds(),
                ...(await still(page, output, "genui-card")),
            };

            // ---- Steve's phone comes forward; he opens the task and taps.
            await beats.beat("phone-forward");
            cue("phone-forward", demo, phone);
            await lead(900);
            await beats.beat("steve-open");
            if (phone) await phone.signal("open");
            if (!phone) {
                if (!schedule) await lead(4000);
                await beats.beat("steve-send");
                const task = await taskFind(steve, world.taskTitle);
                const { mode } = await steve.getAgentMode(task.agent.id);
                await steve.sendMessage(task.agent.id, {
                    id: cuid(),
                    text: world.steveChoice,
                    mode,
                });
            }
            const chosen = page
                .locator('[data-happy-desktop-ui="message-body"]')
                .filter({ hasText: world.steveChoice })
                .last();
            await until(demo, () => chosen.isVisible(), "Steve's choice", 240000, 50);
            cue("steve-choice", demo, phone, { rect: await chosen.boundingBox() });
            if (phone) beats.record("steve-send", cues.at(-1).seconds - steveTripSeconds);
            await lead(1200);
            await beats.beat("phone-back");
            cue("phone-tuck", demo, phone);

            // ---- The fix goes to a subtask, whose counts climb.
            await until(demo, () => world.hasReached("fix"), "the fix", 20000, 50);
            await lead(300);
            await beats.beat("fix");
            world.release("fix");
            cue("subtask", demo, phone);
            counts.start();
            await until(demo, () => world.hasReached("fix:1"), "the subtask's read", 30000, 50);
            const fixSubtask = await until(
                demo,
                () => fixSubtaskFind(kirill),
                "the subtask's worktree",
                10000,
                100,
            );
            keptRead.push(fixSubtask.id);
            filmed.gitWatchRenewed = {
                seconds: seconds(),
                workspaceId: fixSubtask.workspaceId,
                ...(await until(
                    demo,
                    () => gitWatchRenew(kirill),
                    "Happy Core's Git watch",
                    10000,
                    200,
                )),
            };
            await demo.hold(500);
            fix.start(900);
            await until(demo, () => world.hasReached("fix:done"), "the subtask's fix", 40000);
            // The card says what the sidebar says: the worktree as Happy Core counts it.
            const worktree = (await kirill.getWorkspaceGit(fixSubtask.workspaceId)).git;
            filmed.fixWorktree = {
                insertions: worktree?.insertions,
                deletions: worktree?.deletions,
            };
            world.verifiedCountsSet(filmed.fixWorktree);
            filmed.stills.sidebarTasks = {
                seconds: seconds(),
                ...(await still(page, output, "sidebar-tasks", { taskTitle: world.taskTitle })),
            };
            await lead(400);
            await beats.beat("fix-done");
            world.release("fix:done");

            // ---- Verified: the second card, on both screens.
            await until(demo, () => world.hasReached("verified"), "the result", 30000);
            await lead(500);
            await beats.beat("verified");
            world.release("verified");
            await until(
                demo,
                async () => (await genUiCards(page)).length === 2,
                "the verified card",
                20000,
                50,
            );
            cue("verified", demo, phone);
            await lead(1400);
            await beats.beat("outro");
            world.release("outro");
            await until(
                demo,
                () => page.getByText(world.verifiedReply).first().isVisible(),
                "the last word",
                20000,
                50,
            );
            cue("outro", demo, phone);
            filmed.verifiedCard = (await genUiCards(page)).at(-1);
            await demo.hold(2600);
            cue("settled", demo, phone);
            await lead(650);
            await beats.beat("end");
        } catch (error) {
            await page.screenshot({ path: join(output, "failed.png") }).catch(() => undefined);
            await phone?.finish().catch(() => undefined);
            throw error;
        } finally {
            ticker.stop();
            fix.stop();
            counts.stop();
            cards.stop();
            feed.stop();
            await demo.finish();
        }
        filmed.fixCounts = counts.seen;
        filmed.cardMoves = cards.seen.map(({ seconds, cards }) => ({ seconds, cards }));
        await page.waitForTimeout(1000);
        filmed.sidebarFit.closing = await sidebarFit(page);
        await page.screenshot({ path: join(output, "closing.png") });
        const startedAtEpochMs = performance.timeOrigin + demo.timing.startedAt;
        filmed.startedAtEpochMs = startedAtEpochMs;
        filmed.frames = demo.timing.frames;
        filmed.capture = demo.captureSummary(0);
        const phoneCues = [];
        if (phone) {
            await phone.finish();
            filmed.phoneMarks = phone.marks.map((mark) => ({
                ...mark,
                seconds: takeSeconds(mark.epochMs),
            }));
            const at = (name) => filmed.phoneMarks.find((mark) => mark.name === name)?.seconds;
            for (const [mark, name] of [
                ["task-arrived", "phone-task"],
                ["task-opened", "phone-open"],
                ["card-seen", "phone-card"],
                ["tapped", "phone-tapped"],
            ])
                if (at(mark) !== undefined) phoneCues.push({ name, seconds: at(mark) });
            if (at("task-arrived") !== undefined)
                phoneCues.push({ name: "phone-tuck", seconds: at("task-arrived") + 1.6 });
            const { report } = await phone.export({
                desktopStartedAtEpochMs: startedAtEpochMs,
                fps: demo.timing.fps,
                frames: demo.timing.frames,
                windows: [
                    {
                        name: "task arrives",
                        from: at("task-arrived"),
                        to: at("task-arrived") + 1.5,
                    },
                    {
                        name: "Steve opens it",
                        from: at("task-opened"),
                        to: at("task-opened") + 1.5,
                    },
                    { name: "Steve taps", from: at("tapped") - 0.5, to: at("tapped") + 1.5 },
                ].filter((window) => window.from !== undefined && window.to > window.from),
            });
            filmed.phoneCapture = report;
            process.stdout.write(
                `    phone     ${report.cadence.map((window) => `${window.name} ${window.fps.toFixed(1)} fps`).join(", ")}\n`,
            );
            await writeFile(
                join(output, "beats.json"),
                JSON.stringify(
                    {
                        fps: demo.timing.fps,
                        frames: demo.timing.frames,
                        beats: beats.at,
                        phoneCues,
                        steveLandedSeconds: cues.find((entry) => entry.name === "steve-choice")
                            ?.seconds,
                    },
                    null,
                    2,
                ),
            );
        }
        if (schedule) {
            await phoneConform(
                join(scheduleDirectory, "phone-screen.mp4"),
                join(output, "phone-screen.mp4"),
                demo.timing.frames,
                demo.timing.fps,
            );
            phoneCues.push(...schedule.phoneCues);
            const late = Object.values(beats.late);
            const landed = cues.find((entry) => entry.name === "steve-choice")?.seconds;
            filmed.sync = {
                phonePass: scheduleDirectory,
                phonePassFrames: schedule.frames,
                late: beats.late,
                worstLateSeconds: Math.max(0, ...late),
                steveLandedSeconds: landed,
                steveLandedDifferenceSeconds: landed - schedule.steveLandedSeconds,
            };
            process.stdout.write(
                `    sync      worst beat ${(filmed.sync.worstLateSeconds * 1000).toFixed(0)} ms late of ${late.length}; Steve's choice ${(filmed.sync.steveLandedDifferenceSeconds * 1000).toFixed(0)} ms from the phone pass\n`,
            );
        }
        cues.push(...phoneCues);
        cues.sort((a, b) => a.seconds - b.seconds);
        await writeFile(join(output, "cues.json"), JSON.stringify(cues, null, 4));
        await writeFile(
            join(output, "freezes.json"),
            JSON.stringify({ fps: demo.timing.fps, freezes: demo.captureFreezes() }, null, 2),
        );
        await writeFile(join(output, "sounds.json"), JSON.stringify(demo.sounds, null, 2));
        await writeFile(join(output, "filmed.json"), JSON.stringify(filmed, null, 2));
    },
    async evidence() {
        return {
            fixture: {
                inference: "screenplay",
            },
            viewport,
            cues,
            filmed,
            framing,
        };
    },
};
