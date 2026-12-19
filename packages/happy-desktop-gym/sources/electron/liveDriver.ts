import "../../../../scripts/test-scratch.mjs";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright";

import {
    gymElectronInvisibleAssert,
    gymElectronLaunch,
    gymElectronVideoRecord,
    type GymElectronVideo,
} from "./launch.js";
import { electronEntrypointResolve, workspaceRootResolve } from "./paths.js";

/**
 * The real desktop app against the real Happy Cloud, hidden, recorded and
 * driven one command at a time by an agent watching a live end-to-end run
 * (the phone pairs with it, so no script can know the server's next turn):
 *
 *     node --import ../../scripts/test-scratch.mjs --import tsx \
 *         sources/electron/liveDriver.ts --root <dir> [--home <dir>]
 *
 * Commands are `<root>/cmd/cmd-<n>.json`, answers `out-<n>.json`. The whole
 * session records to `<root>/desktop-<k>.mkv`. Unlike the onboarding-chat
 * gym, nothing is routed: requests go to production.
 */

function flag(name: string): string | undefined {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : undefined;
}

const root = flag("--root");
if (!root) throw new Error("--root is required");
const home = flag("--home") ?? join(root, "home");
const width = Number(flag("--width") ?? 1280);
const height = Number(flag("--height") ?? 820);
const cmdDir = join(root, "cmd");
/** Extra variables for the app and the supervisor it starts: `--env NAME=value`, repeatable. */
const extraEnv: Record<string, string> = {};
process.argv.forEach((value, index) => {
    if (value !== "--env") return;
    const pair = process.argv[index + 1] ?? "";
    const at = pair.indexOf("=");
    if (at > 0) extraEnv[pair.slice(0, at)] = pair.slice(at + 1);
});
await mkdir(cmdDir, { recursive: true });
await mkdir(home, { recursive: true });
const workspaceRoot = workspaceRootResolve();
const entry = electronEntrypointResolve(workspaceRoot);
const scratch = process.env.TMPDIR ?? root;

const app = await gymElectronLaunch({
    args: [`--user-data-dir=${join(root, "user-data")}`, entry.main],
    cwd: workspaceRoot,
    env: {
        HOME: home,
        HAPPY_HOME_DIR: join(home, ".happy"),
        PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
        TMPDIR: scratch,
        TEMP: scratch,
        TMP: scratch,
        SHELL: "/bin/bash",
        ...extraEnv,
    },
    executablePath: entry.executable,
    timeout: 90_000,
});
const page: Page = await app.firstWindow();
await page.waitForLoadState("domcontentloaded");
await gymElectronInvisibleAssert(app);
await app.evaluate(
    ({ BrowserWindow }, size) => {
        for (const window of BrowserWindow.getAllWindows())
            window.setContentSize(size.width, size.height);
    },
    { width, height },
);
const started = Date.now();
let videoIndex = 0;
let video: GymElectronVideo | undefined;
async function videoStart() {
    videoIndex += 1;
    const path = join(root!, `desktop-${String(videoIndex)}.mkv`);
    video = await gymElectronVideoRecord(page, { path, codec: "h264", scale: 1, fps: 25 });
    await writeFile(
        join(root!, `desktop-${String(videoIndex)}.start`),
        new Date().toISOString(),
    );
    return path;
}
await videoStart();
console.log(`ready ${new Date().toISOString()}`);

page.on("console", (message) => {
    if (message.type() === "error")
        void writeFile(join(root, "console.log"), `${new Date().toISOString()} ${message.text()}\n`, {
            flag: "a",
        });
});

/** The QR code's payload, from the React props of the code's component. */
const QR_READ = `(() => {
    const el = document.querySelector('[data-testid="cloud-connect-device-qr"]');
    if (!el) return null;
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    let fiber = key ? el[key] : null;
    while (fiber) {
        const p = fiber.memoizedProps;
        if (p && typeof p.data === "string") return p.data;
        fiber = fiber.return;
    }
    return null;
})()`;

async function perform(command: Record<string, unknown>): Promise<Record<string, unknown>> {
    const op = String(command.op);
    const timeout = Number(command.timeout ?? 10_000);
    const locate = () => {
        if (typeof command.testid === "string") return page.getByTestId(command.testid);
        if (typeof command.role === "string")
            return page.getByRole(command.role as Parameters<Page["getByRole"]>[0], {
                name: command.name as string,
                exact: command.exact !== false,
            });
        if (typeof command.label === "string") return page.getByLabel(command.label);
        if (typeof command.selector === "string") return page.locator(command.selector);
        return page.getByText(String(command.text), { exact: command.exact === true });
    };
    switch (op) {
        case "click": {
            const target = locate().nth(Number(command.index ?? 0));
            await target.click({ timeout });
            return { ok: true };
        }
        case "fill":
            await locate()
                .nth(Number(command.index ?? 0))
                .fill(String(command.value), { timeout });
            return { ok: true };
        case "type":
            await page.keyboard.type(String(command.value), { delay: 30 });
            return { ok: true };
        case "press":
            await page.keyboard.press(String(command.key));
            return { ok: true };
        case "wait":
            await locate()
                .nth(Number(command.index ?? 0))
                .waitFor({ timeout });
            return { ok: true };
        case "count":
            return { ok: true, count: await locate().count() };
        case "shot": {
            const path = String(command.path);
            await page.screenshot({ path, timeout: 10_000 });
            return { ok: true, path };
        }
        case "text":
            return { ok: true, text: await page.evaluate("document.body.innerText") };
        case "eval":
            return { ok: true, value: await page.evaluate(String(command.js)) };
        case "qr":
            return { ok: true, link: await page.evaluate(QR_READ) };
        case "videoRestart": {
            const result = await video?.stop();
            const path = await videoStart();
            return { ok: true, stopped: result, path };
        }
        case "invisible":
            await gymElectronInvisibleAssert(app);
            return { ok: true };
        default:
            return { ok: false, error: `unknown op ${op}` };
    }
}

let n = 1;
for (;;) {
    const path = join(cmdDir, `cmd-${String(n)}.json`);
    if (!existsSync(path)) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        continue;
    }
    const command = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
    let answer: Record<string, unknown>;
    if (command.op === "quit") {
        const result = await video?.stop().catch((error: unknown) => ({ error: String(error) }));
        await writeFile(join(cmdDir, `out-${String(n)}.json`), JSON.stringify({ ok: true, video: result }));
        await app.close().catch(() => undefined);
        break;
    }
    try {
        answer = await perform(command);
    } catch (error) {
        answer = { ok: false, error: String(error).slice(0, 2000) };
    }
    answer.t = ((Date.now() - started) / 1000).toFixed(1);
    const out = join(cmdDir, `out-${String(n)}.json`);
    await writeFile(`${out}.part`, JSON.stringify(answer));
    await rename(`${out}.part`, out);
    n += 1;
}
process.exit(0);
