import type {
    HappyAgentOnboardingSettingsSnapshot,
    HappyAgentOnboardingSettingsStore,
} from "happy-desktop-state";
import { HappyAgentOnboardingSettings, type HappyAgentOnboardingStepRow } from "happy-desktop-ui";

/** What each step the server names is called here; a step this build does not know shows its ID. */
const STEPS: Readonly<Record<string, { readonly label: string; readonly description: string }>> = {
    inference: { label: "AI", description: "The server connects an AI account of its own." },
    plugins: { label: "Plugins", description: "The server connects the tools agents work in." },
    computer: {
        label: "Computer",
        description:
            "Each person adds a computer of their own, and only their agents work on it. Required also stops anyone who only has a Windows PC, which can’t run work yet.",
    },
    teammates: { label: "Team", description: "Someone invites a teammate." },
    mobileApp: { label: "Phone", description: "Each person signs in to the mobile app." },
    paymentMethod: { label: "Payment", description: "An owner adds a card for the server." },
};

/** Settings › Administration on Happy Cloud, composed from its store. */
export function AppOnboardingSettings(props: {
    readonly snapshot: HappyAgentOnboardingSettingsSnapshot;
    readonly store: HappyAgentOnboardingSettingsStore;
}) {
    const { snapshot, store } = props;
    return (
        <HappyAgentOnboardingSettings
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            {...(snapshot.saveError ? { saveError: snapshot.saveError.message } : {})}
            loading={snapshot.loading}
            onStepRequirementChange={store.gateRequirementUpdate}
            onTaskAutoArchiveChange={store.taskAutoArchiveMinutesUpdate}
            steps={snapshot.gates.map(
                (gate): HappyAgentOnboardingStepRow => ({
                    id: gate.id,
                    label: STEPS[gate.id]?.label ?? gate.id,
                    description: STEPS[gate.id]?.description ?? "",
                    requirement: gate.requirement,
                    editable: gate.editable,
                    saving: gate.saving,
                }),
            )}
            {...(snapshot.taskAutoArchive ? { taskAutoArchive: snapshot.taskAutoArchive } : {})}
            {...(snapshot.receipts ? { receipts: snapshot.receipts } : {})}
            onReceiptsEnabledChange={store.receiptsEnabledUpdate}
            onReceiptsReadTimesDaysChange={store.receiptsReadTimesDaysUpdate}
            onReceiptsSmallGroupChange={store.receiptsSmallGroupMaxMembersUpdate}
        />
    );
}
