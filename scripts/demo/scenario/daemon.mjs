import { writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { gymAgentStart } from "../../../packages/happy-desktop-gym/sources/electron/gymAgent.ts";

export function machineConfig(root) {
    return process.platform === "darwin"
        ? join(root, "Happy", "Config", "happy.toml")
        : join(root, "happy", "config", "happy.toml");
}

/** Publish the address only after authenticated readiness. Vite re-reads it
 * when reconnecting to the same recording after an Agent restart. */
export async function recordingDaemonStart(paths, command, environment, configuration, team) {
    const agent = await gymAgentStart({
        command,
        environment,
        configuration,
        standalone: !team,
        members: team?.members,
        configPath: machineConfig(paths.root),
        cwd: paths.root,
    });
    const address = join(paths.root, "agent-endpoint");
    try {
        if (team) await writeFile(paths.tokenPath, agent.token, { mode: 0o600 });
        await writeFile(`${address}.new`, agent.endpoint, { mode: 0o600 });
        await rename(`${address}.new`, address);
        paths.agentEndpoint = agent.endpoint;
        return {
            ...agent,
            async stop() {
                await agent.stop();
                await unlink(address).catch(() => undefined);
                await unlink(paths.tokenPath).catch(() => undefined);
            },
        };
    } catch (error) {
        await agent.stop();
        throw error;
    }
}
