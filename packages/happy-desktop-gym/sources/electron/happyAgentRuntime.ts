import { gymAgentStart, type GymAgent } from "./gymAgent.js";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
    gymHappyAgentCommandCreate,
    gymRunProfileWrite,
    happyAgentExecutableResolve,
} from "./paths.js";
import { GymHappyAgentClient } from "./happyAgentProtocol.js";
import { gymHostEnvironment } from "./hostEnvironment.js";
import type { GymInferenceServer, GymRunPaths, HappyAgentRuntime } from "./types.js";

export interface StartedHappyAgentRuntime extends HappyAgentRuntime {
    readonly client: GymHappyAgentClient;
}

export async function happyAgentRuntimeCreate(
    paths: GymRunPaths,
    inference: GymInferenceServer | undefined,
    liveConfiguration?: string,
    /** Added to the daemon's environment, e.g. `HAPPY_GYM_LIVE_INFERENCE` for a live account beside scripted ones. */
    extraEnvironment: Readonly<Record<string, string>> = {},
): Promise<StartedHappyAgentRuntime> {
    if (inference === undefined && liveConfiguration === undefined)
        throw new Error("Live inference requires an explicit run-owned provider configuration.");
    const happyAgentExecutable = await happyAgentExecutableResolve();
    const command = await gymHappyAgentCommandCreate(paths, happyAgentExecutable);
    const publicConfig = join(
        paths.root,
        process.platform === "darwin" ? "Happy" : "happy",
        process.platform === "darwin" ? "Config" : "config",
    );
    await Promise.all(
        [
            publicConfig,
            join(paths.home, ".config"),
            join(paths.home, ".cache"),
            join(paths.home, ".local", "share"),
            join(paths.home, ".local", "state"),
            ...(process.platform === "win32"
                ? [join(paths.home, "AppData", "Local"), join(paths.home, "AppData", "Roaming")]
                : []),
        ].map((directory) => mkdir(directory, { recursive: true })),
    );
    const configuration =
        liveConfiguration ??
        '[settings]\nhappy_integration = false\nmenu_bar = false\n\n[providers.codex]\ntype = "codex"\nenabled = true\ncredential_isolation = true\n';
    const isolated = environmentCreate(paths, inference);
    // The run's login profile keeps only isolated values; extras reach the daemon alone.
    const environment = { ...isolated, ...extraEnvironment };
    const runtime = new LocalHappyAgentRuntime(
        paths,
        command,
        environment,
        inference,
        join(publicConfig, "happy.toml"),
        configuration,
        liveConfiguration !== undefined,
    );
    await runtime.start();
    return runtime;
}

class LocalHappyAgentRuntime implements StartedHappyAgentRuntime {
    readonly #paths: GymRunPaths;
    readonly #inference: GymInferenceServer | undefined;
    readonly #environment: Record<string, string>;
    readonly #command: string;
    #agent: GymAgent | undefined;
    readonly #configPath: string;
    readonly #configuration: string;
    readonly #standalone: boolean;
    #client: GymHappyAgentClient | undefined;

    constructor(
        paths: GymRunPaths,
        command: string,
        environment: Record<string, string>,
        inference: GymInferenceServer | undefined,
        configPath: string,
        configuration: string,
        standalone: boolean,
    ) {
        this.#standalone = standalone;
        this.#configPath = configPath;
        this.#configuration = configuration;
        this.#paths = paths;
        this.#command = command;
        this.#environment = environment;
        this.#inference = inference;
    }

    get command(): string {
        return this.#command;
    }

    get environment(): Record<string, string> {
        return {
            ...this.#environment,
            HAPPY_DESKTOP_GYM_AGENT_ENDPOINT: this.endpoint,
            HAPPY_AGENT_SERVER_SOCKET_PATH: this.endpoint,
        };
    }

    get endpoint(): string {
        if (!this.#agent) throw new Error("Happy Agent runtime has not started.");
        return this.#agent.endpoint;
    }

    get tokenPath(): string {
        return this.#paths.tokenPath;
    }

    get token(): string {
        if (!this.#agent) throw new Error("Happy Agent runtime has not started.");
        return this.#agent.token;
    }

    get client(): GymHappyAgentClient {
        if (this.#client === undefined) throw new Error("Happy Agent runtime has not started.");
        return this.#client;
    }

    async start(): Promise<void> {
        if (this.#agent) throw new Error("Happy Agent runtime already started.");
        this.#agent = await gymAgentStart({
            command: this.command,
            cwd: this.#paths.root,
            environment: this.#environment,
            configPath: this.#configPath,
            configuration: this.#configuration,
            standalone: this.#standalone,
        });
        try {
            await gymRunProfileWrite(this.#paths, {
                ...environmentCreate(this.#paths, this.#inference),
                HAPPY_AGENT_SERVER_SOCKET_PATH: this.endpoint,
                // The login shell needs both paths to select the synthetic agent exactly.
                ...(this.#agent.memberToken
                    ? { HAPPY_AGENT_SERVER_TOKEN_PATH: this.tokenPath }
                    : {}),
            });
            if (this.#agent.memberToken)
                await writeFile(this.tokenPath, this.token, { mode: 0o600 });
            this.#client = new GymHappyAgentClient(this.endpoint, this.token);
        } catch (error) {
            await this.stop();
            throw error;
        }
    }

    async stop(): Promise<void> {
        await this.#agent?.stop();
        this.#agent = undefined;
        this.#client = undefined;
        await unlink(this.tokenPath).catch(() => undefined);
        await this.#inference?.stop().catch(() => undefined);
    }
}

function environmentCreate(
    paths: GymRunPaths,
    inference: GymInferenceServer | undefined,
): Record<string, string> {
    return {
        ...gymHostEnvironment(paths),
        HAPPY_HOME_DIR: paths.happyHome,
        HAPPY_AGENT_PROJECTS_DIRECTORY: paths.projects,

        HAPPY_AGENT_WORKSPACES_DIRECTORY: paths.workspaces,
        ...(inference
            ? {
                  HAPPY_GYM_INFERENCE_URL: inference.url,
                  HAPPY_GYM_TOKEN: inference.token,
              }
            : {}),
        ...(process.env.HAPPY_DESKTOP_GYM_AGENT_PROFILE === "1"
            ? { BUN_OPTIONS: `--cpu-prof --cpu-prof-dir "${paths.artifacts}"` }
            : {}),
    };
}
