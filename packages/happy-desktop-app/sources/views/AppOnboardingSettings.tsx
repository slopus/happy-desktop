import { t } from "happy-desktop-i18n";
import {
    happyAgentEntityTile,
    type HappyAgentEntityAvatarsStore,
    type HappyAgentPictureCropStore,
    type HappyAgentOnboardingSettingsSnapshot,
    type HappyAgentOnboardingSettingsStore,
} from "happy-desktop-state";
import {
    HappyAgentOnboardingSettings,
    type HappyAgentOnboardingStepRow,
    type HappyAgentSettingId,
} from "happy-desktop-ui";
import { AppEntityIconPicker } from "./AppEntityIconPicker";

/** Each step's choice as an individual setting; a step this build does not know has none. */
const STEP_SETTINGS: Readonly<Record<string, HappyAgentSettingId | undefined>> = {
    inference: "onboarding-ai",
    plugins: "onboarding-plugins",
    computer: "onboarding-computer",
    teammates: "onboarding-team",
    mobileApp: "onboarding-phone",
    notifications: "onboarding-notifications",
    paymentMethod: "onboarding-payment",
};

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
    /** The picker of entities' icons, where the server gives itself every kind. */
    readonly icons?: HappyAgentEntityAvatarsStore;
    /** The crop every picked picture goes through. */
    readonly pictureCrop?: HappyAgentPictureCropStore;
}) {
    const { snapshot, store, icons } = props;
    const names = steps();
    const server = snapshot.server;
    return (
        <>
            <HappyAgentOnboardingSettings
                {...(server && icons?.everywhereOffered()
                    ? {
                          server: {
                              name: server.name,
                              face: server.avatar
                                  ? {
                                        imageUrl: server.avatar.url,
                                        ...(server.avatar.icon
                                            ? {
                                                  imageTile: happyAgentEntityTile(
                                                      server.avatar.icon,
                                                  ),
                                              }
                                            : {}),
                                    }
                                  : { placeholderSeed: server.name },
                              editable: server.editable,
                              onEdit: (at) =>
                                  icons.pickerOpen(
                                      { kind: "node", name: server.name, avatar: server.avatar },
                                      at,
                                      server.avatar?.icon ?? server.avatar !== null,
                                  ),
                          },
                      }
                    : {})}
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
                        setting: STEP_SETTINGS[gate.id],
                    }),
                )}
                {...(snapshot.taskAutoArchive ? { taskAutoArchive: snapshot.taskAutoArchive } : {})}
            />
            {icons ? (
                <AppEntityIconPicker
                    store={icons}
                    {...(props.pictureCrop ? { pictureCrop: props.pictureCrop } : {})}
                    {...(server?.editable
                        ? { onRename: (name: string) => store.serverNameSave(name) }
                        : {})}
                />
            ) : null}
        </>
    );
}
