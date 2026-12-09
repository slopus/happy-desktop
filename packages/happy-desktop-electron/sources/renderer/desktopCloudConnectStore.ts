import {
    happyAgentPicturePickStoreCreate,
    happyAgentProfilePhotoRead,
    type HappyAgentAvatarImage,
    type HappyAgentPicturePickStore,
    type HappyAgentProfilePhotoCodec,
} from "happy-desktop-state";
import type {
    CloudConnectAvailability,
    CloudConnectJoin,
    CloudConnectServer,
    CloudConnectSignInMethod,
    CloudConnectView,
} from "happy-desktop-ui";
import type { DesktopHappyCloud, HappyDesktopBridge } from "../shared/desktopContract";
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
     * window over the app, as it stood when it was made. The server is not
     * selected behind it, so closing it leaves the window where it was.
     */
    waitlistShow(name: string): void;
    /**
     * Whether servers wait their turn may have changed. A reservation on
     * show whose server now lets its member in goes by itself, onto that
     * server, whose setup then resumes; nothing waits on a press.
     */
    waitlistReconcile(): void;
    /** The close button, Esc and Cancel. */
    connectCancel(): void;
    /** Try again after a failure: signs in the way last chosen, then lists the servers. */
    connectConfirm(): void;
    /** The welcome's Apple, Google or GitHub: that provider's sign-in in the browser. */
    signInStart(method: Exclude<CloudConnectSignInMethod, "email">): void;
    /** Joins one of the account's servers on its row; several can be joined. */
    serverPick(id: string): void;
    /** A server already in this app, from its row: the screen goes, onto it. */
    serverOpen(id: string): void;
    /** Into the app, once at least one server is joined. */
    serversContinue(): void;
    /** Reads the account's servers again after they could not be read. */
    serversRetry(): void;
    createOpen(): void;
    back(): void;
    createNameUpdate(name: string): void;
    serverCreate(): void;
    /**
     * Reads the account's servers again while they are on show, so one whose
     * invite was accepted in the browser appears; the window calls it on focus.
     */
    serversRefresh(): void;
    /**
     * `happy://cloud/servers`, the browser's hand-back after an invite is
     * accepted: the account's servers read afresh, each on its own Join. A
     * screen already open is refreshed where it lists them and otherwise left
     * as it is; an account that is not signed in lands on the welcome.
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
 * How long create waits for the account to say whether its new servers start
 * on the waitlist; unsaid by then, they do not. Nothing else waits on it.
 */
const ACCOUNT_WAIT_MS = 3_000;

/** How often the email steps' countdowns are read again. */
const COUNTDOWN_TICK_MS = 250;

const unreachable = { message: "Happy Cloud isn't reachable right now." } as const;
/** What the shell says when creating a server failed without the service saying why. */
const CREATE_FAILED = "The server couldn't be created.";

/**
 * How long typing pauses before a new server name is judged: its rules and
 * whether it is free are said only once the person stops, not per keystroke.
 */
const AVAILABILITY_DELAY_MS = 800;

/**
 * Connecting this window to Happy Cloud from the sidebar. The shell signs in
 * to the person's account and asks the accounts service on the window's
 * behalf; the window never holds a token. For the server the person picks
 * or creates, the shell has the accounts service issue server tokens,
 * lists it, and hands its connection ID to `connect`,
 * which selects it once the shell reports it signed in. An invite is
 * accepted from its link, in the app (`desktopCloudInviteStore`) or, without
 * the app, in the browser; accepted there, its server then appears here.
 */
export function desktopCloudConnectStoreCreate(input: {
    readonly cloud: DesktopHappyCloud;
    readonly bridge: Pick<
        HappyDesktopBridge,
        "serverSignInBegin" | "serverSignInFinish" | "serverSignInCancel"
    >;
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
    /**
     * `created` marks a server the create step just made, with its picture,
     * which the server is given once its creator's profile is saved.
     */
    readonly connect: (
        connectionId: string,
        created?: { readonly picture?: HappyAgentAvatarImage },
    ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    /** Whether a server, by its connection ID, is already in this app. */
    readonly inApp?: (connectionId: string) => boolean;
    /** Shows a server already in this app, by its connection ID. */
    readonly open?: (connectionId: string) => void;
    /** Whether this app holds a live sign-in to a server, by its connection ID. */
    readonly signedIn?: (connectionId: string) => boolean;
    /**
     * Whether a server in this app is waiting its turn, by its connection ID.
     * An account whose servers all are lands on its reservation, joined.
     */
    readonly waitlisted?: (connectionId: string) => boolean;
    /**
     * Asks a server waiting its turn, by its connection ID, whether it lets its
     * member in now. Asked at once and every 5 s while its reservation is on
     * show and the window is visible; the answer arrives as `waitlisted`
     * changing, told through `waitlistReconcile`.
     */
    readonly accessRecheck?: (connectionId: string) => void;
    /**
     * Whether a server in this app, by its connection ID, lets its member in:
     * signed in to, and refusing nothing. A reservation on show for it goes.
     */
    readonly letIn?: (connectionId: string) => boolean;
    /**
     * Whether a server in this app, by its connection ID, is banned. A
     * reservation on show for it goes, onto the server, which says so.
     */
    readonly banned?: (connectionId: string) => boolean;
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
    let view: CloudConnectView | undefined;
    // Opened in a page's place, the start page's or a setup's first step's,
    // rather than over the app from the sidebar's "+".
    let fromStart = false;
    // Whose sign-in this opening is, and whose the screen on show is: a pass
    // that ended, signed in to again, until the welcome is back.
    let opened: DesktopCloudConnectSurface = "add_account";
    let surface: DesktopCloudConnectSurface = opened;
    const report = input.report ?? (() => undefined);
    const welcome = (
        testSignIn?: Extract<CloudConnectView, { kind: "welcome" }>["testSignIn"],
    ): CloudConnectView => {
        const remembered = memory?.get();
        return {
            kind: "welcome",
            ...(emailSignIn ? { emailSignIn: true } : {}),
            ...(remembered ? { remembered } : {}),
            ...(testSignIn ? { testSignIn } : {}),
        };
    };
    // The provider chosen on the welcome, which Try again signs in with again.
    let provider: Exclude<CloudConnectSignInMethod, "email"> | undefined;
    // Each opening of the screen; an answer for an earlier one changes nothing.
    let generation = 0;
    let attemptId: string | undefined;
    let servers: readonly HappyCloudServer[] = [];
    // The account's servers are being read for the screen, or could not be,
    // saying why: what Back from create lists.
    let listing = false;
    let listError: string | undefined;
    // Create pressed while the account had not yet said how its new servers
    // start, by the opening it was pressed in; it opens once that is known.
    let createAsked: number | undefined;
    // The account's servers joined from this opening, or being joined, by ID.
    let joins: ReadonlyMap<string, CloudConnectJoin> = new Map();
    // A refresh of the servers on show is on its way.
    let refreshing = false;
    const joinsSet = (id: string, join: CloudConnectJoin | undefined): void => {
        const next = new Map(joins);
        if (join === undefined) next.delete(id);
        else next.set(id, join);
        joins = next;
    };
    let availabilityTimer: ReturnType<typeof setTimeout> | undefined;
    // Leaving the account for the welcome; the next sign-in starts after it.
    let signedOut: Promise<void> | undefined;
    // The address the account signed in with, where this window was given it:
    // by email-code sign-in, or read from the account after any other.
    let accountEmail: string | undefined;
    // Whether a server the account creates starts on the waitlist, as
    // `GET /v1/me` said. Unknown, it does not: only create's choice of
    // screen waits on it, and only for `ACCOUNT_WAIT_MS`.
    let serverWaitlist = false;
    // That read, once per sign-in and per opening; a failed one is asked
    // again. Each is counted, so one forgotten meanwhile changes nothing.
    // Answered, either way, create need not wait for it.
    let accountAsked: Promise<void> | undefined;
    let accountGeneration = 0;
    let accountAnswered = false;
    const accountLearn = (): Promise<void> => {
        if (accountAsked) return accountAsked;
        const asked = accountGeneration;
        accountAsked = (async () => {
            const answer = await cloud.accountRead?.().catch(() => undefined);
            if (asked !== accountGeneration) return;
            accountAnswered = true;
            if (!answer?.ok) {
                accountAsked = undefined;
                return;
            }
            accountEmail ??= answer.value.email;
            serverWaitlist = answer.value.serverWaitlist === true;
            // The servers, listed before the account answered, say whose they are.
            if (view?.kind === "servers" && view.servers.status !== "loading" && !view.account)
                set({ ...view, account: { email: accountEmail } });
        })();
        return accountAsked;
    };
    /** The account's word, or `ACCOUNT_WAIT_MS` without it, whichever comes first. */
    const accountWait = (): Promise<void> =>
        new Promise((resolve) => {
            const timer = setTimeout(resolve, ACCOUNT_WAIT_MS);
            void accountLearn().finally(() => {
                clearTimeout(timer);
                resolve();
            });
        });
    /** Another account, or another look at this one: what `/v1/me` said goes. */
    const accountForget = (): void => {
        accountGeneration += 1;
        accountAsked = undefined;
        accountAnswered = false;
        serverWaitlist = false;
    };

    // The server whose reservation is on show, asked again while it is.
    let waitlistPoll:
        | { readonly connectionId: string; readonly timer: ReturnType<typeof setInterval> }
        | undefined;
    const waitlistFollow = (): void => {
        const connectionId =
            view?.kind === "create" && view.waitlist?.joined && happyCloudServerNameValid(view.name)
                ? happyCloudConnectionId(view.name)
                : undefined;
        if (waitlistPoll?.connectionId === connectionId) return;
        if (waitlistPoll) clearInterval(waitlistPoll.timer);
        waitlistPoll = undefined;
        const recheck = input.accessRecheck;
        if (connectionId === undefined || !recheck) return;
        const ask = (): void => {
            if (document.visibilityState === "visible") recheck(connectionId);
        };
        waitlistPoll = { connectionId, timer: setInterval(ask, WAITLIST_POLL_MS) };
        ask();
    };

    // Every screen opened from the start page says so, so it keeps the page's place.
    const set = (next: CloudConnectView | undefined): void => {
        if (next?.kind === "welcome") surface = opened;
        view = next && fromStart ? { ...next, start: true } : next;
        for (const listener of listeners) listener();
        waitlistFollow();
    };
    const current = (asked: number): boolean => asked === generation && view !== undefined;

    // Pictures read for this opening, by server ID; a server shows its
    // ThumbHash until its bytes are here.
    const images = new Map<string, string>();
    const serverView = (server: HappyCloudServer): CloudConnectServer => {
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
    const serversView = (error?: string): CloudConnectView => ({
        kind: "servers",
        servers: { status: "ready", servers: servers.map(serverView) },
        joins,
        ...(accountEmail === undefined ? {} : { account: { email: accountEmail } }),
        ...(error === undefined ? {} : { error }),
    });
    /** The account's servers as they stand: still loading, not readable, or read. */
    const listedView = (): CloudConnectView =>
        listing
            ? { kind: "servers", servers: { status: "loading" }, joins }
            : listError !== undefined
              ? {
                    kind: "servers",
                    servers: { status: "error", message: listError },
                    joins,
                    ...(accountEmail === undefined ? {} : { account: { email: accountEmail } }),
                }
              : serversView();
    const imagesRead = (asked: number): void => {
        for (const server of servers) {
            if (!server.image || images.has(server.id)) continue;
            void cloud.imageRead(server.id).then((url) => {
                if (url === undefined || !current(asked)) return;
                images.set(server.id, url);
                if (view?.kind === "servers" && view.servers.status === "ready")
                    set({
                        ...view,
                        servers: { status: "ready", servers: servers.map(serverView) },
                    });
            });
        }
    };
    /**
     * The create step, the same for the account's first server and for "+":
     * while the account's new servers start on the waitlist, it reserves the
     * handle and joins it; otherwise it is Create your server, straight in.
     */
    const createView = (): CloudConnectView => {
        picture?.pictureClear();
        const email = accountEmail ?? memory?.get()?.email;
        return {
            kind: "create",
            name: "",
            // Picked once here, so typing the name never changes it.
            placeholderSeed: crypto.randomUUID(),
            availability: "idle",
            // Only an account read to be on no server has no list behind it.
            back: listing || listError !== undefined || servers.length > 0,
            ...(serverWaitlist ? { waitlist: email === undefined ? {} : { email } } : {}),
        };
    };
    /** A server's reservation as it stood when it was made: joined, its handle settled. */
    const joinedView = (name: string, accountSwitch: boolean): CloudConnectView => {
        const email = accountEmail ?? memory?.get()?.email;
        return {
            kind: "create",
            name,
            placeholderSeed: crypto.randomUUID(),
            availability: "available",
            back: false,
            waitlist: {
                ...(email === undefined ? {} : { email }),
                joined: true,
                ...(accountSwitch ? { accountSwitch: true as const } : {}),
            },
        };
    };
    /**
     * Where a first look lands and create goes back to: the account's servers,
     * or, for an account on none, straight to creating its first. There is no
     * empty list; Back from that create step leaves the screen. An account
     * whose servers are all waiting their turn here has nothing to open, so
     * it lands on its reservation, which offers another account instead.
     */
    const home = (): CloudConnectView => {
        const [first] = servers;
        if (first === undefined) return createView();
        const waiting = input.waitlisted;
        if (waiting && servers.every((server) => waiting(happyCloudConnectionId(server.name))))
            return joinedView(first.name, true);
        return serversView();
    };

    /**
     * Reads the account's servers and lands on them. Create, opened while
     * they load, is a screen the person chose: the answer only updates what
     * Back from it lists, and never replaces it.
     */
    const list = async (asked: number): Promise<"signInRequired" | "listed" | "done"> => {
        // The account is read alongside, for create; the list never waits on it.
        void accountLearn();
        listing = true;
        const answer = await cloud.serversList();
        if (!current(asked)) return "done";
        listing = false;
        if (!answer.ok && answer.code === "sign_in_required") return "signInRequired";
        const chosen = view?.kind === "create" || createAsked === asked;
        if (!answer.ok) {
            servers = [];
            listError = answer.message;
            if (!chosen) set(listedView());
            return "done";
        }
        servers = answer.value;
        listError = undefined;
        imagesRead(asked);
        if (chosen) {
            // There is no empty list to go back to: Back signs the account
            // out, as from its first server's create.
            if (view?.kind === "create" && servers.length === 0 && view.back)
                set({ ...view, back: false });
            return "listed";
        }
        // An account on no server lands on creating its first, as its new
        // servers start, once the account has said or the wait is over.
        if (servers.length === 0) await accountWait();
        if (!current(asked)) return "done";
        if (view?.kind !== "create" && createAsked !== asked) set(home());
        return "listed";
    };
    /**
     * The servers listed right after a sign-in, which is told once whatever
     * the list says: an account the list shows on none is new.
     */
    const signedInList = async (
        asked: number,
        provider?: CloudConnectSignInMethod,
    ): Promise<"signInRequired" | "listed" | "done"> => {
        // This sign-in's, whatever the screen opens as meanwhile.
        const signedInSurface = surface;
        let listed: "signInRequired" | "listed" | "done" | undefined;
        try {
            listed = await list(asked);
            return listed;
        } finally {
            report({
                kind: "signInCompleted",
                surface: signedInSurface,
                ...(listed === "listed" ? { newAccount: servers.length === 0 } : {}),
                ...(provider ? { provider } : {}),
            });
        }
    };

    /**
     * Keeps the label of a sign-in just made: the account's email, read from
     * it unless it is already known, and the way, where that is known.
     */
    const signedInRemember = async (method?: CloudConnectSignInMethod): Promise<void> => {
        await accountLearn();
        memory?.remember({
            ...(accountEmail === undefined ? {} : { email: accountEmail }),
            ...(method ? { method } : {}),
        });
    };

    /**
     * Signs the account in through the browser; once signed in, the way it
     * went, absent where the browser's page offered every way.
     */
    const signIn = async (
        asked: number,
    ): Promise<{ readonly provider?: CloudConnectSignInMethod } | undefined> => {
        if (!bridge.serverSignInBegin || !bridge.serverSignInFinish) return undefined;
        // Without a way chosen, as when a pass expires, the way last used.
        const remembered = memory?.get()?.method;
        const way =
            provider ??
            (remembered === undefined || remembered === "email" ? undefined : remembered);
        const begun = await bridge.serverSignInBegin(HAPPY_CLOUD_ACCOUNT_ID, way);
        if (!current(asked)) return undefined;
        if (!begun.ok) {
            report({ kind: "signInFailed", code: begun.code, ...(way ? { provider: way } : {}) });
            set({ kind: "failed", message: begun.message });
            return undefined;
        }
        attemptId = begun.value.attemptId;
        accountEmail = undefined;
        accountForget();
        set({ kind: "signingIn" });
        const finished = await bridge.serverSignInFinish(begun.value.attemptId);
        attemptId = undefined;
        if (!current(asked)) return undefined;
        if (!finished.ok) {
            report({
                kind: "signInFailed",
                code: finished.code,
                ...(way ? { provider: way } : {}),
            });
            set({ kind: "failed", message: finished.message });
            return undefined;
        }
        // Remembered once the account says its email; the list never waits on it.
        void signedInRemember(way);
        return current(asked) ? (way ? { provider: way } : {}) : undefined;
    };

    const open = async (asked: number): Promise<void> => {
        await signedOut;
        if ((await list(asked)) !== "signInRequired") return;
        const signedIn = await signIn(asked);
        if (signedIn) await signedInList(asked, signedIn.provider);
    };

    /** A failed create stays on its own step, saying why. */
    const failed = (message: string): void => {
        if (view?.kind !== "create") return;
        // The waitlist says its own words, unless the accounts service gave
        // one of its own (such as one server per account while waiting).
        const said =
            view.waitlist && (message === CREATE_FAILED || message === unreachable.message)
                ? `Couldn’t join the waitlist, so @${view.name} isn’t reserved yet. Try again.`
                : message;
        set({ ...view, busy: undefined, error: said });
    };

    /**
     * The account's pass expired or was refused: straight to signing in
     * again, then back to the servers. Nothing retries silently.
     */
    const signInAgain = (): void => {
        generation += 1;
        const asked = generation;
        if (availabilityTimer) clearTimeout(availabilityTimer);
        surface = "sign_in_again";
        set({ kind: "signingIn" });
        void (async () => {
            const signedIn = await signIn(asked);
            if (signedIn) await signedInList(asked, signedIn.provider);
        })().catch(() => {
            if (current(asked))
                set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
        });
    };
    /** An accounts answer that failed: a sign-in again, or a word on the current step. */
    const refused = (answer: { readonly message: string; readonly code: string }): void => {
        if (answer.code === "sign_in_required") signInAgain();
        else failed(answer.message);
    };

    /** Signs this app in to one of the account's servers, which selects it behind the screen. */
    const enter = async (
        server: HappyCloudServer,
        created?: { readonly picture?: HappyAgentAvatarImage },
    ): Promise<
        | { readonly ok: true }
        | { readonly ok: false; readonly code?: string; readonly message: string }
    > => {
        const added = await cloud.serverConnect(server.id);
        if (!added.ok) return added;
        return input.connect(added.value, created);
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

    /**
     * A server just created: Create stays busy until its first step is
     * drawn behind the screen, then the screen goes and that step is there.
     */
    const connect = async (server: HappyCloudServer, placeholderSeed: string): Promise<void> => {
        const asked = generation;
        const image = await pictureOf(placeholderSeed).catch(() => undefined);
        const answer = await enter(server, image ? { picture: image } : {}).catch(() => ({
            ok: false as const,
            message: "Happy Cloud isn't reachable right now.",
        }));
        if (!current(asked)) return;
        if (!answer.ok) {
            if ("code" in answer && answer.code === "sign_in_required") signInAgain();
            else if (view?.kind === "create" && view.waitlist) {
                // Reserved, though not signed in to yet: the handle is the
                // account's, so the step turns joined, once.
                set({ ...view, busy: undefined, waitlist: { ...view.waitlist, joined: true } });
            } else if (view?.kind === "create") {
                // The server exists, so its name is taken now: it waits on
                // the account's servers, saying why, to be joined from its row.
                if (!servers.some((entry) => entry.id === server.id))
                    servers = [...servers, server];
                set(serversView(answer.message));
                imagesRead(asked);
            }
            return;
        }
        // Reserved and waiting its turn: the step turns joined only now, with
        // the server's answer in hand, so it changes once. The server is in
        // the sidebar behind the screen, and the screen stays on the
        // reservation until it is closed. Opening the server shows the same
        // page. Let in, the screen goes onto its setup.
        // Created as Create your server, it may wait its turn all the same,
        // as when the account's word was stale: it turns to the same joined
        // reservation, signed in and asked again until it is let in.
        if (view?.kind === "create" && input.waitlisted?.(happyCloudConnectionId(server.name))) {
            const email = accountEmail ?? memory?.get()?.email;
            set({
                ...view,
                busy: undefined,
                waitlist: {
                    ...(view.waitlist ?? (email === undefined ? {} : { email })),
                    joined: true,
                },
            });
            return;
        }
        generation += 1;
        picture?.pictureClear();
        set(undefined);
    };

    const serversRefresh = (): void => {
        // The servers, listed or failed: the screen a newly joined server
        // belongs on. A name being typed is left alone; Back shows it.
        const listed = view?.kind === "servers" && view.servers.status !== "loading";
        if (refreshing || !listed) return;
        refreshing = true;
        const asked = generation;
        void cloud
            .serversList()
            .then((answer) => {
                // A refusal leaves what is on show; this was never asked for.
                if (!current(asked) || !answer.ok) return;
                if (view?.kind === "servers") {
                    servers = answer.value;
                    set(serversView(view.error));
                    imagesRead(asked);
                }
            })
            .catch(() => undefined)
            .finally(() => {
                refreshing = false;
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
        set(timed);
        const counting = Boolean(timed.wait) || (timed.kind === "emailCode" && timed.resendIn > 0);
        if (!counting) countdownStop();
        else
            countdownTimer ??= setInterval(() => {
                if (view?.kind !== "email" && view?.kind !== "emailCode") {
                    countdownStop();
                    return;
                }
                const timed = emailTimed(view);
                if (
                    timed.wait !== view.wait ||
                    (timed.kind === "emailCode" &&
                        view.kind === "emailCode" &&
                        timed.resendIn !== view.resendIn)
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
        generation += 1;
        const asked = generation;
        emailSet(
            from.kind === "emailCode"
                ? { ...from, resending: true, resent: undefined, error: undefined }
                : { ...from, busy: true, error: undefined },
        );
        void emailSignIn
            .start(email)
            .catch(() => ({ ok: false as const, ...unreachable }))
            .then((answer) => {
                if (!current(asked) || (view?.kind !== "email" && view?.kind !== "emailCode"))
                    return;
                const settled: EmailView =
                    view.kind === "emailCode"
                        ? { ...view, resending: undefined }
                        : { ...view, busy: undefined };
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

    /**
     * Opens on the account's servers. Signed out, the welcome comes first:
     * signing in is the person's step there, not this one's.
     */
    /** Signs the account out and shows the welcome; servers already joined stay in the app. */
    const accountLeave = (): void => {
        generation += 1;
        if (availabilityTimer) clearTimeout(availabilityTimer);
        logoPresses = [];
        images.clear();
        servers = [];
        joins = new Map();
        accountEmail = undefined;
        accountForget();
        const leaving = cloud
            .accountSignOut()
            .catch(() => undefined)
            .finally(() => {
                if (signedOut === leaving) signedOut = undefined;
            });
        signedOut = leaving;
        set(welcome());
    };

    const serversOpen = (inPlace = false, welcomeOpened = false): void => {
        fromStart = inPlace;
        opened = welcomeOpened && (input.firstLaunch?.() ?? true) ? "first_launch" : "add_account";
        surface = opened;
        generation += 1;
        const asked = generation;
        logoPresses = [];
        images.clear();
        servers = [];
        joins = new Map();
        accountForget();
        set({ kind: "servers", servers: { status: "loading" }, joins });
        void (async () => {
            await signedOut;
            if ((await list(asked)) === "signInRequired" && current(asked)) set(welcome());
        })().catch(() => {
            if (current(asked))
                set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
        });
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
            if (view === undefined) serversOpen();
        },
        setupServersOpen() {
            if (view === undefined) serversOpen(true);
        },
        welcomeConnectOpen() {
            if (view === undefined) serversOpen(true, true);
        },
        waitlistShow(name) {
            if (view !== undefined) return;
            fromStart = false;
            opened = "add_account";
            surface = opened;
            generation += 1;
            set(joinedView(name, false));
        },
        waitlistReconcile() {
            if (view?.kind !== "create" || !view.waitlist?.joined || view.busy) return;
            if (!happyCloudServerNameValid(view.name)) return;
            const connectionId = happyCloudConnectionId(view.name);
            // Only a server in this app that lets its member in, or banned
            // them, is opened: in its place, it says it is unavailable.
            if (input.letIn?.(connectionId) !== true && input.banned?.(connectionId) !== true)
                return;
            if (!input.open) return;
            // The screen goes first: opening the server is heard here again.
            generation += 1;
            picture?.pictureClear();
            set(undefined);
            input.open(connectionId);
        },
        connectCancel() {
            generation += 1;
            countdownStop();
            if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
            attemptId = undefined;
            if (availabilityTimer) clearTimeout(availabilityTimer);
            set(undefined);
        },
        connectConfirm() {
            if (view?.kind !== "failed") return;
            generation += 1;
            const asked = generation;
            set({ kind: "signingIn" });
            void open(asked).catch(() => {
                if (current(asked))
                    set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
            });
        },
        signInStart(method) {
            if (view?.kind !== "welcome" || view.testSignIn?.busy) return;
            provider = method;
            generation += 1;
            const asked = generation;
            set({ kind: "signingIn" });
            void open(asked).catch(() => {
                if (current(asked))
                    set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
            });
        },
        serverPick(id) {
            const server = servers.find((entry) => entry.id === id);
            if (!server || view?.kind !== "servers" || joins.has(id)) return;
            // Each row joins on its own button; several can be on their way.
            const asked = generation;
            const connectionId = happyCloudConnectionId(server.name);
            // A server already in this app is entered again, not joined.
            const adding = input.inApp?.(connectionId) !== true;
            joinsSet(id, "joining");
            set(serversView());
            void enter(server)
                .catch(() => ({
                    ok: false as const,
                    message: "Happy Cloud isn't reachable right now.",
                }))
                .then((answer) => {
                    if (answer.ok && adding) report({ kind: "serverJoined", connectionId });
                    if (!current(asked)) return;
                    // Joining spends the account's sign-in, so the screen goes
                    // onto the server joined, already selected behind it.
                    if (answer.ok) {
                        generation += 1;
                        set(undefined);
                        return;
                    }
                    joinsSet(id, undefined);
                    if ("code" in answer && answer.code === "sign_in_required") {
                        signInAgain();
                        return;
                    }
                    if (view?.kind === "servers") set(serversView(answer.message));
                });
        },
        serverOpen(id) {
            const server = servers.find((entry) => entry.id === id);
            if (!server || view?.kind !== "servers" || !input.open) return;
            const connectionId = happyCloudConnectionId(server.name);
            if (!input.inApp?.(connectionId) || joins.has(id)) return;
            if (input.signedIn?.(connectionId) === false) {
                // Its sign-in here ended, as it does when Happy restarts: the
                // account signs in to it again, as joining would, and the
                // screen goes once it is open.
                const asked = generation;
                joinsSet(id, "joining");
                set(serversView());
                void enter(server)
                    .catch(() => ({
                        ok: false as const,
                        message: "Happy Cloud isn't reachable right now.",
                    }))
                    .then((answer) => {
                        if (!current(asked)) return;
                        joinsSet(id, undefined);
                        if (answer.ok) {
                            generation += 1;
                            set(undefined);
                            return;
                        }
                        if ("code" in answer && answer.code === "sign_in_required") {
                            signInAgain();
                            return;
                        }
                        if (view?.kind === "servers") set(serversView(answer.message));
                    });
                return;
            }
            generation += 1;
            input.open(connectionId);
            set(undefined);
        },
        serversContinue() {
            if (view?.kind !== "servers" || ![...joins.values()].includes("joined")) return;
            // The last server joined is already selected behind the screen,
            // and its first screen drawn there: a row says joined only then.
            generation += 1;
            set(undefined);
        },
        serversRetry() {
            if (view?.kind !== "servers" || view.servers.status !== "error") return;
            generation += 1;
            const asked = generation;
            set({ ...view, servers: { status: "loading" } });
            void (async () => {
                if ((await list(asked)) === "signInRequired" && current(asked)) signInAgain();
            })().catch(() => {
                if (current(asked))
                    set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
            });
        },
        serversRefresh,
        serversShow() {
            if (view !== undefined) serversRefresh();
            else serversOpen();
        },
        createOpen() {
            if (view?.kind !== "servers") return;
            if (view.servers.status !== "loading" && accountAnswered) {
                set(createView());
                return;
            }
            // Create opens as the account's new servers start, once the
            // account has said or the wait is over: plain, unsaid. The
            // servers arriving meanwhile do not take its place.
            const asked = generation;
            createAsked = asked;
            void accountWait().then(() => {
                if (createAsked !== asked) return;
                createAsked = undefined;
                if (current(asked) && view?.kind === "servers") set(createView());
            });
        },
        back() {
            // Leaving the browser sign-in, the email step, or a failure lands
            // on the Cloud's welcome.
            // The code's step before is the email, still typed in.
            if (view?.kind === "emailCode") {
                if (view.busy) return;
                generation += 1;
                emailSet({ kind: "email", email: view.email });
                return;
            }
            if (view?.kind === "email") {
                if (view.busy) return;
                generation += 1;
                countdownStop();
                logoPresses = [];
                set(welcome());
                return;
            }
            if (view?.kind === "signingIn" || view?.kind === "failed") {
                generation += 1;
                if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
                attemptId = undefined;
                if (availabilityTimer) clearTimeout(availabilityTimer);
                logoPresses = [];
                set(welcome());
                return;
            }
            // The servers belong to the account; "Use another account" signs
            // it out for the welcome. Servers already joined stay in the app.
            if (view?.kind === "servers") {
                if ([...joins.values()].includes("joining")) return;
                accountLeave();
                return;
            }
            // A reservation standing in for the account's servers: "Use
            // another account", as the servers' own Back is.
            if (view?.kind === "create" && view.waitlist?.joined) {
                if (view.waitlist.accountSwitch) accountLeave();
                return;
            }
            if (view?.kind !== "create" || view.busy) return;
            if (availabilityTimer) clearTimeout(availabilityTimer);
            // An account's first server has no list behind it: the step
            // before is the welcome's ways to sign in, so Back signs the
            // account out there, and the next opening starts from it.
            if (!view.back) {
                picture?.pictureClear();
                accountLeave();
                return;
            }
            set(listedView());
        },
        createNameUpdate(raw) {
            if (view?.kind !== "create" || view.busy || view.waitlist?.joined) return;
            const name = raw.trim().toLowerCase();
            if (availabilityTimer) clearTimeout(availabilityTimer);
            const valid = happyCloudServerNameValid(name);
            const availability: CloudConnectAvailability =
                name !== "" && valid ? "checking" : "idle";
            set({ ...view, name, availability, error: undefined });
            if (name === "") return;
            const asked = generation;
            availabilityTimer = setTimeout(() => {
                if (!current(asked) || view?.kind !== "create" || view.name !== name) return;
                if (!valid) {
                    set({ ...view, availability: "invalid" });
                    return;
                }
                void cloud
                    .availability(name)
                    .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
                    .then((answer) => {
                        if (!current(asked) || view?.kind !== "create" || view.name !== name)
                            return;
                        if (!answer.ok && answer.code === "sign_in_required") {
                            signInAgain();
                            return;
                        }
                        set({
                            ...view,
                            availability: !answer.ok
                                ? view.waitlist
                                    ? "unreachable"
                                    : "idle"
                                : answer.value.available
                                  ? "available"
                                  : answer.value.reason,
                            ...(answer.ok || view.waitlist ? {} : { error: answer.message }),
                        });
                    });
            }, AVAILABILITY_DELAY_MS);
        },
        serverCreate() {
            if (view?.kind !== "create" || view.busy || view.availability !== "available") return;
            if (view.waitlist?.joined) return;
            const { name, placeholderSeed } = view;
            const asked = generation;
            set({ ...view, busy: true, error: undefined });
            const startedAt = now();
            void cloud
                .serverCreate(name)
                .catch(() => ({ ok: false as const, code: "unreachable", ...unreachable }))
                .then((answer) => {
                    report({
                        kind: "serverCreated",
                        result: answer.ok
                            ? { ok: true, connectionId: happyCloudConnectionId(answer.value.name) }
                            : { ok: false, code: answer.code },
                        durationMs: now() - startedAt,
                    });
                    if (!current(asked)) return;
                    if (!answer.ok) refused(answer);
                    else {
                        // Made: Create or Reserve stays busy while the
                        // server is signed in to behind the screen and says
                        // whether it lets its member in; `connect` then moves
                        // the step once, to joined or onto the server.
                        if (view?.kind === "create") servers = [...servers, answer.value];
                        void connect(answer.value, placeholderSeed);
                    }
                });
        },
        logoPress() {
            if (view?.kind !== "welcome" || view.testSignIn) return;
            const at = now();
            logoPresses = [...logoPresses.filter((pressed) => at - pressed < LOGO_WINDOW_MS), at];
            if (logoPresses.length < LOGO_PRESSES) return;
            logoPresses = [];
            set(welcome({ login: "", password: "" }));
        },
        testLoginUpdate(login) {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            set(welcome({ login, password: view.testSignIn.password }));
        },
        testPasswordUpdate(password) {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            set(welcome({ login: view.testSignIn.login, password }));
        },
        testSignIn() {
            if (view?.kind !== "welcome" || !view.testSignIn || view.testSignIn.busy) return;
            const { login, password } = view.testSignIn;
            if (login.trim() === "" || password === "") return;
            generation += 1;
            const asked = generation;
            // The password leaves this store with the request and is not kept.
            set(welcome({ login, password: "", busy: true }));
            const request = () => cloud.passwordSignIn(login.trim(), password);
            void (signedOut ? signedOut.then(request) : request())
                .then(async (answer) => {
                    if (!current(asked)) return;
                    if (!answer.ok) {
                        report({ kind: "signInFailed", code: answer.code });
                        set(welcome({ login, password: "", error: answer.message }));
                        return;
                    }
                    accountEmail = undefined;
                    accountForget();
                    if ((await signedInList(asked)) === "signInRequired") {
                        if (current(asked))
                            set(welcome({ login, password: "", error: "Signing in didn't work." }));
                        return;
                    }
                    // A test account's way is not one of the welcome's: its email alone.
                    await signedInRemember();
                })
                .catch(() => {
                    if (current(asked))
                        set(
                            welcome({
                                login,
                                password: "",
                                error: "Happy Cloud isn't reachable right now.",
                            }),
                        );
                });
        },
        emailOpen() {
            if (!emailSignIn || view?.kind !== "welcome" || view.testSignIn?.busy) return;
            emailSet({ kind: "email", email: memory?.get()?.email ?? "" });
        },
        emailUpdate(email) {
            if (view?.kind !== "email" || view.busy) return;
            emailSet({ ...view, email, error: undefined });
        },
        emailCodeSend() {
            if (view?.kind !== "email" || view.busy || view.wait) return;
            const email = view.email.trim();
            if (email === "") return;
            emailCodeRequest(email, view, false);
        },
        emailCodeUpdate(code) {
            if (view?.kind !== "emailCode" || view.busy) return;
            emailSet({ ...view, code, resent: undefined, error: undefined });
        },
        emailCodeVerify() {
            if (!emailSignIn || view?.kind !== "emailCode") return;
            if (view.busy || view.resending || view.wait) return;
            const { email } = view;
            const code = view.code.trim();
            if (code === "") return;
            generation += 1;
            const asked = generation;
            emailSet({ ...view, busy: true, resent: undefined, error: undefined });
            const request = () => emailSignIn.verify(email, code);
            void (signedOut ? signedOut.then(request) : request())
                .catch(() => ({ ok: false as const, ...unreachable }))
                .then(async (answer) => {
                    if (!current(asked) || view?.kind !== "emailCode") return;
                    if (!answer.ok) {
                        report({
                            kind: "signInFailed",
                            code: "code" in answer ? answer.code : "unreachable",
                            provider: "email",
                        });
                        emailRefused({ ...view, busy: undefined }, answer);
                        return;
                    }
                    countdownStop();
                    accountEmail = email;
                    accountForget();
                    void signedInRemember("email");
                    if ((await signedInList(asked, "email")) === "signInRequired" && current(asked))
                        emailSet({
                            kind: "emailCode",
                            email,
                            code,
                            resendIn: 0,
                            error: "Signing in didn't work.",
                        });
                })
                .catch(() => {
                    if (current(asked))
                        set({ kind: "failed", message: "Happy Cloud isn't reachable right now." });
                });
        },
        emailCodeResend() {
            if (view?.kind !== "emailCode" || view.busy || view.resending) return;
            if (view.wait || view.resendIn > 0) return;
            emailCodeRequest(view.email, view, true);
        },
        emailChangeOpen() {
            if (view?.kind !== "emailCode" || view.busy) return;
            generation += 1;
            emailSet({ kind: "email", email: view.email });
        },
    };
}
