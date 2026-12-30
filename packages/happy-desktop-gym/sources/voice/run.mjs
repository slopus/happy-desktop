// Test-only, scoped to a disposable API and relay on 127.0.0.1. Never print API bodies, headers or URLs.
import { open, mkdir, mkdtemp, readFile, writeFile, rm, access } from "node:fs/promises";
import { createServer, request as makeRequest } from "node:http";
import { createReadStream } from "node:fs";
import { createRequire } from "node:module";
import { X509Certificate } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, dirname, sep } from "node:path";
import { parseArgs } from "node:util";
const root = dirname(fileURLToPath(import.meta.url));
const unixMs = () => performance.timeOrigin + performance.now();
const timing = {
    clock: "performance.timeOrigin + performance.now() (Unix ms, same host, Node and renderer)",
    marks: {},
    node: {},
    uncertainty: {
        observations:
            "Callback or DOM observations include scheduling delay. Worklet, codec and track callbacks run in the renderer. UI visibility uses animation frames. No estimated durations or wall clock corrections are applied.",
        playback:
            "First matching analyser window at playback output before speaker mute. Poll gap and FFT history are measured separately. No physical device latency is inferred.",
    },
};
const report = { timing, stage: "setup", ok: false, requests: [], errors: [], checks: [] };
let browser, page, artifacts, scratch, runDir, server;
function stage(label) {
    report.stage = label;
    console.log(label);
}
function check(value, label) {
    if (!value) {
        report.failed = label;
        throw Error("check");
    }
    report.checks.push(label);
}
function safeError() {
    if (report.errors.length < 10) report.errors.push(report.stage);
}
async function shot(label) {
    await page.evaluate(() =>
        Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(
            () => null,
        ),
    );
    await page.screenshot({ path: resolve(artifacts, label + ".png"), timeout: 5000 });
}
function observeMedia(fingerprint) {
    globalThis.__voiceTest = {
        microphones: [],
        counts: {
            captured: 0,
            encoded: 0,
            decoded: 0,
            sealed: 0,
            opened: 0,
            decryptFailures: 0,
            transportReady: 0,
            transportAttempts: 0,
        },
    };
    const { microphones, counts } = globalThis.__voiceTest;
    const marks = {},
        observed = {};
    globalThis.__voiceTest.timing = { marks, observed };
    const now = () => performance.timeOrigin + performance.now();
    const mark = (name) => {
        marks[name] ??= now();
    };
    document.addEventListener(
        "click",
        (event) => {
            const button = event.target.closest?.("button");
            if (!button || !event.isTrusted) return;
            if (button.closest('[data-happy-desktop-ui="call-button"]'))
                mark(button.dataset.action === "confirm" ? "buttonClick" : "quoteRequested");
            if (button.matches(".happy-call-bar-card button.happy-gpt-live-phone")) mark("end");
            if (
                button.closest('[data-testid="client-tool-prompt"]') &&
                button.textContent.trim() === "Allow once"
            )
                mark("approvalClicked");
        },
        true,
    );
    const observeUI = () => {
        if (marks.end || marks.focusChanged) return;
        if (marks.buttonClick && !marks.approvalDisplayed) {
            const detail = document.querySelector('[data-testid="client-tool-prompt-detail"]');
            if (
                detail?.getClientRects().length &&
                detail.textContent === "happy://agents/notesagent"
            ) {
                mark("approvalDisplayed");
                observed.approvalSource = "visible detail frame";
            }
        }
        if (
            marks.approvalClicked &&
            [...document.querySelectorAll("[data-active][data-item-id]")].some(
                (row) => row.textContent.includes("Release notes") && row.getClientRects().length,
            )
        )
            mark("focusChanged");
        const t = now();
        if (previousFrame !== undefined)
            observed.maxAnimationFrameGapMs = Math.max(
                observed.maxAnimationFrameGapMs ?? 0,
                t - previousFrame,
            );
        previousFrame = t;
        requestAnimationFrame(observeUI);
    };
    let previousFrame;
    requestAnimationFrame(observeUI);
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async function (...args) {
        const response = await Reflect.apply(fetchOriginal, this, args);
        if (
            response.url &&
            /^\/v0\/(?:calls\/agent|agents\/[^/]+\/call)$/.test(new URL(response.url).pathname)
        )
            mark("apiResponse");
        return response;
    };
    const stop = MediaStreamTrack.prototype.stop;
    MediaStreamTrack.prototype.stop = function () {
        const result = Reflect.apply(stop, this, []);
        if (
            microphones.includes(this) &&
            microphones.every((track) => track.readyState === "ended")
        )
            mark("release");
        return result;
    };
    for (const [name, event] of [
        ["AudioEncoder", "firstEncoded"],
        ["AudioDecoder", "firstDecoded"],
    ]) {
        const codec = globalThis[name];
        if (!codec) continue;
        globalThis[name] = new Proxy(codec, {
            construct(target, [init]) {
                return Reflect.construct(target, [
                    {
                        ...init,
                        output(...args) {
                            mark(event);
                            return init.output(...args);
                        },
                    },
                ]);
            },
        });
    }
    if (navigator.mediaDevices) {
        const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (...args) => {
            const stream = await get(...args);
            microphones.push(...stream.getAudioTracks());
            mark("micStreamReady");
            counts.captured++;
            return stream;
        };
    }
    for (const [type, key, verb] of [
        [globalThis.AudioEncoder, "encoded", "encode"],
        [globalThis.AudioDecoder, "decoded", "decode"],
    ]) {
        if (!type) continue;
        const method = type.prototype[verb];
        type.prototype[verb] = function (...args) {
            const result = Reflect.apply(method, this, args);
            counts[key]++;
            return result;
        };
    }
    for (const [verb, key] of [
        ["encrypt", "sealed"],
        ["decrypt", "opened"],
    ]) {
        const method = SubtleCrypto.prototype[verb];
        SubtleCrypto.prototype[verb] = async function (...args) {
            const relevant = args[0]?.name === "AES-GCM";
            try {
                const result = await Reflect.apply(method, this, args);
                if (relevant && verb === "decrypt") mark("firstDecrypted");
                if (relevant) counts[key]++;
                return result;
            } catch (error) {
                if (relevant && verb === "decrypt") counts.decryptFailures++;
                throw error;
            }
        };
    }
    // Observe the real playback node in parallel with its normal output, before physical mute.
    const worklet = globalThis.AudioWorkletNode;
    if (worklet)
        globalThis.AudioWorkletNode = new Proxy(worklet, {
            construct(target, args) {
                const output = Reflect.construct(target, args);
                if (args[1] === "happy-call-capture")
                    output.port.addEventListener("message", () => mark("firstCapturedMic"), {
                        once: true,
                    });
                if (args[1] !== "happy-call-playback") return output;
                const context = args[0];
                const analyser = context.createAnalyser();
                analyser.fftSize = 2048;
                analyser.smoothingTimeConstant = 0;
                output.connect(analyser);
                const spectrum = new Float32Array(analyser.frequencyBinCount);
                const samples = new Float32Array(analyser.fftSize);
                counts.nonSilentWindows = 0;
                counts.toneWindows = 0;
                let previousPoll = now();
                observed.fftWindowMs = (1000 * analyser.fftSize) / context.sampleRate;
                const interval = setInterval(() => {
                    if (context.state === "closed") {
                        clearInterval(interval);
                        return;
                    }
                    analyser.getFloatTimeDomainData(samples);
                    let energy = 0;
                    for (const sample of samples) energy += sample * sample;
                    // -50 dBFS RMS. Count only actual output, never mic samples or decoder input.
                    if (energy / samples.length > 1e-5) {
                        if (!marks.firstNonSilentPlayback) {
                            mark("firstNonSilentPlayback");
                            observed.firstNonSilentPollGapMs =
                                marks.firstNonSilentPlayback - previousPoll;
                        }
                        counts.nonSilentWindows++;
                    }
                    analyser.getFloatFrequencyData(spectrum);
                    let peak = 1;
                    for (let i = 2; i < spectrum.length; i++)
                        if (spectrum[i] > spectrum[peak]) peak = i;
                    const hz = Math.round((peak * context.sampleRate) / analyser.fftSize);
                    if (spectrum[peak] > -58) {
                        counts.lastPeakHz = hz;
                        if (Math.abs(hz - 900) < 40) {
                            if (!marks.firstPlaybackTone) {
                                mark("firstPlaybackTone");
                                observed.firstTonePollGapMs =
                                    marks.firstPlaybackTone - previousPoll;
                            }
                            counts.toneWindows++;
                        }
                    }
                    previousPoll = now();
                }, 20);
                return output;
            },
        });
    const real = globalThis.WebTransport;
    if (real)
        globalThis.WebTransport = new Proxy(real, {
            construct(target, params) {
                const url = new URL(params[0]);
                if (url.hostname !== "127.0.0.1" || url.username || url.password)
                    throw Error("Local relay required");
                counts.transportAttempts++;
                if (fingerprint) {
                    url.protocol = "https:";
                    params = [
                        url.href,
                        {
                            ...params[1],
                            allowPooling: false,
                            serverCertificateHashes: [
                                {
                                    algorithm: "sha-256",
                                    value: Uint8Array.from(fingerprint.match(/../g), (part) =>
                                        Number.parseInt(part, 16),
                                    ),
                                },
                            ],
                        },
                    ];
                }
                const session = Reflect.construct(target, params);
                session.ready.then(
                    () => {
                        mark("transportReady");
                        counts.transportReady++;
                    },
                    () => {},
                );
                return session;
            },
        });
    const WS = globalThis.WebSocket;
    if (WS)
        globalThis.WebSocket = new Proxy(WS, {
            construct(target, params) {
                const url = new URL(params[0]);
                if (url.hostname !== "127.0.0.1") throw Error("Local socket required");
                return Reflect.construct(target, params);
            },
        });
}
async function stats() {
    return page.evaluate(() => {
        const { microphones, counts } = globalThis.__voiceTest;
        return {
            ...counts,
            tracksAlive: microphones.filter((track) => track.readyState === "live").length,
        };
    });
}
async function run() {
    const bool = { type: "boolean" },
        str = { type: "string" };
    const { values: opt } = parseArgs({
        options: {
            server: str,
            title: str,
            home: bool,
            assets: str,
            artifacts: str,
            cert: str,
            fingerprint: str,
            wav: str,
            seconds: str,
            chromium: str,
            playwright: str,
            "approve-open": bool,
            "hosted-speech": bool,
            "price-micros": str,
            "plugin-id": str,
            "expect-client": bool,
        },
    });
    artifacts = resolve(opt.artifacts ?? "artifacts");
    await mkdir(artifacts, { recursive: true });
    scratch = await mkdtemp(resolve(artifacts, ".run-"));
    if (process.platform === "linux" && scratch.length > 60) runDir = await open(scratch);
    process.env.TMPDIR =
        process.env.TEMP =
        process.env.TMP =
            runDir ? `/proc/${process.pid}/fd/${runDir.fd}` : scratch;
    const assets = resolve(opt.assets ?? resolve(root, "cloud-web"));
    await access(resolve(assets, "index.html"));
    const token = process.env.HAPPY_GYM_CLOUD_TOKEN;
    delete process.env.HAPPY_GYM_CLOUD_TOKEN;
    const url = new URL(opt.server);
    check(
        url.hostname === "127.0.0.1" &&
            url.protocol === "http:" &&
            url.pathname === "/" &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash &&
            !!token,
        "loopback API and test bearer",
    );
    let fingerprint = opt.fingerprint;
    if (opt.cert)
        fingerprint = new X509Certificate(await readFile(opt.cert)).fingerprint256.replaceAll(
            ":",
            "",
        );
    {
        check(/^[0-9a-f]{64}$/i.test(fingerprint ?? ""), "valid test relay pin");
        check(!!opt.wav, "synthetic mic file");
        await access(resolve(opt.wav));
    }
    const expectedPrice = Number(opt["price-micros"] ?? 120000);
    const expectedPlugin = opt["plugin-id"] ?? "elevenlabs_voice";
    check(
        Number.isSafeInteger(expectedPrice) && expectedPrice > 0,
        "positive expected fixture rate",
    );
    const hostedSpeech = opt["hosted-speech"] === true;
    const approveOpen = opt["approve-open"] || hostedSpeech;
    const seconds = Number(opt.seconds ?? (hostedSpeech ? 60 : 20));
    check(Number.isFinite(seconds) && seconds > 0 && seconds <= 180, "bounded run");
    const ext = {
        ".js": "text/javascript",
        ".wasm": "application/wasm",
        ".css": "text/css",
        ".html": "text/html",
        ".woff2": "font/woff2",
        ".ttf": "font/ttf",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".json": "application/json",
        ".webp": "image/webp",
    };
    server = createServer(async (req, res) => {
        try {
            const u = new URL(req.url, "http://127.0.0.1");
            const path = u.pathname;
            if (
                (req.headers["sec-fetch-site"] &&
                    !["none", "same-origin"].includes(req.headers["sec-fetch-site"])) ||
                req.headers.host !== `127.0.0.1:${server.address().port}`
            ) {
                res.writeHead(400).end();
                return;
            }
            if (path === "/auth/session") {
                res.writeHead(200, { "content-type": "application/json" }).end('{"signedIn":true}');
                return;
            }
            if (path.startsWith("/v0/")) {
                const headers = {
                    ...req.headers,
                    host: url.host,
                    authorization: `Bearer ${token}`,
                };
                delete headers.cookie;
                delete headers.connection;
                const upstream = makeRequest(
                    {
                        hostname: "127.0.0.1",
                        port: url.port,
                        method: req.method,
                        path: path + u.search,
                        headers,
                    },
                    (response) => {
                        if (response.statusCode >= 300 && response.statusCode < 400) {
                            response.resume();
                            res.writeHead(502).end();
                            return;
                        }
                        const h = { ...response.headers };
                        delete h["set-cookie"];
                        res.writeHead(response.statusCode, h);
                        res.flushHeaders();
                        response.pipe(res);
                    },
                );
                upstream.on("error", () => {
                    if (!res.headersSent) res.writeHead(502);
                    res.end();
                });
                res.on("close", () => upstream.destroy());
                req.pipe(upstream);
                return;
            }
            const file = resolve(
                assets,
                "." + (path === "/" ? "/index.html" : decodeURIComponent(path)),
            );
            if (!file.startsWith(assets + sep)) throw Error();
            await access(file);
            res.writeHead(200, {
                "content-type":
                    ext[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream",
            });
            createReadStream(file)
                .on("error", () => res.destroy())
                .pipe(res);
        } catch {
            res.writeHead(404).end();
        }
    });
    await new Promise((resolve, reject) => {
        server.on("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const args = [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        "--mute-audio",
        "--disable-background-networking",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-dev-shm-usage",
    ];
    if (opt.wav) args.push("--use-file-for-fake-audio-capture=" + resolve(opt.wav) + "%noloop");
    stage("Start isolated renderer");
    const require = createRequire(import.meta.url);
    const { chromium } = require(opt.playwright ? resolve(opt.playwright) : "playwright");
    browser = await chromium.launch({
        headless: true,
        args,
        ...(opt.chromium ? { executablePath: resolve(opt.chromium) } : {}),
    });
    const ctx = await browser.newContext({
        serviceWorkers: "block",
        deviceScaleFactor: 2,
        viewport: { width: 1280, height: 800 },
        permissions: ["microphone"],
    });
    page = await ctx.newPage();
    page.on("pageerror", safeError);
    const callPath = (path) =>
        path === "/v0/calls/agent"
            ? "home"
            : /^\/v0\/agents\/[^/]+\/call$/.test(path)
              ? "agent"
              : /^\/v0\/messaging\/channels\/[^/]+\/call$/.test(path)
                ? "human"
                : (/^\/v0\/calls\/[^/]+\/(heartbeat|leave|token|join|decline|focus)$/.exec(
                      path,
                  )?.[1] ?? (/^\/v0\/calls\/[^/]+$/.test(path) ? "read" : undefined));
    const observed = [];
    let initiatingClient;
    await page.route("**/*", async (route) => {
        try {
            const req = route.request();
            const u = new URL(req.url());
            const path = u.pathname;
            if (
                fingerprint &&
                u.hostname === "127.0.0.1" &&
                u.protocol === "http:" &&
                path === "/certificate.sha256" &&
                !u.username &&
                !u.password &&
                !u.search
            )
                return await route.fulfill({
                    body: fingerprint,
                    contentType: "text/plain",
                    headers: { "access-control-allow-origin": origin },
                });
            if (u.origin !== origin) return await route.abort();
            if (path.startsWith("/v0/")) {
                const operation = callPath(path);
                if (operation) {
                    const note = {
                        operation,
                        method: req.method(),
                        windowIdSent: !!req.headers()["x-happy-client-id"],
                    };
                    if (operation === "agent" || operation === "home") {
                        const body = req.postDataJSON();
                        initiatingClient = req.headers()["x-happy-client-id"];
                        note.quoteMatches =
                            body?.pluginId === expectedPlugin &&
                            body?.pricePerMinuteMicros === expectedPrice;
                        note.mutationId = !!body?.mutationId;
                        note.space = !!body?.sidebarSpaceId;
                    }
                    if (operation === "focus") {
                        const body = req.postDataJSON();
                        note.sameWindow =
                            !!initiatingClient &&
                            req.headers()["x-happy-client-id"] === initiatingClient;
                        note.releaseNotes = body.agentId === "notesagent";
                        note.space = !!body.sidebarSpaceId;
                        timing.node.focusRequest ??= unixMs();
                    }
                    observed.push({ path, operation, note });
                    report.requests.push(note);
                }
            }
            return await route.continue();
        } catch {
            safeError();
            await route.abort().catch(() => {});
        }
    });
    page.on("response", (response) => {
        const u = new URL(response.url());
        const op = callPath(u.pathname);
        if (!op) return;
        if (op === "home" || op === "agent") timing.node.apiResponse ??= unixMs();
        if (op === "focus") timing.node.focusResponse ??= unixMs();
        const record = observed.find((x) => x.path === u.pathname && x.note.status === undefined);
        if (record) record.note.status = response.status();
    });
    await page.addInitScript({
        content: `localStorage.setItem('happy.welcome.v1',JSON.stringify({welcomeAcknowledged:true}));(${observeMedia.toString()})(${JSON.stringify(fingerprint ?? "")});`,
    });
    page.setDefaultTimeout(15000);
    stage("Load Cloud workspace");
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    const bar = page.locator('[data-happy-desktop-ui="call-bar-card"]');
    const phone = page.locator('[data-happy-desktop-ui="call-button"] button').first();
    const end = page.locator(".happy-call-bar-card button.happy-gpt-live-phone");
    const mute = bar.locator("[aria-pressed]");

    const kind = opt.home ? "home" : "agent";
    const title = opt.title ?? "Ship the cache";
    if (!opt.home) {
        stage("Select seeded task");
        await page.getByText(title, { exact: true }).first().click();
    }
    await phone.waitFor();
    await shot(opt.home ? "home" : "focused");
    stage("Start " + kind + " call");
    // Bracket renderer time with the same host's Node clock. Retain the tightest probe.
    for (let i = 0; i < 7; i++) {
        const before = unixMs();
        const renderer = await page.evaluate(() => performance.timeOrigin + performance.now());
        const after = unixMs();
        const halfRTT = (after - before) / 2;
        if (halfRTT < (timing.uncertainty.halfRoundTripMs ?? Infinity)) {
            timing.uncertainty.halfRoundTripMs = halfRTT;
            timing.uncertainty.rendererMinusNodeMs = renderer - (before + after) / 2;
        }
    }
    stage("Confirm quoted cost");
    await phone.click();
    const quote = page.locator(
        '[data-happy-desktop-ui="call-button"] [data-happy-desktop-ui="confirm-popover"]',
    );
    await quote.waitFor();
    const priceText = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
    }).format(expectedPrice / 1_000_000);
    const terms = await quote.innerText();
    check(
        terms.includes(priceText + "/min") &&
            terms.includes("by the second") &&
            terms.includes("server credits") &&
            terms.includes("next cent"),
        "displayed rate, billing and rounding",
    );
    check(
        !observed.some((r) => ["agent", "home"].includes(r.operation)) &&
            (await stats()).captured === 0,
        "no start or microphone before consent",
    );
    await shot("consent");
    timing.node.clickRequested = unixMs();
    await quote.locator('button[data-action="confirm"]').click();
    await bar.waitFor();
    await bar.locator(".happy-call-bar__face").nth(1).waitFor();
    const starts = () =>
        observed.filter((r) => ["agent", "home", "human", "join"].includes(r.operation));
    check(starts().length === 1 && starts()[0].operation === kind, "single " + kind + " start");
    const start = starts()[0].note;
    check(start.mutationId, "one start mutation ID");
    check(start.quoteMatches, "confirmed plugin and price on the start request");
    if (opt["expect-client"] || approveOpen) check(start.windowIdSent, "registered window header");
    check(!(await bar.innerText()).toLowerCase().includes("record"), "unrecorded agent call");
    const callTitle = await bar.locator(".happy-call-bar__title").textContent();
    check(!!callTitle, "title visible");
    if (!opt.home) check(callTitle === title, "task name on bar");
    await page.waitForFunction(() => globalThis.__voiceTest.counts.captured > 0);
    stage("Wait for relay");
    await page
        .locator('[data-happy-desktop-ui="call-bar-card"][data-state="live"]')
        .waitFor({ timeout: 20000 });
    await shot(kind + "-call");
    if (!hostedSpeech) {
        stage("Check 900 Hz through playback");
        await page.waitForFunction(
            () => globalThis.__voiceTest.counts.toneWindows >= 4,
            undefined,
            {
                timeout: seconds * 1000,
            },
        );
        check(true, "900 Hz at the playback worklet output");
    }
    if (approveOpen) {
        stage("Wait for open_link approval");
        const dialog = page
            .getByTestId("client-tool-prompt")
            .filter({ has: page.getByText("Open this link in Happy?", { exact: true }) });
        await dialog.waitFor({ timeout: seconds * 1000 });
        // The visible dialog itself is an independent observation, including when frames are throttled.
        await dialog.evaluate(() => {
            const { marks, observed } = globalThis.__voiceTest.timing;
            if (marks.approvalDisplayed === undefined) {
                marks.approvalDisplayed = performance.timeOrigin + performance.now();
                observed.approvalSource = "visible dialog callback";
            }
        });
        const detail = await dialog.getByTestId("client-tool-prompt-detail").textContent();
        check(detail === "happy://agents/notesagent", "seeded conversation link");
        const openTitle = "Release notes";
        const active = page
            .locator("[data-active][data-item-id]")
            .getByText(openTitle, { exact: true })
            .first();
        check(!(await active.isVisible()), "destination initially inactive");
        await shot("approve-open");
        // clientToolsStore deliberately ignores approval during its 500 ms prompt guard.
        // Time from the first visible frame, so this works even if the request precedes the tone.
        await page.waitForFunction(() => {
            const shown = globalThis.__voiceTest.timing.marks.approvalDisplayed;
            return shown !== undefined && performance.timeOrigin + performance.now() - shown >= 500;
        });
        stage("Click Allow once");
        const allow = dialog
            .locator(".happy-client-tool-prompt__actions button")
            .filter({ hasText: /^\s*Allow once\s*$/ });
        try {
            await allow.click({ timeout: 6000 });
            stage("Wait for approval to close");
            await dialog.waitFor({ state: "hidden", timeout: 6000 });
        } catch (error) {
            report.approval = await dialog
                .evaluateAll((items) =>
                    items.map((el) => ({
                        actions: [
                            ...el.querySelectorAll(".happy-client-tool-prompt__actions button"),
                        ].map((b) => {
                            const rect = b.getBoundingClientRect();
                            return {
                                once: b.textContent.trim() === "Allow once",
                                visible: rect.width > 0 && rect.height > 0,
                                disabled: b.disabled,
                                inert: !!b.closest("[inert]"),
                                hit: b.contains(
                                    document.elementFromPoint(
                                        rect.x + rect.width / 2,
                                        rect.y + rect.height / 2,
                                    ),
                                ),
                            };
                        }),
                    })),
                )
                .catch(() => null);
            throw error;
        }
        stage("Check focused conversation during call");
        await active.waitFor({ timeout: seconds * 1000 });
        check(
            (await bar.getAttribute("data-state")) === "live" &&
                starts().length === 1 &&
                (await stats()).tracksAlive > 0,
            "new task focused with original call live",
        );
        await shot("opened");
        const focus = () =>
            report.requests.find(
                (entry) =>
                    entry.operation === "focus" && entry.releaseNotes && entry.status !== undefined,
            );
        const until = unixMs() + seconds * 1000;
        while (!focus() && unixMs() < until)
            await new Promise((resolve) => setTimeout(resolve, 25));
        check(
            focus()?.sameWindow && focus().status === 204,
            "Release notes focus accepted for calling window",
        );
    }
    // Some providers speak only once the tool gets its answer.
    if (hostedSpeech) {
        stage("Check non-silent playback");
        await page.waitForFunction(
            () => globalThis.__voiceTest.counts.nonSilentWindows >= 4,
            undefined,
            { timeout: seconds * 1000 },
        );
        check(true, "non-silent audio at the playback worklet output");
    }
    report.media = await stats();
    check(report.media.transportReady > 0, "pinned WebTransport");
    check(report.media.sealed > 0 && report.media.encoded > 0, "encrypted uplink");
    check(report.media.opened > 0 && report.media.decoded > 0, "decrypted downlink");
    stage("Check " + kind + " controls");
    await mute.click();
    check((await mute.getAttribute("aria-pressed")) === "true", "mute");
    await shot(kind + "-mute");
    await mute.click();
    check((await mute.getAttribute("aria-pressed")) === "false", "unmute");
    const [left] = await Promise.all([
        page.waitForResponse((r) => callPath(new URL(r.url()).pathname) === "leave"),
        end.click(),
    ]);
    check(left.ok(), "leave accepted");
    await bar.waitFor({ state: "detached" });
    await page.waitForFunction(() =>
        globalThis.__voiceTest.microphones.every((t) => t.readyState === "ended"),
    );
    check((await stats()).tracksAlive === 0, "microphone released");
    await shot("ended");
    report.after = await stats();
    report.ok = true;
    stage("Done");
}
try {
    await run();
} catch {
    if (page) {
        report.after = await stats().catch(() => null);
        await shot("interrupted").catch(() => {});
        await page
            .locator(".happy-call-bar-card button.happy-gpt-live-phone")
            .click({ timeout: 1200 })
            .catch(() => {});
    }
} finally {
    if (page) {
        const traced = await page.evaluate(() => globalThis.__voiceTest?.timing).catch(() => null);
        if (traced) {
            timing.marks = traced.marks;
            Object.assign(timing.uncertainty, traced.observed);
        }
    }
    await browser?.close().catch(() => {});
    if (server) {
        server.closeAllConnections();
        server.close();
    }
    await runDir?.close();
    if (scratch) await rm(scratch, { recursive: true, force: true });
    if (artifacts)
        await writeFile(resolve(artifacts, "report.json"), JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify(report));
    if (!report.ok) process.exitCode = 1;
}
