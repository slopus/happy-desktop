import { useState } from "react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
    happyAgentMenusDerive,
    type HappyAgentModel,
    type HappyAgentModelCatalog,
    type HappyAgentModelProvider,
    type HappyAgentProviderGroup,
    type HappyAgentSelection,
} from "happy-desktop-state";
import "./theme.css";
import "./styles/button.css";
import "./styles/composer-model-control.css";
import "./styles/icon.css";
import "./styles/tooltip.css";
import { ComposerModelControl, type ComposerModelSelection } from "./ComposerModelControl";
import { happyAgentComposerModelControlProps } from "./happyAgentComposerModelControl";
import { createRenderer } from "./testing";

function model(
    id: string,
    name: string,
    tiers: readonly ("priority" | "ultrafast")[] = [],
): HappyAgentModel {
    return {
        id,
        name,
        serviceTierOptions:
            tiers.length === 0
                ? []
                : [
                      { id: null, label: "Regular" },
                      ...tiers.map((tier) => ({ id: tier, label: tier })),
                  ],
        thinkingLevels: ["medium", "high"],
        defaultThinkingLevel: "medium",
    };
}

const OPUS = model("anthropic/opus-5-5", "Opus 5.5 1M");
const SONNET = model("anthropic/sonnet-5-5", "Sonnet 5.5");
const CLAUDE_CODE = model("claude-code/opus", "Claude Code · Opus");
const SOL = model("openai/gpt-6.2-sol", "GPT-6.2 Sol", ["priority", "ultrafast"]);
const SOL_FAST = model("openai/gpt-6.2-sol", "GPT-6.2 Sol", ["priority"]);
const CODEX_SOL = model("codex-cli/gpt-6.2-sol", "Codex · GPT-6.2-Sol");
const GROK = model("xai/grok-4.7", "Grok 4.7");
const GEMINI = model("antigravity/gemini-4-neon", "Gemini 4 Neon");

function provider(
    id: string,
    type: string,
    name: string,
    models: readonly HappyAgentModel[],
    extra: Partial<HappyAgentModelProvider> = {},
): HappyAgentModelProvider {
    return { id, type, name, models, hiddenModels: [], enabled: true, hidden: false, ...extra };
}

/**
 * A local Happy Agent's accounts as its `/v0/config` lists them: no groups,
 * several accounts of each service, one of them hidden and serving a pool.
 */
const LOCAL: HappyAgentModelCatalog = {
    defaultProviderId: "claude_extra",
    defaultModelId: OPUS.id,
    models: [OPUS, SONNET, CLAUDE_CODE, SOL, CODEX_SOL, GROK, GEMINI],
    providers: [
        provider("bedrock", "bedrock", "Bedrock", [], {
            enabled: false,
            disabledReason: "not_enabled",
        }),
        provider("claude", "claude", "Current CLI", [OPUS, SONNET, CLAUDE_CODE]),
        provider("codex", "codex", "Current CLI", [SOL, CODEX_SOL]),
        provider("grok", "grok", "Current CLI", [GROK]),
        provider("codex_kirill", "codex", "kirill@bra1ndump", [SOL_FAST], { hidden: true }),
        provider("codex_second", "codex", "kirill2003de@gmail.com", [SOL, CODEX_SOL]),
        provider("claude_extra", "claude", "kirill@bra1ndump", [OPUS, SONNET, CLAUDE_CODE]),
        provider("grok_api", "grok", "API", [GROK]),
        provider("codex_pool", "codex", "Pool", [SOL_FAST], {
            poolMembers: ["codex", "codex_kirill"],
        }),
        provider("claude_work", "claude", "kirill@happy.engineering", [OPUS, SONNET]),
        provider("antigravity", "antigravity", "Antigravity", [GEMINI]),
    ],
};

function on(providerId: string, modelId: string): HappyAgentSelection {
    return { providerId, modelId, effort: "high", permissionMode: "auto" };
}

function localProps(selection: HappyAgentSelection = on("claude_extra", OPUS.id)) {
    return happyAgentComposerModelControlProps(happyAgentMenusDerive(LOCAL, selection), {
        onModelChange: vi.fn(),
        onEffortChange: vi.fn(),
        onChiefOfStaffAsk: vi.fn(() => Promise.resolve()),
    });
}

it("lists a local Happy Agent's accounts under their service, one section each", () => {
    const props = localProps();
    expect(
        props.services.map((service) => ({
            id: service.id,
            label: service.label,
            account: service.account,
            accounts: service.accounts.map((account) => account.label),
        })),
    ).toEqual([
        {
            id: "claude",
            label: "Claude",
            account: "claude_extra",
            accounts: ["Current CLI", "kirill@bra1ndump", "kirill@happy.engineering"],
        },
        {
            id: "codex",
            label: "Codex",
            account: "codex",
            accounts: ["Current CLI", "kirill2003de@gmail.com", "Pool"],
        },
        { id: "grok", label: "Grok", account: "grok", accounts: ["Current CLI", "API"] },
        {
            id: "antigravity",
            label: "Antigravity",
            account: "antigravity",
            accounts: ["Antigravity"],
        },
    ]);
    expect(props.services.every((service) => service.omitSoleAccountName)).toBe(true);
    // The hidden account is offered only through its pool.
    const codex = props.services[1]!;
    expect(codex.accounts.map((account) => account.id)).not.toContain("codex_kirill");
    expect(codex.accounts[2]!.members).toEqual([
        { id: "codex", label: "Current CLI" },
        { id: "codex_kirill", label: "kirill@bra1ndump" },
    ]);
    // Each account keeps its own models, marked as fast as that account runs them.
    expect(
        codex.accounts.map((account) =>
            account.models.map((choice) => `${choice.label}${choice.ultrafast ? " ⚡" : ""}`),
        ),
    ).toEqual([
        ["GPT-6.2 Sol ⚡", "Codex · GPT-6.2-Sol"],
        ["GPT-6.2 Sol ⚡", "Codex · GPT-6.2-Sol"],
        ["GPT-6.2 Sol"],
    ]);
    expect(props.selection).toEqual({
        service: "claude",
        account: "claude_extra",
        model: OPUS.id,
        effort: "high",
    });
    expect(props.selectionModel).toBeUndefined();
    expect(props.accountNotice).toBeUndefined();
});

it("keeps a local selection in its service's section when its account is hidden, gone, or no longer offers the model", () => {
    const hidden = localProps(on("codex_kirill", SOL.id));
    expect(hidden.accountNotice).toEqual({ kind: "hidden" });
    expect(hidden.selection?.service).toBe("codex");
    expect(hidden.selection?.account).toBe("codex_kirill");
    expect(hidden.selectionModel).toMatchObject({ id: SOL.id, label: "GPT-6.2 Sol" });

    const unoffered = localProps(on("claude_work", CLAUDE_CODE.id));
    expect(unoffered.selection?.service).toBe("claude");
    expect(unoffered.selection?.account).toBe("claude_work");

    const gone = localProps(on("claude_removed", OPUS.id));
    expect(gone.accountNotice?.kind).toBe("unavailable");
    expect(gone.selection?.account).toBe("claude_removed");
    expect(gone.selectionModel).toMatchObject({ id: OPUS.id, disabled: true });
});

it("places a local Happy Agent's quick picks in their service's section", () => {
    const at = Date.now();
    const props = happyAgentComposerModelControlProps(
        happyAgentMenusDerive(LOCAL, on("claude_extra", OPUS.id)),
        {
            onModelChange: vi.fn(),
            onEffortChange: vi.fn(),
            uses: {
                version: 2,
                uses: [
                    { providerId: "codex_second", modelId: SOL.id, effort: "high", score: 9, at },
                    {
                        providerId: "claude_extra",
                        modelId: OPUS.id,
                        effort: "medium",
                        score: 7,
                        at,
                    },
                    { providerId: "grok_api", modelId: GROK.id, effort: "high", score: 5, at },
                    // A hidden account is no quick pick.
                    { providerId: "codex_kirill", modelId: SOL.id, effort: "high", score: 99, at },
                ],
            },
        },
    );
    // Most used first.
    expect(props.quickPicks).toEqual([
        { service: "codex", account: "codex_second", model: SOL.id, effort: "high" },
        { service: "claude", account: "claude_extra", model: OPUS.id, effort: "medium" },
        { service: "grok", account: "grok_api", model: GROK.id, effort: "high" },
    ]);
});

const SUBSCRIPTION: HappyAgentProviderGroup = {
    id: "anthropic-subscription",
    name: "Claude",
    kind: "subscription",
};
const KEYS: HappyAgentProviderGroup = { id: "anthropic-api", name: "Anthropic API", kind: "api" };
const PLUGIN: HappyAgentProviderGroup = { id: "plugin-kimi", name: "Kimi", kind: "plugin" };

/** Happy Cloud's connections: each in the group the server puts it in, and one endpoint in none. */
const CLOUD: HappyAgentModelCatalog = {
    defaultProviderId: "team_claude",
    defaultModelId: OPUS.id,
    models: [OPUS, SONNET, GROK],
    providers: [
        provider("kimi", "kimi", "Kimi plugin", [GROK], { group: PLUGIN }),
        provider("endpoint", "openai_compatible", "Team endpoint", [GROK]),
        provider("team_key", "anthropic", "Team key", [OPUS], { group: KEYS }),
        provider("team_claude", "anthropic", "Team", [OPUS, SONNET], { group: SUBSCRIPTION }),
        provider("private", "anthropic", "My account", [OPUS], { group: SUBSCRIPTION }),
    ],
};

it("keeps Happy Cloud's server groups as its sections, and a provider in none as its own", () => {
    const menus = happyAgentMenusDerive(CLOUD, on("endpoint", GROK.id));
    const props = happyAgentComposerModelControlProps(menus, {
        onModelChange: vi.fn(),
        onEffortChange: vi.fn(),
    });
    expect(
        props.services.map((service) => [
            service.id,
            service.label,
            service.accounts.map((account) => account.label),
        ]),
    ).toEqual([
        ["anthropic-subscription", "Claude", ["Team", "My account"]],
        ["anthropic-api", "Anthropic API", ["Team key"]],
        ["plugin-kimi", "Kimi", ["Kimi plugin"]],
        ["endpoint", "Team endpoint", ["Team endpoint"]],
    ]);
    expect(props.selection?.service).toBe("endpoint");
    const onPrivate = happyAgentComposerModelControlProps(
        happyAgentMenusDerive(CLOUD, on("private", OPUS.id)),
        { onModelChange: vi.fn(), onEffortChange: vi.fn() },
    );
    expect(onPrivate.selection?.service).toBe("anthropic-subscription");
    expect(onPrivate.services[0]!.account).toBe("private");
    // A model the connection no longer offers names its provider, as it always has.
    const unoffered = happyAgentComposerModelControlProps(
        happyAgentMenusDerive(CLOUD, on("team_key", SONNET.id)),
        { onModelChange: vi.fn(), onEffortChange: vi.fn() },
    );
    expect(unoffered.selection?.service).toBe("team_key");

    // Retired operator providers carry no group, and are never pooled by service.
    const retired = happyAgentComposerModelControlProps(
        happyAgentMenusDerive(
            {
                ...CLOUD,
                providers: [
                    provider("operator:anthropic", "anthropic", "Operator Claude", [OPUS]),
                    provider("operator:anthropic-2", "anthropic", "Operator Claude 2", [OPUS]),
                ],
            },
            on("operator:anthropic", OPUS.id),
        ),
        { onModelChange: vi.fn(), onEffortChange: vi.fn() },
    );
    expect(retired.services.map((service) => [service.id, service.label])).toEqual([
        ["operator:anthropic", "Operator Claude"],
        ["operator:anthropic-2", "Operator Claude 2"],
    ]);
});

function LocalFixture(props: { onSelect: (selection: ComposerModelSelection) => void }) {
    const projected = localProps();
    const [selection, selectionSet] = useState(projected.selection!);
    return (
        <div
            className="happy-theme-dark"
            style={{ display: "flex", justifyContent: "flex-end", width: 900, paddingTop: 480 }}
        >
            <ComposerModelControl
                onSelect={(next) => {
                    selectionSet(next);
                    props.onSelect(next);
                }}
                selection={selection}
                services={projected.services}
            />
        </div>
    );
}

it("heads each local service with its account, and switches accounts within it", async () => {
    const onSelect = vi.fn();
    const view = createRenderer().render(() => <LocalFixture onSelect={onSelect} />, {
        width: 940,
        height: 580,
        padding: 20,
    });
    await view.ready();
    await userEvent.click(
        view.$('[data-happy-desktop-ui="composer-model-control-trigger"]').element,
    );
    await userEvent.click(
        view.$('[data-happy-desktop-ui="composer-model-control-model-setting"]').element,
    );
    const sections = () =>
        Array.from(
            view.container.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="composer-model-control-service"]',
            ),
        );
    const header = (section: HTMLElement) =>
        [
            section.querySelector(".happy-composer-model-control__service-name")?.textContent,
            section.querySelector(".happy-composer-model-control__account-name")?.textContent,
        ].filter((part) => part !== undefined);
    const rows = (section: HTMLElement) =>
        Array.from(
            section.querySelectorAll(
                '[data-happy-desktop-ui="composer-model-control-row"] .happy-composer-model-control__name',
            ),
            (name) => name.textContent,
        );
    // A service with a choice of accounts names the one it lists; one with a single account does not.
    expect(sections().map(header)).toEqual([
        ["Claude", "kirill@bra1ndump"],
        ["Codex", "Current CLI"],
        ["Grok", "Current CLI"],
        ["Antigravity"],
    ]);
    expect(sections().map(rows)).toEqual([
        ["Opus 5.5 1M", "Sonnet 5.5", "Claude Code · Opus"],
        ["GPT-6.2 Sol", "Codex · GPT-6.2-Sol"],
        ["Grok 4.7"],
        ["Gemini 4 Neon"],
    ]);

    // Another account of the selected service moves the selection onto it.
    const accountLabel = (index: number) =>
        sections()[index]!.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="composer-model-control-account-label"]',
        )!;
    const accountPick = async (index: number, name: string) => {
        await userEvent.click(accountLabel(index));
        const choice = Array.from(
            view.container.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="composer-model-control-accounts"] [role="menuitemradio"]',
            ),
        ).find(
            (candidate) =>
                candidate.querySelector(".happy-composer-model-control__name")?.textContent ===
                name,
        );
        await userEvent.click(choice!);
    };
    await accountPick(0, "kirill@happy.engineering");
    expect(onSelect).toHaveBeenLastCalledWith({
        service: "claude",
        account: "claude_work",
        model: OPUS.id,
        effort: "high",
    });
    expect(header(sections()[0]!)).toEqual(["Claude", "kirill@happy.engineering"]);
    expect(rows(sections()[0]!)).toEqual(["Opus 5.5 1M", "Sonnet 5.5"]);

    // Another service's account only changes which models that service lists.
    await accountPick(1, "Pool");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(header(sections()[1]!)).toEqual(["Codex", "Pool"]);
    expect(rows(sections()[1]!)).toEqual(["GPT-6.2 Sol"]);
}, 60000);
