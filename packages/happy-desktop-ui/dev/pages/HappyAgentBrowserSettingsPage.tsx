import { HappyAgentBrowserSettings } from "../../src/pages/settings/HappyAgentBrowserSettings";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import type { HappyAgentSettingsCategory } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-393";
const noop = () => undefined;

const CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "globe", id: "browser", label: "Browser", tone: "teal" },
];

export function HappyAgentBrowserSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Browser: the person's own browser profile for links opened from Happy, and clearing its cookies and site data."
            title="Browser settings"
        >
            {modes.map((mode, index) => (
                <FullScreenSpecimen
                    detail={`${mode} · 1100 × 760`}
                    key={mode}
                    label={`Browser · ${mode}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${mode}-browser-1100x760`}
                    window={{ width: 1100, height: 760 }}
                >
                    <ThemeScope mode={mode}>
                        <HappyAgentSettingsShell
                            activeCategoryId="browser"
                            categories={CATEGORIES}
                            description="Your own browser profile for links opened from Happy"
                            onCategorySelect={noop}
                            onClose={noop}
                            title="Browser"
                        >
                            <HappyAgentBrowserSettings onDataClear={() => Promise.resolve()} />
                        </HappyAgentSettingsShell>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
