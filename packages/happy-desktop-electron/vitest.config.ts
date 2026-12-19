import "../../scripts/test-scratch.mjs";
import { defineConfig } from "vitest/config";

// Main-process tests must use Node, without the renderer Vite process polyfill.
// Renderer modules read the build-time version vite.config.ts defines.
export default defineConfig({
    define: { __HAPPY_RENDERER_VERSION__: JSON.stringify("0.0.0-test") },
    test: { environment: "node" },
});
