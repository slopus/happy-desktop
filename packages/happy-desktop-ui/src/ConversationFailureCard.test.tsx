import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import { useState } from "react";
import type {
    ComposerSnapshot,
    ConversationFailure,
    ConversationFailureProvider,
    ConversationServiceNoticeEntry,
} from "happy-desktop-state";
import type {
    ComposerModelAccountUsage,
    ComposerModelService,
    ComposerModelUsage,
    ComposerModelUsageWatch,
} from "./ComposerModelControl";
import { ConversationEntryView, type ConversationEntryFailureProps } from "./ConversationEntryView";
import { conversationRowHeight, conversationRowHeightCacheCreate } from "./conversationRowHeight";
import {
    conversationFailureMessage,
    conversationFailureTargetKey,
    conversationRetryingLabel,
} from "./conversationFailureText";
import {
    conversationSwitchFailedProvider,
    conversationSwitchTargetPreferred,
    conversationSwitchTargets,
    type ConversationSwitchSource,
    type ConversationSwitchTarget,
} from "./conversationSwitchTargets";
import { ConversationDock } from "./ConversationDock";
import { ConversationView, type ConversationFailureCredits } from "./ConversationView";
import type { CreditTopUpProps } from "./CreditTopUpDialog";
import { createRenderer } from "./testing";
import "./styles.css";

afterEach(() => vi.restoreAllMocks());

const CLOCK = {
    now: Date.parse("2026-10-19T21:05:00Z"),
    zone: { locale: "en-US", timeZone: "America/Los_Angeles" },
} as const;
const CLAUDE: ConversationFailureProvider = {
    id: "claude",
    type: "claude",
    vendorName: "Claude",
    label: "claude",
};
const NOW = CLOCK.now;
const CLAUDE_WORK: ConversationFailureProvider = {
    ...CLAUDE,
    id: "claude_work",
    label: "claude_work",
};
const model = (id: string, label: string) => ({
    id,
    label,
    efforts: [{ id: "high", label: "High" }],
});
const OPUS = model("opus-5.5", "Opus 5.5");
/* The conversation's model picker: three Claude accounts, the conversation on
   team, one Codex and one Grok account. */
const SERVICES: readonly ComposerModelService[] = [
    {
        id: "claude",
        label: "Claude",
        account: "claude_team",
        accounts: [
            { id: "claude_work", label: "claude_work", models: [OPUS] },
            { id: "claude_extra", label: "claude_extra", models: [OPUS] },
            { id: "claude_team", label: "claude_team", models: [OPUS] },
        ],
    },
    {
        id: "codex",
        label: "Codex",
        account: "codex",
        accounts: [{ id: "codex", label: "codex", models: [model("gpt-6.1-sol", "GPT-6.1 Sol")] }],
    },
    {
        id: "grok",
        label: "Grok",
        account: "grok",
        accounts: [{ id: "grok", label: "grok", models: [model("grok-4.7", "Grok 4.7")] }],
    },
];
const SELECTION = { service: "claude", account: "claude_team", model: "opus-5.5" };
const week = (usedPercent: number, limit = false): ComposerModelAccountUsage => ({
    week: { label: "Week", usedPercent, resets: "resets Thu 8:00 PM" },
    session: { label: "Session", usedPercent: 10, resets: "resets 5:50 PM" },
    updatedAt: NOW,
    ...(limit ? { limit: { state: "blocked" } } : {}),
});
const USAGE: ComposerModelUsage = {
    accounts: new Map([
        ["claude_work", week(38)],
        ["claude_extra", week(61)],
        ["claude_team", week(100, true)],
        ["codex", week(18)],
    ]),
    now: NOW,
};
const SOURCE: ConversationSwitchSource = { services: SERVICES, selection: SELECTION };
const TARGETS = conversationSwitchTargets(SOURCE, USAGE);
const signin = (): ConversationFailure => ({
    kind: "signin_missing",
    provider: CLAUDE,
    product: "Claude Code",
    command: "claude auth login",
    message: "daemon text",
});
/* A pool that set aside a signed-out account, a spent one, and one for a reason this client does not know. */
const poolMembers = (): ConversationFailure => {
    const codex = { id: "codex", type: "codex", vendorName: "Codex", label: "Current CLI" };
    return {
        kind: "no_account_available",
        poolName: "Pool",
        resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        message: "daemon text",
        members: [
            { provider: codex, reason: "signin_missing", command: "codex login", resetsAt: null },
            {
                provider: { ...codex, id: "second", label: "Second" },
                reason: "usage_limit",
                command: null,
                resetsAt: Date.parse("2026-10-19T22:40:00Z"),
            },
            {
                provider: { ...codex, id: "third", label: "Third" },
                reason: "other",
                command: null,
                resetsAt: null,
            },
        ],
    };
};
const notice = (failure: ConversationFailure): ConversationServiceNoticeEntry => ({
    kind: "notice",
    variant: "notice",
    id: "failed",
    sequence: "1",
    level: "error",
    text: failure.message,
    failure,
});

it.each(["light", "dark"] as const)(
    "draws a usage limit as a neutral framed card with normal text in %s mode",
    async (theme) => {
        const view = createRenderer();
        const failure: ConversationFailure = {
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: null,
            message: "Usage limit reached",
        };
        view.render(
            () => (
                <div
                    className={`happy-theme-${theme}`}
                    style={{ padding: 24, background: "var(--surface)" }}
                >
                    <Row
                        failure={failure}
                        onRetry={() => undefined}
                        onSwitch={() => undefined}
                        targets={TARGETS}
                    />
                </div>
            ),
            { width: 880, height: 180 },
        );
        await view.ready();
        const card = view.container.querySelector<HTMLElement>(".happy-conversation-failure-card")!;
        const message = card.querySelector<HTMLElement>(
            ".happy-conversation-failure-card__message",
        )!;
        const style = getComputedStyle(
            card.querySelector<HTMLElement>(".happy-conversation-failure-card__body")!,
        );
        expect(style.borderTopWidth).toBe("1px");
        expect(style.borderTopLeftRadius).toBe("12px");
        expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
        expect(getComputedStyle(message).color).toBe(
            theme === "light" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)",
        );
        expect(card.getBoundingClientRect().height).toBe(
            modeled(failure, 832, { retry: true, newChat: false, switch: true }),
        );
    },
);

it("says why each account of a spent pool was set aside, at the height the row model gives", async () => {
    const view = createRenderer();
    const failure = poolMembers();
    view.render(
        () => (
            <div className="happy-theme-dark" style={{ padding: 24, background: "var(--surface)" }}>
                <Row
                    failure={failure}
                    onRetry={() => undefined}
                    onSwitch={() => undefined}
                    targets={TARGETS}
                />
            </div>
        ),
        { width: 880, height: 240 },
    );
    await view.ready();
    const card = view.container.querySelector<HTMLElement>(".happy-conversation-failure-card")!;
    const codes = Array.from(
        card.querySelectorAll('[data-happy-desktop-ui="conversation-failure-code"] code'),
    );
    expect(codes.map((code) => code.textContent)).toEqual(["codex login"]);
    expect(card.textContent).toContain("Second is out of usage until 3:40 PM.");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(failure, 832, { retry: true, newChat: false, switch: true }),
    );
});

it("writes every kind's text itself, and the daemon's only for an unknown kind", () => {
    const text = (failure: ConversationFailure) =>
        conversationFailureMessage(failure, CLOCK)
            .map((segment) => (segment.kind === "code" ? `\`${segment.text}\`` : segment.text))
            .join("");
    const base = { message: "daemon text" };
    expect(text(signin())).toBe(
        "Claude Code isn't signed in. Run `claude auth login`, then retry.",
    );
    expect(
        text({
            ...base,
            kind: "signin_missing",
            provider: { id: "grok", type: "grok", vendorName: "Grok", label: "grok" },
            product: "Grok",
            command: "grok login",
        }),
    ).toBe("Grok isn't signed in. Run `grok login`, then retry.");
    expect(
        text({
            ...base,
            kind: "signin_missing",
            provider: { ...CLAUDE, type: "bedrock", vendorName: "Bedrock", label: "work_bedrock" },
            product: null,
            command: null,
        }),
    ).toBe("work_bedrock couldn't authenticate. Check its sign-in settings, then retry.");
    expect(
        text({
            ...base,
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        }),
    ).toBe("Claude usage limit reached until 3:40 PM.");
    expect(
        text({
            ...base,
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: Date.parse("2026-10-20T16:00:00Z"),
        }),
    ).toBe("Claude usage limit reached until tomorrow at 9:00 AM.");
    expect(text({ ...base, kind: "usage_limit", provider: CLAUDE, resetsAt: null })).toBe(
        "Claude usage limit reached.",
    );
    expect(
        text({
            ...base,
            kind: "no_account_available",
            poolName: "Claude pool",
            resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        }),
    ).toBe("Every account in “Claude pool” is out of usage until 3:40 PM.");
    expect(text(poolMembers())).toBe(
        "No account in “Pool” can take this turn. Current CLI isn't signed in: run `codex login`." +
            " Second is out of usage until 3:40 PM. Third couldn't be used.",
    );
    expect(text({ ...base, kind: "rate_limited", provider: CLAUDE })).toBe(
        "Claude is rate-limited. Try again in a minute.",
    );
    expect(text({ ...base, kind: "provider_unavailable", provider: CLAUDE })).toBe(
        "Claude is overloaded right now. Try again in a moment.",
    );
    expect(text({ ...base, kind: "network", provider: CLAUDE })).toBe(
        "Couldn't reach Claude. Check your connection, then retry.",
    );
    expect(
        text({
            ...base,
            kind: "provider_disabled",
            provider: { id: "codex", type: "codex", vendorName: "Codex", label: "Codex" },
        }),
    ).toBe("Codex is turned off. Turn it on in Settings, then retry.");
    expect(
        text({ ...base, kind: "context_too_long", modelId: "opus-5.5", modelName: "Opus 5.5" }),
    ).toBe("This conversation is too long for Opus 5.5, even after a reset.");
    expect(text({ ...base, kind: "internal", detail: "The tool runner stopped." })).toBe(
        "Something went wrong: The tool runner stopped.",
    );
    expect(text({ ...base, kind: "unknown" })).toBe("daemon text");
    expect(
        conversationRetryingLabel({
            kind: "provider_unavailable",
            attempt: 3,
            maxAttempts: 10,
            vendorName: "Claude",
        }),
    ).toBe("Claude is overloaded — retrying (3/10)…");
    expect(
        conversationRetryingLabel({
            kind: "context_too_long",
            attempt: 1,
            maxAttempts: 1,
            vendorName: "Claude",
        }),
    ).toBe("Context full — resetting, then retrying…");
});

/** The card as the transcript draws it, owning its picked target as ConversationView does. */
function Row(props: {
    readonly failure: ConversationFailure;
    readonly current?: boolean;
    readonly targets?: readonly ConversationSwitchTarget[];
    readonly onSwitch?: ConversationEntryFailureProps["onSwitch"];
    readonly onSwitchOpen?: () => void;
    readonly onRetry?: () => void;
    readonly onNewChat?: () => void;
    /** The Chief of Staff's own conversation, which the store offers no handoff. */
    readonly chiefOwn?: boolean;
}) {
    const [picked, setPicked] = useState<string | undefined>(undefined);
    return (
        <ConversationEntryView
            entry={notice(props.failure)}
            {...(props.chiefOwn ? {} : { errorAssistance: { status: "ready" } })}
            failure={{
                current: props.current ?? true,
                clock: CLOCK,
                ...(props.targets ? { switchTargets: props.targets, usageNow: NOW } : {}),
                ...(props.onSwitchOpen ? { onSwitchOpen: props.onSwitchOpen } : {}),
                ...(picked === undefined ? {} : { target: picked }),
                onTargetChange: setPicked,
                ...(props.onRetry ? { onRetry: props.onRetry } : {}),
                ...(props.onNewChat ? { onNewChat: props.onNewChat } : {}),
                ...(props.onSwitch ? { onSwitch: props.onSwitch } : {}),
            }}
            onErrorAssistanceRequest={() => undefined}
        />
    );
}

const modeled = (
    failure: ConversationFailure,
    width: number,
    actions: { retry: boolean; newChat: boolean; switch: boolean },
    current = true,
    picked?: string,
    targets: readonly ConversationSwitchTarget[] | undefined = TARGETS,
    chiefOwn = false,
) =>
    conversationRowHeight(
        [notice(failure)],
        0,
        {
            surface: "chat",
            width,
            ...(chiefOwn ? {} : { errorAssistance: { status: "ready" as const } }),
            failure: {
                current,
                actions,
                clock: CLOCK,
                ...(targets ? { switchTargets: targets } : {}),
                ...(picked ? { target: picked } : {}),
            },
        },
        conversationRowHeightCacheCreate(),
    );

const buttons = (root: ParentNode) =>
    [...root.querySelectorAll<HTMLButtonElement>(".happy-button")].map((button) => ({
        text: button.getAttribute("aria-label") ?? button.textContent,
        variant: button.dataset["variant"],
        height: button.getBoundingClientRect().height,
    }));

it.each([360, 720])(
    "puts Retry, the switch and Ask Chief of Staff in one row under the message, and models the card exactly at %ipx",
    async (width) => {
        const view = createRenderer();
        const onSwitch = vi.fn();
        view.render(
            () => (
                <Row
                    failure={signin()}
                    onRetry={() => undefined}
                    onSwitch={onSwitch}
                    targets={TARGETS}
                />
            ),
            {
                width,
                height: 600,
            },
        );
        await view.ready();
        await document.fonts.ready;
        const card = view.$('[data-happy-desktop-ui="conversation-error-card"]')
            .element as HTMLElement;
        expect(buttons(card)).toEqual([
            { text: "Retry", variant: "secondary", height: 28 },
            { text: "Switch to claude_work", variant: "secondary", height: 28 },
            { text: "Choose another account", variant: "secondary", height: 28 },
            { text: "Ask Chief of Staff", variant: "ghost", height: 28 },
        ]);
        /* The three share one row 12px under the message, 8px apart, Retry
           on the content edge the warning icon starts on. */
        const message = view.$('[data-happy-desktop-ui="conversation-error-reason"]').bounds();
        const icon = view.$('[data-happy-desktop-ui="conversation-error-icon"]').bounds();
        const retry = view.$(".happy-conversation-failure-card__line-action").bounds();
        const split = view.$('[data-happy-desktop-ui="conversation-switch"]').bounds();
        const ask = view.$(".happy-conversation-failure-card__ask").bounds();
        expect(retry.x).toBeCloseTo(icon.x, 1);
        expect(retry.y).toBeCloseTo(message.y + message.height + 12, 1);
        expect(split.x - (retry.x + retry.width)).toBeCloseTo(8, 1);
        expect(ask.x - (split.x + split.width)).toBeCloseTo(8, 1);
        expect(ask.y).toBe(retry.y);
        // The command copies itself.
        const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        card.querySelector<HTMLButtonElement>('[aria-label="Copy claude auth login"]')!.click();
        await expect.poll(() => write.mock.calls).toEqual([["claude auth login"]]);
        expect(card.getBoundingClientRect().height).toBe(
            modeled(signin(), width, { retry: true, newChat: false, switch: true }),
        );
        expect(window.devicePixelRatio).toBe(2);
        await view.screenshot(`ConversationFailureCard-${String(width)}.test`);
    },
);

it("offers the message's own action and Ask Chief of Staff when nothing can be switched to", async () => {
    const view = createRenderer();
    const onNewChat = vi.fn();
    const tooLong: ConversationFailure = {
        kind: "context_too_long",
        modelId: "opus-5.5",
        modelName: "Opus 5.5",
        message: "",
    };
    view.render(() => <Row failure={tooLong} onNewChat={onNewChat} onRetry={() => undefined} />, {
        width: 720,
        height: 400,
    });
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card)).toEqual([
        { text: "New chat", variant: "secondary", height: 28 },
        { text: "Ask Chief of Staff", variant: "ghost", height: 28 },
    ]);
    card.querySelector<HTMLButtonElement>(".happy-conversation-failure-card__line-action")!.click();
    expect(onNewChat).toHaveBeenCalledOnce();
    expect(card.getBoundingClientRect().height).toBe(
        modeled(tooLong, 720, { retry: true, newChat: true, switch: false }, true, undefined, []),
    );
});

it("opens the picker's accounts from the chevron, asks for fresh usage, picks without switching, then switches", async () => {
    const view = createRenderer();
    const onSwitch = vi.fn();
    const onSwitchOpen = vi.fn();
    // At the foot of the surface, as the latest failure sits above the composer.
    view.render(
        () => (
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    height: "700px",
                }}
            >
                <Row
                    failure={signin()}
                    onRetry={() => undefined}
                    onSwitch={onSwitch}
                    onSwitchOpen={onSwitchOpen}
                    targets={TARGETS}
                />
            </div>
        ),
        { width: 720, height: 700 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    const chevron = split.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
    expect(onSwitchOpen).not.toHaveBeenCalled();
    chevron.click();
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-popup"]'))
        .not.toBeNull();
    // Unfolding is when the picker reads every account again.
    expect(onSwitchOpen).toHaveBeenCalledOnce();
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(chevron.dataset["open"]).toBe("");
    const popup = document.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="conversation-switch-popup"]',
    )!;
    // The model picker's own popup and rows, grouped by its services.
    expect(popup.classList.contains("happy-composer-model-control__popup")).toBe(true);
    expect(
        [...popup.querySelectorAll(".happy-composer-model-control__service-header")].map(
            (node) => node.textContent,
        ),
    ).toEqual(["Claude", "Codex", "Grok"]);
    const rows = [...popup.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
    /* Read the words, not the check: an icon is a font glyph with a character of its own.
       Each row ends on the picker's own gauge of the week left; an account with
       no reading has none. */
    const words = (row: Element) =>
        [
            row.querySelector(".happy-composer-model-control__name")?.textContent,
            row.querySelector('[data-happy-desktop-ui="composer-model-control-usage-gauge"]')
                ?.textContent ?? "",
        ].join("|");
    expect(rows.map(words)).toEqual([
        "claude_work · Opus 5.5|62%",
        "claude_extra · Opus 5.5|39%",
        "codex · GPT-6.1 Sol|82%",
        "grok · Grok 4.7|",
    ]);
    expect(rows.map((row) => row.hasAttribute("data-selected"))).toEqual([
        true,
        false,
        false,
        false,
    ]);
    expect(document.activeElement).toBe(rows[0]);
    // Trailing edges aligned, 4px from the button, above it where there is room.
    const button = split.getBoundingClientRect();
    const anchor = popup.parentElement!.getBoundingClientRect();
    expect(anchor.right).toBeCloseTo(button.right, 1);
    expect(button.top - anchor.bottom).toBeCloseTo(4, 1);
    // Beneath the list, the picked account's week, session, and freshness, as the picker shows them.
    const details = () =>
        [
            ...popup.querySelectorAll(
                '[data-happy-desktop-ui="composer-model-control-usage"], [data-happy-desktop-ui="composer-model-control-usage-freshness"], [data-happy-desktop-ui="composer-model-control-usage-unknown"]',
            ),
        ].map((node) => node.textContent);
    expect(details()).toEqual([
        "Weekresets Thu 8:00 PM62% left",
        "Sessionresets 5:50 PM90% left",
        "Updated just now",
    ]);
    rows[3]!.focus();
    await expect.poll(details).toEqual(["Usage unknown"]);
    // Picking only changes the target.
    rows[2]!.click();
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-popup"]'))
        .toBeNull();
    expect(onSwitch).not.toHaveBeenCalled();
    const main = split.querySelector<HTMLButtonElement>(".happy-conversation-switch__main")!;
    await expect.poll(() => main.textContent).toBe("Switch to codex");
    expect(document.activeElement).toBe(chevron);
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(card.getBoundingClientRect().height).toBe(
        modeled(
            signin(),
            720,
            { retry: true, newChat: false, switch: true },
            true,
            conversationFailureTargetKey(TARGETS[2]!),
        ),
    );
    main.click();
    expect(onSwitch).toHaveBeenCalledExactlyOnceWith(TARGETS[2]);
});

it("opens the list downward when there is no room above, and closes on Escape", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
                <Row failure={signin()} onSwitch={() => undefined} targets={TARGETS} />
            </div>
        ),
        { width: 720, height: 600 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    const chevron = split.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
    chevron.click();
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-anchor"]'))
        .not.toBeNull();
    const anchor = document.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="conversation-switch-anchor"]',
    )!;
    const button = split.getBoundingClientRect();
    // The card is at the top of the surface: the list cannot fit above it.
    expect(button.top - 4 - anchor.getBoundingClientRect().height).toBeLessThan(8);
    expect(anchor.dataset["placement"]).toBe("below");
    expect(anchor.getBoundingClientRect().top - button.bottom).toBeCloseTo(4, 1);
    expect(anchor.getBoundingClientRect().right).toBeCloseTo(button.right, 1);
    (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-anchor"]'))
        .toBeNull();
    expect(document.activeElement).toBe(chevron);
});

it("keeps a resolved card in history with a muted record and no actions", async () => {
    const view = createRenderer();
    const switched: ConversationFailure = {
        ...signin(),
        resolution: {
            action: "switched",
            at: CLOCK.now,
            providerId: "claude_work",
            providerLabel: "claude_work",
            modelId: "opus 5.5",
            modelName: "Opus 5.5",
        },
    };
    view.render(
        () => <Row failure={switched} onRetry={() => undefined} onSwitch={() => undefined} />,
        {
            width: 720,
            height: 300,
        },
    );
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(card.querySelectorAll(".happy-button")).toHaveLength(0);
    expect(view.$(".happy-conversation-failure-card__resolution-text").element.textContent).toBe(
        "Switched to claude_work · Opus 5.5",
    );
    expect(card.getBoundingClientRect().height).toBe(
        modeled(switched, 720, { retry: true, newChat: false, switch: true }),
    );
    const handled: ConversationFailure = {
        ...signin(),
        resolution: { action: "handled", at: CLOCK.now },
    };
    view.render(() => <Row failure={handled} onRetry={() => undefined} />, {
        width: 720,
        height: 300,
    });
    await view.ready();
    // Each render is a case of its own; the handled one is the second card.
    expect(
        [
            ...view.container.querySelectorAll(".happy-conversation-failure-card__resolution-text"),
        ].map((node) => node.textContent),
    ).toEqual(["Switched to claude_work · Opus 5.5", "Handled"]);
});

it("offers only Ask Chief of Staff on a failure the conversation has moved past", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Row
                current={false}
                failure={signin()}
                onRetry={() => undefined}
                onSwitch={() => undefined}
                targets={TARGETS}
            />
        ),
        { width: 720, height: 300 },
    );
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card).map((button) => button.text)).toEqual(["Ask Chief of Staff"]);
    expect(card.textContent).toContain("claude auth login");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(signin(), 720, { retry: false, newChat: false, switch: false }, false),
    );
});

it("offers no Ask Chief of Staff and no note in the Chief of Staff's own conversation", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Row
                chiefOwn
                failure={signin()}
                onRetry={() => undefined}
                onSwitch={() => undefined}
                targets={TARGETS}
            />
        ),
        { width: 720, height: 300 },
    );
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card).map((button) => button.text)).toEqual([
        "Retry",
        "Switch to claude_work",
        "Choose another account",
    ]);
    expect(card.querySelector(".happy-conversation-failure-card__ask")).toBeNull();
    expect(card.querySelector(".happy-conversation-failure-card__detail")).toBeNull();
    expect(card.textContent).not.toContain("Chief of Staff");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(
            signin(),
            720,
            { retry: true, newChat: false, switch: true },
            true,
            undefined,
            TARGETS,
            true,
        ),
    );
});

it("leaves no action row in the Chief of Staff's own conversation when no action remains", async () => {
    const view = createRenderer();
    view.render(() => <Row chiefOwn current={false} failure={signin()} />, {
        width: 720,
        height: 300,
    });
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card)).toEqual([]);
    expect(card.querySelector('[data-happy-desktop-ui="conversation-failure-actions"]')).toBeNull();
    /* The frame closes on the message with the same inset it opens with. */
    const body = card
        .querySelector<HTMLElement>(".happy-conversation-failure-card__body")!
        .getBoundingClientRect();
    const bubble = card
        .querySelector<HTMLElement>('[data-happy-desktop-ui="conversation-error-bubble"]')!
        .getBoundingClientRect();
    expect(body.bottom - bubble.bottom).toBe(bubble.top - body.top);
    expect(card.getBoundingClientRect().height).toBe(
        modeled(
            signin(),
            720,
            { retry: false, newChat: false, switch: false },
            false,
            undefined,
            TARGETS,
            true,
        ),
    );
});

it("lists the picker's accounts besides the selected one, and prefers the unspent one with the most week left", () => {
    expect(TARGETS.map((target) => [target.service, target.providerId, target.modelId])).toEqual([
        ["claude", "claude_work", "opus-5.5"],
        ["claude", "claude_extra", "opus-5.5"],
        ["codex", "codex", "gpt-6.1-sol"],
        ["grok", "grok", "grok-4.7"],
    ]);
    // An account without the selected model continues on its top model; one with none enabled is no target.
    const services: readonly ComposerModelService[] = [
        {
            ...SERVICES[0]!,
            accounts: [
                ...SERVICES[0]!.accounts,
                {
                    id: "claude_sonnet",
                    label: "claude_sonnet",
                    models: [model("sonnet-5", "Sonnet 5")],
                },
                {
                    id: "claude_off",
                    label: "claude_off",
                    models: [{ ...OPUS, disabled: true }],
                },
            ],
        },
    ];
    expect(
        conversationSwitchTargets({ services, selection: SELECTION }, undefined).map(
            (target) => `${target.providerId}:${target.modelName}`,
        ),
    ).toEqual(["claude_work:Opus 5.5", "claude_extra:Opus 5.5", "claude_sonnet:Sonnet 5"]);
    // The selected service comes first, whatever the catalog order.
    expect(
        conversationSwitchTargets(
            { services, selection: { service: "codex", account: "codex", model: "gpt-6.1-sol" } },
            undefined,
        )[0]?.service,
    ).toBe("claude");
    const preferred = (usage: ComposerModelUsage) =>
        conversationSwitchTargetPreferred(conversationSwitchTargets(SOURCE, usage), "claude")
            ?.providerId;
    expect(preferred(USAGE)).toBe("claude_work");
    const accounts = (entries: readonly [string, ComposerModelAccountUsage][]) => ({
        accounts: new Map([...USAGE.accounts, ...entries]),
        now: NOW,
    });
    // A spent account, or one whose session is full, gives way to the next on its service.
    expect(preferred(accounts([["claude_work", week(20, true)]]))).toBe("claude_extra");
    expect(
        preferred(
            accounts([
                ["claude_work", { ...week(20), session: { label: "Session", usedPercent: 100 } }],
            ]),
        ),
    ).toBe("claude_extra");
    // Every account on the service spent: another service, read before unread.
    expect(
        preferred(
            accounts([
                ["claude_work", week(100, true)],
                ["claude_extra", week(100, true)],
            ]),
        ),
    ).toBe("codex");
    // Nothing read at all: list order.
    expect(preferred({ accounts: new Map(), now: NOW })).toBe("claude_work");
    expect(conversationSwitchTargetPreferred([], "claude")).toBeUndefined();
});

it("never offers back the account that failed, and reads every other account's state from the picker's usage alone", () => {
    const CODEX: ConversationFailureProvider = {
        id: "codex",
        type: "codex",
        vendorName: "Codex",
        label: "codex",
    };
    const limit = (provider: ConversationFailureProvider, resetsAt: number | null) =>
        notice({ kind: "usage_limit", provider, resetsAt, message: "Usage limit reached" });
    // The composer shows claude_team while the turn failed on Codex: Codex is not offered back.
    const codexFailed = { ...limit(CODEX, NOW + 3_600_000), id: "codex-failed" };
    const failed = conversationSwitchFailedProvider([codexFailed], "codex-failed");
    expect(failed).toBe("codex");
    expect(
        conversationSwitchTargets(SOURCE, USAGE, failed).map((target) => target.providerId),
    ).toEqual(["claude_work", "claude_extra", "grok"]);

    // An earlier limit in the transcript says nothing the picker does not: claude_work
    // shows the picker's reading, and ranks by it, until the picker's usage says it is spent.
    const unread = { services: SERVICES, selection: { ...SELECTION, account: "grok" } };
    const transcript = [
        { ...limit(CLAUDE_WORK, NOW + 3_600_000), id: "earlier" },
        { ...limit(CODEX, null), id: "now" },
    ];
    const ranked = conversationSwitchTargets(
        unread,
        USAGE,
        conversationSwitchFailedProvider(transcript, "now"),
    );
    expect(ranked.find((target) => target.providerId === "claude_work")?.usage).toBe(
        USAGE.accounts.get("claude_work"),
    );
    expect(conversationSwitchTargetPreferred(ranked, "claude")?.providerId).toBe("claude_work");
});

/**
 * The picker's usage watch, as the provider-usage store backs it: it answers
 * with its held reading at once, follows changes while held, and records the
 * refreshes it is asked for.
 */
function liveUsage(initial: ComposerModelUsage) {
    let usage = initial;
    const listeners = new Set<(usage: ComposerModelUsage) => void>();
    const refresh = vi.fn<(accounts: readonly string[]) => void>();
    const watch: ComposerModelUsageWatch = {
        get: () => usage,
        subscribe(listener) {
            listeners.add(listener);
            listener(usage);
            return () => listeners.delete(listener);
        },
        refresh,
    };
    return {
        watch,
        refresh,
        held: () => listeners.size,
        set(next: ComposerModelUsage) {
            usage = next;
            for (const listener of listeners) listener(next);
        },
    };
}

const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "failure-switch",
    submission: { status: "idle" },
    text: "",
};

it("switches from the conversation's live picker source, follows its usage, and refreshes it when unfolded", async () => {
    const live = liveUsage(USAGE);
    const onSwitch = vi.fn();
    const source: ConversationSwitchSource = { ...SOURCE, usageWatch: live.watch };
    const view = createRenderer();
    let failureSet: (failure: ConversationFailure) => void = () => undefined;
    function Conversation() {
        const [failure, setFailure] = useState(signin);
        failureSet = setFailure;
        return conversation(failure);
    }
    const conversation = (failure: ConversationFailure) => (
        <div style={{ display: "flex", height: "600px" }}>
            <ConversationView
                dock={
                    <ConversationDock
                        composer={COMPOSER}
                        onComposerSend={() => undefined}
                        onComposerValueChange={() => undefined}
                    />
                }
                conversationId="failure-switch"
                entries={[notice(failure)]}
                failureActions={{ onRetry: () => undefined, onSwitch }}
                failureClock={CLOCK}
                failureSwitch={source}
            />
        </div>
    );
    view.render(() => <Conversation />, { width: 720, height: 600 });
    await view.ready();
    const main = () =>
        document.querySelector<HTMLButtonElement>(".happy-conversation-switch__main")?.textContent;
    await expect.poll(main).toBe("Switch to claude_work");
    expect(live.held()).toBe(1);
    expect(live.refresh).not.toHaveBeenCalled();

    // The account the button names is spent while the card is on screen.
    live.set({
        accounts: new Map([...USAGE.accounts, ["claude_work", week(100, true)]]),
        now: NOW,
    });
    await expect.poll(main).toBe("Switch to claude_extra");

    document.querySelector<HTMLButtonElement>(".happy-conversation-switch__menu")!.click();
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-popup"]'))
        .not.toBeNull();
    // The refresh the picker asks for when it opens: every account it lists.
    expect(live.refresh).toHaveBeenCalledExactlyOnceWith([
        "claude_work",
        "claude_extra",
        "claude_team",
        "codex",
        "grok",
    ]);
    const gauge = (providerId: string) =>
        [
            ...document.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="conversation-switch-row"]',
            ),
        ]
            .find((row) => row.textContent?.startsWith(providerId))
            ?.querySelector('[data-happy-desktop-ui="composer-model-control-usage-gauge"]')
            ?.textContent;
    expect(gauge("codex")).toBe("82%");
    // A refreshed reading lands in the open list.
    live.set({ accounts: new Map([...USAGE.accounts, ["codex", week(70)]]), now: NOW });
    await expect.poll(() => gauge("codex")).toBe("30%");
    document
        .querySelector<HTMLButtonElement>('[data-happy-desktop-ui="conversation-switch-row"]')!
        .click();
    document.querySelector<HTMLButtonElement>(".happy-conversation-switch__main")!.click();
    expect(onSwitch).toHaveBeenCalledOnce();
    expect(onSwitch.mock.calls[0]![0]).toBe("failed");
    expect(onSwitch.mock.calls[0]![1]).toMatchObject({
        providerId: "claude_work",
        modelId: "opus-5.5",
    });

    // A resolved failure offers nothing, and nothing is followed for it.
    failureSet({ ...signin(), resolution: { action: "retried", at: NOW } });
    await expect.poll(live.held).toBe(0);
    expect(document.querySelector(".happy-conversation-switch")).toBeNull();
});

it("names its best account on the first frame from the usage the picker's owner already holds", async () => {
    // The owner holds a reading in which claude_work is spent, and tells of nothing
    // new: only what `get` answers can put it on the card.
    const held: ComposerModelUsage = {
        accounts: new Map([...USAGE.accounts, ["claude_work", week(100, true)]]),
        now: NOW,
    };
    const subscribe = vi.fn(() => () => undefined);
    const watch: ComposerModelUsageWatch = { get: () => held, subscribe, refresh: () => undefined };
    const labels: (string | null | undefined)[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <div
                ref={(node) => {
                    if (node === null) return;
                    // Every label the button is committed with, from its first.
                    const read = () => {
                        const label = node.querySelector(
                            ".happy-conversation-switch__main",
                        )?.textContent;
                        if (label !== undefined && labels.at(-1) !== label) labels.push(label);
                    };
                    const observer = new MutationObserver(read);
                    observer.observe(node, { characterData: true, childList: true, subtree: true });
                    read();
                    return () => observer.disconnect();
                }}
                style={{ display: "flex", height: "600px" }}
            >
                <ConversationView
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            onComposerSend={() => undefined}
                            onComposerValueChange={() => undefined}
                        />
                    }
                    conversationId="failure-first-frame"
                    entries={[notice(signin())]}
                    failureActions={{ onRetry: () => undefined, onSwitch: () => undefined }}
                    failureClock={CLOCK}
                    failureSwitch={{ ...SOURCE, usageWatch: watch }}
                />
            </div>
        ),
        { width: 720, height: 600 },
    );
    await view.ready();
    await expect
        .poll(() => document.querySelector(".happy-conversation-switch__main")?.textContent)
        .toBe("Switch to claude_extra");
    expect(labels).toEqual(["Switch to claude_extra"]);
    // It still follows the owner while the card offers a switch.
    expect(subscribe).toHaveBeenCalled();
});

it("offers Retry alone when the live picker has no other account", async () => {
    const live = liveUsage(USAGE);
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", height: "500px" }}>
                <ConversationView
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            onComposerSend={() => undefined}
                            onComposerValueChange={() => undefined}
                        />
                    }
                    conversationId="failure-alone"
                    entries={[notice(signin())]}
                    failureActions={{ onRetry: () => undefined, onSwitch: () => undefined }}
                    failureClock={CLOCK}
                    failureSwitch={{
                        services: [{ ...SERVICES[0]!, accounts: [SERVICES[0]!.accounts[2]!] }],
                        selection: SELECTION,
                        usageWatch: live.watch,
                    }}
                />
            </div>
        ),
        { width: 720, height: 500 },
    );
    await view.ready();
    await expect
        .poll(() =>
            [...document.querySelectorAll(".happy-conversation-failure-card .happy-button")].map(
                (button) => `${button.textContent}:${(button as HTMLElement).dataset["variant"]}`,
            ),
        )
        .toEqual(["Retry:secondary"]);
});

it("keeps every account reachable in a short window: the list takes the roomier side and scrolls", async () => {
    const many = conversationSwitchTargets(
        {
            services: [
                {
                    ...SERVICES[0]!,
                    accounts: [
                        ...SERVICES[0]!.accounts,
                        ...["a", "b", "c", "d"].map((id) => ({
                            id: `claude_${id}`,
                            label: `claude_${id}`,
                            models: [OPUS],
                        })),
                    ],
                },
                SERVICES[1]!,
            ],
            selection: SELECTION,
        },
        USAGE,
    );
    expect(many).toHaveLength(7);
    // The supported minimum window, the button near its middle.
    await page.viewport(720, 640);
    onTestFinished(() => page.viewport(1600, 1600));
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ paddingTop: "280px" }}>
                <Row failure={signin()} onSwitch={() => undefined} targets={many} />
            </div>
        ),
        { width: 720, height: 640 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    split.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!.click();
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="conversation-switch-popup"]'))
        .not.toBeNull();
    const popup = document.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="conversation-switch-popup"]',
    )!;
    const button = split.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const roomAbove = button.top - 4 - 8;
    const roomBelow = window.innerHeight - button.bottom - 4 - 8;
    // Neither side holds the whole list, so it opens on the roomier one, inside the window.
    expect(popup.parentElement!.dataset["placement"]).toBe(
        roomAbove >= roomBelow ? "above" : "below",
    );
    expect(box.top).toBeGreaterThanOrEqual(8 - 0.5);
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight - 8 + 0.5);
    // The last account scrolls into the list's view and takes a click.
    const rows = [...popup.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
    const last = rows.at(-1)!;
    last.scrollIntoView({ block: "nearest" });
    const lastBox = last.getBoundingClientRect();
    const viewport = popup.querySelector(".happy-composer-model-control__list-viewport")!;
    expect(viewport.scrollTop).toBeGreaterThan(0);
    expect(lastBox.bottom).toBeLessThanOrEqual(viewport.getBoundingClientRect().bottom + 0.5);
    expect(
        document
            .elementFromPoint(lastBox.left + lastBox.width / 2, lastBox.top + lastBox.height / 2)
            ?.closest('[role="menuitemradio"]'),
    ).toBe(last);
});

const spent = (): ConversationFailure => ({
    kind: "usage_limit",
    provider: { ...CLAUDE, vendorName: "Happy Inference" },
    resetsAt: null,
    creditsSpent: true,
    message: "daemon text",
});
const topUp = (props: Partial<CreditTopUpProps> = {}): CreditTopUpProps => ({
    stage: "choose",
    choice: {
        presets: [
            { value: "1000", label: "$10" },
            { value: "2500", label: "$25" },
        ],
        selected: "2500",
        custom: "",
        symbol: "$",
    },
    opening: false,
    reopens: false,
    testMode: false,
    onSelect: () => undefined,
    onCustomChange: () => undefined,
    onSubmit: () => undefined,
    onRetry: () => undefined,
    ...props,
});
/** One transcript ending on `failure`, whose credits the test changes in place. */
function creditsRender(failure: ConversationFailure, first: ConversationFailureCredits) {
    const view = createRenderer();
    const onRetry = vi.fn();
    const onSwitch = vi.fn();
    let creditsSet: (credits: ConversationFailureCredits) => void = () => undefined;
    function Conversation() {
        const [credits, setCredits] = useState(first);
        creditsSet = setCredits;
        return (
            <div style={{ display: "flex", height: "600px" }}>
                <ConversationView
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            onComposerSend={() => undefined}
                            onComposerValueChange={() => undefined}
                        />
                    }
                    conversationId="failure-credits"
                    entries={[{ ...notice(failure), occurredAt: 100 }]}
                    failureActions={{ onRetry, onSwitch }}
                    failureClock={CLOCK}
                    failureCredits={credits}
                    failureSwitch={{ ...SOURCE, usageWatch: liveUsage(USAGE).watch }}
                />
            </div>
        );
    }
    view.render(() => <Conversation />, { width: 900, height: 600 });
    const card = () => document.querySelector<HTMLElement>(".happy-conversation-failure-card");
    const row = () =>
        [...(card()?.querySelectorAll<HTMLElement>(".happy-button") ?? [])]
            .filter((button) => getComputedStyle(button).visibility === "visible")
            .map(
                (button) =>
                    `${button.getAttribute("aria-label") ?? button.textContent}:${String(button.dataset["variant"])}`,
            );
    const message = () =>
        card()?.querySelector(".happy-conversation-failure-card__message")?.textContent;
    const press = (label: string) =>
        [...document.querySelectorAll<HTMLButtonElement>(".happy-button")]
            .find((button) => button.textContent === label)!
            .click();
    const dialog = () => document.querySelector('[data-testid="credit-top-up"]');
    return {
        view,
        onRetry,
        onSwitch,
        card,
        row,
        message,
        press,
        dialog,
        set: (credits: ConversationFailureCredits) => creditsSet(credits),
    };
}
const SWITCH = ["Switch to claude_work:secondary", "Choose another account:secondary"];

it("leads a spent-credits card with Add credit for a reader who may pay, and returns it to Retry once credit is added", async () => {
    const onSubmit = vi.fn();
    const shown = creditsRender(spent(), { access: "loading", topUp: topUp({ onSubmit }) });
    await shown.view.ready();
    // Until it is known what the reader may do, no button stands where another will.
    await expect.poll(() => shown.message()).toContain("Add credit to keep going.");
    expect(shown.row()).toEqual([]);
    const height = shown.card()!.getBoundingClientRect().height;

    shown.set({ access: "allowed", addedAt: 50, topUp: topUp({ onSubmit }) });
    await expect
        .poll(() => shown.row())
        .toEqual(["Add credit:primary", "Retry:secondary", ...SWITCH]);
    expect(shown.message()).toBe(
        "Your team’s Happy credits have run out. Add credit to keep going.",
    );
    expect(shown.card()!.getBoundingClientRect().height).toBe(height);
    shown.press("Retry");
    expect(shown.onRetry).toHaveBeenCalledOnce();
    shown.press("Switch to claude_work");
    expect(shown.onSwitch).toHaveBeenCalledOnce();

    // Straight to the amounts.
    expect(shown.dialog()).toBeNull();
    shown.press("Add credit");
    await expect.poll(() => shown.dialog()).not.toBeNull();
    const amounts = [...shown.dialog()!.querySelectorAll("[data-value]")];
    expect(amounts.map((amount) => amount.textContent)).toEqual(["$10", "$25", "Other"]);
    shown.dialog()!.querySelector<HTMLButtonElement>(".happy-credit-top-up__act")!.click();
    expect(onSubmit).toHaveBeenCalledOnce();

    shown.set({ access: "allowed", topUp: topUp({ stage: "unconfirmed", reopens: true }) });
    await expect.poll(() => shown.dialog()?.textContent).toContain("no credit has been added");
    expect(shown.message()).not.toContain("was added");

    shown.set({ access: "allowed", addedAt: 200, topUp: topUp() });
    await expect.poll(() => shown.dialog()).toBeNull();
    await expect.poll(() => shown.row()).toEqual(["Retry:primary", ...SWITCH]);
    expect(shown.message()).toBe("Credit was added. Retry to keep going.");
    expect(shown.card()!.getBoundingClientRect().height).toBe(height);
});

it("tells a reader who may not pay whom to ask, with no payment button", async () => {
    const shown = creditsRender(spent(), { access: "denied", topUp: topUp() });
    await shown.view.ready();
    await expect.poll(() => shown.row()).toEqual(["Retry:secondary", ...SWITCH]);
    expect(shown.message()).toBe(
        "Your team’s Happy credits have run out. Ask a server owner to add credit.",
    );
});

it("sends a reader to raise a reached spending cap instead of adding credit, until the team can spend again", async () => {
    const onCapRaise = vi.fn();
    const credits = { access: "allowed", onCapRaise, topUp: topUp() } as const;
    const shown = creditsRender(spent(), credits);
    await shown.view.ready();
    // Not known to be capped: Add credit, as ever.
    await expect
        .poll(() => shown.row())
        .toEqual(["Add credit:primary", "Retry:secondary", ...SWITCH]);
    const height = shown.card()!.getBoundingClientRect().height;
    shown.press("Add credit");
    await expect.poll(() => shown.dialog()).not.toBeNull();

    // Capped takes the top-up away, even one with credit added since.
    shown.set({ ...credits, account: "capped", addedAt: 200 });
    await expect
        .poll(() => shown.row())
        .toEqual(["Raise cap:primary", "Retry:secondary", ...SWITCH]);
    expect(shown.dialog()).toBeNull();
    expect(shown.message()).toBe(
        "Your team has reached its monthly spending cap. Raise it to keep going.",
    );
    expect(shown.card()!.getBoundingClientRect().height).toBe(height);
    shown.press("Raise cap");
    expect(onCapRaise).toHaveBeenCalledOnce();
    shown.press("Retry");
    expect(shown.onRetry).toHaveBeenCalledOnce();
    shown.press("Switch to claude_work");
    expect(shown.onSwitch).toHaveBeenCalledOnce();

    shown.set({ ...credits, account: "available" });
    await expect.poll(() => shown.row()).toEqual(["Retry:primary", ...SWITCH]);
    expect(shown.message()).toBe(
        "Your team can spend its Happy credits again, so you can keep going.",
    );
});

it("tells a reader who may not raise a reached spending cap whom to ask", async () => {
    const shown = creditsRender(spent(), {
        access: "denied",
        account: "capped",
        topUp: topUp(),
    });
    await shown.view.ready();
    await expect.poll(() => shown.row()).toEqual(["Retry:secondary", ...SWITCH]);
    expect(shown.message()).toBe(
        "Your team has reached its monthly spending cap. Ask a server owner to raise it.",
    );
});

it("leaves an ordinary usage limit as it was for a reader who may pay", async () => {
    const { creditsSpent: _spent, ...ordinary } = spent() as Extract<
        ConversationFailure,
        { kind: "usage_limit" }
    >;
    const shown = creditsRender(ordinary, { access: "allowed", addedAt: 200, topUp: topUp() });
    await shown.view.ready();
    await expect.poll(() => shown.row()).toEqual(["Retry:secondary", ...SWITCH]);
    expect(shown.message()).toBe("Happy Inference usage limit reached.");
});

it.each([360, 720])("models a spent-credits card exactly at %ipx", async (width) => {
    for (const credit of [
        "loading",
        "add",
        "ask",
        "capped",
        "cappedAsk",
        "added",
        "available",
    ] as const) {
        const view = createRenderer();
        const failure = spent();
        view.render(
            () => (
                <ConversationEntryView
                    entry={notice(failure)}
                    failure={{
                        current: true,
                        clock: CLOCK,
                        credit,
                        onAddCredit: () => undefined,
                        onRetry: () => undefined,
                    }}
                />
            ),
            { width, height: 300 },
        );
        await view.ready();
        const card = view.container.querySelector<HTMLElement>(".happy-conversation-failure-card")!;
        expect(card.getBoundingClientRect().height).toBe(
            conversationRowHeight(
                [notice(failure)],
                0,
                {
                    surface: "chat",
                    width,
                    failure: {
                        current: true,
                        actions: { retry: true, newChat: false, switch: false },
                        clock: CLOCK,
                        credit,
                    },
                },
                conversationRowHeightCacheCreate(),
            ),
        );
    }
});
