import { resolve } from "node:path";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const uiSource = resolve(import.meta.dirname, "../happy-desktop-ui/src");

/**
 * The preview page. `build` writes one self-contained HTML file: every script,
 * stylesheet, font and image inlined, so `shot` can open it from disk and a
 * person can keep it anywhere.
 */
export default defineConfig({
    root: import.meta.dirname,
    base: "./",
    plugins: [
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        previewInputDefault(),
        singleFile(),
    ],
    resolve: {
        // Import the components one by one instead of the package's index, which
        // pulls in every renderer the app has (3D, documents, diagrams).
        alias: [{ find: /^happy-desktop-ui\/src\//u, replacement: `${uiSource}/` }],
    },
    build: {
        outDir: "dist",
        emptyOutDir: true,
        assetsInlineLimit: () => true,
        cssCodeSplit: false,
        modulePreload: false,
        chunkSizeWarningLimit: 100_000,
        rolldownOptions: { output: { codeSplitting: false } },
    },
    worker: { format: "es" },
});

/** The input the page renders when the CLI gives none: `dev` replaces it. */
function previewInputDefault(): Plugin {
    const id = "virtual:theme-preview-input";
    return {
        name: "theme-preview-input-default",
        resolveId: (source) => (source === id ? `\0${id}` : undefined),
        load: (loaded) => (loaded === `\0${id}` ? "export default null;" : undefined),
    };
}

/**
 * Inlines the bundle's scripts and stylesheets into `index.html`, and its
 * workers as data URLs. A worker over 2 MB (the CAD viewer's) is dropped: no
 * preview screen opens it.
 */
function singleFile(): Plugin {
    return {
        name: "theme-preview-single-file",
        apply: "build",
        enforce: "post",
        generateBundle(_options, bundle) {
            const html = Object.values(bundle).find((file) => file.fileName === "index.html");
            if (!html || html.type !== "asset") return;
            let page = String(html.source);
            const workers: [string, Buffer][] = [];
            for (const [name, file] of Object.entries(bundle)) {
                if (file.type === "asset" && file.fileName.endsWith(".js")) {
                    workers.push([file.fileName.split("/").at(-1)!, Buffer.from(file.source)]);
                    delete bundle[name];
                    continue;
                }
                if (file.type === "chunk" && file.isEntry) {
                    // With code splitting off Vite leaves its preload marker unfilled;
                    // there is nothing to preload, so it is no list at all.
                    const code = file.code
                        .replaceAll("__VITE_PRELOAD__", "void 0")
                        .replaceAll("</script", "<\\/script");
                    page = page.replace(
                        new RegExp(
                            `<script type="module"[^>]*src="[^"]*${escape(file.fileName)}"[^>]*></script>`,
                            "u",
                        ),
                        () => `<script type="module">${code}</script>`,
                    );
                    delete bundle[name];
                } else if (file.type === "asset" && file.fileName.endsWith(".css")) {
                    page = page.replace(
                        new RegExp(
                            `<link rel="stylesheet"[^>]*href="[^"]*${escape(file.fileName)}"[^>]*>`,
                            "u",
                        ),
                        () => `<style>${String(file.source)}</style>`,
                    );
                    delete bundle[name];
                }
            }
            for (const [fileName, source] of workers)
                if (source.length <= 2 * 1024 * 1024)
                    page = page.replaceAll(
                        `\`${fileName}\``,
                        `\`data:text/javascript;base64,${source.toString("base64")}\``,
                    );
            html.source = page;
        },
    };
}

function escape(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}
