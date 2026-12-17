/*
 * Temporary: screenshots the Window caption Blueprint page in real Windows
 * windows, for choosing how the caption buttons look. Removed with its workflow.
 *
 *   electron harness.cjs <blueprint-dist> <out-dir> <scale>
 *
 * Each screen fills a real window. "today" screens get Electron's native
 * caption overlay, as the app has now; the others draw their own buttons. The
 * desktop is captured, so the window frame and native buttons are real pixels.
 * The OS cursor is moved with SetCursorPos for hover states.
 */
const { app, BrowserWindow, desktopCapturer, nativeTheme, screen } = require("electron");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const [dist, out, scaleArg] = process.argv.slice(-3);
const scale = Number(scaleArg);
app.commandLine.appendSwitch("force-device-scale-factor", String(scale));

const palette = {
    light: { header: "#ffffff", symbol: "#18171c", background: "#f5f5f5" },
    dark: { header: "#212121", symbol: "#ffffff", background: "#1e1e1e" },
};
const layouts = ["split", "main", "folded", "settings"];
const choices = ["today", "native", "compact", "house"];

const jobs = [];
if (scale === 1) {
    for (const layout of layouts)
        for (const choice of choices) jobs.push({ layout, choice, theme: "dark", hover: [null] });
    for (const choice of choices)
        jobs.push({ layout: "split", choice, theme: "light", hover: [null, "close"] });
    for (const choice of choices)
        jobs.push({
            layout: "split",
            choice,
            theme: "dark",
            hover: ["minimize", "maximize", "close"],
            only: true,
        });
} else {
    for (const theme of ["dark", "light"])
        for (const layout of ["split", "main"])
            for (const choice of choices)
                jobs.push({ layout, choice, theme, hover: [null, "minimize", "close"] });
}

const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".wasm": "application/wasm",
};

function serve() {
    const server = http.createServer((request, response) => {
        const url = new URL(request.url, "http://x");
        let file = path.join(dist, decodeURIComponent(url.pathname));
        if (!file.startsWith(path.resolve(dist))) file = path.join(dist, "index.html");
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory())
            file = path.join(dist, "index.html");
        response.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
        fs.createReadStream(file).pipe(response);
    });
    return new Promise((resolve) =>
        server.listen(0, "127.0.0.1", () => resolve(server.address().port)),
    );
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cursorTo(x, y) {
    execFileSync("powershell.exe", [
        "-NoProfile",
        "-Command",
        `Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);'; [W.U]::SetCursorPos(${Math.round(x)}, ${Math.round(y)}) | Out-Null`,
    ]);
}

async function capture(window, file, region) {
    const display = screen.getPrimaryDisplay();
    const physical = {
        width: Math.round(display.size.width * display.scaleFactor),
        height: Math.round(display.size.height * display.scaleFactor),
    };
    const [source] = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: physical,
    });
    const image = source.thumbnail;
    const size = image.getSize();
    const bounds = window.getBounds();
    const factor = size.width / display.size.width;
    // 12 DIP of desktop around the window, so its frame and shadow show.
    const margin = 12;
    const area = region ?? {
        x: bounds.x - margin,
        y: bounds.y - margin,
        width: bounds.width + margin * 2,
        height: bounds.height + margin * 2,
    };
    const rect = {
        x: Math.max(0, Math.round(area.x * factor)),
        y: Math.max(0, Math.round(area.y * factor)),
        width: Math.round(area.width * factor),
        height: Math.round(area.height * factor),
    };
    rect.width = Math.min(rect.width, size.width - rect.x);
    rect.height = Math.min(rect.height, size.height - rect.y);
    fs.writeFileSync(file, image.crop(rect).toPNG());
    console.log(file, JSON.stringify(rect));
}

async function run() {
    await app.whenReady();
    const port = await serve();
    fs.mkdirSync(out, { recursive: true });
    const display = screen.getPrimaryDisplay();
    console.log("display", JSON.stringify(display.size), display.scaleFactor);
    const size = scale === 1 ? { width: 1280, height: 792 } : { width: 900, height: 500 };
    for (const job of jobs) {
        nativeTheme.themeSource = job.theme;
        const colors = palette[job.theme];
        const window = new BrowserWindow({
            x: 24,
            y: 24,
            ...size,
            backgroundColor: colors.background,
            titleBarStyle: "hidden",
            ...(job.choice === "today"
                ? {
                      titleBarOverlay: {
                          height: 40,
                          color: colors.header,
                          symbolColor: colors.symbol,
                      },
                  }
                : {}),
            show: true,
        });
        const name = `${job.layout}-${job.choice}`;
        await window.loadURL(`http://127.0.0.1:${port}/#window-caption`);
        // Fill the window with the one screen, as the app would.
        await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
            const started = Date.now();
            const tick = () => {
                const screen = document.querySelector('[data-screen="${name}"]');
                if (!screen) {
                    if (Date.now() - started > 120000) reject(new Error("no screen ${name}"));
                    else setTimeout(tick, 200);
                    return;
                }
                // Out of the workbench, whose boxes would hold a fixed box in place.
                document.body.append(screen);
                document.getElementById("root").style.display = "none";
                const style = document.createElement("style");
                style.textContent = \`
                    html, body { overflow: hidden !important; }
                    [data-screen="${name}"] {
                        position: fixed !important; inset: 0 !important;
                        width: 100vw !important; height: 100vh !important;
                        min-width: 0 !important; min-height: 0 !important;
                        z-index: 2147483646 !important; margin: 0 !important;
                        border: 0 !important; border-radius: 0 !important;
                        box-shadow: none !important; transform: none !important;
                    }\`;
                document.head.append(style);
                document.fonts.ready.then(() => setTimeout(resolve, 1200));
            };
            tick();
        })`);
        window.focus();
        await delay(800);
        const content = window.getContentBounds();
        for (const hover of job.hover) {
            if (job.only && hover === null) continue;
            let point = { x: 4, y: display.size.height - 4 };
            if (hover !== null) {
                if (job.choice === "today") {
                    // Electron's overlay: three buttons at the window's top-right, close last.
                    const index = { minimize: 2, maximize: 1, close: 0 }[hover];
                    point = { x: content.x + content.width - 23 - 46 * index, y: content.y + 20 };
                } else {
                    const box = await window.webContents.executeJavaScript(
                        `(() => { const r = document.querySelector('body > [data-screen] .happy-window-caption [data-button="${hover}"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
                    );
                    point = { x: content.x + box.x, y: content.y + box.y };
                }
            }
            cursorTo(point.x * display.scaleFactor, point.y * display.scaleFactor);
            await delay(700);
            const suffix = `${job.theme}${hover ? `-hover-${hover}` : ""}`;
            if (scale === 1) {
                await capture(window, path.join(out, `${name}-${suffix}.png`));
            } else {
                // The window's top-right corner, 420 × 120 DIP.
                const bounds = window.getBounds();
                await capture(window, path.join(out, `${name}-${suffix}@2x.png`), {
                    x: bounds.x + bounds.width - 420 + 12,
                    y: bounds.y - 12,
                    width: 420,
                    height: 120,
                });
            }
        }
        window.destroy();
        await delay(300);
    }
    app.quit();
}

run().catch((error) => {
    console.error(error);
    app.exit(1);
});
