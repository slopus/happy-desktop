import { cp, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build, normalizePath, type Plugin } from "vite";

/** Build the native test entry points beside private copies of the selected
 * renderer and preload. Only the local daemon client's two Node imports are
 * substituted. Electron's normal dist, assets and package stay untouched. */
export async function agentTestBuild(main: string) {
    const dist = dirname(main);
    const root = dirname(dist);
    const outDir = await mkdtemp(join(tmpdir(), "gym-build-"));
    await Promise.all([
        ...["renderer", "assets", "artifact-code", "preload.cjs"].map((name) =>
            cp(join(dist, name), join(outDir, name), { recursive: true }),
        ),
        writeFile(join(outDir, "package.json"), JSON.stringify({ type: "module" })),
        symlink(join(root, "node_modules"), join(outDir, "node_modules"), "junction"),
    ]);
    await build({
        configFile: join(root, "vite.main.config.ts"),
        root,
        logLevel: "error",
        build: { outDir, emptyOutDir: false },
        plugins: [agentTestTransport(root)],
    });
    return join(outDir, "main.js");
}

/** Limit the substitution to the client inside a test build. */
export function agentTestTransport(root: string): Plugin {
    const client = normalizePath(resolve(root, "sources/main/happyAgentDaemonClient.ts"));
    const adapter = resolve(import.meta.dirname, "agentTcp.ts");
    const resolved = new Set<string>();
    return {
        name: "gym-agent-tcp",
        enforce: "pre",
        resolveId(source, importer) {
            if (
                importer &&
                normalizePath(importer) === client &&
                (source === "node:http" || source === "node:net")
            ) {
                resolved.add(source);
                return adapter;
            }
        },
        generateBundle() {
            if (resolved.size !== 2)
                throw new Error("The gym TCP adapter was not linked into the daemon client");
        },
    };
}

/** Instantiate the same authenticated client through a browser host's
 * injectable connector, with the TCP adapter private to this test bundle. */
export async function agentTestClientBuild(root: string) {
    const outDir = await mkdtemp(join(tmpdir(), "gym-client-"));
    await symlink(join(root, "node_modules"), join(outDir, "node_modules"), "junction");
    await build({
        configFile: false,
        root,
        logLevel: "error",
        publicDir: false,
        build: {
            ssr: true,
            outDir,
            emptyOutDir: false,
            rollupOptions: {
                input: join(root, "sources/main/happyAgentDaemonClient.ts"),
                output: { entryFileNames: "client.mjs" },
            },
        },
        plugins: [agentTestTransport(root)],
    });
    return import(pathToFileURL(join(outDir, "client.mjs")).href);
}
