import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { configDefaults, defineConfig } from "vitest/config";
import { lottieLocalWasmPlugin } from "./vite/lottiePlugin";
import { widgetCorePlugin, widgetPageStyleFile, widgetPreambleFile } from "./vite/widgetCorePlugin";
import { artifactViewerSandbox } from "./src/pages/artifacts/artifactViewerConnect";
import { testDepthBrowsers, testDepthRead } from "happy-desktop-gym/test-depth";

/*
 * Widgets on the Blueprint need what the server serves by hash: the preamble
 * their scripts run after and the base styles of their pages, both beside the
 * widget core's sources, and the example page. All are served, never bundled,
 * at the server's own addresses, so pages read them as the app does.
 */
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const widgetExample = (name: string) =>
    readFileSync(resolve(import.meta.dirname, "dev/widgetExamples", name));
const widgetPreamble = readFileSync(widgetPreambleFile);
const widgetPageStyle = readFileSync(widgetPageStyleFile);
const widgetFlightPage = Buffer.from(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n${widgetExample(
        "flight.html",
    )
        .toString("utf8")
        .replaceAll(
            "{{flight.webp}}",
            `data:image/webp;base64,${widgetExample("flight.webp").toString("base64")}`,
        )}`,
);
const widgetFiles = new Map([
    [`/preambles/${sha256(widgetPreamble)}`, { bytes: widgetPreamble, type: "text/plain" }],
    [`/page-styles/${sha256(widgetPageStyle)}`, { bytes: widgetPageStyle, type: "text/css" }],
    ["/flight/media/0", { bytes: widgetFlightPage, type: "text/html" }],
    ["/flight-titled/media/0", { bytes: widgetFlightPage, type: "text/html" }],
]);

const depth = testDepthRead(process.env.HAPPY_TEST_DEPTH);
const browsers = testDepthBrowsers(depth);
const testExclude = [...configDefaults.exclude, "eslint/**"];
/* Playwright launches Chromium with `--hide-scrollbars`, so in the suite a
 * native bar takes no room, while in the app it takes its lane. Geometry that
 * depends on that lane is proven in files named `*.scrollbars.test.tsx`, which
 * run only in a Chromium that draws its bars as the app does. */
const scrollbarTests = "src/**/*.scrollbars.test.tsx";
const contextOptions = {
    deviceScaleFactor: 2,
    /* Must be >= the tester viewport below: when the browser
     * window is smaller, vitest CSS-scales the tester iframe
     * and element captures come out at a fraction of true 2x. */
    viewport: {
        height: 1660,
        width: 1660,
    },
};

export default defineConfig({
    define: {
        "import.meta.env.HAPPY_TEST_DEPTH": JSON.stringify(depth),
        "import.meta.env.HAPPY_WIDGET_PREAMBLE": JSON.stringify(sha256(widgetPreamble)),
        "import.meta.env.HAPPY_WIDGET_PAGE_STYLE": JSON.stringify(sha256(widgetPageStyle)),
        "import.meta.env.HAPPY_WIDGET_FLIGHT_PAGE": JSON.stringify(sha256(widgetFlightPage)),
    },
    plugins: [
        tailwindcss(),
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        lottieLocalWasmPlugin(),
        widgetCorePlugin(),
        {
            name: "pending-test-image",
            apply: (_config, { mode }) => mode === "test",
            configureServer(server) {
                // The pending-image fixture needs a real, unfinished request even offline.
                server.middlewares.use("/__tests__/pending.jpg", (_request, response) => {
                    response.setHeader("Content-Type", "image/jpeg");
                    response.flushHeaders();
                });
            },
        },
        {
            // Standalone Blueprint has no Cluster API. Serve entity icons as
            // its `…/avatar` and `/v0/entity-icons` routes do: `theme=dark`
            // answers with the dark-tone rendition (`<dir>-dark/`) where one is
            // on disk, and the light one otherwise, as the server does for a
            // picture; `size` is ignored.
            name: "blueprint-entity-icons",
            apply: "serve",
            configureServer(server) {
                server.middlewares.use("/__entity-icons", (request, response, next) => {
                    const url = new URL(request.url ?? "/", "http://blueprint");
                    const path = decodeURIComponent(url.pathname).replace(/^\/+/u, "");
                    if (path.includes("..") || !path.endsWith(".png")) return next();
                    const slash = path.lastIndexOf("/");
                    const dark = `${path.slice(0, slash)}-dark${path.slice(slash)}`;
                    const assets = resolve(import.meta.dirname, "dev/assets");
                    const file =
                        url.searchParams.get("theme") === "dark" &&
                        existsSync(resolve(assets, dark))
                            ? resolve(assets, dark)
                            : resolve(assets, path);
                    if (!existsSync(file)) return next();
                    response.setHeader("Content-Type", "image/png");
                    response.end(readFileSync(file));
                });
            },
        },
        {
            name: "blueprint-widget-files",
            apply: "serve",
            configureServer(server) {
                server.middlewares.use("/v0/widgets", (request, response) => {
                    const path = new URL(request.url ?? "/", "http://blueprint").pathname;
                    const file = widgetFiles.get(path);
                    if (!file) {
                        response.statusCode = 404;
                        response.end();
                        return;
                    }
                    response.setHeader("Content-Type", `${file.type}; charset=utf-8`);
                    response.end(file.bytes);
                });
            },
        },
        {
            // Standalone Blueprint has no Cluster API. Mirror the public,
            // data-free viewer handshake so specimens use the real renderer.
            name: "blueprint-artifact-viewer",
            apply: "serve",
            configureServer(server) {
                server.middlewares.use("/v0/artifact-viewer", (_request, response) => {
                    response.setHeader("Content-Type", "text/html; charset=utf-8");
                    response.setHeader(
                        "Content-Security-Policy",
                        `sandbox ${artifactViewerSandbox}`,
                    );
                    response.setHeader("Referrer-Policy", "no-referrer");
                    response.end(`<!doctype html><script>
                        if (window.origin === "null" && parent !== window) {
                            const {port1, port2} = new MessageChannel();
                            port1.onmessage = ({data}) => {
                                port1.onmessage = null;
                                if (typeof data !== "string") return port1.close();
                                const script = document.createElement("script");
                                script.port = port1;
                                script.textContent = data;
                                document.head.append(script);
                            };
                            parent.postMessage(location.hash, "*", [port2]);
                        }
                    </script>`);
                });
            },
        },
    ],
    build: {
        lib: {
            entry: resolve(import.meta.dirname, "src/index.ts"),
            formats: ["es"],
            fileName: "index",
        },
        rollupOptions: {
            external: ["react", "react-dom", "react/jsx-runtime"],
        },
    },
    test: {
        setupFiles: ["./src/testing/browserSetup.ts"],
        exclude: testExclude,
        // Optical tests take several black/white Retina captures per fixture.
        // Several browsers run concurrently, so the 15s Vitest default is too
        // tight under ordinary desktop contention even when every assertion
        // is healthy.
        testTimeout: 30_000,
        /* The selected engines run as parallel projects, and Vitest sizes
         * each project's browser pool on its own at min(12, cpus - 1). That is 36
         * concurrent tabs on a 16-core machine, every one a real browser painting a
         * 1660² surface at 2x — roughly 20 GB resident and far more runnable threads
         * than cores. The result is not a uniformly slower suite but a starved one:
         * measured against this file's own timeout, the slowest optical test stretched
         * from 6.2s to 48.1s, so whichever test lost the scheduler that run either blew
         * the timeout or lost an ordinary render race, and a different one failed every
         * time. Size each pool so all engines together ask for about three
         * quarters of the machine, and keep Vitest's own ceiling of 12 per pool: past
         * that the single node process driving all three chokes, which is what the cap
         * in its source is for. Bounding it this way is also strictly faster in wall
         * clock (61.6s against 89.6s), so developers and release validation share one
         * setting. Cheap and full divide the same budget across their engine count. */
        maxWorkers: Math.max(
            1,
            Math.min(12, Math.round((availableParallelism() * 0.75) / browsers.length)),
        ),
        browser: {
            /* Lets a test read its component as a reader who asked for reduced
             * motion does; the page goes back to no preference when it is done. */
            commands: {
                reducedMotionEmulate: async ({ page }, reduce: boolean) => {
                    await page.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
                },
            },
            enabled: true,
            headless: true,
            instances: [
                ...browsers.map((browser) => ({
                    browser,
                    exclude: [...testExclude, scrollbarTests],
                })),
                {
                    browser: "chromium",
                    name: "chromium-scrollbars",
                    include: [scrollbarTests],
                    provider: playwright({
                        launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
                        contextOptions,
                    }),
                },
            ],
            provider: playwright({ contextOptions }),
            ui: false,
            /* Element captures clip to the viewport; keep it larger than any
             * test surface so screenshots and pixel measurements never truncate. */
            viewport: {
                height: 1600,
                width: 1600,
            },
        },
    },
});
