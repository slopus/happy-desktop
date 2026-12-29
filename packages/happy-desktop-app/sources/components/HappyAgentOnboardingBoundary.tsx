import type { AppHappyAgentSetup } from "../AppHappyAgentView";
import { t } from "happy-desktop-i18n";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import {
    happyAgentMobileConnectorStoreUnfollowed,
    happyAgentOnboardingCovers,
    happyAgentOnboardingGateStands,
    happyCloudOnboardingChatCards,
    type AppearanceStore,
    type HappyAgentCloudProvidersStore,
    type HappyAgentPaymentsStore,
    type HappyAgentProvidersStore,
    type HappyAgentPluginsStore,
    type HappyAgentClockStore,
    type HappyAgentOnboardingStore,
    type HappyCloudOnboardingChatStore,
    type HappyCloudOnboardingChatSnapshot,
    type HappyAgentProfileStore,
    type WelcomeStore,
} from "happy-desktop-state";
import {
    ChiefOfStaffIntroScreen,
    CloudOnboardingChat,
    CloudOnboardingPhoneHandoff,
    LocalOnboardingScreen,
    OnboardingMore,
    ProfileSetupScreen,
    SetupCover,
    SetupPage,
    WelcomeScreen,
    windowCrossfade,
    type LocalOnboardingView,
} from "happy-desktop-ui";
import { happyAgentWelcomeSlides } from "../onboarding/happyAgentWelcomeSlides";
import { AppCloudOnboarding, AppCloudOnboardingChatCard } from "./AppCloudOnboarding";
import {
    appCloudOnboardingChatProps,
    type AppCloudOnboardingChatStepLive,
} from "./AppCloudOnboardingChatProps";
import { useAppCloudPhoneSignIn } from "./appCloudPhoneSignIn";
import { useAppMobilePairingOptions } from "./AppMobilePairing";

/** One subscribe per onboarding store, so the boundary's subscription is stable. */
const chatSubscribeNone = () => () => undefined;
const chatNone = () => undefined;

/**
 * The chat reads while the window shows it: told as its node comes and goes,
 * and as the window is hidden and shown again.
 */
const chatPresences = new WeakMap<
    HappyCloudOnboardingChatStore,
    (node: HTMLElement | null) => (() => void) | undefined
>();
function chatPresence(chat: HappyCloudOnboardingChatStore) {
    // One callback per chat, so a render that keeps the node keeps the reads going.
    const kept = chatPresences.get(chat);
    if (kept) return kept;
    const presence = (node: HTMLElement | null) => {
        if (!node) return undefined;
        const shown = () => chat.presenceUpdate(document.visibilityState !== "hidden");
        document.addEventListener("visibilitychange", shown);
        shown();
        return () => {
            document.removeEventListener("visibilitychange", shown);
            chat.presenceUpdate(false);
        };
    };
    chatPresences.set(chat, presence);
    return presence;
}

const landingSubscribers = new WeakMap<
    HappyAgentOnboardingStore,
    (listener: () => void) => () => void
>();

/**
 * The store's subscribe, with one difference: the notification that ends
 * setup, the server's own surface taking the place of what covered it, is
 * drawn as one cross-fade of the window rather than a cut from the onboarding
 * sky to the app.
 */
function landingSubscribe(store: HappyAgentOnboardingStore): (listener: () => void) => () => void {
    const kept = landingSubscribers.get(store);
    if (kept) return kept;
    const subscribe = (listener: () => void) => {
        let covered = happyAgentOnboardingCovers(store.get());
        return store.subscribe(() => {
            const was = covered;
            covered = happyAgentOnboardingCovers(store.get());
            if (was && !covered) windowCrossfade(listener);
            else listener();
        });
    };
    landingSubscribers.set(store, subscribe);
    return subscribe;
}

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
    readonly children: ReactNode;
}) {
    const snapshot = useSyncExternalStore(
        landingSubscribe(props.store),
        props.store.get,
        props.store.get,
    );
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
    const online = props.online;
    // The server's onboarding chat, for the person who made the server, on its own API.
    const chatStore = props.store.onboardingChat();
    const chat = useSyncExternalStore(
        chatStore?.subscribe ?? chatSubscribeNone,
        chatStore?.get ?? chatNone,
        chatStore?.get ?? chatNone,
    );
    const hold = useAppCloudChatHold(chat, props.store);
    // The server as its onboarding chat names it on every read, its display
    // name, where there is one; otherwise as the rail does.
    const serverLabel = chat?.server.displayName.trim() || props.serverLabel;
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
        ...(online ? {} : { unavailable: t().app.onboarding.unreachable }),
    });
    // A server with onboarding gates decides every step; the reader is in once
    // none is left on screen, and the server stays closed until then. A Happy
    // Cloud member is in once their profile is saved; the server's own setup,
    // naming its Chief of Staff, happens in that bot's chat.
    if (!happyAgentOnboardingCovers(snapshot)) return props.children;
    // The chat stands in the setup's place while it is open, and once
    // completed, its Complete spinning, until the Chief of Staff's
    // conversation is ready under it: the window then cross-fades from the
    // chat straight into it, with no page between.
    if (chatStore && chat && (snapshot.state?.chat?.status === "open" || snapshot.chatLanding)) {
        const setup = {
            welcome: props.welcome,
            onboarding: props.store,
            profile: props.profile,
            clock: props.clock,
            retry: props.onRetry,
            ...(props.cloudProviders ? { cloudProviders: props.cloudProviders } : {}),
            ...(props.plugins ? { plugins: props.plugins } : {}),
            ...(props.payments ? { payments: props.payments } : {}),
            ...(props.providers ? { providers: props.providers } : {}),
        };
        const stepLive = appCloudChatCards({
            chatStore,
            chat,
            setup,
            placeholderSeed: props.placeholderSeed,
            serverLabel,
            onExternalOpen: props.onExternalOpen,
        });
        return (
            <SetupCover>
                <span hidden ref={chatPresence(chatStore)} />
                {hold.look}
                <CloudOnboardingChat
                    appearance={appearance.mode}
                    {...appCloudOnboardingChatProps(
                        chatStore,
                        chat,
                        undefined,
                        props.onExternalOpen,
                        stepLive,
                        // The server is this window's own: choosing a look keeps it there.
                        { appearance: props.appearance, keep: () => undefined },
                        hold.held,
                    )}
                    menu={<OnboardingMore onExternalOpen={props.onExternalOpen} signOut />}
                />
                <AppCloudChatHandoff
                    chatStore={chatStore}
                    chat={chat}
                    setup={setup}
                    serverLabel={serverLabel}
                />
            </SetupCover>
        );
    }
    // Onboarding ends on the Chief of Staff's intro, unless a step came back.
    const intro = snapshot.chiefIntro;
    if (intro && !snapshot.flow?.current)
        return (
            <SetupCover>
                <ChiefOfStaffIntroScreen
                    appearance={appearance.mode}
                    {...(intro.name ? { chiefOfStaffName: intro.name } : {})}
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
                <SetupPage
                    title={t().app.onboarding.finishingSetup}
                    status={{ label: "", busy: true }}
                />
            </SetupCover>
        );
    if (snapshot.flow) {
        // Setup takes the server's place beside the connection rail, which
        // stays usable, and gives it back when the reader finishes or closes it.
        return (
            <SetupCover>
                <AppCloudOnboarding
                    appearance={appearance.mode}
                    clock={props.clock}
                    placeholderSeed={props.placeholderSeed}
                    profile={props.profile}
                    profileSnapshot={profile}
                    snapshot={snapshot}
                    store={props.store}
                    {...(props.cloudProviders ? { cloudProviders: props.cloudProviders } : {})}
                    {...(props.plugins ? { plugins: props.plugins } : {})}
                    {...(props.payments ? { payments: props.payments } : {})}
                    {...(props.providers ? { providers: props.providers } : {})}
                    {...(serverLabel ? { serverLabel } : {})}
                    {...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {})}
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
                {...(serverLabel ? { serverLabel } : {})}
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
                return {
                    kind: "checking",
                    message: snapshot.error ?? t().app.onboarding.finishingSetup,
                };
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

/**
 * The agent's message that brings the AI or the code card, while that card's
 * own look at this computer runs: the chat shows the agent typing until it has
 * ended, or taken too long, so the card comes with what was found in it.
 * `look` starts it, drawn where the chat is.
 */
export function useAppCloudChatHold(
    chat: HappyCloudOnboardingChatSnapshot | undefined,
    onboarding: HappyAgentOnboardingStore | undefined,
): { readonly held: string | undefined; readonly look: ReactNode } {
    const local = onboarding?.computer.thisComputer;
    const computer = local?.works ? local : undefined;
    const live =
        chat && [...happyCloudOnboardingChatCards(chat)].find(([, c]) => c.state === "live");
    const id = live?.[0];
    const card = live?.[1].gate;
    const waits = (): string | undefined =>
        computer &&
        id !== undefined &&
        (card === "inference" || card === "plugins") &&
        computer.cardWaits(id, card)
            ? id
            : undefined;
    const held = useSyncExternalStore(computer?.subscribe ?? chatSubscribeNone, waits, waits);
    const start = useCallback(
        (node: HTMLElement | null) => {
            if (node && held !== undefined && (card === "inference" || card === "plugins"))
                computer?.cardLook(held, card);
        },
        [computer, held, card],
    );
    return { held, look: held === undefined ? null : <span hidden ref={start} /> };
}

type ChatProps = {
    chatStore: HappyCloudOnboardingChatStore;
    chat: HappyCloudOnboardingChatSnapshot;
    setup: AppHappyAgentSetup | undefined;
    serverLabel: string | undefined;
};
export function appCloudChatCards(
    props: ChatProps & {
        placeholderSeed: string;
        /** Whether this app connects the computer it runs on itself, until `setup` says. */
        runner?: boolean;
        onExternalOpen: ((url: string) => void) | undefined;
    },
): AppCloudOnboardingChatStepLive {
    const { chatStore, chat, setup, serverLabel } = props;
    const replyTo = chat.awaiting;
    const answer = (gateId: string) => {
        if (chat.awaiting) setup?.onboarding.onboardingChatAnswer(chatStore, chat.awaiting, gateId);
    };
    // One element per card in every state of its step, so the card is
    // the same node from the moment its message asks for it.
    return (card, kind) => (
        <AppCloudOnboardingChatCard
            gate={card.gate}
            kind={kind}
            {...(card.focus ? { focus: card.focus } : {})}
            {...(card.copy ? { copy: card.copy } : {})}
            {...(card.state === "superseded"
                ? { superseded: true }
                : card.state === "live"
                  ? {}
                  : { result: { outcome: card.state, label: card.label } })}
            placeholderSeed={props.placeholderSeed}
            {...(setup ? { setup } : {})}
            {...(props.runner ? { runner: true } : {})}
            // Skip answers the card in the chat, from the chat alone; a
            // step done on the phone is taken there by its handoff.
            {...(card.state === "live" && replyTo !== null
                ? {
                      skip: {
                          disabled: chat.pending !== undefined,
                          onSelect: () => chatStore.stepSkip(card.gate, replyTo),
                      },
                      form: {
                          open: chat.form?.replyTo === replyTo,
                          onOpen: (opener) => chatStore.formOpen(card.gate, replyTo, opener),
                          onClose: (closing) => chatStore.formClose(replyTo, closing),
                      },
                      onSignInReopen: chatStore.signInReopened,
                      onCommandCopy: chatStore.commandCopied,
                      answer: () => answer(card.gate),
                      // More than one AI account or code host may be connected,
                      // so the person says when to go on. Every server takes the
                      // answer, however long after the step was done.
                      ...(happyAgentOnboardingGateStands({ kind })
                          ? {
                                proceed: {
                                    busy: chat.pending !== undefined,
                                    // One the server refused is sent again.
                                    onSelect: () =>
                                        chat.error?.retry
                                            ? chatStore.answerRetry()
                                            : answer(card.gate),
                                },
                            }
                          : {}),
                      ...(kind === "mobileApp" || kind === "notifications"
                          ? { handoff: () => chatStore.handoffOpen(card.gate, replyTo) }
                          : {}),
                  }
                : {})}
            {...(serverLabel ? { serverLabel } : {})}
            {...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {})}
        />
    );
}
export function AppCloudChatHandoff(props: ChatProps) {
    const { chatStore, chat, setup, serverLabel } = props;
    const snapshot = useSyncExternalStore(
        setup?.onboarding.subscribe ?? chatSubscribeNone,
        setup?.onboarding.get ?? chatNone,
        setup?.onboarding.get ?? chatNone,
    );
    const profile = useSyncExternalStore(
        setup?.profile.subscribe ?? chatSubscribeNone,
        setup?.profile.get ?? chatNone,
        setup?.profile.get ?? chatNone,
    );
    const { phone: signIn, shown } = useAppCloudPhoneSignIn(
        chat.handoff && chat.handoff.step !== "notifications"
            ? setup?.onboarding.phonePairing
            : undefined,
        setup?.clock,
    );
    // Keep the transcript mounted. Registration can arrive before the chat answer.
    let instructions;
    const handoff = chat.handoff;
    if (handoff) {
        const gate = snapshot?.flow?.gates.find((gate) => gate.id === handoff.step);
        const phone = gate?.kind === "mobileApp" ? gate : undefined;
        // The agent's words for the page, from the card that offered it.
        const copy = [...happyCloudOnboardingChatCards(chat).values()]
            .filter((card) => card.gate === handoff.step)
            .at(-1)?.copy;
        if (
            !phone?.phone &&
            (handoff.step === "notifications" || gate?.status !== "done") &&
            !chat.completing &&
            !chat.completed &&
            !snapshot?.chatLanding
        )
            instructions = (
                <>
                    <CloudOnboardingPhoneHandoff
                        onClose={() => chatStore.handoffClose(handoff.replyTo)}
                        purpose={handoff.step === "notifications" ? "notifications" : "app"}
                        appStoreUrl={phone?.appStoreUrl ?? null}
                        playStoreUrl={phone?.playStoreUrl ?? null}
                        {...(profile?.email ? { email: profile.email } : {})}
                        {...(signIn ? { phone: signIn } : {})}
                        skip={{
                            disabled: chat.pending !== undefined,
                            onSelect: () => chatStore.handoffSkip(handoff.replyTo),
                        }}
                        {...(copy
                            ? {
                                  copy: {
                                      ...(copy.screenTitle ? { title: copy.screenTitle } : {}),
                                      ...(copy.screenBody ? { body: copy.screenBody } : {}),
                                      ...(copy.skipLabel ? { skipLabel: copy.skipLabel } : {}),
                                  },
                              }
                            : {})}
                        {...(serverLabel ? { serverLabel } : {})}
                    />
                    <span hidden ref={shown} />
                </>
            );
    }
    return instructions ?? null;
}
