import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * The few Playwright calls the preview's CLI makes (`cli/contrast/session.ts`),
 * spoken to Chromium directly over the DevTools protocol with Node's own
 * WebSocket, so the standalone bundle (`cli/standalone/bundle.ts`) needs no
 * packages: only Node 22+ and a Chromium on the machine.
 *
 * Chromium is the one named by `HAPPY_CHROME` (or `CHROME_PATH`), else
 * Playwright's own headless shell or Chromium from its cache, else a system
 * Chrome or Chromium.
 */

type Json = Record<string, unknown>;
type Listener = (params: Json) => void;

/** Which Chromium to launch, and whether it is the headless shell. */
export function chromeFind(): { path: string; shell: boolean } {
    const named = process.env.HAPPY_CHROME ?? process.env.CHROME_PATH;
    if (named) return { path: named, shell: /headless_shell/u.test(named) };
    const caches = [
        process.env.PLAYWRIGHT_BROWSERS_PATH,
        join(homedir(), ".cache/ms-playwright"),
        join(homedir(), "Library/Caches/ms-playwright"),
    ].filter((dir): dir is string => Boolean(dir) && existsSync(dir!));
    const found: { path: string; shell: boolean; order: number }[] = [];
    for (const cache of caches)
        for (const entry of readdirSync(cache).sort().reverse()) {
            const shell = entry.startsWith("chromium_headless_shell-");
            if (!shell && !entry.startsWith("chromium-")) continue;
            for (const relative of shell
                ? [
                      "chrome-linux/headless_shell",
                      "chrome-headless-shell-linux64/chrome-headless-shell",
                      "chrome-mac/headless_shell",
                      "chrome-headless-shell-mac-arm64/chrome-headless-shell",
                      "chrome-headless-shell-mac-x64/chrome-headless-shell",
                  ]
                : [
                      "chrome-linux/chrome",
                      "chrome-linux64/chrome",
                      "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
                      "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
                  ]) {
                const path = join(cache, entry, relative);
                if (existsSync(path)) found.push({ path, shell, order: shell ? 0 : 1 });
            }
        }
    found.sort((a, b) => a.order - b.order);
    if (found[0]) return { path: found[0].path, shell: found[0].shell };
    for (const path of [
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ])
        if (existsSync(path)) return { path, shell: false };
    throw new Error(
        "No Chromium found. Set HAPPY_CHROME to one, or install Playwright's: npx playwright install chromium-headless-shell",
    );
}

class Connection {
    private next = 1;
    private readonly pending = new Map<
        number,
        { resolve: (value: Json) => void; reject: (error: Error) => void }
    >();
    private readonly listeners = new Map<string, Set<Listener>>();

    constructor(private readonly socket: WebSocket) {
        socket.addEventListener("message", (event) => {
            const message = JSON.parse(String(event.data)) as Json;
            if (typeof message.id === "number") {
                const waiter = this.pending.get(message.id);
                if (!waiter) return;
                this.pending.delete(message.id);
                const error = message.error as { message?: string } | undefined;
                if (error) waiter.reject(new Error(error.message ?? "DevTools error"));
                else waiter.resolve((message.result as Json) ?? {});
                return;
            }
            const key = `${(message.sessionId as string) ?? ""}:${message.method as string}`;
            for (const listener of this.listeners.get(key) ?? [])
                listener((message.params as Json) ?? {});
        });
    }

    send(method: string, params: Json = {}, sessionId?: string): Promise<Json> {
        const id = this.next++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.socket.send(JSON.stringify({ id, method, params, sessionId }));
        });
    }

    on(sessionId: string, method: string, listener: Listener): void {
        const key = `${sessionId}:${method}`;
        if (!this.listeners.has(key)) this.listeners.set(key, new Set());
        this.listeners.get(key)!.add(listener);
    }

    close(): void {
        this.socket.close();
    }
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** What `animations: "disabled"` and `caret: "hide"` mean for a screenshot. */
const STILL_CSS =
    "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

class Page {
    private inflight = 0;
    private lastNetwork = Date.now();
    private viewport: { width: number; height: number };
    private readonly handlers = {
        pageerror: [] as ((e: Error) => void)[],
        console: [] as ((m: { type(): string; text(): string }) => void)[],
    };

    constructor(
        private readonly cdp: Connection,
        private readonly session: string,
        private readonly scale: number,
        viewport: { width: number; height: number },
    ) {
        this.viewport = viewport;
        cdp.on(session, "Runtime.exceptionThrown", (params) => {
            const details = params.exceptionDetails as Json;
            const exception = details.exception as Json | undefined;
            const message = String(exception?.description ?? details.text ?? "error");
            for (const handler of this.handlers.pageerror) handler(new Error(message));
        });
        cdp.on(session, "Runtime.consoleAPICalled", (params) => {
            const type = String(params.type);
            const text = (params.args as Json[])
                .map((arg) => String(arg.value ?? arg.description ?? ""))
                .join(" ");
            for (const handler of this.handlers.console)
                handler({ type: () => type, text: () => text });
        });
        cdp.on(session, "Network.requestWillBeSent", () => {
            this.inflight++;
            this.lastNetwork = Date.now();
        });
        const done = () => {
            this.inflight = Math.max(0, this.inflight - 1);
            this.lastNetwork = Date.now();
        };
        cdp.on(session, "Network.loadingFinished", done);
        cdp.on(session, "Network.loadingFailed", done);
    }

    async init(colorScheme?: string): Promise<void> {
        await this.send("Page.enable");
        await this.send("Runtime.enable");
        await this.send("Network.enable");
        await this.metrics();
        if (colorScheme)
            await this.send("Emulation.setEmulatedMedia", {
                features: [{ name: "prefers-color-scheme", value: colorScheme }],
            });
    }

    private send(method: string, params: Json = {}): Promise<Json> {
        return this.cdp.send(method, params, this.session);
    }

    private metrics(): Promise<Json> {
        return this.send("Emulation.setDeviceMetricsOverride", {
            width: this.viewport.width,
            height: this.viewport.height,
            deviceScaleFactor: this.scale,
            mobile: false,
        });
    }

    on(event: "pageerror" | "console", handler: (value: never) => void): void {
        (this.handlers[event] as unknown[]).push(handler);
    }

    async addInitScript(script: (arg: never) => unknown, arg?: unknown): Promise<void> {
        await this.send("Page.addScriptToEvaluateOnNewDocument", {
            source: `(${script.toString()})(${JSON.stringify(arg)})`,
        });
    }

    async goto(url: string): Promise<void> {
        await this.send("Page.navigate", { url });
        await this.waitForLoadState("load");
    }

    async evaluate<T>(script: ((arg: never) => T) | string, arg?: unknown): Promise<Awaited<T>> {
        const expression =
            typeof script === "string" ? script : `(${script.toString()})(${JSON.stringify(arg)})`;
        const result = await this.send("Runtime.evaluate", {
            expression,
            awaitPromise: true,
            returnByValue: true,
        });
        const details = result.exceptionDetails as Json | undefined;
        if (details) {
            const exception = details.exception as Json | undefined;
            throw new Error(String(exception?.description ?? details.text));
        }
        return (result.result as Json).value as Awaited<T>;
    }

    async waitForSelector(selector: string, options: { timeout?: number } = {}): Promise<void> {
        const deadline = Date.now() + (options.timeout ?? 30_000);
        while (
            !(await this.evaluate((s: string) => Boolean(document.querySelector(s)), selector))
        ) {
            if (Date.now() > deadline) throw new Error(`Timed out waiting for ${selector}`);
            await sleep(50);
        }
    }

    async waitForLoadState(state: "load" | "networkidle"): Promise<void> {
        const deadline = Date.now() + 30_000;
        while (Date.now() < deadline) {
            const ready = await this.evaluate(() => document.readyState === "complete").catch(
                () => false,
            );
            if (
                ready &&
                (state === "load" || (this.inflight === 0 && Date.now() - this.lastNetwork >= 500))
            )
                return;
            await sleep(50);
        }
    }

    waitForTimeout(ms: number): Promise<void> {
        return sleep(ms);
    }

    async setViewportSize(size: { width: number; height: number }): Promise<void> {
        this.viewport = size;
        await this.metrics();
    }

    async setContent(html: string): Promise<void> {
        const tree = (await this.send("Page.getFrameTree")).frameTree as Json;
        const frameId = (tree.frame as Json).id;
        await this.send("Page.setDocumentContent", { frameId, html });
        await this.evaluate(() =>
            Promise.all(
                [...document.images].map((image) => image.decode().catch(() => undefined)),
            ).then(() => undefined),
        );
    }

    locator(selector: string) {
        const locator = {
            first: () => locator,
            count: () =>
                this.evaluate((s: string) => document.querySelectorAll(s).length, selector),
            screenshot: (options: { path?: string; animations?: string; caret?: string } = {}) =>
                this.capture(selector, options),
        };
        return locator;
    }

    screenshot(options: { path?: string; fullPage?: boolean } = {}): Promise<Buffer> {
        return this.capture(null, options);
    }

    private async capture(
        selector: string | null,
        options: { path?: string; animations?: string; caret?: string },
    ): Promise<Buffer> {
        const still = options.animations === "disabled" || options.caret === "hide";
        if (still)
            await this.evaluate((css: string) => {
                const style = document.createElement("style");
                style.dataset.cdpStill = "";
                style.textContent = css;
                document.head.append(style);
            }, STILL_CSS);
        const box = await this.evaluate((s: string | null) => {
            if (s === null) {
                const root = document.documentElement;
                return { x: 0, y: 0, width: root.scrollWidth, height: root.scrollHeight };
            }
            const element = document.querySelector(s)!;
            element.scrollIntoView({ block: "nearest", inline: "nearest" });
            const rect = element.getBoundingClientRect();
            return {
                x: rect.left + window.scrollX,
                y: rect.top + window.scrollY,
                width: rect.width,
                height: rect.height,
            };
        }, selector);
        await this.evaluate(() => document.fonts.ready.then(() => undefined));
        // As Playwright does: the enclosing whole-pixel rect, and the page laid
        // out beyond the viewport only when the element does not fit in it.
        const x = Math.floor(box.x + 1e-3);
        const y = Math.floor(box.y + 1e-3);
        const clip = {
            x,
            y,
            width: Math.ceil(box.x + box.width - 1e-3) - x,
            height: Math.ceil(box.y + box.height - 1e-3) - y,
            scale: 1,
        };
        const fits =
            selector !== null &&
            box.width <= this.viewport.width &&
            box.height <= this.viewport.height;
        const result = await this.send("Page.captureScreenshot", {
            format: "png",
            captureBeyondViewport: !fits,
            clip,
        });
        if (still)
            await this.evaluate(() => document.querySelector("style[data-cdp-still]")?.remove());
        const png = Buffer.from(String(result.data), "base64");
        if (options.path) writeFileSync(options.path, png);
        return png;
    }
}

class Context {
    constructor(
        private readonly cdp: Connection,
        private readonly id: string,
        private readonly options: {
            deviceScaleFactor?: number;
            viewport?: { width: number; height: number };
            colorScheme?: string;
        },
    ) {}

    async newPage(): Promise<Page> {
        const { targetId } = await this.cdp.send("Target.createTarget", {
            url: "about:blank",
            browserContextId: this.id,
        });
        const { sessionId } = await this.cdp.send("Target.attachToTarget", {
            targetId,
            flatten: true,
        });
        const page = new Page(
            this.cdp,
            String(sessionId),
            this.options.deviceScaleFactor ?? 1,
            this.options.viewport ?? { width: 1280, height: 720 },
        );
        await page.init(this.options.colorScheme);
        return page;
    }

    async close(): Promise<void> {
        await this.cdp.send("Target.disposeBrowserContext", { browserContextId: this.id });
    }
}

class Browser {
    constructor(
        private readonly cdp: Connection,
        private readonly child: ChildProcess,
    ) {}

    async newContext(options: ConstructorParameters<typeof Context>[2] = {}): Promise<Context> {
        const { browserContextId } = await this.cdp.send("Target.createBrowserContext");
        return new Context(this.cdp, String(browserContextId), options);
    }

    async close(): Promise<void> {
        await this.cdp.send("Browser.close").catch(() => undefined);
        this.cdp.close();
        this.child.kill();
    }
}

export const chromium = {
    async launch(options: { args?: string[]; env?: NodeJS.ProcessEnv } = {}): Promise<Browser> {
        const chrome = chromeFind();
        const env = options.env ?? process.env;
        const profile = join(env.TMPDIR ?? process.cwd(), "chrome-profile");
        const child = spawn(
            chrome.path,
            [
                ...(chrome.shell ? [] : ["--headless=new"]),
                "--remote-debugging-port=0",
                `--user-data-dir=${profile}`,
                "--no-sandbox",
                "--no-first-run",
                "--no-default-browser-check",
                "--hide-scrollbars",
                "--mute-audio",
                "--force-color-profile=srgb",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
                "--disable-backgrounding-occluded-windows",
                ...(options.args ?? []),
                "about:blank",
            ],
            { env, stdio: ["ignore", "ignore", "pipe"], windowsHide: true },
        );
        const url = await new Promise<string>((resolve, reject) => {
            let seen = "";
            const timer = setTimeout(
                () => reject(new Error(`Chromium did not start:\n${seen}`)),
                30_000,
            );
            child.stderr!.on("data", (chunk: Buffer) => {
                seen += chunk.toString();
                const match = /DevTools listening on (ws:\/\/\S+)/u.exec(seen);
                if (match) {
                    clearTimeout(timer);
                    resolve(match[1]!);
                }
            });
            child.on("exit", (code) => {
                clearTimeout(timer);
                reject(new Error(`Chromium exited (${code}):\n${seen}`));
            });
        });
        child.stderr!.resume();
        const socket = new WebSocket(url);
        await new Promise((resolve, reject) => {
            socket.addEventListener("open", resolve, { once: true });
            socket.addEventListener("error", reject, { once: true });
        });
        return new Browser(new Connection(socket), child);
    },
};

export type { Browser };
