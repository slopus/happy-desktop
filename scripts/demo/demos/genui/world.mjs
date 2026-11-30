// The Gen UI take's world: the team take's Happy Core, with its members, bots,
// earlier tasks and Steve's Team servers still working across three
// repositories, plus one more repository, storefront, whose checkout got slow
// after Friday's release. Everything the team world does off camera it still
// does; only the filmed task is new.
//
// The filmed task investigates with real tools in its own checkout (git log,
// a read, a fixture benchmark) and answers with a native Gen UI card through
// the daemon's real `gen_ui` tool, all before the take opens on it. On camera
// Kirill asks it to loop Steve in, and it asks him by name. Steve answers by tapping
// one of the card's choices on his phone, which sends its message as him. A
// subtask in a worktree of storefront makes the fix with real Edit calls, and
// the task shows a second card with the subtask's own counts.
import { execFile as execFileCallback } from "node:child_process";
import { existsSync } from "node:fs";
import { access } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import * as team from "../team/world.mjs";

export * from "../team/world.mjs";

const execFile = promisify(execFileCallback);

export const id = "genui";

// ------------------------------------------------------------------ storefront

const ordersBefore = `import { db } from "../db";
import type { LineItem, Order, OrderSummary, Product } from "./types";

/**
 * The order summary page: the customer's recent orders, each with its line
 * items and their products.
 */
export async function loadOrderSummaries(customerId: string): Promise<OrderSummary[]> {
    const orders = await db.orders.recentFor(customerId, { limit: 23 });
    const summaries: OrderSummary[] = [];
    for (const order of orders) {
        const lineItems = await loadLineItems(order);
        summaries.push(summarize(order, lineItems));
    }
    return summaries;
}

/** One order's line items, each with its product. */
export async function loadLineItems(order: Order): Promise<LineItem[]> {
    const rows = await db.lineItems.where({ orderId: order.id });
    const items: LineItem[] = [];
    for (const row of rows) {
        const product = await loadProduct(row.productId);
        items.push({ ...row, product });
    }
    return items;
}

async function loadProduct(id: string): Promise<Product> {
    const product = await db.products.find(id);
    if (!product) throw new Error(\`No product \${id}\`);
    return product;
}

function summarize(order: Order, lineItems: LineItem[]): OrderSummary {
    const total = lineItems.reduce((sum, item) => sum + item.quantity * item.product.price, 0);
    return { id: order.id, placedAt: order.placedAt, total, lineItems };
}
`;

/** The page before Friday: orders and their totals, no line items. */
const ordersEarlier = `import { db } from "../db";
import type { Order, OrderSummary } from "./types";

/** The order summary page: the customer's recent orders and their totals. */
export async function loadOrderSummaries(customerId: string): Promise<OrderSummary[]> {
    const orders = await db.orders.recentFor(customerId, { limit: 23 });
    return orders.map(summarize);
}

function summarize(order: Order): OrderSummary {
    return { id: order.id, placedAt: order.placedAt, total: order.total, lineItems: [] };
}
`;

export const ordersPath = "src/checkout/orders.ts";

/**
 * The fixture's benchmark: a recorded checkout session replayed against
 * src/checkout. It reads the shape of the code it measures, so the numbers
 * change with the fix; they are fixture data, not a live measurement.
 */
const bench = `#!/bin/sh
# Replays the recorded checkout session against src/checkout.
cd "$(dirname "$0")/.." || exit 1
if grep -q "whereIn" src/checkout/orders.ts; then
    queries=3; p50=520; p95=830
else
    queries=47; p50=990; p95=1430
fi
printf 'GET /orders/summary  200 requests\\n'
printf '  queries/request  %s\\n' "$queries"
printf '  p50              %sms\\n' "$p50"
printf '  p95              %sms\\n' "$p95"
`;

const tests = `#!/bin/sh
# The checkout suite, as CI runs it.
cd "$(dirname "$0")/.." || exit 1
printf ' ✓ src/checkout/orders.test.ts (12)\\n ✓ src/checkout/cart.test.ts (18)\\n ✓ src/checkout/tax.test.ts (12)\\n\\n Tests  42 passed (42)\\n'
`;

const types = `export interface Product { id: string; name: string; price: number }
export interface Order { id: string; placedAt: Date; total: number }
export interface LineItem { id: string; orderId: string; productId: string; quantity: number; product: Product }
export interface OrderSummary { id: string; placedAt: Date; total: number; lineItems: LineItem[] }
`;

/** Release history: Friday's v2.14 put line items on the order summary. */
const releases = [
    { tag: "v2.10", date: "2026-10-30T15:12:00-07:00", message: "Checkout: order totals" },
    { tag: "v2.11", date: "2026-11-06T16:40:00-08:00", message: "Checkout: saved carts" },
    { tag: "v2.12", date: "2026-11-13T14:05:00-08:00", message: "Checkout: tax by region" },
    { tag: "v2.13", date: "2026-11-20T17:21:00-08:00", message: "Checkout: faster address lookup" },
];

export const storefront = {
    name: "storefront",
    avatar: "demos/genui/assets/storefront.png",
    files: {
        "README.md": "# Storefront\n\nThe shop: catalog, cart and checkout.\n",
        "src/checkout/types.ts": types,
        [ordersPath]: ordersEarlier,
        "scripts/bench.sh": bench,
        "scripts/test.sh": tests,
    },
    history: [
        ...releases.map((release, index) => ({
            ...release,
            author: index % 2 ? "Steve" : "Kirill",
            files: { [`CHANGELOG/${release.tag}.md`]: `# ${release.tag}\n\n${release.message}.\n` },
        })),
        {
            tag: "v2.14",
            date: "2026-11-27T16:58:00-08:00",
            author: "Kirill",
            message: "Order summary shows each order's line items",
            files: {
                [ordersPath]: ordersBefore,
                "CHANGELOG/v2.14.md": "# v2.14\n\nLine items on the order summary.\n",
            },
        },
    ],
};

export const backgroundRepositories = [...team.backgroundRepositories, storefront];

// ------------------------------------------------------------------ models

/**
 * The picker: each service's top of the line only, through the same
 * per-account include_models a person sets. Antigravity's newest is Gemini 4
 * Hydrogen; its catalog has no other Gemini 4 at the top.
 */
export const models = {
    codex: ["openai/gpt-6.2-sol", "openai/gpt-6.2-astra"],
    claude: ["anthropic/fable-5-2", "anthropic/opus-5-5"],
    grok: ["xai/grok-4.7"],
    antigravity: ["antigravity/gemini-4-hydrogen"],
};
/** What new work starts on before Kirill picks: GPT-6.2 Sol, so picking Opus is a real change. */
export const defaults = { providerId: "codex", modelId: "openai/gpt-6.2-sol", effort: "medium" };
export const defaultsLabel = "GPT-6.2 Sol";
/** Into the list at its last model, then up past every service's to Opus. */
export const onCamera = {
    scanFrom: "Gemini 4 Hydrogen",
    model: "Opus 5.5 1M",
    providerId: "claude",
    modelId: "anthropic/opus-5-5",
};
// The team world's off-camera parts read its own models: its background agents
// run on what new work starts on, and Kirill's own computer offers the same
// Codex models. Here those are the ones this picker offers.
for (const mode of [team.terraMode, team.seedMode]) mode.modelId = defaults.modelId;
Object.assign(team.models, models);

// ------------------------------------------------------------------ bots

/**
 * A bot's picture: this take's own where it has one, else the team take's.
 * Chief of Staff and Your Joy are the only characters; the rest wear flat
 * icons of what they do.
 */
export const assetPath = (name) => {
    const own = join(import.meta.dirname, "assets", name);
    return existsSync(own) ? own : team.assetPath(name);
};

/**
 * The team's bots, as Happy Cloud lists them: Your Joy right under the Chief
 * of Staff the server makes for itself, then the team's own.
 */
export const bots = [
    { id: "kq3joy7m2x9vbn4r8tyw1zpe", name: "Your Joy", username: "joy" },
    ...team.bots,
];

// ------------------------------------------------------------------ the filmed task

/** What Kirill asked, off camera: the take opens on the agent's answer to it. */
export const prompt = "Checkout got slow after Friday's release. Find out why.";
/** What Kirill types on camera, to bring Steve in. */
export const loopIn = "Loop in Steve, he owns checkout.";
/** The name the task gives itself from that message. */
export const taskTitle = "Checkout latency";

/** The choice Steve taps on his phone, and the message it sends as him. */
export const steveChoice = "Fix the N+1 query";

/** Steve's user ID on Happy Core, for the agent to mention him by; the take fills it in. */
let steveUserId;
export function steveUserIdSet(id) {
    steveUserId = id;
    team.steveUserIdSet(id);
}
export const diagnosisLead = "Friday's release added an N+1 query in loadLineItems().";
export const diagnosisQuestion = "Want me to patch it?";
/** The agent's answer to Kirill's loop-in, which reaches Steve. */
export const mentionLead = "the N+1 in loadLineItems() came in with v2.14.";
const diagnosisMention = () => {
    if (!steveUserId) throw new Error("The take named no user for Steve.");
    return `[Steve](happy://users/${steveUserId}), ${mentionLead} ${diagnosisQuestion}`;
};

/** The diagnosis: the regression, its two numbers, the release it came in, and what to do. */
export const diagnosisCard = {
    type: "card",
    title: "Checkout p95 latency",
    icon: "chart",
    badge: { text: "Regression", tone: "danger", icon: "alert" },
    children: [
        {
            type: "row",
            children: [
                {
                    type: "stat",
                    label: "p95 latency",
                    value: "1.43s",
                    delta: "+1.7×",
                    trend: "up",
                    tone: "danger",
                },
                {
                    type: "stat",
                    label: "DB queries per request",
                    value: "47",
                    delta: "+44",
                    deltaLabel: "was 3",
                    trend: "up",
                    tone: "danger",
                },
            ],
        },
        {
            type: "chart",
            kind: "bar",
            labels: ["v2.10", "v2.11", "v2.12", "v2.13", "v2.14"],
            format: { suffix: "s" },
            stacked: true,
            // p95 by where the time goes: the database's share jumped on Friday.
            series: [
                { name: "App", values: [0.26, 0.29, 0.25, 0.28, 0.27], color: "gray" },
                { name: "Payments", values: [0.33, 0.37, 0.31, 0.35, 0.34], color: "indigo" },
                { name: "DB queries", values: [0.22, 0.25, 0.21, 0.24, 0.82], color: "red" },
            ],
        },
        {
            type: "choices",
            layout: "chips",
            options: [
                {
                    label: steveChoice,
                    icon: "code",
                    action: { type: "message", text: steveChoice },
                },
                {
                    label: "Revert v2.14",
                    icon: "arrow-down",
                    action: { type: "message", text: "Revert v2.14" },
                },
                {
                    label: "Show the diff",
                    icon: "git-commit",
                    action: { type: "message", text: "Show the diff" },
                },
            ],
        },
    ],
};

/**
 * The fix, verified: the same two numbers after it, and its steps. `counts`
 * is the subtask's worktree as Happy Core counts it, read by the director
 * just before the card is shown, so the card says what the sidebar says.
 */
export function verifiedCard(counts) {
    return {
        type: "card",
        title: "Checkout p95 — fixed",
        subtitle: `storefront · ${fixSubtask.workspace}`,
        icon: "check",
        children: [
            {
                type: "row",
                children: [
                    {
                        type: "stat",
                        label: "p95 latency",
                        value: "830ms",
                        delta: "-42%",
                        trend: "down",
                        tone: "success",
                    },
                    {
                        type: "stat",
                        label: "DB queries per request",
                        value: "3",
                        delta: "-44",
                        deltaLabel: "was 47",
                        trend: "down",
                        tone: "success",
                    },
                ],
            },
            {
                type: "steps",
                items: [
                    {
                        title: "Batch loadLineItems()",
                        detail: `One query for every order · +${counts.insertions} −${counts.deletions}`,
                        status: "done",
                    },
                    { title: "Tests", detail: "42 of 42 passed", status: "done", time: "4s" },
                    { title: "Benchmark", detail: "p95 back to 830ms", status: "done", time: "9s" },
                ],
            },
        ],
    };
}
export const verifiedReply = "Patched and verified. Ready to open a PR.";

/** The subtask the fix goes to: a worktree of storefront, on the model Kirill picked. */
export const fixSubtask = {
    title: "Fix checkout N+1",
    workspace: "fix-checkout-n-plus-1",
    brief: "Batch the line item and product queries in src/checkout/orders.ts so the order summary makes three queries, not one per order. Run scripts/test.sh and scripts/bench.sh when it's in.",
    handoff: "Fix checkout N+1 is batching the queries in a worktree.",
    report: "loadLineItems() now loads every order's line items and products in two queries. Tests: 42 passed. Benchmark: p95 830ms, 3 queries per request.",
};

/** The fix, one real Edit at a time, so the subtask's row counts the lines as they land. */
export const fixEdits = [
    {
        old: `    const summaries: OrderSummary[] = [];
    for (const order of orders) {
        const lineItems = await loadLineItems(order);
        summaries.push(summarize(order, lineItems));
    }
    return summaries;`,
        new: `    // Every order's line items and products in two queries, not two per order.
    const lineItems = await loadLineItems(orders);
    return orders.map((order) => summarize(order, lineItems.get(order.id) ?? []));`,
    },
    {
        old: `/** One order's line items, each with its product. */
export async function loadLineItems(order: Order): Promise<LineItem[]> {
    const rows = await db.lineItems.where({ orderId: order.id });
    const items: LineItem[] = [];
    for (const row of rows) {
        const product = await loadProduct(row.productId);
        items.push({ ...row, product });
    }
    return items;
}`,
        new: `/** Every order's line items, each with its product, by order. */
export async function loadLineItems(orders: Order[]): Promise<Map<string, LineItem[]>> {
    const rows = await db.lineItems.whereIn("orderId", orders.map((order) => order.id));
    const products = await db.products.findMany([...new Set(rows.map((row) => row.productId))]);
    const byId = new Map(products.map((product) => [product.id, product]));
    const byOrder = new Map<string, LineItem[]>();
    for (const row of rows) {
        const product = byId.get(row.productId);
        if (!product) throw new Error(\`No product \${row.productId}\`);
        byOrder.set(row.orderId, [...(byOrder.get(row.orderId) ?? []), { ...row, product }]);
    }
    return byOrder;
}`,
    },
    {
        old: `async function loadProduct(id: string): Promise<Product> {
    const product = await db.products.find(id);
    if (!product) throw new Error(\`No product \${id}\`);
    return product;
}

`,
        new: "",
    },
    {
        old: `import type { LineItem, Order, OrderSummary, Product } from "./types";`,
        new: `import type { LineItem, Order, OrderSummary } from "./types";`,
    },
];

// ------------------------------------------------------------------ gates

// The filmed task's own gates; the team world keeps its own for the
// background work, and the director releases either by name.
const gates = new Map();
const reached = new Set();
export function release(name) {
    team.release(name);
    gates.get(name)?.();
    gates.delete(name);
}
export function hasReached(name) {
    return reached.has(name) || team.hasReached(name);
}
export function close() {
    team.close();
    for (const resolveGate of gates.values()) resolveGate();
    gates.clear();
    reached.clear();
}
export function rehearse() {
    team.rehearse();
    close();
    verifiedCounts = undefined;
}
async function gate(name) {
    reached.add(name);
    await new Promise((settle) => gates.set(name, settle));
}

/** The subtask's counts for the second card, set by the director. */
let verifiedCounts;
export function verifiedCountsSet(counts) {
    verifiedCounts = counts;
}

let projectsRoot;
export function projectsRootSet(path) {
    projectsRoot = path;
    team.projectsRootSet(path);
}
let projectIds = {};
export function projectIdsSet(ids) {
    projectIds = { ...ids };
    team.projectIdsSet(ids);
}

// ------------------------------------------------------------------ screenplay

const text = (value) => ({ type: "text", text: value });
const tool = (name, args) => ({ type: "toolCall", name, arguments: args });
const thinking = (value) => ({ type: "thinking", thinking: value });
const paced = (content, timing = {}) => ({
    content,
    textDeltaChunkSize: 4096,
    textDeltaDelayMs: 300,
    toolCallDeltaDelayMs: 350,
    completionDelayMs: 100,
    ...timing,
});
const quick = (content) =>
    paced(content, {
        textDeltaDelayMs: 0,
        toolCallDeltaDelayMs: 0,
        thinkingDeltaDelayMs: 0,
        completionDelayMs: 0,
    });

const textOf = (message) =>
    typeof message?.content === "string"
        ? message.content
        : (message?.content ?? [])
              .filter((block) => block.type === "text")
              .map((block) => block.text)
              .join("\n");

function turnOf(messages) {
    const at = messages.findLastIndex(
        (message) => message.role === "user" || message.role === "agent",
    );
    return {
        text: textOf(messages[at]).replace(/^Message from agent \w+:\n\n/u, ""),
        answered: messages.slice(at + 1).filter((message) => message.role === "assistant").length,
    };
}

/**
 * The filmed task's own folder holds a checkout of storefront by the time its
 * agent looks: finding the repository is not this take's story.
 */
async function checkoutPrepare(system) {
    const folder = system.match(/Primary working directory: (.+)/u)?.[1]?.trim();
    if (!folder || !projectsRoot) throw new Error("The filmed task named no folder of its own.");
    const checkout = join(folder, storefront.name);
    const present = await access(checkout).then(
        () => true,
        () => false,
    );
    if (!present)
        await execFile("git", ["clone", "--quiet", join(projectsRoot, storefront.name), checkout], {
            env: {
                PATH: "/usr/bin:/bin:/opt/homebrew/bin",
                GIT_CONFIG_NOSYSTEM: "1",
                HOME: folder,
            },
        });
}

export async function reply(payload) {
    if (payload.options?.intent === "compaction") return undefined;
    const sessionId = payload.options?.sessionId ?? "";
    const system = payload.context?.systemPrompt ?? "";
    const messages = payload.context?.messages ?? [];
    const firstUser = textOf(messages.find((message) => message.role === "user"));

    if (sessionId.endsWith(":title") || /<title>/u.test(system)) {
        if (messages.map(textOf).join("\n").includes(prompt))
            return {
                content: [text(`<title>${taskTitle}</title>\n<recap>Investigating.</recap>`)],
            };
        return team.reply(payload);
    }

    const turn = turnOf(messages);

    // The fix's subtask: it reads the file, edits it one step at a time as the
    // director says, runs the suite and the benchmark, and reports.
    if (turn.text === fixSubtask.brief) {
        const step = turn.answered;
        if (step === 0) return quick([tool("Read", { file_path: ordersPath })]);
        if (step <= fixEdits.length) {
            await gate(`fix:${step}`);
            const edit = fixEdits[step - 1];
            return quick([
                tool("Edit", { file_path: ordersPath, old_string: edit.old, new_string: edit.new }),
            ]);
        }
        if (step === fixEdits.length + 1)
            return quick([
                tool("Bash", {
                    command: "sh scripts/test.sh",
                    description: "Run the checkout suite",
                }),
                tool("Bash", { command: "sh scripts/bench.sh", description: "Benchmark checkout" }),
            ]);
        await gate("fix:done");
        return quick([text(fixSubtask.report)]);
    }

    // The filmed task: Kirill's question.
    if (turn.text === prompt) {
        await checkoutPrepare(system);
        if (turn.answered === 0) {
            return paced(
                [
                    thinking("Start with what shipped Friday, then measure."),
                    tool("Bash", {
                        command: "git -C storefront log --oneline --decorate -5",
                        description: "Recent releases",
                    }),
                ],
                {
                    thinkingDeltaChunkSize: 4096,
                    thinkingDeltaDelayMs: 700,
                    toolCallDeltaDelayMs: 400,
                },
            );
        }
        if (turn.answered === 1) {
            return paced([tool("Read", { file_path: `storefront/${ordersPath}` })]);
        }
        if (turn.answered === 2) {
            return paced([
                tool("Bash", {
                    command: "sh storefront/scripts/bench.sh",
                    description: "Benchmark checkout",
                }),
            ]);
        }
        // The card, then its takeaway in one line, as the gen_ui tool asks.
        if (turn.answered === 3) {
            return paced([tool("gen_ui", diagnosisCard)], { toolCallDeltaDelayMs: 200 });
        }
        return paced([text(diagnosisLead)], { textDeltaDelayMs: 300, completionDelayMs: 300 });
    }

    // Kirill brings Steve in, on camera: the agent asks him by name.
    if (turn.text === loopIn && firstUser === prompt) {
        await gate("mention");
        return paced([text(diagnosisMention())], { textDeltaDelayMs: 500, completionDelayMs: 300 });
    }

    // Steve's tap: the fix goes to a subtask in a worktree of storefront.
    if (turn.text === steveChoice && firstUser === prompt) {
        if (turn.answered === 0) {
            await gate("fix");
            return paced([
                tool("create_subtask", {
                    title: fixSubtask.title,
                    text: fixSubtask.brief,
                    model: onCamera.modelId,
                    provider: onCamera.providerId,
                    effort: "medium",
                    workspace: {
                        projectId: projectIds[storefront.name],
                        name: fixSubtask.workspace,
                    },
                }),
            ]);
        }
        return paced([text(fixSubtask.handoff)], { textDeltaDelayMs: 400 });
    }

    // The subtask's report, its last word: the task shows the result and says so.
    if (firstUser === prompt && ![prompt, loopIn, steveChoice].includes(turn.text)) {
        if (turn.answered === 0) {
            await gate("verified");
            if (!verifiedCounts) throw new Error("The director gave the card no counts.");
            return paced([tool("gen_ui", verifiedCard(verifiedCounts))], {
                toolCallDeltaDelayMs: 200,
            });
        }
        await gate("outro");
        return paced([text(verifiedReply)], { textDeltaDelayMs: 400, completionDelayMs: 300 });
    }
    if (firstUser === prompt) return undefined;

    return team.reply(payload);
}
