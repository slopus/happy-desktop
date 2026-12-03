import { expect, it } from "vitest";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentCloudAccounts,
    happyAgentCloudPoolDetail,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountsProps,
    type HappyAgentCloudPool,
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
    account("key", null, { plan: "API key" }),
    account("sam", 82),
    account("anna", 95),
    account("backup", null, { plan: "API key", enabled: false, state: "disabled" }),
];

const POOL: HappyAgentCloudPool = {
    accounts: 7,
    utilization: 64.6,
    windows: [
        { id: "fiveHour", durationMs: 5 * HOUR, utilization: 10 },
        { id: "weekly", durationMs: null, utilization: 64.6 },
    ],
};

function block(overrides: Partial<HappyAgentCloudAccountsProps> = {}) {
    return (
        <HappyAgentCloudAccounts
            accounts={ACCOUNTS}
            meta="Team · 9 accounts, 7 pooled"
            name="Codex"
            now={NOW}
            pool={POOL}
            tile={{ mark: "openai", tone: "green" }}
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

it("says the pool's accounts and windows on one line", () => {
    expect(happyAgentCloudPoolDetail(POOL)).toBe("7 accounts · 5 hours 10% · Week 65%");
});

it("folds the accounts to five and adds from one row", async () => {
    const view = createRenderer();
    const added: string[] = [];
    view.render(() => block({ onAccountAdd: () => added.push("add") }), {
        width: 1000,
        height: 900,
        padding: 16,
    });
    await view.ready();

    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(5);
    const more = ui(view.container, "happy-agent-cloud-accounts-more")[0]!;
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(more.textContent).toBe("Show all 9 accounts");

    more.click();
    await view.ready();
    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(9);
    expect(more.textContent).toBe("Show fewer");

    ui(view.container, "happy-agent-cloud-accounts-add")[0]!.click();
    expect(added).toEqual(["add"]);
}, 120_000);

it("dials the pool's total in its tone with each window beside it, and leaves a lone account without one", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div data-testid="pool">{block()}</div>
                <div data-testid="high">{block({ pool: { ...POOL, utilization: 91 } })}</div>
                <div data-testid="alone">
                    {block({ accounts: [ACCOUNTS[0]!], pool: { ...POOL, accounts: 1 } })}
                </div>
            </div>
        ),
        { width: 1000, height: 1600, padding: 16 },
    );
    await view.ready();

    const pool = view.$('[data-testid="pool"]').element;
    expect(ui(pool, "pool-dial-value")[0]!.textContent).toBe("65%");
    expect(ui(pool, "pool-dial")[0]!.dataset.tone).toBe("ample");
    const windows = ui(ui(pool, "happy-agent-cloud-pool")[0]!, "happy-agent-cloud-window");
    expect(windows.map((row) => row.textContent)).toEqual(["5 hours10%", "Week65%"]);
    // The pool's windows say no reset: each account's own does.
    expect(ui(pool, "happy-agent-cloud-window-reset")).toHaveLength(0);

    const high = view.$('[data-testid="high"]').element;
    expect(ui(high, "pool-dial")[0]!.dataset.tone).toBe("critical");

    const alone = view.$('[data-testid="alone"]').element;
    expect(ui(alone, "pool-dial")).toHaveLength(0);
    expect(ui(alone, "happy-agent-cloud-account")).toHaveLength(1);
}, 120_000);

it("ends each row with what it has used, and opens an account's windows with their resets", async () => {
    const view = createRenderer();
    const changes: [string, boolean][] = [];
    view.render(
        () =>
            block({
                defaultExpanded: true,
                onAccountEnabledChange: (id, enabled) => changes.push([id, enabled]),
                accountMenu: () => [{ kind: "item", id: "rename", label: "Rename" }],
            }),
        { width: 1000, height: 1200, padding: 16 },
    );
    await view.ready();

    const end = (id: string) => ui(rowOf(view.container, id), "happy-agent-cloud-account-end")[0]!;
    expect([end("jon").textContent, end("jon").dataset.tone]).toEqual(["55%", "ample"]);
    expect([end("sam").textContent, end("sam").dataset.tone]).toEqual(["82%", "warning"]);
    expect([end("ci").textContent, end("ci").dataset.tone]).toEqual(["100%", "critical"]);
    expect([end("key").textContent, end("key").dataset.tone]).toEqual(["API key", "off"]);
    expect([end("backup").textContent, end("backup").dataset.tone]).toEqual(["Off", "off"]);

    // Every row's end sits in the same column.
    const rights = ui(view.container, "happy-agent-cloud-account-end").map(
        (cell) => cell.getBoundingClientRect().right,
    );
    for (const right of rights) expect(right).toBeCloseTo(rights[0]!, 0);

    const ci = rowOf(view.container, "ci");
    const button = ci.querySelector("button")!;
    button.click();
    await view.ready();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const detail = ui(ci, "happy-agent-cloud-account-detail")[0]!;
    expect(ui(detail, "happy-agent-cloud-window").map((row) => row.textContent)).toEqual([
        "5 hours10%resets 4:40 PM",
        "Week100%resets Sun 2:40 PM",
    ]);
    expect(ui(detail, "happy-agent-cloud-account-plan")[0]!.textContent).toBe(
        "Pro · Resting until 4:00 PM",
    );

    detail.querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    expect(changes).toEqual([["ci", false]]);

    // Opening another account folds this one.
    rowOf(view.container, "maya").querySelector("button")!.click();
    await view.ready();
    expect(ui(ci, "happy-agent-cloud-account-detail")).toHaveLength(0);
    expect(
        ui(rowOf(view.container, "maya"), "happy-agent-cloud-account-plan")[0]!.textContent,
    ).toBe("Pro");
}, 120_000);
