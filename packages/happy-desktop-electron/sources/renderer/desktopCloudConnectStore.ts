import {
    happyAgentPicturePickStoreCreate,
    happyAgentProfilePhotoRead,
    happyCloudDeviceSignInStoreCreate,
    happyCloudFlowStart,
    happyCloudFlowStep,
    happyCloudFlowWaits,
    type HappyAgentAvatarImage,
    type HappyAgentPicturePickStore,
    type HappyAgentProfilePhotoCodec,
    type HappyCloudFlowEffect,
    type HappyCloudFlowEvent,
    type HappyCloudFlowHome,
    type HappyCloudFlowProblem,
    type HappyCloudFlowResult,
    type HappyCloudFlowScreen,
    type HappyCloudDeviceSignInState,
    type ServerAccess,
    type ServerSessionsStore,
} from "happy-desktop-state";
import type {
    CloudConnectAvailability,
    CloudConnectServer,
    CloudConnectSignInMethod,
    CloudConnectView,
} from "happy-desktop-ui";
import type {
    DesktopHappyCloud,
    DesktopHappyCloudAccount,
    HappyDesktopBridge,
} from "../shared/desktopContract";
import type { DesktopCloudSignInMemory } from "./desktopCloudSignInMemory";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    happyCloudConnectionId,
    happyCloudServerNameOf,
    happyCloudServerNameValid,
    type HappyCloudServer,
} from "../shared/happyCloud";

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
    /** The start page's way to Happy Cloud, in its place; Back returns to it. */
    welcomeConnectOpen(): void;
    /** A waitlisted server picked in the sidebar: its reservation, asked again every few seconds. */
    waitlistShow(name: string): void;
    /** The close button, Esc and Cancel. */
    connectCancel(): void;
    /** Try again after a failure. */
    connectConfirm(): void;
    /** The welcome's Apple, Google or GitHub: that provider's sign-in in the browser. */
    signInStart(method: Exclude<CloudConnectSignInMethod, "email">): void;
    /** One of the account's servers, from its row. */
    serverPick(id: string): void;
    serversRetry(): void;
    createOpen(): void;
    back(): void;
    createNameUpdate(name: string): void;
    serverCreate(): void;
    /** The window came back: the list on show is read again, a reservation asks again. */
    serversRefresh(): void;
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
    /** The welcome's Show QR code: a code a signed-in phone scans to sign this computer in. */
    deviceSignInOpen(): void;
    /** Sign in, as the account the phone approved, to its server. */
    deviceSignInConfirm(): void;
    /** A fresh code, after one ran out or failed. */
    deviceCodeRenew(): void;
    /**
     * The first launch's "I started from mobile": its live code while the
     * card is on screen, or nothing where this shell cannot sign in from a
     * phone. Told through `subscribe`.
     */
    welcomeCode(): DesktopWelcomeCode | undefined;
    /**
     * The card's element came or went: its code starts as it comes and is
     * cancelled as it goes, or when another way is chosen (`null`). Stable,
     * for a ref callback.
     */
    welcomeCodeAttach(element: Element | null): (() => void) | undefined;
    /** Asks for a code again now, after none could be had. */
    welcomeCodeRetry(): void;
}

/** The first launch's own code: what its card draws. */
export type DesktopWelcomeCode =
    | { readonly kind: "loading" }
    /** The sign-in request's link, exactly as the shell made it. */
    | { readonly kind: "code"; readonly link: string }
    | { readonly kind: "claimed"; readonly emoji: readonly string[] }
    | { readonly kind: "offline"; readonly message: string };

/** The first wait before asking for a code again when none could be had, doubled to the longest. */
const WELCOME_RETRY_FIRST_MS = 2_000;
/** The card's code before the first answer, one value so a snapshot of it holds still. */
const WELCOME_LOADING: DesktopWelcomeCode = { kind: "loading" };
const WELCOME_RETRY_LONGEST_MS = 30_000;

/**
 * Whose sign-in the screen is: `first_launch` from the start page before this
 * app has any account, `sign_in_again` once the account's session ended, else
 * `add_account`.
 */
export type DesktopCloudConnectSurface = "first_launch" | "add_account" | "sign_in_again";

/** What the screen tells analytics: never a name, an address, or a message. */
export type DesktopCloudConnectReport =
    | {
          readonly kind: "signInCompleted";
          readonly surface: DesktopCloudConnectSurface;
          /** Whether the servers listed right after were none; absent when that list did not answer. */
          readonly newAccount?: boolean;
          readonly provider?: CloudConnectSignInMethod;
      }
    | {
          readonly kind: "signInFailed";
          readonly code: string;
          readonly provider?: CloudConnectSignInMethod;
      }
    | {
          readonly kind: "serverCreated";
          readonly result:
              | { readonly ok: true; readonly connectionId: string }
              | { readonly ok: false; readonly code: string };
          readonly durationMs: number;
      }
    | { readonly kind: "serverJoined"; readonly connectionId: string };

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
}

/**
 * A bundled asset's bytes. The bundler inlines a small one as a `data:` URL,
 * which the window's content policy keeps `fetch` from reading, so that one is
 * decoded here.
 */
async function assetRead(url: string): Promise<Blob | undefined> {
    const inlined = /^data:([^;,]+);base64,(.*)$/.exec(url);
    if (inlined)
        return new Blob([Uint8Array.from(atob(inlined[2]), (c) => c.charCodeAt(0))], {
            type: inlined[1],
        });
    const response = await fetch(url);
    return response.ok ? response.blob() : undefined;
}

const LOGO_PRESSES = 10;
const LOGO_WINDOW_MS = 4000;
const RESEND_COOLDOWN_MS = 60_000;
const COUNTDOWN_TICK_MS = 250;
/** How long typing pauses before a new server name is judged. */
const AVAILABILITY_DELAY_MS = 800;
/** How often a reservation on show asks again whether it lets its member in. */
const WAITLIST_POLL_MS = 5_000;
/**
 * How long each of the flow's effects may take. Past it the flow is told
 * `failed`, and whatever the shell answers later changes nothing.
 */
const LIMIT_MS: Record<Extract<HappyCloudFlowEffect, { ticket: number }>["type"], number> = {
    load: 20_000,
    create: 30_000,
    ask: 45_000,
    enter: 30_000,
    keep: 10_000,
};
/** How long the account's word may trail its list before the list goes on without it. */
const HOME_ACCOUNT_MS = 3_000;
/** How long a server signed in from a phone may take to show as signed in here. */
const DEVICE_SESSION_MS = 10_000;

const UNREACHABLE = "Happy Cloud isn't reachable right now.";
const unreachable = { message: UNREACHABLE } as const;
const CREATE_FAILED = "The server couldn't be created.";
const SIGN_IN_FAILED = "Signing in didn't work.";
const SIGN_IN_REQUIRED = "sign_in_required";

/** What an effect answered, with the shell's words where it failed; `taken` runs once the step took it. */
interface Answer {
    readonly result: HappyCloudFlowResult;
    readonly words?: string;
    readonly taken?: () => void;
}
const FAILED = { type: "failed" } as const;
const EXPIRED = { type: "expired" } as const;
const failed = (words?: string): Answer => ({ result: FAILED, ...(words ? { words } : {}) });
/** A refusal from the shell: an ended session is `expired`, anything else `failed`. */
const refused = (answer: { readonly code: string; readonly message: string }): Answer =>
    answer.code === SIGN_IN_REQUIRED ? { result: EXPIRED } : failed(answer.message);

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
    /** The label kept of the last sign-in, for the welcome. */
    readonly memory?: DesktopCloudSignInMemory;
    /** Decodes and crops the picture the create step is given. */
    readonly photoCodec?: HappyAgentProfilePhotoCodec;
    /** The placeholder still a seed picks, given to a new server without a chosen picture. */
    readonly placeholderStillUrl?: (seed: string) => string;
    /** Whether a server, by its connection ID, is already in this app. */
    readonly inApp?: (connectionId: string) => boolean;
    /** The shell's word on each server's own sign-in. Absent, no server is signed in. */
    readonly sessions?: Pick<ServerSessionsStore, "get" | "subscribe">;
    readonly report?: (report: DesktopCloudConnectReport) => void;
    /** Whether this app has no account yet, read as the start page opens the screen. */
    readonly firstLaunch?: () => boolean;
    readonly now?: () => number;
}): DesktopCloudConnectStore {
    const now = input.now ?? Date.now;
    const { cloud, bridge, memory } = input;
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
    let opened: DesktopCloudConnectSurface = "add_account";
    let surface: DesktopCloudConnectSurface = opened;
    let accountSeen = false;
    let said: string | undefined;
    let form: NameForm | undefined;
    let made:
        | { readonly server: string; readonly seed: string; picture?: HappyAgentAvatarImage }
        | undefined;
    let drawnAs: "form" | "row" | "reservation" | "device" = "row";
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

    // The sign-in itself: its step while the flow is signed out, absent on
    // the welcome; the provider chosen; the browser's attempt; the request on
    // its way, whose answer alone counts.
    let signInView: SignInView | undefined;
    let provider: Exclude<CloudConnectSignInMethod, "email"> | undefined;
    let attemptId: string | undefined;
    let logoPresses: number[] = [];
    let signInWork: object | undefined;
    // Signing in from a phone: whether the welcome offers it (wherever the
    // shell can); whether its steps are on screen; and the account and server it
    // signed in to, drawn while that server is entered.
    const deviceStore = cloud.deviceSignIn
        ? happyCloudDeviceSignInStoreCreate({
              host: cloud.deviceSignIn,
              onSignedIn: (connectionId) => deviceSignedIn(connectionId),
          })
        : undefined;
    let deviceOffered = false;
    let device = false;
    // The first launch's own code, on its card before any flow is open: the
    // same sign-in, handed to the flow once the phone has approved it.
    let welcomeAttached = false;
    let welcomeShown = false;
    let welcomeState: DesktopWelcomeCode | undefined;
    let welcomeRetryTimer: ReturnType<typeof setTimeout> | undefined;
    let welcomeRetryDelay = WELCOME_RETRY_FIRST_MS;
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
            ...(deviceOffered ? { deviceSignIn: true as const } : {}),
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
            ...(input.inApp?.(happyCloudConnectionId(server.name)) ? { inApp: true as const } : {}),
            ...(server.image
                ? { image: { thumbhash: server.image.thumbhash, ...(url ? { url } : {}) } }
                : {}),
        };
    };
    const listView = (home: HappyCloudFlowHome, joining?: string): CloudConnectView => ({
        kind: "servers",
        servers: { status: "ready", servers: home.servers.map(serverView) },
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

    /**
     * Whether a phone's verified approval signs in by itself: only for a
     * server this app does not already hold, so a session held here is never
     * replaced without the person's yes. Where that cannot be told, it asks.
     */
    const deviceSignsInItself = (serverName: string): boolean =>
        input.inApp !== undefined && !input.inApp(happyCloudConnectionId(serverName));
    // The approval already answered by itself, so it is answered once.
    let deviceAnswered: HappyCloudDeviceSignInState | undefined;

    /** Signing in from a phone, as its steps draw it. */
    const deviceView = (state: HappyCloudDeviceSignInState): CloudConnectView => {
        switch (state.kind) {
            case "idle":
            case "starting":
                return { kind: "deviceCode" };
            case "waiting":
                return { kind: "deviceCode", code: { link: state.link, emoji: state.emoji } };
            case "claimed":
                return { kind: "deviceClaimed", emoji: state.emoji };
            case "answered":
                return {
                    kind: "deviceConfirm",
                    accountLabel: state.accountLabel,
                    serverName: state.serverName,
                    ...(deviceSignsInItself(state.serverName) ? { busy: true as const } : {}),
                };
            case "redeeming":
                return {
                    kind: "deviceConfirm",
                    accountLabel: state.accountLabel,
                    serverName: state.serverName,
                    busy: true,
                };
            case "signedIn":
                return deviceAccount
                    ? { kind: "deviceConfirm", ...deviceAccount, busy: true }
                    : { kind: "deviceCode" };
            case "expired":
                return { kind: "deviceEnded", reason: "expired" };
            case "cancelled":
                return { kind: "deviceEnded", reason: "cancelled" };
            case "failed":
                return { kind: "deviceEnded", reason: "failed", message: state.message };
        }
    };
    /** The server signed in to from a phone, being entered: its confirmation, busy. */
    const deviceEntering = (): CloudConnectView | undefined =>
        drawnAs === "device" && deviceAccount
            ? { kind: "deviceConfirm", ...deviceAccount, busy: true }
            : undefined;

    /** `flow.screen` as this window draws it. */
    const project = (screen: HappyCloudFlowScreen): CloudConnectView | undefined => {
        switch (screen.kind) {
            case "closed":
            case "entered":
                return undefined;
            case "signedOut":
                if (device && deviceStore) return deviceView(deviceStore.get());
                return signInView ?? welcome();
            case "loading":
                return { kind: "servers", servers: { status: "loading" } };
            case "loadFailed":
                return {
                    kind: "servers",
                    servers: { status: "error", message: said ?? UNREACHABLE },
                };
            case "list":
                return listView(screen.home);
            case "naming":
            case "creating":
                return formView(screen.home, screen.kind === "creating");
            // Connecting is drawn where the person pressed; You're on the
            // waitlist shows only once its sign-in is saved.
            case "connecting":
            case "entering":
            case "keeping":
                if (deviceEntering()) return deviceEntering();
                if (screen.home === undefined || drawnAs === "reservation")
                    return reservationView(screen.home, screen.server);
                if (drawnAs === "form" && form) return formView(screen.home, true, screen.server);
                return listView(screen.home, screen.server);
            case "failed":
                return { kind: "failed", message: said ?? UNREACHABLE };
            case "reserved":
                if (screen.asking !== undefined && deviceEntering()) return deviceEntering();
                return reservationView(screen.home, screen.server);
            case "banned":
                return { kind: "banned" };
        }
    };

    const publish = (): void => {
        if (quiet) return;
        const next = project(flow.screen);
        view = next && fromStart ? { ...next, start: true } : next;
        // Back on the start page with its card still there: a fresh code on it.
        if (welcomeAttached && !welcomeShown && !device && flow.screen.kind === "closed")
            queueMicrotask(welcomeShow);
        for (const listener of listeners) listener();
        if (flow.screen.kind !== "list") return;
        for (const server of flow.screen.home.servers.map((name) => known.get(name))) {
            if (!server?.image || images.has(server.id)) continue;
            images.set(server.id, "");
            void cloud
                .imageRead(server.id)
                .catch(() => undefined)
                .then((url) => {
                    if (url === undefined || images.get(server.id) !== "") return;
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
        const account = (cloud.accountRead?.() ?? Promise.resolve(undefined)).catch(
            () => undefined,
        );
        const listed = await cloud.serversList();
        if (!listed.ok) return refused(listed);
        const read = await Promise.race([
            account,
            new Promise<undefined>((resolve) =>
                setTimeout(resolve, Math.max(0, began + HOME_ACCOUNT_MS - now())),
            ),
        ]);
        const about: DesktopHappyCloudAccount | undefined = read?.ok ? read.value : undefined;
        for (const server of listed.value) known.set(server.name, server);
        return {
            result: {
                type: "home",
                home: {
                    waitlist: about?.serverWaitlist === true,
                    servers: listed.value.map((server) => server.name),
                    ...(about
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
     * `create`. The shell reports a repeat's `200` as a failure, and a
     * create's answer may be lost: a failure that is not a refusal is looked
     * for in the account's list once.
     */
    const serverMake = async (name: string): Promise<Answer> => {
        await signedOut;
        const startedAt = now();
        let answer = await cloud
            .serverCreate(name)
            .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }));
        if (!answer.ok && createProblem(answer.code) === "failed") {
            const listed = await cloud.serversList().catch(() => undefined);
            const found = listed?.ok ? listed.value.find((s) => s.name === name) : undefined;
            if (found) answer = { ok: true, value: found };
        }
        report({
            kind: "serverCreated",
            result: answer.ok
                ? { ok: true, connectionId: happyCloudConnectionId(answer.value.name) }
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
            ? failed(answer.message)
            : { result: { type: "rejected", problem }, words: answer.message };
    };

    /** The shell's word on a server's own sign-in; `restoring` until it has first answered. */
    const sessionOf = (connectionId: string): "signedIn" | "restoring" | "signedOut" => {
        const read = input.sessions?.get();
        if (read && !read.loaded) return "restoring";
        return read?.sessions.get(connectionId)?.state ?? "signedOut";
    };

    /**
     * `ask`: a token for the server, unless the app is signed in to it
     * already, then the server's own answer. `kept`: a kept server's own
     * screen, which no account is under. Its ended sign-in never asks the
     * account for a token nor signs anybody out: the server is shown as
     * itself, with its "Sign in again".
     */
    const serverAsk = async (server: string, ticket: number, kept: boolean): Promise<Answer> => {
        if (!happyCloudServerNameValid(server)) return failed();
        let pass = happyCloudConnectionId(server);
        const state = sessionOf(pass);
        if (state === "restoring")
            return failed("Happy is still signing in to this server. Try again.");
        if (state === "signedOut" && kept)
            return {
                ...failed("Your sign-in to this server ended."),
                taken: () => {
                    if (!input.servers.signInShow) return;
                    send({ type: "dismissed" });
                    input.servers.signInShow(pass);
                },
            };
        if (state === "signedOut") {
            const listed = known.get(server);
            if (!listed) return failed("Sign in to Happy Cloud to open this server.");
            await signedOut;
            if (!live(ticket)) return failed();
            if (input.inApp?.(pass) !== true) fresh.add(server);
            const added = await cloud.serverConnect(listed.id);
            if (!added.ok) return refused(added);
            pass = added.value;
        }
        if (!live(ticket)) return failed();
        const asked = await input.servers.ask(pass);
        if (!asked.ok) return failed(asked.message);
        if (asked.access === undefined) return failed(UNREACHABLE);
        return { result: { type: "admitted", access: asked.access, pass } };
    };

    /**
     * The picture a server the form made is given: the one chosen, else the
     * form's placeholder. Taken once, so a server kept and later let in keeps it.
     */
    const madePicture = async (
        server: string,
    ): Promise<{ readonly picture?: HappyAgentAvatarImage } | undefined> => {
        const here = made?.server === server ? made : undefined;
        if (!here) return undefined;
        const { placeholderStillUrl } = input;
        if (!here.picture && picture)
            here.picture = await (async () => {
                const chosen = await picture.pictureTake();
                if (chosen || !placeholderStillUrl) return chosen;
                const still = await assetRead(placeholderStillUrl(here.seed));
                return still ? happyAgentProfilePhotoRead(still) : undefined;
            })().catch(() => undefined);
        return here.picture ? { picture: here.picture } : {};
    };

    /** `keep` and `enter`: the pass of the answer that let the account in, and no second token. */
    const serverLand = async (
        effect: Extract<HappyCloudFlowEffect, { type: "keep" | "enter" }>,
    ): Promise<Answer> => {
        const created = await madePicture(effect.server);
        if (!live(effect.ticket)) return failed();
        const done = await input.servers[effect.type](effect.pass, created);
        if (!done.ok) return failed(done.message);
        if (effect.type === "keep") joinedReport(effect.server);
        return { result: { type: "ready" } };
    };

    /** A server new to this app, joined from its row rather than made here, is told once. */
    const joinedReport = (server: string): void => {
        if (fresh.delete(server) && made?.server !== server)
            report({ kind: "serverJoined", connectionId: happyCloudConnectionId(server) });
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
            send({ type: "answer", ticket, result: answered.result }, answered);
        };
        const timer = setTimeout(
            () => answer(failed("Happy Cloud didn't answer in time. Try again.")),
            limitMs,
        );
        void Promise.resolve()
            .then(work)
            .then(answer, () => answer(failed(UNREACHABLE)));
    };

    const run = (effect: HappyCloudFlowEffect): void => {
        switch (effect.type) {
            case "load":
                return ticketed(effect.ticket, LIMIT_MS.load, homeLoad);
            case "create":
                return ticketed(effect.ticket, LIMIT_MS.create, () => serverMake(effect.name));
            case "ask": {
                const screen = flow.screen;
                const kept = "home" in screen && screen.home === undefined;
                return ticketed(effect.ticket, LIMIT_MS.ask, () =>
                    serverAsk(effect.server, effect.ticket, kept),
                );
            }
            case "enter":
            case "keep":
                return ticketed(effect.ticket, LIMIT_MS[effect.type], () => serverLand(effect));
            case "open": {
                const joined = fresh.has(effect.server) || made?.server === effect.server;
                joinedReport(effect.server);
                return input.servers.open(happyCloudConnectionId(effect.server), joined);
            }
            case "signOut": {
                made = undefined;
                known.clear();
                images.clear();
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
        signInWork = undefined;
        signInView = undefined;
        if (device) {
            device = false;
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
            (words === undefined || words === UNREACHABLE || words === CREATE_FAILED)
        )
            return `Couldn’t join the waitlist, so @${name} isn’t reserved yet. Try again.`;
        return words ?? (problem === "taken" ? "That name is taken." : CREATE_FAILED);
    };

    /** What is kept beside the flow follows the screen it reached. */
    const arrive = (
        before: HappyCloudFlowScreen,
        after: HappyCloudFlowScreen,
        expired: boolean,
        words: string | undefined,
    ): void => {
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
            if (form) made = { server: after.server, seed: form.placeholderSeed };
        } else if (after.kind === "connecting" && before.kind === "list") drawnAs = "row";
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
        flow = next;
        const words = taken ? answer?.words : undefined;
        const result = taken && event.type === "answer" ? event.result : undefined;
        if (taken) said = words;
        const fromSignIn =
            event.type === "answer" && signInLoad?.ticket === event.ticket ? signInLoad : undefined;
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
            signInView = { kind: "failed", message: SIGN_IN_FAILED };
        for (const effect of effects) run(effect);
        if (next.screen.kind === "closed" || next.screen.kind === "entered") {
            if (!quiet) deviceAccount = undefined;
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

    /** The account's session began: the flow reads its servers, and the sign-in is told then. */
    const signedIn = (method?: CloudConnectSignInMethod): void => {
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

    /** Signing in did not go through: why, told to analytics, with Try again. */
    const signInFailed = (
        answer: { readonly code?: string; readonly message: string },
        provider?: CloudConnectSignInMethod,
    ): void => {
        report({
            kind: "signInFailed",
            code: answer.code ?? "unreachable",
            ...(provider ? { provider } : {}),
        });
    };

    /** Signs in through the browser, the way chosen on the welcome or else the way last used. */
    const browserSignIn = (): void => {
        const live = workBegin();
        signInSet({ kind: "signingIn" });
        void (async () => {
            const { serverSignInBegin, serverSignInFinish } = bridge;
            if (!serverSignInBegin || !serverSignInFinish) throw new Error(UNREACHABLE);
            await signedOut;
            if (!live()) return;
            const remembered = memory?.get()?.method;
            const way = provider ?? (remembered === "email" ? undefined : remembered);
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
                signInFailed(finished, way);
                signInSet({ kind: "failed", message: finished.message });
                return;
            }
            signedIn(way);
        })().catch(() => {
            if (live()) signInSet({ kind: "failed", message: UNREACHABLE });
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
        answer: { readonly message: string; readonly retryAfter?: number },
    ): void => {
        if (answer.retryAfter !== undefined)
            waiting = { until: now() + answer.retryAfter * 1000, message: answer.message };
        emailSet({ ...next, error: answer.message });
    };
    /** Sends a code; `resend` stays on the code step either way. */
    const emailCodeRequest = (email: string, from: EmailView, resend: boolean): void => {
        if (!emailSignIn) return;
        const live = workBegin();
        emailSet(
            from.kind === "emailCode"
                ? { ...from, resending: true, resent: undefined, error: undefined }
                : { ...from, busy: true, error: undefined },
        );
        void emailSignIn
            .start(email)
            .catch(() => ({ ok: false as const, ...unreachable }))
            .then((answer) => {
                const shown = signInView;
                if (!live() || (shown?.kind !== "email" && shown?.kind !== "emailCode")) return;
                const settled: EmailView =
                    shown.kind === "emailCode"
                        ? { ...shown, resending: undefined }
                        : { ...shown, busy: undefined };
                if (!answer.ok) {
                    // A refused resend leaves the code already sent standing.
                    if (!resend) signInFailed(answer, "email");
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
        const signedInSurface = surface;
        if (server === undefined) return;
        report({ kind: "signInCompleted", surface: signedInSurface });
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
    const welcomeRetryStop = (): void => {
        clearTimeout(welcomeRetryTimer);
        welcomeRetryTimer = undefined;
    };
    /** The card's code as the sign-in stands: renewed by itself when it ran out or was called off. */
    const welcomeFollow = (state: HappyCloudDeviceSignInState): void => {
        switch (state.kind) {
            case "idle":
            case "starting":
                welcomeState = { kind: "loading" };
                break;
            case "waiting":
                welcomeRetryDelay = WELCOME_RETRY_FIRST_MS;
                welcomeState = { kind: "code", link: state.link };
                break;
            case "claimed":
                welcomeState = { kind: "claimed", emoji: state.emoji };
                break;
            case "expired":
            case "cancelled":
                // Nobody finished with it: a fresh one in its place, once the
                // sign-in has let this one go.
                welcomeState = { kind: "loading" };
                queueMicrotask(() => {
                    const now = deviceStore?.get().kind;
                    if (welcomeShown && (now === "expired" || now === "cancelled"))
                        deviceStore?.codeShow();
                });
                break;
            case "failed": {
                welcomeState = { kind: "offline", message: state.message };
                welcomeRetryStop();
                const delay = welcomeRetryDelay;
                welcomeRetryDelay = Math.min(delay * 2, WELCOME_RETRY_LONGEST_MS);
                welcomeRetryTimer = setTimeout(() => {
                    welcomeRetryTimer = undefined;
                    if (welcomeShown) deviceStore?.codeShow();
                }, delay);
                break;
            }
            default:
                break;
        }
        publish();
    };
    const welcomeShow = (): void => {
        if (!deviceStore || welcomeShown || device) return;
        if (flow.screen.kind !== "closed" && flow.screen.kind !== "entered") return;
        welcomeShown = true;
        welcomeRetryDelay = WELCOME_RETRY_FIRST_MS;
        welcomeState = { kind: "loading" };
        deviceStore.codeShow();
        publish();
    };
    const welcomeHide = (): void => {
        if (!welcomeShown) return;
        welcomeShown = false;
        welcomeState = undefined;
        welcomeRetryStop();
        deviceStore?.signInCancel();
        publish();
    };
    deviceStore?.subscribe(() => {
        const state = deviceStore.get();
        if (welcomeShown) {
            if (
                state.kind !== "answered" &&
                state.kind !== "redeeming" &&
                state.kind !== "signedIn"
            )
                return welcomeFollow(state);
            // Approved, its grant checked: signing in goes on in the flow,
            // over the start page, through the same steps as its own code.
            welcomeShown = false;
            welcomeState = undefined;
            welcomeRetryStop();
            // Straight to the phone's sign-in, whatever account this window holds.
            flowOpen(true, { type: "opened", account: false }, true);
            signInWork = undefined;
            signInView = undefined;
            device = true;
        }
        if (state.kind === "answered" || state.kind === "redeeming")
            deviceAccount = { accountLabel: state.accountLabel, serverName: state.serverName };
        // The person asked for this sign-in from the welcome and the phone
        // approved it, its grant checked: it goes on through the same redeem.
        if (
            device &&
            state.kind === "answered" &&
            deviceAnswered !== state &&
            deviceSignsInItself(state.serverName)
        ) {
            deviceAnswered = state;
            deviceStore.signInConfirm();
        }
        if (device) publish();
    });

    /** The flow comes on screen, unless it is there already. */
    const flowOpen = (inPlace: boolean, event: HappyCloudFlowEvent, first = false): void => {
        if (flow.screen.kind !== "closed" && flow.screen.kind !== "entered") return;
        // Choosing another way calls off the start page's own code.
        welcomeHide();
        drawnAs = "row";
        // From the start page, whose card already offers its code, the
        // welcome does not offer it again.
        deviceOffered = deviceStore !== undefined && !inPlace;
        fromStart = inPlace;
        opened = first && (input.firstLaunch?.() ?? true) ? "first_launch" : "add_account";
        surface = opened;
        accountSeen = false;
        send(event);
    };
    // Whether the shell still holds the account's session is the shell's to
    // say: the list is asked, and a session that ended answers so.
    const OPENED = { type: "opened", account: true } as const;

    return {
        ...(picture ? { picture } : {}),
        get: () => view,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        surface: () => surface,
        connectOpen: () => flowOpen(false, OPENED),
        welcomeConnectOpen: () => flowOpen(true, OPENED, true),
        waitlistShow: (server) => flowOpen(false, { type: "openedKept", server }),
        connectCancel: () => void send({ type: "dismissed" }),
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
        serversRefresh: () => void send({ type: "tick" }),
        serversShow() {
            if (flow.screen.kind === "closed" || flow.screen.kind === "entered")
                flowOpen(false, OPENED);
            else send({ type: "tick" });
        },
        createOpen: () => void send({ type: "createTapped" }),
        back() {
            // The sign-in's own steps lead back to each other, and to the
            // welcome: from the code to the email, still typed in.
            const signedOut = flow.screen.kind === "signedOut";
            // From a phone's steps back to the welcome.
            if (signedOut && device) {
                signInReset();
                return publish();
            }
            const shown = signedOut ? signInView : undefined;
            if (shown?.kind === "emailCode") {
                if (shown.busy) return;
                signInWork = undefined;
                return emailSet({ kind: "email", email: shown.email });
            }
            if (shown && shown.kind !== "welcome") {
                if (shown.kind === "email" && shown.busy) return;
                signInReset();
                return publish();
            }
            send({ type: "back" });
        },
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
                    .availability(name)
                    .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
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
                            ...(answer.ok || reserving ? {} : { error: answer.message }),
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
            // The password leaves this store with the request and is not kept.
            signInSet(welcome({ login, password: "", busy: true }));
            void Promise.resolve(signedOut)
                .then(() => cloud.passwordSignIn(login.trim(), password))
                .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
                .then((answer) => {
                    if (!live()) return;
                    if (answer.ok) return signedIn();
                    signInFailed(answer);
                    signInSet(welcome({ login, password: "", error: answer.message }));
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
                .catch(() => ({ ok: false as const, ...unreachable }))
                .then((answer) => {
                    const shown = signInView;
                    if (!live() || shown?.kind !== "emailCode") return;
                    if (answer.ok) return signedIn("email");
                    signInFailed(answer, "email");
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
            signInWork = undefined;
            emailSet({ kind: "email", email: signInView.email });
        },
        deviceSignInOpen() {
            if (!deviceStore || view?.kind !== "welcome" || !view.deviceSignIn) return;
            if (view.testSignIn?.busy) return;
            signInWork = undefined;
            signInView = undefined;
            device = true;
            deviceStore.codeShow();
            publish();
        },
        deviceSignInConfirm() {
            if (device) deviceStore?.signInConfirm();
        },
        deviceCodeRenew() {
            if (device && view?.kind === "deviceEnded") deviceStore?.codeShow();
        },
        welcomeCode: () => (deviceStore ? (welcomeState ?? WELCOME_LOADING) : undefined),
        welcomeCodeAttach(element) {
            if (!element) {
                welcomeAttached = false;
                welcomeHide();
                return undefined;
            }
            welcomeAttached = true;
            welcomeShow();
            return () => {
                welcomeAttached = false;
                welcomeHide();
            };
        },
        welcomeCodeRetry() {
            if (!welcomeShown || welcomeState?.kind !== "offline") return;
            welcomeRetryStop();
            deviceStore?.codeShow();
        },
    };
}
