import { useSyncExternalStore, type ReactNode } from "react";
import {
    HAPPY_CLOUD_ONBOARDING_CHAT_LANDING,
    happyAgentMobileConnectorStoreUnfollowed,
    happyAgentOnboardingCovers,
    type AppearanceStore,
    type HappyAgentCloudProvidersStore,
    type HappyAgentPaymentsStore,
    type HappyAgentProvidersStore,
    type HappyAgentPluginsStore,
    type HappyAgentClockStore,
    type HappyAgentOnboardingStore,
    type HappyAgentProfileStore,
    type WelcomeStore,
} from "happy-desktop-state";
import {
    ChiefOfStaffIntroScreen,
    CloudOnboardingChat,
    LocalOnboardingScreen,
    ProfileSetupScreen,
    SetupCover,
    SetupPage,
    WelcomeScreen,
    type LocalOnboardingView,
} from "happy-desktop-ui";
import { happyAgentWelcomeSlides } from "../onboarding/happyAgentWelcomeSlides";
import type { AppCloudOnboardingChat } from "../AppHappyAgentView";
import { AppCloudOnboarding, appCloudOnboardingChatMessages } from "./AppCloudOnboarding";
import { useAppMobilePairingOptions } from "./AppMobilePairing";

const noop = () => undefined;
const CHAT_NONE: AppCloudOnboardingChat = {
    get: () => ({ kind: "none" }),
    subscribe: () => () => undefined,
};

export function HappyAgentOnboardingBoundary(props: {
    readonly store: HappyAgentOnboardingStore;
    readonly welcome: WelcomeStore;
    readonly appearance: AppearanceStore;
    readonly profile: HappyAgentProfileStore;
    readonly clock: HappyAgentClockStore;
    readonly online: boolean;
    /** The server this window is joining, as its rail tile names it. */
    readonly serverLabel?: string;
    /**
     * What a new member's placeholder picture is picked by until their first
     * save gives them a user ID, which picks it from then on.
     */
    readonly placeholderSeed: string;
    readonly onRetry: () => void;
    readonly onExternalOpen?: (url: string) => void;
    /** A Happy Cloud server's AI connections, plugins and payments, for its gates. */
    readonly cloudProviders?: () => HappyAgentCloudProvidersStore | undefined;
    readonly plugins?: () => HappyAgentPluginsStore | undefined;
    readonly payments?: () => HappyAgentPaymentsStore | undefined;
    readonly providers?: () => HappyAgentProvidersStore;
    /** The onboarding chat this server was made in, which its setup goes on in. */
    readonly onboardingChat?: AppCloudOnboardingChat;
    readonly children: ReactNode;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const welcome = useSyncExternalStore(
        props.welcome.subscribe,
        props.welcome.get,
        props.welcome.get,
    );
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const profile = useSyncExternalStore(
        props.profile.subscribe,
        props.profile.get,
        props.profile.get,
    );
    const mobile = useSyncExternalStore(
        props.store.mobile.subscribe,
        props.store.mobile.get,
        props.store.mobile.get,
    );
    const chatStore = props.onboardingChat ?? CHAT_NONE;
    const chatRead = useSyncExternalStore(chatStore.subscribe, chatStore.get, chatStore.get);
    const online = props.online;
    // The connector is read only while the phone step's code is on screen.
    const pairing =
        snapshot.state?.completed === false &&
        ((mobile.status === "desktop" && mobile.step.kind === "link") ||
            mobile.status === "pairing");
    const pairingOptions = useAppMobilePairingOptions({
        layout: mobile.status === "desktop" ? "dialog" : "setup",
        direct: pairing ? props.store.mobile.direct : happyAgentMobileConnectorStoreUnfollowed,
        clock: props.clock,
        online: () => online,
        ...(online ? {} : { unavailable: "Happy can't reach this Happy Agent right now." }),
    });
    // A server with onboarding gates decides every step; the reader is in once
    // none is left on screen, and the server stays closed until then. A Happy
    // Cloud member is in once their profile is saved; the server's own setup,
    // naming its Chief of Staff, happens in that bot's chat.
    if (!happyAgentOnboardingCovers(snapshot)) return props.children;
    const chat = chatRead.kind === "ready" ? chatRead.chat : undefined;
    const intro = snapshot.chiefIntro;
    // The account is asked for the server's chat: the sky and Happy typing
    // until it answers, so a chat never shows as the setup pages first.
    if (chatRead.kind === "loading" && (snapshot.flow || snapshot.chiefIntro))
        return (
            <SetupCover>
                <CloudOnboardingChat
                    appearance={appearance.mode}
                    input={{ kind: "none" }}
                    messages={[]}
                    working
                    onComplete={noop}
                    onOptionPick={noop}
                    onTextChange={noop}
                    onTextSubmit={noop}
                />
            </SetupCover>
        );
    // Setup in the chat ends in it: Happy writes while the server completes
    // and the Chief of Staff's first prompt goes, then its conversation opens.
    // An intro that failed to start falls back to the intro page, which says why.
    if (chat && !snapshot.flow?.current && !intro?.error)
        return (
            <SetupCover>
                <CloudOnboardingChat
                    appearance={appearance.mode}
                    {...(chat.avatar ? { avatar: chat.avatar } : {})}
                    input={{ kind: "none" }}
                    messages={[
                        ...(snapshot.flow
                            ? appCloudOnboardingChatMessages(
                                  chat,
                                  snapshot.flow,
                                  props.store.computer.thisComputer !== undefined,
                              )
                            : chat.messages),
                        { id: "landing", role: "agent", text: HAPPY_CLOUD_ONBOARDING_CHAT_LANDING },
                    ]}
                    working
                    onComplete={noop}
                    onOptionPick={noop}
                    onTextChange={noop}
                    onTextSubmit={noop}
                    {...(props.onExternalOpen ? { onLinkOpen: props.onExternalOpen } : {})}
                />
            </SetupCover>
        );
    // Onboarding ends on the Chief of Staff's intro, unless a step came back.
    if (intro && !snapshot.flow?.current)
        return (
            <SetupCover>
                <ChiefOfStaffIntroScreen
                    appearance={appearance.mode}
                    starting={intro.starting}
                    {...(intro.error ? { error: intro.error } : {})}
                    onExternalOpen={props.onExternalOpen}
                    onStart={props.store.chiefStart}
                />
            </SetupCover>
        );
    if (!snapshot.flow?.current && (snapshot.covered || snapshot.flow))
        return (
            <SetupCover>
                <SetupPage title="Finishing setup…" status={{ label: "", busy: true }} />
            </SetupCover>
        );
    if (snapshot.flow) {
        // Setup takes the server's place beside the connection rail, which
        // stays usable, and gives it back when the reader finishes or closes it.
        return (
            <SetupCover>
                <AppCloudOnboarding
                    appearance={appearance.mode}
                    placeholderSeed={props.placeholderSeed}
                    profile={props.profile}
                    profileSnapshot={profile}
                    snapshot={snapshot}
                    store={props.store}
                    {...(props.cloudProviders ? { cloudProviders: props.cloudProviders } : {})}
                    {...(props.plugins ? { plugins: props.plugins } : {})}
                    {...(props.payments ? { payments: props.payments } : {})}
                    {...(props.providers ? { providers: props.providers } : {})}
                    {...(props.serverLabel ? { serverLabel: props.serverLabel } : {})}
                    {...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {})}
                    {...(chat ? { chat } : {})}
                />
            </SetupCover>
        );
    }
    if (!snapshot.state) return props.children;
    if (!welcome.welcomeAcknowledged)
        return (
            <WelcomeScreen
                appearance={appearance.mode}
                backdrop={{ kind: "sky" }}
                onAction={() => {
                    props.welcome.welcomeAcknowledge();
                    props.store.onboardingBegin();
                }}
                onAppearanceChange={props.appearance.appearanceSelect}
                slides={happyAgentWelcomeSlides}
            />
        );
    // A remote Happy Agent admits a new team member only once their profile
    // exists. Local setup never asks for one.
    if (!snapshot.state.steps.profile.done) {
        return (
            <ProfileSetupScreen
                appearance={appearance.mode}
                // A Happy Cloud server is not online until this profile exists,
                // and its profile route answers regardless, so the button
                // waits only on the profile itself; a save that can't reach
                // the server says so under the field.
                busy={profile.saving}
                loading={profile.loading}
                name={profile.name}
                {...(profile.saveError ? { message: profile.saveError } : {})}
                {...(profile.photoError ? { photoError: profile.photoError } : {})}
                {...(profile.photoCrop ? { photoCrop: profile.photoCrop } : {})}
                {...(profile.photoStaged
                    ? {
                          photoUrl: profile.photoStaged.imageUrl,
                          onPhotoRemove: props.profile.photoStagedRemove,
                      }
                    : profile.suggestedPhoto
                      ? {
                            // The photo the sign-in suggests, stored with the name.
                            ...(profile.suggestedPhoto.imageUrl
                                ? { photoUrl: profile.suggestedPhoto.imageUrl }
                                : {}),
                            photoThumbhash: profile.suggestedPhoto.thumbhash,
                            onPhotoRemove: props.profile.suggestedPhotoRemove,
                        }
                      : {})}
                photoOpening={profile.photoActivity === "opening"}
                placeholderSeed={profile.userId ?? props.placeholderSeed}
                {...(props.serverLabel ? { serverLabel: props.serverLabel } : {})}
                onCreate={() => void props.profile.profileCreate()}
                onExternalOpen={props.onExternalOpen}
                onNameChange={props.profile.displayNameUpdate}
                onPhotoChoose={(file) => void props.profile.photoStageChoose(file)}
                onPhotoCropCancel={props.profile.photoCropCancel}
                onPhotoCropConfirm={(region) => void props.profile.photoCropConfirm(region)}
            />
        );
    }
    const view = ((): LocalOnboardingView => {
        switch (mobile.status) {
            case "desktop":
                return { kind: "happy-mobile-desktop", step: mobile.step };
            case "checking":
                return { kind: "happy-mobile-checking" };
            case "offer":
                return {
                    kind: "happy-mobile-offer",
                    busy: !props.online,
                    ...(mobile.message ? { message: mobile.message } : {}),
                };
            case "pairing":
                return { kind: "happy-mobile-pairing" };
            case "configured":
            case "skipped":
                return { kind: "checking", message: snapshot.error ?? "Finishing setup…" };
        }
    })();
    return (
        <LocalOnboardingScreen
            appearance={appearance.mode}
            view={view}
            onExternalOpen={props.onExternalOpen}
            onAssistantsContinue={() => undefined}
            onConnectRetry={props.onRetry}
            onHappyMobileConnect={props.store.mobile.happyMobileConnect}
            onHappyMobileSkip={props.store.mobile.happyMobileSkip}
            happyMobilePairingOptions={pairingOptions}
        />
    );
}
