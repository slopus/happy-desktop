import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { HappyAgentClient } from "@slopus/happy-agent-client";

export interface GymAgent {
    readonly endpoint: string;
    readonly token: string;
    readonly memberToken?: (member: string) => string;
    stop(): Promise<void>;
}

interface TeamMember {
    readonly key: string;
    readonly name: string;
    readonly owner?: boolean;
    readonly role?: string;
    readonly email?: string;
    readonly follows?: string;
    readonly autoJoinTasks?: boolean;
}

/** The packaged foreground CLI does not publish a port chosen with port=0.
 * Hold the reservation until its config is written. A lost bind discards the
 * attempted child and its credentials before reserving another port. */
export async function gymAgentStart(options: {
    command: string;
    cwd: string;
    environment: Record<string, string>;
    configPath: string;
    configuration: string;
    members?: readonly TeamMember[];
    standalone?: boolean;
}): Promise<GymAgent> {
    const members = options.members ?? [
        { key: "owner", name: "Gym", email: "gym@example.invalid", owner: true },
    ];
    const owner = members.find((member) => member.owner);
    if (!owner) throw new Error("The gym needs an owner");
    await mkdir(dirname(options.configPath), { recursive: true });
    const environment = { ...options.environment };
    const home = environment.HAPPY_HOME_DIR;
    if (!home) throw new Error("An isolated Agent home is required");
    if (options.standalone && process.platform === "linux" && Buffer.byteLength(home) > 74) {
        // The standalone binary still uses private IPC internally. A short alias
        // keeps even deep workspaces under its path limit without leaving disk.
        environment.HAPPY_HOME_DIR = join(
            `/proc/${process.pid}/cwd`,
            relative(process.cwd(), home),
        );
    }
    for (let attempt = 0; ; attempt++) {
        const secret = randomBytes(32).toString("base64url");
        const reservation = createServer();
        reservation.listen(0, "127.0.0.1");
        await once(reservation, "listening");
        let endpoint: string;
        try {
            const local = reservation.address();
            if (!local || typeof local === "string") throw new Error("Missing Agent test port");
            endpoint = `http://127.0.0.1:${local.port}`;
            const api = `[api]\npublic_url = "https://desktop.test"\npublic_port = ${local.port}`;
            const config = options.standalone
                ? [
                      options.configuration.includes("[api]")
                          ? options.configuration.replace("[api]", api)
                          : `${options.configuration}\n${api}`,
                  ]
                : [
                      options.configuration,
                      "[feature.team]",
                      "enabled = true",
                      'host = "127.0.0.1"',
                      `port = ${local.port}`,
                      'authentication = "jwt"',
                      `owner_user_id = ${JSON.stringify(owner.key)}`,
                      "[feature.team.jwt]",
                      'name = "Desktop test"',
                      'authorization_url = "https://desktop.test/authorize"',
                      'token_url = "https://desktop.test/token"',
                      'client_id = "desktop-test"',
                      'issuer = "https://desktop.test"',
                      `audience = "${endpoint}"`,
                      'algorithms = ["HS256"]',
                      'secret_env = "HAPPY_TEAM_JWT_SECRET"',
                  ];
            for (const member of options.standalone ? [] : members) {
                config.push(
                    `[feature.team.members.${JSON.stringify(member.key)}]`,
                    `name = ${JSON.stringify(member.name)}`,
                );
                for (const field of ["email", "role", "follows"] as const) {
                    if (member[field]) config.push(`${field} = ${JSON.stringify(member[field])}`);
                }
                config.push(`auto_join_tasks = ${member.autoJoinTasks !== false}`);
            }
            await writeFile(options.configPath, config.join("\n") + "\n", { mode: 0o600 });
        } finally {
            await new Promise<void>((resolve) => reservation.close(() => resolve()));
        }
        const memberToken = (subject: string) => {
            const iat = Math.floor(Date.now() / 1000);
            const claims = {
                iss: "https://desktop.test",
                aud: endpoint,
                sub: subject,
                iat,
                exp: iat + 6 * 3600,
            };
            const token = [{ alg: "HS256", typ: "JWT" }, claims]
                .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
                .join(".");
            return `${token}.${createHmac("sha256", secret).update(token).digest("base64url")}`;
        };
        const teamToken = memberToken(owner.key);
        const child = spawn(options.command, ["run"], {
            cwd: options.cwd,
            env: options.standalone
                ? environment
                : { ...environment, HAPPY_TEAM_JWT_SECRET: secret },
            stdio: ["ignore", "ignore", "pipe"],
            windowsHide: true,
        });
        let stderr = "";
        child.stderr.setEncoding("utf8").on("data", (data: string) => {
            stderr = (stderr + data).slice(-2000);
        });
        const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
        let spawnError: Error | undefined;
        child.once("error", (error) => {
            spawnError = error;
        });
        const terminate = () => {
            if (child.exitCode === null && child.signalCode === null) child.kill();
        };
        process.once("exit", terminate);
        const stop = async () => {
            terminate();
            const force = setTimeout(() => child.kill("SIGKILL"), 5000);
            await closed;
            clearTimeout(force);
            process.off("exit", terminate);
        };
        try {
            const deadline = Date.now() + 30_000;
            while (
                Date.now() < deadline &&
                child.exitCode === null &&
                child.signalCode === null &&
                !spawnError
            ) {
                const token = options.standalone
                    ? (await readFile(join(home, "agent", "token"), "utf8").catch(() => "")).trim()
                    : teamToken;
                if (!token) {
                    await wait(100);
                    continue;
                }
                const client = new HappyAgentClient({
                    endpoint,
                    token,
                    fetch: (url, init) =>
                        fetch(url, {
                            ...init,
                            redirect: "error",
                            signal: AbortSignal.timeout(2000),
                        }),
                });
                const health = await client.getHealth().catch(() => undefined);
                if (health?.ready && health.status === "ready") {
                    if (options.standalone) return { endpoint, token, stop };
                    const { profile } = await client.getProfile();
                    if (profile.name === null)
                        await client.updateProfile(
                            { name: owner.name },
                            { ifMatch: profile.version },
                        );
                    await client.listProjects();
                    return { endpoint, token, memberToken, stop };
                }
                await wait(100);
            }
            throw (
                spawnError ??
                new Error(`Happy Agent did not become ready (exit ${String(child.exitCode)}).`)
            );
        } catch (error) {
            await stop();
            if (attempt < 3 && /EADDRINUSE|address already in use/i.test(stderr)) continue;
            throw error;
        }
    }
}
