import "../../scripts/test-scratch.mjs";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        conditions: ["browser"],
    },
});
