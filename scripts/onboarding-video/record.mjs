import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { browserLaunch, captureStart, directorCreate, viewport } from "./capture.mjs";
import { actEncode, actsJoin } from "./encode.mjs";
import { webStart } from "./web.mjs";

const PERSONAS = [
    { id: "steve", badge: "Steve · Owner", chapter: "Set up the team" },
    { id: "alex", badge: "Alex · Eng", chapter: "Pick up engineering work" },
    { id: "mia", badge: "Mia · Growth", chapter: "Turn an idea into an artifact" },
    { id: "kirill", badge: "Kirill · Co-Owner", chapter: "Review the team’s first day" },
];

async function signIn(page, url, persona, password, authPort) {
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(
        (address) =>
            address.origin === `http://127.0.0.1:${authPort}` && address.pathname === "/authorize",
    );
    await page.locator('input[name="username"]').fill(persona);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(
        (address) =>
            address.origin === new URL(url).origin && address.pathname !== "/auth/callback",
    );
    const session = await page.request.get(new URL("/auth/session", url).href);
    if (!session.ok() || (await session.json()).signedIn !== true)
        throw new Error("Dev sign-in did not establish a session.");
}

const [mode, output, credentials, scenarioPath, actFilter] = process.argv.slice(2);
if (
    !output ||
    !["smoke", "serve", "record"].includes(mode) ||
    (mode === "record" && (!credentials || !scenarioPath))
) {
    throw new Error(
        "Usage: record.mjs smoke OUT | serve PORT | record OUT GYM_ENV_JSON SCENARIO_MJS [PERSONA]",
    );
}
const port = Number(mode === "serve" ? output : (process.env.ONBOARDING_VIDEO_PORT ?? 4173));
const clusterPort = Number(process.env.ONBOARDING_CLUSTER_PORT ?? 18240);
const authPort = clusterPort + 1;
const smoke = mode === "smoke";
if (mode === "serve") {
    const server = await webStart({ port, clusterPort, authPort });
    console.log(`Happy Cloud Web: ${server.url}`);
} else {
    const directory = resolve(output);
    const env = smoke ? undefined : JSON.parse(await readFile(credentials, "utf8"));
    const module = smoke ? undefined : await import(pathToFileURL(resolve(scenarioPath)));
    const scenario = module?.default;
    const lineup = module?.lineup ?? PERSONAS;
    const personas = smoke
        ? [{ id: "smoke", badge: "Offline smoke · signed out" }]
        : lineup.filter(({ id }) => !actFilter || id === actFilter);
    if (!personas.length) throw new Error(`Unknown persona: ${actFilter}`);
    if (
        !smoke &&
        personas.some(
            ({ id }) =>
                typeof scenario?.[id] !== "function" ||
                typeof env.users?.[id]?.password !== "string",
        )
    ) {
        throw new Error(
            "Each persona needs a scenario function and a dev-auth password in gym-env.json.",
        );
    }
    process.umask(0o077);
    await mkdir(directory, { mode: 0o700 });
    const server = await webStart({ smoke, port, clusterPort, authPort });
    let browser;
    try {
        browser = await browserLaunch();
        const contexts = new Map();
        for (const persona of personas) {
            const context = await browser.newContext({
                viewport,
                deviceScaleFactor: 1,
                colorScheme: "dark",
                locale: "en-US",
                timezoneId: "America/Los_Angeles",
            });
            contexts.set(persona.id, context);
            const page = await context.newPage();
            page.setDefaultTimeout(30_000);
            if (smoke) {
                // Enforce offline filming even if optional external web assets are configured.
                await page.route("**/*", (route) =>
                    new URL(route.request().url()).origin === new URL(server.url).origin
                        ? route.continue()
                        : route.abort(),
                );
                await page.goto(server.url);
                await page.getByRole("button", { name: "Sign in", exact: true }).waitFor();
            } else if (!module?.realtime || module?.signInOffCamera) {
                await page.goto(server.url);
                await signIn(
                    page,
                    server.url,
                    persona.id,
                    env.users[persona.id].password,
                    authPort,
                );
            } else {
                await page.goto(server.url);
                await page.getByRole("button", { name: "Sign in", exact: true }).waitFor();
            }
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            const act = join(directory, persona.id);
            const capture = await captureStart(page, act);
            const director = directorCreate(capture, { realtime: module?.realtime === true });
            let timeline;
            try {
                if (smoke) await director.hold(5);
                else {
                    if (module?.realtime) console.log(`Recording ${persona.id}`);
                    if (module?.realtime && !module?.signInOffCamera) {
                        await signIn(
                            page,
                            server.url,
                            persona.id,
                            env.users[persona.id].password,
                            authPort,
                        );
                    }
                    const phase = process.env.ONBOARDING_VIDEO_PHASE;
                    await scenario[persona.id]({ page, director, persona, directory: act, phase });
                }
            } catch (error) {
                await page.screenshot({ path: join(act, "interrupted.png") }).catch(() => {});
                throw error;
            } finally {
                timeline = await capture.stop(director.cuts);
            }
            await actEncode(act, timeline, {
                ...persona,
                number: lineup.indexOf(persona) + 1,
                smoke,
                realtime: module?.realtime === true,
            });
            console.log(
                `Recorded ${persona.id}: ${(timeline.durationMs / 1000).toFixed(1)}s raw, ${timeline.cuts.length} idle cuts.`,
            );
        }
        if (!smoke)
            await actsJoin(
                directory,
                personas.map(({ id }) => id),
            );
        console.log(join(directory, smoke ? "smoke/act.mp4" : "day-1.mp4"));
        for (const context of contexts.values()) await context.close();
    } finally {
        await browser?.close();
        await server.close();
    }
}
