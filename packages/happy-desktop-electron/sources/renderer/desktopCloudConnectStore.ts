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
    /**
     * Whether something outside the flow, an invitation, is drawn over its
     * screen. While it is, the flow's answers and ticks are held, and they are
     * given to it once its screen is on top again: nothing moves, saves or
     * opens under what the person is looking at.
     */
    coveredUpdate(covered: boolean): void;
    /**
     * The account the shell holds changed outside the flow: an invitation,
     * or a server's sign-in again, signed one in, or an invitation signed the
     * one there out. Whatever the session before said ended is not the new
     * one's. Another account than the flow acts as, or one that cannot be
     * told apart from it, replaces it: every screen with that account's list
     * under it, a server's from that list included, is put up again and
     * reads the servers as whoever is signed in now, and what was held for
     * it is let go; only a kept server's own screen stays. The same account
     * signed in again keeps its screens. Until it is known which, the flow
     * is held as while covered.
     */
    accountChanged(change: "signedIn" | "signedOut"): void;
    /**
     * A server's own sign-in signed the account in, and is about to have the
     * shell issue the server's, which ends that session again. The flow is
     * held from now until `end`, and nothing of the account it showed is
     * live: `read` settles once who signed in is known. The same account
     * again keeps its screens, and what its session before said ended is
     * asked again; another, or one that cannot be read, is followed as any
     * change of account.
     */
    accountExchange(): DesktopCloudAccountExchange;
    /**
     * A server, by connection ID, was signed in to again from its own "Sign
     * in again": a reservation that found its sign-in ended before then asks
     * again rather than giving way.
     */
    serverSignedIn(connectionId: string): void;
    /**
     * Something other than the flow, an invitation, signs this app in to a
     * server, by its connection ID: no ask of the flow's from before, its
     * token on its way or not, may remove that server's connection any more.
     */
    connectionAdopt(connectionId: string): void;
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
     * `keep`: the server is kept in this app as one waiting its turn, with
     * the picture it is given once it lets its member in. `ok` only once its
     * sign-in and its place on the waitlist are stored where a restart finds
     * them. `created` marks a server the name form just made. Every read
     * comes first; the writes are handed to `write`, which runs them once
     * the flow still waits for them with nothing over it, and settles `false`
     * without running them once it does not.
     */
    keep(
        connectionId: string,
        created: { readonly picture?: HappyAgentAvatarImage } | undefined,
        write: (writes: () => void) => Promise<boolean>,
    ): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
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
    /** Stops listing a server whose connection the shell removed. */
    forget(connectionId: string): void;
    /**
     * A server waiting its turn whose own sign-in ended: shown as any server
     * whose sign-in ended, where the person signs in to it again.
     */
    signInShow?(connectionId: string): void;
}

/**
 * The shell's word on a server's own sign-in: `restoring` while one kept from
 * an earlier run is being refreshed, which becomes one of the other two.
 */
export type DesktopCloudServerSession = "signedIn" | "restoring" | "signedOut";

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
 * How often the account's servers on show are read again while the window is
 * shown and focused, so a membership changed elsewhere appears without the
 * window being left and come back to.
 */
const LIST_POLL_MS = 20_000;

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
/** The waitlisted server's sign-in and its place on the waitlist, stored. */
const KEEP_LIMIT_MS = 10_000;
/**
 * Outside the flow: how long the name check, an emailed code being sent or
 * checked, and the end of the account's session may take. Past it, the name
 * check and the email steps say Happy Cloud didn't answer, and whatever waited
 * for the session to end goes on.
 */
const AVAILABILITY_LIMIT_MS = 10_000;
/**
 * How long a server's own sign-in may hold the flow while its token is
 * issued; past this the flow follows the account as another's.
 */
const EXCHANGE_LIMIT_MS = 30_000;
const EMAIL_LIMIT_MS = 30_000;
const SIGN_OUT_LIMIT_MS = 5_000;
/**
 * How long a new sign-in waits for a server's token still being issued. The
 * shell ends the account's session as it issues one, whichever account holds
 * it by then; past this, the sign-in starts anyway.
 */
const CONNECT_SETTLE_MS = 10_000;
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
/** An email step, or the name check, that Happy Cloud didn't answer in time. */
const TIMED_OUT_ANSWER = { ok: false, code: "timed_out", message: TIMED_OUT } as const;
/** What the shell says when creating a server failed without the service saying why. */
const CREATE_FAILED = "The server couldn't be created.";
const SIGN_IN_FAILED = "Signing in didn't work.";
const SERVER_SIGN_IN_ENDED = "Your sign-in to this server ended.";
const SERVER_SIGN_IN_RESTORING = "Happy is still signing in to this server. Try again.";
const SIGN_IN_REQUIRED = "sign_in_required";

/**
 * How long typing pauses before a new server name is judged: its rules and
 * whether it is free are said only once the person stops, not per keystroke.
 */
const AVAILABILITY_DELAY_MS = 800;

/** A server's own sign-in under way through the account, as the flow holds it. */
export interface DesktopCloudAccountExchange {
    /** Settles once who signed in is known, or past its limit. */
    readonly read: Promise<void>;
    /** The server's sign-in was issued, or not: the flow goes on. */
    end(): void;
}

/**
 * What one of the flow's effects answered, with the shell's words where it
 * failed. An answer nobody waits for changes nothing the person can see: what
 * it carries is written by `taken`, only once `step` took it, and `dropped`
 * undoes what its work did on its own when nobody does.
 */
interface Answer {
    readonly result: HappyCloudFlowResult;
    readonly words?: string;
    readonly taken?: () => void;
    readonly dropped?: () => void;
    /** Whether what it found is already out of date: it is asked again instead. */
    readonly stale?: () => boolean;
}

const FAILED = { type: "failed" } as const;
const EXPIRED = { type: "expired" } as const;
const READY = { type: "ready" } as const;

/**
 * Codes with which the accounts service turned a name down. Any other failure
 * may be a create that went through and whose answer was lost, or a repeat
 * the shell could not read.
 */
const CREATE_REFUSALS: ReadonlySet<string> = new Set(["taken", "invalid", "limit"]);

/** `promise`'s value, or `late` once `ms` have passed; a timer only while something waits. */
function within<T>(promise: Promise<T>, ms: number, late: T): Promise<T> {
    return new Promise<T>((resolve) => {
        const timer = setTimeout(() => resolve(late), ms);
        void promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            () => {
                clearTimeout(timer);
                resolve(late);
            },
        );
    });
}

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
/** Whether the window is on show and the one the person is using. */
const windowFocused = (): boolean =>
    typeof document === "undefined" ||
    (document.visibilityState === "visible" && document.hasFocus());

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
 * - An answer nobody waits for changes nothing the person can see: what it
 *   carries (the servers' names and pictures, the email, the remembered
 *   sign-in, what analytics hears) is written only once the step took it.
 *   A server's connection the flow's asks saved is removed again once the
 *   last of them is answered, unless an answer the flow took or an
 *   invitation took it on (`saved`).
 * - A write or a call to the shell made for a ticket comes right after the
 *   check that the flow still waits for it with nothing over it, with no
 *   wait between the two (`wanted`).
 * - While an invitation covers the flow's screen, answers, ticks, the name
 *   check's word and a keep's write are held until the screen is on top
 *   again (`coveredUpdate`). Once the account changed under it, every screen
 *   with a list under it is put up again for the account there now, and
 *   what was held for the old one is let go (`accountChanged`).
 * - `expired` is the session of the account the flow acts as. A kept
 *   server's own screen has none under it, and never asks the account for a
 *   token: its ended sign-in is shown as ended, where the person signs in to
 *   it again, and one still being restored is waited for.
 *
 * Outside the model, around it: the sign-in itself (the welcome's ways, the
 * browser, the emailed code, a test account), which shows while the flow is
 * signed out and ends in `signedIn`; the name check as the person types, which
 * says `sessionEnded` when it finds the session over; and invitations, which
 * have their own store.
 *
 * Around the shell as it is: it ends whichever account's session it holds as
 * it issues a server's token, so a new sign-in waits, briefly, for any token
 * still on its way (`signInQuiet`).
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
    /** Whether a server, by its connection ID, is the one on show: never removed. */
    readonly selected?: (connectionId: string) => boolean;
    /**
     * The shell's word on each server's own sign-in, by connection ID.
     * Asking a server signed in to needs no new token from the account; one
     * still being restored is waited for. Absent, no server is signed in.
     */
    readonly sessions?: Pick<ServerSessionsStore, "get" | "subscribe"> &
        Partial<Pick<ServerSessionsStore, "refresh">>;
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
    // The server this opening's name form made, with the form's placeholder,
    // and, once it is kept waiting its turn, the picture it was kept with:
    // the form is gone by the time it lets its member in.
    let made:
        | {
              readonly server: string;
              readonly placeholderSeed: string;
              readonly picture?: HappyAgentAvatarImage;
          }
        | undefined;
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
    // once, whatever its list says and whether or not the flow still waits,
    // with whether the account is new only from a list the flow took. `again`
    // is the sign-in's step as it was, shown once more with why when the
    // session it began is refused at once.
    const signInLoads = new Map<
        number,
        {
            readonly surface: DesktopCloudConnectSurface;
            readonly provider?: CloudConnectSignInMethod;
            readonly again: SignInView;
        }
    >();
    // Leaving the account; whatever asks the accounts service next starts after it.
    let signedOut: Promise<void> | undefined;
    // The tokens the shell is issuing for servers. Each ends whichever
    // account's session the shell holds when it arrives.
    const connects = new Set<Promise<unknown>>();
    // Which session of the account this window last began or ended: a sign-in,
    // a sign-out, and a token issued each start another. Reads that belong
    // together are of one session or say nothing of it.
    let session = 0;
    // The connections this flow's asks are about to save or saved, by server,
    // for servers that were not in this app: made here, and not yet taken on
    // by an answer the flow took or by an invitation (which delete the
    // record). `asks` counts the asks for it not yet answered; once the last
    // is, the connection is removed, unless the screen on show still uses it,
    // where the next ask decides. Made before the token is asked for, so an
    // invitation that takes the server on meanwhile ends it for good.
    const saved = new Map<string, { asks: number; connectionId?: string }>();
    // The removals of saved connections queued and not yet asked of the
    // shell, by server: one taken on meanwhile is called off.
    const removals = new Map<string, object>();
    let availabilityTimer: ReturnType<typeof setTimeout> | undefined;
    // The name typed last, by edit, and the edit whose check is out.
    let nameEdit = 0;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let polled: HappyCloudFlowScreen["kind"] | undefined;
    // An invitation is drawn over the flow's screen, or whose account an
    // invitation signed in is still being read: answers wait in `held`, a
    // tick in `tickHeld`, the name check's word in `nameHeld`, a change of
    // account in `accountHeld`, and writes in `uncoveredWaits`, until neither
    // is so.
    let covered = false;
    let coverShown = false;
    // The read of who is signed in after a sign-in under the flow, while it
    // is out: each its own, so a read from before a later change of account
    // never decides for it.
    let identityRead: object | undefined;
    // A server's own sign-in signing the account in, until the server's is
    // issued or not: the flow is held as while covered. Each with its place
    // among the changes of account, and whether its account is known to be
    // the one the flow acts as, which nothing later undoes.
    const exchanges = new Map<object, { readonly at: number; same: boolean }>();
    // Each change of account in turn, and the last that replaced the account.
    let changes = 0;
    let replacedAt = 0;
    /** The change of account `at` is another account's, or not known to be the same. */
    const accountReplaced = (at: number): void => {
        accountHeld = true;
        replacedAt = Math.max(replacedAt, at);
    };
    /**
     * Who signed in at the change `at` was read and is the account the flow
     * acts as: every server's sign-in up to it is the same account's too,
     * and the account is not replaced, unless a later change replaced it.
     */
    const accountSame = (at: number): void => {
        for (const verdict of exchanges.values()) if (verdict.at <= at) verdict.same = true;
        if (replacedAt <= at) accountHeld = false;
    };
    // The account the flow acts as, as the list it last took said it.
    let actingAs: string | undefined;
    // How many times each server, by connection ID, was signed in to again
    // from its own "Sign in again": a sign-in found ended before it is not.
    const serverSignIns = new Map<string, number>();
    // The account's sign-ins as of the last call each ticket made to the shell.
    const callSignIns = new Map<number, number>();
    // Each waiting ticket's time limit, which stands still while its work
    // waits for the screen to be on top.
    const limits = new Map<number, { pause(): void; resume(): void }>();
    // How many times the account was signed in since the flow began: a call
    // refused under one session is asked again under the next.
    let signIns = 0;
    const held: { readonly ticket: number; readonly answer: Answer }[] = [];
    let tickHeld = false;
    let nameHeld: (() => void) | undefined;
    let accountHeld = false;
    const uncoveredWaits = new Set<() => void>();
    // While the flow is taken down and put up again for another account, the
    // screen in between is not drawn.
    let hushed = false;

    /*
     * The sign-in itself, which the flow does not model: its step while the
     * flow is signed out, absent on the welcome as it first shows.
     */
    let signInView: SignInView | undefined;
    // The provider chosen on the welcome.
    let provider: Exclude<CloudConnectSignInMethod, "email"> | undefined;
    // The way the browser's sign-in that failed went, which Try again signs in with again.
    let failedWay: Exclude<CloudConnectSignInMethod, "email"> | undefined;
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
            // Its sign-in being saved is still Connecting: You're on the
            // waitlist shows only once it is.
            case "connecting":
            case "entering":
            case "keeping":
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

    /** Whether the account's list is under a screen: a kept server's own is the one that has none. */
    const listUnder = (screen: HappyCloudFlowScreen): boolean =>
        screen.kind === "loading" ||
        screen.kind === "loadFailed" ||
        ("home" in screen && screen.home !== undefined);
    /**
     * Who is signed in is not yet known, and nothing is drawn over the flow:
     * no screen of the account it showed is drawn, and nothing on one can be
     * pressed. They are kept, and come back if it is the same account.
     */
    const accountUnknown = (): boolean =>
        !coverShown &&
        (identityRead !== undefined ||
            [...exchanges.values()].some(({ same }) => !same) ||
            // Another account's, to be followed once nothing holds the flow.
            (accountHeld && exchanges.size > 0)) &&
        listUnder(flow.screen);
    // Whether the screen drawn last was the one for an account not yet known.
    let unknownDrawn = false;

    /** Draws the flow as it stands. Every screen opened from the start page keeps the page's place. */
    const publish = (): void => {
        unknownDrawn = accountUnknown();
        const next: CloudConnectView | undefined = unknownDrawn
            ? { kind: "servers", servers: { status: "loading" }, accountUnknown: true }
            : project(flow.screen);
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

    /** Whatever leaving the account still waits for, for no longer than its limit. */
    const signedOutSettled = (): Promise<void> =>
        signedOut ? within(signedOut, SIGN_OUT_LIMIT_MS, undefined) : Promise.resolve();

    /**
     * Before a sign-in begins a session: the last one's end, and every
     * server's token still being issued, each for no longer than its limit.
     * The shell ends the session it holds as a token arrives, so a token for
     * the account left would otherwise end the one about to begin.
     */
    const signInQuiet = (): Promise<unknown> =>
        Promise.all([
            signedOutSettled(),
            connects.size === 0
                ? undefined
                : within(Promise.allSettled(connects), CONNECT_SETTLE_MS, undefined),
        ]);

    /** Who the account is, on a shell that reads it apart from its servers; never a failure. */
    const accountRead = async (): Promise<DesktopHappyCloudAccount | undefined> => {
        const answer = await cloud.accountRead?.().catch(() => undefined);
        return answer?.ok ? answer.value : undefined;
    };

    /** Whose session the shell holds now, by email; `undefined` when it cannot say. */
    const accountWho = async (): Promise<string | undefined> => {
        if (cloud.accountRead) return accountRead().then((account) => account?.email);
        const answer = await cloud.homeRead?.().catch(() => undefined);
        return answer?.ok ? answer.value.account?.email : undefined;
    };

    /** The servers as they were listed, known by name once the flow takes them. */
    const serversKnown = (servers: readonly HappyCloudServer[]) => (): void => {
        for (const server of servers) known.set(server.name, server);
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
     * load failed or the session ended; an account that failed to answer, is
     * later than `HOME_ACCOUNT_MS`, or may be another session's than the
     * list's, only leaves the email unknown and the waitlist off. Once every
     * shell has `homeRead`, the second half of this function and
     * `accountRead` above go.
     */
    const homeLoad = async (): Promise<Answer> => {
        await signedOutSettled();
        // Read across a sign-in or a sign-out, its halves may be two
        // sessions': it is read again.
        const readIn = session;
        const stale = (): boolean => session !== readIn;
        const refused = (answer: { readonly code: string; readonly message: string }): Answer =>
            answer.code === SIGN_IN_REQUIRED
                ? { result: EXPIRED }
                : { result: FAILED, words: answer.message };
        const home = (
            servers: readonly HappyCloudServer[],
            about: Pick<DesktopHappyCloudAccount, "email" | "name" | "serverWaitlist"> | undefined,
            waitlist: boolean,
        ): Answer => ({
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
            taken: serversKnown(servers),
            stale,
        });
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
        const answered = await within(
            account,
            Math.max(0, began + HOME_ACCOUNT_MS - now()),
            undefined,
        );
        // Both halves must be one session's: an account read across a
        // sign-in or a sign-out may be another's than the list's.
        const about = readIn === session ? answered : undefined;
        return home(listed.value, about, about?.serverWaitlist === true);
    };

    /** A server the name form made, as the flow takes it: known, and told as made. */
    const createdAnswer = (
        server: HappyCloudServer,
        told: (result: { readonly ok: true; readonly connectionId: string }) => void,
    ): Answer => ({
        result: { type: "created", server: server.name },
        taken: () => {
            known.set(server.name, server);
            told({ ok: true, connectionId: happyCloudConnectionId(server.name) });
        },
    });

    /** One read of the account's servers, for the one named `name`; `undefined` when none is. */
    const serverFind = async (name: string): Promise<HappyCloudServer | undefined> => {
        const listed = cloud.homeRead
            ? await cloud
                  .homeRead()
                  .then((answer) =>
                      answer.ok ? { ok: true as const, value: answer.value.servers } : answer,
                  )
            : await cloud.serversList();
        return listed.ok ? listed.value.find((server) => server.name === name) : undefined;
    };

    /**
     * `create`: a first create's `201` is the shell's `ok`. A repeat's `200`,
     * which the shell as it is reports as a failure, and a create whose
     * answer was lost are found in the account's list, read once, inside the
     * same ticket. What is told is what the person saw: only once the flow
     * took the answer (or, at the limit, `ticketed` tells the timeout).
     */
    const serverMake = async (name: string, ticket: number, startedAt: number): Promise<Answer> => {
        await signedOutSettled();
        const sent = await forTicket(ticket, () => cloud.serverCreate(name));
        if (!sent) return { result: FAILED };
        const answer = await sent.made.catch(() => ({
            ok: false as const,
            code: "unreachable",
            ...unreachable,
        }));
        let answeredAt = now();
        const told = (
            result:
                | { readonly ok: true; readonly connectionId: string }
                | { readonly ok: false; readonly code: string },
        ): void => report({ kind: "serverCreated", result, durationMs: answeredAt - startedAt });
        if (answer.ok) return createdAnswer(answer.value, told);
        const failed = { ok: false as const, code: answer.code };
        if (answer.code === SIGN_IN_REQUIRED) return { result: EXPIRED, taken: () => told(failed) };
        if (!CREATE_REFUSALS.has(answer.code)) {
            const found = await serverFind(name).catch(() => undefined);
            // Answered only once the list said whether it was made.
            answeredAt = now();
            if (found) return createdAnswer(found, told);
        }
        const problem = createProblem(answer.code);
        return problem === "failed"
            ? { result: FAILED, words: answer.message, taken: () => told(failed) }
            : {
                  result: { type: "rejected", problem },
                  words: answer.message,
                  taken: () => told(failed),
              };
    };

    /**
     * One of a saved connection's asks is answered, taken or not. Once none
     * is left, the connection is removed again, unless the screen on show
     * still uses it (Try again asks with it, and decides then): nothing
     * took it on. An answer the flow took with it, or an invitation that
     * signed in to the server, deleted the record already; an older ask's
     * late answer then finds none, and undoes nothing a later one did.
     */
    const savedSettle = (server: string, record: { asks: number; connectionId?: string }): void => {
        record.asks -= 1;
        if (saved.get(server) === record) savedRelease(server);
    };

    /**
     * Removes the connection the flow's asks saved for `server`, once none of
     * them is out and the screen on show does not use it: the last ask
     * settling, or the screen that still used it being left, removes it.
     */
    const savedRelease = (server: string): void => {
        const record = saved.get(server);
        if (!record || record.asks > 0) return;
        const screen = flow.screen;
        if ("server" in screen && screen.server === server) return;
        saved.delete(server);
        const { connectionId } = record;
        if (connectionId === undefined) return;
        // Queued, not yet asked: the server opened or taken on meanwhile
        // keeps it, as of the turn the host is asked in, and stays new to
        // this app until it is told as joined.
        const removal = {};
        removals.set(server, removal);
        void Promise.resolve().then(() => {
            if (removals.get(server) !== removal) return;
            removals.delete(server);
            if (input.selected?.(connectionId) === true) return;
            fresh.delete(server);
            // Asked in the same turn as the checks, with nothing between.
            return cloud
                .serverRemove(server)
                .catch(() => undefined)
                .then(() => input.servers.forget(connectionId));
        });
    };

    /**
     * A server waiting its turn whose own sign-in ended: never a session
     * ended, which would sign out an account the server may not be kept by,
     * and never a token asked of whichever account is signed in. Once the
     * flow takes it, the reservation gives way to the server itself, shown
     * as any server whose sign-in ended.
     */
    const keptSignInEnded = (connectionId: string, signedInBefore: number): Answer => {
        // Signed in to again since it was asked: its sign-in has not ended.
        const stale = (): boolean => (serverSignIns.get(connectionId) ?? 0) !== signedInBefore;
        return {
            result: FAILED,
            words: SERVER_SIGN_IN_ENDED,
            stale,
            taken: () =>
                // After the step that took it: its screen is the one given way.
                queueMicrotask(() => {
                    const screen = flow.screen;
                    const { signInShow } = input.servers;
                    if (!signInShow || covered) return;
                    if (screen.kind !== "reserved" && screen.kind !== "failed") return;
                    if (screen.home !== undefined) return;
                    if (happyCloudConnectionId(screen.server) !== connectionId) return;
                    if (stale()) {
                        tick();
                        return;
                    }
                    send({ type: "dismissed" });
                    signInShow(connectionId);
                }),
        };
    };

    /** The shell's word on a server's own sign-in, as this window last read it. */
    const sessionState = (connectionId: string): DesktopCloudServerSession => {
        const known = input.sessions?.get();
        if (!known) return "signedOut";
        // Until the shell first answers, any sign-in it kept may still be restored.
        if (!known.loaded) return "restoring";
        return known.sessions.get(connectionId)?.state ?? "signedOut";
    };

    /**
     * The shell's word on a server's own sign-in, once it is not being
     * restored, or `restoring` still at the ask's limit. Sign-ins never read
     * are asked for, not only waited for. `fresh`: a sign-in said to be
     * signed out is believed only once the shell says so afresh, never from
     * a copy that may be behind a sign-in just made. A read that could not be
     * made is no answer: the store reads again, and that read decides.
     */
    const sessionSettled = (
        connectionId: string,
        fresh: boolean,
    ): Promise<DesktopCloudServerSession> => {
        const { sessions } = input;
        if (!sessions) return Promise.resolve("signedOut");
        const now = sessionState(connectionId);
        const reading =
            sessions.refresh !== undefined &&
            (!sessions.get().loaded || (fresh && now === "signedOut"));
        if (now === "signedIn" || (now === "signedOut" && !reading)) return Promise.resolve(now);
        return new Promise((resolve) => {
            // Whether a read begun since this was asked has answered.
            let read = !reading;
            const done = (answer: DesktopCloudServerSession): void => {
                clearTimeout(timer);
                unsubscribe();
                resolve(answer);
            };
            const timer = setTimeout(
                () => done(read ? sessionState(connectionId) : "restoring"),
                ASK_LIMIT_MS,
            );
            // Every read the store takes from here on began after this was asked.
            const heard = (): void => {
                read = true;
                if (sessionState(connectionId) !== "restoring") done(sessionState(connectionId));
            };
            const unsubscribe = sessions.subscribe(heard);
            // A read that failed is no answer: the store's own retry is.
            if (reading) void sessions.refresh?.().then((answered) => answered && heard());
        });
    };

    /**
     * `ask`: a token for the server, then the server's own answer. The pass
     * is the server's connection in this app, whose sign-in the shell holds.
     * A server the app is signed in to already needs no new token, so asking
     * a reservation again never spends the account's session; one whose
     * sign-in is being restored is waited for. An ask nobody waits for goes
     * no further. `kept`: asked from a kept server's own screen, which no
     * account's session is under.
     */
    const serverAsk = async (server: string, ticket: number, kept: boolean): Promise<Answer> => {
        if (!happyCloudServerNameValid(server)) return { result: FAILED };
        let pass = happyCloudConnectionId(server);
        const signedInBefore = serverSignIns.get(pass) ?? 0;
        // A connection the flow saved and has not settled is this ask's too.
        let record = saved.get(server);
        if (record) record.asks += 1;
        /** The server's own answer, with the pass it is signed in to; `joined`: new to this app. */
        const asked = async (joined: boolean): Promise<Answer> => {
            const asking = await forTicket(ticket, () => input.servers.ask(pass));
            if (!asking) return { result: FAILED };
            const answered = await asking.made.catch(() => ({
                ok: false as const,
                message: UNREACHABLE,
            }));
            if (!answered.ok) return { result: FAILED, words: answered.message };
            if (answered.access === undefined) return { result: FAILED, words: UNREACHABLE };
            return {
                result: { type: "admitted", access: answered.access, pass },
                // The flow goes on with it: nothing removes it any more.
                taken: () => {
                    saved.delete(server);
                    if (joined) fresh.add(server);
                },
            };
        };
        const answer = await (async (): Promise<Answer> => {
            // Kept or open before this ask: its connection is not the flow's
            // to remove. One an earlier ask saved and nothing took is still new.
            // A server this app does not have yet is asked for a token only
            // once the shell's word, read afresh, says so too: another
            // window may have signed in to it meanwhile.
            // A server this opening's name form just made is no other
            // window's yet: what the window has read of it is enough.
            const state = await sessionSettled(
                pass,
                kept || (input.inApp?.(pass) !== true && made?.server !== server),
            );
            let before = input.inApp?.(pass) === true && !saved.has(server);
            if (state === "restoring")
                return {
                    result: FAILED,
                    words: input.inApp?.(pass) === true ? SERVER_SIGN_IN_RESTORING : UNREACHABLE,
                };
            if (state === "signedOut") {
                if (kept) return keptSignInEnded(pass, signedInBefore);
                const listed = known.get(server);
                if (!listed)
                    return { result: FAILED, words: "Sign in to Happy Cloud to open this server." };
                await signedOutSettled();
                const connecting = await forTicket(ticket, () => {
                    // What is known now decides, not what was known as the
                    // wait began: signed in to meanwhile, by another window
                    // or an invitation, it needs no token, and its
                    // connection is not the flow's.
                    if (sessionState(pass) === "signedIn") return undefined;
                    // In this app by another way meanwhile (an invitation,
                    // another window), not by a token of the flow's: its
                    // connection is not the flow's to remove.
                    if (
                        input.inApp?.(pass) === true &&
                        saved.get(server)?.connectionId === undefined
                    )
                        before = true;
                    // Before the token is asked for: what it saves is the
                    // flow's to remove until something takes it on.
                    if (!record) {
                        record = saved.get(server);
                        if (record) record.asks += 1;
                        else if (!before) {
                            record = { asks: 1 };
                            saved.set(server, record);
                        }
                    }
                    const token = cloud.serverConnect(listed.id);
                    connects.add(token);
                    return token;
                });
                if (!connecting) return { result: FAILED };
                const token = connecting.made;
                if (token === undefined) return asked(false);
                const added = await token
                    .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
                    .finally(() => connects.delete(token));
                if (!added.ok)
                    return added.code === SIGN_IN_REQUIRED
                        ? { result: EXPIRED }
                        : { result: FAILED, words: added.message };
                // The shell ended the account's session as it issued the token.
                session += 1;
                pass = added.value;
                if (record && !before) record.connectionId = pass;
                // New to this app: joined once it is kept or opened, by this
                // ask or one that tries again.
                if (!before) fresh.add(server);
            }
            return asked(!before);
        })().catch((): Answer => ({ result: FAILED, words: UNREACHABLE }));
        const settled = (): void => {
            if (record) savedSettle(server, record);
        };
        return {
            ...answer,
            taken: () => {
                answer.taken?.();
                settled();
            },
            dropped: settled,
        };
    };

    /** The picture a server this flow made is given: the one it was kept with, else the form's. */
    const madePicture = async (
        server: string,
    ): Promise<{ readonly picture?: HappyAgentAvatarImage } | undefined> => {
        const here = made?.server === server ? made : undefined;
        if (!here) return undefined;
        const image =
            here.picture ?? (await pictureOf(here.placeholderSeed).catch(() => undefined));
        return image ? { picture: image } : {};
    };

    /**
     * `keep`: the server kept waiting its turn, with the picture it is given
     * once it lets its member in. `ready` only once its sign-in and its place
     * on the waitlist are stored where a restart finds them. Every read comes
     * first; the shell writes only while the flow still waits for it with
     * nothing over it.
     */
    const serverKeep = async (server: string, pass: string, ticket: number): Promise<Answer> => {
        const created = await madePicture(server);
        const keeping = await forTicket(ticket, () =>
            input.servers.keep(pass, created, (write) =>
                forTicket(ticket, () => {
                    write();
                    return true;
                }).then((written) => written !== undefined),
            ),
        );
        if (!keeping) return { result: FAILED };
        const kept = await keeping.made;
        if (!kept.ok) return { result: FAILED, words: kept.message };
        return {
            result: READY,
            taken: () => {
                // The form is gone by the time the server lets its member in.
                if (made?.server === server && created?.picture)
                    made = { ...made, picture: created.picture };
                joinedReport(server);
            },
        };
    };

    /**
     * `enter`: with the pass of the answer that let the account in, and no
     * second token. Connected only while the flow still waits for it with
     * nothing over it.
     */
    const serverEnter = async (server: string, pass: string, ticket: number): Promise<Answer> => {
        const created = await madePicture(server);
        const entering = await forTicket(ticket, () => input.servers.enter(pass, created));
        if (!entering) return { result: FAILED };
        const entered = await entering.made;
        if (!entered.ok) return { result: FAILED, words: entered.message };
        return { result: READY };
    };

    /** A server new to this app, joined from its row rather than made here, is told once. */
    const joinedReport = (server: string): void => {
        if (fresh.delete(server) && made?.server !== server)
            report({ kind: "serverJoined", connectionId: happyCloudConnectionId(server) });
    };

    /** `signOut`: the account's session ends, and what was read with it goes. */
    const accountSignOut = (): void => {
        label = undefined;
        actingAs = undefined;
        made = undefined;
        known.clear();
        images.clear();
        imagesAsked.clear();
        // A server new to this app stays new: its connection outlives the account's session.
        session += 1;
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
     * Gives the flow an answer, or holds it while an invitation covers the
     * flow's screen. What the answer carries is written only if the step
     * takes it; one it does not take is let go.
     */
    const answerGive = (ticket: number, answer: Answer): void => {
        if (covered) {
            held.push({ ticket, answer });
            heldLetGo();
            return;
        }
        answerHear(ticket, answer);
    };

    /**
     * Held answers the flow no longer waits for never will be taken: what
     * they hold, a connection to remove, is let go at once. They are still
     * heard, in order, once the screen is on top.
     */
    const heldLetGo = (): void => {
        const waits = happyCloudFlowWaits(flow.screen);
        for (const [index, { ticket, answer }] of held.entries()) {
            if (ticket === waits || !answer.dropped) continue;
            answer.dropped();
            held[index] = { ticket, answer: { ...answer, dropped: undefined } };
        }
    };

    const answerHear = (ticket: number, answer: Answer): void => {
        send({ type: "answer", ticket, result: answer.result }, answer);
    };

    /** Settles once no invitation covers the flow's screen. */
    const uncovered = (): Promise<void> =>
        covered ? new Promise((resume) => uncoveredWaits.add(resume)) : Promise.resolve();

    /** Wakes whatever waits for the screen to be on top, to see whether it still waits. */
    const uncoveredWake = (): void => {
        const waits = [...uncoveredWaits];
        uncoveredWaits.clear();
        for (const resume of waits) resume();
    };

    /** Whether the flow still waits for `ticket` with nothing over it. */
    const wanted = (ticket: number) => (): boolean =>
        !covered && happyCloudFlowWaits(flow.screen) === ticket;

    /**
     * A write or a call to the shell made for `ticket`: run once nothing
     * covers the flow's screen, in the same turn as the check that the flow
     * still waits for the ticket, and never once it does not (`undefined`).
     * Covered is not abandoned: it waits for the screen to be on top again.
     */
    const forTicket = async <T>(
        ticket: number,
        call: () => T,
    ): Promise<{ readonly made: T } | undefined> => {
        // One the flow stopped waiting for waits for nothing, covered or not.
        // Waiting for the screen to be on top is not the shell being slow:
        // its time limit stands still meanwhile.
        while (covered && happyCloudFlowWaits(flow.screen) === ticket) {
            limits.get(ticket)?.pause();
            await uncovered();
        }
        limits.get(ticket)?.resume();
        if (!wanted(ticket)()) return undefined;
        callSignIns.set(ticket, signIns);
        return { made: call() };
    };

    /**
     * The account changed under the flow. Every screen with the account's
     * list under it, a server's from that list included, is taken down and
     * put up again as one move, reading the servers as whoever is signed in
     * now: what was asked as the account before is let go with it. Only a
     * kept server's own screen, which no list is under, stays.
     */
    const accountFollow = (): void => {
        if (!listUnder(flow.screen)) return;
        label = undefined;
        // It acts as nobody until the list read again says whom.
        actingAs = undefined;
        known.clear();
        images.clear();
        imagesAsked.clear();
        hushed = true;
        try {
            send({ type: "dismissed" });
        } finally {
            hushed = false;
        }
        send({ type: "opened", account: true });
    };

    /** Time to ask again; held, as one, while an invitation covers the flow's screen. */
    const tick = (): void => {
        if (covered) tickHeld = true;
        else send({ type: "tick" });
    };

    /**
     * Runs an effect that answers later: exactly one `answer` for its ticket,
     * whatever happens. The shell's answer, `failed` when its promise
     * rejects, or `failed` at the time limit (`timedOut` with it), whichever
     * comes first; anything after that is let go here. One limit for the
     * ticket: it runs while its calls are out and while it waits uncovered,
     * and stands still while its work waits for the screen to be on top and
     * once a call answered in time, whatever that answer then waits for.
     * Asked again, it spends what is left, never starting over.
     */
    const ticketed = (
        ticket: number,
        limitMs: number,
        work: () => Promise<Answer>,
        timedOut?: () => void,
    ): void => {
        let waiting = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        // What is left of the limit, and since when it runs down.
        let left = limitMs;
        let since: number | undefined;
        const limitRun = (): void => {
            if (!waiting || since !== undefined) return;
            since = now();
            timer = setTimeout(
                () =>
                    answer({
                        result: FAILED,
                        words: TIMED_OUT,
                        ...(timedOut ? { taken: timedOut } : {}),
                    }),
                left,
            );
        };
        const limitStop = (): void => {
            if (since === undefined) return;
            clearTimeout(timer);
            left = Math.max(0, left - (now() - since));
            since = undefined;
        };
        limits.set(ticket, { pause: limitStop, resume: limitRun });
        const answer = (answered: Answer): void => {
            if (!waiting) {
                answered.dropped?.();
                return;
            }
            waiting = false;
            limits.delete(ticket);
            clearTimeout(timer);
            callSignIns.delete(ticket);
            answerGive(ticket, answered);
            if (covered) uncoveredWake();
        };
        // A call refused because the session it was sent under was replaced
        // is asked again under the new one: it made nothing. Whether the
        // session was replaced is known once nothing covers the flow, which
        // is when another account's sign-in has taken its screens down. An
        // answer already out of date (`stale`) is asked again at once.
        const heard = async (answered: Answer): Promise<void> => {
            if (!waiting) {
                answered.dropped?.();
                return;
            }
            // Answered in time: no longer late, whatever it waits for now.
            limitStop();
            // As of the last call it made, which may have waited to be made.
            const at = callSignIns.get(ticket) ?? asked;
            const expired = answered.result.type === "expired";
            const awaited = (): boolean => waiting && happyCloudFlowWaits(flow.screen) === ticket;
            if (expired) while (covered && awaited()) await uncovered();
            if (awaited() && (answered.stale?.() || (expired && signIns !== at))) {
                answered.dropped?.();
                attempt();
                return;
            }
            answer(answered);
        };
        let asked = signIns;
        const attempt = (): void => {
            asked = signIns;
            callSignIns.delete(ticket);
            limitRun();
            void Promise.resolve()
                .then(work)
                .then(heard, () => answer({ result: FAILED, words: UNREACHABLE }));
        };
        attempt();
    };

    const run = (effect: HappyCloudFlowEffect): void => {
        switch (effect.type) {
            case "load":
                ticketed(effect.ticket, LOAD_LIMIT_MS, homeLoad);
                return;
            case "create": {
                const startedAt = now();
                ticketed(
                    effect.ticket,
                    CREATE_LIMIT_MS,
                    () => serverMake(effect.name, effect.ticket, startedAt),
                    () =>
                        report({
                            kind: "serverCreated",
                            result: { ok: false, code: "timed_out" },
                            durationMs: now() - startedAt,
                        }),
                );
                return;
            }
            case "ask": {
                const screen = flow.screen;
                const kept = "home" in screen && screen.home === undefined;
                ticketed(effect.ticket, ASK_LIMIT_MS, () =>
                    serverAsk(effect.server, effect.ticket, kept),
                );
                return;
            }
            case "enter":
                ticketed(effect.ticket, ENTER_LIMIT_MS, () =>
                    serverEnter(effect.server, effect.pass, effect.ticket),
                );
                return;
            case "keep":
                ticketed(effect.ticket, KEEP_LIMIT_MS, () =>
                    serverKeep(effect.server, effect.pass, effect.ticket),
                );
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
            case "keeping":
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
        // A reservation on show asks its server again every few seconds, and
        // the account's servers on show are read again now and then while the
        // window is the one in use.
        const polling = after.kind === "reserved" || after.kind === "list" ? after.kind : undefined;
        if (polling !== polled) {
            if (pollTimer !== undefined) clearInterval(pollTimer);
            polled = polling;
            pollTimer =
                polling === "reserved"
                    ? setInterval(() => {
                          if (windowShown()) tick();
                      }, WAITLIST_POLL_MS)
                    : polling === "list"
                      ? setInterval(() => {
                            if (windowFocused()) tick();
                        }, LIST_POLL_MS)
                      : undefined;
        }
    };

    /** The flow took a list: who the account is was seen, and a sign-in just made is remembered. */
    const homeTaken = (home: HappyCloudFlowHome): void => {
        accountSeen = true;
        actingAs = home.account?.email;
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
     * run, and the screen is drawn. `answer` comes with an answer event: what
     * it carries, and the shell's words, are written only if the step took
     * it, and it is let go if not.
     */
    const send = (event: HappyCloudFlowEvent, answer?: Answer): readonly HappyCloudFlowEffect[] => {
        const before = flow.screen;
        const taken = event.type === "answer" && happyCloudFlowWaits(before) === event.ticket;
        const [next, effects] = happyCloudFlowStep(flow, event);
        flow = next;
        // A call or an answer held for a ticket the flow stopped waiting for
        // is let go.
        if (covered && happyCloudFlowWaits(before) !== happyCloudFlowWaits(next.screen)) {
            heldLetGo();
            uncoveredWake();
        }
        const words = taken ? answer?.words : undefined;
        let refused: SignInView | undefined;
        if (event.type === "answer") {
            const signInLoad = signInLoads.get(event.ticket);
            if (signInLoad) {
                signInLoads.delete(event.ticket);
                // An account the list shows on no server is new, where the
                // person saw that list.
                report({
                    kind: "signInCompleted",
                    surface: signInLoad.surface,
                    ...(taken && event.result.type === "home"
                        ? { newAccount: event.result.home.servers.length === 0 }
                        : {}),
                    ...(signInLoad.provider ? { provider: signInLoad.provider } : {}),
                });
                if (taken && event.result.type === "expired") refused = signInLoad.again;
            }
            if (taken) {
                said = words;
                answer?.taken?.();
                if (event.result.type === "home") homeTaken(event.result.home);
            }
        }
        arrive(
            before,
            next.screen,
            (taken && event.type === "answer" && event.result.type === "expired") ||
                (event.type === "sessionEnded" && next.screen.kind === "signedOut"),
            words,
        );
        // A sign-in whose session the accounts service would not take: its
        // step again, as it was, with why.
        if (refused && next.screen.kind === "signedOut") signInView = refused;
        for (const effect of effects) run(effect);
        if (event.type === "answer" && !taken) answer?.dropped?.();
        // A screen that used a connection only the flow's asks saved is left.
        if ("server" in before) savedRelease(before.server);
        if (next.screen.kind === "closed" || next.screen.kind === "entered") {
            label = undefined;
            // A server joined stays one to tell as joined once it is kept or
            // opened, in this opening or a later one; one made here is told
            // as made.
            if (made) fresh.delete(made.server);
            made = undefined;
            said = undefined;
            images.clear();
            imagesAsked.clear();
        }
        if (!hushed) publish();
        // An email step counts down again.
        if (
            refused &&
            signInView === refused &&
            (refused.kind === "email" || refused.kind === "emailCode")
        )
            emailSet(refused);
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
     * label is kept, and the sign-in told, once that list answers. `again` is
     * the sign-in's step as it was, for a session refused at once.
     */
    const signedIn = (again: SignInView, method?: CloudConnectSignInMethod): void => {
        // This sign-in's, whatever the screen opens as meanwhile.
        const signedInSurface = surface;
        session += 1;
        const load = send({ type: "signedIn" }).find((effect) => effect.type === "load");
        if (!load) return;
        label = method ? { method } : {};
        accountSeen = true;
        signInLoads.set(load.ticket, {
            surface: signedInSurface,
            ...(method ? { provider: method } : {}),
            again,
        });
    };

    /** The browser's sign-in didn't go through: Try again signs in the same way. */
    const browserFailed = (
        message: string,
        way: Exclude<CloudConnectSignInMethod, "email"> | undefined,
    ): SignInView => {
        failedWay = way;
        return { kind: "failed", message };
    };

    /**
     * Signs the account in through the browser: `again`'s way, else the way
     * chosen on the welcome or, without one, the way last used.
     */
    const browserSignIn = (again?: { readonly way: typeof failedWay }): void => {
        const live = workBegin();
        // Chosen as the press was made, for every way this attempt can fail.
        const remembered = memory?.get()?.method;
        const way = again
            ? again.way
            : (provider ??
              (remembered === undefined || remembered === "email" ? undefined : remembered));
        signInSet({ kind: "signingIn" });
        void (async () => {
            const { serverSignInBegin, serverSignInFinish } = bridge;
            if (!serverSignInBegin || !serverSignInFinish) {
                signInSet(browserFailed(UNREACHABLE, way));
                return;
            }
            await signInQuiet();
            if (!live()) return;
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
                signInSet(browserFailed(begun.message, way));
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
                signInSet(browserFailed(finished.message, way));
                return;
            }
            signedIn(browserFailed(SIGN_IN_FAILED, way), way);
        })().catch(() => {
            if (live()) signInSet(browserFailed(UNREACHABLE, way));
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
        void within(
            emailSignIn.start(email).catch(() => ({ ok: false as const, ...unreachable })),
            EMAIL_LIMIT_MS,
            TIMED_OUT_ANSWER,
        ).then((answer) => {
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

    const store: DesktopCloudConnectStore = {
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
            const screen = flow.screen;
            const shown = screen.kind === "reserved" && screen.server === name;
            if (!shown && screen.kind !== "closed" && screen.kind !== "entered") return;
            // A server the person opens waiting its turn is theirs, its
            // reservation on show already included: no ask of the flow's
            // from before removes it.
            saved.delete(name);
            removals.delete(name);
            if (shown) return;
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
                // The browser's sign-in again, the way that failed.
                if (signInView?.kind === "failed") browserSignIn({ way: failedWay });
                return;
            }
            if (accountUnknown()) return;
            send({ type: "retry" });
        },
        signInStart(method) {
            if (view?.kind !== "welcome" || view.testSignIn?.busy) return;
            provider = method;
            browserSignIn();
        },
        serverPick(id) {
            const screen = flow.screen;
            if (screen.kind !== "list" || accountUnknown()) return;
            const server = screen.home.servers.find((name) => serverView(name).id === id);
            if (server !== undefined) send({ type: "serverTapped", server });
        },
        serversRetry() {
            if (accountUnknown()) return;
            send({ type: "retry" });
        },
        serversRefresh() {
            tick();
        },
        serversShow() {
            if (flow.screen.kind === "closed" || flow.screen.kind === "entered")
                flowOpen(false, false);
            else tick();
        },
        createOpen() {
            if (accountUnknown()) return;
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
            // Who is signed in is being read: the screen on show offers no
            // way back, and the one hidden under it is not pressed.
            if (accountUnknown()) return;
            // While the servers load, can't be read, or are listed, the one
            // way back is "Use another account".
            const kind = flow.screen.kind;
            send({
                type:
                    kind === "loading" || kind === "loadFailed" || kind === "list"
                        ? "anotherAccount"
                        : "back",
            });
        },
        createNameUpdate(raw) {
            if (flow.screen.kind !== "naming" || !form || accountUnknown()) return;
            const name = raw.trim().toLowerCase();
            if (availabilityTimer) clearTimeout(availabilityTimer);
            availabilityTimer = undefined;
            // Each edit is its own check: an earlier one's word is never this one's.
            const edit = ++nameEdit;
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
                availabilityTimer = undefined;
                const shown = checked();
                if (!shown) return;
                if (!valid) {
                    form = { ...shown, availability: "invalid" };
                    publish();
                    return;
                }
                // Never "checking" for ever: past its limit, Happy Cloud didn't answer.
                const askedIn = session;
                void within(
                    cloud
                        .availability(name)
                        .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable })),
                    AVAILABILITY_LIMIT_MS,
                    TIMED_OUT_ANSWER,
                ).then((answer) => {
                    // A name edited since: this word is for no name on show,
                    // and never takes the place of one held for the current.
                    if (edit !== nameEdit) return;
                    // Heard as an answer is: held under an invitation, and
                    // nothing at all once its form is gone (the account
                    // changed under it, or the person left it).
                    const heard = (): void => {
                        const shown = checked();
                        const screen = flow.screen;
                        if (!shown || screen.kind !== "naming") return;
                        // The account's session is over: its sign-in, not a name
                        // refused. One begun since is asked about the name again.
                        if (!answer.ok && answer.code === SIGN_IN_REQUIRED) {
                            if (askedIn === session) send({ type: "sessionEnded" });
                            else store.createNameUpdate(shown.name);
                            return;
                        }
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
                    };
                    if (covered) nameHeld = heard;
                    else heard();
                });
            }, AVAILABILITY_DELAY_MS);
        },
        serverCreate() {
            if (flow.screen.kind !== "naming" || form?.availability !== "available") return;
            if (accountUnknown()) return;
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
            void signInQuiet()
                .then(() => (live() ? cloud.passwordSignIn(login.trim(), password) : undefined))
                .then((answer) => {
                    if (!answer || !live()) return;
                    if (!answer.ok) {
                        report({ kind: "signInFailed", code: answer.code });
                        signInSet(welcome({ login, password: "", error: answer.message }));
                        return;
                    }
                    // A test account's way is not one of the welcome's: its email alone.
                    signedIn(welcome({ login, password: "", error: SIGN_IN_FAILED }));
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
            void signInQuiet()
                .then(() =>
                    live()
                        ? within(
                              emailSignIn
                                  .verify(email, code)
                                  .catch(() => ({ ok: false as const, ...unreachable })),
                              EMAIL_LIMIT_MS,
                              TIMED_OUT_ANSWER,
                          )
                        : undefined,
                )
                .then((answer) => {
                    const shown = signInView;
                    if (!answer || !live() || shown?.kind !== "emailCode") return;
                    if (!answer.ok) {
                        report({
                            kind: "signInFailed",
                            code: "code" in answer ? answer.code : "unreachable",
                            provider: "email",
                        });
                        emailRefused({ ...shown, busy: undefined }, answer);
                        return;
                    }
                    // Refused at once, the session is the code step again,
                    // the address and the code as they were.
                    signedIn({ ...shown, busy: undefined, error: SIGN_IN_FAILED }, "email");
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
        coveredUpdate(next) {
            coverShown = next;
            coverFollow();
        },
        accountChanged(change) {
            session += 1;
            const at = ++changes;
            // Whatever ended before is the session before's: asked again.
            if (change === "signedIn") signIns += 1;
            // Left, or no list under the flow: nothing to read again for.
            if (change === "signedOut" || !listUnder(flow.screen) || actingAs === undefined) {
                // A read of who signed in before it says nothing now.
                identityRead = undefined;
                accountReplaced(at);
                coverFollow();
                return;
            }
            // Signed in: the same account's screens stay, another's are put
            // up again for it. Until it is known which, the flow hears nothing.
            const was = actingAs;
            const read = {};
            identityRead = read;
            coverFollow();
            void within(accountWho(), AVAILABILITY_LIMIT_MS, undefined).then((who) => {
                if (identityRead !== read) return;
                identityRead = undefined;
                // The same account again: its screens stay, a sign-out
                // just before it included, and every server's sign-in
                // before it was the same account's.
                if (who === undefined || who !== was) accountReplaced(at);
                else accountSame(at);
                coverFollow();
            });
        },
        accountExchange() {
            session += 1;
            signIns += 1;
            // A read of who signed in before this sign-in says nothing of it.
            identityRead = undefined;
            const exchange = {};
            const verdict = { at: ++changes, same: false };
            exchanges.set(exchange, verdict);
            const was = actingAs;
            coverFollow();
            const end = (): void => {
                if (!exchanges.delete(exchange)) return;
                clearTimeout(limit);
                coverFollow();
            };
            // Held past its limit: let go, as another account's unless it
            // is known to be the same.
            const limit = setTimeout(() => {
                if (!exchanges.has(exchange)) return;
                if (!verdict.same) accountReplaced(verdict.at);
                end();
            }, EXCHANGE_LIMIT_MS);
            const read = within(accountWho(), AVAILABILITY_LIMIT_MS, undefined).then((who) => {
                // A read begun after it already found the same account.
                if (!exchanges.has(exchange) || verdict.same) return;
                if (who === undefined || who !== was) accountReplaced(verdict.at);
                // The same account: its screens are shown again at once,
                // still held until the server's sign-in is issued.
                else accountSame(verdict.at);
                coverFollow();
            });
            return { read, end };
        },
        serverSignedIn(connectionId) {
            serverSignIns.set(connectionId, (serverSignIns.get(connectionId) ?? 0) + 1);
        },
        connectionAdopt(connectionId) {
            const server = happyCloudServerNameOf(connectionId);
            if (server === undefined) return;
            saved.delete(server);
            removals.delete(server);
        },
    };
    /**
     * Holds the flow while an invitation covers it or whose account was
     * signed in is read, and gives it what was held once neither is so.
     */
    function coverFollow(): void {
        coverFollowing();
        if (accountUnknown() !== unknownDrawn) publish();
    }
    function coverFollowing(): void {
        const holding = coverShown || identityRead !== undefined || exchanges.size > 0;
        const uncovering = covered && !holding;
        covered = holding;
        if (covered) return;
        if (!uncovering) {
            // Uncovered all along: a change of account is followed at once.
            if (accountHeld) {
                accountHeld = false;
                accountFollow();
            }
            return;
        }
        {
            // On top again: the account it changed to, what arrived
            // meanwhile in order, the name check's word, a write, then one
            // tick.
            const replay = held.splice(0);
            if (accountHeld) {
                accountHeld = false;
                accountFollow();
            }
            for (const { ticket, answer } of replay) answerHear(ticket, answer);
            const name = nameHeld;
            nameHeld = undefined;
            name?.();
            uncoveredWake();
            if (tickHeld) {
                tickHeld = false;
                send({ type: "tick" });
            }
        }
    }
    return store;
}
