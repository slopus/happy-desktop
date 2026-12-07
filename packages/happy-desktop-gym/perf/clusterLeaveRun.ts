import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type CDPSession, type Page } from "playwright";
import { testDepthRead } from "../sources/testDepth.js";
import { createClusterLeaveFixture } from "./clusterLeaveFixture.js";

type Fixture = Awaited<ReturnType<typeof createClusterLeaveFixture>>;
const root = fileURLToPath(new URL("../../../", import.meta.url));
const row = '[data-happy-desktop-ui="sidebar-item"]';
const working = `${row} [data-activity="spinner"]`;

/** Observe the trusted click, the commit that removes its row, and the second
 * rAF afterwards (a paint opportunity, not a compositor presentation time).
 * No measurement includes Playwright's actionability or its polling latency. */
const measureLeave = async (page: Page, rowId: string, label: string) => {
    await page.evaluate(
        ({ rowId, label, row }) => {
            const element = [...document.querySelectorAll<HTMLElement>(row)].find(
                (e) => e.dataset.itemId === rowId,
            )!;
            const button = [...element.querySelectorAll<HTMLElement>('[role="button"]')].find(
                (e) => e.getAttribute("aria-label") === label,
            )!;
            (window as unknown as { leaveSample: Promise<unknown> }).leaveSample = new Promise(
                (resolveSample) => {
                    button.addEventListener(
                        "click",
                        (event) => {
                            const clicked = performance.now();
                            const inputDelay = clicked - event.timeStamp;
                            const trusted = event.isTrusted;
                            let lastFrame = clicked;
                            let maxFrameGap = 0;
                            let framesOver34ms = 0;
                            const frame = () => {
                                const now = performance.now();
                                const gap = now - lastFrame;
                                maxFrameGap = Math.max(maxFrameGap, gap);
                                if (gap > 34) framesOver34ms++;
                                lastFrame = now;
                                if (now - clicked < 250) requestAnimationFrame(frame);
                            };
                            requestAnimationFrame(frame);
                            const observer = new MutationObserver(() => {
                                if (element.isConnected) return;
                                const removed = performance.now();
                                observer.disconnect();
                                requestAnimationFrame(() =>
                                    requestAnimationFrame(() => {
                                        const paint = performance.now() - clicked;
                                        // Include the 160ms row glide and background stream updates in
                                        // the stall metric, never in the removal or paint timings.
                                        setTimeout(
                                            () =>
                                                resolveSample({
                                                    trusted,
                                                    inputDelay,
                                                    removed: removed - clicked,
                                                    paint,
                                                    maxFrameGap,
                                                    framesOver34ms,
                                                }),
                                            Math.max(0, 275 - paint),
                                        );
                                    }),
                                );
                            });
                            observer.observe(
                                element.closest('[data-happy-desktop-ui="sidebar"]')!
                                    .parentElement!,
                                { subtree: true, childList: true },
                            );
                        },
                        { capture: true, once: true },
                    );
                },
            );
        },
        { rowId, label, row },
    );
    await page.getByRole("button", { name: label, exact: true }).click();
    // Bound a missing click, stale listener, or a leave that never commits.
    return await page.evaluate(async () => {
        let timer: number | undefined;
        try {
            const result = await Promise.race([
                (
                    window as unknown as {
                        leaveSample: Promise<{
                            trusted: boolean;
                            inputDelay: number;
                            removed: number;
                            paint: number;
                            maxFrameGap: number;
                            framesOver34ms: number;
                        }>;
                    }
                ).leaveSample,
                new Promise<never>((_, reject) => {
                    timer = window.setTimeout(
                        () => reject(new Error("Leave button did not remove its row")),
                        8000,
                    );
                }),
            ]);
            if (!result.trusted) throw new Error("Expected a trusted leave click");
            return result;
        } finally {
            clearTimeout(timer);
        }
    });
};

const metricSnapshot = async (cdp: CDPSession) =>
    Object.fromEntries(
        (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
    );

const stats = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const quantile = (p: number) => Number(sorted[Math.ceil(sorted.length * p) - 1]!.toFixed(1));
    return { median: quantile(0.5), p95: quantile(0.95), max: quantile(1) };
};

async function runArm(
    browser: Browser,
    assets: string,
    arm: "quiet" | "messaging" | "mixed",
    runs: number,
    agents: 0 | 1 | 2,
    latencyMs: number,
) {
    const fixture = await createClusterLeaveFixture({ taskCount: 12, runningAgents: agents });
    try {
        if (new URL(fixture.baseUrl).hostname !== "127.0.0.1")
            throw new Error("Cluster-leave requires a disposable loopback fixture");
        if (
            new Set(fixture.targets.map((t) => t.ownerId)).size < 2 ||
            fixture.subtasks.length === 0
        )
            throw new Error("Missing multiple owners or subtasks");
        const context = await browser.newContext({
            viewport: { width: 1440, height: 960 },
            serviceWorkers: "block",
        });
        try {
            const origin = new URL(fixture.baseUrl).origin;
            // The renderer sees its real same-origin API and streaming HTTP.
            // Serve only the built static assets and gym sign-in locally.
            await context.route("**/*", async (route) => {
                const url = new URL(route.request().url());
                if (url.origin !== origin) return route.abort();
                if (url.pathname.startsWith("/v0/"))
                    return route.continue({
                        headers: {
                            ...route.request().headers(),
                            authorization: `Bearer ${fixture.accessToken}`,
                        },
                    });
                if (url.pathname === "/auth/session")
                    return route.fulfill({ json: { signedIn: true } });
                const path = resolve(
                    assets,
                    "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)),
                );
                if (!path.startsWith(assets + sep)) return route.abort();
                try {
                    await access(path);
                } catch {
                    return route.fulfill({ status: 404, body: "" });
                }
                return route.fulfill({ path });
            });
            const page = await context.newPage();
            // tsx keeps names in serialized Playwright callbacks (as in sessionGym).
            await page.addInitScript({ content: "globalThis.__name = (target) => target;" });
            await page.addInitScript(() => {
                localStorage.setItem(
                    "happy.welcome.v1",
                    JSON.stringify({ welcomeAcknowledged: true }),
                );
            });
            page.setDefaultTimeout(8000);
            const errors: string[] = [];
            page.on("pageerror", (err) => errors.push(err.message));
            const badRoutes = new Set<string>();
            page.on("response", (res) => {
                const path = new URL(res.url()).pathname;
                if (path.startsWith("/v0/") && res.status() >= 400)
                    badRoutes.add(`${res.status()} ${path}`);
            });
            const cdp = await context.newCDPSession(page);
            await cdp.send("Performance.enable");
            const samples = [];
            try {
                await page.goto(origin, { waitUntil: "domcontentloaded" });
                for (const id of [fixture.dmChannelId, fixture.groupChannelId])
                    await page.locator(`${row}[data-item-id="messaging:${id}"]`).waitFor();
                await requireSubtask(page, fixture);
                // Optional controlled request latency after boot; leave clicks
                // still use real HTTP and streaming responses are never buffered here.
                if (latencyMs)
                    await cdp.send("Network.emulateNetworkConditions", {
                        offline: false,
                        latency: latencyMs,
                        downloadThroughput: -1,
                        uploadThroughput: -1,
                    });
                for (let i = -2; i < runs; i++) {
                    const target = fixture.targets[(i + 2) % fixture.targets.length]!;
                    const label = `Leave ${target.label}`;
                    const targetRow = page
                        .locator(row)
                        .filter({ has: page.locator(`[aria-label="${label}"]`) });
                    await targetRow.click();
                    await page
                        .locator(`${row}[aria-current="page"]`)
                        .filter({ has: page.getByRole("button", { name: label, exact: true }) })
                        .waitFor();
                    await page
                        .locator('[data-happy-desktop-ui="conversation-view"]:visible')
                        .first()
                        .waitFor();
                    await targetRow.hover();
                    const rowId = await targetRow.getAttribute("data-item-id");
                    if (!rowId) throw new Error("Missing task row");
                    const observed = async () =>
                        Promise.all(
                            [fixture.dmChannelId, fixture.groupChannelId].map((id) =>
                                page.locator(`${row}[data-item-id="messaging:${id}"]`).innerText(),
                            ),
                        );
                    const before = await observed();
                    await fixture.startTraffic(arm === "quiet" ? "quiet" : "mixed");
                    if (arm !== "quiet") {
                        await page.waitForFunction(
                            ({ ids, before, row }) =>
                                ids.every((id, index) => {
                                    const node = document.querySelector<HTMLElement>(
                                        `${row}[data-item-id="messaging:${id}"]`,
                                    );
                                    return node && node.innerText !== before[index];
                                }),
                            { ids: [fixture.dmChannelId, fixture.groupChannelId], before, row },
                            { timeout: 8000 },
                        );
                    }
                    await page.waitForFunction(
                        ({ working, agents }) =>
                            [...document.querySelectorAll(working)].filter((node) =>
                                node.checkVisibility(),
                            ).length === agents,
                        { working, agents },
                        { timeout: 5000 },
                    );
                    const visibleSpinners = await page.locator(working + ":visible").count();
                    const visibleRows = await page.locator(row + ":visible").count();
                    const requests: Record<string, number> = {};
                    const countRequest = (req: import("playwright").Request) => {
                        const path = new URL(req.url()).pathname;
                        if (path.startsWith("/v0/")) {
                            const key = `${req.method()} ${path}`;
                            requests[key] = (requests[key] ?? 0) + 1;
                        }
                    };
                    page.on("request", countRequest);
                    const metrics = await metricSnapshot(cdp);
                    const [timing, leaveResponse] = await Promise.all([
                        measureLeave(page, rowId, label),
                        page.waitForResponse(
                            (res) =>
                                res.request().method() === "POST" &&
                                new URL(res.url()).pathname === `/v0/tasks/${target.id}/leave`,
                        ),
                    ]);
                    const network = leaveResponse.request().timing();
                    const leaveRequestMs = network.responseStart - network.requestStart;
                    if (!leaveResponse.ok() || leaveRequestMs < Math.max(0, latencyMs - 3))
                        throw new Error(
                            `Leave response ${leaveResponse.status()} took ${leaveRequestMs}ms; expected requested latency ${latencyMs}ms`,
                        );
                    const after = await metricSnapshot(cdp);
                    page.off("request", countRequest);
                    await fixture.verifyLeft(target.id);
                    if (await targetRow.count())
                        throw new Error(`Left task still in sidebar: ${target.label}`);
                    const traffic = await fixture.stopTraffic();
                    if (
                        arm !== "quiet" &&
                        (!traffic.dmMessages ||
                            !traffic.groupMessages ||
                            traffic.streamingAgentCount !== agents ||
                            traffic.readerStreamingAgentCount !== agents ||
                            (agents > 0 && !traffic.readerAgentDeltas))
                    )
                        throw new Error(`Incomplete ${arm} traffic: ${JSON.stringify(traffic)}`);
                    if (
                        arm === "quiet" &&
                        (traffic.dmMessages || traffic.groupMessages || traffic.agentDeltas)
                    )
                        throw new Error("Quiet control had traffic");
                    if (i >= 0)
                        samples.push({
                            target: target.label,
                            leaveRequestMs,
                            owner: target.ownerId === fixture.memberId ? "reader" : "teammate",
                            visibleSpinners,
                            visibleRows,
                            ...timing,
                            scriptMs: 1000 * (after.ScriptDuration - metrics.ScriptDuration),
                            layoutMs: 1000 * (after.LayoutDuration - metrics.LayoutDuration),
                            styleMs:
                                1000 * (after.RecalcStyleDuration - metrics.RecalcStyleDuration),
                            requests,
                            traffic,
                        });
                    await fixture.rejoin(target.id);
                    await targetRow.waitFor();
                }
                // Separate from the timing window. A stream written to a socket
                // isn't proof its deltas were valid. The marker isn't in the
                // creation or HTTP history, and there is no partial before delta 64.
                const liveTextConfirmed: string[] = [];
                for (const stream of fixture.streamTargets) {
                    await page
                        .locator(row)
                        .filter({ has: page.locator(`[aria-label="Leave ${stream.label}"]`) })
                        .click();
                    const chat = page.locator(
                        '[data-happy-desktop-ui="conversation-view"]:visible',
                    );
                    await page
                        .locator(`${row}[aria-current="page"]`)
                        .filter({ has: page.locator(`[aria-label="Leave ${stream.label}"]`) })
                        .waitFor();
                    await chat.first().waitFor();
                    await fixture.startTraffic("mixed");
                    try {
                        await chat
                            .getByText(fixture.activeDeltaMarker(stream.agentId), { exact: false })
                            .first()
                            .waitFor({ timeout: 2500 });
                        liveTextConfirmed.push(stream.agentId);
                    } finally {
                        await fixture.stopTraffic();
                    }
                }
                if (errors.length) throw new Error(errors.join("; "));
                if (badRoutes.size)
                    throw new Error(`Unexpected API refusals: ${[...badRoutes].join(", ")}`);
                const measured = [...samples];
                return {
                    arm,
                    fixture: fixture.kind,
                    requestedAgents: agents,
                    liveTextConfirmed,
                    requestsRefused: [...badRoutes],
                    samples,
                    commitMs: stats(samples.map((s) => s.removed)),
                    paintOpportunityMs: stats(samples.map((s) => s.paint)),
                    worstFrameGapMs: stats(samples.map((s) => s.maxFrameGap)),
                    byOwner: Object.fromEntries(
                        ["reader", "teammate"].map((owner) => {
                            const same = measured.filter((s) => s.owner === owner);
                            return [
                                owner,
                                {
                                    count: same.length,
                                    commitMs: stats(same.map((s) => s.removed)),
                                    paintOpportunityMs: stats(same.map((s) => s.paint)),
                                    worstFrameGapMs: stats(same.map((s) => s.maxFrameGap)),
                                },
                            ];
                        }),
                    ),
                };
            } catch (error) {
                throw new Error(
                    `${arm}: ${String(error)}; screen: ${(await page.locator("body").innerText()).slice(0, 800)}; sidebar rows: ${JSON.stringify(await page.locator(row).allTextContents())}; pageErrors: ${errors.join("; ")}; refused: ${[...badRoutes].join(", ")}`,
                    { cause: error },
                );
            }
        } finally {
            await context.close();
        }
    } finally {
        await fixture.close();
    }
}

async function requireSubtask(page: Page, fixture: Fixture) {
    const nested = fixture.subtasks[0]!;
    const item = page.locator(`${row}[data-depth]`).filter({ hasText: nested.label });
    if (!(await item.count())) {
        const parent = fixture.targets.find((t) => t.id === nested.parentTaskId);
        if (parent) {
            const parentRow = page
                .locator(row)
                .filter({ has: page.locator(`[aria-label="Leave ${parent.label}"]`) });
            await parentRow
                .locator('[data-happy-desktop-ui="sidebar-item-fold"]')
                .first()
                .click({ timeout: 1500 })
                .catch(() => {});
        }
    }
    await item.first().waitFor({ timeout: 5000 });
}

export async function clusterLeaveRun() {
    const depth = testDepthRead(process.env.HAPPY_TEST_DEPTH);
    const runs = depth === "cheap" ? 6 : 24;
    const latencyMs = Number(process.env.PERF_CLUSTER_LATENCY_MS ?? 0);
    if (!Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > 2000)
        throw new Error("PERF_CLUSTER_LATENCY_MS must be between 0 and 2000");
    const assets = resolve(
        process.env.PERF_RENDERER_DIR ?? resolve(root, "packages/happy-desktop-web/dist/cloud-web"),
    );
    // Vite's HTML names its content-hashed JS and CSS, so this identifies
    // the actual build even when PERF_RENDERER_DIR points outside this checkout.
    const rendererIndexSha256 = createHash("sha256")
        .update(await readFile(resolve(assets, "index.html")))
        .digest("hex");
    const output = resolve(process.env.PERF_OUT ?? resolve(root, ".context/cluster-leave.json"));
    const browser = await chromium.launch();
    try {
        const arms = [];
        for (const arm of ["quiet", "messaging", "mixed"] as const) {
            const result = await runArm(
                browser,
                assets,
                arm,
                runs,
                arm === "mixed" ? (depth === "full" ? 2 : 1) : 0,
                latencyMs,
            );
            console.log(
                arm,
                JSON.stringify({
                    fixture: result.fixture,
                    commitMs: result.commitMs,
                    paintOpportunityMs: result.paintOpportunityMs,
                }),
            );
            arms.push(result);
        }
        await mkdir(dirname(output), { recursive: true });
        await writeFile(
            output,
            JSON.stringify(
                { depth, runs, latencyMs, rendererIndexSha256, browser: browser.version(), arms },
                null,
                2,
            ),
        );
        console.log("Wrote", output);
    } finally {
        await browser.close();
    }
}
