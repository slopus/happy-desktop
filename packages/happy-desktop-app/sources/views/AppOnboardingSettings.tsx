import { t } from "happy-desktop-i18n";
import type {
    HappyAgentOnboardingSettingsSnapshot,
    HappyAgentOnboardingSettingsStore,
} from "happy-desktop-state";
import { HappyAgentOnboardingSettings, type HappyAgentOnboardingStepRow } from "happy-desktop-ui";

/** What each step the server names is called here; a step this build does not know shows its ID. */
function steps(): Readonly<
    Record<string, { readonly label: string; readonly description: string }>
> {
    const words = t().app.onboardingSettings;
    return {
        inference: { label: words.aiLabel, description: words.aiDescription },
        plugins: { label: words.pluginsLabel, description: words.pluginsDescription },
        computer: { label: words.computerLabel, description: words.computerDescription },
        teammates: { label: words.teamLabel, description: words.teamDescription },
        mobileApp: { label: words.phoneLabel, description: words.phoneDescription },
        notifications: {
            label: words.notificationsLabel,
            description: words.notificationsDescription,
        },
        paymentMethod: { label: words.paymentLabel, description: words.paymentDescription },
    };
}

/** Settings › Administration on Happy Cloud, composed from its store. */
export function AppOnboardingSettings(props: {
    readonly snapshot: HappyAgentOnboardingSettingsSnapshot;
    readonly store: HappyAgentOnboardingSettingsStore;
}) {
    const { snapshot, store } = props;
    const names = steps();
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
                    label: names[gate.id]?.label ?? gate.id,
                    description: names[gate.id]?.description ?? "",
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
