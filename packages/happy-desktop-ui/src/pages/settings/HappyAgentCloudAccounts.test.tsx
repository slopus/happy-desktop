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

function block(overrides: Partial<HappyAgentCloudAccountsProps> = {}) {
    return (
        <HappyAgentCloudAccounts
            accounts={ACCOUNTS}
            columns={["weekly", "fiveHour"]}
            meta="Team · 9 accounts · 1 signed out · 1 paused"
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

it("reads each window as what is left, with its reset, and says why a row has none", async () => {
    const view = createRenderer();
    view.render(() => block({ defaultExpanded: true }), { width: 1000, height: 1000, padding: 16 });
    await view.ready();

    const head = ui(view.container, "happy-agent-cloud-table-head")[0]!;
    expect([...head.children].map((cell) => cell.textContent)).toEqual([
        "Account",
        "Weekly",
        "Session",
        "",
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
    expect(status("key")).toEqual(["No quota · billed per use", "muted"]);
    expect(status("anna")).toEqual(["Signed out", "critical"]);
    expect(status("backup")).toEqual(["Paused", "off"]);
    expect(rowOf(view.container, "backup").hasAttribute("data-paused")).toBe(true);
}, 120_000);

it("leaves a lone account without an average, and strips the provider from a name", async () => {
    const view = createRenderer();
    view.render(
        () =>
            block({
                accounts: [{ ...ACCOUNTS[0]!, label: "Codex Maya" }],
                pool: { ...POOL, accounts: 1 },
            }),
        { width: 1000, height: 400, padding: 16 },
    );
    await view.ready();

    expect(ui(view.container, "happy-agent-cloud-pool")).toHaveLength(0);
    const row = ui(view.container, "happy-agent-cloud-account")[0]!;
    expect(row.getAttribute("aria-label")).toBe("Maya, Weekly 60% left, Session 90% left, Sign-in");
}, 120_000);

it("lines Weekly and Session up from card to card, and first lines up across each row", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div data-testid="two">{block({ defaultExpanded: true })}</div>
                <div data-testid="three">
                    {block({
                        columns: ["weekly", "fiveHour", "fableWeekly"],
                        name: "Claude Code",
                    })}
                </div>
            </div>
        ),
        { width: 1000, height: 1400, padding: 16 },
    );
    await view.ready();

    const heads = (testId: string) =>
        [
            ...ui(view.$(`[data-testid="${testId}"]`).element, "happy-agent-cloud-table-head")[0]!
                .children,
        ].map((cell) => cell.getBoundingClientRect().left);
    const two = heads("two");
    const three = heads("three");
    expect(two[1]).toBeCloseTo(three[1]!, 0);
    expect(two[2]).toBeCloseTo(three[2]!, 0);

    // A row with a second line under its value and a row without one start alike.
    const tops = (id: string) => {
        const row = rowOf(view.$('[data-testid="two"]').element, id);
        return [
            row.querySelector(".happy-agent-cloud-account__name")!.getBoundingClientRect().top -
                row.getBoundingClientRect().top,
            row.children[1]!.getBoundingClientRect().top - row.getBoundingClientRect().top,
        ];
    };
    expect(tops("maya")).toEqual(tops("key"));
}, 120_000);

it("shows a row's edit button on hover, with pausing first and the app's own actions after", async () => {
    const view = createRenderer();
    const enabled: [string, boolean][] = [];
    const selected: [string, string][] = [];
    view.render(
        () =>
            block({
                accountMenu: () => [{ kind: "item", id: "rename", label: "Rename" }],
                onAccountEnabledChange: (id, value) => enabled.push([id, value]),
                onAccountMenuSelect: (id, item) => selected.push([id, item]),
            }),
        { width: 1000, height: 900, padding: 16 },
    );
    await view.ready();

    const maya = rowOf(view.container, "maya");
    const edit = maya.querySelector<HTMLElement>(".happy-agent-cloud-account__edit")!;
    edit.style.setProperty("transition", "none");
    expect(getComputedStyle(edit).opacity).toBe("0");
    await userEvent.hover(maya);
    expect(getComputedStyle(edit).opacity).toBe("1");

    const items = async () => {
        edit.querySelector<HTMLButtonElement>(
            'button[aria-label="Edit maya@northwind.dev"]',
        )!.click();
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
