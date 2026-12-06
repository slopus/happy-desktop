import { useState, type ReactElement } from "react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { HappyAgentMenusSnapshot, HappyAgentModelOption } from "happy-desktop-state";
import "./theme.css";
import "./styles/button.css";
import "./styles/composer-model-control.css";
import "./styles/icon.css";
import "./styles/tooltip.css";
import {
    ComposerModelControl,
    composerModelAccountModel,
    type ComposerModelChoice,
    type ComposerModelSelection,
    type ComposerModelService,
} from "./ComposerModelControl";
import { happyAgentComposerModelControlProps } from "./happyAgentComposerModelControl";
import { createRenderer } from "./testing";

const EFFORTS = [
    { id: "medium", label: "Medium" },
    { id: "high", label: "High" },
];
const FAST = [
    { id: null, label: "Standard" },
    { id: "priority", label: "Fast" },
];
const STANDARD = [{ id: null, label: "Standard" }];
const SOL: ComposerModelChoice = {
    id: "sol",
    label: "GPT-6.2 Sol",
    efforts: EFFORTS,
    speeds: FAST,
};
const OPUS: ComposerModelChoice = {
    id: "opus",
    label: "Opus 5.5",
    efforts: EFFORTS,
    speeds: STANDARD,
};
const SERVICES: readonly ComposerModelService[] = [
    {
        id: "codex",
        label: "Codex",
        account: "happy_openai",
        accounts: [
            { id: "happy_openai", label: "Happy Agent · OpenAI", models: [SOL] },
            { id: "codex_cli", label: "Codex CLI · OpenAI", models: [SOL] },
        ],
    },
    {
        id: "claude",
        label: "Claude",
        account: "omniroute",
        accounts: [
            { id: "happy_claude", label: "Happy Agent · Claude", models: [OPUS] },
            { id: "omniroute", label: "Claude Code · OmniRoute", models: [OPUS] },
        ],
    },
];
const SOL_FAST: ComposerModelSelection = {
    service: "codex",
    account: "happy_openai",
    model: "sol",
    effort: "high",
    speed: "priority",
};

/** Holds the selection as a conversation does: a route without the speed drops it. */
function Fixture(props: {
    selection: ComposerModelSelection;
    onSpeedSelect?: (speed: string | null) => void;
}) {
    const [selection, setSelection] = useState(props.selection);
    return (
        <div
            className="happy-theme-dark"
            style={{ display: "flex", justifyContent: "flex-end", width: 1100, paddingTop: 420 }}
        >
            <ComposerModelControl
                onSelect={(next) => {
                    const account = SERVICES.find(
                        (service) => service.id === next.service,
                    )?.accounts.find((candidate) => candidate.id === next.account);
                    const model = account
                        ? composerModelAccountModel(account, next.model)
                        : undefined;
                    const kept = model?.speeds?.some((speed) => speed.id === selection.speed);
                    setSelection(
                        kept && selection.speed ? { ...next, speed: selection.speed } : next,
                    );
                }}
                onSpeedSelect={(speed) => {
                    props.onSpeedSelect?.(speed);
                    const { speed: _previous, ...rest } = selection;
                    setSelection(speed === null ? rest : { ...rest, speed });
                }}
                selection={selection}
                services={SERVICES}
            />
        </div>
    );
}

function render(element: () => ReactElement) {
    return createRenderer().render(element, { width: 1140, height: 520, padding: 20 });
}

const ui = (name: string) => `[data-happy-desktop-ui="${name}"]`;

it("offers Speed where the route has two, and names Fast on the pill", async () => {
    const onSpeedSelect = vi.fn();
    const view = render(() => <Fixture onSpeedSelect={onSpeedSelect} selection={SOL_FAST} />);
    await view.ready();
    const trigger = view.$(ui("composer-model-control-trigger"));
    const summary = () =>
        trigger.element.querySelector(".happy-composer-model-control__summary")?.textContent;
    expect(summary()).toBe("GPT-6.2 SolHigh· Fast");
    expect(trigger.element.getAttribute("aria-label")).toBe(
        "Model: GPT-6.2 Sol. Effort: High. Speed: Fast.",
    );
    await userEvent.click(trigger.element);
    const speed = view.$(ui("composer-model-control-speed-setting"));
    expect(
        speed.element.querySelector(".happy-composer-model-control__setting-value")?.textContent,
    ).toBe("Fast");
    await userEvent.click(speed.element);
    const options = Array.from(
        view.container.querySelectorAll<HTMLElement>(
            `${ui("composer-model-control-speeds")} [role="menuitemradio"]`,
        ),
    );
    expect(
        options.map(
            (option) => option.querySelector(".happy-composer-model-control__name")?.textContent,
        ),
    ).toEqual(["Standard", "Fast"]);
    expect(options.map((option) => option.getAttribute("aria-checked"))).toEqual(["false", "true"]);
    await userEvent.click(options[0]!);
    expect(onSpeedSelect).toHaveBeenCalledWith(null);
    // Standard is the default, so the pill names only the model and effort again.
    await vi.waitFor(() => expect(summary()).toBe("GPT-6.2 SolHigh"));
    expect(view.container.querySelector(ui("composer-model-control-menu"))).toBeNull();
}, 60000);

it("names each harness's speeds and says when a switch loses Fast", async () => {
    const view = render(() => <Fixture selection={SOL_FAST} />);
    await view.ready();
    const trigger = view.$(ui("composer-model-control-trigger"));
    await userEvent.click(trigger.element);
    await userEvent.click(view.$(ui("composer-model-control-model-setting")).element);
    const headers = view.container.querySelectorAll<HTMLElement>(
        ui("composer-model-control-account-label"),
    );
    await userEvent.click(headers[0]!);
    expect(view.$(ui("composer-model-control-accounts-heading")).element.textContent).toBe(
        "Harness for Codex",
    );
    expect(
        Array.from(
            view.container.querySelectorAll<HTMLElement>(ui("composer-model-control-account")),
        ).map((row) => [
            row.querySelector(".happy-composer-model-control__name")?.textContent,
            row.querySelector(ui("composer-model-control-account-speeds"))?.textContent,
        ]),
    ).toEqual([
        ["Happy Agent · OpenAI", "Standard · Fast"],
        ["Codex CLI · OpenAI", "Standard · Fast"],
    ]);
    // Picking Opus on the Omni Route harness, which offers only Standard.
    const opus = Array.from(
        view.container.querySelectorAll<HTMLElement>(ui("composer-model-control-row")),
    ).find((row) => row.textContent === "Opus 5.5");
    await userEvent.click(opus!);
    const notice = view.$(ui("composer-model-control-speed-notice"));
    expect(notice.element.textContent).toBe(
        "Fast isn't offered on Claude Code · OmniRoute. Using Standard.",
    );
    expect(
        trigger.element.querySelector(".happy-composer-model-control__summary")?.textContent,
    ).toBe("Opus 5.5Medium");
    // The route has one speed: the menu names it without offering a choice.
    const only = view.$(ui("composer-model-control-speed-only"));
    expect(only.element.textContent).toBe("SpeedStandardFast isn't offered here");
    expect(view.container.querySelector(ui("composer-model-control-speed-setting"))).toBeNull();
    await userEvent.click(trigger.element);
    expect(view.container.querySelector(ui("composer-model-control-speed-notice"))).toBeNull();
}, 60000);

const SOL_OPTION: HappyAgentModelOption = {
    providerId: "happy_openai",
    providerName: "Happy Agent · OpenAI",
    providerType: "codex",
    modelId: "sol",
    name: "GPT-6.2 Sol",
    disabled: false,
    current: true,
    efforts: [{ level: "high", label: "High" }],
    defaultEffort: "high",
    serviceTierOptions: [
        { id: null, label: "Regular" },
        { id: "priority", label: "Fast" },
    ],
};

const MENUS: HappyAgentMenusSnapshot = {
    modelOptions: [SOL_OPTION],
    effortOptions: [],
    permissionModeOptions: [],
    serviceTierOptions: [],
    currentProviderId: "happy_openai",
    currentModelId: "sol",
    currentAccount: "available",
    currentOption: SOL_OPTION,
    currentEffort: "high",
    currentPermissionMode: "auto",
    currentServiceTier: "priority",
};

it("projects the catalog's speeds, calling the default route Standard", () => {
    const onServiceTierChange = vi.fn();
    const props = happyAgentComposerModelControlProps(MENUS, {
        onModelChange: vi.fn(),
        onEffortChange: vi.fn(),
        onServiceTierChange,
    });
    expect(props.services[0]!.accounts[0]!.models[0]!.speeds).toEqual([
        { id: null, label: "Standard" },
        { id: "priority", label: "Fast" },
    ]);
    expect(props.selection?.speed).toBe("priority");
    props.onSpeedSelect?.(null);
    expect(onServiceTierChange).toHaveBeenLastCalledWith(undefined);
    props.onSpeedSelect?.("priority");
    expect(onServiceTierChange).toHaveBeenLastCalledWith("priority");
    // Without a handler, as in Settings, no speed is shown or offered.
    const settings = happyAgentComposerModelControlProps(MENUS, {
        onModelChange: vi.fn(),
        onEffortChange: vi.fn(),
    });
    expect(settings.services[0]!.accounts[0]!.models[0]!.speeds).toBeUndefined();
    expect(settings.selection?.speed).toBeUndefined();
    expect(settings.onSpeedSelect).toBeUndefined();
});

it("names the model, not the harness, when a model on the same harness lacks Fast", async () => {
    const luna: ComposerModelChoice = {
        id: "luna",
        label: "GPT-6.2 Luna",
        efforts: EFFORTS,
        speeds: STANDARD,
    };
    const services: readonly ComposerModelService[] = [
        {
            id: "codex",
            label: "Codex",
            account: "happy_openai",
            accounts: [{ id: "happy_openai", label: "Happy Agent · OpenAI", models: [SOL, luna] }],
        },
    ];
    const view = render(() => (
        <div style={{ display: "flex", justifyContent: "flex-end", width: 1100, paddingTop: 420 }}>
            <ComposerModelControl
                onSpeedSelect={() => undefined}
                selection={SOL_FAST}
                services={services}
            />
        </div>
    ));
    await view.ready();
    await userEvent.click(view.$(ui("composer-model-control-trigger")).element);
    await userEvent.click(view.$(ui("composer-model-control-model-setting")).element);
    const row = Array.from(
        view.container.querySelectorAll<HTMLElement>(ui("composer-model-control-row")),
    ).find((candidate) => candidate.textContent === "GPT-6.2 Luna");
    await userEvent.click(row!);
    expect(view.$(ui("composer-model-control-speed-notice")).element.textContent).toBe(
        "Fast isn't offered on GPT-6.2 Luna. Using Standard.",
    );
}, 60000);
