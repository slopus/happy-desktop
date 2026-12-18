import {
    HappyAgentOnboardingSettings,
    type HappyAgentOnboardingSettingsProps,
    type HappyAgentOnboardingStepRow,
} from "../../src/pages/settings/HappyAgentOnboardingSettings";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-347";
const noop = () => undefined;

const steps: readonly HappyAgentOnboardingStepRow[] = [
    {
        id: "computer",
        label: "Computer",
        description:
            "Each person adds a computer of their own, and only their agents work on it. Required also stops anyone who only has a Windows PC, which can’t run work yet.",
        requirement: "optional",
        editable: true,
        saving: false,
    },
    {
        id: "mobileApp",
        label: "Phone",
        description: "Each person signs in to the mobile app.",
        requirement: "required",
        editable: true,
        saving: true,
    },
];

const cases: readonly {
    readonly id: string;
    readonly label: string;
    readonly props: HappyAgentOnboardingSettingsProps;
}[] = [
    {
        id: "owner",
        label: "Owner",
        props: {
            loading: false,
            steps,
            taskAutoArchive: { minutes: 1440, editable: true, saving: false },
            receipts: {
                enabled: true,
                readTimesDays: 30,
                smallGroupMaxMembers: 100,
                editable: true,
                saving: false,
            },
            onStepRequirementChange: noop,
            onTaskAutoArchiveChange: noop,
            onReceiptsEnabledChange: noop,
            onReceiptsReadTimesDaysChange: noop,
            onReceiptsSmallGroupChange: noop,
        },
    },
    {
        id: "member",
        label: "Member, read only",
        props: {
            loading: false,
            steps: steps.map((step) => ({ ...step, editable: false })),
            taskAutoArchive: { minutes: 1440, editable: false, saving: false },
            receipts: {
                enabled: false,
                readTimesDays: 30,
                smallGroupMaxMembers: 100,
                editable: false,
                saving: false,
            },
            onStepRequirementChange: noop,
        },
    },
    {
        id: "refused",
        label: "Change refused",
        props: {
            loading: false,
            steps,
            saveError: "Only owners can change onboarding.",
            onStepRequirementChange: noop,
        },
    },
    {
        id: "archive-only",
        label: "Auto-archive only, custom delay saving",
        props: {
            loading: false,
            steps: [],
            taskAutoArchive: { minutes: 2 * 1440, editable: true, saving: true },
            onStepRequirementChange: noop,
            onTaskAutoArchiveChange: noop,
        },
    },
    {
        id: "loading",
        label: "Reading",
        props: {
            loading: true,
            steps: [],
            onStepRequirementChange: noop,
        },
    },
];

export function HappyAgentOnboardingSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Administration on Happy Cloud, shown to owners: each step a joining person is asked for, off, optional or required. Organization onboarding is the operator's and is not listed. Below, how long a task everyone has left waits before it is archived, and the server's read receipts: on or off, how long read times are kept, and up to how many members a conversation shows them."
            title="Administration settings"
        >
            {modes.flatMap((mode) =>
                cases.map((entry, index) => (
                    <FullScreenSpecimen
                        detail={`${mode} · 1100 × 900`}
                        key={`${mode}-${entry.id}`}
                        label={`${entry.label} · ${mode}`}
                        number={String(index + 1).padStart(2, "0")}
                        screen={`${mode}-${entry.id}-1100x900`}
                        window={{ width: 1100, height: 900 }}
                    >
                        <ThemeScope mode={mode}>
                            <HappyAgentSettingsShell
                                activeCategoryId="administration"
                                categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                                description="How this server is set up for everyone on it"
                                onCategorySelect={noop}
                                onClose={noop}
                                title="Administration"
                            >
                                <HappyAgentOnboardingSettings {...entry.props} />
                            </HappyAgentSettingsShell>
                        </ThemeScope>
                    </FullScreenSpecimen>
                )),
            )}
        </ComponentPage>
    );
}
