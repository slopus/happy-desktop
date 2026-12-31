import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentCloudAccounts,
    happyAgentCloudColumns,
    happyAgentCloudPoolDetail,
    happyAgentCloudPoolSummary,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountsProps,
    type HappyAgentCloudPool,
    type HappyAgentCloudSection,
} from "./HappyAgentCloudAccounts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Wednesday 25 November 2026, 2:40 PM in Los Angeles. */
const NOW = Date.UTC(2026, 10, 25, 22, 40);
const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;

function account(
    id: string,
    utilization: number | null,
    extra: Partial<HappyAgentCloudAccount> = {},
): HappyAgentCloudAccount {
    return {
        id,
        label: `${id}@northwind.dev`,
        plan: "Pro",
        auth: "signIn",
        state: "ready",
        enabled: true,
        metered: utilization !== null,
        utilization,
        windows:
            utilization === null
                ? []
                : [
                      {
                          id: "fiveHour",
                          durationMs: 5 * HOUR,
                          utilization: 10,
                          resetsAt: NOW + 2 * HOUR,
                      },
                      {
                          id: "weekly",
                          durationMs: 7 * DAY,
                          utilization,
                          resetsAt: NOW + 4 * DAY,
                      },
                  ],
        ...extra,
    };
}

const ACCOUNTS: readonly HappyAgentCloudAccount[] = [
    account("maya", 40),
    account("jon", 55),
    account("research", 30),
    account("ci", 100, { state: "cooling", coolingUntil: NOW + 80 * MINUTE }),
    account("design", 50),
    account("key", null, { auth: "apiKey", plan: undefined }),
    account("sam", 82),
    account("anna", 95, { state: "invalid" }),
    account("backup", null, { auth: "apiKey", plan: undefined, enabled: false }),
];

const POOL: HappyAgentCloudPool = {
    accounts: 7,
    utilization: 64.6,
    windows: [
        { id: "fiveHour", durationMs: 5 * HOUR, utilization: 10 },
        { id: "weekly", durationMs: null, utilization: 64.6 },
    ],
};

function section(overrides: Partial<HappyAgentCloudSection> = {}): HappyAgentCloudSection {
    return {
        id: "codex",
        name: "Codex",
        tile: { mark: "openai", tone: "green" },
        pool: POOL,
        accounts: ACCOUNTS,
        columns: ["weekly", "fiveHour"],
        ...overrides,
    };
}

function block(overrides: Partial<HappyAgentCloudAccountsProps> = {}) {
    return (
        <HappyAgentCloudAccounts
            id="team"
            meta="Team pool · 9 accounts · 1 signed out · 1 paused"
            name="Default"
            now={NOW}
            sections={[section()]}
            tile={{ ionicon: "layers-outline", tone: "indigo" }}
            zone={ZONE}
            {...overrides}
        />
    );
}

const ui = (root: ParentNode, name: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-happy-desktop-ui="${name}"]`),
];

const rowOf = (root: ParentNode, id: string) =>
    ui(root, "happy-agent-cloud-account").find((row) =>
        row.textContent?.includes(`${id}@northwind.dev`),
    )!;

/** A row's quota cells as read: what is left, then when it resets. */
const cells = (row: HTMLElement) =>
    ui(row, "happy-agent-cloud-window").map((cell) => [cell.textContent, cell.dataset.tone]);

it("says the pool's accounts and windows, and what each has left, in table order", () => {
    expect(happyAgentCloudPoolDetail(POOL)).toBe("7 accounts · 5 hours 10% · Week 65%");
    expect(happyAgentCloudPoolSummary(POOL)).toEqual({
        left: 35,
        detail: "7 accounts · Weekly 35% left · Session 90% left",
    });
    expect(
        happyAgentCloudColumns(["monthly", "fiveHour", "fableWeekly", "weekly", "fiveHour"]),
    ).toEqual(["weekly", "fiveHour", "fableWeekly", "monthly"]);
});

it("lists every account, dials what each vendor has left, and adds from one row", async () => {
    const view = createRenderer();
    const added: string[] = [];
    view.render(() => block({ onAccountAdd: () => added.push("add") }), {
        width: 1000,
        height: 900,
        padding: 16,
    });
    await view.ready();

    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(9);
    expect(ui(view.container, "happy-agent-cloud-accounts-more")).toHaveLength(0);
    const dials = ui(view.container, "pool-dial");
    expect(dials.map((dial) => [dial.getAttribute("aria-label"), dial.dataset.tone])).toEqual([
        ["Codex · 35% left", "ample"],
    ]);

    ui(view.container, "happy-agent-cloud-accounts-add")[0]!.click();
    expect(added).toEqual(["add"]);
}, 120_000);

it("says why an empty group has nothing, beside the button that adds one", async () => {
    const view = createRenderer();
    const added: string[] = [];
    view.render(
        () =>
            block({
                sections: [],
                empty: "You don't have any personal-only accounts set up",
                onAccountAdd: () => added.push("add"),
            }),
        { width: 1000, height: 300, padding: 16 },
    );
    await view.ready();

    const empty = ui(view.container, "happy-agent-cloud-accounts-empty")[0]!;
    expect(empty.firstElementChild!.textContent).toBe(
        "You don't have any personal-only accounts set up",
    );
    expect(ui(view.container, "pool-dial")).toHaveLength(0);
    expect(ui(view.container, "happy-agent-cloud-accounts-add")).toHaveLength(0);
    empty.querySelector<HTMLButtonElement>('button[aria-label="Add account"]')!.click();
    expect(added).toEqual(["add"]);
}, 120_000);

it("reads each window as what is left, with its reset, and says why a row has none", async () => {
    const view = createRenderer();
    view.render(() => block(), { width: 1000, height: 1000, padding: 16 });
    await view.ready();

    const head = ui(view.container, "happy-agent-cloud-table-head")[0]!;
    expect([...head.children].map((cell) => cell.textContent)).toEqual([
        "Account",
        "Weekly",
        "Session",
    ]);

    // The pool's mean, as left, with no reset of its own.
    const average = ui(view.container, "happy-agent-cloud-pool")[0]!;
    expect(average.textContent).toContain("AverageMean of 7 accounts");
    expect(cells(average)).toEqual([
        ["35%", "ample"],
        ["90%", "ample"],
    ]);
    expect(ui(average, "happy-agent-cloud-window-reset")).toHaveLength(0);

    expect(cells(rowOf(view.container, "maya"))).toEqual([
        ["60%resets Sun 2:40 PM", "ample"],
        ["90%resets 4:40 PM", "ample"],
    ]);
    expect(cells(rowOf(view.container, "sam"))[0]).toEqual(["18%resets Sun 2:40 PM", "warning"]);
    expect(cells(rowOf(view.container, "ci"))[0]).toEqual(["0%resets Sun 2:40 PM", "critical"]);

    // Under each name: its plan, how it signs in, and what it is doing.
    const sub = (id: string) =>
        ui(rowOf(view.container, id), "happy-agent-cloud-account-sub")[0]!.textContent;
    expect(sub("maya")).toBe("Pro · Sign-in");
    expect(sub("ci")).toBe("Pro · Sign-in · Resting until 4:00 PM");
    expect(sub("key")).toBe("API key");

    const status = (id: string) => {
        const cell = ui(rowOf(view.container, id), "happy-agent-cloud-account-status")[0]!;
        return [cell.textContent, cell.dataset.tone];
    };
    expect(status("key")).toEqual(["Ready", "ready"]);
    expect(status("anna")).toEqual(["Signed out", "critical"]);
    expect(status("backup")).toEqual(["Disabled", "off"]);
    expect(rowOf(view.container, "backup").hasAttribute("data-paused")).toBe(true);
}, 120_000);

it("leaves a lone account without an average, and strips its vendor from a name", async () => {
    const view = createRenderer();
    view.render(
        () =>
            block({
                sections: [
                    section({
                        accounts: [{ ...ACCOUNTS[0]!, label: "Codex Maya" }],
                        pool: { ...POOL, accounts: 1 },
                    }),
                ],
            }),
        { width: 1000, height: 400, padding: 16 },
    );
    await view.ready();

    expect(ui(view.container, "happy-agent-cloud-pool")).toHaveLength(0);
    const row = ui(view.container, "happy-agent-cloud-account")[0]!;
    expect(row.getAttribute("aria-label")).toBe("Maya, Weekly 60% left, Session 90% left, Sign-in");
}, 120_000);

it("lines Weekly and Session up from vendor to vendor, and first lines up across each row", async () => {
    const view = createRenderer();
    view.render(
        () =>
            block({
                sections: [
                    section(),
                    section({
                        id: "claude",
                        name: "Claude Code",
                        columns: ["weekly", "fiveHour", "fableWeekly"],
                    }),
                ],
            }),
        { width: 1000, height: 1600, padding: 16 },
    );
    await view.ready();

    const [two, three] = ui(view.container, "happy-agent-cloud-table-head").map((head) =>
        [...head.children].map((cell) => cell.getBoundingClientRect().left),
    );
    expect(two![1]).toBeCloseTo(three![1]!, 0);
    expect(two![2]).toBeCloseTo(three![2]!, 0);

    // A row with a second line under its value and a row without one start alike.
    const tops = (id: string) => {
        const row = rowOf(view.container, id);
        return [
            row.querySelector(".happy-agent-cloud-account__name")!.getBoundingClientRect().top -
                row.getBoundingClientRect().top,
            row.children[1]!.getBoundingClientRect().top - row.getBoundingClientRect().top,
        ];
    };
    expect(tops("maya")).toEqual(tops("key"));
}, 120_000);

it("shows a row's edit button on hover, then its drag handle at the edge where it may be ordered", async () => {
    const view = createRenderer();
    const enabled: [string, boolean][] = [];
    const selected: [string, string][] = [];
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div data-testid="ordered">
                    {block({
                        sections: [
                            section({
                                accountMenu: () => [
                                    { kind: "item", id: "rename", label: "Rename" },
                                ],
                                onAccountEnabledChange: (id, value) => enabled.push([id, value]),
                                onAccountMenuSelect: (id, item) => selected.push([id, item]),
                                onAccountsOrder: () => undefined,
                            }),
                        ],
                    })}
                </div>
                <div data-testid="fixed">{block()}</div>
            </div>
        ),
        { width: 1000, height: 1800, padding: 16 },
    );
    await view.ready();

    const ordered = view.$('[data-testid="ordered"]').element;
    const maya = rowOf(ordered, "maya");
    const actions = maya.querySelector<HTMLElement>(".happy-agent-cloud-account__actions")!;
    actions.style.setProperty("transition", "none");
    expect(getComputedStyle(actions).opacity).toBe("0");
    await userEvent.hover(maya);
    expect(getComputedStyle(actions).opacity).toBe("1");

    const edit = actions.querySelector<HTMLButtonElement>(
        'button[aria-label="Edit maya@northwind.dev"]',
    )!;
    const handle = ui(actions, "happy-agent-cloud-account-drag")[0]!;
    // The pencil first; the handle at the row's very right edge, four rows of two dots.
    expect(handle.getBoundingClientRect().left).toBeGreaterThan(edit.getBoundingClientRect().right);
    expect(maya.getBoundingClientRect().right - handle.getBoundingClientRect().right).toBe(6);
    expect(handle.children).toHaveLength(2);
    // Where the order is not kept, no handle.
    expect(
        ui(view.$('[data-testid="fixed"]').element, "happy-agent-cloud-account-drag"),
    ).toHaveLength(0);

    const items = async () => {
        edit.click();
        await view.ready();
        return ui(view.container, "menu-item");
    };
    const first = await items();
    expect(first.map((item) => ui(item, "menu-item-label")[0]!.textContent)).toEqual([
        "Pause",
        "Rename",
    ]);
    first[0]!.click();
    await view.ready();
    expect(enabled).toEqual([["maya", false]]);

    (await items())[1]!.click();
    await view.ready();
    expect(selected).toEqual([["maya", "rename"]]);
}, 120_000);

it("moves the other rows out of the way while one is dragged, and keeps the order it is let go in", async () => {
    const view = createRenderer();
    const orders: (readonly string[])[] = [];
    view.render(
        () =>
            block({
                sections: [
                    section({
                        accounts: ACCOUNTS.slice(0, 4),
                        onAccountsOrder: (ids) => orders.push(ids),
                    }),
                ],
            }),
        { width: 1000, height: 600, padding: 16 },
    );
    await view.ready();

    await userEvent.dragAndDrop(rowOf(view.container, "maya"), rowOf(view.container, "research"));
    await view.ready();
    expect(orders).toEqual([["jon", "research", "maya", "ci"]]);
}, 120_000);

it("shows key health, retry times and latest errors without subscription columns", async () => {
    const key = (id: string, fields: Partial<HappyAgentCloudAccount>) =>
        account(id, null, { auth: "apiKey", plan: undefined, ...fields });
    const accounts = [
        key("prod", {
            state: "cooling",
            reason: "usage_limit",
            lastErrorAt: NOW,
            lastErrorKind: "network",
        }),
        key("lab", { state: "cooling", reason: "rate_limited", coolingUntil: NOW + HOUR }),
        key("staging", { state: "invalid", lastErrorAt: NOW }),
        key("spare", { state: "disabled" }),
        key("daily", { lastErrorKind: "network" }),
        key("gateway", { lastErrorAt: NOW - MINUTE, lastErrorKind: "network" }),
        key("lab2", { lastErrorAt: NOW - 2 * MINUTE, lastErrorKind: "transient" }),
        key("proxy", { lastErrorAt: NOW - 3 * MINUTE, lastErrorKind: "invalid_response" }),
        key("fallback", { lastErrorAt: NOW - MINUTE }),
        key("unknown", { state: "cooling", reason: "rate_limited" }),
    ];
    const view = createRenderer();
    view.render(
        () => block({ sections: [section({ name: "OpenAI", accounts, columns: [], pool: null })] }),
        { width: 720, height: 600, padding: 16 },
    );
    await view.ready();
    const statuses = ui(view.container, "happy-agent-cloud-account-status");
    expect(statuses.map((cell) => cell.textContent)).toEqual([
        "Out of quota",
        "Rate limited",
        "Invalid key",
        "Disabled",
        "Ready",
        "Network error",
        "Temporary provider error",
        "Invalid response",
        "Recent error",
        "Rate limited",
    ]);
    for (const cell of statuses) {
        expect(cell.getBoundingClientRect().height).toBe(18);
        expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth);
        expect(cell.closest("[aria-label]")?.getAttribute("aria-label")).toContain(
            cell.textContent,
        );
    }
    expect(
        ui(view.container, "happy-agent-cloud-account-time").map((cell) => cell.textContent),
    ).toEqual(["Retry 3:40 PM", "2:39 PM", "2:38 PM", "2:37 PM", "2:39 PM"]);
}, 120_000);
