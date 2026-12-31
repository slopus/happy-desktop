import type { HappyCloudServer } from "./happyCloud";
import type {
    DesktopProfilerRequest,
    DesktopProfilerSnapshot,
    DesktopReactDevtoolsCommand,
    DesktopReactDevtoolsMessage,
} from "./desktopProfiler";
import type {
    CustomTheme,
    HappyAgentPhonePairingHostUpdate,
    HappyCloudDeviceSignInHostUpdate,
    HappyCloudInviteAcceptResult,
    HappyCloudInvitePreviewResult,
    HappyCloudOnboardingChatCall,
    HappyCloudOnboardingChatReply,
} from "happy-desktop-state";
import type { ServerSessionSnapshot } from "./serverRemoteAuthorization";

export type DesktopMode = "local";

export interface DesktopCrash {
    readonly process: "renderer" | "app";
    readonly reason: "crash" | "oom" | "killed" | "launch_failed" | "integrity" | "unknown";
    readonly version: string | null;
}

/** A sign-in the shell lost without the person asking. Never a token or an answer's body. */
export interface DesktopSignInLoss {
    readonly time: number;
    readonly connectionId: string;
    readonly reason:
        | "refused"
        | "server_refused"
        | "refresh_unavailable"
        | "address_changed"
        | "server_unlisted";
    /** The HTTP status that ended it, when an answer did. */
    readonly status: number | null;
    readonly error: string | null;
    /** The sign-ins lost in the minute up to this one, itself included. */
    readonly recentCount: number;
    readonly shellVersion: string;
}

export interface DesktopSignInLosses {
    /** Every loss not taken yet; each is handed over once. */
    take(): Promise<readonly DesktopSignInLoss[]>;
    subscribe(listener: () => void): () => void;
}

/** What the Windows caption buttons stand on: the app's chrome, or a full-window page. */
export type DesktopCaptionGround = "chrome" | "page";

/** Appearance source the Electron shell applies to every local renderer and guest. */
export type DesktopAppearanceMode = "custom" | "dark" | "light" | "midnight" | "system";
/** One image the system clipboard holds as data of its own rather than as a file. */
export type DesktopClipboardImage = {
    readonly mediaType: "image/gif" | "image/jpeg" | "image/png";
    readonly bytes: Uint8Array;
};
export type DesktopScrollbarVisibility = "always" | "automatic";
/** When the shell holds this computer out of system sleep. Follows the agents when absent. */
/** Where a plain click on a web link opens: the side panel's browser tab, or the machine's browser. */
export type DesktopLinkOpenPlacement = "panel" | "browser";
/** When the shell holds this computer out of system sleep. Follows the agents when absent. */
export type DesktopKeepAwakeMode = "on" | "agent" | "off";

/** One team-server sign-in step's outcome, with a sentence to show when it failed. */
export type DesktopServerSignInResult<T> =
    | { readonly ok: true; readonly value: T; readonly accountId?: string }
    | { readonly ok: false; readonly message: string; readonly code: string };

/**
 * One step of Happy Cloud email-code sign-in. A refusal for too many tries
 * (`rate_limited`) says how long until the next one is taken.
 */
export type DesktopHappyCloudEmailCodeResult =
    | { readonly ok: true; readonly accountId?: string }
    | {
          readonly ok: false;
          readonly message: string;
          readonly code: string;
          /** Seconds until another try is taken; only with `rate_limited`. */
          readonly retryAfter?: number;
      };

/** Whether a Happy Cloud server name can be taken, as the accounts API answered. */
export type DesktopHappyCloudAvailability =
    | { readonly available: true }
    | { readonly available: false; readonly reason: "taken" | "reserved" | "invalid" };

/**
 * Happy's runner for one server on this computer: a happy-supervisor process
 * in personal mode, which the shell bundles and runs hidden for as
 * long as the app runs, one per server.
 *
 * - `stopped`: not started yet.
 * - `failed`: it stopped, or could not start; the shell starts it again by itself.
 * - `unsupported`: it cannot run here, such as for a root user.
 */
export type DesktopSupervisorProcess =
    | { readonly kind: "stopped" }
    | { readonly kind: "starting" }
    | { readonly kind: "running"; readonly version: string }
    | { readonly kind: "failed"; readonly message: string }
    | { readonly kind: "unsupported"; readonly message: string };

/**
 * This computer on one Happy Cloud server: that server's own runner and its
 * one link, a private computer of the person there. Never its token.
 */
export interface DesktopSupervisorLink {
    readonly connectionId: string;
    /** This server's own process. */
    readonly process: DesktopSupervisorProcess;
    /**
     * - `starting`: its process has not said its link yet.
     * - `joining`: the shell is getting this computer from the server and connecting it.
     * - `connecting`: joined, dialing or waiting to dial again.
     * - `revoked`: the server removed this computer.
     * - `error`: the link can never work as it is; set it up again. Without a
     *   `computerId`, connecting it failed, and the shell tries again by itself.
     */
    readonly state: "starting" | "joining" | "connecting" | "connected" | "revoked" | "error";
    /** The computer's ID on the server; `null` while starting or joining. */
    readonly computerId: string | null;
    /** Why the last dial failed, or why the link cannot work. */
    readonly message?: string;
}

export interface DesktopSupervisorSnapshot {
    /**
     * The account on this computer every runner works as: the app's own, so
     * agents' commands read and change this account's files.
     */
    readonly user: string;
    /** One per Happy Cloud server the person is signed in to. */
    readonly links: readonly DesktopSupervisorLink[];
}

/** The runner, as the window may ask it about the servers it is signed in to. */
export interface DesktopSupervisor {
    /**
     * This shell's computer access sheet names git sign-ins, so the window may
     * look for them. Absent from shells before it did.
     */
    readonly gitAccess?: true;
    /**
     * This shell's runner runs agents' work on Windows too. Absent from shells
     * whose runner could connect a Windows computer and run nothing on it.
     */
    readonly windowsWork?: true;
    get(): Promise<DesktopSupervisorSnapshot>;
    /** Every change of the process or a link; the first call follows `get`. */
    subscribe(listener: (snapshot: DesktopSupervisorSnapshot) => void): () => void;
    /**
     * Sets this computer up as one of the person's own on a signed-in Happy
     * Cloud server: the shell installs and starts the runner if needed,
     * gets a connect token with its own sign-in, and connects.
     */
    linkAdd(connectionId: string): Promise<DesktopServerSignInResult<void>>;
}

/** The accounts API, asked by the shell with the account's token. */
/** A way into Happy Cloud that its sign-in page can open on directly. */
export type DesktopHappyCloudSignInProvider = "apple" | "github" | "google";

export function desktopHappyCloudSignInProviderIs(
    value: unknown,
): value is DesktopHappyCloudSignInProvider {
    return value === "apple" || value === "github" || value === "google";
}

/** Who the account signed in is, as `GET /v1/me` says. */
export interface DesktopHappyCloudAccount {
    readonly email: string;
    readonly name?: string;
    /**
     * `server_waitlist`: a server this account creates now starts on Happy
     * Cloud's waitlist. Absent, as from a shell from before it could say,
     * it does not, and creating goes straight into the new server.
     */
    readonly serverWaitlist?: boolean;
}

/** The shell's phone pairing; see `HappyAgentPhonePairingHost`, which names one server. */
export interface DesktopHappyCloudPhonePairing {
    /** Makes a code for the server; any code this window had before is stopped. */
    begin(connectionId: string): Promise<HappyAgentPhonePairingHostUpdate>;
    wait(attemptId: string, version: number): Promise<HappyAgentPhonePairingHostUpdate>;
    approve(
        attemptId: string,
        claimId: string,
    ): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    cancel(attemptId: string): Promise<void>;
}

/** The shell's sign-in of this computer from a phone; see `HappyCloudDeviceSignInHost`. */
export interface DesktopHappyCloudDeviceSignIn {
    /** Makes a new request and its code; any request this window had is cancelled. */
    begin(): Promise<HappyCloudDeviceSignInHostUpdate>;
    wait(attemptId: string, version: number): Promise<HappyCloudDeviceSignInHostUpdate>;
    confirm(attemptId: string): Promise<void>;
    cancel(attemptId: string): Promise<void>;
}

/**
 * One of a chat's own pictures, by its SHA-256, read with the account's
 * session: `GET /v1/servers/{serverId}/onboarding-chat/media/{digest}`.
 */
export interface DesktopHappyCloudOnboardingChatMediaCall {
    readonly kind: "media";
    readonly serverId: string;
    readonly digest: string;
}

/** A call of the onboarding chat as the window sends it to the shell. */
export type DesktopHappyCloudOnboardingChatCall =
    | HappyCloudOnboardingChatCall
    | DesktopHappyCloudOnboardingChatMediaCall;

/** A `media` call's body, at status 200: the picture's type and bytes. */
export interface DesktopHappyCloudOnboardingChatMediaBody {
    readonly mime: string;
    readonly bytes: Uint8Array<ArrayBuffer>;
}

/** Public account data only. Keys and both token families stay in the host. */
export interface DesktopHappyCloudProfile extends DesktopHappyCloudAccount {
    readonly id: string;
    /** Changes when a new provider session replaces a previous sign-in. */
    readonly revision: number;
    readonly username?: string;
    readonly signedIn: boolean;
    readonly connections: readonly string[];
}

export interface DesktopHappyCloudAccountsSnapshot {
    readonly profiles: readonly DesktopHappyCloudProfile[];
    readonly protectedStorage: boolean;
}

export interface DesktopHappyCloudAccounts {
    get(): Promise<DesktopHappyCloudAccountsSnapshot>;
    subscribe(listener: () => void): () => void;
    signOut(accountId: string): Promise<void>;
}

export interface DesktopHappyCloud {
    /** Absent on hosts with the single-use Cloud sign-in. */
    readonly accounts?: DesktopHappyCloudAccounts;
    /**
     * Who the signed-in account is. Absent on a shell from before it could
     * say; the window then knows the address only from email sign-in.
     */
    accountRead?(accountId?: string): Promise<DesktopServerSignInResult<DesktopHappyCloudAccount>>;
    serversList(
        accountId?: string,
    ): Promise<DesktopServerSignInResult<readonly HappyCloudServer[]>>;
    /**
     * The account's servers with whether its onboarding chat is on, from the
     * same `GET /v1/servers`. Absent on a shell from before the chat, where
     * the window lists with `serversList` and the chat is off.
     */
    serversRead?(accountId?: string): Promise<
        DesktopServerSignInResult<{
            readonly servers: readonly HappyCloudServer[];
            /** New accounts make a temporary server and chat, instead of naming one. */
            readonly onboardingChat: boolean;
            readonly serverWaitlist?: boolean;
            readonly revision?: number;
        }>
    >;
    /**
     * Sends one call of the onboarding chat with the account's bearer and
     * answers the account API's status and body untouched; the window reads
     * them. A server in a body is seen as the account's, for `serverConnect`.
     * Absent with `serversRead`.
     */
    onboardingChatCall?(
        call: DesktopHappyCloudOnboardingChatCall,
        accountId?: string,
    ): Promise<HappyCloudOnboardingChatReply>;
    /**
     * A `message` call may send several options (`option_ids`). Absent on a
     * shell from before it, where the window offers one option at a time.
     */
    readonly onboardingChatPicks?: true;
    /**
     * `onboardingChatCall` takes `media`, answering the bytes as
     * `DesktopHappyCloudOnboardingChatMediaBody`. Absent on a shell from before it.
     */
    readonly onboardingChatMedia?: true;
    /**
     * The origin of a loopback page whose `/youtube/<id>?start=<s>` holds
     * YouTube's embedded player and passes its messages up, for a window that
     * cannot frame the player itself: a `file:` document sends YouTube no
     * Referer, and YouTube refuses to play (error 153). Absent on a shell from
     * before it, and on a window with an `http(s)` origin of its own.
     */
    youtubeEmbedOrigin?(): Promise<string>;
    availability(
        name: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<DesktopHappyCloudAvailability>>;
    /**
     * Creates a server named `name`. `idempotencyKey` is one create the
     * person asked for, the same on every attempt of it; a repeat answers
     * the server it made.
     */
    serverCreate(
        name: string,
        idempotencyKey: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<HappyCloudServer>>;
    serverJoin(
        name: string,
        code: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<HappyCloudServer>>;
    /**
     * Signs in to a server the account was seen to belong to, by its ID, with
     * tokens the accounts service issues; lists it as a connection of this
     * app and answers its connection ID. On hosts with `accounts`, the
     * account session stays available for its other servers.
     */
    serverConnect(serverId: string, accountId?: string): Promise<DesktopServerSignInResult<string>>;
    /**
     * This shell supports the onboarding chat: `serverConnect` keeps the
     * account session while the server's onboarding chat is open. Absent on a
     * shell from before, which spends it there too; the window then treats
     * the chat as off and shows the usual onboarding screens.
     */
    readonly onboardingChat?: true;
    /** A listed server's picture as a `data:` URL, or `undefined` when it can't be read. */
    imageRead(serverId: string, accountId?: string): Promise<string | undefined>;
    /** Revokes the server's sign-in at Happy Cloud and takes it off this app's list. */
    serverRemove(name: string, connectionId?: string): Promise<void>;
    /** Revokes the server's sign-in and forgets the kept copy; the server stays listed. */
    serverSignOut(name: string, connectionId?: string): Promise<void>;
    /**
     * Whether Happy Cloud sign-ins outlive a restart: only where the
     * operating system can encrypt them.
     */
    signInsKept(): Promise<boolean>;
    /** Forgets the account's pass; added servers stay signed in. */
    accountSignOut(): Promise<void>;
    /** Signs in to a test account; the shell sends the password to accounts and keeps none of it. */
    passwordSignIn(login: string, password: string): Promise<DesktopServerSignInResult<void>>;
    /**
     * Has Happy Cloud email a one-time sign-in code. Absent on a shell from
     * before email sign-in, where the window offers no such way in.
     */
    emailCodeStart?(email: string): Promise<DesktopHappyCloudEmailCodeResult>;
    /**
     * Signs in to the account with the emailed code; the shell holds the pass
     * like password sign-in's. Absent with `emailCodeStart`.
     */
    emailCodeVerify?(email: string, code: string): Promise<DesktopHappyCloudEmailCodeResult>;
    /**
     * What an invitation is to, asked of Happy Cloud by its token with no
     * account. Absent on a shell from before invitations opened in the app,
     * where the window says the app needs an update.
     */
    invitePreview?(token: string): Promise<HappyCloudInvitePreviewResult>;
    /**
     * Accepts an invitation as the signed-in account; the shell then knows the
     * server as one of the account's, for `serverConnect`. Absent with
     * `invitePreview`.
     */
    inviteAccept?(token: string, accountId?: string): Promise<HappyCloudInviteAcceptResult>;
    /**
     * Signs a phone in to a Happy Cloud server this computer is signed in to,
     * from setup's phone step. The shell keeps the server's sign-in and the
     * pairing's secret; the window gets the code's link, the emoji and how it
     * ends. Absent on a shell from before it could, where the step offers the
     * stores' codes.
     */
    readonly phonePairing?: DesktopHappyCloudPhonePairing;
    /**
     * Signs this computer in to a Happy Cloud server by a QR code a signed-in
     * phone approves. The shell keeps the request's keys, the phone's grant
     * and the server's tokens; the window gets the code's link, the emoji,
     * the account and server to confirm, and how it ends. Absent on a shell
     * from before it could, where the welcome offers only this computer's
     * own sign-in.
     */
    readonly deviceSignIn?: DesktopHappyCloudDeviceSignIn;
    /**
     * Happy's runner on this computer. Absent on a shell from before it ran
     * one, where the window copies the setup command instead.
     */
    readonly supervisor?: DesktopSupervisor;
}

export interface DesktopCloudAuthConfiguration {
    readonly environment: "production" | "staging";
    readonly redirectUri: string;
}

/** Access granted to a newly created local Happy Agent session. */
export type DesktopPermissionMode = "auto" | "workspace_write" | "read_only" | "full_access";

/** One provider-qualified model identity in desktop preferences. */
export interface DesktopModelIdentity {
    readonly providerId: string;
    readonly modelId: string;
}

/** The explicit model and effort a new desktop session starts with. */
export interface DesktopDefaultModel extends DesktopModelIdentity {
    readonly effort?: string;
}

/** The choices most recently made while using one provider-qualified model. */
export interface DesktopModelPreference extends DesktopModelIdentity {
    readonly lastEffort?: string;
    /** The exact agent-owned tier ID; null selects the agent's labeled default route. */
    readonly lastSpeed: string | null;
}

/**
 * Machine-local desktop preferences. Theme, scrollbar behavior, and explicit
 * title motion belong here because they must survive every window and Happy
 * Agent lifetime. Model ids are provider-qualified because the same model can
 * be offered through more than one account/provider.
 */
export interface DesktopConfig {
    readonly appearance: DesktopAppearanceMode;
    readonly customTheme?: CustomTheme;
    readonly defaultModel?: DesktopDefaultModel;
    readonly defaultEffort: string;
    readonly defaultPermissionMode: DesktopPermissionMode;
    readonly keepAwake?: DesktopKeepAwakeMode;
    readonly lastPickedModel?: DesktopModelIdentity;
    /** Where a clicked link opens; the side panel when absent. */
    readonly linkOpen?: DesktopLinkOpenPlacement;
    readonly modelPreferences: readonly DesktopModelPreference[];
    /** Explicit opt-in to Desktop and Happy Agent preview releases, off when absent. */
    readonly previewUpdatesEnabled?: boolean;
    readonly scrollbarVisibility: DesktopScrollbarVisibility;
    readonly titleShimmerEnabled?: boolean;
    readonly version: 1;
    /**
     * The person went on without the Windows sandbox. Nothing asks Windows to
     * set it up, and agents on this machine's Happy Agent run with Full access only.
     */
    readonly windowsSandbox?: "skipped";
}

export type DesktopStartRequest = { mode: "local" };

export type DesktopTopology = {
    id: string;
    mode: "local";
};

export interface DesktopTopologyTarget {
    detail: string;
    id: string;
    kind: "local" | "remote";
    label: string;
    mode: DesktopMode;
}

export type DesktopActiveTarget = DesktopTopologyTarget & {
    authentication: "happyAgent";
    mode: "local";
    happyAgentVersion: string;
    /**
     * Renderer-facing base URL (`http://happy-agent` in Electron). The renderer's
     * connection loader probes `${happyAgentHttpUrl}/health` directly; this is the
     * only channel the renderer uses to reach the local daemon.
     */
    happyAgentHttpUrl: string;
};

export interface DesktopUpdateSnapshot {
    availableVersion?: string;
    /** Share of the update downloaded so far, 0 to 1, while `downloading`. */
    downloadedFraction?: number;
    message?: string;
    /** `unsupported` is an app that cannot update itself; `message` says why. */
    status:
        | "idle"
        | "checking"
        | "available"
        | "downloading"
        | "downloaded"
        | "error"
        | "unsupported";
}

/**
 * One Happy Agent version this machine can run: either published for this
 * platform, already downloaded here, or both. `downloaded` is what decides
 * whether choosing it needs the network.
 */
export interface DesktopDaemonVersion {
    readonly downloaded: boolean;
    readonly prerelease: boolean;
    readonly version: string;
}

/**
 * One agent the daemon is still waiting on, and the stage it is finishing.
 * Reported by the daemon itself; Happy never infers what an agent is doing.
 */
export interface DesktopDrainAgent {
    readonly id: string;
    readonly stage: "inference" | "tools" | "compaction" | "settlement";
}

/**
 * Why the daemon is being taken down and brought back.
 *
 * All are the same sequence and the same screen; only the words differ,
 * because arriving on a newer version and arriving back on the one you were
 * already running are different things to be told. `reload` is a restart this
 * app did not start: `happy-agent reload`, run from a terminal or by an agent,
 * reported through the `reload.json` it writes. It cannot be cut short here.
 */
export type DesktopDaemonRestartReason = "install" | "restart" | "reload";

/** One runtime component whose admitted work has not drained yet. */
export interface DesktopDrainComponent {
    readonly name: string;
    /** Exact number of operations still holding this component open. */
    readonly count: number;
    /** Bounded, ID-sorted agent detail, present only for an agent component. */
    readonly agents?: readonly DesktopDrainAgent[];
    /** More agents are waiting than the daemon listed. */
    readonly truncated?: boolean;
}

/** The steps a restart runs through, in the order it runs them. */
export type DesktopDaemonRestartStep = "draining" | "stopping" | "starting" | "reconnecting";

/**
 * Where a deliberate agent restart has got to.
 *
 * The daemon owns every one of these facts: it publishes its own drain mode and
 * what is still finishing, so the screen reports rather than estimates. The one
 * quantity here is the drain's, and it is a count of open work rather than a
 * prediction — the daemon knows what it is still holding and how much it was
 * holding at the worst, and nothing beyond that is claimed.
 */
export type DesktopDaemonInstall =
    /**
     * No restart is running, which is also how a finished one ends. There is no
     * "done": the window comes back the moment the agent is serving again, and
     * a phase whose only content is that it worked would only be something to
     * click through.
     */
    | { readonly phase: "idle" }
    /** Asking the daemon to stop admitting new work. */
    | {
          readonly phase: "draining";
          readonly reason: DesktopDaemonRestartReason;
          readonly version: string;
          /**
           * When the whole restart began, in epoch milliseconds. Every running
           * step carries it, so a window shows how long it has been going from
           * the restart's own start rather than from when it began watching.
           */
          readonly startedAt?: number;
          readonly waitingFor: readonly DesktopDrainComponent[];
          /**
           * The most open work this drain has been holding at once.
           *
           * The screen shows how far the drain has got as the share of this that
           * has since finished, so it is counted here — by the one place that
           * has watched the drain from its first report — rather than guessed
           * from whatever the window happened to see first.
           */
          readonly waitingPeak: number;
          /**
           * The wait has run long enough to be worth offering a way out of.
           *
           * It is published rather than timed in the window, so the offer appears
           * because the drain really has been going that long — not because a
           * component happened to mount ten seconds ago.
           */
          readonly killable: boolean;
      }
    /** Everything drained; the daemon is being asked to exit. */
    | {
          readonly phase: "stopping";
          readonly reason: DesktopDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          /** The drain was cut short, so work was interrupted rather than finished. */
          readonly killed: boolean;
      }
    /** The binary is starting. */
    | {
          readonly phase: "starting";
          readonly reason: DesktopDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
      }
    /** The daemon answered and Happy is reconnecting to it. */
    | {
          readonly phase: "reconnecting";
          readonly reason: DesktopDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          /**
           * When the restart itself finished, in epoch milliseconds, when it
           * was reported: a reload says so in its `reload.json`.
           */
          readonly finishedAt?: number;
      }
    | {
          readonly phase: "error";
          readonly reason: DesktopDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          readonly message: string;
          /**
           * The step that was running when it failed. The sequence knows this;
           * the message alone would leave the screen guessing where it stopped.
           */
          readonly failedAt: DesktopDaemonRestartStep;
      };

/**
 * A Happy Agent release archive, while its bytes are arriving.
 *
 * Both numbers are counted rather than estimated. The release manifest declares
 * the archive's exact size — the download already refuses anything that does not
 * match it — and the same pass that hashes each chunk on its way to disk tallies
 * it, so this is a report of what has happened rather than a prediction.
 *
 * It exists only while an archive is genuinely being fetched. Before the first
 * byte the size is not yet known, and after the last one the work that remains
 * is verifying and unpacking, which take no measurable time and have no honest
 * fraction; a bar that idled at either end would be inventing one.
 */
export interface DesktopDaemonDownload {
    readonly receivedBytes: number;
    readonly totalBytes: number;
}

/**
 * Why starting Happy Agent failed, as a fixed code beside the displayable
 * error. Absent where no fixed code applies; the message is never classified.
 */
export type DesktopStartFailureCode =
    | "start_timeout"
    /**
     * This machine's data was written by a newer Happy Agent than the one
     * Happy would run: the daemon refused it (exit 65), or Happy refused to run
     * a release older than the data allows. Only an update changes the answer,
     * so it is never retried.
     */
    | "data_newer";

/**
 * Why finding or fetching a Happy Agent release failed, by where it stopped.
 * Set where the failure is raised, never read from its message.
 */
export type DesktopDownloadFailureCode =
    /** GitHub's API refused the release lookup for its rate limit. */
    | "release_lookup_rate_limited"
    /** The release lookup answered with another HTTP error, timed out, or was unreadable. */
    | "release_lookup_failed"
    /** GitHub lists no usable release for this machine and channel. */
    | "release_unavailable"
    /** The request never got a response: DNS, connect, proxy, or TLS. */
    | "network_unreachable"
    /** The archive stopped arriving part-way and every resume failed. */
    | "transfer_interrupted"
    /** The archive stalled or ran out of time on every attempt. */
    | "transfer_timeout"
    /** The archive's host answered with an HTTP error. */
    | "transfer_http_error"
    /** The archive's size or checksum did not match its release. */
    | "integrity_mismatch"
    /** The disk is full. */
    | "disk_full"
    /** A file was locked or access was denied, as an antivirus scan does to a new executable. */
    | "filesystem_locked"
    /** Unpacking the archive failed or found something other than one binary. */
    | "extract_failed"
    /** Another process held the install lock for the whole wait. */
    | "install_lock_timeout"
    /** A failure of this download with no closer code. */
    | "unclassified";

/** How far a failed download got before it stopped. */
export interface DesktopDaemonDownloadFailure {
    /** Requests made for the archive, resumes included; 0 when it failed before asking. */
    readonly attempts: number;
    readonly receivedBytes: number;
    /** The archive's declared size; 0 when it failed before one was known. */
    readonly totalBytes: number;
}

/** The machine the shell runs on, as far as anything may know it. */
export interface DesktopSystem {
    /** The bare OS version number (`15.6.0`, `10.0.26100`); null where the OS reports more than a number. */
    readonly osVersion: string | null;
    /** The shell's own architecture. */
    readonly arch: "arm64" | "x64" | "other";
}

/** The machine-local Happy Agent installation and the daemon currently serving it. */
export interface DesktopDaemonSnapshot {
    readonly availableVersion?: string;
    /** The archive on its way here, while `operation` is `downloading`. */
    readonly download?: DesktopDaemonDownload;
    readonly error?: string;
    /** The fixed code for `error`, when it has one. Cleared with `error`. */
    readonly errorCode?: DesktopStartFailureCode | DesktopDownloadFailureCode;
    /** How far the download behind `error` got, when a download failed. Cleared with `error`. */
    readonly downloadFailure?: DesktopDaemonDownloadFailure;
    readonly installation: "missing" | "installed";
    readonly installedVersion?: string;
    readonly managed: boolean;
    readonly message?: string;
    /**
     * What the controller is doing. `installing` is the first start alone —
     * selecting a verified release on a machine that has none and launching it.
     * It is kept apart from `downloading` because fetching bytes is harmless and
     * automatic, while selecting and running them follows the person's action.
     */
    readonly operation: "idle" | "checking" | "downloading" | "installing" | "upgrading";
    readonly runtime: "stopped" | "starting" | "ready";
    readonly updateAvailable: boolean;
    /**
     * Every version that can be chosen, newest first. Empty until the first
     * catalog read answers; a version downloaded here always appears, even when
     * GitHub no longer lists it.
     */
    readonly versions: readonly DesktopDaemonVersion[];
    /**
     * The downloaded version waiting to be selected: the first version on a
     * machine with no agent, or one newer than the running daemon. Its presence
     * is the whole condition for offering start/install: the verified bytes are
     * already on this machine.
     */
    readonly readyVersion?: string;
    /** A restart the person asked for, while it is happening. */
    readonly install: DesktopDaemonInstall;
}

export type DesktopRuntimeSnapshot =
    | {
          phase: "choosing";
          targets: readonly DesktopTopologyTarget[];
          update: DesktopUpdateSnapshot;
      }
    /**
     * Nobody has asked this computer to run a Happy Agent, so none is started:
     * someone who uses only Happy Cloud never has one. Setting one up is the
     * person's explicit `runtimeStart`.
     */
    | {
          phase: "off";
          /**
           * Where the window reaches the connections this app makes itself,
           * Happy Cloud's servers, with no Happy Agent behind it. Absent when
           * this shell has no such route.
           */
          directHttpUrl?: string;
          targets: readonly DesktopTopologyTarget[];
          update: DesktopUpdateSnapshot;
      }
    | {
          phase: "starting";
          message: string;
          request: DesktopStartRequest;
          targets: readonly DesktopTopologyTarget[];
          update: DesktopUpdateSnapshot;
      }
    | {
          phase: "ready";
          activeTarget: DesktopActiveTarget;
          activeTargetId: string;
          connectionId: number;
          mode: DesktopMode;
          targets: readonly DesktopTopologyTarget[];
          update: DesktopUpdateSnapshot;
      }
    | {
          phase: "error";
          message: string;
          /** The fixed code for `message`, when it has one. */
          code?: DesktopStartFailureCode;
          request: DesktopStartRequest;
          retryable: boolean;
          /**
           * Another attempt is running right now, started from this failure. The
           * failure stays published so the window can keep the screen the person
           * is reading and put the waiting on its retry control instead.
           */
          retrying?: boolean;
          targets: readonly DesktopTopologyTarget[];
          update: DesktopUpdateSnapshot;
      };

/**
 * The window chrome the renderer cannot observe for itself. macOS full screen
 * hides the traffic lights without changing any CSS display mode, so the shell
 * would otherwise keep reserving the lane they left behind.
 */
export interface DesktopWindowState {
    readonly fullScreen: boolean;
}

/** One native keyboard event relayed from an embedded browser/preview guest. */
export interface DesktopGuestKeyEvent {
    readonly altKey: boolean;
    readonly code: string;
    readonly ctrlKey: boolean;
    readonly isComposing: boolean;
    readonly key: string;
    readonly location: number;
    readonly metaKey: boolean;
    readonly repeat: boolean;
    readonly shiftKey: boolean;
    readonly type: "keydown" | "keyup";
}

export type DesktopDebugTargetStatus =
    | "stopped"
    | "starting"
    | "running"
    | "stopping"
    | "unavailable"
    | "error";

/** One live debugger attachment point owned by the native shell. */
export interface DesktopDebugTargetSnapshot {
    readonly error?: string;
    readonly status: DesktopDebugTargetStatus;
    readonly url?: string;
}

/** The three runtimes an external CDP client can attach to from Dev Tools. */
export interface DesktopDebugSnapshot {
    readonly daemonConnected: boolean;
    readonly daemon: DesktopDebugTargetSnapshot;
    readonly main: DesktopDebugTargetSnapshot;
    readonly renderer: DesktopDebugTargetSnapshot;
    readonly supported: boolean;
}

/** Native renderer profiling is separate from debugger endpoint lifetimes. */
export type DesktopProfilerStartRequest = DesktopProfilerRequest;

/** What Dev tools saves to a file so its path can be copied: every store snapshot, or the state log. */
export type DesktopDiagnosticsKind = "raw-state" | "state-log";

/**
 * What a development build calls itself. A packaged Happy reports none: only a
 * build run from a checkout has to be told apart from the other one beside it.
 */
export interface DesktopBuildIdentity {
    readonly branch: string;
    /** Short name for this checkout: its worktree directory, its branch, or "dev". */
    readonly label: string;
    /** Absolute path of the checkout, which is the detail worth copying. */
    readonly path: string;
}

/** Launch argument prefix carrying `DesktopBuildIdentity` JSON into the preload. */
export const buildIdentityArgument = "--happy-build-identity=";

/** Launch argument prefix carrying the native app's version into the preload. */
export const appVersionArgument = "--happy-app-version=";

/** Launch argument prefix carrying this installation's ID into the preload. */
export const installIdArgument = "--happy-install-id=";

/** Launch argument saying this shell signs in to and talks to Happy Cloud itself. */
export const happyCloudArgument = "--happy-cloud";

/** Main chooses this identity before the application document exists. */
export const liveWindowArgument = "--happy-live-window=";

/** Launch argument enabling renderer-local diagnostics in an explicit debug window. */
export const debugMetricsArgument = "--happy-debug-metrics";

/** Launch argument saying this run was started with `DO_NOT_TRACK` set. */
export const doNotTrackArgument = "--happy-do-not-track";

/**
 * Where local first-run setup currently stands. The stage is always derived from
 * what this machine actually has — a Node runtime, an installed agent, a
 * connected daemon — plus the choices already recorded durably, so a restart, a
 * reinstall that keeps user data, or an interrupted install resumes at the same
 * stage or at the nearest truthful earlier one rather than at a remembered step
 * that may no longer be true.
 */
export type LocalOnboardingStage =
    /** The local runtime is not active yet, so setup has nothing to inspect. */
    | "inactive"
    /** The login-shell probe has not answered yet. */
    | "checking"
    /** No Node runtime; Happy cannot install one, so the person is asked to. */
    | "nodeMissing"
    /** Happy Agent is not installed yet; the renderer downloads and starts it automatically. */
    | "daemonDownload"
    /**
     * The agent that was just fetched is being started, and Happy is reaching it
     * for the first time.
     *
     * It is the tail of `daemonDownload` rather than a step of its own: nobody
     * asked for it, there is nothing to decide, and it is shown on the same
     * screen. It exists because the alternative was reporting the connection
     * Happy had not made yet as a connection that had failed — with the reason
     * the machine gave before the agent was installed, which by then was untrue.
     */
    | "daemonStarting"
    /** The agent exists; the normal user daemon is being started or connected to. */
    | "connecting"
    /** The daemon could not be reached; the desktop runtime carries the reason. */
    | "connectFailed"
    /**
     * Happy Agent is installed and working, but no coding assistant on this machine is
     * signed in, so it has nothing to run a session with. Kept apart from
     * `connectFailed` because nothing is broken: this is the last ordinary step
     * of setting the machine up, and it clears itself the moment an assistant is
     * signed in.
     */
    | "providersMissing"
    /**
     * Happy has just installed and started the agent, and reports which coding
     * assistants this machine turned out to have.
     *
     * Shown once per install, whether or not anything is missing, and passed by
     * the one button on it. It is a report rather than a question: the machine
     * was read while the agent was being fetched, and this is the only moment
     * that answer is worth anybody's attention.
     */
    | "assistantsFound"
    /**
     * Windows' sandbox still needs setting up, and only the person can start
     * it: setup opens Windows' administrator prompt. Comes after Subscriptions,
     * for first runs and returning machines alike, because agents cannot run
     * commands in Auto until it is done. The person may skip it instead, for
     * Full access only.
     */
    | "sandbox"
    /**
     * The first step of the sequence, revisited. Nothing is owed here: setup
     * already finished this work, and the step exists so a person can go back
     * and see what Happy put on their machine.
     */
    | "agentReady"
    /** Happy Agent Connect is resolving the daemon-owned onboarding status. */
    | "examining"
    /** Everything else is settled and this Happy Agent is demonstrably unused. */
    | "project"
    | "complete";

/**
 * How much is known about whether the connected Happy Agent has been used before.
 *
 * It is deliberately not a boolean with an absent third case: "not read yet"
 * and "could not be read" are different from "this Happy Agent is new", and only the
 * last of them may ever lead to Happy registering anything in someone's Happy Agent.
 */
export type LocalOnboardingFreshness =
    /** No authoritative answer yet for the Happy Agent currently connected. */
    | "checking"
    /** This Happy Agent holds no project of its own: it has never been used.  */
    | "fresh"
    /** This Happy Agent already holds projects, archived or not. */
    | "used"
    /** Its catalog could not be read, so nothing may be concluded from it. */
    | "error";

/** The Node runtime the user's login shell resolves, when it resolves one. */
export interface LocalOnboardingNode {
    readonly path: string;
    /** As `node --version` reported it, for example `v22.11.0`. */
    readonly version: string;
}

/**
 * The command-line assistants Happy sets a machine up with.
 *
 * Three, named here once. Happy Agent can be taught to run others and says so in its own
 * settings; setup deliberately asks about these and stops, because a first run
 * is not the place to survey a field — it is the place to get one assistant
 * working.
 */
export type LocalAssistantId = "claude" | "codex" | "grok";

/** What the login-shell probe found out about one assistant. */
export interface LocalAssistantState {
    readonly id: LocalAssistantId;
    /** Where the machine keeps the command, when the machine has it at all. */
    readonly command?: string;
    /**
     * Only what the machine can actually answer: the command is here, or it is
     * not. Whether a present command is signed in is Happy Agent's question rather than
     * the shell's, so it is not claimed here — the stage supplies that, because
     * `providersMissing` is itself Happy Agent's answer that none of them works.
     */
    readonly status: "found" | "missing";
    /**
     * Found only through a PATH entry this process did not start with, or at
     * its installer's default location: an install made while Happy was open.
     */
    readonly pathRefreshed?: true;
}

/**
 * Which other coding apps this machine has, from bounded read-only file checks.
 * `null` means Happy could not tell, or has no verified signal on this OS.
 */
export interface LocalAppsSnapshot {
    readonly claudeDesktop: boolean | null;
    /** The Codex desktop app, now the ChatGPT app; ChatGPT Classic does not count. */
    readonly codexDesktop: boolean | null;
    /** Google Antigravity or Antigravity IDE. */
    readonly antigravityApp: boolean | null;
    /** Google Antigravity's `agy` command. */
    readonly agyCli: boolean | null;
}

/** The shell the official install commands are written for on this machine. */
export type LocalInstallShell = "powershell" | "posix";

export interface LocalOnboardingSnapshot {
    readonly stage: LocalOnboardingStage;
    readonly node?: LocalOnboardingNode;
    /**
     * Whether the Happy Agent connected right now has ever been used. Happy Agent publishes no
     * first-run flag, so this is read from its catalog and is re-read for every
     * connection: a replaced Happy Agent data directory is a different answer, and a
     * remembered one would let setup skip or repeat itself untruthfully.
     */
    readonly freshness: LocalOnboardingFreshness;
    /** The Git folder most recently opened as a project, for display only. */
    readonly projectPath?: string;
    /** True while this process is doing the current stage's work. */
    readonly busy: boolean;
    /**
     * The Happy Agent archive arriving right now, at `daemonDownload` and only
     * there. Setup is the one place a first download is worth watching — it is
     * the whole reason the window is being held — so the counted bytes are
     * carried here rather than left for the screen to guess at from a sentence.
     */
    readonly download?: DesktopDaemonDownload;
    /** Displayable detail for the current stage: why it failed, or what to do. */
    readonly message?: string;
    /**
     * The three assistants setup looks for, each with what this machine holds
     * and what Happy Agent can do with it. Present only at `providersMissing`.
     */
    readonly assistants?: readonly LocalAssistantState[];
    /** Present with `assistants`: the shell their install commands are written for. */
    readonly installShell?: LocalInstallShell;
    /** Present with `assistants` once this machine's other coding apps were looked for. */
    readonly localApps?: LocalAppsSnapshot;
    /** An attempt to reach Happy Agent is running, started from a failed stage. */
    readonly retrying?: boolean;
    /**
     * Where the sequence actually stands, when `stage` is a finished step
     * someone went back to. The step bar draws the work already done from
     * this, so a revisit lights an earlier step without unwinding the rest.
     */
    readonly reachedStage?: LocalOnboardingStage;
    /** Present at `sandbox`. */
    readonly sandbox?: LocalOnboardingSandbox;
    /** The Windows sandbox step belongs to this machine's sequence, done or not. */
    readonly sandboxStep?: true;
}

/** The Windows sandbox step, while it is the current one. */
export interface LocalOnboardingSandbox {
    /** Setup the person started is running, and Windows' prompt may be open. */
    readonly settingUp: boolean;
    /** How the last attempt ended, when it did not finish. */
    readonly previousAttempt?: "cancelled" | "failed";
}

/** A step of first-run setup a person may deliberately return to. */
export type LocalOnboardingStepBack = "setup" | "subscriptions";

/**
 * One file a window of its own is showing, as that window is allowed to see it:
 * an address on one of this process's own Happy Agent proxies, and the workspace path
 * read back out of it. Never a daemon endpoint, a token, or a path on disk the
 * window could read for itself.
 *
 * Whether it is a picture or a recording is not carried here either. The window
 * decides that from the path it was given, which came out of the address this
 * process already validated — a separately supplied kind would be a second claim
 * about one file, and the only thing a second claim can do is disagree.
 */
export interface DesktopMediaPreview {
    readonly url: string;
    readonly path: string;
}

/**
 * HTTP result of one committed browser-guest navigation. Only the main process
 * sees a guest's response code, so it forwards it to the renderer keyed by the
 * guest's `webContents` id; a renderer tab claims the events for its own guest.
 */
export interface DesktopBrowserStatus {
    readonly guestId: number;
    readonly url: string;
    readonly status: number;
    readonly statusText: string;
}

/** The agent a browser tab is opened for, asked once which network it uses. */
export interface DesktopBrowserProxyTarget {
    /** Null names the host; otherwise the host-published connection identity. */
    readonly connectionId: string | null;
    readonly workspaceId: string;
    readonly agentId: string;
}

/**
 * One compute network a browser tab is bound to for its whole life. Its
 * cookies, storage, and route belong to the network, so every tab bound to it
 * shares them, whichever agent named it.
 */
export interface DesktopBrowserNetwork {
    /** Null names the host; otherwise the host-published connection identity. */
    readonly connectionId: string | null;
    /** Opaque, minted by Happy Agent. */
    readonly networkId: string;
    /**
     * Names a live artifact the page is. It gets a profile of that artifact's
     * own, kept across restarts and shared with no tab, page, or other
     * artifact: its cookies and storage belong to the artifact alone.
     */
    readonly artifactId?: string;
    /**
     * Names the computer a link opened. A network follows its agent, so what a
     * page on one computer's `localhost` stores is kept from another computer's.
     */
    readonly computerId?: string;
}

/**
 * A request to open a network's profile. A workspace tab names the agent it
 * was opened for, so a network this run has not resolved yet can be asked
 * about: whether the network is this computer's own decides whether the
 * profile loads its pages directly.
 */
export interface DesktopBrowserProfileRequest extends DesktopBrowserNetwork {
    readonly agent?: {
        readonly workspaceId: string;
        readonly agentId: string;
    };
}

/**
 * Happy Agent refused a profile's network as not found (404). A network can be
 * missing only until its agent is asked for it again, as a container's is after
 * a restart, so the tabs on this partition may ask once and retry.
 */
export interface DesktopBrowserNetworkMissing {
    readonly partition: string;
}

/** A page a workspace browser guest asked to open, for the guest's own tab to place. */
export interface DesktopBrowserPopup {
    readonly guestId: number;
    readonly url: string;
}

/**
 * A recent tunnel failure for the address a workspace browser guest's main
 * frame failed to load, in the daemon's or the agent's own words. Chromium
 * itself only says ERR_TUNNEL_CONNECTION_FAILED.
 */
export interface DesktopBrowserTunnelFailure {
    readonly guestId: number;
    readonly url: string;
    readonly message: string;
    /**
     * Present when the agent's server refused the tunnel because the agent's
     * compute is away, from the refusal's own code; the tab then closes
     * instead of showing a failed page.
     */
    readonly refusal?: DesktopBrowserRefusal;
}

/**
 * Why an agent's server refused its network's tunnels: the agent's compute
 * was detached, or the computer it runs on is offline.
 */
export type DesktopBrowserRefusal = "computeDetached" | "computeOffline";

/** User-initiated navigation; guest pages never receive this bridge. */
export type DesktopBrowserCommand =
    | { readonly action: "load"; readonly url: string }
    | { readonly action: "back" | "forward" | "reload" | "stop" }
    /** Opens developer tools for a live artifact's page, never for Happy's own window. */
    | { readonly action: "devtools" };

/**
 * One step in the life of one main-frame document inside an HTML preview guest.
 *
 * A preview reloads in place whenever the file behind it changes, so one guest
 * shows many documents and its `webContents` id identifies the guest, never the
 * page. `navigationId` is what identifies the page: it is monotonic per guest,
 * counts up once for every new document the main frame starts loading, and is
 * stamped on every step of that document's life.
 *
 * The steps are published by the main process on one channel, in the order that
 * process observed them, so a view never has to guess whether a response code
 * belongs to the document it is showing or to the one before it.
 */
export type DesktopPreviewNavigationStep =
    | {
          /** A new document has begun loading in the main frame. */
          readonly phase: "started";
          readonly url: string;
      }
    | {
          /** The document committed, with the response the server gave for it. */
          readonly phase: "responded";
          readonly url: string;
          /** `-1` for a navigation that is not HTTP. */
          readonly status: number;
          readonly statusText: string;
      }
    | {
          /** The document and everything it pulled in finished loading. */
          readonly phase: "loaded";
          readonly url: string;
      }
    | {
          /** The main frame's load failed outright; nothing committed. */
          readonly phase: "failed";
          readonly url: string;
          readonly code: number;
          readonly description: string;
      }
    | {
          /** The process drawing the page ended. */
          readonly phase: "gone";
          readonly url: string;
          readonly reason: string;
      };

/**
 * A request to move through this window's navigation stack, from the inputs an
 * OS offers: the mouse's side buttons, the trackpad swipe, the menu items. Only
 * the main process sees them, and none says *where* to go — only which
 * direction. The window holds the stack and decides what that lands on.
 */
export type DesktopNavigationStep = {
    readonly direction: "back" | "forward";
};

export type DesktopPreviewNavigation = DesktopPreviewNavigationStep & {
    readonly guestId: number;
    readonly navigationId: number;
};

/** Where the shell draws the macOS traffic lights: the first light's top-left, in window points. */
export type DesktopTrafficLightPosition = { readonly x: number; readonly y: number };

/**
 * The macOS traffic lights stand on the window's ground, one card gap (8pt)
 * down and in from where a bare 40pt title band would put them, so they share
 * a line with the header row of the card beside them.
 */
export const desktopMacosTrafficLightPosition: DesktopTrafficLightPosition = {
    x: 14 + 8,
    y: (40 - 14) / 2 + 8,
};

/**
 * What the system says about a call's microphone: `granted`, or turned off
 * for Happy in macOS's privacy settings (`denied`, which the person can turn
 * on), or held off by a profile they cannot change (`restricted`).
 */
export type DesktopCallMicrophoneAccess = "granted" | "denied" | "restricted";

export interface HappyDesktopBridge {
    /** Native window identity; absent from the browser development bridge. */
    readonly liveWindowId?: string;
    /** An enabled feature and an explicit Start are required before a GPT-Live session starts. */
    liveMicrophoneStart?(input: { readonly enabled: true }): Promise<void>;
    /** Ends permission to start GPT-Live sessions; graceful call settlement remains with the renderer. */
    liveMicrophoneRevoke?(): Promise<void>;
    /**
     * Lets this window's own document capture the microphone for a voice call
     * until `callMicrophoneRevoke`, asking macOS the first time. GPT-Live is
     * not started. Absent from a shell that predates calls.
     */
    callMicrophoneStart?(): Promise<DesktopCallMicrophoneAccess>;
    /** Ends the call's permission to capture the microphone. */
    callMicrophoneRevoke?(): Promise<void>;
    /** Opens System Settings › Privacy & Security › Microphone; macOS only. */
    callMicrophoneSettingsOpen?(): Promise<void>;
    /**
     * This window's development identity, absent in a packaged build. It is a
     * plain value rather than a call because the window is one build for its
     * whole life: the shell has it before the first frame and it never changes.
     */
    readonly buildIdentity?: DesktopBuildIdentity;
    /**
     * Happy Cloud, which this shell signs in to and talks to itself, without
     * the host Happy Agent. The account signs in through `serverSignInBegin`
     * with `HAPPY_CLOUD_ACCOUNT_ID`; its token never reaches the window.
     * Absent from production builds and from shells older than this field.
     */
    readonly happyCloud?: DesktopHappyCloud;
    /** The machine the shell runs on. Absent from shells older than this field. */
    readonly system?: DesktopSystem;
    /**
     * Where this shell draws the macOS traffic lights. Absent off macOS and
     * from shells older than this field, which draw them at (14, 13).
     */
    readonly trafficLightPosition?: DesktopTrafficLightPosition;
    /**
     * The native app's own version, as the shell was built. A hosted renderer
     * runs on shells of many versions, so it is told rather than assumed.
     * Absent from shells older than this field.
     */
    readonly appVersion?: string;
    /**
     * This installation's ID, made once and kept by the shell. Its Happy Cloud
     * sign-ins name it as `deviceId`, so a server lists this app as the device
     * `i-<installId>`. Absent from shells older than this field.
     */
    readonly installId?: string;
    /**
     * This run was started with `DO_NOT_TRACK` set, so analytics stays off
     * for the window's whole life, whatever Settings says. Fixed at launch.
     * Absent from shells older than this field.
     */
    readonly doNotTrack?: boolean;
    /**
     * Whether this window was explicitly launched with desktop debug tooling.
     * This is fixed for the window's life and is separate from `buildIdentity`:
     * every development checkout has an identity, but only `--debug` windows
     * should run the live metrics sampler.
     */
    readonly debugMetricsEnabled: boolean;
    /**
     * Makes Chromium's preferred color scheme follow Happy's selection, so
     * previews, browser guests, and auxiliary windows agree with
     * the application tree instead of independently following macOS.
     */
    appearanceSet(mode: DesktopAppearanceMode): void;
    /**
     * What this window shows under the Windows caption buttons: `chrome` gives
     * them the app's own ground, `page` lets the page show through. No effect
     * elsewhere. Absent from shells older than this field.
     */
    windowCaptionGroundSet?(ground: DesktopCaptionGround): void;
    /**
     * Where a file the reader dropped, picked, or pasted actually lives on this
     * machine, when it lives anywhere. A file the browser only holds in memory —
     * a pasted screenshot — has no path and answers undefined.
     *
     * It is what lets an attachment be copied where it is going instead of read
     * into the renderer, expanded to base64, and pushed back out through a JSON
     * body every hop holds whole. A video is the case that makes that plain.
     */
    attachmentSourcePath(file: File): string | undefined;
    /**
     * Every image on the macOS clipboard, one per pasteboard item, in order.
     * Chromium's paste reads only the first item's image, so several images
     * copied at once — from Telegram, say — paste as one; this is the rest of
     * them. Files copied in Finder are not repeated here: Chromium already
     * hands every one of those to the paste, and the list is empty whenever
     * the clipboard carries files. Absent on other platforms and on hosts
     * that predate it.
     */
    clipboardImagesRead?(): Promise<readonly DesktopClipboardImage[]>;
    /**
     * Asks the agent's Happy Agent which network the agent's traffic leaves
     * from, once, when a tab is created. The four network browser members are
     * absent on native hosts without network profiles, which must not open a
     * workspace browser at all.
     */
    browserNetworkResolve?(target: DesktopBrowserProxyTarget): Promise<string>;
    /** Returns the partition of a network's profile, opening it the first time. */
    browserNetworkProfileOpen?(network: DesktopBrowserProfileRequest): Promise<string>;
    /**
     * Returns the partition of the person's own profile, opening it the first
     * time: kept on disk, loaded directly from this computer, on no agent's
     * network. Absent on hosts without it, whose web links open on the agent's
     * network as before.
     */
    browserLocalProfileOpen?(): Promise<string>;
    /** Forgets every cookie, sign-in and stored page of the person's own profile. */
    browserLocalDataClear?(): Promise<void>;
    /**
     * Resolves with an inline guest's content height once it differs from
     * `previous`, measured in a world of its own that the page's scripts cannot
     * reach or replace.
     */
    guestFitMeasure?(guestId: number, previous: number): Promise<number>;
    /** Navigates one guest of an open network profile. */
    browserNetworkCommand?(
        partition: string,
        guestId: number,
        command: DesktopBrowserCommand,
    ): Promise<void>;
    /**
     * Opens developer tools for one live artifact page, in a window of their
     * own. Absent on native hosts that cannot.
     */
    browserNetworkDevToolsOpen?(partition: string, guestId: number): Promise<void>;
    /** Pages a workspace browser guest opened, for the guest's own tab to place. */
    browserNetworkPopupSubscribe?(listener: (popup: DesktopBrowserPopup) => void): () => void;
    /** Absent on native hosts that do not report a network Happy Agent no longer knows. */
    browserNetworkMissingSubscribe?(
        listener: (missing: DesktopBrowserNetworkMissing) => void,
    ): () => void;
    /** Web links Happy itself was asked to open, outside any workspace browser. */
    browserOpenSubscribe(listener: (url: string) => void): () => void;
    /**
     * `happy://` and `happy-file://` links the reader followed in an artifact
     * or HTML preview page, to open in the app. Each is the address as the page
     * wrote it; the window reads it with the shared grammar. A link to
     * `localhost` followed in an artifact comes here too, for the window to say
     * it does not open. Absent on native hosts that do not forward them.
     */
    happyLinkOpenSubscribe?(listener: (url: string) => void): () => void;
    browserStatusSubscribe(listener: (status: DesktopBrowserStatus) => void): () => void;
    /** Absent on native hosts that do not report why a browser tunnel failed. */
    browserTunnelFailureSubscribe?(
        listener: (failure: DesktopBrowserTunnelFailure) => void,
    ): () => void;
    /** Announces that the shell received a WorkOS OAuth callback. */
    cloudAuthCallbackSubscribe(listener: () => void): () => void;
    /** Whether a callback is waiting, without consuming its one-shot URL. */
    cloudAuthCallbackPending(): Promise<boolean>;
    /** Takes the most recent unforwarded callback URL, if one has arrived. */
    cloudAuthCallbackTake(): Promise<string | undefined>;
    /** Selects the daemon's matching Cloud deployment and callback address. */
    cloudAuthConfigurationGet(): Promise<DesktopCloudAuthConfiguration>;
    /** Opens only the HTTPS authorization URL returned by Happy Agent. */
    cloudAuthOpen(url: string): Promise<void>;
    /**
     * Team-server sign-in, held by the shell: it reads the server's address
     * from the host Happy Agent, opens its sign-in page in the browser, takes
     * `happy://oauth/callback` itself, and keeps every token in its own memory.
     * The window sees only whether each server is signed in. Absent on shells
     * that do not sign in to team servers.
     */
    serverSignInBegin?(
        connectionId: string,
        /** Happy Cloud's own sign-in only: the way in the person chose, which its page opens on. */
        provider?: DesktopHappyCloudSignInProvider,
    ): Promise<DesktopServerSignInResult<{ readonly attemptId: string; readonly host: string }>>;
    /** Settles once the attempt's sign-in finished in the browser, or failed. */
    serverSignInFinish?(attemptId: string): Promise<DesktopServerSignInResult<null>>;
    serverSignInCancel?(attemptId: string): Promise<void>;
    /**
     * A loopback listener for a Happy Cloud subscription sign-in whose vendor
     * redirects to this computer, such as ChatGPT's: bound on `127.0.0.1` at
     * the first free one of `ports`, serving only `path`. `null` when none is
     * free. Absent on shells before it.
     */
    cloudSignInLoopbackOpen?(
        ports: readonly number[],
        path: string,
    ): Promise<{ readonly id: string; readonly port: number } | null>;
    /**
     * Waits for the vendor's redirect carrying `state`, answers the browser,
     * and closes the listener: the full URL it reached, once, or `null` once
     * it closed without one. The URL is a secret, only to be forwarded.
     */
    cloudSignInLoopbackCallback?(id: string, state: string): Promise<string | null>;
    cloudSignInLoopbackClose?(id: string): Promise<void>;
    /** Drops a removed server's sign-in. */
    serverSessionsGet?(): Promise<readonly ServerSessionSnapshot[]>;
    serverSessionsSubscribe?(listener: () => void): () => void;
    /** Sign-ins the shell lost without the person asking, for analytics. Absent on shells before it. */
    readonly signInLosses?: DesktopSignInLosses;
    /** One owner, the main window. A shell predating crash reporting has no hook. */
    crashSubscribe?(version: string, listener: (crash: DesktopCrash) => void): () => void;
    /**
     * Announces that the system opened Happy with a `happy://` link, from a
     * browser or another application. Absent on shells that do not take them.
     */
    happyLinkExternalSubscribe?(listener: () => void): () => void;
    /**
     * Takes the oldest untaken external link, as written. The window reads it,
     * including the installation it names, with the shared grammar.
     */
    happyLinkExternalTake?(): Promise<string | undefined>;
    /**
     * Relays Command keyboard input while an isolated browser or HTML preview
     * guest owns focus. The renderer dispatches it through the same window
     * shortcut path as native host input.
     */
    guestKeySubscribe(listener: (event: DesktopGuestKeyEvent) => void): () => void;
    /**
     * The ordered life of every HTML preview guest in this window. A view claims
     * the steps carrying its own guest id and follows one navigation at a time.
     */
    previewNavigationSubscribe(listener: (step: DesktopPreviewNavigation) => void): () => void;
    /** Back and Forward, as asked for by the mouse, the trackpad, or the menu. */
    navigationStepSubscribe(listener: (step: DesktopNavigationStep) => void): () => void;
    /**
     * Reports how many conversations are waiting for the person, for the mark on
     * the Dock icon. One-way and fire-and-forget: the window states what it is
     * showing and the shell paints it, so nothing above this line has to wait on
     * or reconcile with the operating system.
     */
    dockUnreadSet(count: number): void;
    /**
     * States whether this computer should be held out of system sleep right
     * now. One-way and fire-and-forget like the Dock mark: the window resolves
     * the reader's choice against what the agents are doing, and the shell
     * holds or releases the operating system's sleep assertion to match. The
     * display may still sleep; only the machine itself is kept running.
     */
    keepAwakeSet(active: boolean): void;
    /**
     * Fires every time zoom is asked for, with the whole-number percentage the
     * window is now at — including when the answer is the one it was already
     * showing, because ⌘0 at 100% and ⌘− against the floor are exactly the
     * moments the reader needs telling that the command landed.
     *
     * The View menu owns zooming, not the page, so the value is pushed from the
     * main process rather than inferred here. There is nothing to ask for before
     * the first one arrives: a window nobody has zoomed has nothing to report.
     */
    zoomSubscribe(listener: (percent: number) => void): () => void;
    /**
     * Whether the system is saving power — macOS Low Power Mode — first as it
     * is and then whenever it changes. The window stops anything it animates
     * only for show while it is. Absent from shells older than this member.
     */
    powerSavingSubscribe?(listener: (saving: boolean) => void): () => void;
    /**
     * Shows the file at one address in a window outside this one, reusing the
     * preview window if it is already open. Rejected unless the address is the
     * media route of a Happy Agent proxy this process is currently running.
     */
    mediaPreviewOpen(url: string): Promise<void>;
    /**
     * Opens one conversation, by its route path, in a window of its own, or
     * raises the window it already has. Absent from shells older than chat
     * windows, which offer none.
     */
    chatWindowOpen?(path: string): Promise<void>;
    /** Asked by a chat window: raises the main window and opens `target` in it. */
    mainWindowOpen?(target: DesktopMainWindowTarget): Promise<void>;
    /** Fires in the main window when a chat window left something for it to open. */
    mainWindowOpenSubscribe?(listener: () => void): () => void;
    /** The oldest thing left for the main window to open, or nothing. */
    mainWindowOpenTake?(): Promise<DesktopMainWindowTarget | undefined>;
    directoryPick(): Promise<string | undefined>;
    desktopConfigGet(): Promise<DesktopConfig>;
    desktopConfigWrite(config: DesktopConfig): Promise<void>;
    /** Absent on older shells; subscribe before reading the initial config. */
    desktopConfigSubscribe?(listener: (config: DesktopConfig) => void): () => void;
    /** Only fields changed from previous to next are merged into the current disk document. */
    desktopConfigUpdate?(previous: DesktopConfig, next: DesktopConfig): Promise<void>;
    /** Asks now for what the background check would otherwise find later. */
    daemonCheck(): Promise<void>;
    /**
     * Drains and restarts the local daemon onto the version already downloaded
     * here. Only the local host is ever restarted this way; a remote Happy Agent updates
     * itself and never takes this window.
     */
    daemonInstall(): Promise<void>;
    /** Hands the window back once a finished or failed install has been read. */
    daemonInstallDismiss(): Promise<void>;
    /**
     * Stops waiting for the drain and takes the daemon down now, interrupting
     * whatever it was still finishing.
     */
    daemonInstallKill(): Promise<void>;
    /** Drains and restarts the local daemon on the version it is already running. */
    daemonRestart(): Promise<void>;
    /** Downloads and verifies the first Happy Agent release without running it. */
    daemonDownload(): Promise<void>;
    daemonGet(): Promise<DesktopDaemonSnapshot>;
    /** Starts the verified first Happy Agent release already downloaded here. */
    daemonStart(): Promise<void>;
    daemonSubscribe(listener: (snapshot: DesktopDaemonSnapshot) => void): () => void;
    daemonUpgrade(): Promise<void>;
    /** Installs one exact version if needed, then runs the daemon on it. */
    daemonVersionSelect(version: string): Promise<void>;
    debugGet(): Promise<DesktopDebugSnapshot>;
    debugAllStart(): Promise<DesktopDebugSnapshot>;
    debugAllStop(): Promise<DesktopDebugSnapshot>;
    debugMainInspectorStart(): Promise<DesktopDebugSnapshot>;
    debugMainInspectorStop(): Promise<DesktopDebugSnapshot>;
    debugRendererInspectorStart(): Promise<DesktopDebugSnapshot>;
    debugRendererInspectorStop(): Promise<DesktopDebugSnapshot>;
    debugDaemonInspectorStart(): Promise<DesktopDebugSnapshot>;
    debugDaemonInspectorStop(): Promise<DesktopDebugSnapshot>;
    debugSubscribe(listener: (snapshot: DesktopDebugSnapshot) => void): () => void;
    /**
     * Writes a fresh Dev tools snapshot into the app's data folder and resolves
     * with its absolute path. Each call is a new file.
     */
    diagnosticsWrite(kind: DesktopDiagnosticsKind, text: string): Promise<string>;
    profilerGet(): Promise<DesktopProfilerSnapshot>;
    profilerStart(request?: DesktopProfilerStartRequest): Promise<DesktopProfilerSnapshot>;
    profilerStop(): Promise<DesktopProfilerSnapshot>;
    profilerSubscribe(listener: (snapshot: DesktopProfilerSnapshot) => void): () => void;
    /** Private typed Wall transport used by the profile renderer bootstrap. */
    profilerReactMessage(message: DesktopReactDevtoolsMessage): void;
    profilerReactSubscribe(listener: (command: DesktopReactDevtoolsCommand) => void): () => void;
    applicationMenuOpen(): Promise<void>;
    /** Where local first-run setup stands, without waiting for its next change. */
    onboardingGet(): Promise<LocalOnboardingSnapshot>;
    onboardingSubscribe(listener: (snapshot: LocalOnboardingSnapshot) => void): () => void;
    /**
     * Opens the native folder picker, requires a Git repository root, and opens
     * it as this Happy Agent's first project. Picking, validating, and registering all
     * happen in the main process; the window never learns a path it did not
     * already receive in a snapshot.
     */
    onboardingProjectChoose(): Promise<void>;
    /** Remembers the explicit handoff to Chief of Staff without importing a project. */
    onboardingChiefOfStaffComplete(): Promise<void>;
    /** Leaves provider authentication setup after its report, or skips it while it runs. */
    onboardingAssistantsContinue(): Promise<void>;
    /** Returns to an earlier step of first-run setup. */
    onboardingStepBack(step: LocalOnboardingStepBack): Promise<void>;
    /**
     * Sets up the Windows sandbox, opening Windows' administrator prompt. Only
     * the sandbox step's button calls this; the outcome arrives in the snapshot.
     */
    onboardingSandboxSetup(): Promise<void>;
    /**
     * Goes on without the Windows sandbox: Windows is never asked, and agents
     * on this machine run with Full access only. Absent on hosts that predate it.
     */
    onboardingSandboxSkip?(): Promise<void>;
    runtimeGet(): Promise<DesktopRuntimeSnapshot>;
    runtimeReset(): Promise<void>;
    runtimeRetry(): Promise<void>;
    runtimeStart(request: DesktopStartRequest): Promise<void>;
    topologySelect(topologyId: string): Promise<void>;
    /**
     * Looks for a newer native release now instead of at the next scheduled
     * check. Absent on hosts that predate it.
     */
    updateCheck?(): Promise<void>;
    updateInstall(): Promise<void>;
    windowStateGet(): Promise<DesktopWindowState>;
    windowStateSubscribe(listener: (state: DesktopWindowState) => void): () => void;
    subscribe(listener: (snapshot: DesktopRuntimeSnapshot) => void): () => void;
}

/**
 * The whole capability of the window that shows one file.
 *
 * It is deliberately not `HappyDesktopBridge`: a window whose only job is to
 * show one picture or play one recording has no business writing preferences or
 * choosing a topology, so it is handed a bridge that cannot do either rather
 * than the application's and a promise not to use it.
 */
export interface HappyMediaPreviewBridge {
    /** What this window was opened for; it has not been sent anything yet. */
    mediaPreviewGet(): Promise<DesktopMediaPreview | undefined>;
    /** Fires when the window is pointed at a different file. */
    mediaPreviewSubscribe(listener: (preview: DesktopMediaPreview | undefined) => void): () => void;
    /** Closes this window from inside it. */
    mediaPreviewClose(): Promise<void>;
}

/** What a chat window leads to that belongs in the main window. */
export type DesktopMainWindowTarget =
    /** A place in the app, by the connection it is on and its route path. */
    | { readonly kind: "route"; readonly connectionId: string; readonly path: string }
    /** A `happy://` link, followed on the connection the chat is on. */
    | { readonly kind: "link"; readonly connectionId: string; readonly url: string }
    /** A share or invitation link, which names where it opens itself. */
    | { readonly kind: "external"; readonly url: string };

/** One-way to the isolated preload console. Never exposed on window.happyDesktop. */
export interface DesktopTransportLog {
    readonly stream: "stdout" | "stderr" | "debug";
    readonly time: number;
    readonly text: string;
}

export const desktopIpc = {
    transportDiagnostic: "happy:transport:diagnostic",
    transportLogs: "happy:transport:logs",
    liveMicrophoneStart: "happy:live:microphone-start",
    liveMicrophoneRevoke: "happy:live:microphone-revoke",
    callMicrophoneStart: "happy:call:microphone-start",
    callMicrophoneRevoke: "happy:call:microphone-revoke",
    callMicrophoneSettingsOpen: "happy:call:microphone-settings-open",
    /** Renderer → main only: the appearance source inherited by local web contents. */
    appearanceSet: "happy:appearance:set",
    /** Renderer → main only: what the caption buttons stand on. */
    windowCaptionGroundSet: "happy:window:caption-ground-set",
    clipboardImagesRead: "happy:clipboard:images-read",
    browserNetworkResolve: "happy:browser:network-resolve",
    browserNetworkProfileOpen: "happy:browser:network-profile-open",
    browserLocalProfileOpen: "happy:browser:local-profile-open",
    browserLocalDataClear: "happy:browser:local-data-clear",
    guestFitMeasure: "happy:guest:fit-measure",
    browserNetworkPopupRequested: "happy:browser:network-popup-requested",
    browserNetworkCommand: "happy:browser:network-command",
    browserNetworkMissing: "happy:browser:network-missing",
    browserOpenRequested: "happy:browser:open-requested",
    happyLinkOpenRequested: "happy:happy-link:open-requested",
    browserStatusChanged: "happy:browser:status-changed",
    browserTunnelFailed: "happy:browser:tunnel-failed",
    cloudAuthCallbackReceived: "happy:cloud-auth:callback-received",
    cloudAuthCallbackPending: "happy:cloud-auth:callback-pending",
    cloudAuthCallbackTake: "happy:cloud-auth:callback-take",
    cloudAuthConfigurationGet: "happy:cloud-auth:configuration-get",
    cloudAuthOpen: "happy:cloud-auth:open",
    serverSignInBegin: "happy:server-sign-in:begin",
    serverSignInFinish: "happy:server-sign-in:finish",
    serverSignInCancel: "happy:server-sign-in:cancel",
    cloudSignInLoopbackOpen: "happy:cloud-sign-in-loopback:open",
    cloudSignInLoopbackCallback: "happy:cloud-sign-in-loopback:callback",
    cloudSignInLoopbackClose: "happy:cloud-sign-in-loopback:close",
    serverSessionsGet: "happy:server-sessions:get",
    crashSubscription: "happy:crash:subscription",
    crash: "happy:crash",
    signInLossesTake: "happy:sign-in-losses:take",
    signInLossesChanged: "happy:sign-in-losses:changed",
    happyCloudAccountsGet: "happy:happy-cloud:accounts-get",
    happyCloudAccountsChanged: "happy:happy-cloud:accounts-changed",
    happyCloudAccountRemove: "happy:happy-cloud:account-remove",
    happyCloudAccountRead: "happy:happy-cloud:account-read",
    happyCloudServersList: "happy:happy-cloud:servers-list",
    happyCloudServersRead: "happy:happy-cloud:servers-read",
    happyCloudOnboardingChatCall: "happy:happy-cloud:onboarding-chat-call",
    happyCloudYoutubeEmbedOrigin: "happy:happy-cloud:youtube-embed-origin",
    happyCloudAvailability: "happy:happy-cloud:availability",
    happyCloudServerCreate: "happy:happy-cloud:server-create",
    happyCloudServerJoin: "happy:happy-cloud:server-join",
    happyCloudServerConnect: "happy:happy-cloud:server-connect",
    happyCloudImageRead: "happy:happy-cloud:image-read",
    happyCloudServerRemove: "happy:happy-cloud:server-remove",
    happyCloudServerSignOut: "happy:happy-cloud:server-sign-out",
    happyCloudSignInsKept: "happy:happy-cloud:sign-ins-kept",
    happyCloudAccountSignOut: "happy:happy-cloud:account-sign-out",
    happyCloudPasswordSignIn: "happy:happy-cloud:password-sign-in",
    happyCloudEmailCodeStart: "happy:happy-cloud:email-code-start",
    happyCloudEmailCodeVerify: "happy:happy-cloud:email-code-verify",
    happyCloudInvitePreview: "happy:happy-cloud:invite-preview",
    happyCloudInviteAccept: "happy:happy-cloud:invite-accept",
    happyCloudPhonePairingBegin: "happy:happy-cloud:phone-pairing-begin",
    happyCloudPhonePairingWait: "happy:happy-cloud:phone-pairing-wait",
    happyCloudPhonePairingApprove: "happy:happy-cloud:phone-pairing-approve",
    happyCloudPhonePairingCancel: "happy:happy-cloud:phone-pairing-cancel",
    happyCloudDeviceSignInBegin: "happy:happy-cloud:device-sign-in-begin",
    happyCloudDeviceSignInWait: "happy:happy-cloud:device-sign-in-wait",
    happyCloudDeviceSignInConfirm: "happy:happy-cloud:device-sign-in-confirm",
    happyCloudDeviceSignInCancel: "happy:happy-cloud:device-sign-in-cancel",
    happyCloudSupervisorGet: "happy:happy-cloud:supervisor-get",
    happyCloudSupervisorLinkAdd: "happy:happy-cloud:supervisor-link-add",
    /** Main → renderer: the runner or one of its links changed. */
    happyCloudSupervisorChanged: "happy:happy-cloud:supervisor-changed",
    serverSessionsChanged: "happy:server-sessions:changed",
    happyLinkExternalReceived: "happy:happy-link:external-received",
    happyLinkExternalTake: "happy:happy-link:external-take",
    guestKey: "happy:guest:key",
    previewNavigationChanged: "happy:html-preview:navigation-changed",
    /** Main → renderer: the reader asked to go back or forward. */
    navigationStep: "happy:navigation:step",
    directoryPick: "happy:directory:pick",
    mediaPreviewChanged: "happy:media-preview:changed",
    mediaPreviewClose: "happy:media-preview:close",
    mediaPreviewGet: "happy:media-preview:get",
    mediaPreviewOpen: "happy:media-preview:open",
    chatWindowOpen: "happy:chat-window:open",
    mainWindowOpen: "happy:main-window:open",
    mainWindowOpenReceived: "happy:main-window:open-received",
    mainWindowOpenTake: "happy:main-window:open-take",
    /** Renderer → main only: the number of conversations waiting for the person. */
    dockUnreadSet: "happy:dock:unread-set",
    /** Renderer → main only: whether the computer should be held out of sleep. */
    keepAwakeSet: "happy:keep-awake:set",
    /** Main → renderer only: the window's zoom, every time the View menu is used. */
    zoomChanged: "happy:zoom:changed",
    powerSavingGet: "happy:power-saving:get",
    /** Main → renderer only: whether the system saves power, every time that changes. */
    powerSavingChanged: "happy:power-saving:changed",
    desktopConfigGet: "happy:desktop-config:get",
    desktopConfigWrite: "happy:desktop-config:write",
    desktopConfigUpdate: "happy:desktop-config:update",
    desktopConfigChanged: "happy:desktop-config:changed",
    daemonChanged: "happy:daemon:changed",
    daemonCheck: "happy:daemon:check",
    daemonDownload: "happy:daemon:download",
    daemonInstall: "happy:daemon:install",
    daemonInstallDismiss: "happy:daemon:install-dismiss",
    daemonInstallKill: "happy:daemon:install-kill",
    daemonRestart: "happy:daemon:restart",
    daemonGet: "happy:daemon:get",
    daemonStart: "happy:daemon:start",
    daemonUpgrade: "happy:daemon:upgrade",
    daemonVersionSelect: "happy:daemon:version-select",
    debugAllStart: "happy:debug:all-start",
    debugAllStop: "happy:debug:all-stop",
    debugChanged: "happy:debug:changed",
    debugDaemonInspectorStart: "happy:debug:daemon-inspector-start",
    debugDaemonInspectorStop: "happy:debug:daemon-inspector-stop",
    debugGet: "happy:debug:get",
    debugMainInspectorStart: "happy:debug:main-inspector-start",
    debugMainInspectorStop: "happy:debug:main-inspector-stop",
    debugRendererInspectorStart: "happy:debug:renderer-inspector-start",
    debugRendererInspectorStop: "happy:debug:renderer-inspector-stop",
    diagnosticsWrite: "happy:diagnostics:write",
    profilerGet: "happy:profiler:get",
    profilerStart: "happy:profiler:start",
    profilerStop: "happy:profiler:stop",
    profilerChanged: "happy:profiler:changed",
    profilerReactCommand: "happy:profiler:react-command",
    profilerReactMessage: "happy:profiler:react-message",
    applicationMenuOpen: "happy:application-menu:open",
    onboardingAssistantsContinue: "happy:onboarding:assistants-continue",
    onboardingStepBack: "happy:onboarding:step-back",
    onboardingSandboxSetup: "happy:onboarding:sandbox-setup",
    onboardingSandboxSkip: "happy:onboarding:sandbox-skip",
    onboardingChanged: "happy:onboarding:changed",
    onboardingGet: "happy:onboarding:get",
    onboardingProjectChoose: "happy:onboarding:project-choose",
    onboardingChiefOfStaffComplete: "happy:onboarding:chief-of-staff-complete",
    runtimeChanged: "happy:runtime:changed",
    runtimeGet: "happy:runtime:get",
    runtimeReset: "happy:runtime:reset",
    runtimeRetry: "happy:runtime:retry",
    runtimeStart: "happy:runtime:start",
    topologySelect: "happy:topology:select",
    updateCheck: "happy:update:check",
    updateInstall: "happy:update:install",
    windowStateChanged: "happy:window-state:changed",
    windowStateGet: "happy:window-state:get",
} as const;

/**
 * In-memory Chromium profile used only by rendered HTML file previews. It is
 * deliberately not persistent and not the browser's: a previewed page keeps no
 * cookies or storage between sessions, and can reach nothing the browser tabs
 * are logged into.
 */
export const happyHtmlPreviewPartition = "happy-html-preview";

/**
 * In-memory Chromium profile used only by HTML artifacts. Each numbered version
 * is served from its own origin inside it, so a page keeps its storage for as
 * long as the app runs and shares it with no other artifact or version; nothing
 * outlives a restart.
 */
export const happyArtifactPartition = "happy-artifact";

/**
 * Query the preview window is loaded with, so the renderer entry mounts only the
 * file instead of the whole application. It is a property of the window's own
 * address rather than something asked for over the bridge, so the first frame is
 * already the right one.
 */
export const mediaPreviewView = { key: "view", value: "media-preview" } as const;

/**
 * Query a chat window is loaded with: the view, and the route path of the one
 * conversation it shows. Unlike the preview window it is the application, with
 * the application's bridge, so only its address says which of the two it is.
 */
export const chatWindowView = { key: "view", value: "chat", path: "chat" } as const;

/**
 * Launch argument that tells the preload it is loading the preview window, so
 * the reduced bridge is chosen before the page exists rather than inferred from
 * an address the page could later change.
 */
export const mediaPreviewArgument = "--happy-media-preview";
