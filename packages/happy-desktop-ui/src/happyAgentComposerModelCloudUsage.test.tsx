import { useState } from "react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type {
    HappyAgentCloudChatAccount,
    HappyAgentCloudConnection,
    HappyAgentCloudCredential,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudUsage,
    HappyAgentCloudUsageAccount,
    HappyAgentCloudUsageSnapshot,
} from "happy-desktop-state";
import "./theme.css";
import "./styles/button.css";
import "./styles/composer-model-control.css";
import "./styles/icon.css";
import "./styles/tooltip.css";
import {
    ComposerModelControl,
    type ComposerModelSelection,
    type ComposerModelService,
    type ComposerModelUsageWatch,
} from "./ComposerModelControl";
import { happyAgentCloudAccountNoticeText } from "./happyAgentCloudAccountNotice";
import { happyAgentComposerModelCloudProject } from "./happyAgentComposerModelControl";
import { createRenderer } from "./testing";

/* On Happy Cloud the picker lists every account a provider routes through,
 * each with what its week has left, or that it is signed out or paused; the
 * provider's own row is Any account, the default, and shows the pool as the
 * plain mean of its counted accounts. The chat starts on the account picked
 * there, and the check and the pill follow it to whichever account the cloud
 * moves it to. */

const NOW = new Date(2026, 10, 25, 14, 40).getTime();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function credential(
    id: string,
    extra: Partial<HappyAgentCloudCredential> = {},
): HappyAgentCloudCredential {
    return {
        id,
        vendor: "codex",
        kind: "oauth",
        label: `${id}@northwind.dev`,
        enabled: true,
        state: "ready",
        reason: null,
        coolingUntil: null,
        ...extra,
    };
}

function read(
    id: string,
    week: number | null,
    weekResetsIn: number,
    extra: Partial<HappyAgentCloudUsageAccount> = {},
): HappyAgentCloudUsageAccount {
    return {
        id,
        label: id,
        vendor: "codex",
        plan: "pro",
        active: true,
        metered: week !== null,
        utilization: week,
        windows:
            week === null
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
                          durationMs: null,
                          utilization: week,
                          resetsAt: NOW + weekResetsIn,
                      },
                  ],
        sampledAt: NOW - 5 * 60_000,
        ...extra,
    };
}

const CREDENTIALS = [
    credential("maya"),
    credential("jon"),
    credential("ci", { state: "cooling", coolingUntil: NOW + HOUR }),
    credential("lost", { state: "invalid" }),
    credential("spare", { enabled: false, state: "disabled" }),
    credential("key", { kind: "api_key" }),
];

const CONNECTION: HappyAgentCloudConnection = {
    id: "codex",
    name: "Codex",
    scope: "team",
    vendors: ["codex"],
    models: ["sol"],
    enabled: true,
    credentialCount: CREDENTIALS.length,
    credentials: CREDENTIALS,
};

const USAGE: HappyAgentCloudUsage = {
    providerId: "codex",
    sampledAt: NOW - 5 * 60_000,
    pool: {
        accounts: 3,
        utilization: 40,
        windows: [
            { id: "fiveHour", durationMs: 5 * HOUR, utilization: 10 },
            { id: "weekly", durationMs: null, utilization: 40 },
        ],
    },
    accounts: [
        read("maya", 20, 3 * DAY),
        read("jon", 60, 2 * DAY),
        read("ci", 40, 4 * DAY),
        // Signed out and paused accounts are not counted, though they keep their last reading.
        read("lost", 90, DAY, { active: false }),
        read("spare", 70, HOUR, { active: false }),
        read("key", null, 0, { plan: null, sampledAt: null }),
    ],
};

function providers(connections: readonly HappyAgentCloudConnection[]) {
    return { connections } as unknown as HappyAgentCloudProvidersSnapshot;
}

function usage(reading: HappyAgentCloudUsage | undefined): HappyAgentCloudUsageSnapshot {
    return { readings: new Map(reading ? [[reading.providerId, { usage: reading }]] : []) };
}

it("lists every account under its provider, each with its week or why it is not used", () => {
    const projected = happyAgentComposerModelCloudProject(
        usage(USAGE),
        providers([CONNECTION]),
        NOW,
    );
    expect(projected.members.get("codex")?.map((member) => member.id)).toEqual([
        "maya",
        "jon",
        "ci",
        "lost",
        "spare",
        "key",
    ]);
    const maya = projected.accounts.get("maya")!;
    expect(maya.week).toMatchObject({ label: "Week", usedPercent: 20 });
    expect(maya.week?.resets).toMatch(/^resets /u);
    expect(maya.session).toMatchObject({ label: "Session", usedPercent: 10 });
    expect(maya.updatedAt).toBe(NOW - 5 * 60_000);
    expect(projected.accounts.get("ci")?.limit?.state).toBe("blocked");
    expect(projected.accounts.get("lost")).toMatchObject({ signedOut: true });
    expect(projected.accounts.get("lost")?.paused).toBeUndefined();
    expect(projected.accounts.get("spare")).toMatchObject({ paused: true });
    // An API key has no reading to show.
    expect(projected.accounts.has("key")).toBe(false);
});

it("shows the pool as the plain mean, with the next reset among its counted accounts", () => {
    const projected = happyAgentComposerModelCloudProject(
        usage(USAGE),
        providers([CONNECTION]),
        NOW,
    );
    const pool = projected.accounts.get("codex")!;
    expect(pool.week).toMatchObject({ label: "Week", usedPercent: 40 });
    // jon@'s week starts over first; spare@'s, sooner, is paused and not counted.
    expect(pool.week?.resets).toBe(`next reset ${expectedDayTime(NOW + 2 * DAY)}`);
    expect(pool.session).toMatchObject({ label: "Session", usedPercent: 10 });
    expect(pool.updatedAt).toBe(NOW - 5 * 60_000);
    expect(projected.pools.get("codex")?.value).toBe(40);
});

it("dials a pool of one account, and lists a provider with no reading without a pool", () => {
    const one: HappyAgentCloudUsage = {
        ...USAGE,
        pool: { accounts: 1, utilization: 20, windows: [] },
        accounts: [read("maya", 20, 3 * DAY)],
    };
    const lone = { ...CONNECTION, credentials: [credential("maya")], credentialCount: 1 };
    const single = happyAgentComposerModelCloudProject(usage(one), providers([lone]), NOW);
    expect(single.pools.get("codex")?.value).toBe(20);

    const unread = happyAgentComposerModelCloudProject(usage(undefined), providers([lone]), NOW);
    expect(unread.members.get("codex")).toEqual([{ id: "maya", label: "maya@northwind.dev" }]);
    expect(unread.pools.size).toBe(0);
    expect(unread.accounts.size).toBe(0);
});

/** The picker's own way of telling a reset, in the viewer's zone: the time alone today. */
function expectedDayTime(at: number): string {
    const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(
        at,
    );
    if (new Date(at).toDateString() === new Date(NOW).toDateString()) return time;
    const day = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(at);
    return `${day} ${time}`;
}

const SERVICES: readonly ComposerModelService[] = [
    {
        id: "codex",
        label: "Codex",
        account: "codex",
        accounts: [
            {
                id: "codex",
                label: "Codex",
                models: [{ id: "sol", label: "GPT-6 Sol", efforts: [] }],
            },
        ],
    },
];

const ANY: ComposerModelSelection = { service: "codex", account: "codex", model: "sol" };

const query = (root: ParentNode, part: string) =>
    root.querySelector<HTMLElement>(`[data-happy-desktop-ui="composer-model-control-${part}"]`);
const queryAll = (root: ParentNode, part: string) =>
    Array.from(
        root.querySelectorAll<HTMLElement>(
            `[data-happy-desktop-ui="composer-model-control-${part}"]`,
        ),
    );

/**
 * The picker on Codex's pool, low on the page so its menus open upward into
 * view. Without `onMemberSelect`, as on a cluster without account pinning, the
 * accounts are not choices.
 */
function renderPicker(onMemberSelect?: (pool: string, member: string | undefined) => void) {
    const held = {
        ...happyAgentComposerModelCloudProject(usage(USAGE), providers([CONNECTION]), NOW),
        now: NOW,
    };
    const usageWatch: ComposerModelUsageWatch = {
        get: () => held,
        subscribe: () => () => undefined,
        refresh: () => undefined,
    };
    // The chat's account, as the app holds it: set by a pick, or by the cloud moving it.
    const moves: { to?: (selection: ComposerModelSelection) => void } = {};
    function Fixture() {
        const [selection, selectionSet] = useState(ANY);
        moves.to = selectionSet;
        return (
            <div
                style={{ display: "flex", justifyContent: "flex-end", width: 900, paddingTop: 560 }}
            >
                <ComposerModelControl
                    {...(onMemberSelect
                        ? {
                              onMemberSelect: (pool: string, member: string | undefined) => {
                                  selectionSet((current) => {
                                      const { member: _previous, ...rest } = current;
                                      return member === undefined ? rest : { ...rest, member };
                                  });
                                  onMemberSelect(pool, member);
                              },
                          }
                        : {})}
                    onSelect={selectionSet}
                    selection={selection}
                    services={SERVICES}
                    usageWatch={usageWatch}
                />
            </div>
        );
    }
    const view = createRenderer().render(() => <Fixture />, {
        width: 940,
        height: 660,
        padding: 20,
    });
    const accountsOpen = async () => {
        // A pick closes the accounts alone, leaving the model list open for the next choice.
        if (
            view.container.querySelector(
                '[data-happy-desktop-ui="composer-model-control-account-label"]',
            ) === null
        ) {
            await userEvent.click(
                view.$('[data-happy-desktop-ui="composer-model-control-trigger"]').element,
            );
            await userEvent.click(
                view.$('[data-happy-desktop-ui="composer-model-control-model-setting"]').element,
            );
        }
        await userEvent.click(
            view.$('[data-happy-desktop-ui="composer-model-control-account-label"]').element,
        );
        return view.$('[data-happy-desktop-ui="composer-model-control-accounts"]').element;
    };
    return {
        view,
        accountsOpen,
        move: (selection: ComposerModelSelection) => moves.to?.(selection),
    };
}

it("starts on any account by default, every account a choice saying what its week has left", async () => {
    const { view, accountsOpen } = renderPicker(() => undefined);
    await view.ready();
    const panel = await accountsOpen();

    const any = query(panel, "routed")!;
    expect(any.getAttribute("role")).toBe("menuitemradio");
    expect(any.getAttribute("aria-checked")).toBe("true");
    expect(any.querySelector(".happy-composer-model-control__name")?.textContent).toBe(
        "Any account",
    );
    expect(query(any, "usage-gauge")?.textContent).toBe("60% wk");

    const members = queryAll(panel, "member");
    expect(members.map((member) => member.textContent)).toEqual([
        "maya@northwind.dev80% wk",
        "jon@northwind.dev40% wk",
        "ci@northwind.dev60% wk",
        "lost@northwind.devSigned out",
        "spare@northwind.devPaused",
        "key@northwind.dev",
    ]);
    expect(members.map((member) => member.getAttribute("role"))).toEqual(
        Array.from({ length: 6 }, () => "menuitemradio"),
    );
    expect(members.every((member) => member.getAttribute("aria-checked") === "false")).toBe(true);
    // A signed-out or paused account cannot be started on.
    expect(members.map((member) => (member as HTMLButtonElement).disabled)).toEqual([
        false,
        false,
        false,
        true,
        true,
        false,
    ]);

    // Below the list, the pool's average, with the next reset among its counted accounts.
    const details = query(panel, "usage-details")!;
    expect(details.textContent).toContain("Any account · all accounts, on average");
    expect(queryAll(details, "usage").map((line) => line.textContent)).toEqual([
        `Weeknext reset ${expectedDayTime(NOW + 2 * DAY)}60% left`,
        `Sessionnext reset ${expectedDayTime(NOW + 2 * HOUR)}90% left`,
    ]);
    expect(query(view.container, "pinned")).toBeNull();
});

it("starts on a picked account, naming it on the pill, and picks any account again", async () => {
    const onMemberSelect = vi.fn();
    const { view, accountsOpen } = renderPicker(onMemberSelect);
    await view.ready();
    let panel = await accountsOpen();

    await userEvent.click(queryAll(panel, "member")[1]!);
    expect(onMemberSelect).toHaveBeenLastCalledWith("codex", "jon");
    const trigger = query(view.container, "trigger")!;
    await vi.waitFor(() => {
        expect(query(trigger, "pinned")?.textContent).toBe("jon@northwind.dev");
    });
    expect(trigger.getAttribute("aria-label")).toContain("Model: GPT-6 Sol on jon@northwind.dev.");

    panel = await accountsOpen();
    expect(query(view.container, "account-label")?.textContent).toContain("jon@northwind.dev");
    expect(query(panel, "routed")!.getAttribute("aria-checked")).toBe("false");
    expect(queryAll(panel, "member").map((member) => member.getAttribute("aria-checked"))).toEqual([
        "false",
        "true",
        "false",
        "false",
        "false",
        "false",
    ]);
    // With nothing pointed at, the usage below is the picked account's own.
    const details = query(panel, "usage-details")!;
    expect(details.textContent).toContain("jon@northwind.dev");
    expect(queryAll(details, "usage")[0]?.textContent).toBe(
        `Weekresets ${expectedDayTime(NOW + 2 * DAY)}40% left`,
    );

    await userEvent.click(query(panel, "routed")!);
    expect(onMemberSelect).toHaveBeenLastCalledWith("codex", undefined);
    await vi.waitFor(() => {
        expect(query(trigger, "pinned")).toBeNull();
    });
});

it("lists the accounts for their usage alone where none can be picked", async () => {
    const { view, accountsOpen } = renderPicker();
    await view.ready();
    const panel = await accountsOpen();
    const members = queryAll(panel, "member");
    expect(members.map((member) => member.getAttribute("role"))).toEqual(
        Array.from({ length: 6 }, () => "menuitem"),
    );
    expect(members.every((member) => member.getAttribute("aria-disabled") === "true")).toBe(true);
    expect(query(members[0]!, "usage-gauge")?.textContent).toBe("80% wk");
});

it("follows the chat to the account the cloud moved it to", async () => {
    const { view, accountsOpen, move } = renderPicker(() => undefined);
    await view.ready();
    move({ ...ANY, member: "maya" });
    const trigger = query(view.container, "trigger")!;
    await vi.waitFor(() => {
        expect(query(trigger, "pinned")?.textContent).toBe("maya@northwind.dev");
    });

    // maya@ was refused, so the cloud moved the chat on to ci@.
    move({ ...ANY, member: "ci" });
    await vi.waitFor(() => {
        expect(query(trigger, "pinned")?.textContent).toBe("ci@northwind.dev");
    });
    const panel = await accountsOpen();
    expect(queryAll(panel, "member").map((member) => member.getAttribute("aria-checked"))).toEqual([
        "false",
        "false",
        "true",
        "false",
        "false",
        "false",
    ]);
    expect(query(view.container, "account-label")?.textContent).toContain("ci@northwind.dev");
});

function chatAccount(credentialId: string, label: string | null): HappyAgentCloudChatAccount {
    return {
        vendor: "codex",
        credentialId,
        label,
        private: label === null,
        ownerUserId: label === null ? "user-2" : null,
    };
}

it("names a team account in a switch-over, and never a private one", () => {
    const kirill = chatAccount("kirill", "Kirill Primary");
    const steve = chatAccount("steve", "Steve");
    const hidden = chatAccount("hidden", null);
    const switched = {
        kind: "account_switched",
        window: null,
        until: null,
        at: NOW,
    } as const;
    expect(
        happyAgentCloudAccountNoticeText({
            ...switched,
            from: kirill,
            to: steve,
            reason: "usage_limit",
            window: "weekly",
            until: NOW + 2 * DAY,
        }),
    ).toBe(
        `Switched to Steve · Kirill Primary hit its weekly limit (resets ${expectedDayTime(NOW + 2 * DAY)})`,
    );
    expect(
        happyAgentCloudAccountNoticeText({
            ...switched,
            from: kirill,
            to: hidden,
            reason: "usage_limit",
        }),
    ).toBe("Switched to a private account · Kirill Primary hit its usage limit");
    expect(
        happyAgentCloudAccountNoticeText({
            ...switched,
            from: hidden,
            to: steve,
            reason: "signed_out",
        }),
    ).toBe("Switched to Steve · A private account is signed out");
    // A switch the reader asked for gives no reason.
    expect(
        happyAgentCloudAccountNoticeText({
            ...switched,
            from: kirill,
            to: steve,
            reason: "requested",
        }),
    ).toBe("Switched to Steve");
    expect(
        happyAgentCloudAccountNoticeText({
            kind: "account_unavailable",
            account: steve,
            current: kirill,
            reason: "disabled",
            window: null,
            until: null,
            at: NOW,
        }),
    ).toBe("Stayed on Kirill Primary · Steve is turned off");
});
