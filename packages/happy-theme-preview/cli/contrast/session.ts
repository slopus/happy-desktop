import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { chromium, type Browser } from "playwright";
import type { CollectedElement } from "../../src/app/contrastCollect";
import type { PanelId, PreviewInput } from "../../src/core/previewInput";
import { pageEnsure, pagePath } from "../build";
import { packageRoot } from "../request";

/** One screen of one platform, alone at its device's size, as `contrast` renders it. */
export type ScreenTarget = {
    readonly platform: "desktop" | "ios" | "android";
    readonly screen: string;
    readonly width: number;
    readonly height: number;
    readonly scale: number;
    /** The screen's root on the page: what is photographed and what rects are measured from. */
    readonly root: string;
};

/** The platforms the audit covers: the preview's panels. */
export type ContrastPlatform = PanelId;

/** Every screen of every panel, at the references' sizes and densities. */
export const SCREENS: readonly ScreenTarget[] = [
    {
        platform: "desktop",
        screen: "window",
        width: 1200,
        height: 940,
        scale: 2,
        root: ".desktop-window",
    },
    ...["home", "chat", "channel", "appearance"].map((screen) => ({
        platform: "ios" as const,
        screen,
        width: 402,
        height: 874,
        scale: 3,
        root: ".ios",
    })),
    ...["home", "conversation", "channel", "appearance"].map((screen) => ({
        platform: "android" as const,
        screen,
        width: 411,
        height: 891,
        scale: 3,
        root: ".a-screen",
    })),
];

export type ScreenCapture = {
    readonly elements: CollectedElement[];
    /** The screen as drawn. */
    readonly shown: Buffer;
    /** The same screen with every text and icon hidden: what each one sits on. */
    readonly ground: Buffer;
};

/** The preview page served on loopback and one headless Chromium, shared by every render. */
export type RenderSession = {
    capture(input: PreviewInput, target: ScreenTarget): Promise<ScreenCapture>;
    /** Draws numbered outlines over a PNG, as the page would at `scale`. */
    annotate(png: Buffer, scale: number, marks: readonly AnnotationMark[]): Promise<Buffer>;
    /** Renders the preview frame (`shot`), with what the page needs injected first. */
    frame(
        input: PreviewInput,
        extra: Record<string, unknown>,
        scale: number,
        out: string,
    ): Promise<string[]>;
    close(): Promise<void>;
};

export type AnnotationMark = {
    readonly number: number;
    /** CSS pixels of the screen. */
    readonly box: {
        readonly x: number;
        readonly y: number;
        readonly w: number;
        readonly h: number;
    };
    /** `theme`: this theme's failure; `base`: the base defaults' own. */
    readonly tone: "theme" | "base";
};

export async function renderSession(): Promise<RenderSession> {
    await pageEnsure();
    const page = readFileSync(pagePath);
    const server: Server = createServer((_request, response) => {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(page);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const port = (server.address() as AddressInfo).port;
    // The browser's scratch lives on disk under the workspace's .context, never /tmp.
    const scratch = resolve(packageRoot, `../../.context/theme-contrast-run-${process.pid}`);
    mkdirSync(scratch, { recursive: true });
    let browser: Browser;
    try {
        browser = await chromium.launch({
            // Unhinted glyphs at fractional advances, as `compare` renders them.
            args: ["--font-render-hinting=none"],
            env: { ...process.env, TMPDIR: scratch, TEMP: scratch, TMP: scratch },
        });
    } catch (error) {
        server.close();
        rmSync(scratch, { recursive: true, force: true });
        throw error;
    }

    const open = async (
        width: number,
        height: number,
        scale: number,
        globals: Record<string, unknown>,
    ) => {
        const context = await browser.newContext({
            deviceScaleFactor: scale,
            viewport: { width, height },
            colorScheme: "light",
        });
        const tab = await context.newPage();
        const errors: string[] = [];
        tab.on("pageerror", (error) => errors.push(error.message));
        tab.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
        });
        await tab.addInitScript((values: Record<string, unknown>) => {
            for (const [key, value] of Object.entries(values))
                (window as unknown as Record<string, unknown>)[key] = value;
        }, globals);
        await tab.goto(`http://127.0.0.1:${port}/`);
        await tab.waitForSelector("html[data-preview-ready]", {
            state: "attached",
            timeout: 60_000,
        });
        return { context, tab, errors };
    };

    return {
        async capture(input, target) {
            const { context, tab, errors } = await open(target.width, target.height, target.scale, {
                __HAPPY_THEME_PREVIEW__: input,
                __HAPPY_THEME_COMPARE__: { platform: target.platform, screen: target.screen },
            });
            try {
                if (target.platform === "desktop") {
                    // Code highlighting arrives a moment after the first paint.
                    await tab.waitForLoadState("networkidle");
                    await tab.waitForTimeout(800);
                }
                if (errors.length > 0)
                    throw new Error(`${target.platform} ${target.screen}: ${errors.join("\n")}`);
                const root = tab.locator(target.root).first();
                const elements = await tab.evaluate(
                    (selector) => window.__HAPPY_CONTRAST__!.collect(selector),
                    target.root,
                );
                const shot = () => root.screenshot({ animations: "disabled", caret: "hide" });
                const shown = await shot();
                await tab.evaluate(() => window.__HAPPY_CONTRAST__!.inkHide(true));
                const ground = await shot();
                return { elements, shown, ground };
            } finally {
                await context.close();
            }
        },

        async annotate(png, scale, marks) {
            const context = await browser.newContext({ deviceScaleFactor: 1 });
            try {
                const tab = await context.newPage();
                const size = await tab.evaluate(
                    async (source) => {
                        const image = new Image();
                        image.src = source;
                        await image.decode();
                        return { width: image.naturalWidth, height: image.naturalHeight };
                    },
                    `data:image/png;base64,${png.toString("base64")}`,
                );
                await tab.setViewportSize(size);
                const boxes = marks
                    .map((mark) => {
                        const color = mark.tone === "theme" ? "#ff2d55" : "#8e8e93";
                        const style = mark.tone === "theme" ? "solid" : "dashed";
                        const x = mark.box.x * scale - 3;
                        const y = mark.box.y * scale - 3;
                        const w = mark.box.w * scale + 6;
                        const h = mark.box.h * scale + 6;
                        const font = Math.max(14, Math.round(9 * scale));
                        return (
                            `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;` +
                            `box-sizing:border-box;border:${Math.max(2, scale)}px ${style} ${color};border-radius:4px"></div>` +
                            `<div style="position:absolute;left:${x}px;top:${Math.max(0, y - font - 6)}px;` +
                            `background:${color};color:#fff;font:700 ${font}px/1.2 system-ui,sans-serif;` +
                            `padding:1px 5px;border-radius:4px">${mark.number}</div>`
                        );
                    })
                    .join("");
                await tab.setContent(
                    `<html><body style="margin:0"><div style="position:relative;width:${size.width}px;height:${size.height}px">` +
                        `<img src="data:image/png;base64,${png.toString("base64")}" style="display:block">${boxes}</div></body></html>`,
                );
                await tab.waitForLoadState("load");
                return await tab.screenshot({ fullPage: true });
            } finally {
                await context.close();
            }
        },

        async frame(input, extra, scale, out) {
            const { context, tab, errors } = await open(2100, 1000, scale, {
                __HAPPY_THEME_PREVIEW__: input,
                ...extra,
            });
            try {
                if ((await tab.locator("[data-preview-frame]").count()) === 0)
                    throw new Error(`The preview page did not render:\n${errors.join("\n")}`);
                await tab.waitForLoadState("networkidle");
                await tab.waitForTimeout(800);
                await tab
                    .locator("[data-preview-frame]")
                    .screenshot({ path: out, animations: "disabled" });
                return errors;
            } finally {
                await context.close();
            }
        },

        async close() {
            await browser.close();
            server.close();
            rmSync(scratch, { recursive: true, force: true });
        },
    };
}
