import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { lottieLocalWasmPlugin } from "happy-desktop-ui/vite";
import { widgetCorePlugin } from "happy-desktop-ui/vite/widget-core";
import { browserLocalHappyAgentPlugin } from "./sources/main/browserDevServer";
import { cloudWebOriginsRead } from "./sources/renderer/cloudWebOrigins";

const require = createRequire(import.meta.url);
const packageJson = require("./package.json") as { readonly version: string };
const unavailableReactDevtoolsCore = fileURLToPath(
    new URL("./sources/renderer/reactDevtoolsCoreUnavailable.ts", import.meta.url),
);
const profileBuild = process.env.HAPPY_DESKTOP_PROFILE === "1";
const localWebSite = process.env.HAPPY_LOCAL_WEB_SITE === "1";
// The cloud web app: one Happy Cloud server's client, served from that server's origin.
const cloudWeb = process.env.HAPPY_TARGET === "cloud-web";
const localWebBuild = localWebSite
    ? {
          buildId: process.env.HAPPY_LOCAL_WEB_BUILD_ID ?? "development",
          version: process.env.RELEASE_VERSION ?? packageJson.version,
      }
    : undefined;

function localWebVersionPlugin(build: NonNullable<typeof localWebBuild>): Plugin {
    return {
        name: "happy-local-web-version",
        generateBundle() {
            this.emitFile({
                fileName: "local-web-version.json",
                source: `${JSON.stringify(build)}\n`,
                type: "asset",
            });
        },
    };
}

function profilerEntryPlugin(enabled: boolean): Plugin {
    return {
        name: "happy-profile-entry",
        transformIndexHtml: {
            order: "pre",
            handler(html) {
                if (!enabled) return html;
                const normalEntry = /\/sources\/renderer\/renderer\.tsx(?:\?[^"]*)?/u;
                if (!normalEntry.test(html))
                    throw new Error("Happy renderer entry was not found in index.html.");
                return html.replace(normalEntry, "/sources/renderer/profileEntry.ts");
            },
        },
    };
}

/**
 * The hosted Nightly renderer is an HTTPS document that reaches the daemon at
 * `http://happy-agent`, which the shell marks as a secure origin. Chromium
 * still announces every image, video and audio element on that origin as
 * "Mixed Content ... automatically upgraded to HTTPS", although it then leaves
 * a secure origin's URL alone. With
 * `upgrade-insecure-requests` in the page's own policy that announcement is
 * never made: secure origins (happy-agent, localhost) stay on HTTP as before,
 * and any other `http:` request is upgraded quietly. Only that build gets it:
 * the bundled renderer is a `file:` document with no such warning, and a
 * development page may be served over plain HTTP, where upgrading its own
 * scripts would leave it blank.
 */
function httpsDocumentPolicyPlugin(enabled: boolean): Plugin {
    return {
        name: "happy-https-document-policy",
        transformIndexHtml(html) {
            if (!enabled) return html;
            const policy = /(http-equiv="Content-Security-Policy"\s+content="[^"]+)"/u;
            if (!policy.test(html))
                throw new Error("Happy renderer Content-Security-Policy was not found.");
            return html.replace(policy, '$1; upgrade-insecure-requests"');
        },
    };
}

/**
 * The cloud web app names its tab after its server and puts back the server's
 * picture before the app loads. The script is a file of its own because the
 * edge's CSP refuses inline scripts.
 */
function cloudWebHeadPlugin(): Plugin {
    return {
        name: "happy-cloud-web-head",
        transformIndexHtml: () => [
            { tag: "script", attrs: { src: "/cloud-web-head.js" }, injectTo: "head" },
        ],
    };
}

export default defineConfig({
    base: localWebSite || cloudWeb ? "/" : "./",
    // The profile entry must own the React DevTools hook before React DOM is
    // evaluated. Vite's normal Fast Refresh preamble installs a placeholder
    // hook first, so profile development deliberately disables HMR (the
    // optimized profile build has no preamble either). This keeps the hook
    // ownership boundary explicit instead of silently replacing a refresh
    // runtime or reporting attribution that never attached.
    ...(profileBuild ? { server: { hmr: false } } : {}),
    define: {
        __HAPPY_ALLOW_SOURCE_AGENT__: JSON.stringify(process.env.HAPPY_ALLOW_SOURCE_AGENT === "1"),
        __HAPPY_DESKTOP_PROFILE__: JSON.stringify(profileBuild),
        __HAPPY_CLOUD_WEB__: JSON.stringify(cloudWeb),
        // The accounts origin and picker the cloud web app leaves for:
        // production's unless a local build names its own hosts.
        __HAPPY_CLOUD_WEB_ORIGINS__: JSON.stringify(cloudWebOriginsRead(process.env)),
        __HAPPY_LOCAL_WEB_BUILD_ID__: JSON.stringify(localWebBuild?.buildId ?? null),
        __HAPPY_LOCAL_WEB_VERSION__: JSON.stringify(localWebBuild?.version ?? null),
        // The version this renderer was built as, which is what analytics
        // reports: a hosted Nightly renderer can be newer than its shell.
        __HAPPY_RENDERER_VERSION__: JSON.stringify(
            localWebBuild?.version ?? process.env.RELEASE_VERSION ?? packageJson.version,
        ),
        // PostHog's public project key, supplied by the release build the way
        // the phone receives EXPO_PUBLIC_POSTHOG_API_KEY. Unset sends nothing.
        // Only the builds release workflows publish set it; a profile build,
        // which only gyms and diagnostics run, never carries it.
        __HAPPY_POSTHOG_API_KEY__: JSON.stringify(
            (!profileBuild && process.env.HAPPY_POSTHOG_API_KEY) || null,
        ),
        // A local capture endpoint in place of PostHog, for checking what is
        // sent. Set, it also lets a development window send there.
        __HAPPY_POSTHOG_HOST__: JSON.stringify(process.env.HAPPY_POSTHOG_HOST || null),
    },
    plugins: [
        // The Happy Agent terminal protocol (@slopus/ghostty-web) decodes compressed wire
        // frames with node:zlib and node Buffer; these polyfills make them real in
        // the browser instead of empty externals that would throw at runtime.
        nodePolyfills({
            include: ["buffer", "zlib", "crypto", "stream", "util"],
            globals: { Buffer: true },
        }),
        tailwindcss(),
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        profilerEntryPlugin(profileBuild),
        httpsDocumentPolicyPlugin(localWebSite),
        ...(cloudWeb ? [cloudWebHeadPlugin()] : []),
        // Happy-ui's empty-state marks are drawn by a WASM Lottie renderer that
        // ships hardcoded CDN URLs for its binary. This cuts them out so the
        // renderer can only ever load the copy bundled here.
        lottieLocalWasmPlugin(),
        widgetCorePlugin(),
        browserLocalHappyAgentPlugin(),
        ...(localWebBuild ? [localWebVersionPlugin(localWebBuild)] : []),
    ],
    resolve: {
        alias: [
            ...(profileBuild
                ? [
                      // React's profiling renderer is a production-shaped build with
                      // the Performance Tracks instrumentation retained. This alias is
                      // renderer-only and never changes the ordinary app build.
                      { find: "react-dom/client", replacement: "react-dom/profiling" },
                  ]
                : []),
            ...(!profileBuild
                ? [
                      // Keep the normal renderer's startup graph free of the profiler
                      // backend. The profile flavor resolves this import to the exact
                      // pinned OSS package above instead.
                      {
                          find: "react-devtools-core",
                          replacement: unavailableReactDevtoolsCore,
                      },
                  ]
                : []),
        ],
    },
    build: {
        outDir: "dist/renderer",
        // Keep source locations available for raw profile traces, and for the
        // hosted Nightly renderer so its DevTools can map minified frames back
        // to the original sources. The bundled stable renderer ships no maps.
        sourcemap: profileBuild || localWebSite,
        // Keep function/class names only in the explicit profile flavor. The
        // optimized profile remains minified, but this small bundler overhead
        // preserves React component attribution; normal builds stay untouched.
        ...(profileBuild
            ? {
                  rolldownOptions: {
                      output: {
                          keepNames: true,
                      },
                  },
              }
            : {}),
    },
});
