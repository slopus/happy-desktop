import { expect, it } from "vitest";
import "../../styles.css";
import { PoolDial } from "../../PoolDial";
import { createRenderer } from "../../testing";
import {
    HappyAgentCloudAccounts,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountsProps,
    type HappyAgentCloudHistory,
    type HappyAgentCloudPool,
} from "./HappyAgentCloudAccounts";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 10, 29, 17, 40);
const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;

function account(
    id: string,
    remaining: number | null,
    status: HappyAgentCloudAccount["status"],
    extra: Partial<HappyAgentCloudAccount> = {},
): HappyAgentCloudAccount {
    return {
        id,
        label: `${id}@northwind.dev`,
        plan: "Pro",
        state: "ready",
        enabled: true,
        metered: remaining !== null,
        remaining,
        windows:
            remaining === null
                ? []
                : [
                      { id: "fiveHour", remaining, resetsAt: NOW + 2 * HOUR },
                      { id: "weekly", remaining: 90, resetsAt: NOW + 4 * 24 * HOUR },
                  ],
        resetsAt: remaining === null ? null : NOW + 2 * HOUR,
        status,
        ...extra,
    };
}

/** Nine accounts: five shown, and of the four behind the fold one is low and one spent. */
const ACCOUNTS: readonly HappyAgentCloudAccount[] = [
    account("maya", 80, "normal"),
    account("jon", 67, "normal"),
    account("research", 50, "normal"),
    account("ci", 0, "bad", { state: "cooling", coolingUntil: NOW + 80 * 60_000 }),
    account("design", 80, "normal"),
    account("key", null, "unknown", { plan: "API key" }),
    account("sam", 3, "warn"),
    account("anna", 0, "bad", { state: "cooling" }),
    account("backup", null, "unknown", { plan: "API key", enabled: false, state: "disabled" }),
];

const HOLDING: HappyAgentCloudPool = {
    accounts: 7,
    capacity: 46.2,
    burnPerHour: 5.8,
    projected: 28.4,
    status: "normal",
    emptyAt: null,
    nextResetAt: NOW + 2 * HOUR,
    nextResetRegen: 11.2,
};

const RUNNING_DRY: HappyAgentCloudPool = {
    accounts: 6,
    capacity: 5.9,
    burnPerHour: 2.1,
    projected: 0,
    status: "bad",
    emptyAt: NOW + 2 * HOUR + 25 * 60_000,
    nextResetAt: NOW + 51 * HOUR,
    nextResetRegen: 15.1,
};

/** ci@ over the last day: three readings, a gap, and a reset that gave it 60 points. */
const HISTORY: HappyAgentCloudHistory = {
    from: NOW - 24 * HOUR,
    pool: [
        { at: NOW - 2 * HOUR, capacity: 50, burnPerHour: 5, projected: 30, status: "normal" },
        { at: NOW - HOUR, capacity: 48, burnPerHour: 5.5, projected: 29, status: "normal" },
        { at: NOW, capacity: 46.2, burnPerHour: 5.8, projected: 28.4, status: "normal" },
    ],
    accounts: new Map([
        [
            "ci",
            [
                { at: NOW - 10 * HOUR, remaining: 4 },
                { at: NOW - 9 * HOUR, remaining: 64 },
                { at: NOW - 3 * HOUR, remaining: 20 },
            ],
        ],
    ]),
    resets: [
        { accountId: "ci", at: NOW - 9 * HOUR, gained: 60 },
        { accountId: "jon", at: NOW - 5 * HOUR, gained: 2 },
    ],
};

function block(overrides: Partial<HappyAgentCloudAccountsProps> = {}) {
    return (
        <HappyAgentCloudAccounts
            accounts={ACCOUNTS}
            history={HISTORY}
            horizonMs={5 * HOUR}
            meta="Team · 9 accounts, 7 pooled"
            name="Codex"
            now={NOW}
            pool={HOLDING}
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

it("folds the accounts to five, says how many hidden ones are low, and opens the rest in place", async () => {
    const view = createRenderer();
    const added: string[] = [];
    view.render(() => block({ onAccountAdd: () => added.push("add") }), {
        width: 760,
        height: 900,
        padding: 16,
    });
    await view.ready();

    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(5);
    const more = ui(view.container, "happy-agent-cloud-accounts-more")[0]!;
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(more.textContent).toContain("Show all 9 accounts");
    // sam@ and anna@ are behind the fold; ci@, though spent, is shown and not counted again.
    expect(ui(view.container, "happy-agent-cloud-accounts-more-low")[0]!.textContent).toBe(
        "2 more low",
    );
    // No per-row buttons: one row is one button, and the provider adds accounts from one row.
    expect(view.container.querySelectorAll(".happy-agent-cloud-account button")).toHaveLength(5);

    more.click();
    await view.ready();
    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(9);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(more.textContent).toBe("Show fewer");
    expect(ui(view.container, "happy-agent-cloud-accounts-more-low")).toHaveLength(0);

    ui(view.container, "happy-agent-cloud-accounts-add")[0]!.click();
    expect(added).toEqual(["add"]);
}, 120_000);

it("reads the pool on its dial and words its forecast, and leaves a lone account without one", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div data-testid="holding">{block()}</div>
                <div data-testid="dry">{block({ pool: RUNNING_DRY })}</div>
                <div data-testid="alone">
                    {block({
                        accounts: [ACCOUNTS[0]!],
                        pool: { ...HOLDING, accounts: 1 },
                    })}
                </div>
            </div>
        ),
        { width: 760, height: 1800, padding: 16 },
    );
    await view.ready();

    const holding = view.$('[data-testid="holding"]').element;
    expect(ui(holding, "pool-dial-value")[0]!.textContent).toBe("46%");
    expect(ui(holding, "pool-dial-forecast")[0]!.textContent).toBe("28% in 5h");
    expect(ui(holding, "pool-dial")[0]!.dataset.status).toBe("normal");
    // Burn eats what is left down to the line: a pale stretch, no dots.
    expect(ui(holding, "pool-dial-burn")).toHaveLength(1);
    expect(ui(holding, "pool-dial-regen")).toHaveLength(0);
    expect(ui(holding, "happy-agent-cloud-pool-verdict")[0]!.textContent).toBe(
        "Holds for the next 5 hours",
    );
    expect(holding.textContent).toContain("Next reset in 2 hours, +11%");

    const dry = view.$('[data-testid="dry"]').element;
    expect(ui(dry, "pool-dial")[0]!.dataset.status).toBe("bad");
    expect(ui(dry, "pool-dial-forecast")[0]!.textContent).toBe("empty in 2h 25m");
    expect(ui(dry, "happy-agent-cloud-pool-verdict")[0]!.textContent).toBe(
        "Runs dry before a reset refills it",
    );

    const alone = view.$('[data-testid="alone"]').element;
    expect(ui(alone, "pool-dial")).toHaveLength(0);
    expect(ui(alone, "happy-agent-cloud-account")).toHaveLength(1);
}, 120_000);

it("gives an account one tone, and opens its windows, its day and its switch under it", async () => {
    const view = createRenderer();
    const changes: [string, boolean][] = [];
    view.render(
        () =>
            block({
                onAccountEnabledChange: (id, enabled) => changes.push([id, enabled]),
                accountMenu: () => [{ kind: "item", id: "rename", label: "Rename" }],
            }),
        { width: 760, height: 1100, padding: 16 },
    );
    await view.ready();

    const ci = rowOf(view.container, "ci");
    // Spent and resting: the ring and the line's dot are both critical, never amber beside red.
    expect(ui(ci, "usage-ring")[0]!.dataset.tone).toBe("critical");
    const line = ui(ci, "happy-agent-cloud-account-line")[0]!;
    expect(line.dataset.tone).toBe("danger");
    expect(line.textContent).toBe("Resting until 11:00 AM");
    expect(ui(rowOf(view.container, "maya"), "usage-ring")[0]!.dataset.tone).toBe("ample");

    const button = ci.querySelector("button")!;
    button.click();
    await view.ready();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const detail = ui(ci, "happy-agent-cloud-account-detail")[0]!;
    expect(ui(detail, "happy-agent-cloud-account-window").map((row) => row.textContent)).toEqual([
        "5 hours0%resets in 2 hours",
        "Week90%resets Thu 9:40 AM",
    ]);
    // Its day: one series with a dot per reading, and only the reset that gave it something back.
    const chart = ui(detail, "usage-history-chart")[0]!;
    expect(chart.querySelectorAll(".happy-usage-history__dot")).toHaveLength(3);
    expect(chart.querySelector(".happy-usage-history__legend")).toBeNull();
    const labels = [...chart.querySelectorAll(".happy-usage-history__marker-label")].map(
        (label) => label.textContent,
    );
    expect(labels).toContain("Reset 12:40 AM");
    expect(labels).toContain("Resets 11:40 AM");

    const toggle = detail.querySelector<HTMLButtonElement>('[role="switch"]')!;
    toggle.click();
    expect(changes).toEqual([["ci", false]]);

    // Opening another account folds this one.
    rowOf(view.container, "maya").querySelector("button")!.click();
    await view.ready();
    expect(ui(ci, "happy-agent-cloud-account-detail")).toHaveLength(0);
}, 120_000);

it("draws the dial's burn as a pale stretch, and dots where resets give back more", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", gap: "16px" }}>
                <PoolDial capacity={46} forecast="28% in 5h" projected={28} />
                <PoolDial capacity={30} forecast="52% in 5h" projected={52} />
                <PoolDial />
            </div>
        ),
        { width: 520, height: 200, padding: 16 },
    );
    await view.ready();

    const [burning, refilling, unread] = ui(view.container, "pool-dial");
    expect(ui(burning!, "pool-dial-burn")).toHaveLength(1);
    expect(ui(burning!, "pool-dial-regen")).toHaveLength(0);
    expect(burning!.getAttribute("aria-label")).toBe("46% of the pool left; 28% in 5h");

    expect(ui(refilling!, "pool-dial-burn")).toHaveLength(0);
    expect(ui(refilling!, "pool-dial-regen")).toHaveLength(1);
    // The fill stops at what is left now; the line marks where resets take it.
    expect(ui(refilling!, "pool-dial-line")).toHaveLength(1);

    expect(ui(unread!, "pool-dial-value")[0]!.textContent).toBe("—");
    expect(ui(unread!, "pool-dial-line")).toHaveLength(0);
    expect(ui(unread!, "pool-dial-fill")).toHaveLength(0);
}, 120_000);
