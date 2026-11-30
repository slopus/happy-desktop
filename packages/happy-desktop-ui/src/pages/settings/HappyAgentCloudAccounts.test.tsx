import { expect, it } from "vitest";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentCloudAccounts,
    happyAgentCloudPoolSentence,
    happyAgentCloudUsageFrame,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountSeries,
    type HappyAgentCloudAccountsProps,
    type HappyAgentCloudHistory,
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
    status: HappyAgentCloudAccount["status"],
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
        burn: utilization,
        peak: utilization,
        juice: null,
        juiceBase: null,
        juiceEstimated: false,
        costPerPercent: null,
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
        status,
        ...extra,
    };
}

/** Nine accounts: five shown, and of the four behind the fold two are tight. */
const ACCOUNTS: readonly HappyAgentCloudAccount[] = [
    account("maya", 40, "normal"),
    account("jon", 55, "normal"),
    account("research", 30, "normal"),
    account("ci", 100, "bad", { state: "cooling", coolingUntil: NOW + 80 * MINUTE }),
    account("design", 50, "normal"),
    account("key", null, "unknown", { plan: "API key" }),
    account("sam", 82, "warn"),
    account("anna", 95, "bad"),
    account("backup", null, "unknown", { plan: "API key", enabled: false, state: "disabled" }),
];

const EASING: HappyAgentCloudPool = {
    accounts: 7,
    utilization: 47,
    burn: 28,
    peak: 49,
    peakAt: NOW + HOUR,
    status: "normal",
    availability: "normal",
    saturatesAt: null,
    blockedHours: 0,
};

const TIGHT: HappyAgentCloudPool = {
    accounts: 6,
    utilization: 45,
    burn: 76,
    peak: 100,
    peakAt: NOW + 3 * DAY,
    status: "warn",
    availability: "warn",
    // Saturday 1:20 PM in Los Angeles, for most of two and a half days.
    saturatesAt: Date.UTC(2026, 10, 28, 21, 20),
    blockedHours: 62,
};

/** A steady line before now, its burn known only after the first hour, and a flat forecast. */
function series(level: number): HappyAgentCloudAccountSeries {
    const { from } = happyAgentCloudUsageFrame(NOW, ZONE);
    const observed = [];
    for (let at = from; at <= NOW; at += 10 * MINUTE)
        observed.push({ at, utilization: level, burn: at < from + HOUR ? null : level - 5 });
    const forecast = [];
    for (let at = NOW; at <= NOW + 15 * DAY; at += 10 * MINUTE)
        forecast.push({ at, utilization: level });
    return {
        observed,
        forecast,
        resets: [
            // Monday's weekly reset, its five-hour ones, and next week's, expected.
            { at: NOW - 2 * DAY, windowId: "weekly", predicted: false, gained: 60 },
            { at: NOW - 3 * HOUR, windowId: "fiveHour", predicted: false, gained: 12 },
            { at: NOW - 8 * HOUR, windowId: "fiveHour", predicted: false, gained: 2 },
            { at: NOW + 5 * DAY, windowId: "weekly", predicted: true, gained: 50 },
        ],
    };
}

const HISTORY: HappyAgentCloudHistory = {
    pool: series(47),
    accounts: new Map(ACCOUNTS.map((entry) => [entry.id, series(entry.utilization ?? 0)])),
};

function block(overrides: Partial<HappyAgentCloudAccountsProps> = {}) {
    return (
        <HappyAgentCloudAccounts
            accounts={ACCOUNTS}
            history={HISTORY}
            meta="Team · 9 accounts, 7 pooled"
            name="Codex"
            now={NOW}
            pool={EASING}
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

it("frames this week with the three days before and all of next, moving on at Monday midnight", () => {
    const { from, to } = happyAgentCloudUsageFrame(NOW, ZONE);
    // Friday 20 November to Monday 7 December, midnight in Los Angeles.
    expect(from).toBe(Date.UTC(2026, 10, 20, 8));
    expect(to).toBe(Date.UTC(2026, 11, 7, 8));
    expect(happyAgentCloudUsageFrame(Date.UTC(2026, 10, 30, 8, 20), ZONE).from).toBe(
        Date.UTC(2026, 10, 27, 8),
    );
});

it("says how the week goes in one sentence, from when the pool runs out", () => {
    expect(happyAgentCloudPoolSentence(EASING, NOW, ZONE)).toBe("Fine this week");
    expect(happyAgentCloudPoolSentence(TIGHT, NOW, ZONE)).toBe("Runs out Sat 1:20 PM for ~3 days");
    expect(
        happyAgentCloudPoolSentence(
            { ...TIGHT, saturatesAt: NOW, blockedHours: 6, availability: "bad" },
            NOW,
            ZONE,
        ),
    ).toBe("Out now for ~6 h");
    expect(
        happyAgentCloudPoolSentence(
            { ...TIGHT, saturatesAt: null, blockedHours: 0, peakAt: NOW + 2 * DAY },
            NOW,
            ZONE,
        ),
    ).toBe("Tight by Fri");
    expect(
        happyAgentCloudPoolSentence(
            { ...EASING, burn: null, status: null, peak: null, peakAt: null },
            NOW,
            ZONE,
        ),
    ).toBe("Too new to forecast");
});

it("folds the accounts to five, says how many hidden ones are tight, and adds from one row", async () => {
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
    expect(more.textContent).toContain("Show all 9 accounts");
    // sam@ and anna@ are behind the fold; ci@, though spent, is shown and not counted again.
    expect(ui(view.container, "happy-agent-cloud-accounts-more-low")[0]!.textContent).toBe(
        "2 more low",
    );

    more.click();
    await view.ready();
    expect(ui(view.container, "happy-agent-cloud-account")).toHaveLength(9);
    expect(more.textContent).toBe("Show fewer");
    expect(ui(view.container, "happy-agent-cloud-accounts-more-low")).toHaveLength(0);

    ui(view.container, "happy-agent-cloud-accounts-add")[0]!.click();
    expect(added).toEqual(["add"]);
}, 120_000);

it("dials the burn rate in its tone, colours the sentence by availability, and leaves a lone account without a pool", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div data-testid="easing">{block()}</div>
                <div data-testid="tight">{block({ pool: TIGHT })}</div>
                <div data-testid="new">
                    {block({
                        pool: { ...EASING, burn: null, status: null, peak: null, peakAt: null },
                    })}
                </div>
                <div data-testid="alone">
                    {block({ accounts: [ACCOUNTS[0]!], pool: { ...EASING, accounts: 1 } })}
                </div>
            </div>
        ),
        { width: 1000, height: 2400, padding: 16 },
    );
    await view.ready();

    const easing = view.$('[data-testid="easing"]').element;
    expect(ui(easing, "pool-dial-value")[0]!.textContent).toBe("28%");
    expect(ui(easing, "pool-dial")[0]!.dataset.status).toBe("normal");
    expect(ui(easing, "happy-agent-cloud-pool-verdict")[0]!.textContent).toBe("Fine this week");
    expect(ui(easing, "happy-agent-cloud-pool-now")[0]!.textContent).toBe(
        "47% used now, peaks 49% today",
    );
    // What the burn rate and the dashed line mean, said without hovering.
    expect(ui(easing, "happy-agent-cloud-pool-legend")[0]!.textContent).toBe(
        "Burn rate — how close this pool comes to running out in the next 7 days." +
            "Dashed: predicted, from your usage patterns and upcoming resets.",
    );
    const chart = ui(easing, "usage-history-chart")[0]!;
    expect(ui(chart, "usage-history-burn-label")[0]!.textContent).toBe("Burn rate 28%");
    // The burn's first hour is unknown: its line starts after it, never at zero.
    const burn = ui(chart, "usage-history-burn")[0]!.querySelector("path")!;
    expect(burn.getAttribute("d")!.startsWith("M0,")).toBe(false);

    const tight = view.$('[data-testid="tight"]').element;
    expect(ui(tight, "pool-dial")[0]!.dataset.status).toBe("warn");
    const verdict = ui(tight, "happy-agent-cloud-pool-verdict")[0]!;
    expect(verdict.dataset.status).toBe("warn");
    expect(verdict.textContent).toBe("Runs out Sat 1:20 PM for ~3 days");

    const unknown = view.$('[data-testid="new"]').element;
    expect(ui(unknown, "pool-dial-value")[0]!.textContent).toBe("—");
    expect(ui(unknown, "pool-dial-fill")).toHaveLength(0);
    expect(ui(unknown, "usage-history-burn")).toHaveLength(0);

    const alone = view.$('[data-testid="alone"]').element;
    expect(ui(alone, "pool-dial")).toHaveLength(0);
    expect(ui(alone, "usage-history-chart")).toHaveLength(0);
    expect(ui(alone, "happy-agent-cloud-account")).toHaveLength(1);
}, 120_000);

it("opens an account's own chart and says what a weekly percent of it is worth", async () => {
    const view = createRenderer();
    const changes: [string, boolean][] = [];
    view.render(
        () =>
            block({
                accounts: ACCOUNTS.map((entry) =>
                    entry.id === "ci"
                        ? {
                              ...entry,
                              juice: 18.4,
                              juiceBase: "Pro",
                              juiceEstimated: true,
                              costPerPercent: 0.4619,
                          }
                        : entry.id === "maya"
                          ? // A plan the cluster can't place: the multiplier goes unsaid.
                            { ...entry, juice: 7.6, juiceBase: null, costPerPercent: 0.4619 }
                          : entry.id === "design"
                            ? { ...entry, juice: 7.64, juiceBase: "Plus", costPerPercent: 0.046 }
                            : entry,
                ),
                onAccountEnabledChange: (id, enabled) => changes.push([id, enabled]),
                accountMenu: () => [{ kind: "item", id: "rename", label: "Rename" }],
            }),
        { width: 1000, height: 1200, padding: 16 },
    );
    await view.ready();

    const ci = rowOf(view.container, "ci");
    const end = ui(ci, "happy-agent-cloud-account-end")[0]!;
    expect(end.textContent).toBe("100%");
    expect(end.dataset.tone).toBe("danger");
    // Nothing on the row is placed on the chart's axis.
    expect(ui(view.container, "usage-history-lane")).toHaveLength(0);

    const button = ci.querySelector("button")!;
    button.click();
    await view.ready();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const detail = ui(ci, "happy-agent-cloud-account-detail")[0]!;
    expect(ui(detail, "happy-agent-cloud-account-window").map((row) => row.textContent)).toEqual([
        "5 hours10% usedresets 4:40 PM",
        "Week100% usedresets Sun 2:40 PM",
    ]);
    expect(ui(detail, "happy-agent-cloud-account-juice")[0]!.textContent).toBe(
        "≈18× Pro (estimated) · ~$0.46 per weekly 1%",
    );
    expect(ui(detail, "usage-history-chart")).toHaveLength(1);

    detail.querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    expect(changes).toEqual([["ci", false]]);

    // Opening another account folds this one. A plan the cluster can't place
    // says only what a percent costs; a measured multiplier is not an estimate.
    const maya = rowOf(view.container, "maya");
    maya.querySelector("button")!.click();
    await view.ready();
    expect(ui(ci, "happy-agent-cloud-account-detail")).toHaveLength(0);
    expect(ui(maya, "happy-agent-cloud-account-juice")[0]!.textContent).toBe(
        "~$0.46 per weekly 1%",
    );
    const design = rowOf(view.container, "design");
    design.querySelector("button")!.click();
    await view.ready();
    expect(ui(design, "happy-agent-cloud-account-juice")[0]!.textContent).toBe(
        "≈7.6× Plus · ~$0.05 per weekly 1%",
    );
    // Nothing known, nothing said.
    const jon = rowOf(view.container, "jon");
    jon.querySelector("button")!.click();
    await view.ready();
    expect(ui(jon, "happy-agent-cloud-account-juice")).toHaveLength(0);
}, 120_000);

/** An account whose week starts over `in` from now. */
function resetting(entry: HappyAgentCloudAccount, inMs: number): HappyAgentCloudAccount {
    return {
        ...entry,
        windows: entry.windows.map((window) =>
            window.id === "weekly" ? { ...window, resetsAt: NOW + inMs } : window,
        ),
    };
}

it("says how long each week waits, draws only the days still to wait, and keeps every row on one grid", async () => {
    const view = createRenderer();
    view.render(
        () =>
            block({
                accounts: ACCOUNTS.map((entry) =>
                    entry.id === "maya"
                        ? resetting(entry, 2.5 * DAY)
                        : entry.id === "jon"
                          ? resetting(entry, 5 * HOUR)
                          : entry.id === "research"
                            ? { ...entry, label: `${"a-very-long-name".repeat(4)}@northwind.dev` }
                            : entry,
                ),
            }),
        { width: 1000, height: 1400, padding: 16 },
    );
    await view.ready();

    const wait = (id: string) => {
        const row = rowOf(view.container, id);
        return {
            row,
            words: ui(row, "happy-agent-cloud-account-reset")[0],
            days: ui(row, "happy-agent-cloud-account-days")[0],
        };
    };

    // Two and a half days: two whole bars at the right end and half of one before them.
    const maya = wait("maya");
    expect(maya.words!.textContent).toBe("Resets in 2.5 days");
    const mayaBars = [...maya.days!.children] as HTMLElement[];
    expect(mayaBars).toHaveLength(3);
    expect(mayaBars[0]!.dataset.part).toBe("");
    const track = maya.days!.getBoundingClientRect();
    const [half, , last] = mayaBars.map((bar) => bar.getBoundingClientRect());
    expect(last!.right).toBeCloseTo(track.right, 0);
    expect(half!.height).toBeCloseTo(5, 0);
    expect(last!.height).toBeCloseTo(10, 0);
    // The four and a half days already gone are not drawn at all.
    expect(half!.left - track.left).toBeGreaterThan(20);
    expect(maya.days!.getAttribute("aria-label")).toBe("Week resets Sat 2:40 AM");

    // Under a day it says hours, and draws only part of one bar.
    const jon = wait("jon");
    expect(jon.words!.textContent).toBe("Resets in 5 h");
    expect(jon.days!.children).toHaveLength(1);

    const ci = wait("ci");
    expect(ci.words!.textContent).toBe("Resets in 4 days");
    expect(ci.days!.children).toHaveLength(4);

    // A long name is cut short inside its column rather than pushing the rest.
    const long = ui(view.container, "happy-agent-cloud-account")[2]!;
    const name = long.querySelector<HTMLElement>(".happy-agent-cloud-account__name")!;
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);

    // Every row's words, track and end sit in the same columns: folded,
    // revealed by "Show all", and the open one.
    ui(view.container, "happy-agent-cloud-accounts-more")[0]!.click();
    await view.ready();
    rowOf(view.container, "ci").querySelector("button")!.click();
    await view.ready();
    const rows = ui(view.container, "happy-agent-cloud-account");
    expect(rows).toHaveLength(9);
    const columns = (row: HTMLElement) => ({
        words: ui(row, "happy-agent-cloud-account-reset")[0]?.getBoundingClientRect().left,
        track: ui(row, "happy-agent-cloud-account-days")[0]?.getBoundingClientRect().left,
        end: ui(row, "happy-agent-cloud-account-end")[0]!.getBoundingClientRect().right,
    });
    const first = columns(rows[0]!);
    for (const row of rows) {
        const at = columns(row);
        expect(at.end).toBeCloseTo(first.end, 0);
        // An API key has no week to wait for; its place stays empty.
        if (at.words === undefined) continue;
        expect(at.words).toBeCloseTo(first.words!, 0);
        expect(at.track).toBeCloseTo(first.track!, 0);
    }
}, 120_000);
