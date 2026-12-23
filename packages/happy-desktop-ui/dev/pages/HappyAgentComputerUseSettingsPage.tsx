import {
    HappyAgentComputerUseSettings,
    type HappyAgentComputerUseSettingsProps,
} from "../../src/pages/settings/HappyAgentComputerUseSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-422";
const noop = () => undefined;

const CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "globe", id: "browser", label: "Browser", tone: "teal" },
    { icon: "eye", id: "computer-use", label: "Computer use", tone: "purple" },
];

const STATES: readonly (Pick<
    HappyAgentComputerUseSettingsProps,
    "enabled" | "error" | "permissions" | "state"
> & { readonly name: string })[] = [
    {
        name: "off",
        enabled: false,
        state: "off",
        permissions: { accessibility: false, screenRecording: false },
    },
    {
        name: "permissions",
        enabled: true,
        state: "permissions",
        permissions: { accessibility: true, screenRecording: false },
    },
    { name: "starting", enabled: true, state: "starting" },
    {
        name: "running",
        enabled: true,
        state: "running",
        permissions: { accessibility: true, screenRecording: true },
    },
    {
        name: "failed",
        enabled: true,
        state: "failed",
        error: "Computer use didn't start in time.",
    },
];

export function HappyAgentComputerUseSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Computer use: the switch for seeing and controlling apps on this computer, its state, and the macOS permissions it needs."
            title="Computer use settings"
        >
            {modes.flatMap((mode, modeIndex) =>
                STATES.map(({ name, ...state }, index) => (
                    <FullScreenSpecimen
                        detail={`${mode} · 1100 × 620`}
                        key={`${mode}-${name}`}
                        label={`Computer use · ${name} · ${mode}`}
                        number={String(modeIndex * STATES.length + index + 1).padStart(2, "0")}
                        screen={`${mode}-computer-use-${name}-1100x620`}
                        window={{ width: 1100, height: 620 }}
                    >
                        <ThemeScope mode={mode}>
                            <HappyAgentSettingsShell
                                activeCategoryId="computer-use"
                                categories={CATEGORIES}
                                description="See and control apps on this computer"
                                onCategorySelect={noop}
                                onClose={noop}
                                title="Computer use"
                            >
                                <HappyAgentComputerUseSettings
                                    {...state}
                                    onEnabledChange={noop}
                                    onPermissionRequest={noop}
                                />
                            </HappyAgentSettingsShell>
                        </ThemeScope>
                    </FullScreenSpecimen>
                )),
            )}
        </ComponentPage>
    );
}
