import {
    happyAgentPicturePickStoreCreate,
    happyAgentProfilePhotoRead,
    happyCloudFlowStart,
    happyCloudFlowStep,
    happyCloudFlowWaits,
    type HappyAgentAvatarImage,
    type HappyAgentPicturePickStore,
    type HappyAgentProfilePhotoCodec,
    type HappyCloudFlow,
    type HappyCloudFlowEffect,
    type HappyCloudFlowEvent,
    type HappyCloudFlowHome,
    type HappyCloudFlowProblem,
    type HappyCloudFlowResult,
    type HappyCloudFlowScreen,
    type ServerAccess,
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
    happyCloudServerNameValid,
    type HappyCloudServer,
} from "../shared/happyCloud";

export interface DesktopCloudConnectStore {
    /** The screen on show, or nothing. */
    get(): CloudConnectView | undefined;
    subscribe(listener: () => void): () => void;
    /** Whose sign-in the screen on show belongs to, as its sign-in reports say it. */
    surface(): DesktopCloudConnectSurface;
    /**
     * The picture chosen on the create step, held here until the server
     * exists and this app is signed in to it. Absent without a way to crop
     * pictures.
     */
    readonly picture?: HappyAgentPicturePickStore;
    /**
     * The sidebar's "+": the account's servers, or Happy Cloud's welcome when
     * the account is not signed in, with a close button.
     */
    connectOpen(): void;
    /**
     * The start page's way to Happy Cloud, in the start page's place: the
     * account's servers, or the welcome's ways to sign in when it is not
     * signed in, whose Back returns to the start page.
     */
    welcomeConnectOpen(): void;
    /**
     * Back from the first step of a server's setup: the account's servers in
     * the step's place, whose Back returns to it. The server and its setup
     * stay as they are; opening it again resumes the setup.
     */
    setupServersOpen(): void;
    /**
     * A waitlisted server picked in the sidebar: its reservation, full
     * window over the app. The server is asked at once, and again every few
     * seconds while the reservation shows, whether it lets its member in; let
     * in, the screen goes onto it. It is not selected behind the screen, so
     * closing it leaves the window where it was.
     */
    waitlistShow(name: string): void;
    /** The close button, Esc and Cancel. */
    connectCancel(): void;
    /**
     * Try again after a failure: connecting to the server once more, or,
     * where signing in failed, signing in the way last chosen.
     */
    connectConfirm(): void;
    /** The welcome's Apple, Google or GitHub: that provider's sign-in in the browser. */
    signInStart(method: Exclude<CloudConnectSignInMethod, "email">): void;
    /** One of the account's servers, from its row's Join or Open. */
    serverPick(id: string): void;
    /** Reads the account's servers again after they could not be read. */
    serversRetry(): void;
    createOpen(): void;
    back(): void;
    createNameUpdate(name: string): void;
    serverCreate(): void;
    /**
     * Time to ask again: the window came back. The account's servers on show
     * are read again, so one whose invite was accepted in the browser
     * appears, and a reservation on show asks its server again.
     */
    serversRefresh(): void;
    /**
     * `happy://cloud/servers`, the browser's hand-back after an invite is
     * accepted: the account's servers read afresh. A screen already open is
     * refreshed where it lists them and otherwise left as it is; an account
     * that is not signed in lands on the welcome.
     */
    serversShow(): void;
    /** A press on the welcome's logo; enough of them in a row reveal test sign-in. */
    logoPress(): void;
    testLoginUpdate(login: string): void;
    testPasswordUpdate(password: string): void;
    /** Signs in to a test account, then lists its servers as after the browser. */
    testSignIn(): void;
    /** The welcome's Continue with email, where the shell can sign in that way. */
    emailOpen(): void;
    emailUpdate(email: string): void;
    /** Has Happy Cloud email a code to the address typed in, then asks for it. */
    emailCodeSend(): void;
    emailCodeUpdate(code: string): void;
    /** Signs in with the emailed code, then lists the servers as after the browser. */
    emailCodeVerify(): void;
    /** Another code to the same address, once the cooldown has passed. */
    emailCodeResend(): void;
    /** From the code back to the address, kept as typed. */
    emailChangeOpen(): void;
}

/**
 * Whose sign-in the screen is: `first_launch` from the start page before this
 * app has any account, `sign_in_again` while the account's ended pass is
 * signed in to again, else `add_account`.
 */
export type DesktopCloudConnectSurface = "first_launch" | "add_account" | "sign_in_again";

/**
 * What the screen tells whoever counts how it is used: never a name, an
 * address, or a message, only the shell's codes. `provider` is the way the
 * account was signed in, where the person chose one; absent for a test
 * account and for the browser's own choice.
 */
export type DesktopCloudConnectReport =
    /**
     * The account's session began, told once. `newAccount` is whether the
     * servers listed right after were none; absent when that list did not
     * answer.
     */
    | {
          readonly kind: "signInCompleted";
          readonly surface: DesktopCloudConnectSurface;
          readonly newAccount?: boolean;
          readonly provider?: CloudConnectSignInMethod;
      }
    /** Signing in failed, with the shell's code; one the person left is the shell's `cancelled`. */
    | {
          readonly kind: "signInFailed";
          readonly code: string;
          readonly provider?: CloudConnectSignInMethod;
      }
    /**
     * Creating a server was answered, `durationMs` after it was asked; a
     * server made is added to this app as `connectionId`.
     */
    | {
          readonly kind: "serverCreated";
          readonly result:
              | { readonly ok: true; readonly connectionId: string }
              | { readonly ok: false; readonly code: string };
          readonly durationMs: number;
      }
    /** One of the account's servers was joined from its row, added to this app as `connectionId`. */
    | { readonly kind: "serverJoined"; readonly connectionId: string };

/**
 * A server's side of the flow's effects, by its connection ID in this app:
 * what the window does once the shell holds the server's sign-in. The flow
 * alone decides which is called and when.
 */
export interface DesktopCloudConnectServers {
    /**
     * `ask`, after the token: lists the server, waits to hear it signed in,
     * and asks it whether it lets its member in. Keeps nothing and opens
     * nothing. `access` is `undefined` when the server could not be asked.
     */
    ask(
        connectionId: string,
    ): Promise<
        | { readonly ok: true; readonly access: ServerAccess | undefined }
        | { readonly ok: false; readonly message: string }
    >;
    /**
     * `keep`: the server is kept in this app as one waiting its turn, at
     * once. `created` marks a server the name form just made.
     */
    keep(connectionId: string, created?: { readonly picture?: HappyAgentAvatarImage }): void;
    /**
     * `enter`: the server, which lets its member in, is connected, and the
     * answer waits until its first screen is ready to draw. `created` marks a
     * server the name form just made, with the picture it is given once its
     * creator's profile is saved. It is not opened.
     */
    enter(
        connectionId: string,
        created?: { readonly picture?: HappyAgentAvatarImage },
    ): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    /** `open`: shows the server, which is in this app and connected. */
    open(connectionId: string): void;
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

/** Presses on the logo, all within the window, that reveal test sign-in. */
const LOGO_PRESSES = 10;
const LOGO_WINDOW_MS = 4000;

/** How long after a code is sent before another can be asked for. */
const RESEND_COOLDOWN_MS = 60_000;
/** How often a reservation on show asks its server again whether it lets its member in. */
const WAITLIST_POLL_MS = 5_000;

/**
 * How long each of the flow's effects may take to answer. Past it the flow is
 * told `failed`, so no screen waits on the network for ever; whatever the
 * shell answers after that changes nothing.
 */
const LOAD_LIMIT_MS = 20_000;
const CREATE_LIMIT_MS = 30_000;
/** A token, the shell's word that it signed in, and the server's own answer. */
const ASK_LIMIT_MS = 45_000;
const ENTER_LIMIT_MS = 30_000;
/**
 * Inside `load`, on a shell that reads the account apart from its servers:
 * how long after the load began the account's word may still hold a list
 * that has already answered. Later than that, the email is unknown and new
 * servers do not start on the waitlist. It never fails a load.
 */
const HOME_ACCOUNT_MS = 3_000;

/** How often the email steps' countdowns are read again. */
const COUNTDOWN_TICK_MS = 250;

const UNREACHABLE = "Happy Cloud isn't reachable right now.";
const TIMED_OUT = "Happy Cloud didn't answer in time. Try again.";
const unreachable = { message: UNREACHABLE } as const;
/** What the shell says when creating a server failed without the service saying why. */
const CREATE_FAILED = "The server couldn't be created.";
const SIGN_IN_FAILED = "Signing in didn't work.";
const SIGN_IN_REQUIRED = "sign_in_required";

/**
 * How long typing pauses before a new server name is judged: its rules and
 * whether it is free are said only once the person stops, not per keystroke.
 */
const AVAILABILITY_DELAY_MS = 800;

/** What one of the flow's effects answered, with the shell's words where it failed. */
interface Answer {
    readonly result: HappyCloudFlowResult;
    readonly words?: string;
}

const FAILED = { type: "failed" } as const;
const EXPIRED = { type: "expired" } as const;

/**
 * Why creating failed, from the shell's code: `taken` and every other refusal
 * are the accounts service's own word; a create nobody answered, or whose
 * answer the shell could not read, failed.
 */
function createProblem(code: string): HappyCloudFlowProblem {
    switch (code) {
        case "taken":
            return "taken";
        case "unreachable":
        case "remote_unavailable":
        case "timed_out":
        case "failed":
            return "failed";
        default:
            return "refused";
    }
}

/** The name form: what is typed into it and what was said of it. The flow holds none of it. */
interface NameForm {
    readonly name: string;
    /** Picked once as the form opens, so typing the name never changes it. */
    readonly placeholderSeed: string;
    readonly availability: CloudConnectAvailability;
    /** Why the last create was not taken on, until the name is typed in again. */
    readonly error?: string;
}

/** The sign-in's own steps, which the flow does not model: they show while it is signed out. */
type SignInView = Extract<
    CloudConnectView,
    { kind: "welcome" | "signingIn" | "email" | "emailCode" | "failed" }
>;

/** Whether the window is on show; a hidden one asks nothing on a timer. */
const windowShown = (): boolean =>
    typeof document === "undefined" || document.visibilityState === "visible";

/**
 * Happy Cloud's connect flow in this window, from the sidebar's "+" to a
 * server opened or held on the waitlist.
 *
 * Where it goes is `happyCloudFlowStep` (happy-desktop-state), the model
 * every Happy client shares, and nothing else. This store is its driver:
 *
 * - It owns the one `HappyCloudFlow`. Every press and every answer from the
 *   shell becomes an event given to `send`; no handler moves a screen itself.
 * - It runs the effects the step returns (`run`). Each one with a ticket is
 *   answered exactly once, within its time limit: a timeout and a promise
 *   that rejects are both `failed` (`ticketed`).
 * - It draws `flow.screen` (`project`). What it keeps beside the flow only
 *   says how a screen is drawn: the name typed into the form, the words of
 *   a failure, pictures. None of it decides where the flow goes.
 * - A waitlisted server is kept, and a server opened, only by the `keep` and
 *   `open` effects. The waitlist setting and the account's email come only
 *   from `load` (`homeLoad`), inside the list they arrived with.
 *
 * Outside the model, around it: the sign-in itself (the welcome's ways, the
 * browser, the emailed code, a test account), which shows while the flow is
 * signed out and ends in `signedIn`; the name check as the person types; and
 * invitations, which have their own store.
 *
 * The shell signs in to the person's account and asks the accounts service
 * on the window's behalf; the window never holds a token.
 */
export function desktopCloudConnectStoreCreate(input: {
    readonly cloud: DesktopHappyCloud;
    readonly bridge: Pick<
        HappyDesktopBridge,
        "serverSignInBegin" | "serverSignInFinish" | "serverSignInCancel"
    >;
    /** A server's side of the flow's effects, once the shell holds its sign-in. */
    readonly servers: DesktopCloudConnectServers;
    /**
     * The label kept of the last sign-in, its email and way, for the
     * welcome. Absent, nothing is remembered.
     */
    readonly memory?: DesktopCloudSignInMemory;
    /** Decodes and crops the picture the create step is given. */
    readonly photoCodec?: HappyAgentProfilePhotoCodec;
    /**
     * The address of the placeholder still a seed picks: what a new server is
     * given when no picture was chosen for it. Absent, it is given none.
     */
    readonly placeholderStillUrl?: (seed: string) => string;
    /** Whether a server, by its connection ID, is already in this app. */
    readonly inApp?: (connectionId: string) => boolean;
    /**
     * Whether this app holds a live sign-in to a server, by its connection
     * ID. Asking such a server needs no new token from the account.
     */
    readonly signedIn?: (connectionId: string) => boolean;
    /** Told what the screen did; nothing waits on it. */
    readonly report?: (report: DesktopCloudConnectReport) => void;
    /**
     * Whether this app has no account yet, read as the start page opens the
     * screen; absent, the start page's is always a first launch.
     */
    readonly firstLaunch?: () => boolean;
    readonly now?: () => number;
}): DesktopCloudConnectStore {
    const now = input.now ?? Date.now;
    let logoPresses: number[] = [];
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
    let flow: HappyCloudFlow = happyCloudFlowStart;
    /** `flow.screen` as it is drawn: what `get` answers until the next `publish`. */
    let view: CloudConnectView | undefined;

    /*
     * Beside the flow: how its screens are drawn. Nothing below is read to
     * decide where the flow goes.
     */
    // Opened in a page's place, the start page's or a setup's first step's,
    // rather than over the app from the sidebar's "+".
    let fromStart = false;
    // Whose sign-in this opening is, and whose the screen on show is: a pass
    // that ended, signed in to again, until the welcome is left.
    let opened: DesktopCloudConnectSurface = "add_account";
    let surface: DesktopCloudConnectSurface = opened;
    // The account was seen signed in since the welcome last showed: its
    // session ending is then a sign-in again.
    let accountSeen = false;
    // The shell's words with the last answer the flow took: why the list
    // could not be read, or connecting did not go through.
    let said: string | undefined;
    let form: NameForm | undefined;
    // The server this opening's name form made, with the form's placeholder.
    let made: { readonly server: string; readonly placeholderSeed: string } | undefined;
    // How the server being connected is drawn while the flow asks and enters:
    // where the person pressed, the name form's button or a row, or its
    // reservation once it has one.
    let drawnAs: "form" | "row" | "reservation" = "row";
    // What the accounts service said of each server it named, by handle.
    const known = new Map<string, HappyCloudServer>();
    // Pictures read for this account, by server ID; a server shows its
    // ThumbHash until its bytes are here.
    const images = new Map<string, string>();
    const imagesAsked = new Set<string>();
    // Servers that were not in this app when the flow first asked them.
    const fresh = new Set<string>();
    // The sign-in just made, whose label is kept once the flow takes the
    // list read with it: the way it went, where that is known.
    let label: { readonly method?: CloudConnectSignInMethod } | undefined;
    // The lists read right after a sign-in, by ticket: each sign-in is told
    // once, whatever its list says and whether or not the flow still waits.
    const signInLoads = new Map<
        number,
        {
            readonly surface: DesktopCloudConnectSurface;
            readonly provider?: CloudConnectSignInMethod;
        }
    >();
    // Leaving the account; whatever asks the accounts service next starts after it.
    let signedOut: Promise<void> | undefined;
    let availabilityTimer: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;

    /*
     * The sign-in itself, which the flow does not model: its step while the
     * flow is signed out, absent on the welcome as it first shows.
     */
    let signInView: SignInView | undefined;
    // The provider chosen on the welcome, which Try again signs in with again.
    let provider: Exclude<CloudConnectSignInMethod, "email"> | undefined;
    // The browser's sign-in on its way, to cancel.
    let attemptId: string | undefined;
    // The sign-in request on its way; an answer to any other changes nothing.
    let signInWork: object | undefined;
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
                ? {
                      image: {
                          thumbhash: server.image.thumbhash,
                          ...(url === undefined ? {} : { url }),
                      },
                  }
                : {}),
        };
    };
    /** Your servers, with who is signed in, as the same answer said both. */
    const listView = (home: HappyCloudFlowHome, joining?: string): CloudConnectView => ({
        kind: "servers",
        servers: { status: "ready", servers: home.servers.map(serverView) },
        ...(joining === undefined ? {} : { joining: serverView(joining).id }),
        ...(home.account ? { account: home.account } : {}),
    });
    /**
     * The name form, the same for the account's first server and for "+":
     * where the list it was read with says new servers start on the
     * waitlist, it reserves the handle; otherwise it is Create your server.
     */
    const formView = (
        home: HappyCloudFlowHome,
        shown: NameForm,
        busy: boolean,
        /** The server the form just made, which the list now has. */
        justMade?: string,
    ): CloudConnectView => ({
        kind: "create",
        name: shown.name,
        placeholderSeed: shown.placeholderSeed,
        availability: shown.availability,
        // Whether the account had a server before this one: the form's words.
        back: home.servers.some((server) => server !== justMade),
        ...(busy ? { busy: true } : {}),
        ...(shown.error === undefined || busy ? {} : { error: shown.error }),
        ...(home.waitlist ? { waitlist: home.account ? { email: home.account.email } : {} } : {}),
    });
    /** A server's reservation: joined, its handle settled. */
    const reservationView = (
        home: HappyCloudFlowHome | undefined,
        server: string,
    ): CloudConnectView => ({
        kind: "create",
        name: server,
        placeholderSeed: server,
        availability: "available",
        back: false,
        waitlist: {
            ...(home?.account ? { email: home.account.email } : {}),
            joined: true,
        },
    });

    /** `flow.screen` as this window draws it. */
    const project = (screen: HappyCloudFlowScreen): CloudConnectView | undefined => {
        switch (screen.kind) {
            case "closed":
            case "entered":
                return undefined;
            case "signedOut":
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
                return form ? formView(screen.home, form, false) : undefined;
            case "creating":
                return form ? formView(screen.home, form, true) : undefined;
            // Connecting is drawn where the person pressed: the name form's
            // button or the row stays busy, and a reservation stays as it is.
            case "connecting":
            case "entering":
                if (screen.home === undefined || drawnAs === "reservation")
                    return reservationView(screen.home, screen.server);
                if (drawnAs === "form" && form)
                    return formView(screen.home, form, true, screen.server);
                return listView(screen.home, screen.server);
            case "failed":
                return { kind: "failed", message: said ?? UNREACHABLE };
            case "reserved":
                return reservationView(screen.home, screen.server);
            case "banned":
                return { kind: "banned" };
        }
    };

    const imagesRead = (): void => {
        const screen = flow.screen;
        if (screen.kind !== "list") return;
        for (const name of screen.home.servers) {
            const server = known.get(name);
            if (!server?.image || images.has(server.id) || imagesAsked.has(server.id)) continue;
            imagesAsked.add(server.id);
            void cloud
                .imageRead(server.id)
                .catch(() => undefined)
                .then((url) => {
                    // Asked for an account since left: its pictures are not kept.
                    if (url === undefined || !imagesAsked.has(server.id)) return;
                    images.set(server.id, url);
                    publish();
                });
        }
    };

    /** Draws the flow as it stands. Every screen opened from the start page keeps the page's place. */
    const publish = (): void => {
        const next = project(flow.screen);
        view = next && fromStart ? { ...next, start: true } : next;
        for (const listener of listeners) listener();
        imagesRead();
    };

    /**
     * The picture a new server is given: the one chosen on the create step,
     * else the placeholder the step showed. Without a way to choose pictures
     * the step showed none, and the server is given none.
     */
    const pictureOf = async (
        placeholderSeed: string,
    ): Promise<HappyAgentAvatarImage | undefined> => {
        if (!picture) return undefined;
        const chosen = await picture.pictureTake();
        if (chosen || !input.placeholderStillUrl) return chosen;
        const still = await assetRead(input.placeholderStillUrl(placeholderSeed));
        return still ? happyAgentProfilePhotoRead(still) : undefined;
    };

    /*
     * The flow's effects, as this window runs them.
     */

    /** Who the account is, on a shell that reads it apart from its servers; never a failure. */
    const accountRead = async (): Promise<DesktopHappyCloudAccount | undefined> => {
        const answer = await cloud.accountRead?.().catch(() => undefined);
        return answer?.ok ? answer.value : undefined;
    };

    /**
     * `load`: one read of the account's home, answered once.
     *
     * THE SEAM for the shell. `GET /v1/servers` says the account's servers,
     * whether its new servers start on the waitlist, and whose they are, in
     * one response. A shell that hands all of it over (`homeRead`) is asked
     * that one thing. A shell from before it could is asked for the servers
     * and the account side by side, here and nowhere else, and the two are
     * put together into the one answer: the list alone decides whether the
     * load failed or the session ended; an account that failed to answer, or
     * is later than `HOME_ACCOUNT_MS`, only leaves the email unknown and the
     * waitlist off. Once every shell has `homeRead`, the second half of this
     * function and `accountRead` above go.
     */
    const homeLoad = async (): Promise<Answer> => {
        await signedOut;
        const refused = (answer: { readonly code: string; readonly message: string }): Answer =>
            answer.code === SIGN_IN_REQUIRED
                ? { result: EXPIRED }
                : { result: FAILED, words: answer.message };
        const home = (
            servers: readonly HappyCloudServer[],
            about: Pick<DesktopHappyCloudAccount, "email" | "name" | "serverWaitlist"> | undefined,
            waitlist: boolean,
        ): Answer => {
            for (const server of servers) known.set(server.name, server);
            return {
                result: {
                    type: "home",
                    home: {
                        waitlist,
                        servers: servers.map((server) => server.name),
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
        if (cloud.homeRead) {
            const answer = await cloud.homeRead();
            if (!answer.ok) return refused(answer);
            const { servers, account, serverWaitlist } = answer.value;
            return home(servers, account, serverWaitlist === true);
        }
        const began = now();
        const account = accountRead();
        const listed = await cloud.serversList();
        if (!listed.ok) return refused(listed);
        const about = await new Promise<DesktopHappyCloudAccount | undefined>((resolve) => {
            const timer = setTimeout(
                () => resolve(undefined),
                Math.max(0, began + HOME_ACCOUNT_MS - now()),
            );
            void account.then((value) => {
                clearTimeout(timer);
                resolve(value);
            });
        });
        return home(listed.value, about, about?.serverWaitlist === true);
    };

    /** `create`: a first create's `201` and a repeat's `200` are the shell's one `ok`. */
    const serverMake = async (name: string): Promise<Answer> => {
        await signedOut;
        const startedAt = now();
        const answer = await cloud
            .serverCreate(name)
            .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }));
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
            ? { result: FAILED, words: answer.message }
            : { result: { type: "rejected", problem }, words: answer.message };
    };

    /**
     * `ask`: a token for the server, then the server's own answer. The pass
     * is the server's connection in this app, whose sign-in the shell holds.
     * A server the app is signed in to already needs no new token, so asking
     * a reservation again never spends the account's session.
     */
    const serverAsk = async (server: string): Promise<Answer> => {
        if (!happyCloudServerNameValid(server)) return { result: FAILED };
        let pass = happyCloudConnectionId(server);
        if (input.inApp?.(pass) !== true) fresh.add(server);
        if (input.signedIn?.(pass) !== true) {
            const listed = known.get(server);
            if (!listed)
                return { result: FAILED, words: "Sign in to Happy Cloud to open this server." };
            await signedOut;
            const added = await cloud.serverConnect(listed.id);
            if (!added.ok)
                return added.code === SIGN_IN_REQUIRED
                    ? { result: EXPIRED }
                    : { result: FAILED, words: added.message };
            pass = added.value;
        }
        const asked = await input.servers.ask(pass);
        if (!asked.ok) return { result: FAILED, words: asked.message };
        if (asked.access === undefined) return { result: FAILED, words: UNREACHABLE };
        return { result: { type: "admitted", access: asked.access, pass } };
    };

    /** `enter`: with the pass of the answer that let the account in, and no second token. */
    const serverEnter = async (server: string, pass: string): Promise<Answer> => {
        const seed = made?.server === server ? made.placeholderSeed : undefined;
        const image = seed === undefined ? undefined : await pictureOf(seed).catch(() => undefined);
        const entered = await input.servers.enter(
            pass,
            seed === undefined ? undefined : image ? { picture: image } : {},
        );
        return entered.ok
            ? { result: { type: "ready" } }
            : { result: FAILED, words: entered.message };
    };

    /** A server new to this app, joined from its row rather than made here, is told once. */
    const joinedReport = (server: string): void => {
        if (fresh.delete(server) && made?.server !== server)
            report({ kind: "serverJoined", connectionId: happyCloudConnectionId(server) });
    };

    /** `signOut`: the account's session ends, and what was read with it goes. */
    const accountSignOut = (): void => {
        label = undefined;
        made = undefined;
        known.clear();
        images.clear();
        imagesAsked.clear();
        fresh.clear();
        // Asked at once. A shell that cannot be asked leaves nothing to wait for.
        let asked: Promise<void>;
        try {
            asked = cloud.accountSignOut();
        } catch {
            asked = Promise.resolve();
        }
        const leaving: Promise<void> = asked
            .catch(() => undefined)
            .finally(() => {
                if (signedOut === leaving) signedOut = undefined;
            });
        signedOut = leaving;
    };

    /**
     * Runs an effect that answers later: exactly one `answer` for its ticket,
     * whatever happens. The shell's answer, `failed` when its promise
     * rejects, or `failed` at the time limit, whichever comes first; anything
     * after that is dropped here.
     */
    const ticketed = (ticket: number, limitMs: number, work: () => Promise<Answer>): void => {
        let waiting = true;
        const answer = (answered: Answer): void => {
            if (!waiting) return;
            waiting = false;
            clearTimeout(timer);
            send({ type: "answer", ticket, result: answered.result }, answered.words);
        };
        const timer = setTimeout(() => answer({ result: FAILED, words: TIMED_OUT }), limitMs);
        void Promise.resolve()
            .then(work)
            .then(answer, () => answer({ result: FAILED, words: UNREACHABLE }));
    };

    const run = (effect: HappyCloudFlowEffect): void => {
        switch (effect.type) {
            case "load":
                ticketed(effect.ticket, LOAD_LIMIT_MS, homeLoad);
                return;
            case "create":
                ticketed(effect.ticket, CREATE_LIMIT_MS, () => serverMake(effect.name));
                return;
            case "ask":
                ticketed(effect.ticket, ASK_LIMIT_MS, () => serverAsk(effect.server));
                return;
            case "enter":
                ticketed(effect.ticket, ENTER_LIMIT_MS, () =>
                    serverEnter(effect.server, effect.pass),
                );
                return;
            case "keep":
                input.servers.keep(effect.pass, made?.server === effect.server ? {} : undefined);
                joinedReport(effect.server);
                return;
            case "open":
                joinedReport(effect.server);
                input.servers.open(happyCloudConnectionId(effect.server));
                return;
            case "signOut":
                accountSignOut();
                return;
            // Off screen is `flow.screen` drawn as nothing; there is nothing else to take down.
            case "close":
                return;
        }
    };

    /** The sign-in's own step ends: its request and its browser are let go. */
    const signInReset = (): void => {
        signInWork = undefined;
        signInView = undefined;
        logoPresses = [];
        countdownStop();
        if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
        attemptId = undefined;
    };

    const formDrop = (): void => {
        if (availabilityTimer) clearTimeout(availabilityTimer);
        availabilityTimer = undefined;
        if (form) picture?.pictureClear();
        form = undefined;
    };

    /** Why a create was not taken on, as the form says it. */
    const problemSaid = (
        problem: HappyCloudFlowProblem,
        name: string,
        waitlist: boolean,
        words: string | undefined,
    ): string => {
        // The waitlist says its own words, unless the accounts service gave
        // one of its own (such as one server per account while waiting).
        if (
            problem === "failed" &&
            waitlist &&
            (words === undefined || words === UNREACHABLE || words === CREATE_FAILED)
        )
            return `Couldn’t join the waitlist, so @${name} isn’t reserved yet. Try again.`;
        return words ?? (problem === "taken" ? "That name is taken." : CREATE_FAILED);
    };

    /**
     * What is kept beside the flow follows the screen it reached: none of it
     * outlives the screens it draws.
     */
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
        switch (after.kind) {
            case "naming":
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
                break;
            case "creating":
            case "connecting":
            case "entering":
            case "failed":
                break;
            default:
                formDrop();
        }
        if (after.kind === "connecting" && before.kind === "creating") {
            drawnAs = "form";
            if (form) made = { server: after.server, placeholderSeed: form.placeholderSeed };
        } else if (after.kind === "connecting" && before.kind === "list") drawnAs = "row";
        else if (after.kind === "reserved") drawnAs = "reservation";
        // A reservation on show asks its server again every few seconds.
        if ((after.kind === "reserved") !== (pollTimer !== undefined)) {
            if (pollTimer !== undefined) clearInterval(pollTimer);
            pollTimer =
                after.kind === "reserved"
                    ? setInterval(() => {
                          if (windowShown()) send({ type: "tick" });
                      }, WAITLIST_POLL_MS)
                    : undefined;
        }
    };

    /** The flow took a list: who the account is was seen, and a sign-in just made is remembered. */
    const homeTaken = (home: HappyCloudFlowHome): void => {
        accountSeen = true;
        if (!label) return;
        memory?.remember({
            ...(home.account ? { email: home.account.email } : {}),
            ...label,
        });
        label = undefined;
    };

    /**
     * The one way the flow moves: `event` is given to the step, what is kept
     * beside the flow follows the screen it reached, the step's effects are
     * run, and the screen is drawn. `words` are the shell's, with an answer.
     */
    const send = (event: HappyCloudFlowEvent, words?: string): readonly HappyCloudFlowEffect[] => {
        const before = flow.screen;
        const taken = event.type === "answer" && happyCloudFlowWaits(before) === event.ticket;
        const [next, effects] = happyCloudFlowStep(flow, event);
        flow = next;
        let signInRefused = false;
        if (event.type === "answer") {
            const signInLoad = signInLoads.get(event.ticket);
            if (signInLoad) {
                signInLoads.delete(event.ticket);
                // An account the list shows on no server is new.
                report({
                    kind: "signInCompleted",
                    surface: signInLoad.surface,
                    ...(event.result.type === "home"
                        ? { newAccount: event.result.home.servers.length === 0 }
                        : {}),
                    ...(signInLoad.provider ? { provider: signInLoad.provider } : {}),
                });
                signInRefused = taken && event.result.type === "expired";
            }
            if (taken) {
                said = words;
                if (event.result.type === "home") homeTaken(event.result.home);
            }
        }
        arrive(
            before,
            next.screen,
            taken && event.type === "answer" && event.result.type === "expired",
            words,
        );
        // A sign-in whose session the accounts service would not take.
        if (signInRefused && next.screen.kind === "signedOut")
            signInView = { kind: "failed", message: SIGN_IN_FAILED };
        for (const effect of effects) run(effect);
        if (next.screen.kind === "closed" || next.screen.kind === "entered") {
            label = undefined;
            made = undefined;
            said = undefined;
            fresh.clear();
            images.clear();
            imagesAsked.clear();
        }
        publish();
        return effects;
    };

    /** Shows a step of the sign-in itself, which only a signed-out flow has. */
    const signInSet = (next: SignInView | undefined): void => {
        if (flow.screen.kind !== "signedOut") return;
        signInView = next;
        publish();
    };

    /**
     * The account's session began: the flow reads its servers. The sign-in's
     * label is kept, and the sign-in told, once that list answers.
     */
    const signedIn = (method?: CloudConnectSignInMethod): void => {
        // This sign-in's, whatever the screen opens as meanwhile.
        const signedInSurface = surface;
        const load = send({ type: "signedIn" }).find((effect) => effect.type === "load");
        if (!load) return;
        label = method ? { method } : {};
        accountSeen = true;
        signInLoads.set(load.ticket, {
            surface: signedInSurface,
            ...(method ? { provider: method } : {}),
        });
    };

    /**
     * Signs the account in through the browser, the way chosen on the welcome
     * or, without one, the way last used.
     */
    const browserSignIn = (): void => {
        const live = workBegin();
        signInSet({ kind: "signingIn" });
        void (async () => {
            const { serverSignInBegin, serverSignInFinish } = bridge;
            if (!serverSignInBegin || !serverSignInFinish) {
                signInSet({ kind: "failed", message: UNREACHABLE });
                return;
            }
            await signedOut;
            if (!live()) return;
            const remembered = memory?.get()?.method;
            const way =
                provider ??
                (remembered === undefined || remembered === "email" ? undefined : remembered);
            const begun = await serverSignInBegin(HAPPY_CLOUD_ACCOUNT_ID, way);
            if (!live()) {
                if (begun.ok) void bridge.serverSignInCancel?.(begun.value.attemptId);
                return;
            }
            if (!begun.ok) {
                report({
                    kind: "signInFailed",
                    code: begun.code,
                    ...(way ? { provider: way } : {}),
                });
                signInSet({ kind: "failed", message: begun.message });
                return;
            }
            attemptId = begun.value.attemptId;
            const finished = await serverSignInFinish(begun.value.attemptId);
            if (attemptId === begun.value.attemptId) attemptId = undefined;
            if (!live()) return;
            if (!finished.ok) {
                report({
                    kind: "signInFailed",
                    code: finished.code,
                    ...(way ? { provider: way } : {}),
                });
                signInSet({ kind: "failed", message: finished.message });
                return;
            }
            signedIn(way);
        })().catch(() => {
            if (live()) signInSet({ kind: "failed", message: UNREACHABLE });
        });
    };

    type EmailView = Extract<CloudConnectView, { kind: "email" | "emailCode" }>;
    // When Resend is offered again, and, after Happy Cloud said there were
    // too many tries, when it takes another and what it said; both read as
    // seconds on the steps.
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
            // The wait is over, and its refusal with it.
            waiting = undefined;
            timed = { ...rest, error: undefined };
        }
        return timed.kind === "emailCode" ? { ...timed, resendIn: secondsUntil(resendAt) } : timed;
    };
    const countdownStop = (): void => {
        if (countdownTimer) clearInterval(countdownTimer);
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
                if (shown?.kind !== "email" && shown?.kind !== "emailCode") {
                    countdownStop();
                    return;
                }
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
                    // Without a first code there is no signing in; a refused
                    // resend leaves the code already sent standing.
                    if (!resend)
                        report({
                            kind: "signInFailed",
                            code: "code" in answer ? answer.code : "unreachable",
                            provider: "email",
                        });
                    emailRefused(settled, answer);
                    return;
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

    /** The flow comes on screen, unless it is there already. */
    const flowOpen = (inPlace: boolean, welcomeOpened: boolean): void => {
        if (flow.screen.kind !== "closed" && flow.screen.kind !== "entered") return;
        fromStart = inPlace;
        opened = welcomeOpened && (input.firstLaunch?.() ?? true) ? "first_launch" : "add_account";
        surface = opened;
        accountSeen = false;
        // Whether the shell still holds the account's session is the shell's
        // to say: the list is asked, and a session that ended answers so.
        send({ type: "opened", account: true });
    };

    return {
        ...(picture ? { picture } : {}),
        get: () => view,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        surface: () => surface,
        connectOpen() {
            flowOpen(false, false);
        },
        setupServersOpen() {
            flowOpen(true, false);
        },
        welcomeConnectOpen() {
            flowOpen(true, true);
        },
        waitlistShow(name) {
            if (flow.screen.kind !== "closed" && flow.screen.kind !== "entered") return;
            fromStart = false;
            opened = "add_account";
            surface = opened;
            accountSeen = false;
            send({ type: "openedKept", server: name });
        },
        connectCancel() {
            send({ type: "dismissed" });
        },
        connectConfirm() {
            if (flow.screen.kind === "signedOut") {
                if (signInView?.kind === "failed") browserSignIn();
                return;
            }
            send({ type: "retry" });
        },
        signInStart(method) {
            if (view?.kind !== "welcome" || view.testSignIn?.busy) return;
            provider = method;
            browserSignIn();
        },
        serverPick(id) {
            const screen = flow.screen;
            if (screen.kind !== "list") return;
            const server = screen.home.servers.find((name) => serverView(name).id === id);
            if (server !== undefined) send({ type: "serverTapped", server });
        },
        serversRetry() {
            send({ type: "retry" });
        },
        serversRefresh() {
            send({ type: "tick" });
        },
        serversShow() {
            if (flow.screen.kind === "closed" || flow.screen.kind === "entered")
                flowOpen(false, false);
            else send({ type: "tick" });
        },
        createOpen() {
            send({ type: "createTapped" });
        },
        back() {
            // The sign-in's own steps lead back to each other, and to the
            // welcome: from the code to the email, still typed in, and from
            // the email, the browser's sign-in or a failure to the welcome.
            if (flow.screen.kind === "signedOut" && signInView) {
                const shown = signInView;
                if (shown.kind === "emailCode") {
                    if (shown.busy) return;
                    signInWork = undefined;
                    emailSet({ kind: "email", email: shown.email });
                    return;
                }
                if (shown.kind === "email" && shown.busy) return;
                if (shown.kind !== "welcome") {
                    signInReset();
                    publish();
                    return;
                }
            }
            // On the list read, the one way back is "Use another account".
            send({ type: flow.screen.kind === "list" ? "anotherAccount" : "back" });
        },
        createNameUpdate(raw) {
            if (flow.screen.kind !== "naming" || !form) return;
            const name = raw.trim().toLowerCase();
            if (availabilityTimer) clearTimeout(availabilityTimer);
            const valid = happyCloudServerNameValid(name);
            const availability: CloudConnectAvailability =
                name !== "" && valid ? "checking" : "idle";
            const { error: _error, ...typed } = form;
            form = { ...typed, name, availability };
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
                const shown = checked();
                if (!shown) return;
                if (!valid) {
                    form = { ...shown, availability: "invalid" };
                    publish();
                    return;
                }
                void cloud
                    .availability(name)
                    .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
                    .then((answer) => {
                        const shown = checked();
                        const screen = flow.screen;
                        if (!shown || screen.kind !== "naming") return;
                        const reserving = screen.home.waitlist;
                        form = {
                            ...shown,
                            availability: !answer.ok
                                ? reserving
                                    ? "unreachable"
                                    : "idle"
                                : answer.value.available
                                  ? "available"
                                  : answer.value.reason,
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
            const request = () => cloud.passwordSignIn(login.trim(), password);
            void (signedOut ? signedOut.then(request) : request())
                .then((answer) => {
                    if (!live()) return;
                    if (!answer.ok) {
                        report({ kind: "signInFailed", code: answer.code });
                        signInSet(welcome({ login, password: "", error: answer.message }));
                        return;
                    }
                    // A test account's way is not one of the welcome's: its email alone.
                    signedIn();
                })
                .catch(() => {
                    if (live()) signInSet(welcome({ login, password: "", error: UNREACHABLE }));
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
            if (email === "") return;
            emailCodeRequest(email, shown, false);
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
            const request = () => emailSignIn.verify(email, code);
            void (signedOut ? signedOut.then(request) : request())
                .catch(() => ({ ok: false as const, ...unreachable }))
                .then((answer) => {
                    const shown = signInView;
                    if (!live() || shown?.kind !== "emailCode") return;
                    if (!answer.ok) {
                        report({
                            kind: "signInFailed",
                            code: "code" in answer ? answer.code : "unreachable",
                            provider: "email",
                        });
                        emailRefused({ ...shown, busy: undefined }, answer);
                        return;
                    }
                    signedIn("email");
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
    };
}
