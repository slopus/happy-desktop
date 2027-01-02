/* Goes through the screens for models behind a tunnel, in headless Chromium, against a real server.
   happy-cluster's scripts/onboarding-gym/tunnel-model.sh starts that server, a tunnel and a small model,
   sets the GYM_ variables, runs this and exits with its code:

       tunnel-model.sh up --dir GYM_DIR … -- node scripts/tunnel-models/check.mjs OUT_DIR

   OUT_DIR gets a picture of every screen and results.md. `--built` keeps the web version built before,
   `--only=1,6` runs these parts; parts 2 to 5 need what part 1 makes, and 3 and 5 the conversation of part 2. */
import { execFile, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { webStart } from "../onboarding-video/web.mjs";

const root = resolve(import.meta.dirname, "../..");
const options = process.argv.slice(2).filter((arg) => arg.startsWith("--"));
const out = resolve(process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? "");
const only = options
    .find((arg) => arg.startsWith("--only="))
    ?.slice(7)
    .split(",");
const need = [
    "GYM_API",
    "GYM_ENV",
    "GYM_OWNER",
    "GYM_MEMBER",
    "GYM_TUNNEL_NAME",
    "GYM_ENDPOINT_NAME",
];
need.push(
    "GYM_PROVIDER_NAME",
    "GYM_PROVIDER_ID",
    "GYM_MODEL",
    "GYM_MODEL_URL",
    "GYM_MODEL_KEY_FILE",
    "GYM_CONTROL",
    "GYM_DIR",
);
const missing = need.filter((name) => !process.env[name]);
if (out === resolve("") || missing.length > 0) {
    console.error(
        `usage: check.mjs OUT_DIR [--built] [--only=1,2]\nnot set: ${missing.join(", ")}`,
    );
    process.exit(2);
}
const gym = process.env;
const key = (await readFile(gym.GYM_MODEL_KEY_FILE, "utf8")).trim();
const users = JSON.parse(await readFile(gym.GYM_ENV, "utf8")).users;
const MINUTE = 60_000;
/** The small model takes up to two and a half minutes for its first words. */
const REPLY = 8 * MINUTE;
const made = { provider: "Check model", endpoint: "Check server", renamed: "Check model renamed" };

const dist = join(root, "packages/happy-desktop-web/dist/cloud-web/index.html");
if (!options.includes("--built") || !existsSync(dist)) {
    console.log("Building the web version…");
    const built = spawnSync("pnpm", ["--dir", "packages/happy-desktop-web", "build:cloud-web"], {
        cwd: root,
        stdio: ["ignore", "ignore", "inherit"],
    });
    if (built.status !== 0) process.exit(built.status ?? 1);
}
await mkdir(out, { recursive: true });

const lines = [];
let failures = 0;
let pictures = 0;
const since = Date.now();
function say(line) {
    lines.push(line);
    console.log(`[${Math.round((Date.now() - since) / 1000)}s] ${line}`);
}
function check(what, ok, seen = "") {
    if (!ok) failures += 1;
    say(
        `- ${ok ? "ok" : "**FAIL**"}: ${what}${seen === "" ? "" : ` (${String(seen).replaceAll("\n", " ").slice(0, 400)})`}`,
    );
    return ok;
}
const control = (verb, what, env = {}) =>
    promisify(execFile)(gym.GYM_CONTROL, [verb, what, "--dir", gym.GYM_DIR], {
        timeout: 5 * MINUTE,
        env: { ...gym, ...env },
    });

const require = createRequire(join(root, "packages/happy-desktop-ui/package.json"));
const { chromium } = require("playwright");
const web = await webStart({ clusterPort: Number(new URL(gym.GYM_API).port) });
const browser = await chromium.launch({ headless: true });

/** One person's window, signed in and past the welcome a new browser shows. */
async function windowOpen(name) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const seen = { key: false, errors: [], sentWith: undefined };
    page.on("pageerror", (error) => seen.errors.push(error.message));
    page.on("request", (request) => {
        if (/\/v0\/agents\/[^/]+\/send$/.test(request.url()))
            seen.sentWith = request.postDataJSON()?.mode?.providerId;
    });
    page.on("response", async (response) => {
        if (!response.url().includes("/v0/") || response.url().includes("/stream")) return;
        if ((await response.text().catch(() => "")).includes(key)) seen.key = true;
    });
    await page.goto(web.url);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator("input[name=username]").fill(name);
    await page.locator("input[name=password]").fill(users[name].password);
    await page.locator("button[type=submit]").click();
    const welcome = page.getByRole("button", { name: /^Set up Happy/ });
    const settings = page
        .getByRole("navigation")
        .getByRole("button", { name: "Settings", exact: true });
    await welcome
        .or(settings)
        .first()
        .waitFor({ timeout: 2 * MINUTE });
    if (await welcome.isVisible()) await welcome.click();
    await settings.waitFor({ timeout: MINUTE });

    const dialog = () => page.getByRole("dialog").last();
    const body = () => page.locator("body").innerText();
    const press = (name, within = page) =>
        within
            .getByRole("button", { name, exact: typeof name === "string" })
            .first()
            .click();
    const fill = (label, value, within = dialog()) =>
        within
            .getByLabel(label, { exact: true })
            .and(page.locator("input, textarea"))
            .first()
            .fill(value);
    const waitText = (text, timeout = 30_000, within = page) =>
        within
            .getByText(text)
            .filter({ visible: true })
            .first()
            .waitFor({ timeout })
            .then(
                () => true,
                () => false,
            );
    return {
        name,
        page,
        seen,
        settings,
        dialog,
        body,
        press,
        fill,
        waitText,
        async picture(what) {
            pictures += 1;
            const file = `${String(pictures).padStart(2, "0")}-${what}.png`;
            // A join command holds a token, and a field may hold the key.
            const mask = [
                page.locator("input[type=password]"),
                page.locator("code, pre").filter({ hasText: /join|token/i }),
            ];
            await page.screenshot({
                path: join(out, file),
                mask,
                maskColor: "#9a9aa0",
                animations: "disabled",
            });
            say(`  ![${what}](${file})`);
        },
        api(method, path, body, headers = {}) {
            return page.evaluate(
                async ([method, path, body, headers]) => {
                    const ask = () =>
                        fetch(path, {
                            method,
                            headers: {
                                ...headers,
                                ...(body ? { "content-type": "application/json" } : {}),
                            },
                            ...(body ? { body: JSON.stringify(body) } : {}),
                        });
                    let answer = await ask();
                    if (answer.status === 401) {
                        await fetch("/auth/refresh", { method: "POST" });
                        answer = await ask();
                    }
                    return { status: answer.status, body: await answer.json().catch(() => null) };
                },
                [method, path, body, headers],
            );
        },
        async close() {
            const shut = page
                .getByRole("dialog")
                .last()
                .getByRole("button", { name: /^(Done|Close|Cancel)$/ });
            for (let i = 0; i < 4 && (await page.getByRole("dialog").count()) > 0; i += 1) {
                await shut
                    .last()
                    .click({ timeout: 3000 })
                    .catch(() => page.keyboard.press("Escape"));
                await page.waitForTimeout(300);
            }
        },
        async section(name) {
            if (await settings.isVisible()) await settings.click();
            await press(name);
            await page.waitForTimeout(800);
        },
    };
}

/** The dialog of a saved provider, ready to change. */
async function providerEdit(w, name) {
    await w.section("Inference");
    const row = w.page
        .locator("div, li, article")
        .filter({ hasText: name })
        .filter({ has: w.page.getByRole("button", { name: "Open", exact: true }) })
        .last();
    await row.getByRole("button", { name: "Open", exact: true }).click();
    await w.press("Edit account", w.dialog());
    await w.dialog().getByRole("button", { name: "Save", exact: true }).waitFor();
    await w.page.waitForTimeout(500);
}

async function endpointAdd(w, { name, address, secret }) {
    await w.press("Add endpoint", w.dialog());
    await w.waitText(`Add an endpoint to ${gym.GYM_TUNNEL_NAME}`);
    await w.fill("Name", name);
    await w.fill("Address", address);
    await w.fill("API key", secret);
}

/** Waits for a connection test. Happy gives it 90 seconds, which a model that is still loading may
    need more than once: what a person does then is press Try again. Gives the sentence it ended on. */
async function tested(w) {
    const answered = w.dialog().getByText(`${gym.GYM_MODEL} answered.`);
    const again = w.dialog().getByRole("button", { name: "Try again" });
    for (let tries = 1; ; tries += 1) {
        await answered
            .or(again)
            .first()
            .waitFor({ timeout: 3 * MINUTE });
        if (await answered.isVisible())
            return { passed: true, text: `${tries > 1 ? `on try ${tries}` : "first try"}` };
        const text = await w.dialog().innerText();
        // The server allows ten tests and lists a minute, which this script alone goes over.
        if (/Too many credential checks/.test(text) && tries < 5) {
            await w.page.waitForTimeout(MINUTE + 1000);
            await again.click();
            await w.page.waitForTimeout(1000);
            continue;
        }
        if (!/did not answer in time/.test(text) || tries === 5) return { passed: false, text };
        if (tries === 1) await w.picture("test-timed-out");
        await again.click();
        await w.page.waitForTimeout(1000);
    }
}

/** A conversation's own state: what is on its way, and the last thing the agent said. */
function conversation(w) {
    const { page } = w;
    const stop = page.getByRole("button", { name: "Stop the agent" });
    const send = page.getByRole("button", { name: "Send message" });
    /** The agent's last message: two replies may say the same, so its ID tells them apart. */
    const last = () =>
        page.evaluate(() => {
            const part = (name) => `[data-happy-desktop-ui="${name}"]`;
            const found = [
                ...document.querySelectorAll(
                    `${part("message")}[data-agent] ${part("message-body")}`,
                ),
            ].at(-1);
            return {
                id: found?.getAttribute("data-happy-quote-source") ?? "",
                text: found?.innerText ?? "",
            };
        });
    let address;
    return {
        stop,
        last,
        /** From wherever the window is, back to this conversation. */
        async back() {
            await page.evaluate((to) => {
                location.hash = to;
            }, address);
            await page.getByPlaceholder(/^Message/).waitFor();
        },
        async open() {
            if (!(await w.settings.isVisible())) await w.press("Back");
            await w.press(/^New Tab/);
            await page.getByPlaceholder(/^Message/).waitFor();
            address = new URL(page.url()).hash;
        },
        async model(provider) {
            await w.press(/^Model:/);
            const picker = page.getByRole("dialog", { name: "Model configuration" });
            await picker.getByRole("button", { name: /^Model/ }).click();
            // Every endpoint is a group of its own, under its provider's name.
            const group = picker.getByRole("group", { name: provider, exact: true });
            await group.waitFor();
            return group.getByRole("button", { name: gym.GYM_MODEL, exact: true });
        },
        async pick(provider) {
            await (await this.model(provider)).click();
            await page.keyboard.press("Escape");
        },
        async say(text) {
            await page.getByPlaceholder(/^Message/).fill(text);
            await send.click();
        },
        /** Waits for a reply after `before` to grow; gives how many lengths its text had on the way. */
        async streaming(before, pieces = 3) {
            const lengths = new Set();
            const end = Date.now() + REPLY;
            while (Date.now() < end && lengths.size < pieces) {
                const now = await last();
                if (now.text !== "" && now.id !== before.id) {
                    lengths.add(now.text.length);
                    if (!(await stop.isVisible())) break;
                } else if (
                    lengths.size === 0 &&
                    !(await stop.isVisible()) &&
                    Date.now() > end - REPLY + 15_000
                )
                    break;
                await page.waitForTimeout(50);
            }
            return lengths.size;
        },
        async over() {
            await stop.waitFor({ state: "hidden", timeout: REPLY });
            await page.waitForTimeout(700);
            return last();
        },
    };
}

/** Whether the newest turn failed with this sentence: only its card offers Retry. */
async function failed(w, text) {
    const card = w.page
        .locator('[data-happy-desktop-ui="conversation-error-card"]')
        .filter({ hasText: text });
    const newest = card.filter({ has: w.page.getByRole("button", { name: "Retry" }) });
    return newest
        .first()
        .waitFor({ timeout: 3 * MINUTE })
        .then(
            () => true,
            () => false,
        );
}

const model = gym.GYM_MODEL;
const offline = /tunnel .*is offline/;
let owner;
/** The window a part that breaks is pictured from. */
let shownWindow;
let talk;

async function providerAdd() {
    const w = owner;
    await w.section("Inference");
    await w.picture("inference-before");
    await w.page.getByRole("button", { name: "Add account" }).last().click();
    await w.press(/^Custom endpoint/, w.dialog());
    check(
        "adding from your own accounts makes it personal",
        await w.waitText("Personal · Add a provider"),
    );
    await w.press("Through a tunnel", w.dialog());
    check(
        "the tunnel is offered and online",
        (await w.waitText(gym.GYM_TUNNEL_NAME)) && (await w.waitText("Online")),
    );
    await w.fill("Name", made.provider);
    await w.picture("provider-through-tunnel");
    await endpointAdd(w, { name: made.endpoint, address: gym.GYM_MODEL_URL, secret: key });
    await w.picture("endpoint-add");
    await w.press("Add endpoint", w.dialog());
    const listed = w.dialog().getByRole("checkbox", { name: model });
    check(
        "the models are listed through the tunnel",
        await listed.waitFor({ timeout: 2 * MINUTE }).then(
            () => true,
            () => false,
        ),
    );
    await listed.check();
    const context = w
        .dialog()
        .getByLabel(/^Context window/)
        .first();
    if ((await context.inputValue()) === "") await context.fill("131072");
    await w.picture("models-listed");
    await w.press("Add provider", w.dialog());
    await w.page.waitForTimeout(1500);
    await w.picture("test-running");
    const test = await tested(w);
    check("the connection test passes", test.passed, test.text);
    await w.picture("test-passed");
    await w.close();
    check("it stands with the personal accounts", await w.waitText(made.provider));
    await w.picture("inference-after");
    const config = (await w.api("GET", "/v0/config")).body.config;
    const [id, saved] =
        Object.entries(config.providers).find(([, provider]) => provider.name === made.provider) ??
        [];
    made.id = id;
    check("the server keeps it personal", saved?.scope === "private", saved?.scope);
    const route = (await tunnel(w)).routes.find((entry) => entry.name === made.endpoint);
    check("and its endpoint too", route?.owner === "me", route?.owner);
}

async function tunnel(w) {
    const tunnels = (await w.api("GET", "/v0/tunnels")).body.tunnels;
    return tunnels.find((entry) => entry.name === gym.GYM_TUNNEL_NAME);
}

async function reply() {
    const w = owner;
    await talk.open();
    const choice = await talk.model(made.provider);
    await w.picture("picker");
    await choice.click();
    await w.page.keyboard.press("Escape");
    await talk.say("In about 80 words, say what a lighthouse is for. Use no tool.");
    await w.page.waitForTimeout(1500);
    await w.picture("waiting");
    check(
        "the message goes to the provider just added",
        w.seen.sentWith === made.id,
        w.seen.sentWith,
    );
    const pieces = await talk.streaming({ id: "" });
    await w.picture("streaming");
    const first = await talk.over();
    check("the reply comes in pieces", pieces >= 3 && first.text !== "", first.text);
    await w.picture("reply");

    await talk.say(
        "Write a story of about 1000 words about a lighthouse keeper, here in your reply. Use no tool.",
    );
    const started = await talk.streaming(first);
    await talk.stop.click();
    const stopped = await talk.stop.waitFor({ state: "hidden", timeout: MINUTE }).then(
        () => true,
        () => false,
    );
    await w.page.waitForTimeout(1000);
    // A reply is saved once it is finished, so one that is stopped goes, for every model.
    const gone = await until(async () => (await talk.last()).id === first.id, 10_000);
    check("Stop ends a reply", started > 0 && stopped);
    check("and the unfinished text goes, as everywhere", gone);
    await w.picture("stopped");
}

async function answered(what, text = "Answer with the single word: ready") {
    const before = await talk.last();
    await talk.say(text);
    await talk.streaming(before, 1);
    const now = await talk.over();
    check(what, now.text !== "" && now.id !== before.id, now.text);
}

async function tunnelStopped() {
    const w = owner;
    const before = await talk.last();
    await talk.say(
        "Write a story of about 1000 words about a lighthouse keeper, here in your reply. Use no tool.",
    );
    await talk.streaming(before);
    await control("stop", "tunnel");
    await talk.stop.waitFor({ state: "hidden", timeout: 5 * MINUTE });
    await w.page.waitForTimeout(1000);
    check(
        "a reply cut off by the tunnel says so",
        await failed(w, /connection to the model server was lost|tunnel for this model is offline/),
    );
    await w.picture("tunnel-stopped-in-reply");
    await until(async () => (await tunnel(w)).status === "offline");
    await talk.say("Hello");
    await w.page.waitForTimeout(2000);
    check("the next message says the tunnel is offline", await failed(w, offline));
    await w.picture("tunnel-offline-in-conversation");
    await talk.model(made.provider);
    await w.picture("tunnel-offline-in-picker");
    await w.page.keyboard.press("Escape");
    await w.page.keyboard.press("Escape");
    await providerEdit(w, made.provider);
    check(
        "the provider's form shows the tunnel offline",
        await w.waitText("Offline", 5000, w.dialog()),
    );
    await w.press("Test connection", w.dialog());
    const test = await tested(w);
    check("its test says why it fails", !test.passed && offline.test(test.text), test.text);
    await w.picture("tunnel-offline-in-test");
    await w.close();
    await w.section("Tunnels");
    check("Settings show the tunnel offline", await w.waitText("Offline"));
    await w.picture("tunnel-offline-in-tunnels");
    await control("start", "tunnel");
    check("and online again by themselves", await w.waitText("Online", MINUTE));
    await talk.back();
    await w.picture("tunnel-online-again");
    await answered("the conversation goes on without a change");
    await w.picture("reply-after-tunnel");
}

async function until(test, limit = MINUTE) {
    const end = Date.now() + limit;
    while (Date.now() < end) {
        if (await test()) return true;
        await new Promise((done) => setTimeout(done, 500));
    }
    return false;
}

async function edit() {
    const w = owner;
    await providerEdit(w, made.provider);
    await w.picture("edit");
    await w.fill("Name", made.renamed);
    await w.press("Save", w.dialog());
    const saved = await tested(w);
    check("a changed provider is saved and tested", saved.passed, saved.text);
    await w.picture("edit-saved");
    await w.close();
    made.provider = made.renamed;
    check("with its new name", await w.waitText(made.renamed));

    await providerEdit(w, made.provider);
    await endpointAdd(w, {
        name: "Check wrong key",
        address: gym.GYM_MODEL_URL,
        secret: `wrong-${"0".repeat(40)}`,
    });
    await w.press("Add endpoint", w.dialog());
    // Some model servers, llama.cpp's among them, list their models to anyone: then the test finds out.
    const refused = w
        .dialog()
        .getByText(/refused the key/)
        .first();
    const listed = w.dialog().getByRole("checkbox", { name: model });
    await refused
        .or(listed)
        .first()
        .waitFor({ timeout: 2 * MINUTE });
    if (!(await refused.isVisible())) {
        say(
            "  The model server lists its models without the right key, so the provider is saved with it.",
        );
        await w.press("Save", w.dialog());
        await tested(w);
    }
    check("a wrong key is called that", await w.waitText(/refused the key/, 5000, w.dialog()));
    await refused.scrollIntoViewIfNeeded().catch(() => {});
    await w.picture("wrong-key");
    await w.close();
    await providerEdit(w, made.provider);
    await w
        .dialog()
        .getByRole("radio", { name: new RegExp(`^${made.endpoint} `) })
        .check({ force: true });
    await w.press("Save", w.dialog());
    const mended = await tested(w);
    check("with its first endpoint again it answers", mended.passed, mended.text);
    await w.close();

    await providerEdit(w, made.provider);
    await endpointAdd(w, {
        name: "Check not allowed",
        address: "http://10.9.9.9:11434/v1",
        secret: key,
    });
    check(
        "an address the tunnel may not allow is pointed out while typing",
        await w.waitText("The tunnel may not allow this address"),
    );
    await w.picture("address-warning");
    await w.press("Add endpoint", w.dialog());
    check("and refused in words", await w.waitText(/ does not allow /, 2 * MINUTE, w.dialog()));
    await w
        .dialog()
        .getByText(/ does not allow /)
        .first()
        .scrollIntoViewIfNeeded()
        .catch(() => {});
    await w.picture("address-not-allowed");
    await w.close();
    await providerEdit(w, made.provider);
    await w.press("Test connection", w.dialog());
    const still = await tested(w);
    check(
        "leaving the form changed nothing: the saved provider still answers",
        still.passed,
        still.text,
    );
    await w.close();
}

async function modelsOff() {
    const w = owner;
    const route = (await tunnel(w)).routes.find((entry) => entry.name === made.endpoint);
    // Only an endpoint that commands use as well offers "Stop models".
    const shared = await w.api(
        "PATCH",
        `/v0/cluster/secrets/${route.secretId}`,
        { uses: ["egress", "inference"], mutationId: crypto.randomUUID() },
        { "if-match": route.version },
    );
    check("(set up: commands may use the endpoint too)", shared.status === 200, shared.status);
    const endpoints = async () => {
        await w.section("Tunnels");
        await w.press(new RegExp(`^${gym.GYM_TUNNEL_NAME}`));
        await w.press("Endpoints", w.dialog());
    };
    await endpoints();
    await w.press("Stop models", w.dialog());
    await w.dialog().getByRole("button", { name: "Allow models" }).first().waitFor();
    await w.picture("models-off");
    await w.close();
    await talk.back();
    await w.page.waitForTimeout(2000);
    await w.picture("model-gone-before-sending");
    const before = await talk.last();
    await talk.say("Are you there?");
    check(
        "the refused message says what to do",
        await w.waitText("This model is no longer available. Choose another one", MINUTE),
    );
    await w.picture("model-gone");
    await talk.pick(gym.GYM_PROVIDER_NAME);
    await w.press("Retry");
    await talk.streaming(before, 1);
    const now = await talk.over();
    check(
        "with another model chosen, Retry gets a reply",
        now.text !== "" && now.id !== before.id,
        now.text,
    );
    check("and goes to that one", w.seen.sentWith === gym.GYM_PROVIDER_ID, w.seen.sentWith);
    const times = await w.page
        .locator('[data-happy-desktop-ui="message"][data-own]')
        .filter({ hasText: "Are you there?" })
        .count();
    check("the message is there once", times === 1, times);
    await w.picture("model-gone-retried");
    await providerEdit(w, made.provider);
    await w.picture("models-off-provider");
    await w.close();
    await endpoints();
    await w.press("Allow models", w.dialog());
    check(
        "models can be allowed again",
        await w
            .dialog()
            .getByRole("button", { name: "Stop models" })
            .first()
            .waitFor()
            .then(
                () => true,
                () => false,
            ),
    );
    await w.close();
}

async function member() {
    const w = await windowOpen(gym.GYM_MEMBER);
    shownWindow = w;
    const names = [
        gym.GYM_PROVIDER_NAME,
        gym.GYM_ENDPOINT_NAME,
        made.provider,
        made.endpoint,
        gym.GYM_MODEL,
    ];
    const shown = (text) => names.filter((name) => text.includes(name)).join(", ");
    await w.section("Inference");
    await w.page.waitForTimeout(2000);
    check(
        "a member's accounts show nothing of it",
        shown(await w.body()) === "",
        shown(await w.body()),
    );
    await w.picture("member-inference");
    await w.section("Tunnels").catch(() => say("- a member has no Tunnels page"));
    await w.page.waitForTimeout(1500);
    const row = w.page.getByRole("button", { name: new RegExp(`^${gym.GYM_TUNNEL_NAME}`) });
    if (await row.isVisible()) {
        await row.click();
        await w.page.waitForTimeout(800);
        const sections = w.dialog().getByRole("button", { name: "Endpoints" });
        if (await sections.isVisible()) await sections.click();
    }
    check("nor do their tunnels", shown(await w.body()) === "", shown(await w.body()));
    await w.picture("member-tunnels");
    await w.close();
    for (const path of ["/v0/config", "/v0/tunnels", "/v0/cluster/secrets"]) {
        const answer = await w.api("GET", path);
        const text = JSON.stringify(answer.body);
        check(
            `the server tells them nothing in ${path}`,
            shown(text) === "",
            shown(text) || answer.status,
        );
    }
    await w.press("Back");
    await w.press(/^New Tab/);
    await w.page.getByPlaceholder(/^Message/).waitFor();
    // Someone without any model has no picker to open.
    const pill = w.page.getByRole("button", { name: /^Model:/ });
    if ((await pill.isVisible()) && (await pill.isEnabled())) {
        await pill.click();
        await w.page
            .getByRole("dialog", { name: "Model configuration" })
            .getByRole("button", { name: /^Model/ })
            .click();
        await w.page.waitForTimeout(700);
    }
    check("nor does their model picker", shown(await w.body()) === "", shown(await w.body()));
    await w.picture("member-picker");
    await done(w);
}

async function tunnelAdd() {
    const w = owner;
    await w.section("Tunnels");
    await w.press("Add tunnel");
    await w.fill("Name", "Check second tunnel");
    await w.picture("tunnel-add");
    const answered = w.page.waitForResponse(/\/v0\/tunnels\/join-tokens$/);
    await w
        .dialog()
        .getByRole("button")
        .filter({ hasText: /command|create|add/i })
        .last()
        .click();
    const command = w
        .dialog()
        .locator("code, pre, textarea")
        .filter({ hasText: /\S{12}/ })
        .first();
    check(
        "adding a tunnel gives a command to run there",
        await command.waitFor().then(
            () => true,
            () => false,
        ),
    );
    await w.page.waitForTimeout(500);
    await w.picture("tunnel-join-command");
    // The command the dialog shows is run, on this machine: the dialog then finds its tunnel by itself.
    const join = await (await answered).json();
    await control("join", "second-tunnel", {
        HAPPY_JOIN_URL: join.joinUrl,
        HAPPY_JOIN_TOKEN: join.token,
    });
    check(
        "the dialog says when it is connected",
        await w.waitText(/ is connected, on the machine /, 2 * MINUTE, w.dialog()),
    );
    await w.picture("tunnel-connected");
    await w.close();
}

/** Opens a provider at a public address, and picks the tunnel for it. */
async function moveOpen(w, name) {
    await providerEdit(w, name);
    await w.press("Through a tunnel", w.dialog());
}

async function move() {
    const w = owner;
    const body = {
        protocol: "openai_chat",
        baseUrl: "https://llm.example.com/v1",
        models: [{ id: model, name: model, contextWindow: 131072 }],
    };
    const ok = async (what, answer) =>
        check(`(set up: ${what})`, (await answer).status < 300, (await answer).status);
    const personal = "/v0/private/providers/private_checkmovetotunnel0000001";
    await ok(
        "a personal provider with a key",
        w.api("PUT", personal, { ...body, name: "Mine to move", apiKey: "sk-check-first-000001" }),
    );
    await moveOpen(w, "Mine to move");
    check(
        "the form says that the saved key goes",
        await w.waitText("This provider's saved key will be deleted."),
    );
    await w
        .dialog()
        .getByRole("radio", { name: new RegExp(`^${gym.GYM_ENDPOINT_NAME} `) })
        .check({ force: true });
    await w.picture("move-personal");
    await w.press("Save", w.dialog());
    const mine = await tested(w);
    check("moved to the tunnel, it answers", mine.passed, mine.text);
    await w.close();

    const team = "/v0/providers/check-team";
    await ok(
        "a team provider with a key",
        w.api("PUT", team, { ...body, name: "Team to move", apiKey: "sk-check-first-000002" }),
    );
    await ok(
        "and a second one",
        w.api("POST", `${team}/credentials`, {
            label: "Backup key",
            apiKey: "sk-check-second-00002",
        }),
    );
    const keys = async () => (await w.api("GET", `${team}/credentials`)).body.credentials;
    const before = await keys();
    const named = before.map(({ label }) => label).join(", ");
    await until(async () => w.page.getByText("Team to move").first().isVisible());
    // Only the move needs the keys: while they can't be read, anything else is still saved.
    const unread = (url) => url.pathname === `${team}/credentials`;
    await w.page.route(unread, (route) =>
        route.fulfill({ status: 503, json: { error: { code: "unavailable", message: "Later." } } }),
    );
    await providerEdit(w, "Team to move");
    await w.fill("Name", "Team to move on");
    await w.press("Save", w.dialog());
    const renamed = await until(
        async () => (await w.api("GET", team)).body.name === "Team to move on",
    );
    check("with its keys unreadable, a provider is still renamed", renamed);
    await until(async () => (await w.page.getByRole("dialog").count()) === 0);
    await moveOpen(w, "Team to move on");
    check(
        "but not moved",
        (await w.waitText("This provider's saved keys could not be read.")) &&
            (await w.dialog().getByRole("button", { name: "Save", exact: true }).isDisabled()),
    );
    await w.picture("move-keys-unread");
    await w.page.unroute(unread);
    await w.press("Try again", w.dialog());
    check("with several keys, the form names them", await w.waitText(named), named);
    await endpointAdd(w, { name: "Check team server", address: gym.GYM_MODEL_URL, secret: key });
    await w.press("Add endpoint", w.dialog());
    await w
        .dialog()
        .getByRole("radio", { name: /^Check team server / })
        .waitFor();
    await w.dialog().getByText(named).scrollIntoViewIfNeeded();
    await w.picture("move-team");
    const backup = before.find(({ label }) => label === "Backup key").id;
    await ok(
        "someone replaces a key meanwhile",
        w.api("PATCH", `${team}/credentials/${backup}`, { apiKey: "sk-check-replaced-002" }),
    );
    let saves = 0;
    w.page.on("request", (sent) => {
        if (sent.method() === "PUT" && sent.url().endsWith(team)) saves += 1;
    });
    await w.press("Save", w.dialog());
    check(
        "the move is stopped, and says why",
        await w.waitText("This provider's saved keys have changed since you opened it"),
    );
    await w.picture("move-keys-changed");
    await w.page.waitForTimeout(2000);
    check("it isn't sent again by itself", saves === 1, saves);
    const kept = (await w.api("GET", team)).body;
    check(
        "nothing was moved, and both keys are there",
        kept.tunnelRoute === null && (await keys()).length === 2,
    );
    await w.press("Save", w.dialog());
    const moved = await tested(w);
    check("saved again by the person, it is moved and answers", moved.passed, moved.text);
    check("its keys are gone", (await keys()).length === 0, (await keys()).length);
    await w.picture("move-team-done");
    await w.close();
}

async function done(w) {
    check(`the key never came back to the window (${w.name})`, !w.seen.key);
    check(
        `no error was thrown in the window (${w.name})`,
        w.seen.errors.length === 0,
        w.seen.errors[0] ?? "",
    );
}

const parts = [
    ["1", "A provider through the tunnel, from nothing", providerAdd],
    ["2", "A conversation: a streamed reply, and Stop", reply],
    ["3", "The tunnel stops, and starts again", tunnelStopped],
    ["4", "Edit; a wrong key; an address the tunnel doesn't allow", edit],
    ["5", "The model's endpoint is closed to models while a conversation uses it", modelsOff],
    ["6", "Another member", member],
    ["7", "Another tunnel, which joins while the dialog looks", tunnelAdd],
    ["8", "A provider with saved keys moves to a tunnel", move],
];
try {
    owner = await windowOpen(gym.GYM_OWNER);
    talk = conversation(owner);
    for (const [number, title, run] of parts) {
        if (only && !only.includes(number)) continue;
        say(`\n## ${number}. ${title}\n`);
        try {
            shownWindow = owner;
            await run();
        } catch (error) {
            check("the part ran to its end", false, error.message);
            await shownWindow.picture(`part-${number}-broke`).catch(() => {});
            // The next part starts from a clean window, and with everything running.
            await control("start", "tunnel").catch(() => {});
            await owner.page.reload().catch(() => {});
            await owner.page.waitForTimeout(3000);
        }
    }
    await done(owner);
} catch (error) {
    check("the owner's window opened", false, error.message);
} finally {
    await browser.close();
    await web.close();
    const verdict = failures === 0 ? "Everything passed." : `${failures} failed.`;
    await writeFile(
        join(out, "results.md"),
        `# Models behind a tunnel, in the app\n\n${verdict} ${pictures} pictures, ${Math.round((Date.now() - since) / MINUTE)} min.\n${lines.join("\n")}\n`,
    );
    console.log(`\n${verdict} ${join(out, "results.md")}`);
}
process.exit(failures === 0 ? 0 : 1);
