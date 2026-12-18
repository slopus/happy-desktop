import { resolve } from "node:path";
import { createServer, type Plugin } from "vite";
import { previewBuild } from "../src/core/previewInput";
import { cliRead, packageRoot } from "./request";

/**
 * `dev`: the preview page, live. It reads the same arguments as `shot`, and
 * reloads whenever one of the files they name changes. An invalid theme shows
 * its problems in Vite's error overlay until it is fixed.
 */
const argv = process.argv.slice(2);
const first = cliRead(argv);
if (first.problems.length > 0 && first.files.length === 0) {
    for (const problem of first.problems) console.error(problem);
    process.exit(1);
}

function previewInputLive(): Plugin {
    const id = "virtual:theme-preview-input";
    const resolved = `\0${id}`;
    return {
        name: "theme-preview-input-live",
        enforce: "pre",
        resolveId: (source) => (source === id ? resolved : undefined),
        load(loaded) {
            if (loaded !== resolved) return undefined;
            const cli = cliRead(argv);
            const build = cli.problems.length === 0 ? previewBuild(cli.request) : undefined;
            const problems = build ? (build.ok ? [] : build.problems) : cli.problems;
            if (problems.length > 0)
                throw new Error(`Invalid theme input:\n${problems.join("\n")}`);
            return `export default ${JSON.stringify(build!.ok ? build!.input : null)};`;
        },
        configureServer(server) {
            server.watcher.add(first.files);
            server.watcher.on("change", (path) => {
                if (!first.files.includes(resolve(path))) return;
                const module = server.moduleGraph.getModuleById(resolved);
                if (module) server.moduleGraph.invalidateModule(module);
                server.ws.send({ type: "full-reload" });
            });
        },
    };
}

const server = await createServer({
    configFile: resolve(packageRoot, "vite.config.ts"),
    plugins: [previewInputLive()],
    server: { host: "127.0.0.1", port: first.port ?? 5199, strictPort: false },
});
await server.listen();
server.printUrls();
console.log(`Watching ${first.files.length} file(s); edit one and the page reloads.`);
