import {
    HappyAgentClientToolSettings,
    type HappyAgentClientToolSettingsProps,
} from "../../src/pages/settings/HappyAgentClientToolSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-423";
const noop = () => undefined;

const CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
];

const SPECIMENS: readonly {
    readonly label: string;
    readonly mode: ThemeMode;
    readonly tools: HappyAgentClientToolSettingsProps["tools"];
}[] = [
    {
        label: "Two allowed",
        mode: "light",
        tools: [
            { id: "open_link", label: "Open links in Happy" },
            { id: "open_web_page", label: "Open web pages" },
        ],
    },
    {
        label: "Two allowed dark",
        mode: "dark",
        tools: [
            { id: "open_link", label: "Open links in Happy" },
            { id: "open_web_page", label: "Open web pages" },
        ],
    },
    { label: "Nothing allowed", mode: "light", tools: [] },
];

export function HappyAgentClientToolSettingsPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › General: what agents on the server on screen may do in the app without asking, each taken back with one press."
            title="Client tool settings"
        >
            {SPECIMENS.map((specimen, index) => (
                <FullScreenSpecimen
                    detail={`${specimen.mode} · 1100 × 760`}
                    key={specimen.label}
                    label={specimen.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${specimen.label.toLowerCase().replaceAll(" ", "-")}-1100x760`}
                    window={{ width: 1100, height: 760 }}
                >
                    <ThemeScope mode={specimen.mode}>
                        <HappyAgentSettingsShell
                            activeCategoryId="general"
                            categories={CATEGORIES}
                            description="How Happy looks and works on this computer"
                            onCategorySelect={noop}
                            onClose={noop}
                            title="General"
                        >
                            <HappyAgentClientToolSettings onRemove={noop} tools={specimen.tools} />
                        </HappyAgentSettingsShell>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
