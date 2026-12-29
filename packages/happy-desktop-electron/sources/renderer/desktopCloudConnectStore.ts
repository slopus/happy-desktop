import {
    desktopCloudAccountGroupsCreate,
    type DesktopCloudAccountGroup,
} from "./desktopCloudAccountGroups";
import {
    HAPPY_AGENT_NETWORK_FAILURE_CODES,
    happyCloudNetworkFailed,
    happyAgentPicturePickStoreCreate,
    happyNetworkExplain,
    happyCloudDeviceSignInStoreCreate,
    happyCloudFlowStart,
    happyCloudFlowStep,
    happyCloudFlowWaits,
    happyCloudOnboardingChatCreate,
    happyCloudOnboardingChatStoreCreate,
    type HappyAgentAvatarImage,
    type HappyAgentPicturePickStore,
    type HappyAgentProfilePhotoCodec,
    type HappyCloudFlowEffect,
    type HappyCloudFlowEvent,
    type HappyCloudFlowHome,
    type HappyCloudFlowProblem,
    type HappyCloudFlowResult,
    type HappyCloudFlowScreen,
    type HappyCloudOnboardingChatActivity,
    type HappyCloudOnboardingChatFault,
    type HappyCloudOnboardingChatHost,
    type HappyCloudOnboardingChatPendingKeeper,
    type HappyCloudOnboardingChatServer,
    type HappyCloudOnboardingChatStore,
    type HappyCloudDeviceSignInState,
    type HappyNetworkStore,
    type ServerAccess,
    type ServerSessionsStore,
} from "happy-desktop-state";
import type {
    CloudConnectAvailability,
    CloudConnectServer,
    CloudConnectSignInMethod,
    CloudConnectView as CloudScreen,
} from "happy-desktop-ui";
import type {
    DesktopHappyCloud,
    DesktopHappyCloudAccount,
    DesktopHappyCloudAccountsSnapshot,
    DesktopHappyCloudOnboardingChatMediaBody,
    HappyDesktopBridge,
} from "../shared/desktopContract";
import type { DesktopCloudChatHold } from "./desktopCloudChatHold";
import type { DesktopCloudSignInMemory } from "./desktopCloudSignInMemory";
import { desktopCloudServerLeft } from "./desktopCloudInviteStore";
import { desktopCloudOnboardingChatCompletedNote } from "./desktopCloudOnboardingChatCompleted";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    HAPPY_CLOUD_API_URL,
    happyCloudConnectionId,
    happyCloudServerNameOf,
    happyCloudServerNameValid,
    happyCloudServerUrl,
    type HappyCloudServer,
} from "../shared/happyCloud";
import { t } from "happy-desktop-i18n";

// A native device transaction is transport state only. Desktop's account
// screen has no device sign-in control and never renders these states.
export type DesktopCloudConnectView =
    | CloudScreen
    | ((
          | { readonly kind: "deviceCode" }
          | { readonly kind: "deviceClaimed" }
          | {
                readonly kind: "deviceSigningIn";
                readonly serverName?: string;
                readonly accountLabel?: string;
            }
          | { readonly kind: "deviceEnded" }
      ) & {
          readonly start?: true;
          readonly switchAccounts?: true;
          readonly replacement?: CloudScreen["replacement"];
      });
type CloudConnectView = DesktopCloudConnectView;

export interface DesktopCloudConnectStore {
    /** The screen on show, or nothing. */
    get(): CloudConnectView | undefined;
    subscribe(listener: () => void): () => void;
    /** Whose sign-in the screen on show belongs to, as its sign-in reports say it. */
    surface(): DesktopCloudConnectSurface;
    /** The picture chosen on the create step; absent without a way to crop pictures. */
    readonly picture?: HappyAgentPicturePickStore;
    /** The sidebar's "+": the account's servers, or the welcome, over the app. */
    connectOpen(): void;
    accountsOpen(): void;
    accountAdd(): void;
    accountServerOpen(accountId: string, serverId: string): void;
    accountCreate(accountId: string): void;
    accountRetry(id: string): void;
    accountSignOut(id: string): void;
    savedServersOpen(start: boolean, wanted: () => boolean): void;
    connectionId(name: string): string;
    /** The start page's way to Happy Cloud, in its place. */
    welcomeConnectOpen(): void;
    /** A waitlisted server picked in the sidebar: its reservation, asked again every few seconds. */
    waitlistShow(name: string): void;
    /** The close button, Esc and Cancel. */
    connectCancel(): void;
    /** Cancel this attempt and return only the server `signOutScope` names. */
    connectRestart(): Promise<string | undefined>;
    /**
     * What `connectRestart` signs out of, for its question to say: the server
     * by name, or without one only the account. Absent, nobody is signed in.
     */
    signOutScope(): { readonly serverName?: string } | undefined;
    /** Try again after a failure. */
    connectConfirm(): void;
    /** The welcome's Apple, Google or GitHub: that provider's sign-in in the browser. */
    signInStart(method: Exclude<CloudConnectSignInMethod, "email">): void;
    /** One of the account's servers, from its row. */
    serverPick(id: string): void;
    replacementAnswer(replace: boolean): void;
    serversRetry(): void;
    createOpen(): void;
    createNameUpdate(name: string): void;
    serverCreate(): void;
    /** The window came back: the list on show is read again, a reservation asks again. */
    serversRefresh(): void;
    /** The onboarding chat on show, while the view is `chat` and its server is known. */
    chat(): HappyCloudOnboardingChatStore | undefined;
    /** Back from the onboarding chat, to the account's other servers. */
    chatBack(): void;
    chatConnectRetry(): void;
    /** What connecting the chat's server met, while the view says it failed. */
    chatConnectFault(): HappyCloudOnboardingChatFault | undefined;
    /** `happy://cloud/servers`: the account's servers, opened or read again. */
    serversShow(): void;
    /** A press on the welcome's logo; ten within four seconds reveal test sign-in. */
    logoPress(): void;
    testLoginUpdate(login: string): void;
    testPasswordUpdate(password: string): void;
    testSignIn(): void;
    emailOpen(): void;
    emailUpdate(email: string): void;
    emailCodeSend(): void;
    emailCodeUpdate(code: string): void;
    emailCodeVerify(): void;
    emailCodeResend(): void;
    emailChangeOpen(): void;
    /** Native transaction support, separate from the account UI. */
    deviceSignInOpen(): void;
    /** A fresh code, after one ran out or failed. */
    deviceCodeRenew(): void;
}

/**
 * Whose sign-in the screen is: `first_launch` from the start page before this
 * app has any account, `sign_in_again` once the account's session ended, else
 * `add_account`.
 */
export type DesktopCloudConnectSurface = "first_launch" | "add_account" | "sign_in_again";

/** The way a sign-in went: one of the welcome's, or a phone scanning this computer's code. */
export type DesktopCloudConnectProvider = CloudConnectSignInMethod | "qr_code";

/** What the screen tells analytics: never a name, an address, or a message. */
export type DesktopCloudConnectReport =
    /** A sign-in was begun: a provider pressed, an email code sent, or a phone's code shown. */
    | {
          readonly kind: "signInStarted";
          readonly surface: DesktopCloudConnectSurface;
          readonly provider?: DesktopCloudConnectProvider;
      }
    | {
          readonly kind: "signInCompleted";
          readonly surface: DesktopCloudConnectSurface;
          /** Whether the servers listed right after were none; absent when that list did not answer. */
          readonly newAccount?: boolean;
          readonly provider?: DesktopCloudConnectProvider;
      }
    | {
          readonly kind: "signInFailed";
          readonly code: string;
          readonly provider?: DesktopCloudConnectProvider;
      }
    /** A sign-in begun was left before it ended, here or, for a phone's code, on the phone. */
    | {
          readonly kind: "signInCancelled";
          readonly surface: DesktopCloudConnectSurface;
          readonly provider?: DesktopCloudConnectProvider;
      }
    | {
          readonly kind: "serverCreated";
          readonly result:
              | { readonly ok: true; readonly connectionId: string }
              | { readonly ok: false; readonly code: string };
          readonly durationMs: number;
      }
    | { readonly kind: "serverJoined"; readonly connectionId: string }
    /** A server of the account's, new to this app, could not be added; with the shell's code. */
    | { readonly kind: "serverJoinFailed"; readonly code: string }
    /** What happened in the onboarding chat on screen. */
    | { readonly kind: "chat"; readonly activity: HappyCloudOnboardingChatActivity };

type Done = { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * A server's side of the flow's effects, by its connection ID in this app,
 * once the shell holds the server's sign-in. The flow alone decides which is
 * called and when.
 */
export interface DesktopCloudConnectServers {
    /** `ask`: lists the server and asks whether it lets its member in; `access` absent when it couldn't. */
    ask(
        connectionId: string,
    ): Promise<
        | { readonly ok: true; readonly access: ServerAccess | undefined }
        | { readonly ok: false; readonly message: string }
    >;
    /** `keep`: kept as waiting its turn; `ok` once that and its sign-in outlive a restart. */
    keep(
        connectionId: string,
        created?: { readonly picture?: HappyAgentAvatarImage },
    ): Promise<Done>;
    /** `enter`: connected, answering once its first screen is ready to draw. Not opened. */
    enter(
        connectionId: string,
        created?: { readonly picture?: HappyAgentAvatarImage },
    ): Promise<Done>;
    /** `open`: shows the server, which is in this app and connected. */
    open(connectionId: string, joined?: boolean): void;
    /** A kept server whose own sign-in ended: shown as itself, with its "Sign in again". */
    signInShow?(connectionId: string): void;
    /**
     * A server opened from its onboarding chat: answers once its own surface
     * has something to show in the chat's place, which is its workspace with
     * the Chief of Staff's conversation, or a step of its setup that is still
     * to do. Until then the chat stays on screen as Complete left it.
     */
    landed?(connectionId: string): Promise<void>;
    /**
     * Follows a server's setup gates while its onboarding chat is on show:
     * `changed` is told each time one turns done or skipped, as the window
     * learns it live from that server. Answers how to stop.
     */
    gatesFollow?(connectionId: string, changed: () => void): () => void;
    /**
     * Holds the reads of a server's onboarding chat until the server was told
     * that this app connects its computer. Absent where the app connects none.
     */
    chatHold?(connectionId: string, host: HappyCloudOnboardingChatHost): DesktopCloudChatHold;
}

const LOGO_PRESSES = 10;
const LOGO_WINDOW_MS = 4000;
const RESEND_COOLDOWN_MS = 60_000;
const COUNTDOWN_TICK_MS = 250;
/** How long typing pauses before a new server name is judged. */
const AVAILABILITY_DELAY_MS = 800;
/** How often a reservation on show asks again whether it lets its member in. */
const WAITLIST_POLL_MS = 5_000;
const GROUPS_POLL_MS = 10_000;
/**
 * How long each of the flow's effects may take. Past it the flow is told
 * `failed`, and whatever the shell answers later changes nothing.
 */
const LIMIT_MS: Record<Extract<HappyCloudFlowEffect, { ticket: number }>["type"], number> = {
    load: 20_000,
    create: 30_000,
    createChat: 30_000,
    ask: 45_000,
    enter: 30_000,
    keep: 10_000,
};
/** How long the account's word may trail its list before the list goes on without it. */
const HOME_ACCOUNT_MS = 3_000;
/** How long a server signed in from a phone may take to show as signed in here. */
const DEVICE_SESSION_MS = 10_000;

const SIGN_IN_REQUIRED = "sign_in_required";
const ACCOUNT_ONLY = {} as const;

/** What an effect answered, with the shell's words where it failed; `taken` runs once the step took it. */
interface Answer {
    readonly result: HappyCloudFlowResult;
    readonly words?: string;
    readonly code?: string;
    readonly taken?: () => void;
}
const FAILED = { type: "failed" } as const;
const EXPIRED = { type: "expired" } as const;
const failed = (words?: string): Answer => ({ result: FAILED, ...(words ? { words } : {}) });
/** A refusal from the shell: an ended session is `expired`, anything else `failed`. */
const refused = (answer: { readonly code: string; readonly message: string }): Answer =>
    answer.code === SIGN_IN_REQUIRED
        ? { result: EXPIRED }
        : { ...failed(answer.message), code: answer.code };

/** Why creating failed: the accounts service's refusal, or not answered at all. */
function createProblem(code: string): HappyCloudFlowProblem {
    if (code === "taken") return "taken";
    return ["unreachable", "remote_unavailable", "timed_out", "failed"].includes(code)
        ? "failed"
        : "refused";
}

/** The name form: what is typed into it and what was said of it. The flow holds none of it. */
interface NameForm {
    readonly name: string;
    /** Picked once as the form opens, so typing the name never changes it. */
    readonly placeholderSeed: string;
    readonly availability: CloudConnectAvailability;
    readonly error?: string;
}

/** The sign-in's own steps, which the flow does not model: they show while it is signed out. */
type SignInView = Extract<
    CloudConnectView,
    { kind: "welcome" | "signingIn" | "email" | "emailCode" | "failed" }
>;
type EmailView = Extract<CloudConnectView, { kind: "email" | "emailCode" }>;

const windowShown = (): boolean =>
    typeof document === "undefined" || document.visibilityState === "visible";

/**
 * Happy Cloud's connect flow in this window, from the sidebar's "+" to a
 * server opened or held on the waitlist.
 *
 * Where it goes is `happyCloudFlowStep`, the model every Happy client shares,
 * and nothing else. This store is its driver: it keeps the one flow, gives
 * the step every press and every answer (`send`), runs the effects it returns
 * (`run`), answering each ticketed one exactly once within its time limit
 * (`ticketed`), and draws `flow.screen` (`project`). What it keeps beside the
 * flow only says how a screen is drawn. An answer the flow no longer waits
 * for changes nothing on screen; a connection it saved stays in this app.
 *
 * Outside the model: the sign-in itself (browser, emailed code, test
 * account), shown while the flow is signed out and ending in `signedIn`, and
 * the name check as the person types. The shell signs in to the account and
 * asks the accounts service; the window never holds a token.
 */
export function desktopCloudConnectStoreCreate(input: {
    readonly cloud: DesktopHappyCloud;
    readonly bridge: Pick<
        HappyDesktopBridge,
        "serverSignInBegin" | "serverSignInFinish" | "serverSignInCancel"
    >;
    readonly servers: DesktopCloudConnectServers;
    readonly forget?: (connectionId: string) => void;
    /** The label kept of the last sign-in, for the welcome. */
    readonly memory?: DesktopCloudSignInMemory;
    /** Where an onboarding chat's answer on its way outlives a restart. */
    readonly chatKeeper?: HappyCloudOnboardingChatPendingKeeper;
    /**
     * Draws the chat giving way to its server as one change of the whole
     * window (a cross-fade). Absent, the change is made at once.
     */
    readonly landingDraw?: (change: () => void) => void;
    /** Decodes and crops the picture the create step is given. */
    readonly photoCodec?: HappyAgentProfilePhotoCodec;
    /** Whether a server, by its connection ID, is already in this app. */
    readonly inApp?: (connectionId: string) => boolean;
    /** The shell's word on each server's own sign-in. Absent, no server is signed in. */
    readonly sessions?: Pick<ServerSessionsStore, "get" | "subscribe">;
    readonly report?: (report: DesktopCloudConnectReport) => void;
    /** Whether this app has no account yet, read as the start page opens the screen. */
    readonly firstLaunch?: () => boolean;
    /**
     * Why a request to Happy Cloud did not get through, so a failure blames
     * this device's network rather than Happy Cloud. Absent, the words stay general.
     */
    readonly network?: HappyNetworkStore;
    readonly now?: () => number;
}): DesktopCloudConnectStore {
    const now = input.now ?? Date.now;
    const { cloud, bridge, memory } = input;
    const accounts = cloud.accounts;
    let directory: DesktopHappyCloudAccountsSnapshot | undefined;
    let accountId: string | undefined;
    let keptConnection: string | undefined;
    let showAccounts = false;
    let accountBusy = false;
    let accountError: string | undefined;
    const groups = desktopCloudAccountGroupsCreate(cloud, () => {
        signInSettle();
        publish();
    });
    let groupTimer: ReturnType<typeof setInterval> | undefined;
    let selectedRevision: number | undefined;
    let opening = 0;
    let accountRead = 0;
    let accountsUnsubscribe: (() => void) | undefined;
    const accountsRead = async () => {
        if (!accounts) return;
        const read = ++accountRead;
        const next = await accounts.get().catch(() => undefined);
        if (read !== accountRead) return;
        if (!next && directory) {
            signInSettle();
            publish();
            return;
        }
        directory = next ?? { profiles: [], protectedStorage: false };
        if ((showAccounts || signInCheck) && flow.screen.kind === "signedOut")
            groups.sync(directory.profiles);
        if (
            accountId &&
            !directory.profiles.some(
                (p) => p.id === accountId && p.signedIn && p.revision === selectedRevision,
            )
        ) {
            send({ type: "sessionEnded" });
        }
        signInSettle();
        publish();
    };
    // Each walk binds its directory operations to one account. A kept server
    // (including a QR grant) already has its own connection and needs no account.
    // `known` is declared further down, so it is read in the body: as a parameter's default, the
    // minifier (Rolldown 1.1.5) renamed it to another file's `known`, and every call threw.
    const connectionId = (name: string, asked?: string): string => {
        const serverId = asked ?? known.get(name)?.id;
        if (keptConnection && happyCloudServerNameOf(keptConnection) === name)
            return keptConnection;
        return happyCloudConnectionId(
            name,
            accountId && serverId ? { accountId, serverId } : undefined,
        );
    };
    const { emailCodeStart, emailCodeVerify } = cloud;
    const emailSignIn =
        emailCodeStart !== undefined && emailCodeVerify !== undefined
            ? { start: emailCodeStart, verify: emailCodeVerify }
            : undefined;
    const listeners = new Set<() => void>();
    const picture = input.photoCodec
        ? happyAgentPicturePickStoreCreate({ codec: input.photoCodec })
        : undefined;
    const report = input.report ?? (() => undefined);

    /** Where the flow is. Only `send` writes it. */
    let flow = happyCloudFlowStart;
    let view: CloudConnectView | undefined;

    // Beside the flow, only for drawing it: opened in a page's place rather
    // than over the app; whose sign-in this is; the shell's words with the
    // last answer taken; the name form; the server the form made, with the
    // picture it was kept with; and where the person pressed to connect.
    let fromStart = false;
    // The one server signing out of this walk removes, named before it is: one
    // it signed in to, or the waitlisted server whose own screen it opened on.
    // An already signed-in server picked from the list still belongs to the
    // workspace, even while we check its access.
    let setupServer:
        | {
              readonly signOut: { readonly serverName: string };
              readonly connected: Promise<string | undefined>;
          }
        | undefined;
    const setupServerSet = (
        serverName: string,
        connected: Promise<string | undefined> = Promise.resolve(connectionId(serverName)),
    ): void => {
        const next = { signOut: { serverName }, connected };
        setupServer = next;
        void connected.then((id) => {
            // Never signed in to: there is nothing of it to sign out of.
            if (id !== undefined || setupServer !== next) return;
            setupServer = undefined;
            publish();
        });
    };
    const setupServerConnect = (
        server: HappyCloudServer,
    ): ReturnType<DesktopHappyCloud["serverConnect"]> => {
        const connecting = accounts
            ? cloud.serverConnect(server.id, accountId)
            : cloud.serverConnect(server.id);
        setupServerSet(
            server.name,
            connecting.then(
                (answer) =>
                    answer.ok && answer.value === connectionId(server.name, server.id)
                        ? answer.value
                        : undefined,
                () => undefined,
            ),
        );
        return connecting;
    };
    // Only the pass obtained for this walk can be reused for retries and
    // reservation polls. The shell's signedIn alone says nothing about who.
    let acquired: { connectionId: string; unsubscribe?: () => void } | undefined;
    const acquiredClear = (): void => {
        acquired?.unsubscribe?.();
        acquired = undefined;
    };
    let replacement:
        | {
              readonly view: NonNullable<CloudConnectView["replacement"]>;
              readonly answer: (replace: boolean) => void;
          }
        | undefined;
    let accountStarted = false;
    let chooseAccount = false;
    let opened: DesktopCloudConnectSurface = "add_account";
    let surface: DesktopCloudConnectSurface = opened;
    let accountSeen = false;
    let said: string | undefined;
    let networkUnsubscribe: (() => void) | undefined;
    let form: NameForm | undefined;
    // A timeout ends a screen's wait, not necessarily the server's create.
    let namedAttempt: { name: string; key: string } | undefined;
    let chatAttempt: string | undefined;
    let made: { readonly server: string; picture?: HappyAgentAvatarImage } | undefined;
    let drawnAs: "form" | "row" | "reservation" | "device" | "chat" = "row";
    // What the accounts service said of each server, by handle, and their pictures by ID.
    const known = new Map<string, HappyCloudServer>();
    const images = new Map<string, string>();
    // Servers new to this app when the flow first asked them: told as joined once.
    const fresh = new Set<string>();
    // The sign-in just made, remembered and told once its list answers.
    let signInLoad:
        | {
              readonly ticket: number;
              readonly surface: DesktopCloudConnectSurface;
              readonly method?: CloudConnectSignInMethod;
          }
        | undefined;
    // Leaving the account; whatever asks the accounts service next starts after it.
    let signedOut: Promise<void> | undefined;
    let availabilityTimer: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    // The onboarding chat on show, by its server's name, and how it hears the window hide.
    let chat:
        | {
              readonly server: string;
              readonly store: HappyCloudOnboardingChatStore;
              readonly hold: DesktopCloudChatHold | undefined;
          }
        | undefined;
    let chatShown: (() => void) | undefined;
    let chatConnected: string | undefined;
    let chatConnectionFailed = false;
    let chatConnectionFault: HappyCloudOnboardingChatFault = {};
    let chatGates: (() => void) | undefined;
    // A chat that was completed, standing as Complete left it over the
    // server it opened, until that server has its own surface to show: the
    // same chat from the first message to the cross-fade into the workspace.
    let landing: { readonly server: string } | undefined;
    // Only a shell that supports the chat (`onboardingChat`: its
    // serverConnect keeps the account session while the chat is open) has
    // one; on any other the chat is off and the usual onboarding screens show.
    const chatCall = cloud.onboardingChat === true ? cloud.onboardingChatCall : undefined;
    const chatHostFor = (id?: string): HappyCloudOnboardingChatHost | undefined =>
        chatCall
            ? {
                  call: (call) =>
                      accounts ? chatCall.call(cloud, call, id) : chatCall.call(cloud, call),
                  // Only a shell that says so takes several options, or reads the chat's pictures.
                  ...(cloud.onboardingChatPicks ? { picks: true as const } : {}),
                  ...(cloud.onboardingChatMedia
                      ? {
                            async media(serverId: string, digest: string) {
                                const reply = await chatCall
                                    .call(cloud, { kind: "media", serverId, digest }, id)
                                    .catch(() => undefined);
                                if (!reply?.ok || reply.value.status !== 200) return undefined;
                                const body = reply.value
                                    .body as Partial<DesktopHappyCloudOnboardingChatMediaBody>;
                                return body.bytes instanceof Uint8Array &&
                                    typeof body.mime === "string"
                                    ? new Blob([body.bytes], { type: body.mime })
                                    : undefined;
                            },
                        }
                      : {}),
                  // A file: window frames YouTube's player through the shell's own page.
                  ...(cloud.youtubeEmbedOrigin
                      ? { youtubePage: cloud.youtubeEmbedOrigin.bind(cloud) }
                      : {}),
              }
            : undefined;

    // The sign-in itself: its step while the flow is signed out, absent on
    // the welcome; the provider chosen; the browser's attempt; the request on
    // its way, whose answer alone counts.
    let signInView: SignInView | undefined;
    let provider: Exclude<CloudConnectSignInMethod, "email"> | undefined;
    let attemptId: string | undefined;
    let logoPresses: number[] = [];
    let signInWork: object | undefined;
    // The sign-in begun and not yet ended, for its report: which way, and from where.
    let begun:
        | {
              readonly surface: DesktopCloudConnectSurface;
              readonly provider?: DesktopCloudConnectProvider;
          }
        | undefined;
    // The account just signed in to, while its servers are read: the sign-in's own step
    // stays on screen until they say whether it goes on to the chat or to the list.
    let signInCheck:
        | {
              readonly id: string;
              readonly surface: DesktopCloudConnectSurface;
              readonly method?: CloudConnectSignInMethod;
              readonly timer: ReturnType<typeof setTimeout>;
          }
        | undefined;
    const deviceHost = cloud.deviceSignIn;
    const deviceStore = deviceHost
        ? happyCloudDeviceSignInStoreCreate({
              host: { ...deviceHost, confirm: (id) => deviceConfirm(id) },
              onSignedIn: (connectionId) => deviceSignedIn(connectionId),
          })
        : undefined;
    let device = false;
    let deviceFailure: string | undefined;
    let deviceWait: AbortController | undefined;
    let deviceAccount: { readonly accountLabel: string; readonly serverName: string } | undefined;
    // A publish held back while the flow passes through a screen nobody should see.
    let quiet = false;
    const workBegin = (): (() => boolean) => {
        const work = {};
        signInWork = work;
        return () => signInWork === work;
    };

    const welcome = (
        testSignIn?: Extract<CloudConnectView, { kind: "welcome" }>["testSignIn"],
    ): Extract<CloudConnectView, { kind: "welcome" }> => {
        const remembered = memory?.get();
        return {
            kind: "welcome",
            ...(accounts && directory && !directory.protectedStorage
                ? { storageUnavailable: true as const }
                : {}),
            ...(emailSignIn ? { emailSignIn: true } : {}),
            ...(remembered ? { remembered } : {}),
            ...(testSignIn ? { testSignIn } : {}),
        };
    };

    const serverView = (name: string): CloudConnectServer => {
        const server = known.get(name);
        if (!server) return { id: name, displayName: name, name };
        const url = images.get(server.id);
        return {
            id: server.id,
            displayName: server.displayName,
            name: server.name,
            ...(input.inApp?.(connectionId(server.name, server.id))
                ? { inApp: true as const }
                : {}),
            ...(server.private ? { private: true as const } : {}),
            ...(server.onboardingChatOpen ? { onboarding: true as const } : {}),
            ...(server.image
                ? { image: { thumbhash: server.image.thumbhash, ...(url ? { url } : {}) } }
                : {}),
        };
    };
    const rank = (server: CloudConnectServer): number =>
        server.onboarding ? 0 : server.private ? 1 : 2;
    const listView = (home: HappyCloudFlowHome, joining?: string): CloudConnectView => ({
        kind: "servers",
        // Servers waiting on their onboarding first, then the person's private server,
        // then the team servers, each in the list's order.
        servers: {
            status: "ready",
            servers: home.servers.map(serverView).sort((a, b) => rank(a) - rank(b)),
        },
        ...(joining === undefined ? {} : { joining: serverView(joining).id }),
        ...(home.account ? { account: home.account } : {}),
    });
    /** The name form: Reserve server handle where the list says the waitlist is on, else Create. */
    const formView = (home: HappyCloudFlowHome, busy: boolean, justMade?: string) =>
        form && {
            kind: "create" as const,
            name: form.name,
            placeholderSeed: form.placeholderSeed,
            availability: form.availability,
            back: home.servers.some((server) => server !== justMade),
            ...(busy ? { busy: true } : {}),
            ...(form.error === undefined || busy ? {} : { error: form.error }),
            ...(home.waitlist
                ? { waitlist: home.account ? { email: home.account.email } : {} }
                : {}),
        };
    /** You're on the waitlist: joined, its handle settled. */
    const reservationView = (home: HappyCloudFlowHome | undefined, server: string) => ({
        kind: "create" as const,
        name: server,
        placeholderSeed: server,
        availability: "available" as const,
        back: false,
        waitlist: {
            ...(home?.account ? { email: home.account.email } : {}),
            joined: true as const,
        },
    });

    /** Signing in from a phone, as its steps draw it. */
    const deviceView = (state: HappyCloudDeviceSignInState): CloudConnectView => {
        if (deviceFailure) return { kind: "deviceEnded" };
        switch (state.kind) {
            case "answered":
            case "redeeming":
            case "signedIn":
                return { kind: "deviceSigningIn", ...deviceAccount };
            case "cancelled":
            case "expired":
            case "failed":
                return { kind: "deviceEnded" };
            case "claimed":
                return { kind: "deviceClaimed" };
            default:
                return { kind: "deviceCode" };
        }
    };
    const deviceEntering = (): CloudConnectView | undefined =>
        drawnAs === "device" && deviceAccount
            ? { kind: "deviceSigningIn", ...deviceAccount }
            : undefined;

    const groupsView = (): Extract<CloudConnectView, { kind: "accounts" }> => ({
        kind: "accounts",
        profiles: directory?.profiles.map((profile) => {
            const group = groups.get(profile.id);
            return {
                id: profile.id,
                email: profile.email,
                name: profile.name,
                username: profile.username,
                status: group?.state ?? "loading",
                servers:
                    group?.state === "ready"
                        ? group.servers
                              .map((server): CloudConnectServer => {
                                  const url = group.images.get(server.id);
                                  const pass = happyCloudConnectionId(server.name, {
                                      accountId: profile.id,
                                      serverId: server.id,
                                  });
                                  return {
                                      id: server.id,
                                      name: server.name,
                                      displayName: server.displayName,
                                      ...(input.inApp?.(pass) ? { inApp: true } : {}),
                                      ...(server.private ? { private: true } : {}),
                                      ...(server.onboardingChatOpen ? { onboarding: true } : {}),
                                      ...(server.image
                                          ? {
                                                image: {
                                                    thumbhash: server.image.thumbhash,
                                                    ...(url ? { url } : {}),
                                                },
                                            }
                                          : {}),
                                  };
                              })
                              .sort((a, b) => rank(a) - rank(b))
                        : [],
            };
        }),
        busy: accountBusy,
        error: accountError,
        protectedStorage: directory?.protectedStorage ?? true,
    });

    /** `flow.screen` as this window draws it. */
    const project = (screen: HappyCloudFlowScreen): CloudConnectView | undefined => {
        switch (screen.kind) {
            case "closed":
                return undefined;
            case "entered":
                return landing ? { kind: "chat" } : undefined;
            case "signedOut":
                if (accounts && showAccounts && (!directory || directory.profiles.length > 0))
                    return groupsView();
                if (device && deviceStore) return deviceView(deviceStore.get());
                return signInView ?? welcome();
            case "loading":
                return { kind: "servers", servers: { status: "loading" } };
            case "loadFailed":
                return {
                    kind: "servers",
                    servers: { status: "error", message: said ?? networkSaid() },
                };
            case "list":
                return listView(screen.home);
            case "naming":
            case "creating":
                return formView(screen.home, screen.kind === "creating");
            // Its server being made is the chat starting.
            case "creatingChat":
                return { kind: "chat" };
            case "chatting":
                return {
                    kind: "chat",
                    ...(chatConnected ? { connectedServer: chatConnected } : {}),
                    ...(chatConnectionFailed ? { connectionFailed: true as const } : {}),
                    // Back where the account has servers besides its open chats.
                    ...(screen.home.servers.some((server) => !screen.home.chats?.includes(server))
                        ? { back: true as const }
                        : {}),
                };
            // Connecting is drawn where the person pressed; You're on the
            // waitlist shows only once its sign-in is saved.
            case "connecting":
            case "entering":
            case "keeping":
                if (deviceEntering()) return deviceEntering();
                if (drawnAs === "chat") return { kind: "chat" };
                if (screen.home === undefined || drawnAs === "reservation")
                    return reservationView(screen.home, screen.server);
                if (drawnAs === "form" && form) return formView(screen.home, true, screen.server);
                return listView(screen.home, screen.server);
            case "failed":
                return { kind: "failed", message: said ?? networkSaid() };
            case "reserved":
                if (screen.asking !== undefined && deviceEntering()) return deviceEntering();
                return reservationView(screen.home, screen.server);
            case "banned":
                return { kind: "banned" };
        }
    };

    /** Why nothing answered, as far as this device's network can tell. */
    const networkSaid = (): string =>
        happyNetworkExplain(input.network?.get().diagnosis, "Happy Cloud", "once").message;
    /**
     * The shell's words for a refusal, except for a request that never got
     * through: that is this device's network, and is said and diagnosed so.
     */
    const shellSaid = (answer: { readonly message: string; readonly code?: string }): string => {
        if (answer.code === undefined || !HAPPY_AGENT_NETWORK_FAILURE_CODES.has(answer.code))
            return answer.message;
        input.network?.failureDiagnose(HAPPY_CLOUD_API_URL);
        return networkSaid();
    };

    const publish = (): void => {
        if (quiet) return;
        const next = project(flow.screen);
        view = next && fromStart ? { ...next, start: true } : next;
        if (view && replacement) view = { ...view, replacement: replacement.view };
        if (
            view &&
            accounts &&
            directory?.profiles.length &&
            view.kind !== "accounts" &&
            !accountBusy &&
            !signInCheck &&
            !keptConnection
        )
            view = { ...view, switchAccounts: true };
        if (view?.kind === "accounts" && listeners.size && !groupTimer) {
            groupTimer = setInterval(() => {
                if (windowShown()) groups.refresh();
            }, GROUPS_POLL_MS);
        } else if (view?.kind !== "accounts" && groupTimer) {
            clearInterval(groupTimer);
            groupTimer = undefined;
        }
        for (const listener of listeners) listener();
        if (flow.screen.kind !== "list") return;
        for (const server of flow.screen.home.servers.map((name) => known.get(name))) {
            if (!server?.image || images.has(server.id)) continue;
            const selected = accountId;
            images.set(server.id, "");
            void cloud
                .imageRead(server.id, selected)
                .catch(() => undefined)
                .then((url) => {
                    if (selected !== accountId || url === undefined || images.get(server.id) !== "")
                        return;
                    images.set(server.id, url);
                    publish();
                });
        }
    };

    /*
     * The flow's effects.
     */

    /** Whether the flow still waits for `ticket`: a call for one it doesn't is not made. */
    const live = (ticket: number): boolean => happyCloudFlowWaits(flow.screen) === ticket;

    /**
     * `load`: the account's servers, with who it is and whether new servers
     * start on the waitlist, read side by side. The list alone decides
     * whether the load failed; an account later than `HOME_ACCOUNT_MS` only
     * leaves the email unknown and the waitlist off.
     */
    const homeLoad = async (): Promise<Answer> => {
        await signedOut;
        const began = now();
        const selected = accountId;
        const account = (cloud.accountRead?.(selected) ?? Promise.resolve(undefined)).catch(
            () => undefined,
        );
        const read = cloud.serversRead
            ? await cloud.serversRead(selected)
            : await cloud.serversList().then((listed) =>
                  listed.ok
                      ? {
                            ok: true as const,
                            value: { servers: listed.value, onboardingChat: false },
                        }
                      : listed,
              );
        if (!read.ok) return refused(read);
        const listed = { value: read.value.servers };
        const accountRead = await Promise.race([
            account,
            new Promise<undefined>((resolve) =>
                setTimeout(resolve, Math.max(0, began + HOME_ACCOUNT_MS - now())),
            ),
        ]);
        const about: DesktopHappyCloudAccount | undefined = accountRead?.ok
            ? accountRead.value
            : undefined;
        if (selected !== accountId) return failed();
        for (const server of listed.value) known.set(server.name, server);
        return {
            result: {
                type: "home",
                home: {
                    waitlist: about?.serverWaitlist === true,
                    servers: listed.value.map((server) => server.name),
                    chat: chatCall !== undefined && read.value.onboardingChat,
                    chats: chatCall
                        ? listed.value.flatMap((server) =>
                              server.onboardingChatOpen ? [server.name] : [],
                          )
                        : [],
                    ...(about && (about.email || about.name)
                        ? {
                              account: {
                                  email: about.email,
                                  ...(about.name === undefined ? {} : { name: about.name }),
                              },
                          }
                        : {}),
                },
            },
        };
    };

    /**
     * `create`: one create the person asked for, under one idempotency key.
     * A create's answer may be lost: a failure that is not a refusal is sent
     * once more with the same key, which the account API answers with the
     * server the first attempt made, if it made one.
     */
    const serverMake = async (name: string): Promise<Answer> => {
        const selected = accountId;
        if (namedAttempt?.name !== name) namedAttempt = { name, key: crypto.randomUUID() };
        const idempotencyKey = namedAttempt.key;
        await signedOut;
        const startedAt = now();
        const attempt = () =>
            (accounts
                ? cloud.serverCreate(name, idempotencyKey, selected)
                : cloud.serverCreate(name, idempotencyKey)
            ).catch(() => ({
                ok: false as const,
                code: "unreachable",
                message: happyCloudNetworkFailed(),
            }));
        let answer = await attempt();
        if (!answer.ok && createProblem(answer.code) === "failed") answer = await attempt();
        if (selected !== accountId) return failed();
        report({
            kind: "serverCreated",
            result: answer.ok
                ? { ok: true, connectionId: connectionId(answer.value.name, answer.value.id) }
                : { ok: false, code: answer.code },
            durationMs: now() - startedAt,
        });
        if (answer.ok) {
            known.set(answer.value.name, answer.value);
            return { result: { type: "created", server: answer.value.name } };
        }
        if (answer.code === SIGN_IN_REQUIRED) return { result: EXPIRED };
        const problem = createProblem(answer.code);
        return problem === "failed"
            ? { ...failed(answer.message), code: answer.code }
            : { result: { type: "rejected", problem }, words: answer.message };
    };

    /** A server as the onboarding chat names it, known like any the account lists. */
    const chatServerKnow = (server: HappyCloudOnboardingChatServer, open: boolean): void => {
        const before = known.get(server.name);
        known.set(server.name, {
            ...before,
            id: server.id,
            name: server.name,
            displayName: server.displayName,
            url: happyCloudServerUrl(server.name),
            ...(open ? { onboardingChatOpen: true as const } : {}),
        });
    };

    /**
     * `createChat`: a server with a temporary name whose chat is open. A
     * shell without the chat, or an API that turns it down, is `rejected`,
     * and the name form stands in its place. One create the person asked
     * for, under one idempotency key: an answer that did not come is asked
     * for once more with the same key, so it never makes a second server.
     */
    const chatMake = async (): Promise<Answer> => {
        const selected = accountId;
        const chatHost = chatHostFor(selected);
        const idempotencyKey = (chatAttempt ??= crypto.randomUUID());
        await signedOut;
        if (!chatHost) return { result: { type: "rejected", problem: "refused" } };
        let answer = await happyCloudOnboardingChatCreate(chatHost, idempotencyKey);
        if (!answer.ok && answer.problem.kind === "failed")
            answer = await happyCloudOnboardingChatCreate(chatHost, idempotencyKey);
        if (selected !== accountId) return failed();
        if (answer.ok) {
            chatServerKnow(answer.value, true);
            return { result: { type: "created", server: answer.value.name } };
        }
        const { problem } = answer;
        if (problem.kind === "expired") return { result: EXPIRED };
        if (problem.kind === "failed") return failed(problem.message);
        return { result: { type: "rejected", problem: "refused" }, code: problem.message };
    };

    /**
     * The chat's server, connected behind the chat while it is open: its name
     * is final from creation, so the setup steps the agent asks for are drawn
     * from its own stores, and completing the chat finds it signed in already.
     * Only the chat that opened the connection can use its result. Failure
     * keeps the account chat usable and offers to retry the connection.
     */
    const chatConnect = async (server: string): Promise<void> => {
        const pass = connectionId(server);
        const listed = known.get(server);
        const current = chat;
        const open = () => chat === current && flow.screen.kind === "chatting";
        if (!current || !listed || !happyCloudServerNameValid(server))
            return current?.hold?.release();
        const fail = (code?: string) => {
            if (!open()) return;
            // Not connected, there is no telling it anything.
            current.hold?.release();
            chatConnectionFailed = true;
            chatConnectionFault = code === undefined ? {} : { code };
            publish();
        };
        if (sessionOf(pass) === "restoring") return fail();
        if (sessionOf(pass) === "signedOut" && acquired?.connectionId !== pass) {
            await signedOut;
            if (!open() || sessionOf(pass) !== "signedOut") return fail();
            if (input.inApp?.(pass) !== true) fresh.add(server);
            const connecting = setupServerConnect(listed);
            publish();
            const added = await connecting.catch(() => ({
                ok: false as const,
                code: "unreachable",
            }));
            if (!added.ok) return fail(added.code);
            if (added.value !== pass || !open()) return fail();
            acquiredClear();
            acquired = {
                connectionId: pass,
                unsubscribe: input.sessions?.subscribe(() => {
                    if (sessionOf(pass) !== "signedIn") acquiredClear();
                }),
            };
        }
        const asked = await input.servers.ask(pass).catch(() => undefined);
        // Its word on the member did not come: the server was not reached.
        if (asked?.ok && asked.access === undefined) return fail("unreachable");
        if (!asked?.ok || asked.access !== "active" || !open()) return fail();
        const entered = await input.servers.enter(pass).catch(() => undefined);
        if (!entered?.ok || !open()) return fail();
        chatConnected = listed.id;
        publish();
    };

    /** The chat comes on screen for `server`, or goes when it is not on show. */
    const chatFollow = (screen: HappyCloudFlowScreen): void => {
        // A completed chat stays on show, Complete busy, while its server is connected.
        const connecting = ["connecting", "entering", "keeping"].includes(screen.kind);
        const server =
            screen.kind === "chatting"
                ? screen.server
                : (drawnAs === "chat" && connecting) || (screen.kind === "entered" && landing)
                  ? chat?.server
                  : undefined;
        if (chat && chat.server === server) return;
        if (chat) {
            chat.store.presenceUpdate(false);
            chat.hold?.stop();
            chatShown?.();
            chatShown = undefined;
            chatGates?.();
            chatGates = undefined;
            chat = undefined;
        }
        const listed = server === undefined ? undefined : known.get(server);
        const chatHost = chatHostFor(accountId);
        if (server === undefined || !listed || !chatHost) return;
        const chatId = connectionId(server);
        const keeper = input.chatKeeper;
        const pendingKeeper: HappyCloudOnboardingChatPendingKeeper | undefined =
            accountId && keeper
                ? {
                      get: () => keeper.get(chatId),
                      set: (_serverId, pending) => keeper.set(chatId, pending),
                  }
                : keeper;
        // Only a chat whose server is connected behind it has one to tell.
        const hold =
            screen.kind === "chatting"
                ? input.servers.chatHold?.(connectionId(server), chatHost)
                : undefined;
        const store = happyCloudOnboardingChatStoreCreate({
            host: hold?.host ?? chatHost,
            server: { id: listed.id, name: listed.name, displayName: listed.displayName },
            ...(pendingKeeper ? { pendingKeeper } : {}),
            onActivity(activity) {
                if (chat?.store === store) report({ kind: "chat", activity });
            },
            onOutput(output) {
                if (chat?.store !== store) return;
                if (output.type === "sessionExpired") return void send({ type: "sessionEnded" });
                chatServerKnow(output.server, false);
                // Its server lands in the Chief of Staff's conversation by itself.
                desktopCloudOnboardingChatCompletedNote(
                    output.server.name,
                    store.get().avatar,
                    chatId,
                );
                send({ type: "chatCompleted", server: output.server.name });
            },
        });
        chatConnected = undefined;
        chatConnectionFailed = false;
        chat = { server, store, hold };
        // The account works a step's result out as a read starts: a gate
        // that changes on the chat's server starts the chat's read again.
        chatGates = input.servers.gatesFollow?.(connectionId(server), store.gateChange);
        if (screen.kind === "chatting") void chatConnect(server);
        // Read only while the window shows it.
        if (typeof document !== "undefined") {
            const shown = () => store.presenceUpdate(windowShown());
            document.addEventListener("visibilitychange", shown);
            chatShown = () => document.removeEventListener("visibilitychange", shown);
        }
        store.presenceUpdate(windowShown());
    };

    /** The shell's word on a server's own sign-in; `restoring` until it has first answered. */
    const sessionOf = (connectionId: string): "signedIn" | "restoring" | "signedOut" => {
        const read = input.sessions?.get();
        if (read ? !read.loaded : input.inApp?.(connectionId)) return "restoring";
        return read?.sessions.get(connectionId)?.state ?? "signedOut";
    };

    /** Wait for the directory to dispose the old workspace before installing a new sign-in. */
    const serverLeave = async (name: string): Promise<boolean> => {
        const sessions = input.sessions;
        if (!sessions) return false;
        if (accounts) await cloud.serverSignOut(name, connectionId(name));
        else await cloud.serverSignOut(name);
        return desktopCloudServerLeft(
            { signedIn: (id) => sessionOf(id) !== "signedOut", subscribe: sessions.subscribe },
            connectionId(name),
            5_000,
        );
    };

    /**
     * `ask`: trade the selected account's pass, even for a server already
     * listed here. Retries reuse this walk's own token. `kept`: a kept server's own
     * screen, which no account is under. Its ended sign-in never asks the
     * account for a token nor signs anybody out: the server is shown as
     * itself, with its "Sign in again".
     */
    const serverAsk = async (
        server: string,
        ticket: number,
        kept: boolean,
        replaceAs?: string,
    ): Promise<Answer> => {
        if (!happyCloudServerNameValid(server)) return failed();
        const pass = connectionId(server);
        const state = sessionOf(pass);
        if (state === "restoring") return failed(t().desktop.cloud.stillSigningIn);
        if (state === "signedOut" && kept)
            return {
                ...failed(t().desktop.cloud.signInEnded),
                taken: () => {
                    if (!input.servers.signInShow) return;
                    send({ type: "dismissed" });
                    input.servers.signInShow(pass);
                },
            };
        if (!kept && accountId && state === "signedIn" && acquired?.connectionId !== pass) {
            acquiredClear();
            acquired = {
                connectionId: pass,
                unsubscribe: input.sessions?.subscribe(() => {
                    if (sessionOf(pass) !== "signedIn") acquiredClear();
                }),
            };
        }
        if (!kept && (state === "signedOut" || acquired?.connectionId !== pass)) {
            const listed = known.get(server);
            if (!listed) return failed(t().desktop.cloud.signInToOpen);
            await signedOut;
            if (!live(ticket)) return failed();
            if (replaceAs) {
                const account = await cloud.accountRead?.();
                if (!account?.ok || account.value.email !== replaceAs || !live(ticket))
                    return failed(t().desktop.cloud.accountChanged);
                if (!(await serverLeave(server)) || !live(ticket))
                    return failed(t().desktop.cloud.replacementFailed);
                // Revocation may take a while. Another sign-in could have
                // replaced the account while this window was waiting.
                const current = await cloud.accountRead?.();
                if (!current?.ok || current.value.email !== replaceAs || !live(ticket))
                    return failed(t().desktop.cloud.accountChanged);
            }
            if (sessionOf(pass) !== "signedOut") return failed(t().desktop.cloud.verifyFailed);
            if (input.inApp?.(pass) !== true) fresh.add(server);
            const connecting = setupServerConnect(listed);
            publish();
            const added = await connecting;
            if (!added.ok) return refused(added);
            if (added.value !== pass || !live(ticket)) return failed();
            acquiredClear();
            acquired = {
                connectionId: pass,
                unsubscribe: input.sessions?.subscribe(() => {
                    if (sessionOf(pass) !== "signedIn") acquiredClear();
                }),
            };
        }
        if (!live(ticket)) return failed();
        const asked = await input.servers.ask(pass);
        if (!asked.ok) return failed(asked.message);
        if (!kept && acquired?.connectionId !== pass)
            return failed(t().desktop.cloud.accountChanged);
        if (asked.access === undefined)
            return { ...failed(happyCloudNetworkFailed()), code: "unreachable" };
        return { result: { type: "admitted", access: asked.access, pass } };
    };

    /**
     * The picture a server the form made is given: only one the person chose.
     * Without one the server is sent none, and the app draws its own
     * placeholder. Taken once, so a server kept and later let in keeps it.
     */
    const madePicture = async (
        server: string,
    ): Promise<{ readonly picture?: HappyAgentAvatarImage } | undefined> => {
        const here = made?.server === server ? made : undefined;
        if (!here) return undefined;
        if (!here.picture && picture)
            here.picture = await picture.pictureTake().catch(() => undefined);
        return here.picture ? { picture: here.picture } : {};
    };

    /** `keep` and `enter`: the pass of the answer that let the account in, and no second token. */
    const serverLand = async (
        effect: Extract<HappyCloudFlowEffect, { type: "keep" | "enter" }>,
    ): Promise<Answer> => {
        const pass = acquired;
        const created = await madePicture(effect.server);
        if (!live(effect.ticket) || acquired !== pass) return failed();
        const done = await input.servers[effect.type](effect.pass, created);
        if (!done.ok) return failed(done.message);
        if (acquired !== pass) return failed(t().desktop.cloud.accountChanged);
        return { result: { type: "ready" } };
    };

    /** A server new to this app, joined from its row rather than made here, is told once. */
    const joinedReport = (server: string): void => {
        if (fresh.delete(server) && made?.server !== server)
            report({ kind: "serverJoined", connectionId: connectionId(server) });
    };

    /**
     * Runs an effect that answers later: exactly one `answer` for its ticket.
     * The shell's answer, or `failed` when it rejects or at the time limit,
     * whichever comes first.
     */
    const ticketed = (ticket: number, limitMs: number, work: () => Promise<Answer>): void => {
        let waiting = true;
        const answer = (answered: Answer): void => {
            if (!waiting) return;
            waiting = false;
            clearTimeout(timer);
            const result =
                flow.screen.kind === "creatingChat" && answered.result.type === "failed"
                    ? { type: "chatUnconfirmed" as const }
                    : answered.result;
            send({ type: "answer", ticket, result }, answered);
        };
        const timer = setTimeout(
            () =>
                answer({
                    ...failed(happyCloudNetworkFailed()),
                    code: "timed_out",
                }),
            limitMs,
        );
        void Promise.resolve()
            .then(work)
            .then(answer, () =>
                answer({ ...failed(happyCloudNetworkFailed()), code: "unreachable" }),
            );
    };

    const run = (effect: HappyCloudFlowEffect): void => {
        switch (effect.type) {
            case "load":
                return ticketed(effect.ticket, LIMIT_MS.load, homeLoad);
            case "create":
                return ticketed(effect.ticket, LIMIT_MS.create, () => serverMake(effect.name));
            case "createChat":
                return ticketed(effect.ticket, LIMIT_MS.createChat, chatMake);
            case "ask": {
                const screen = flow.screen;
                const kept = "home" in screen && screen.home === undefined;
                const start = (replaceAs?: string) =>
                    ticketed(effect.ticket, LIMIT_MS.ask, () =>
                        serverAsk(effect.server, effect.ticket, kept, replaceAs),
                    );
                const id = connectionId(effect.server);
                if (
                    accountId ||
                    kept ||
                    acquired?.connectionId === id ||
                    sessionOf(id) !== "signedIn"
                )
                    return start();
                const email = "home" in screen ? screen.home?.account?.email : undefined;
                if (!email) return start(); // Cannot authorize a replacement without an identity.
                replacement = {
                    view: { serverName: effect.server, accountLabel: email },
                    answer(replace) {
                        if (!live(effect.ticket)) return;
                        if (replace) start(email);
                        else send({ type: "back" });
                    },
                };
                return;
            }
            case "enter":
            case "keep":
                return ticketed(effect.ticket, LIMIT_MS[effect.type], () => serverLand(effect));
            case "open": {
                const joined = fresh.has(effect.server) || made?.server === effect.server;
                joinedReport(effect.server);
                return input.servers.open(connectionId(effect.server), joined);
            }
            case "signOut": {
                made = undefined;
                known.clear();
                images.clear();
                if (accounts) {
                    // The shared model ends its picker, never the account's durable grant.
                    accountId = undefined;
                    showAccounts = true;
                    void accountsRead();
                    return;
                }
                // Asked at once; a shell that throws leaves nothing to wait for.
                const leaving: Promise<void> = new Promise<void>((resolve) =>
                    resolve(cloud.accountSignOut()),
                )
                    .catch(() => undefined)
                    .finally(() => {
                        if (signedOut === leaving) signedOut = undefined;
                    });
                signedOut = leaving;
                return;
            }
            // Off screen is `flow.screen` drawn as nothing.
            case "close":
                return;
        }
    };

    /** The sign-in's own step ends: its request and its browser are let go. */
    const signInReset = (): void => {
        signInLeft();
        // Left before its servers answered: still a completed sign-in, without a list.
        signInCheckEnd();
        signInWork = undefined;
        signInView = undefined;
        if (device) {
            device = false;
            deviceFailure = undefined;
            deviceWait?.abort();
            deviceWait = undefined;
            deviceStore?.signInCancel();
        }
        logoPresses = [];
        countdownStop();
        if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
        attemptId = undefined;
    };

    /** Why a create was not taken on, as the form says it. */
    const problemSaid = (
        problem: HappyCloudFlowProblem,
        name: string,
        waitlist: boolean,
        words: string | undefined,
    ): string => {
        if (
            problem === "failed" &&
            waitlist &&
            (words === undefined ||
                words === happyCloudNetworkFailed() ||
                words === t().desktop.cloud.createFailed)
        )
            return t().desktop.cloud.waitlistNotReserved({ name });
        return (
            words ??
            (problem === "taken" ? t().desktop.cloud.nameTaken : t().desktop.cloud.createFailed)
        );
    };

    /** What is kept beside the flow follows the screen it reached. */
    const arrive = (
        before: HappyCloudFlowScreen,
        after: HappyCloudFlowScreen,
        expired: boolean,
        words: string | undefined,
    ): void => {
        if (after.kind !== "creatingChat" && !(after.kind === "loadFailed" && after.retryChat))
            chatAttempt = undefined;
        if (
            after.kind !== "creating" &&
            (after.kind !== "naming" || (after.problem !== undefined && after.problem !== "failed"))
        )
            namedAttempt = undefined;
        if ((before.kind === "signedOut") !== (after.kind === "signedOut")) signInReset();
        if (after.kind === "signedOut" && before.kind !== "signedOut") {
            surface = expired && accountSeen ? "sign_in_again" : opened;
            accountSeen = false;
        }
        if (after.kind === "naming") {
            if (!form) {
                picture?.pictureClear();
                form = { name: "", placeholderSeed: crypto.randomUUID(), availability: "idle" };
            } else if (before.kind === "creating") {
                const { error: _error, ...rest } = form;
                form =
                    after.problem === undefined
                        ? rest
                        : {
                              ...rest,
                              error: problemSaid(
                                  after.problem,
                                  form.name,
                                  after.home.waitlist,
                                  words,
                              ),
                          };
            }
        } else if (
            !["creating", "connecting", "entering", "keeping", "failed"].includes(after.kind)
        ) {
            if (availabilityTimer) clearTimeout(availabilityTimer);
            if (form) picture?.pictureClear();
            form = undefined;
        }
        if (after.kind === "connecting" && before.kind === "creating") {
            drawnAs = "form";
            if (form) made = { server: after.server };
        } else if (after.kind === "connecting" && before.kind === "list") drawnAs = "row";
        else if (after.kind === "connecting" && before.kind === "chatting") drawnAs = "chat";
        // A server signed in to from a phone is asked as a kept one, and
        // drawn as its confirmation until it is in or waits its turn.
        else if (after.kind === "reserved" && !(drawnAs === "device" && after.asking !== undefined))
            drawnAs = "reservation";
        // A reservation on show asks again every few seconds while the window shows.
        if ((after.kind === "reserved") !== (pollTimer !== undefined)) {
            clearInterval(pollTimer);
            pollTimer =
                after.kind === "reserved"
                    ? setInterval(() => windowShown() && send({ type: "tick" }), WAITLIST_POLL_MS)
                    : undefined;
        }
    };

    /**
     * The one way the flow moves: the step takes `event`, what is kept beside
     * the flow follows, the effects run, and the screen is drawn. An answer's
     * words and `taken` count only if the step took it.
     */
    const send = (event: HappyCloudFlowEvent, answer?: Answer): readonly HappyCloudFlowEffect[] => {
        const before = flow.screen;
        const taken = event.type === "answer" && happyCloudFlowWaits(before) === event.ticket;
        const [next, effects] = happyCloudFlowStep(flow, event);
        // Back from a server or its setup returns to the complete directory.
        if (accounts && accountId && next.screen.kind === "list" && before.kind !== "list") {
            accountsOpen();
            return [];
        }
        flow = next;
        if (next.screen !== before) replacement = undefined;
        if (!("home" in next.screen) || next.screen.kind === "list") acquiredClear();
        // A request that never got through says why in the network's words,
        // which the diagnosis fills in, never in the shell's.
        const undelivered =
            answer?.code !== undefined && HAPPY_AGENT_NETWORK_FAILURE_CODES.has(answer.code);
        if (taken && undelivered) input.network?.failureDiagnose(HAPPY_CLOUD_API_URL);
        const words = taken ? (undelivered ? networkSaid() : answer?.words) : undefined;
        const result = taken && event.type === "answer" ? event.result : undefined;
        if (taken) said = undelivered ? undefined : words;
        // Only the answer the flow accepted counts, including a timeout while opening.
        if (
            taken &&
            next.screen.kind === "failed" &&
            fresh.has(next.screen.server) &&
            made?.server !== next.screen.server
        )
            report({ kind: "serverJoinFailed", code: answer?.code ?? "unknown" });
        if (taken && before.kind === "keeping" && result?.type === "ready")
            joinedReport(before.server);
        // Closing during the list read still ends a successful sign-in, without a list.
        const fromSignIn =
            next.screen.kind === "closed" ||
            (event.type === "answer" && signInLoad?.ticket === event.ticket)
                ? signInLoad
                : undefined;
        if (result?.type === "home") {
            accountSeen = true;
            const email = result.home.account?.email;
            const method = fromSignIn?.method;
            if (fromSignIn)
                memory?.remember({ ...(email ? { email } : {}), ...(method ? { method } : {}) });
        }
        if (fromSignIn) {
            report({
                kind: "signInCompleted",
                surface: fromSignIn.surface,
                ...(result?.type === "home"
                    ? { newAccount: result.home.servers.length === 0 }
                    : {}),
                ...(fromSignIn.method ? { provider: fromSignIn.method } : {}),
            });
            signInLoad = undefined;
        }
        arrive(
            before,
            next.screen,
            result?.type === "expired" ||
                (event.type === "sessionEnded" && next.screen.kind === "signedOut"),
            words,
        );
        // A sign-in whose session the accounts service would not take at once.
        if (fromSignIn && result?.type === "expired")
            signInView = { kind: "failed", message: t().desktop.cloud.signInFailed };
        // A completed chat's server is opened under the chat, which stays until it lands.
        const lands =
            next.screen.kind === "entered" &&
            before.kind !== "entered" &&
            drawnAs === "chat" &&
            chat?.server === next.screen.server &&
            input.servers.landed !== undefined
                ? { server: next.screen.server }
                : undefined;
        if (next.screen !== before) landing = lands;
        chatFollow(next.screen);
        for (const effect of effects) run(effect);
        if (lands) {
            const done = (): void => {
                if (landing !== lands) return;
                const change = (): void => {
                    if (landing !== lands) return;
                    landing = undefined;
                    chatFollow(flow.screen);
                    publish();
                };
                if (input.landingDraw) input.landingDraw(change);
                else change();
            };
            void input.servers.landed?.(connectionId(lands.server)).then(done, done);
        }
        if (next.screen.kind === "closed" || next.screen.kind === "entered") {
            if (!quiet) deviceAccount = undefined;
            groups.clear();
            if (made) fresh.delete(made.server);
            made = undefined;
            said = undefined;
            images.clear();
        }
        publish();
        if (taken) answer?.taken?.();
        return effects;
    };

    /** Shows a step of the sign-in itself, which only a signed-out flow has. */
    const signInSet = (next: SignInView | undefined): void => {
        if (flow.screen.kind !== "signedOut") return;
        signInView = next;
        publish();
    };

    /** The sign-in just made is remembered and told, with whether its account had no server. */
    const signInCheckEnd = (newAccount?: boolean): void => {
        const check = signInCheck;
        if (!check) return;
        signInCheck = undefined;
        clearTimeout(check.timer);
        const { id, method } = check;
        const email = directory?.profiles.find((profile) => profile.id === id)?.email;
        memory?.remember({ ...(method ? { method } : {}), ...(email ? { email } : {}) });
        report({
            kind: "signInCompleted",
            surface: check.surface,
            ...(newAccount === undefined ? {} : { newAccount }),
            ...(method ? { provider: method } : {}),
        });
    };

    /** The accounts and their servers take the sign-in's place. */
    const accountsShow = (): void => {
        signInReset();
        showAccounts = true;
        publish();
    };

    /**
     * Where the sign-in just made goes, once its account's servers are read. As in the shared
     * flow, an account with no server starts its chat (or names its server, where the chat is
     * off) and one with nothing but open chats goes on with the first. Any other, and one
     * whose servers could not be read, is shown in the list.
     */
    const signInSettle = (): void => {
        if (!signInCheck) return;
        const group = groups.get(signInCheck.id);
        if (group?.state === "loading") return;
        if (group?.state !== "ready") return accountsShow();
        const { servers } = group;
        signInCheckEnd(servers.length === 0);
        if (servers.length === 0) groupEnter(group);
        else if (chatCall && servers.every((server) => server.onboardingChatOpen))
            groupEnter(group, servers[0]);
        else accountsShow();
    };

    /** The account's session began: the flow reads its servers, and the sign-in is told then. */
    const signedIn = (method?: CloudConnectSignInMethod, id?: string): void => {
        if (accounts && !id)
            return signInSet({ kind: "failed", message: t().desktop.cloud.signInFailed });
        if (accounts && id) {
            begun = undefined;
            accountBusy = false;
            // Read afresh: what an earlier sign-in of this account answered says nothing now.
            groups.clear();
            signInCheckEnd();
            signInCheck = {
                id,
                surface,
                ...(method ? { method } : {}),
                timer: setTimeout(accountsShow, LIMIT_MS.load),
            };
            void accountsRead();
            return;
        }
        accountId = id;
        showAccounts = false;
        accountBusy = false;
        begun = undefined;
        accountStarted = true;
        const signedInSurface = surface;
        const load = send({ type: "signedIn" }).find((effect) => effect.type === "load");
        if (!load) return;
        accountSeen = true;
        signInLoad = {
            ticket: load.ticket,
            surface: signedInSurface,
            ...(method ? { method } : {}),
        };
    };

    /** A sign-in begins: told once per attempt, which then ends exactly one way. */
    const signInBegin = (provider?: DesktopCloudConnectProvider): void => {
        // The list waits for this sign-in's end: the shell tells of the new account before that.
        showAccounts = false;
        begun = { surface, ...(provider ? { provider } : {}) };
        report({ kind: "signInStarted", ...begun });
    };

    /** The sign-in begun is left, by the person here or by the phone, before it ended. */
    const signInLeft = (): void => {
        const left = begun;
        begun = undefined;
        if (left) report({ kind: "signInCancelled", ...left });
    };

    const signInFailed = (code = "unreachable"): void => {
        if (!begun) return;
        if (code === "cancelled" || code === "closed") return signInLeft();
        const { provider } = begun;
        begun = undefined;
        report({ kind: "signInFailed", code, ...(provider ? { provider } : {}) });
    };

    /** Signs in through the browser, the way chosen on the welcome or else the way last used. */
    const browserSignIn = (): void => {
        const live = workBegin();
        const remembered = memory?.get()?.method;
        const way = provider ?? (remembered === "email" ? undefined : remembered);
        signInBegin(way);
        signInSet({ kind: "signingIn" });
        void (async () => {
            const { serverSignInBegin, serverSignInFinish } = bridge;
            if (!serverSignInBegin || !serverSignInFinish)
                throw new Error(happyCloudNetworkFailed());
            await signedOut;
            if (!live()) return;
            const begun = await serverSignInBegin(HAPPY_CLOUD_ACCOUNT_ID, way);
            if (!live()) {
                if (begun.ok) void bridge.serverSignInCancel?.(begun.value.attemptId);
                return;
            }
            if (begun.ok) attemptId = begun.value.attemptId;
            const finished = begun.ok ? await serverSignInFinish(begun.value.attemptId) : begun;
            if (begun.ok && attemptId === begun.value.attemptId) attemptId = undefined;
            if (!live()) return;
            if (!finished.ok) {
                signInFailed(finished.code);
                signInSet({ kind: "failed", message: shellSaid(finished) });
                return;
            }
            signedIn(way, finished.accountId);
        })().catch(() => {
            if (!live()) return;
            signInFailed();
            signInSet({ kind: "failed", message: happyCloudNetworkFailed() });
        });
    };

    // When Resend is offered again, and, after too many tries, when Happy
    // Cloud takes another and what it said; both read as seconds on the steps.
    let resendAt = 0;
    let waiting: { readonly until: number; readonly message: string } | undefined;
    let countdownTimer: ReturnType<typeof setInterval> | undefined;
    const secondsUntil = (at: number): number => Math.max(0, Math.ceil((at - now()) / 1000));
    /** An email step with its countdowns as they stand now. */
    const emailTimed = (next: EmailView): EmailView => {
        const wait = waiting ? secondsUntil(waiting.until) : 0;
        const { wait: _wait, ...rest } = next;
        let timed: EmailView = rest;
        if (waiting && wait > 0) timed = { ...rest, wait, error: waiting.message };
        else if (waiting) {
            waiting = undefined;
            timed = { ...rest, error: undefined };
        }
        return timed.kind === "emailCode" ? { ...timed, resendIn: secondsUntil(resendAt) } : timed;
    };
    const countdownStop = (): void => {
        clearInterval(countdownTimer);
        countdownTimer = undefined;
    };
    const emailSet = (next: EmailView): void => {
        const timed = emailTimed(next);
        signInSet(timed);
        const counting = Boolean(timed.wait) || (timed.kind === "emailCode" && timed.resendIn > 0);
        if (!counting) countdownStop();
        else
            countdownTimer ??= setInterval(() => {
                const shown = signInView;
                if (shown?.kind !== "email" && shown?.kind !== "emailCode") return countdownStop();
                const timed = emailTimed(shown);
                if (
                    timed.wait !== shown.wait ||
                    (timed.kind === "emailCode" &&
                        shown.kind === "emailCode" &&
                        timed.resendIn !== shown.resendIn)
                )
                    emailSet(timed);
            }, COUNTDOWN_TICK_MS);
    };
    /** A refused email step: why, and how long to wait when there were too many tries. */
    const emailRefused = (
        next: EmailView,
        answer: { readonly message: string; readonly code?: string; readonly retryAfter?: number },
    ): void => {
        if (answer.retryAfter !== undefined)
            waiting = { until: now() + answer.retryAfter * 1000, message: answer.message };
        emailSet({ ...next, error: shellSaid(answer) });
    };
    /** Sends a code; `resend` stays on the code step either way. */
    const emailCodeRequest = (email: string, from: EmailView, resend: boolean): void => {
        if (!emailSignIn) return;
        const live = workBegin();
        if (!resend) signInBegin("email");
        emailSet(
            from.kind === "emailCode"
                ? { ...from, resending: true, resent: undefined, error: undefined }
                : { ...from, busy: true, error: undefined },
        );
        void emailSignIn
            .start(email)
            .catch(() => ({
                ok: false as const,
                code: "unreachable",
                message: happyCloudNetworkFailed(),
            }))
            .then((answer) => {
                const shown = signInView;
                if (!live() || (shown?.kind !== "email" && shown?.kind !== "emailCode")) return;
                const settled: EmailView =
                    shown.kind === "emailCode"
                        ? { ...shown, resending: undefined }
                        : { ...shown, busy: undefined };
                if (!answer.ok) {
                    // A refused resend leaves the code already sent standing.
                    if (!resend) signInFailed("code" in answer ? answer.code : undefined);
                    return emailRefused(settled, answer);
                }
                resendAt = now() + RESEND_COOLDOWN_MS;
                emailSet({
                    kind: "emailCode",
                    email,
                    code: resend && settled.kind === "emailCode" ? settled.code : "",
                    resendIn: 0,
                    ...(resend ? { resent: true } : {}),
                });
            });
    };

    // Phone approval authorizes the new sign-in, but only the person at
    // this computer can agree to discard a saved workspace. The shell waits
    // for confirm before redeeming the grant and installing its credential.
    async function deviceConfirm(id: string): Promise<void> {
        const approved = deviceStore?.get();
        if (!deviceHost || !device || approved?.kind !== "answered") return;
        const { serverName, accountLabel } = approved;
        const pass = connectionId(serverName);
        const current = () => device && deviceStore?.get() === approved;
        const fail = () => {
            if (!current()) return;
            signInFailed("failed");
            deviceFailure = t().desktop.cloud.replacementFailed;
            deviceStore?.signInCancel();
        };
        if (sessionOf(pass) === "restoring") return fail();
        if (sessionOf(pass) === "signedOut") return deviceHost.confirm(id);
        replacement = {
            view: { serverName, accountLabel },
            answer(replace) {
                if (!current()) return;
                if (!replace) return signInReset();
                void serverLeave(serverName)
                    .then((left) => {
                        if (!current()) return;
                        if (!left || sessionOf(pass) !== "signedOut") return fail();
                        return deviceHost.confirm(id);
                    })
                    .catch(fail);
            },
        };
        publish();
    }

    /** Whether the server's sign-in shows here, waiting up to `DEVICE_SESSION_MS` for it. */
    const sessionReady = (connectionId: string, signal: AbortSignal): Promise<void> => {
        const sessions = input.sessions;
        if (!sessions) return Promise.resolve();
        return new Promise<void>((resolve) => {
            const check = (): boolean => {
                if (sessions.get().sessions.get(connectionId)?.state !== "signedIn") return false;
                done();
                return true;
            };
            const timer = setTimeout(() => done(), DEVICE_SESSION_MS);
            const unsubscribe = sessions.subscribe(() => void check());
            signal.addEventListener("abort", done, { once: true });
            function done(): void {
                clearTimeout(timer);
                signal.removeEventListener("abort", done);
                unsubscribe();
                resolve();
            }
            check();
        });
    };

    /**
     * Signed in from a phone: the server is a connection of this app now,
     * and it is entered exactly as a server whose sign-in this app holds,
     * through the flow's kept-server path: asked whether it lets its member
     * in, then opened on its own setup or workspace, or held on its waitlist.
     */
    const deviceSignedIn = (connectionId: string): void => {
        const server = happyCloudServerNameOf(connectionId);
        if (begun?.provider !== "qr_code") return;
        if (server === undefined) return signInFailed("unknown");
        setupServerSet(server);
        publish();
        const attempt = begun;
        begun = undefined;
        report({ kind: "signInCompleted", ...attempt });
        // A device grant signs this server in. Choosing a computer is a separate setup action.
        const active = new AbortController();
        deviceWait = active;
        void sessionReady(connectionId, active.signal).then(() => {
            // Cancelled or closed meanwhile: the server stays in this app, unopened.
            if (active.signal.aborted || !device || flow.screen.kind !== "signedOut") return;
            deviceWait = undefined;
            const inPlace = fromStart;
            quiet = true;
            send({ type: "dismissed" });
            quiet = false;
            fromStart = inPlace;
            drawnAs = "device";
            send({ type: "openedKept", server });
        });
    };
    deviceStore?.subscribe(() => {
        const state = deviceStore.get();
        if (device && state.kind !== "answered") replacement = undefined;
        if (state.kind === "answered" || state.kind === "redeeming")
            deviceAccount = { accountLabel: state.accountLabel, serverName: state.serverName };
        // How a phone's code ended, told once: a new code begins another attempt.
        if (device && begun?.provider === "qr_code") {
            if (state.kind === "expired") signInFailed("expired");
            else if (state.kind === "failed") signInFailed("unknown");
            else if (state.kind === "cancelled") signInLeft();
        }
        if (device) publish();
    });

    /** The flow comes on screen, unless it is there already. */
    const flowOpen = (inPlace: boolean, event: HappyCloudFlowEvent, first = false): void => {
        if (flow.screen.kind !== "closed" && flow.screen.kind !== "entered") return;
        opening++;
        groups.clear();
        selectedRevision = undefined;
        accountStarted = false;
        accountId = undefined;
        accountBusy = false;
        accountError = undefined;
        showAccounts = Boolean(accounts && event.type === "opened");
        known.clear();
        images.clear();
        fresh.clear();
        if (event.type !== "openedKept") keptConnection = undefined;
        setupServer = undefined;
        if (event.type === "openedKept") setupServerSet(event.server);
        drawnAs = "row";
        fromStart = inPlace;
        opened = first && (input.firstLaunch?.() ?? true) ? "first_launch" : "add_account";
        surface = opened;
        accountSeen = false;
        if (showAccounts) {
            void accountsRead();
            send({ type: "opened", account: false });
        } else if (event.type === "opened" && chooseAccount) {
            chooseAccount = false;
            send({ type: "opened", account: false });
        } else send(event);
    };
    // Whether the shell still holds the account's session is the shell's to
    // say: the list is asked, and a session that ended answers so.
    const OPENED = { type: "opened", account: true } as const;

    const accountsOpen = () => {
        if (!accounts || accountBusy) return;
        const inPlace = fromStart;
        quiet = true;
        send({ type: "dismissed" });
        quiet = false;
        flowOpen(inPlace, OPENED);
    };
    // From a group into CloudFlow, on one of its servers or a new one. Seed its
    // existing list state, whose servers were just read.
    const groupEnter = (group: DesktopCloudAccountGroup, server?: HappyCloudServer): void => {
        const { owner, servers } = group;
        accountId = owner.id;
        selectedRevision = owner.revision;
        showAccounts = false;
        accountSeen = true;
        known.clear();
        images.clear();
        for (const item of servers) known.set(item.name, item);
        for (const [key, url] of group.images) if (url) images.set(key, url);
        groups.clear();
        const home: HappyCloudFlowHome = {
            account: { email: owner.email, ...(owner.name ? { name: owner.name } : {}) },
            servers: servers.map((item) => item.name),
            waitlist: group.waitlist,
            chat: chatCall !== undefined && group.onboardingChat,
            chats: chatCall
                ? servers.flatMap((item) => (item.onboardingChatOpen ? [item.name] : []))
                : [],
        };
        signInReset();
        flow = { ...flow, screen: { kind: "list", home, reload: undefined } };
        send(server ? { type: "serverTapped", server: server.name } : { type: "createTapped" });
    };
    // On the list itself only a deliberate row or create action enters: an
    // account saved with no server never makes one just by being shown.
    const groupOpen = (id: string, serverId?: string) => {
        const group = groups.get(id);
        if (!group || group.state !== "ready" || view?.kind !== "accounts" || accountBusy) return;
        const server = group.servers.find((item) => item.id === serverId);
        if (serverId !== undefined && !server) return;
        groupEnter(group, server);
    };
    return {
        ...(picture ? { picture } : {}),
        connectionId,
        accountsOpen,
        savedServersOpen(start, wanted) {
            if (!accounts || view) return;
            const ticket = ++opening;
            void accounts
                .get()
                .then((saved) => {
                    if (!saved.profiles.length || ticket !== opening || view || !wanted()) return;
                    directory = saved;
                    flowOpen(start, OPENED, start);
                })
                .catch(() => undefined);
        },
        accountAdd() {
            if (view?.kind !== "accounts" || accountBusy) return;
            accountError = undefined;
            showAccounts = false;
            publish();
        },
        accountServerOpen: groupOpen,
        accountCreate: (id) => groupOpen(id),
        accountRetry(id) {
            if (view?.kind !== "accounts" || accountBusy) return;
            groups.refresh(id);
            publish();
        },
        accountSignOut(id) {
            const profile = directory?.profiles.find((profile) => profile.id === id);
            if (!accounts || !profile || accountBusy || view?.kind !== "accounts") return;
            const live = workBegin();
            accountError = undefined;
            accountBusy = true;
            publish();
            void accounts
                .signOut(id)
                .then(
                    () => {
                        for (const connection of profile.connections) input.forget?.(connection);
                    },
                    () => {
                        if (live()) accountError = t().desktop.cloud.signOutFailed;
                    },
                )
                .finally(() => {
                    if (live()) {
                        accountBusy = false;
                        void accountsRead();
                        publish();
                    }
                });
        },
        get: () => view,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1 && accounts) {
                accountsUnsubscribe = accounts.subscribe(() => void accountsRead());
                if (view?.kind === "accounts") void accountsRead();
            }
            // A new diagnosis changes what a failure on show says.
            if (listeners.size === 1) networkUnsubscribe = input.network?.subscribe(publish);
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                clearInterval(groupTimer);
                groupTimer = undefined;
                accountsUnsubscribe?.();
                accountsUnsubscribe = undefined;
                networkUnsubscribe?.();
                networkUnsubscribe = undefined;
            };
        },
        surface: () => surface,
        replacementAnswer(replace) {
            const pending = replacement;
            if (!pending) return;
            replacement = undefined;
            pending.answer(replace);
            publish();
        },
        connectOpen: () => flowOpen(false, OPENED),
        welcomeConnectOpen: () => flowOpen(true, OPENED, true),
        waitlistShow: (server) => {
            const name = happyCloudServerNameOf(server);
            keptConnection = name ? server : undefined;
            flowOpen(false, { type: "openedKept", server: name ?? server });
        },
        connectCancel: () => {
            opening++;
            send({ type: "dismissed" });
        },
        async connectRestart() {
            if (!view) return undefined;
            const server = setupServer?.connected;
            const selected = accountId;
            setupServer = undefined;
            // Past the sign-in the way out says Sign out, so an account held
            // from before this walk is signed out too.
            const signedIn = accountStarted || flow.screen.kind !== "signedOut";
            send({ type: "dismissed" });
            // The next time they choose Cloud starts at its sign-in.
            chooseAccount = true;
            if (selected && accounts && !server) {
                const owner = directory?.profiles.find((p) => p.id === selected);
                await accounts.signOut(selected);
                for (const connection of owner?.connections ?? []) input.forget?.(connection);
            } else if (signedIn && !accounts) run({ type: "signOut" });
            return server;
        },
        signOutScope: () =>
            setupServer?.signOut ?? (flow.screen.kind === "signedOut" ? undefined : ACCOUNT_ONLY),
        connectConfirm() {
            if (flow.screen.kind !== "signedOut") send({ type: "retry" });
            else if (signInView?.kind === "failed") browserSignIn();
        },
        signInStart(method) {
            if (view?.kind !== "welcome" || view.testSignIn?.busy) return;
            provider = method;
            browserSignIn();
        },
        serverPick(id) {
            const screen = flow.screen;
            const server =
                screen.kind === "list"
                    ? screen.home.servers.find((name) => serverView(name).id === id)
                    : undefined;
            if (server !== undefined) send({ type: "serverTapped", server });
        },
        serversRetry: () => void send({ type: "retry" }),
        chat: () => chat?.store,
        chatConnectFault: () => (chatConnectionFailed ? chatConnectionFault : undefined),
        chatConnectRetry() {
            if (!chatConnectionFailed || !chat || flow.screen.kind !== "chatting") return;
            chatConnectionFailed = false;
            publish();
            void chatConnect(chat.server);
        },
        chatBack() {
            if (flow.screen.kind === "chatting") send({ type: "back" });
        },
        serversRefresh: () =>
            view?.kind === "accounts" ? groups.refresh() : void send({ type: "tick" }),
        serversShow() {
            if (flow.screen.kind === "closed" || flow.screen.kind === "entered")
                flowOpen(false, OPENED);
            else send({ type: "tick" });
        },
        createOpen: () => void send({ type: "createTapped" }),
        createNameUpdate(raw) {
            if (flow.screen.kind !== "naming" || !form) return;
            const name = raw.trim().toLowerCase();
            clearTimeout(availabilityTimer);
            const valid = happyCloudServerNameValid(name);
            const { error: _error, ...typed } = form;
            form = { ...typed, name, availability: name !== "" && valid ? "checking" : "idle" };
            publish();
            if (name === "") return;
            // The same form, with the same name still typed into it.
            const { placeholderSeed } = form;
            const checked = (): NameForm | undefined =>
                flow.screen.kind === "naming" &&
                form?.placeholderSeed === placeholderSeed &&
                form.name === name
                    ? form
                    : undefined;
            availabilityTimer = setTimeout(() => {
                if (!checked()) return;
                if (!valid) {
                    form = { ...form!, availability: "invalid" };
                    return publish();
                }
                void cloud
                    .availability(name, accountId)
                    .catch(() => ({
                        ok: false as const,
                        code: "unreachable",
                        message: happyCloudNetworkFailed(),
                    }))
                    .then((answer) => {
                        const shown = checked();
                        const screen = flow.screen;
                        if (!shown || screen.kind !== "naming") return;
                        // The account's session is over: its sign-in, not a name refused.
                        if (!answer.ok && answer.code === SIGN_IN_REQUIRED)
                            return void send({ type: "sessionEnded" });
                        const reserving = screen.home.waitlist;
                        form = {
                            ...shown,
                            availability: answer.ok
                                ? answer.value.available
                                    ? "available"
                                    : answer.value.reason
                                : reserving
                                  ? "unreachable"
                                  : "idle",
                            ...(answer.ok || reserving ? {} : { error: shellSaid(answer) }),
                        };
                        publish();
                    });
            }, AVAILABILITY_DELAY_MS);
        },
        serverCreate() {
            if (flow.screen.kind !== "naming" || form?.availability !== "available") return;
            send({ type: "submitted", name: form.name });
        },
        logoPress() {
            if (view?.kind !== "welcome" || view.testSignIn) return;
            const at = now();
            logoPresses = [...logoPresses.filter((pressed) => at - pressed < LOGO_WINDOW_MS), at];
            if (logoPresses.length < LOGO_PRESSES) return;
            logoPresses = [];
            signInSet(welcome({ login: "", password: "" }));
        },
        testLoginUpdate(login) {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            signInSet(welcome({ login, password: view.testSignIn.password }));
        },
        testPasswordUpdate(password) {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            signInSet(welcome({ login: view.testSignIn.login, password }));
        },
        testSignIn() {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            const { login, password } = view.testSignIn;
            if (login.trim() === "" || password === "") return;
            const live = workBegin();
            signInBegin();
            // The password leaves this store with the request and is not kept.
            signInSet(welcome({ login, password: "", busy: true }));
            void Promise.resolve(signedOut)
                .then(() => cloud.passwordSignIn(login.trim(), password))
                .catch(() => ({
                    ok: false as const,
                    code: "unreachable",
                    message: happyCloudNetworkFailed(),
                }))
                .then((answer) => {
                    if (!live()) return;
                    if (answer.ok) return signedIn(undefined, answer.accountId);
                    signInFailed(answer.code);
                    signInSet(welcome({ login, password: "", error: shellSaid(answer) }));
                });
        },
        emailOpen() {
            if (!emailSignIn || view?.kind !== "welcome" || view.testSignIn?.busy) return;
            emailSet({ kind: "email", email: memory?.get()?.email ?? "" });
        },
        emailUpdate(email) {
            if (signInView?.kind !== "email" || signInView.busy) return;
            emailSet({ ...signInView, email, error: undefined });
        },
        emailCodeSend() {
            const shown = signInView;
            if (shown?.kind !== "email" || shown.busy || shown.wait) return;
            const email = shown.email.trim();
            if (email !== "") emailCodeRequest(email, shown, false);
        },
        emailCodeUpdate(code) {
            if (signInView?.kind !== "emailCode" || signInView.busy) return;
            emailSet({ ...signInView, code, resent: undefined, error: undefined });
        },
        emailCodeVerify() {
            const shown = signInView;
            if (!emailSignIn || shown?.kind !== "emailCode") return;
            if (shown.busy || shown.resending || shown.wait) return;
            const { email } = shown;
            const code = shown.code.trim();
            if (code === "") return;
            const live = workBegin();
            emailSet({ ...shown, busy: true, resent: undefined, error: undefined });
            void Promise.resolve(signedOut)
                .then(() => emailSignIn.verify(email, code))
                .catch(() => ({
                    ok: false as const,
                    code: "unreachable",
                    message: happyCloudNetworkFailed(),
                }))
                .then((answer) => {
                    const shown = signInView;
                    if (!live() || shown?.kind !== "emailCode") return;
                    if (answer.ok) return signedIn("email", answer.accountId);
                    // Retyping a code continues the same sign-in attempt.
                    emailRefused({ ...shown, busy: undefined }, answer);
                });
        },
        emailCodeResend() {
            const shown = signInView;
            if (shown?.kind !== "emailCode" || shown.busy || shown.resending) return;
            if (shown.wait || shown.resendIn > 0) return;
            emailCodeRequest(shown.email, shown, true);
        },
        emailChangeOpen() {
            if (signInView?.kind !== "emailCode" || signInView.busy) return;
            signInLeft();
            signInWork = undefined;
            emailSet({ kind: "email", email: signInView.email });
        },
        deviceSignInOpen() {
            if (!deviceStore || view?.kind !== "welcome" || view.testSignIn?.busy) return;
            signInWork = undefined;
            signInView = undefined;
            device = true;
            signInBegin("qr_code");
            deviceStore.codeShow();
            publish();
        },
        deviceCodeRenew() {
            if (!device || view?.kind !== "deviceEnded") return;
            deviceFailure = undefined;
            signInBegin("qr_code");
            deviceStore?.codeShow();
        },
    };
}
