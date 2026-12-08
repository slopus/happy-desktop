import { useState } from "react";
import {
    HappyAgentRufloSettings,
    type HappyAgentRufloSettingsProps,
} from "../../src/pages/settings/HappyAgentRufloSettings";
import { HappyAgentConnectionSettingsSection } from "../../src/pages/settings/HappyAgentConnectionSettingsSection";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";

export const componentNumber = "C-378";
const noop = () => undefined;
const base = { maxAgents: 4, projectCount: 0, onEnabledChange: noop };
const cases: readonly (HappyAgentRufloSettingsProps & { readonly label: string })[] = [
    { label: "Reading", status: "loading", ...base },
    { label: "Off, the default", status: "ready", enabled: false, ...base },
    { label: "On", status: "ready", enabled: true, ...base },
    { label: "Saving", status: "ready", enabled: true, saving: true, ...base },
    {
        label: "Save refused",
        status: "ready",
        enabled: false,
        saveError: "Your preference could not be saved. Try changing it again.",
        ...base,
    },
    {
        label: "Offline",
        status: "ready",
        enabled: false,
        unavailable: "This connection is reconnecting. Your last preference is shown.",
        ...base,
    },
    { label: "User settings unavailable", status: "unsupported", ...base },
];

function InteractiveRufloSettings() {
    const [enabled, setEnabled] = useState(false);
    return (
        <HappyAgentConnectionSettingsSection connectionLabel="This Mac">
            <HappyAgentRufloSettings
                enabled={enabled}
                maxAgents={4}
                onEnabledChange={setEnabled}
                projectCount={0}
                status="ready"
            />
        </HappyAgentConnectionSettingsSection>
    );
}

export function HappyAgentRufloSettingsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Ruflo settings"
            summary="The person's general Ruflo switch on each connection, off by default and above every conversation's own, with the limits Ruflo keeps."
        >
            {[1100, 720].map((width) => (
                <FullScreenSpecimen
                    key={width}
                    detail="Settings › Ruflo"
                    label={`Ruflo settings ${width} × 760`}
                    number={String(width)}
                    screen={`ruflo-${width}x760`}
                    window={{ width, height: 760 }}
                >
                    <HappyAgentSettingsShell
                        activeCategoryId="ruflo"
                        categories={[
                            { icon: "settings", id: "general", label: "General", tone: "gray" },
                            {
                                group: "Agents",
                                icon: "plugin",
                                id: "plugins",
                                label: "Plugins",
                                tone: "orange",
                            },
                            {
                                group: "Agents",
                                icon: "branch",
                                id: "ruflo",
                                label: "Ruflo",
                                tone: "purple",
                            },
                        ]}
                        description="An optional orchestration engine for extra agents, off by default"
                        onCategorySelect={noop}
                        onClose={noop}
                        title="Ruflo"
                    >
                        <InteractiveRufloSettings />
                    </HappyAgentSettingsShell>
                </FullScreenSpecimen>
            ))}
            {cases.map(({ label, ...props }, index) => (
                <Specimen
                    key={label}
                    detail="One connection's Ruflo rows"
                    label={label}
                    number={String(index + 1).padStart(2, "0")}
                    stage="surface"
                >
                    <div style={{ display: "flex", flexDirection: "column", width: 640 }}>
                        <HappyAgentConnectionSettingsSection connectionLabel="This Mac">
                            <HappyAgentRufloSettings {...props} />
                        </HappyAgentConnectionSettingsSection>
                    </div>
                </Specimen>
            ))}
        </ComponentPage>
    );
}
