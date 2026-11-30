import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(
    new URL("../../packages/happy-desktop-gym/package.json", import.meta.url),
);
const { chromium } = require("playwright");
export const viewport = { width: 1440, height: 900 };

export function browserLaunch() {
    return chromium.launch({
        headless: true,
        executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium",
        args: ["--force-color-profile=srgb"],
    });
}

/** Store distinct compositor frames and their wall-clock durations, not a screenshot loop. */
export async function captureStart(page, directory) {
    const framesDir = join(directory, "frames");
    await mkdir(framesDir, { recursive: true });
    const cdp = await page.context().newCDPSession(page);
    const frames = [];
    const writes = new Set();
    let failure;
    let startedAt;
    let lastData;
    const frameWrite = (data, ms) => {
        const file = join("frames", `${String(frames.length).padStart(7, "0")}.jpg`);
        frames.push({ file, ms });
        const write = writeFile(join(directory, file), data).catch((error) => {
            failure = error;
        });
        writes.add(write);
        void write.then(() => writes.delete(write));
    };
    const listener = ({ data, sessionId }) => {
        void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
        if (startedAt === undefined || data === lastData) return;
        lastData = data;
        frameWrite(Buffer.from(data, "base64"), Math.round(performance.now() - startedAt));
    };
    cdp.on("Page.screencastFrame", listener);
    await cdp.send("Page.startScreencast", {
        format: "jpeg",
        quality: 93,
        everyNthFrame: 1,
        maxWidth: viewport.width,
        maxHeight: viewport.height,
    });
    // This seed also covers signed-out/static screens that paint only once.
    const seed = await page.screenshot({ type: "jpeg", quality: 93 });
    startedAt = performance.now();
    lastData = seed.toString("base64");
    frameWrite(seed, 0);
    const now = () => Math.round(performance.now() - startedAt);
    return {
        now,
        async stop(cuts) {
            const durationMs = now();
            await cdp.send("Page.stopScreencast");
            cdp.off("Page.screencastFrame", listener);
            await cdp.detach();
            await Promise.all(writes);
            if (failure) throw failure;
            const timeline = { durationMs, frames, cuts };
            await writeFile(
                join(directory, "timeline.json"),
                `${JSON.stringify(timeline, null, 2)}\n`,
            );
            return timeline;
        },
    };
}

/** Director methods take Playwright locators from the real app, never mutate product state. */
export function directorCreate(capture, { realtime = false } = {}) {
    const cuts = [];
    const hold = (seconds = 6) => {
        if (seconds < 4 || seconds > 8)
            throw new Error("Reading holds must be between 4 and 8 seconds.");
        return delay(seconds * 1000);
    };
    return {
        cuts,
        now: capture.now,
        hold,
        async click(control, reveal) {
            await control.click();
            if (reveal) await reveal.waitFor({ state: "visible" });
            await hold();
        },
        async type(composer, text, submit) {
            await composer.click();
            await composer.pressSequentially(text, { delay: 25 });
            if (submit) await submit.click();
        },
        // Only an explicitly idle BUSY state gets shortened. Progress should name the actual
        // streamed content (not a clock/spinner). Everything outside these waits stays real time.
        async agentWait({
            busy,
            done,
            progress,
            label,
            startedAt = capture.now(),
            timeoutMs = 600_000,
        }) {
            const deadline = startedAt + timeoutMs;
            let quietFrom;
            let previous;
            while (!(await done.isVisible())) {
                if (capture.now() >= deadline)
                    throw new Error("The agent did not reach the expected screen.");
                if (realtime) {
                    await delay(250);
                    continue;
                }
                const value = await progress.allTextContents();
                const signature = JSON.stringify(value);
                const at = capture.now();
                if ((await busy.isVisible()) && signature === previous) quietFrom ??= at;
                else {
                    if (quietFrom !== undefined && at - quietFrom > 5_000)
                        cuts.push({ from: quietFrom, to: at - 250 });
                    quietFrom = undefined;
                }
                previous = signature;
                await delay(250);
            }
            const at = capture.now();
            if (label && realtime)
                console.log(
                    JSON.stringify({
                        turn: label,
                        startMs: startedAt,
                        endMs: at,
                        durationMs: at - startedAt,
                    }),
                );
            if (quietFrom !== undefined && at - quietFrom > 5_000)
                cuts.push({ from: quietFrom, to: at - 250 });
            await hold();
        },
    };
}
