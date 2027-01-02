import { desktopCloudFetchCreate } from "./desktopCloudNetwork";
import type { CloudNetworkEvent } from "happy-desktop-state";
import {
    HappyAgentClient,
    happyAgentHealthCapability,
    happyAgentConnectionsDirectStoreCreate,
    happyAgentConnectionsStoreCreate,
    happyShareLinkParse,
    happyCloudWebLinkParse,
    happyCloudWebOrigin,
    happyNetworkExplain,
    happyAgentNodeStoreCreate,
    happyAgentOnboardingCovers,
    happyAgentUserError,
    happyCloudRequestCreate,
    serverAccessAnswer,
    serverAccessRefusal,
    serverAccessRefusalOf,
    serverAuthenticationOutcome,
    serverAuthFailure,
    type HappyAgentAvatarImage,
    type HappyAgentConnectionItem,
    type HappyAgentConnectionsPersistence,
    type HappyAgentConnectionsStore,
    type HappyAgentNodeIdentity,
    type HappyAgentNodeStore,
    type HappyNetworkDiagnosis,
    type HappyNetworkStore,
    type ServerAccessAnswer,
    type ServerAccess,
    type ServerAccessRefused,
    type ServerSessionsStore,
    type ServerSource,
} from "happy-desktop-state";
import type {
    HappyAgentActivity,
    HappyAgentPhonePairingHost,
    HappyAgentAttentionSource,
    HappyAgentClientToolsConnection,
    HappyAgentBot,
    HappyAgentBotCreating,
    HappyAgentConnectionSnapshot,
    HappyAgentDrain,
    HappyAgentHost,
    HappyAgentModelPreferencePersistence,
    HappyAgentCloudHost,
    HappyAgentProjectAddSnapshot,
    HappyAgentProjectGroup,
    HappyAgentSessionListSnapshot,
    HappyAgentTask,
    HappyAgentTaskRepositoriesSnapshot,
    HappyAgentSessionLocation,
    HappyAgentViewersActivity,
    HappyAgentWorkspaceMemoryPersistence,
    TerminalColorScheme,
} from "happy-desktop-state";
import type { DesktopHappyCloudPhonePairing, HappyDesktopBridge } from "../shared/desktopContract";
import { happyCloudServerNameOf, happyCloudServerUrl } from "../shared/happyCloud";
import { desktopApiFetchCreate } from "./desktopApiFetch";
import type {
    HappyAgentCloudObserve,
    HappyAgentConfigObserve,
    HappyAgentMobilePairingObserve,
} from "./desktopAnalytics";
import {
    happyAgentConnectionOpen,
    type HappyAgentConnectionHandle,
    type HappyAgentProtocolMismatch,
    type HappyAgentSession,
} from "./happyAgentConnection";
import type { DesktopRuntimeStore } from "./runtimeStore";
import { desktopThisComputerHostCreate } from "./desktopThisComputerHost";
import { desktopCloudServerCreatedUpdate } from "./desktopCloudServerCreated";
import { t } from "happy-desktop-i18n";

export const LOCAL_HAPPY_AGENT_ID = "local";
const CONNECTIONS_KEY = "happy.happy-agent.connections.v1";
const CLOUD_ORDER_KEY = "happy.happy-cloud.order.v1";
const SELECTED_KEY = "happy.happy-agent.selected.v1";
const CHIEF_OF_STAFF_NAMES_KEY = "happy.happy-agent.chief-of-staff-names.v1";

/**
 * The remote connections the local daemon last listed, kept in this window's storage so the
 * next start opens them while the daemon is still being asked.
 */
const connectionsPersistence: HappyAgentConnectionsPersistence = {
    read() {
        try {
            const value: unknown = JSON.parse(localStorage.getItem(CONNECTIONS_KEY) ?? "null");
            if (!Array.isArray(value)) return undefined;
            return value.flatMap((item: unknown): HappyAgentConnectionItem[] => {
                if (typeof item !== "object" || item === null) return [];
                const { id, name, remoteId, authentication } = item as Record<string, unknown>;
                return typeof id === "string" &&
                    typeof name === "string" &&
                    typeof remoteId === "string"
                    ? [
                          {
                              id,
                              name,
                              remoteId,
                              ...(authentication === "bearer" ||
                              authentication === "workos" ||
                              authentication === "oauth"
                                  ? { authentication }
                                  : {}),
                          },
                      ]
                    : [];
            });
        } catch {
            return undefined;
        }
    },
    write(items) {
        try {
            localStorage.setItem(
                CONNECTIONS_KEY,
                JSON.stringify(
                    items.map(({ id, name, remoteId, authentication }) => ({
                        id,
                        name,
                        remoteId,
                        authentication,
                    })),
                ),
            );
        } catch {
            // Storage-denied windows wait for the daemon's list on every start.
        }
    },
};
/**
 * The order the person put Happy Cloud's servers in, by connection ID. No host keeps
 * them, so this window's storage does; read each time, so every window follows it.
 */
const cloudOrderPersistence = {
    read(): readonly string[] {
        try {
            const value: unknown = JSON.parse(localStorage.getItem(CLOUD_ORDER_KEY) ?? "null");
            return Array.isArray(value)
                ? value.filter((id: unknown): id is string => typeof id === "string")
                : [];
        } catch {
            return [];
        }
    },
    write(ids: readonly string[]): void {
        try {
            localStorage.setItem(CLOUD_ORDER_KEY, JSON.stringify(ids));
        } catch {
            // Storage-denied windows keep the shell's order on the next start.
        }
    },
};
/**
 * The connection the person last had on screen, so a restart or a reload opens
 * that server again rather than this computer's own.
 */
const selectedPersistence = {
    read(): string | undefined {
        try {
            return localStorage.getItem(SELECTED_KEY) ?? undefined;
        } catch {
            return undefined;
        }
    },
    write(id: string): void {
        try {
            localStorage.setItem(SELECTED_KEY, id);
        } catch {
            // Storage-denied windows open on this computer on the next start.
        }
    },
};
/**
 * The name each server's Chief of Staff last went by, by entry ID, so what is
 * shown before a server answers (onboarding, a sign-in notice) already calls it
 * by that name. Held in memory once read; written only when a name changes, over
 * what storage holds by then, since every window writes the one record.
 */
const chiefOfStaffNames = (() => {
    let names: Map<string, string> | undefined;
    const stored = (): Map<string, string> | undefined => {
        const names = new Map<string, string>();
        try {
            const value: unknown = JSON.parse(
                localStorage.getItem(CHIEF_OF_STAFF_NAMES_KEY) ?? "null",
            );
            if (typeof value === "object" && value !== null && !Array.isArray(value))
                for (const [id, name] of Object.entries(value))
                    if (typeof name === "string" && name.trim() !== "") names.set(id, name);
        } catch {
            // Nothing remembered: the generic name stands until the server answers.
            return undefined;
        }
        return names;
    };
    const held = (): Map<string, string> => (names ??= stored() ?? new Map());
    return {
        read(id: string): string | undefined {
            return held().get(id);
        },
        write(id: string, name: string | undefined): void {
            if (held().get(id) === name) return;
            const current = (names = stored() ?? held());
            if (name === undefined) current.delete(id);
            else current.set(id, name);
            try {
                localStorage.setItem(
                    CHIEF_OF_STAFF_NAMES_KEY,
                    JSON.stringify(Object.fromEntries(current)),
                );
            } catch {
                // Storage-denied windows learn the name again from the server.
            }
        },
    };
})();

/** Drops the name kept for a server whose record is being erased. */
export function happyAgentDirectoryNameForget(id: string): void {
    chiefOfStaffNames.write(id, undefined);
}

const PROJECT_ADD_IDLE: HappyAgentProjectAddSnapshot = { pending: false };
const NO_SUBTASK_FAILURES: HappyAgentSessionListSnapshot["subtaskFailures"] = new Map();
const NO_BOT_FAILURES: HappyAgentSessionListSnapshot["botFailures"] = new Map();
const NO_TASKS: HappyAgentSessionListSnapshot["tasks"] = [];
const NO_TASK_FAILURES: HappyAgentSessionListSnapshot["taskFailures"] = new Map();

/** Where signing in again to one server stands. */
export type HappyAgentDirectorySignIn =
    /**
     * `first`: the shell has held no sign-in for the server since the app
     * started. `ended`: a sign-in stopped working.
     */
    | { readonly phase: "required"; readonly reason: "first" | "ended" }
    /** `host` is absent for a Happy Cloud server, whose domain is not shown. */
    | { readonly phase: "browser"; readonly host?: string }
    | { readonly phase: "failed"; readonly message: string };

export interface HappyAgentDirectoryEntry {
    readonly id: string;
    readonly remoteId?: string;
    /**
     * How the host signs in to this remote, from the roster: a paired Happy
     * Agent (`bearer`) or a team server (`workos`, `oauth`). Absent for this
     * computer's own Happy Agent, a Happy Cloud server, and a remote the
     * roster has not described yet.
     */
    readonly authentication?: HappyAgentConnectionItem["authentication"];
    /** The WorkOS organization this team connection authenticates to, from the roster. */
    readonly organizationId?: string;
    readonly label: string;
    /** What this Happy Agent's own daemon says it is called and looks like, once known. */
    readonly node?: HappyAgentNodeIdentity;
    readonly status: "connecting" | "connected" | "disconnected" | "error";
    readonly protocolMismatch?: HappyAgentProtocolMismatch;
    readonly message?: string;
    /**
     * Why this device can't get through, while a connection that leaves it is
     * failing; `message` then says so in the network's words, never the server's.
     */
    readonly network?: HappyNetworkDiagnosis;
    readonly version?: string;
    /**
     * The installation this connection reaches, as its own health reports it.
     * An instance link opens here only when it names exactly this ID.
     */
    readonly instanceId?: string;
    /** A team server added by its address: that address, as the host Happy Agent normalized it. */
    readonly serverUrl?: string;
    /**
     * A Happy Cloud server. It refuses to archive, delete, or demote its Chief
     * of Staff, so nothing offers to.
     */
    readonly happyCloud?: true;
    /** A Happy Cloud server's name in its directory: the first label of its address. */
    readonly happyCloudName?: string;
    /**
     * A Happy Cloud server's web app, `https://<name>.happybases.com`: what
     * its links are shared as, and which of those links open here.
     */
    readonly webOrigin?: string;
    /** This Happy Agent runs no workspaces, so it has no projects to offer. */
    readonly workspacesUnavailable?: true;
    /**
     * Why this Happy Agent's daemon stopped admitting work, in its own words,
     * from its drain until a replacement admits work again.
     */
    readonly drain?: HappyAgentDrain;
    readonly projects: readonly HappyAgentProjectGroup[];
    /** This Happy Agent's bots, shown under their own heading above its projects. */
    readonly bots: readonly HappyAgentBot[];
    /** Bots asked for and not yet listed, standing under the same heading as rows being made. */
    readonly botsCreating: readonly HappyAgentBotCreating[];
    /**
     * The name this server's Chief of Staff goes by: the server's own once it
     * has answered, and until then the one it last went by on this device.
     * Absent while neither is known, where the generic "Chief of Staff" stands.
     */
    readonly chiefOfStaffName?: string | undefined;
    readonly projectsStatus: "loading" | "ready" | "error";
    readonly projectAdd: HappyAgentProjectAddSnapshot;
    /** Bot subtasks whose archive or move the host refused, with the reason to show. */
    readonly subtaskFailures: HappyAgentSessionListSnapshot["subtaskFailures"];
    /** Bots whose archive the host refused, with the reason to show. */
    readonly botFailures: HappyAgentSessionListSnapshot["botFailures"];
    /** Why the last act was refused, when no row, page or dialog says it. */
    readonly actionFailure?: HappyAgentSessionListSnapshot["actionFailure"];
    /** This Happy Agent's tasks the reader has joined, in the reader's own order. */
    readonly tasks: HappyAgentSessionListSnapshot["tasks"];
    /**
     * The repositories each joined task works in, and repositories changed
     * since, which scoped subtasks wear; absent anywhere but Happy Cloud.
     */
    readonly taskRepositories?: Pick<HappyAgentTaskRepositoriesSnapshot, "tasks" | "changed">;
    /** Task acts the host refused, with the reason to show. */
    readonly taskFailures: HappyAgentSessionListSnapshot["taskFailures"];
    /** The task open in the window while it is not in the reader's list; see the workspace's. */
    readonly taskVisiting?: HappyAgentTask;
    readonly session?: HappyAgentSession;
    readonly setup?: HappyAgentConnectionHandle["setup"];
    /** The server refused this window's sign-in; absent while it holds. */
    readonly signIn?: HappyAgentDirectorySignIn;
    /**
     * A Happy Cloud server that is not letting its member in, and whether it
     * is being asked again. The sign-in holds; absent while it lets them in.
     */
    readonly access?: { readonly state: ServerAccessRefused };
    /** Why the picture chosen when this server was created was not kept; until dismissed. */
    readonly pictureFailure?: string;
}

export interface HappyAgentDirectorySnapshot {
    readonly activeHappyAgentId?: string;
    readonly happyAgents: readonly HappyAgentDirectoryEntry[];
    readonly error?: string;
    readonly reordering?: boolean;
    readonly reorderError?: string;
}

export interface HappyAgentDirectoryStore {
    get(): HappyAgentDirectorySnapshot;
    subscribe(listener: () => void): () => void;
    happyAgentActivate(id: string, joined?: boolean): void;
    happyAgentReorder(id: string, afterId: string | null): void;
    /**
     * Drops everything this window holds for one Happy Agent — its sessions,
     * transcripts, and pending state — and connects to it afresh, so the next
     * screen is read from the server alone. Every other Happy Agent is left as
     * it is.
     */
    happyAgentReset?(id: string): void;
    /**
     * The device's network came back: every connection that leaves this
     * device and is waiting out a failure tries again now, rather than at the
     * end of its backoff.
     */
    connectionsRetry?(): void;
    /** Puts away an entry's `pictureFailure`. */
    pictureFailureDismiss?(id: string): void;
    /** Signs in again to a remote that wants it; absent without a server source. */
    happyAgentSignIn?(id: string): void;
    /** Stops a remote's sign-in whose browser is open; present with `happyAgentSignIn`. */
    happyAgentSignInCancel?(id: string): void;
    /**
     * Lists a Happy Cloud server the shell has added and signed in to, by its
     * connection ID, and selects it once the shell reports it signed in.
     * Present only when the shell reaches Happy Cloud itself. A server this
     * window just created is given `created.picture` once its creator's
     * profile is saved, and a picture that does not arrive never undoes the
     * server.
     */
    happyAgentCloudConnect?(
        connectionId: string,
        created?: { readonly picture?: HappyAgentAvatarImage },
        /**
         * Asked right before the server is selected. When it answers no, the
         * server stays listed and signed in, nothing on screen changes, and
         * the answer says it was not selected.
         */
        wanted?: () => boolean,
    ): Promise<
        | { readonly ok: true; readonly selected?: false }
        | { readonly ok: false; readonly message: string }
    >;
    /**
     * The connect flow's `ask`, `keep` and `enter` for a Happy Cloud server
     * the shell holds a sign-in for, by connection ID; nothing is selected.
     * `ask` lists it and says whether it lets its member in. `keep` marks it
     * waiting its turn, `ok` once that and its sign-in outlive a restart.
     * `enter` connects it, `ok` once its first screen is ready to draw.
     * `created` marks a server this window just made.
     */
    happyAgentCloudAsk?(connectionId: string): Promise<CloudAsked>;
    happyAgentCloudKeep?(connectionId: string, created?: CloudCreated): Promise<CloudDone>;
    happyAgentCloudEnter?(connectionId: string, created?: CloudCreated): Promise<CloudDone>;
    /** Stops listing a Happy Cloud server the shell removed. */
    happyAgentCloudForget?(connectionId: string): void;
}

type CloudDone = { readonly ok: true } | { readonly ok: false; readonly message: string };
type CloudAsked =
    | { readonly ok: true; readonly access: ServerAccess | undefined }
    | Extract<CloudDone, { ok: false }>;
type CloudCreated = { readonly picture?: HappyAgentAvatarImage };
const cloudFailed = (message: string) => ({ ok: false, message }) as const;
const cloudUnknown = () => cloudFailed(t().desktop.directory.notOnCloud);
const cloudNotKept = () => cloudFailed(t().desktop.directory.signInNotKept);

/**
 * How long a Happy Cloud server may take, after the shell holds its tokens, to
 * be reported signed in and to show its first screen.
 */
const CLOUD_SIGNED_IN_WAIT_MS = 15_000;

/** Resolves true once `check` holds, rechecked on each notification, or false at `deadline`. */
function waitUntil(
    deadline: number,
    check: () => boolean,
    subscribe: (listener: () => void) => () => void,
): Promise<boolean> {
    return new Promise((resolve) => {
        if (check()) {
            resolve(true);
            return;
        }
        const timer = setTimeout(
            () => {
                unsubscribe();
                resolve(false);
            },
            Math.max(0, deadline - Date.now()),
        );
        const unsubscribe = subscribe(() => {
            if (!check()) return;
            clearTimeout(timer);
            unsubscribe();
            resolve(true);
        });
    });
}

/** What the directory tells, and asks, of the waitlist this computer remembers. */
export interface HappyAgentDirectoryWaitlist {
    /** Whether the server was last heard waiting its turn, in this run or an earlier one. */
    remembered(connectionId: string): boolean;
    /**
     * The server said it is waiting its turn. `true` once that is stored
     * where a restart finds it.
     */
    waitlisted(connectionId: string): boolean;
    /** A server that was waiting its turn lets its member in now. */
    admitted(connectionId: string): void;
}

export interface HappyAgentDirectoryDeps {
    /**
     * Set by a window that shows one conversation: the one connection it opens,
     * beside this computer's own, which lists it. It is selected here alone,
     * and stays listed while the window is up: when it is gone from the app,
     * that is the app's to say.
     */
    readonly only?: {
        readonly happyAgentId: string;
        readonly workspaceMemory: HappyAgentWorkspaceMemoryPersistence;
    };
    readonly cloudHostFor: (id: string) => HappyAgentCloudHost;
    /** A restored or explicitly linked chat, scoped to the connection this window addresses. */
    readonly initialAgentId?: (happyAgentId: string) => string | undefined;
    /**
     * Opens a link.happy.page share link a page or message asked to open as a
     * web page: it carries a Happy instance link, which opens in the app on
     * that instance rather than in a browser tab. Absent, it opens as a page.
     */
    readonly happyLinkReceive?: (url: string) => void;
    /**
     * Offered every link that would open as a page of the workspace browser,
     * first. `true` means the window took it for a screen of its own, and no
     * page is opened for it.
     */
    readonly appLinkTake?: (url: string) => boolean;
    /**
     * Opens a web link Happy itself offered beside the conversation on screen.
     * Absent, it opens in the active Happy Agent's workspace panel.
     */
    readonly webLinkOpen?: (url: string) => void;
    /**
     * Where a remote whose sign-in ended is signed in again. Absent on a host
     * that cannot, which leaves such a remote pointing at Settings.
     */
    readonly servers?: ServerSource;
    /**
     * What this computer keeps of Happy Cloud's waitlist, by connection ID:
     * the servers last heard waiting their turn, asked again as they open
     * after a restart, and told when one lets its member in.
     */
    readonly waitlist?: HappyAgentDirectoryWaitlist;
    /**
     * The shell's team-server sign-ins. A server added by address that the
     * shell holds no sign-in for wants one, whatever its connection is doing.
     */
    readonly serverSessions?: ServerSessionsStore;
    /**
     * Whether this window lists Happy Cloud's servers, which the shell signs
     * in to and talks to itself rather than through the host Happy Agent.
     * Each is listed while the shell reports a sign-in state for it.
     */
    readonly cloud?: boolean;
    /** The cloud web app, where this window's own Happy Agent is a Happy Cloud server. */
    readonly localHappyCloud?: boolean;
    /** That server's name in Happy Cloud's directory. */
    readonly localHappyCloudName?: string;
    /** The cloud web app's own server's web origin, which its links are shared as. */
    readonly localWebOrigin?: string;
    /** What this window's own Happy Agent is called, where it is not t().desktop.directory.thisMac. */
    readonly localLabel?: string;
    /**
     * Works out why a connection that leaves this device failed, so the window
     * blames the network it is on rather than the server. Absent, nothing does.
     */
    readonly network?: HappyNetworkStore;
    readonly conversationOpen: (
        happyAgentId: string,
        location: HappyAgentSessionLocation,
        /** It takes the place of the address the window is on. */
        replace?: boolean,
    ) => Promise<void> | void;
    readonly groupOpen: (happyAgentId: string, groupId: string) => void;
    /**
     * Takes a group that stopped existing out of the window's navigation. Both
     * identities travel: the window addresses one Happy Agent at a time, and a
     * background one reporting a removal must not move the reader.
     */
    readonly groupForget: (happyAgentId: string, groupId: string) => void;
    /**
     * Takes bot subtasks the host stopped listing out of the window's
     * navigation, moving a reader who stood in one to `open`.
     */
    readonly subtasksForget: (
        happyAgentId: string,
        removed: readonly HappyAgentSessionLocation[],
        open: HappyAgentSessionLocation | undefined,
    ) => void;
    /** A reader-initiated act one Happy Agent's workspace finished. */
    readonly activity?: (happyAgentId: string, activity: HappyAgentActivity) => void;
    readonly cloudNetworkEvent?: (happyAgentId: string, event: CloudNetworkEvent) => void;
    /** Observes one Happy Agent's phone pairings while a pairing page shows them. */
    readonly mobilePairingObserve?: (happyAgentId: string) => HappyAgentMobilePairingObserve;
    /** Observes one Happy Cloud server's setup and invites while they are shown. */
    readonly cloudObserve?: (happyAgentId: string) => HappyAgentCloudObserve;
    /** Observes each connection's Settings and configuration stores while they are used. */
    readonly configObserve?: () => HappyAgentConfigObserve;
    /**
     * A remote's sign-in again ended: it finished, or failed with the shell's
     * code. One the reader stopped is not told.
     */
    readonly signInEnded?: (
        happyAgentId: string,
        result: { readonly ok: true } | { readonly ok: false; readonly code: string | undefined },
    ) => void;
    /** A top-level session on one Happy Agent finished a turn. */
    readonly sessionFinished?: (
        happyAgentId: string,
        sessionId: string,
        stillCurrent: () => boolean,
    ) => void;
    /** Another person's message arrived in a channel that notifies the reader. */
    readonly messagingMessageArrived?: (happyAgentId: string, channelId: string) => void;
    /** A channel the reader was in is no longer theirs, here or elsewhere. */
    readonly messagingChannelRemoved?: (happyAgentId: string, channelId: string) => void;
    /** Desktop-wide model memory for this window's Happy Agent connection. */
    readonly modelPreferencePersistence: (id: string) => HappyAgentModelPreferencePersistence;
    /**
     * Erases what this machine keeps of one Happy Cloud server whose sign-in
     * ended: its places, preferences and settings copies. Other servers' stay.
     */
    readonly connectionDataErase?: (happyAgentId: string) => void;
    /**
     * Whether the local daemon is mid-restart. Remote connections are proxied
     * through it, and a restarting daemon comes back reporting an empty
     * connection registry for a beat before it repopulates. That empty read is
     * not a real removal, so while it is true the last-known remotes are kept
     * mounted — they show their own disconnected state — rather than being pruned
     * and taking the connection rail and every remote workspace down with them.
     * Absent on a host with no managed daemon, which never restarts one.
     */
    readonly localRestarting?: () => boolean;
    /**
     * The window's current appearance, read whenever a terminal is opened. A
     * terminal runs in the appearance it was started in for the rest of its life,
     * so this is read once per shell rather than followed.
     */
    readonly terminalColorScheme: () => TerminalColorScheme;
    /** Whether the person is at this window, shared by every connection's viewers. */
    readonly viewersActivity?: HappyAgentViewersActivity;
    /**
     * Keeps one Happy Agent's mute, hide, and completion-sound choices in that
     * daemon's user settings for as long as its connection is open, through
     * that connection's own client and feed. Returns the way to stop.
     */
    readonly attentionFollow?: (
        happyAgentId: string,
        source: HappyAgentAttentionSource,
    ) => () => void;
    /** This window's own name, told with every request to a server that takes client tools. */
    readonly clientId?: string;
    /** Lets one Happy Agent's agents act in this window while its connection is open. */
    readonly clientToolsFollow?: (
        happyAgentId: string,
        source: Pick<HappyAgentClientToolsConnection, "client" | "sync">,
    ) => () => void;
}

interface LocalHappyAgent {
    connection?: HappyAgentConnectionHandle;
    /** The sign-in this window is running for this remote, if any. */
    signInAbort?: AbortController;
    /** True while `GET /v0/authentication` decides what Happy's own 401 meant. */
    authenticationChecking?: boolean;
    /** Its last failure was a refused sign-in the shell still holds and is refreshing. */
    signInHeld?: boolean;
    attentionUnfollow?: () => void;
    clientToolsUnfollow?: () => void;
    connectionUnsubscribe?: () => void;
    workspaceUnsubscribe?: () => void;
    taskRepositoriesUnsubscribe?: () => void;
    node?: HappyAgentNodeStore;
    nodeUnsubscribe?: () => void;
    protocolMismatch?: HappyAgentProtocolMismatch;
    /**
     * The picture chosen when this server was created, held in this window
     * until its creator's profile is saved: the server takes a picture only
     * from someone with a profile. A quit before then loses it.
     */
    picturePending?: HappyAgentAvatarImage;
    pictureUnfollow?: () => void;
    url?: string;
    /** What every request to its API goes through. */
    apiFetch?: typeof globalThis.fetch;
    /** Opens this remote's connection afresh, with nothing carried over. */
    reopen?: () => void;
    /** A Happy Cloud server's `GET /v0/server/access`, through its connection. */
    accessRead?: () => Promise<ServerAccessAnswer>;
    /** Stops asking a refusing server again. */
    accessFollowStop?: () => void;
    /**
     * A failure of a Happy Cloud server's connection, asked about at
     * `GET /v0/server/access` before it is shown: `asking` until the server
     * answers, then `shown` until the connection answers again. `again` shows
     * the failure once the server has said it is not refusing its member.
     */
    accessProbe?: { phase: "asking" | "shown"; again?: () => void };
    entry: HappyAgentDirectoryEntry;
}

/**
 * The capability every client of this window's Happy Agent transport sends;
 * the transport, not the window, holds each server's own token.
 */
const LOCAL_CAPABILITY = "happy-local-capability";

/** How often a waitlisted server on screen is asked again. */
const ACCESS_POLL_MS = 15_000;

function projectsRead(
    id: string,
    session: HappyAgentSession,
): Pick<
    HappyAgentDirectoryEntry,
    | "bots"
    | "botsCreating"
    | "chiefOfStaffName"
    | "projects"
    | "projectsStatus"
    | "projectAdd"
    | "subtaskFailures"
    | "botFailures"
    | "actionFailure"
    | "tasks"
    | "taskFailures"
    | "taskVisiting"
> {
    const workspace = session.workspace.get();
    const projects = workspace.list.projects;
    // Before the server's catalog is read, the name it last gave stands.
    if (projects.type === "ready") chiefOfStaffNames.write(id, workspace.list.chiefOfStaff?.name);
    return {
        bots: workspace.list.bots,
        botsCreating: workspace.list.botsCreating,
        chiefOfStaffName: chiefOfStaffNames.read(id),
        projects: projects.type === "ready" ? projects.value : [],
        projectsStatus:
            projects.type === "ready" ? "ready" : projects.type === "error" ? "error" : "loading",
        projectAdd: workspace.projectAdd,
        subtaskFailures: workspace.list.subtaskFailures,
        botFailures: workspace.list.botFailures,
        actionFailure: workspace.list.actionFailure,
        tasks: workspace.list.tasks,
        taskFailures: workspace.list.taskFailures,
        taskVisiting: workspace.taskVisiting,
    };
}

function projectsMatch(
    entry: HappyAgentDirectoryEntry,
    next: Pick<
        HappyAgentDirectoryEntry,
        | "bots"
        | "botsCreating"
        | "chiefOfStaffName"
        | "projects"
        | "projectsStatus"
        | "projectAdd"
        | "subtaskFailures"
        | "botFailures"
        | "actionFailure"
        | "tasks"
        | "taskFailures"
        | "taskVisiting"
    >,
): boolean {
    return (
        entry.bots === next.bots &&
        entry.botsCreating === next.botsCreating &&
        entry.chiefOfStaffName === next.chiefOfStaffName &&
        entry.projects === next.projects &&
        entry.projectsStatus === next.projectsStatus &&
        entry.projectAdd === next.projectAdd &&
        entry.subtaskFailures === next.subtaskFailures &&
        entry.botFailures === next.botFailures &&
        entry.actionFailure === next.actionFailure &&
        entry.tasks === next.tasks &&
        entry.taskFailures === next.taskFailures &&
        entry.taskVisiting === next.taskVisiting
    );
}

/**
 * The public address a connection that leaves this device reaches: a Happy
 * Cloud server's or a team server's. This computer's own Happy Agent and a
 * machine reached through the host's peer route have none.
 */
function networkOrigin(entry: HappyAgentDirectoryEntry): string | undefined {
    const cloudServerName =
        entry.remoteId === undefined ? undefined : happyCloudServerNameOf(entry.remoteId);
    return (
        entry.serverUrl ??
        (cloudServerName === undefined ? undefined : happyCloudServerUrl(cloudServerName)) ??
        entry.webOrigin
    );
}

/** Whether the entry's connection is failing, rather than waiting on a sign-in or access. */
function networkFailing(entry: HappyAgentDirectoryEntry): boolean {
    return (
        (entry.status === "error" || entry.status === "disconnected") &&
        entry.signIn === undefined &&
        entry.access === undefined &&
        entry.protocolMismatch === undefined
    );
}

function connectionRead(
    happyAgent: LocalHappyAgent,
    connection: HappyAgentConnectionSnapshot,
): Pick<HappyAgentDirectoryEntry, "drain" | "instanceId" | "message" | "status" | "version"> {
    return {
        ...connectionStatusRead(happyAgent, connection),
        instanceId: instanceIdRead(happyAgent),
    };
}

/**
 * The instance this connection's own health reports. Until it has answered, the
 * one the main daemon's roster last saw for it stands in, and a reconnect that
 * has not read health again keeps the last: the same connection reaches the
 * same installation.
 */
function instanceIdRead(
    happyAgent: LocalHappyAgent,
    roster?: HappyAgentConnectionItem,
): string | undefined {
    return (
        happyAgent.connection?.sync.health()?.instanceId ??
        roster?.instanceId ??
        happyAgent.entry.instanceId
    );
}

/** A Happy Cloud server is "Happy" to its member; any other is a Happy Agent. */
function connectingMessage(entry: Pick<HappyAgentDirectoryEntry, "happyCloud">): string {
    return entry.happyCloud
        ? t().desktop.directory.cloudConnecting
        : t().desktop.directory.connecting;
}

function connectionStatusRead(
    happyAgent: LocalHappyAgent,
    connection: HappyAgentConnectionSnapshot,
): Pick<HappyAgentDirectoryEntry, "drain" | "message" | "status" | "version"> {
    // Assigned on every read, absent included, so a drain that ended is cleared.
    const drain = connection.drain;
    const cloud = happyAgent.entry.happyCloud === true;
    if (connection.connection === "connecting")
        return {
            status: "connecting",
            message: connectingMessage(happyAgent.entry),
            version: connection.version ?? happyAgent.entry.version,
            drain,
        };
    if (connection.connection === "disconnected")
        return {
            status: "disconnected",
            message:
                connection.message ??
                (cloud
                    ? t().desktop.directory.cloudDisconnected
                    : t().desktop.directory.disconnected),
            version: connection.version ?? happyAgent.entry.version,
            drain,
        };
    if (connection.daemon === "starting")
        return {
            status: "connecting",
            message: cloud ? t().desktop.directory.cloudStarting : t().desktop.directory.starting,
            version: connection.version ?? happyAgent.entry.version,
            drain,
        };
    if (connection.daemon === "error")
        return {
            status: "error",
            message:
                connection.message ??
                (cloud
                    ? t().desktop.directory.cloudReportedError
                    : t().desktop.directory.reportedError),
            version: connection.version ?? happyAgent.entry.version,
            drain,
        };
    return {
        status: connection.daemon === "ready" ? "connected" : "connecting",
        message:
            connection.daemon === "ready"
                ? happyAgent.protocolMismatch?.message
                : cloud
                  ? t().desktop.directory.cloudWaitingReady
                  : t().desktop.directory.waitingReady,
        version: connection.version ?? happyAgent.entry.version,
        drain,
    };
}

/**
 * Composes one ordinary connection per host-published entry. The state package
 * owns membership and selection; this adapter supplies desktop capabilities.
 */
export function happyAgentDirectoryStoreCreate(
    bridge: HappyDesktopBridge,
    runtime: DesktopRuntimeStore,
    deps: HappyAgentDirectoryDeps,
): HappyAgentDirectoryStore {
    const listeners = new Set<() => void>();
    /** This store's own waits on what it publishes, apart from its subscribers. */
    const publishWaiters = new Set<() => void>();
    const happyAgent: LocalHappyAgent = {
        entry: {
            id: LOCAL_HAPPY_AGENT_ID,
            label: deps.localLabel ?? t().desktop.directory.thisMac,
            ...(deps.localHappyCloud ? { happyCloud: true as const } : {}),
            ...(deps.localHappyCloudName === undefined
                ? {}
                : { happyCloudName: deps.localHappyCloudName }),
            ...(deps.localWebOrigin === undefined ? {} : { webOrigin: deps.localWebOrigin }),
            bots: [],
            botsCreating: [],
            chiefOfStaffName: chiefOfStaffNames.read(LOCAL_HAPPY_AGENT_ID),
            projects: [],
            projectsStatus: "loading",
            projectAdd: PROJECT_ADD_IDLE,
            subtaskFailures: NO_SUBTASK_FAILURES,
            botFailures: NO_BOT_FAILURES,
            tasks: NO_TASKS,
            taskFailures: NO_TASK_FAILURES,
            status: "connecting",
        },
    };
    let snapshot: HappyAgentDirectorySnapshot = { happyAgents: [] };
    let runtimeUnsubscribe: (() => void) | undefined;
    let browserOpenUnsubscribe: (() => void) | undefined;
    let networkUnsubscribe: (() => void) | undefined;
    const remotes = new Map<string, LocalHappyAgent>();
    let roster: HappyAgentConnectionsStore | undefined;
    // Happy Cloud was asked for in this window, before the shell has listed it.
    let cloudWanted: ReadonlySet<string> = new Set();
    /**
     * Happy Cloud's servers as connections, in the order the person put them,
     * then any not yet placed in the order the shell reported them.
     */
    const cloudItems = (connectionIds: Iterable<string>): HappyAgentConnectionItem[] => {
        const order = cloudOrderPersistence.read();
        const rank = (connectionId: string) => {
            const index = order.indexOf(connectionId);
            return index < 0 ? order.length : index;
        };
        return [...new Set(connectionIds)]
            .sort((a, b) => rank(a) - rank(b))
            .flatMap((connectionId) => {
                const name = happyCloudServerNameOf(connectionId);
                return name === undefined
                    ? []
                    : [
                          {
                              id: `connection:${connectionId}`,
                              remoteId: connectionId,
                              name: `@${name}`,
                              url: happyCloudServerUrl(name),
                          },
                      ];
            });
    };
    // Happy Cloud's servers as the roster was last told them.
    let cloudShown: readonly HappyAgentConnectionItem[] = [];
    let rosterUnsubscribe: (() => void) | undefined;
    let sessionsUnsubscribe: (() => void) | undefined;
    /**
     * The membership a roster opened again by Reset & reconnect starts from:
     * the live one it replaces. Storage may be unavailable or behind it, and a
     * remote the new roster did not list would be closed before the daemon
     * had confirmed anything.
     */
    let rosterSeed: readonly HappyAgentConnectionItem[] | undefined;
    const rosterPersistence: HappyAgentConnectionsPersistence = {
        read() {
            const seed = rosterSeed;
            rosterSeed = undefined;
            return seed ?? connectionsPersistence.read();
        },
        write: (items) => connectionsPersistence.write(items),
    };

    const host: HappyAgentHost = {
        applicationMenuOpen: () => void bridge.applicationMenuOpen().catch(() => undefined),
        directoryPick: () => bridge.directoryPick(),
    };

    let joining: string | undefined;
    /**
     * The connection the last run had on screen, selected again once the
     * roster lists it, unless the person picks another first. Until then the
     * default selection is not remembered, so it cannot overwrite the choice.
     */
    let selectedRestore: string | undefined =
        deps.only === undefined ? selectedPersistence.read() : deps.only.happyAgentId;
    if (selectedRestore === LOCAL_HAPPY_AGENT_ID) selectedRestore = undefined;
    let selectedWritten = selectedRestore;
    /**
     * Each failing connection that leaves this device, as the window shows it:
     * the network's diagnosis and its words in place of whatever failed. One
     * entry and one diagnosis always give the same object, so an unchanged
     * row keeps its identity.
     */
    const explained = new WeakMap<
        HappyAgentDirectoryEntry,
        { readonly diagnosis: HappyNetworkDiagnosis; readonly entry: HappyAgentDirectoryEntry }
    >();
    const networkExplained = (entry: HappyAgentDirectoryEntry): HappyAgentDirectoryEntry => {
        if (!deps.network || networkOrigin(entry) === undefined || !networkFailing(entry))
            return entry;
        const diagnosis = deps.network.get().diagnosis ?? "unknown";
        const held = explained.get(entry);
        if (held?.diagnosis === diagnosis) return held.entry;
        const next: HappyAgentDirectoryEntry = {
            ...entry,
            network: diagnosis,
            message: happyNetworkExplain(diagnosis, entry.happyCloud ? "Happy Cloud" : entry.label)
                .message,
        };
        explained.set(entry, { diagnosis, entry: next });
        return next;
    };
    const publish = (): void => {
        const previous = snapshot.happyAgents.find(
            (entry) => entry.id === snapshot.activeHappyAgentId,
        )?.setup?.onboarding;
        const membership = roster?.get();
        const orderedRemotes =
            membership?.items.flatMap((item) => {
                const remote = remotes.get(item.id);
                return remote ? [remote.entry] : [];
            }) ?? [];
        // Retain remotes held through a local restart, in their last visible order.
        const orderedIds = new Set(orderedRemotes.map((entry) => entry.id));
        for (const entry of snapshot.happyAgents) {
            const remote = remotes.get(entry.id);
            if (remote && !orderedIds.has(entry.id)) {
                orderedRemotes.push(remote.entry);
                orderedIds.add(entry.id);
            }
        }
        for (const remote of remotes.values())
            if (!orderedIds.has(remote.entry.id)) orderedRemotes.push(remote.entry);
        snapshot = {
            activeHappyAgentId: roster?.get().selectedId ?? LOCAL_HAPPY_AGENT_ID,
            happyAgents: [happyAgent.entry, ...orderedRemotes].map(networkExplained),
            reordering: membership?.reordering,
            reorderError: membership?.reorderError,
            // The web app has one connection and no list to choose from, so
            // a failure to read the list is no news: its server, which refuses
            // everything until a member is admitted, says why on its own screens.
            ...(roster?.get().error && !happyAgent.entry.happyCloud
                ? { error: roster.get().error }
                : {}),
        };
        const selected = snapshot.happyAgents.find(
            (entry) => entry.id === snapshot.activeHappyAgentId,
        );
        const current = selected?.setup?.onboarding;
        if (previous !== current) previous?.onboardingShow(false);
        if (selected?.happyCloud && current && (current !== previous || joining === selected.id)) {
            const joined = joining === selected.id;
            if (joined) joining = undefined;
            current.onboardingShow(true, joined);
        }
        if (
            selectedRestore === undefined &&
            snapshot.activeHappyAgentId !== undefined &&
            snapshot.activeHappyAgentId !== selectedWritten
        ) {
            selectedWritten = snapshot.activeHappyAgentId;
            if (deps.only === undefined) selectedPersistence.write(selectedWritten);
        }
        // A connection that leaves this device and is failing has the network
        // it is on asked why; the store reuses an answer it has just found.
        if (deps.network)
            for (const entry of snapshot.happyAgents) {
                const origin = networkOrigin(entry);
                if (origin !== undefined && networkFailing(entry))
                    deps.network.failureDiagnose(origin);
            }
        for (const listener of listeners) listener();
        for (const waiter of publishWaiters) waiter();
    };

    /**
     * Whether the window, on this server, already shows what it will show
     * next rather than its "Connecting": a step of its onboarding, the
     * workspace, or the way to sign in again.
     */
    const cloudLanded = (id: string): boolean => {
        const entry = remotes.get(id)?.entry;
        if (!entry) return false;
        const setup = entry.setup?.onboarding.get();
        return (
            entry.signIn !== undefined ||
            entry.access !== undefined ||
            entry.session !== undefined ||
            (setup !== undefined &&
                (setup.flow?.offered === true || happyAgentOnboardingCovers(setup)))
        );
    };

    /**
     * Says a Happy Cloud server is not letting its member in, and follows it
     * until it does: asked again every 15 s while it is the server on screen
     * and the window is shown, and at once whenever the window comes back.
     * The sign-in and everything the window holds stay; once the server lets
     * them in, its connection is opened afresh.
     */
    const accessRefused = (remote: LocalHappyAgent, state: ServerAccessRefused): void => {
        remote.accessProbe = undefined;
        if (state === "waitlisted" && remote.entry.remoteId !== undefined)
            deps.waitlist?.waitlisted(remote.entry.remoteId);
        if (remote.entry.access?.state !== state) {
            remote.entry = { ...remote.entry, access: { state } };
            publish();
        }
        // Its connection is put down rather than left to be refused again and
        // again: a fresh one opens once the server lets the member in. It is
        // put down after whatever of it reported the refusal has returned.
        if (remote.connection) queueMicrotask(() => accessSuspend(remote));
        if (remote.accessFollowStop) return;
        let asking = false;
        const ask = (): void => {
            const read = remote.accessRead;
            if (asking || !read || !remote.entry.access) return;
            asking = true;
            void read()
                .then((answer) => {
                    if (!remote.entry.access || remotes.get(remote.entry.id) !== remote) return;
                    if (answer === "waitlisted" || answer === "banned") {
                        accessRefused(remote, answer);
                        return;
                    }
                    // Nothing it could read (an outage, a sign-in to finish)
                    // keeps the screen as it is until the next try.
                    if (answer !== "active") return;
                    accessAdmitted(remote);
                })
                .catch(() => undefined)
                .finally(() => {
                    asking = false;
                });
        };
        const tick = (): void => {
            if (
                remote.entry.access?.state === "waitlisted" &&
                snapshot.activeHappyAgentId === remote.entry.id &&
                document.visibilityState === "visible"
            )
                ask();
        };
        // The window coming back, by focus or by being shown again, asks
        // every server still refusing, whichever is on screen.
        const shown = (): void => {
            if (document.visibilityState === "visible") ask();
        };
        const timer = setInterval(tick, ACCESS_POLL_MS);
        window.addEventListener("focus", ask);
        // Fired at the document, it bubbles to the window.
        window.addEventListener("visibilitychange", shown);
        remote.accessFollowStop = () => {
            clearInterval(timer);
            window.removeEventListener("focus", ask);
            window.removeEventListener("visibilitychange", shown);
            remote.accessFollowStop = undefined;
        };
    };

    /** Closes a refusing server's connection, still following whether it lets its member in. */
    const accessSuspend = (remote: LocalHappyAgent): void => {
        if (!remote.entry.access || !remote.connection || remotes.get(remote.entry.id) !== remote)
            return;
        const followStop = remote.accessFollowStop;
        remote.accessFollowStop = undefined;
        connectionReplace(remote);
        remote.accessFollowStop = followStop;
        publish();
    };

    /**
     * Whether a failure of a Happy Cloud server's connection may be shown as
     * one. Whatever failed (a route refused, a stream that would not open), the
     * server is first asked whether it lets its member in: a waitlist or a ban
     * is its own screen, and only a server that is not refusing them, or that
     * cannot be asked at all, is one the window could not reach. Until it
     * answers the failure waits; `again` shows it once it may be. Any other
     * Happy Agent's failure is shown at once.
     */
    const accessSettled = (remote: LocalHappyAgent, again: () => void): boolean => {
        const read = remote.accessRead;
        if (!read || remote.accessProbe?.phase === "shown") return true;
        // Already refusing: its own screen is up, and it is being followed.
        if (remote.entry.access) return false;
        if (remote.accessProbe) {
            remote.accessProbe.again = again;
            return false;
        }
        const probe: NonNullable<LocalHappyAgent["accessProbe"]> = { phase: "asking", again };
        remote.accessProbe = probe;
        void read()
            .catch(() => undefined)
            .then((answer) => {
                if (remote.accessProbe !== probe) return;
                if (answer === "waitlisted" || answer === "banned") {
                    accessRefused(remote, answer);
                    return;
                }
                probe.phase = "shown";
                const shown = probe.again;
                probe.again = undefined;
                shown?.();
            });
        return false;
    };

    /** The page's own transport, with every read of a Happy Cloud server bounded. */
    const cloudFetch = desktopCloudFetchCreate((input, init) => fetch(input, init));

    /**
     * A Happy Cloud server's own refusal for its state, met on any request its
     * connection makes, the event stream's included: the server says so at once
     * rather than as a failure of whatever asked.
     */
    const accessWatchedFetch =
        (remote: LocalHappyAgent): typeof globalThis.fetch =>
        async (input, init) => {
            const response = await cloudFetch(input, init);
            if (response.status !== 403) return response;
            const refusal = serverAccessRefusal(
                response.status,
                response.headers.get("content-type"),
                await response
                    .clone()
                    .text()
                    .catch(() => ""),
            );
            if (refusal && remotes.get(remote.entry.id) === remote) accessRefused(remote, refusal);
            return response;
        };

    /** One connection's transport, which names this window to a server that takes client tools. */
    const apiFetchOf = (
        happyAgent: LocalHappyAgent,
        endpoint: string,
        transport?: typeof globalThis.fetch,
    ): typeof globalThis.fetch => {
        happyAgent.apiFetch = desktopApiFetchCreate({
            endpoint,
            clientId: () =>
                happyAgentHealthCapability(happyAgent.connection?.sync.health(), "clientTools")
                    ? deps.clientId
                    : undefined,
            ...(transport ? { transport } : {}),
        });
        return happyAgent.apiFetch;
    };

    /** The server lets its member in again: its screen goes and it connects afresh. */
    const accessAdmitted = (remote: LocalHappyAgent): void => {
        remote.accessFollowStop?.();
        if (!remote.entry.access) return;
        if (remote.entry.access.state === "waitlisted" && remote.entry.remoteId !== undefined)
            deps.waitlist?.admitted(remote.entry.remoteId);
        const { access: _access, ...entry } = remote.entry;
        remote.entry = {
            ...entry,
            status: "connecting",
            message: connectingMessage(entry),
        };
        remote.reopen?.();
        publish();
    };

    /**
     * Marks a remote whose sign-in ended; the sidebar then offers a new one. A
     * failed request says so only while nothing answers; the shell, which
     * holds the sign-in, says so even over a session still on screen.
     */
    const signInRequire = (
        remote: LocalHappyAgent,
        reported?: { readonly message?: string; readonly first?: boolean },
    ): void => {
        if (remote.entry.signIn || (remote.entry.session && !reported)) return;
        remote.signInHeld = false;
        // A server added by address that the shell has held no sign-in for in
        // this run is being signed in to for the first time, whichever says so.
        const remoteId = remote.entry.remoteId;
        const first =
            reported?.first ??
            (remote.entry.serverUrl !== undefined &&
                remoteId !== undefined &&
                deps.serverSessions?.get().sessions.get(remoteId) === undefined);
        // A Happy Cloud server's data does not outlive its sign-in here: the
        // session and everything it holds go, and so does what the window
        // stored for it. Signing out ends it as surely as a refused refresh;
        // a first sign-in has nothing to erase.
        if (remote.entry.happyCloud && (!first || remote.entry.session || remote.entry.setup)) {
            connectionClose(remote);
            remote.picturePending = undefined;
            deps.connectionDataErase?.(remote.entry.id);
            // A fresh connection waits for the next sign-in, as a server never
            // signed in to does.
            remote.reopen?.();
        }
        remote.entry = {
            ...remote.entry,
            status: "error",
            message:
                reported?.message ??
                (first ? t().desktop.directory.signInToUse : t().desktop.cloud.signInEnded),
            signIn: { phase: "required", reason: first ? "first" : "ended" },
        };
        publish();
    };

    /** Resolves with why the sign-in did not finish, or nothing once it has. */
    const signIn = (remote: LocalHappyAgent, source: ServerSource): Promise<string | undefined> => {
        if (!remote.entry.signIn) return Promise.resolve(undefined);
        if (remote.entry.signIn.phase === "browser")
            return Promise.resolve(t().desktop.directory.signInStarted);
        const controller = new AbortController();
        remote.signInAbort?.abort();
        remote.signInAbort = controller;
        const phase = (next: HappyAgentDirectorySignIn): void => {
            if (remote.signInAbort !== controller || !remote.entry.signIn) return;
            remote.entry = { ...remote.entry, signIn: next };
            publish();
        };
        const connectionId = remote.entry.remoteId;
        if (connectionId === undefined) return Promise.resolve(t().desktop.directory.noConnection);
        return source
            .serverSignIn(
                connectionId,
                {
                    signInOpened: (host) =>
                        phase(
                            happyCloudServerNameOf(connectionId) === undefined
                                ? { phase: "browser", host }
                                : { phase: "browser" },
                        ),
                },
                controller.signal,
            )
            .then(
                () => {
                    if (remote.signInAbort !== controller)
                        return t().desktop.directory.signInStopped;
                    remote.signInAbort = undefined;
                    // The connection's own retry brings the server's work in;
                    // until it answers the entry says it is connecting.
                    // One that stayed connected throughout has no change left to report.
                    const { signIn: _signIn, ...entry } = remote.entry;
                    remote.entry = entry.session
                        ? { ...entry, ...connectionRead(remote, entry.session.connection.get()) }
                        : {
                              ...entry,
                              status: "connecting",
                              message: connectingMessage(entry),
                          };
                    publish();
                    deps.signInEnded?.(remote.entry.id, { ok: true });
                    return undefined;
                },
                (error: unknown) => {
                    if (remote.signInAbort !== controller)
                        return t().desktop.directory.signInStopped;
                    const failure = happyAgentUserError(error);
                    const message = failure.message;
                    // Shown while this sign-in is still the remote's, so its
                    // Try again replaces "Signing in…"; only then let go.
                    phase({ phase: "failed", message });
                    remote.signInAbort = undefined;
                    deps.signInEnded?.(remote.entry.id, { ok: false, code: failure.code });
                    return message;
                },
            );
    };

    /**
     * Stops the sign-in whose browser is open. The shell drops the attempt, so
     * the browser's late return finishes nothing, and the remote wants a
     * sign-in as it did before.
     */
    const signInCancel = (remote: LocalHappyAgent): void => {
        const controller = remote.signInAbort;
        if (!controller || remote.entry.signIn?.phase !== "browser") return;
        remote.signInAbort = undefined;
        controller.abort();
        const remoteId = remote.entry.remoteId;
        const first =
            remoteId !== undefined &&
            deps.serverSessions?.get().sessions.get(remoteId) === undefined;
        remote.entry = {
            ...remote.entry,
            signIn: { phase: "required", reason: first ? "first" : "ended" },
        };
        publish();
    };

    /**
     * Whether the shell holds a sign-in for this server, or has not said yet. A
     * refused request then ends nothing: the shell refreshes the sign-in, and
     * only its own word that it ended has the window ask for a new one.
     */
    const signInHeld = (remote: LocalHappyAgent): boolean => {
        const sessions = deps.serverSessions?.get();
        const { remoteId, serverUrl, happyCloud } = remote.entry;
        if (!sessions || remoteId === undefined) return false;
        if (!sessions.loaded) return serverUrl !== undefined || happyCloud === true;
        const state = sessions.sessions.get(remoteId)?.state;
        return state === "signedIn" || state === "restoring";
    };

    /** Whether the shell holds no sign-in for a server added by address. */
    const serverSignedOut = (remote: LocalHappyAgent): boolean => {
        const sessions = deps.serverSessions?.get();
        const remoteId = remote.entry.remoteId;
        return (
            sessions?.loaded === true &&
            remote.entry.serverUrl !== undefined &&
            remoteId !== undefined &&
            sessions.sessions.get(remoteId)?.state !== "signedIn" &&
            sessions.sessions.get(remoteId)?.state !== "restoring"
        );
    };

    /**
     * Holds every server added by address to the shell's word on its sign-in:
     * one without a sign-in wants one, and one signed in again elsewhere, in
     * another window or by a refresh, has its connection's state back.
     */
    const sessionsReconcile = (notified = false): void => {
        const sessions = deps.serverSessions?.get();
        if (!sessions?.loaded) return;
        if (deps.cloud) {
            cloudShown = cloudItems([...sessions.sessions.keys(), ...cloudWanted]);
            roster?.connectionsDirectSet(cloudShown);
        }
        for (const remote of remotes.values()) {
            if (remote.entry.serverUrl === undefined || remote.entry.remoteId === undefined)
                continue;
            const session = sessions.sessions.get(remote.entry.remoteId);
            // A sign-in kept from the last run is being refreshed; the
            // connection's own retry brings the server in once it is.
            if (session?.state === "restoring") continue;
            if (session?.state !== "signedIn") {
                // A server the shell has no word on, or lists as signed out
                // without a reason, was never signed in to in this run; one
                // signed out with a reason had a sign-in that ended.
                signInRequire(
                    remote,
                    session?.message === undefined
                        ? { message: t().desktop.directory.signInToUse, first: true }
                        : { message: session.message },
                );
                continue;
            }
            // A replacement and a routine token refresh both say signedIn.
            // The server distinguishes them by a binding stable on refresh.
            if (notified && remote.entry.happyCloud) {
                const onboarding = remote.entry.setup?.onboarding;
                if (onboarding?.get().state?.desktopHandoff?.sessionBinding)
                    onboarding.onboardingRead();
            }
            if (remote.entry.signIn?.phase !== "required") continue;
            const { signIn: _signIn, ...entry } = remote.entry;
            remote.entry = entry.session
                ? { ...entry, ...connectionRead(remote, entry.session.connection.get()) }
                : { ...entry, status: "connecting", message: connectingMessage(entry) };
            publish();
        }
    };

    /**
     * Closes a connection that another takes the place of. A sign-in in the
     * browser is the person's, not the connection's: it goes on, and ends as
     * it ends, never left on "Signing in…".
     */
    const connectionReplace = (happyAgent: LocalHappyAgent): void => {
        const signInAbort = happyAgent.signInAbort;
        happyAgent.signInAbort = undefined;
        connectionClose(happyAgent);
        happyAgent.signInAbort = signInAbort;
    };

    const connectionClose = (happyAgent: LocalHappyAgent): void => {
        happyAgent.accessFollowStop?.();
        happyAgent.signInAbort?.abort();
        happyAgent.signInAbort = undefined;
        happyAgent.connectionUnsubscribe?.();
        happyAgent.connectionUnsubscribe = undefined;
        happyAgent.workspaceUnsubscribe?.();
        happyAgent.workspaceUnsubscribe = undefined;
        happyAgent.taskRepositoriesUnsubscribe?.();
        happyAgent.taskRepositoriesUnsubscribe = undefined;
        happyAgent.nodeUnsubscribe?.();
        happyAgent.nodeUnsubscribe = undefined;
        happyAgent.pictureUnfollow?.();
        happyAgent.pictureUnfollow = undefined;
        happyAgent.attentionUnfollow?.();
        happyAgent.attentionUnfollow = undefined;
        happyAgent.clientToolsUnfollow?.();
        happyAgent.clientToolsUnfollow = undefined;
        happyAgent.node?.[Symbol.dispose]();
        happyAgent.node = undefined;
        happyAgent.connection?.dispose();
        happyAgent.connection = undefined;
        happyAgent.url = undefined;
        // The last known name and picture stay: a machine that dropped off is
        // still the same machine, and its tile must not go blank.
        happyAgent.entry = {
            ...happyAgent.entry,
            bots: [],
            botsCreating: [],
            projects: [],
            projectsStatus: "loading",
            projectAdd: PROJECT_ADD_IDLE,
            subtaskFailures: NO_SUBTASK_FAILURES,
            botFailures: NO_BOT_FAILURES,
            actionFailure: undefined,
            tasks: NO_TASKS,
            taskFailures: NO_TASK_FAILURES,
            taskVisiting: undefined,
            session: undefined,
            setup: undefined,
        };
    };

    /**
     * Gives a server just created the picture chosen for it, over the
     * connection signed in to it. The server's own `config.updated` brings the
     * picture to its tile once it is kept; one that is not kept is only logged,
     * since the server is there either way.
     */
    const nodePictureSend = (id: string, picture: HappyAgentAvatarImage): void => {
        const failed = (error: unknown): void => {
            console.warn("The new server's picture was not sent.", error);
            const remote = remotes.get(id);
            if (!remote) return;
            remote.entry = { ...remote.entry, pictureFailure: t().desktop.directory.pictureFailed };
            publish();
        };
        const url = remotes.get(id)?.url;
        if (url === undefined) {
            failed(new Error(t().desktop.directory.noConnectionYet));
            return;
        }
        void happyCloudRequestCreate({ endpoint: url, token: LOCAL_CAPABILITY })(
            "PUT",
            "v0/node/avatar",
            new Blob([picture.data], { type: picture.contentType }),
            { "content-type": picture.contentType },
        ).catch(failed);
    };

    /**
     * Sends a held picture once this connection's profile store says the
     * creator's profile is saved, in this run, however long that takes.
     */
    const pictureFollow = (remote: LocalHappyAgent): void => {
        remote.pictureUnfollow?.();
        remote.pictureUnfollow = undefined;
        const profile = remote.connection?.setup?.profile;
        if (!profile || remote.picturePending === undefined) return;
        const check = (): void => {
            const picture = remote.picturePending;
            if (picture === undefined || !profile.get().saved) return;
            remote.picturePending = undefined;
            remote.pictureUnfollow?.();
            remote.pictureUnfollow = undefined;
            nodePictureSend(remote.entry.id, picture);
        };
        remote.pictureUnfollow = profile.subscribe(check);
        check();
    };

    /**
     * Lists a Happy Cloud server the shell holds a sign-in for, waits until
     * `deadline` to hear it signed in, and asks the server whether it lets
     * its member in. Nothing is selected and no answer is kept.
     */
    const cloudAsk = async (connectionId: string, deadline: number): Promise<CloudAsked> => {
        const item = cloudItems([connectionId])[0];
        const sessions = deps.serverSessions;
        if (!item || !sessions) return cloudUnknown();
        cloudWanted = new Set([...cloudWanted, connectionId]);
        sessionsReconcile();
        // The shell signed in with tokens the accounts service issued; the
        // window waits to hear it.
        const signedIn = await waitUntil(
            deadline,
            () => sessions.get().sessions.get(connectionId)?.state === "signedIn",
            sessions.subscribe,
        );
        if (!signedIn) return { ok: false, message: t().desktop.directory.signInUnfinished };
        // Signed in, the server says whether it lets its member in.
        const answer = await remotes
            .get(item.id)
            ?.accessRead?.()
            .catch(() => undefined);
        if (answer === "forbidden") return { ok: false, message: t().desktop.directory.notMember };
        return { ok: true, access: answer };
    };

    /** Waits, until `deadline`, for a listed server to show what it will show next. */
    const cloudLand = (id: string, deadline: number): Promise<boolean> =>
        waitUntil(
            deadline,
            () => cloudLanded(id),
            (listener) => {
                publishWaiters.add(listener);
                return () => publishWaiters.delete(listener);
            },
        );

    /** A server this window just made: its creator's setup follows, with its picture. */
    const cloudCreatedGive = (id: string, created: CloudCreated | undefined) => {
        const remote = remotes.get(id);
        if (created) desktopCloudServerCreatedUpdate(id, true);
        if (remote && created?.picture) {
            remote.picturePending = created.picture;
            pictureFollow(remote);
        }
        return remote;
    };

    function cloudForget(connectionId: string): void {
        const wanted = new Set(cloudWanted);
        wanted.delete(connectionId);
        cloudWanted = wanted;
        sessionsReconcile();
    }

    /** Removes a Happy Cloud server the reader no longer belongs to. */
    const cloudServerForgetOf = (connectionId: string) => async (): Promise<void> => {
        const name = happyCloudServerNameOf(connectionId);
        if (name === undefined || !bridge.happyCloud) return;
        if (bridge.happyCloud.accounts) await bridge.happyCloud.serverRemove(name, connectionId);
        else await bridge.happyCloud.serverRemove(name);
        cloudForget(connectionId);
    };

    const connectionOpen = (
        happyAgent: LocalHappyAgent,
        client: HappyAgentClient,
        hostServicesUrl: string,
    ): void => {
        const happyAgentHttpUrl = client.endpoint.replace(/\/$/u, "");
        const cloudName =
            happyAgent.entry.remoteId === undefined
                ? undefined
                : happyCloudServerNameOf(happyAgent.entry.remoteId);
        const access = happyAgent.entry.access;
        connectionReplace(happyAgent);
        happyAgent.reopen = () => connectionOpen(happyAgent, client, hostServicesUrl);
        happyAgent.url = happyAgentHttpUrl;
        // Only a Happy Cloud server says whether it lets its members in. The
        // transport adds the server's token, and refreshes a refused one once.
        happyAgent.accessRead =
            cloudName === undefined
                ? undefined
                : async () => {
                      const send = happyAgent.apiFetch ?? fetch;
                      const response = await send(`${happyAgentHttpUrl}/v0/server/access`, {
                          headers: {
                              accept: "application/json",
                              authorization: `Bearer ${LOCAL_CAPABILITY}`,
                          },
                          redirect: "manual",
                      });
                      return serverAccessAnswer(
                          response.status,
                          response.headers.get("content-type"),
                          await response.text(),
                      );
                  };
        happyAgent.accessProbe = undefined;
        // Opened again while the server refuses, it is still followed, and
        // nothing more is asked of it until it lets its member in.
        if (access) {
            accessRefused(happyAgent, access.state);
            return;
        }
        // One last heard waiting its turn, in an earlier run, is asked at once
        // as it opens: a server let in meanwhile is told as one, and one
        // still waiting takes its reservation's place without first failing.
        const remoteId = happyAgent.entry.remoteId;
        const read = happyAgent.accessRead;
        if (read && remoteId !== undefined && deps.waitlist?.remembered(remoteId))
            void read()
                .then((answer) => {
                    if (remotes.get(happyAgent.entry.id) !== happyAgent) return;
                    if (answer === "waitlisted" || answer === "banned")
                        accessRefused(happyAgent, answer);
                    else if (answer === "active" && !happyAgent.entry.access)
                        deps.waitlist?.admitted(remoteId);
                })
                .catch(() => undefined);
        const connection: HappyAgentConnectionHandle = happyAgentConnectionOpen({
            cloudHost: deps.cloudHostFor(happyAgent.entry.id),
            initialAgentId: deps.initialAgentId?.(happyAgent.entry.id),
            guidedMobileSetup: happyAgent.entry.id === LOCAL_HAPPY_AGENT_ID,
            // The local daemon is the one this app installed and runs solo;
            // only a remote Happy Agent, or the Happy Cloud server the web
            // app is served by, can be a team that needs a profile.
            memberProfileRequired:
                happyAgent.entry.id !== LOCAL_HAPPY_AGENT_ID || deps.localHappyCloud === true,
            host: happyAgent.entry.remoteId
                ? {
                      projectSource: "repository",
                      applicationMenuOpen: host.applicationMenuOpen,
                      directoryPick: async () => undefined,
                  }
                : host,
            happyAgentId: happyAgent.entry.id,
            client,
            ...(happyAgent.apiFetch ? { apiFetch: happyAgent.apiFetch } : {}),
            hostServicesUrl,
            // A Happy Agent on another machine is what this computer's devices
            // and ports can reach; the local one already has them. The shell
            // bridges them for the main window alone.
            deviceBridges: happyAgent.entry.remoteId !== undefined && deps.only === undefined,
            ...(deps.only ? { workspaceMemory: deps.only.workspaceMemory } : {}),
            ...(happyAgent.entry.happyCloud || cloudName !== undefined ? { happyCloud: true } : {}),
            // Only the shell reads this computer's credentials, and only a
            // Happy Cloud server takes them. Leaving or deleting the server
            // takes it out of this window, as removing it from the rail does.
            ...(bridge.happyCloud && cloudName !== undefined && happyAgent.entry.remoteId
                ? {
                      ...(bridge.happyCloud.supervisor && deps.only === undefined
                          ? {
                                thisComputerHost: desktopThisComputerHostCreate(
                                    bridge.happyCloud.supervisor,
                                    happyAgent.entry.remoteId,
                                ),
                            }
                          : {}),
                      ...(bridge.happyCloud.phonePairing
                          ? {
                                phonePairingHost: desktopPhonePairingHostCreate(
                                    bridge.happyCloud.phonePairing,
                                    happyAgent.entry.remoteId,
                                ),
                            }
                          : {}),
                      cloudServer: {
                          name: cloudName,
                          forget: cloudServerForgetOf(happyAgent.entry.remoteId),
                      },
                  }
                : {}),
            happyAgentHttpUrl,
            modelPreferencePersistence: deps.modelPreferencePersistence(happyAgent.entry.id),
            terminalColorScheme: deps.terminalColorScheme,
            ...(deps.viewersActivity ? { viewersActivity: deps.viewersActivity } : {}),
            deps: {
                conversationOpen: (location, replace) =>
                    replace
                        ? deps.conversationOpen(happyAgent.entry.id, location, true)
                        : deps.conversationOpen(happyAgent.entry.id, location),
                groupOpen: (groupId) => deps.groupOpen(happyAgent.entry.id, groupId),
                groupForget: (groupId) => deps.groupForget(happyAgent.entry.id, groupId),
                subtasksForget: (removed, open) =>
                    deps.subtasksForget(happyAgent.entry.id, removed, open),
                activity: (activity) => deps.activity?.(happyAgent.entry.id, activity),
                cloudNetworkEvent: (event) => deps.cloudNetworkEvent?.(happyAgent.entry.id, event),
                ...(deps.cloudObserve
                    ? { cloudObserve: deps.cloudObserve(happyAgent.entry.id) }
                    : {}),
                ...(deps.configObserve ? { configObserve: deps.configObserve() } : {}),
                ...(deps.mobilePairingObserve
                    ? { mobilePairingObserve: deps.mobilePairingObserve(happyAgent.entry.id) }
                    : {}),
                sessionFinished: (sessionId, stillCurrent) =>
                    deps.sessionFinished?.(happyAgent.entry.id, sessionId, stillCurrent),
                sessionChanged: () => {
                    if (!happyAgent.entry.happyCloud || happyAgent.connection !== connection)
                        return;
                    connectionClose(happyAgent);
                    happyAgent.picturePending = undefined;
                    deps.connectionDataErase?.(happyAgent.entry.id);
                    happyAgent.reopen?.();
                    publish();
                },
                messagingMessageArrived: (channelId) =>
                    deps.messagingMessageArrived?.(happyAgent.entry.id, channelId),
                messagingChannelRemoved: (channelId) =>
                    deps.messagingChannelRemoved?.(happyAgent.entry.id, channelId),
                compatibility: (mismatch) => {
                    if (happyAgent.protocolMismatch?.message === mismatch?.message) return;
                    happyAgent.protocolMismatch = mismatch;
                    const {
                        protocolMismatch: _protocolMismatch,
                        message: _message,
                        ...entry
                    } = happyAgent.entry;
                    happyAgent.entry = mismatch
                        ? {
                              ...entry,
                              protocolMismatch: mismatch,
                              message: mismatch.message,
                          }
                        : entry;
                    publish();
                },
                unavailable: (error) => {
                    // A Happy Cloud server refusing for its state is never a
                    // sign-out: its screen says so, and it is asked again.
                    const refusal =
                        cloudName === undefined ? undefined : serverAccessRefusalOf(error);
                    if (refusal) {
                        accessRefused(happyAgent, refusal);
                        return;
                    }
                    if (happyAgent.connection?.get() || happyAgent.entry.session) return;
                    // Only a remote is signed in to; the local daemon's
                    // capability is the shell's and never expires this way.
                    const authFailure =
                        happyAgent.entry.remoteId === undefined
                            ? undefined
                            : serverAuthFailure(error);
                    happyAgent.signInHeld = authFailure !== undefined && signInHeld(happyAgent);
                    if (happyAgent.signInHeld) return;
                    if (authFailure === "signInRequired") {
                        signInRequire(happyAgent);
                        return;
                    }
                    // Happy's own 401 is also how a member who has not finished
                    // onboarding is refused, so discovery decides. Onboarding
                    // and a transient refusal are left to the connection's own
                    // profile step and retry.
                    if (
                        authFailure === "authenticationCheck" &&
                        !happyAgent.authenticationChecking
                    ) {
                        happyAgent.authenticationChecking = true;
                        void client.getAuthentication().then(
                            (response) => {
                                happyAgent.authenticationChecking = false;
                                if (serverAuthenticationOutcome(response) === "signInRequired")
                                    signInRequire(happyAgent);
                            },
                            (checkError: unknown) => {
                                happyAgent.authenticationChecking = false;
                                if (serverAuthFailure(checkError) === "signInRequired")
                                    signInRequire(happyAgent);
                            },
                        );
                    }
                    const message = error instanceof Error ? error.message : String(error);
                    const failed = (): void => {
                        if (happyAgent.connection?.get() || happyAgent.entry.session) return;
                        if (
                            happyAgent.entry.status === "error" &&
                            happyAgent.entry.message === message
                        )
                            return;
                        happyAgent.entry = { ...happyAgent.entry, status: "error", message };
                        publish();
                    };
                    if (accessSettled(happyAgent, failed)) failed();
                },
                changed: () => {
                    const session = happyAgent.connection?.get();
                    happyAgent.entry = {
                        ...happyAgent.entry,
                        setup: happyAgent.connection?.setup,
                    };
                    // A daemon that has not finished starting is a machine on
                    // its way up, so it holds the connecting state it was
                    // already in rather than becoming a failure the window has
                    // to report and the reader has to dismiss.
                    if (happyAgent.connection?.starting() === true) {
                        happyAgent.entry = {
                            ...happyAgent.entry,
                            status: "connecting",
                            message: t().desktop.directory.agentStarting,
                            projectsStatus: "loading",
                        };
                        publish();
                        return;
                    }
                    const failure = happyAgent.connection?.failure();
                    // One waiting on the shell's refresh is still connecting, below.
                    const waiting =
                        happyAgent.signInHeld && !session && !happyAgent.protocolMismatch;
                    if (failure && !waiting) {
                        const failed = (): void => {
                            const message = happyAgent.connection?.failure();
                            if (!message || happyAgent.connection?.get()) return;
                            happyAgent.entry = {
                                ...happyAgent.entry,
                                status: "error",
                                message,
                                projectsStatus: "error",
                            };
                            publish();
                        };
                        if (accessSettled(happyAgent, failed)) {
                            failed();
                            return;
                        }
                        // Not yet "Can't reach": the server is being asked
                        // whether it is refusing its member instead.
                        happyAgent.entry = {
                            ...happyAgent.entry,
                            status: "connecting",
                            message: connectingMessage(happyAgent.entry),
                            projectsStatus: "loading",
                        };
                        publish();
                        return;
                    }
                    if (!session) {
                        happyAgent.entry = {
                            ...happyAgent.entry,
                            status: "connecting",
                            message: connectingMessage(happyAgent.entry),
                            projectsStatus: "loading",
                        };
                        publish();
                        return;
                    }
                    // A session that loads is a server letting its member in.
                    happyAgent.accessProbe = undefined;
                    if (happyAgent.entry.access) {
                        happyAgent.accessFollowStop?.();
                        const { access: _access, ...admitted } = happyAgent.entry;
                        happyAgent.entry = admitted;
                    }
                    const sessionChanged = happyAgent.entry.session !== session;
                    if (sessionChanged) {
                        happyAgent.connectionUnsubscribe?.();
                        happyAgent.workspaceUnsubscribe?.();
                        happyAgent.workspaceUnsubscribe = session.workspace.subscribe(() => {
                            if (happyAgent.entry.session !== session) return;
                            // The workspace also announces every open-transcript
                            // delta. None of that belongs to this directory
                            // projection; republishing it would synchronously
                            // render the entire app shell once per token.
                            const projects = projectsRead(happyAgent.entry.id, session);
                            if (projectsMatch(happyAgent.entry, projects)) return;
                            happyAgent.entry = { ...happyAgent.entry, ...projects };
                            publish();
                        });
                        // A Happy Cloud server says which repositories each task
                        // works in; its rows wear their photos while it is open.
                        happyAgent.taskRepositoriesUnsubscribe?.();
                        happyAgent.taskRepositoriesUnsubscribe = undefined;
                        const taskRepositories = session.taskRepositories();
                        if (taskRepositories)
                            happyAgent.taskRepositoriesUnsubscribe = taskRepositories.subscribe(
                                () => {
                                    if (happyAgent.entry.session !== session) return;
                                    const { tasks, changed } = taskRepositories.get();
                                    const current = happyAgent.entry.taskRepositories;
                                    if (current?.tasks === tasks && current.changed === changed)
                                        return;
                                    happyAgent.entry = {
                                        ...happyAgent.entry,
                                        taskRepositories: { tasks, changed },
                                    };
                                    publish();
                                },
                            );
                        happyAgent.connectionUnsubscribe = session.connection.subscribe(() => {
                            if (happyAgent.entry.session !== session) return;
                            const state = session.connection.get();
                            // A Happy Cloud server whose stream drops may have
                            // put its member on its waitlist or banned them
                            // meanwhile: it is asked, once each time it drops.
                            if (state.connection === "connected")
                                happyAgent.accessProbe = undefined;
                            else if (state.connection === "disconnected")
                                accessSettled(happyAgent, () => undefined);
                            happyAgent.entry = {
                                ...happyAgent.entry,
                                ...connectionRead(happyAgent, state),
                            };
                            publish();
                        });
                    }
                    // A connection that answers again is signed in, however it got
                    // there, unless the shell says it holds no sign-in for it.
                    const ended = serverSignedOut(happyAgent);
                    if (!ended) {
                        happyAgent.signInAbort?.abort();
                        happyAgent.signInAbort = undefined;
                    }
                    const { signIn, ...signedIn } = happyAgent.entry;
                    happyAgent.entry = {
                        ...signedIn,
                        ...projectsRead(happyAgent.entry.id, session),
                        ...connectionRead(happyAgent, session.connection.get()),
                        session,
                        ...(ended && signIn
                            ? {
                                  signIn,
                                  status: "error" as const,
                                  message: happyAgent.entry.message,
                              }
                            : {}),
                    };
                    publish();
                },
            },
        });
        happyAgent.connection = connection;
        // Setup stores open nothing until they are watched, so they are
        // offered at once rather than after the daemon first answers: first-run
        // mobile pairing must not wait on anything the workspace needs.
        happyAgent.entry = { ...happyAgent.entry, setup: happyAgent.connection.setup };
        pictureFollow(happyAgent);
        // The installation's own name and picture ride the same sync feed as
        // the rest of this connection, so the rail tile follows a rename or a
        // new picture as soon as the daemon announces it.
        const node = happyAgentNodeStoreCreate(client.endpoint, connection.configuration);
        happyAgent.node = node;
        happyAgent.nodeUnsubscribe = node.subscribe(() => {
            if (happyAgent.node !== node) return;
            const { node: identity, workspacesUnavailable } = node.get();
            if (
                identity === happyAgent.entry.node &&
                workspacesUnavailable === happyAgent.entry.workspacesUnavailable
            )
                return;
            const { node: _node, workspacesUnavailable: _workspaces, ...entry } = happyAgent.entry;
            happyAgent.entry = {
                ...entry,
                ...(identity === undefined ? {} : { node: identity }),
                ...(workspacesUnavailable ? { workspacesUnavailable } : {}),
            };
            publish();
        });
        // The person's choices about this Happy Agent are its own user
        // settings: a remote's are read and written through its own route, with
        // its own authority, and belong to whoever that daemon authenticates.
        happyAgent.attentionUnfollow = deps.attentionFollow?.(happyAgent.entry.id, {
            client,
            sync: happyAgent.connection.sync,
        });
        happyAgent.clientToolsUnfollow = deps.clientToolsFollow?.(happyAgent.entry.id, {
            client,
            sync: happyAgent.connection.sync,
        });
    };

    const localReconcile = (): void => {
        const value = runtime.get();
        const target =
            value && value.phase === "ready" && value.activeTarget.mode === "local"
                ? value.activeTarget
                : undefined;
        if (!target) {
            // A computer that runs no Happy Agent still reaches Happy Cloud,
            // straight through the window's own route, with nothing to host it.
            if (value?.phase === "off" && value.directHttpUrl !== undefined && !roster) {
                const base = value.directHttpUrl.replace(/\/$/u, "");
                rosterOpen(
                    happyAgentConnectionsDirectStoreCreate(),
                    new HappyAgentClient({ endpoint: base, token: LOCAL_CAPABILITY }),
                    base,
                );
            }
            const unavailable =
                value?.phase === "off"
                    ? {
                          status: "disconnected" as const,
                          message: t().desktop.directory.notSetUp,
                      }
                    : value?.phase === "starting"
                      ? { status: "connecting" as const, message: value.message }
                      : value?.phase === "error"
                        ? { status: "error" as const, message: value.message }
                        : {
                              status: happyAgent.entry.session
                                  ? ("disconnected" as const)
                                  : ("connecting" as const),
                              message: happyAgent.entry.session
                                  ? t().desktop.directory.localDisconnected
                                  : t().desktop.directory.localConnecting,
                          };
            happyAgent.entry = { ...happyAgent.entry, ...unavailable };
            publish();
            return;
        }
        const starting = happyAgent.connection?.starting() === true;
        const failure = starting ? undefined : happyAgent.connection?.failure();
        happyAgent.entry = {
            ...happyAgent.entry,
            ...(failure
                ? { status: "error" as const, message: failure }
                : starting
                  ? { status: "connecting" as const, message: t().desktop.directory.agentStarting }
                  : happyAgent.entry.session
                    ? connectionRead(happyAgent, happyAgent.entry.session.connection.get())
                    : {
                          status: "connecting" as const,
                          message: connectingMessage(happyAgent.entry),
                      }),
            // The version the daemon itself last reported over this window's
            // connection wins: a daemon restarted behind the same endpoint is
            // read again there, while the host's figure is from when it
            // connected. The host's stands in only until the daemon has said.
            version: happyAgent.entry.session?.connection.get().version ?? target.happyAgentVersion,
        };
        const base = target.happyAgentHttpUrl.replace(/\/$/u, "");
        if (happyAgent.url !== base) {
            const client = new HappyAgentClient({
                endpoint: base,
                token: LOCAL_CAPABILITY,
                fetch: apiFetchOf(happyAgent, base, deps.localHappyCloud ? cloudFetch : undefined),
                vaultsApi: deps.localHappyCloud === true,
            });
            connectionOpen(happyAgent, client, base);
            rosterOpen(
                happyAgentConnectionsStoreCreate(
                    client,
                    happyAgent.connection!.sync,
                    rosterPersistence,
                ),
                client,
                base,
            );
        }
        publish();
    };

    /**
     * Makes `next` the roster every remote is opened from, through `client` at
     * `base`. Remotes it still lists keep their connections, so a computer that
     * sets up its own Happy Agent keeps its Happy Cloud servers open.
     */
    const rosterOpen = (
        next: HappyAgentConnectionsStore,
        client: HappyAgentClient,
        base: string,
    ): void => {
        rosterUnsubscribe?.();
        roster?.[Symbol.dispose]();
        roster = next;
        const rosterReconcile = (): void => {
            const membership = next.get();
            const restore = selectedRestore;
            if (restore !== undefined && membership.items.some((item) => item.id === restore)) {
                selectedRestore = undefined;
                // Selecting publishes again, and that reconciles the roster.
                if (membership.selectedId !== restore) {
                    next.connectionSelect(restore);
                    return;
                }
            }
            // A local restart takes the daemon down and brings it back with an
            // empty registry for a beat. Pruning against that would collapse
            // the rail and unmount every remote workspace, so known remotes
            // are held through it and reconciled once the daemon reports its
            // real membership again.
            const localRestarting = deps.localRestarting?.() === true;
            for (const [id, remote] of remotes) {
                if (membership.items.some((item) => item.id === id)) continue;
                if (localRestarting || deps.only !== undefined) continue;
                connectionClose(remote);
                remotes.delete(id);
                // A Happy Cloud server taken off the rail leaves nothing behind.
                if (remote.entry.happyCloud) deps.connectionDataErase?.(id);
            }
            for (const item of membership.items) {
                if (!item.remoteId) continue;
                if (deps.only !== undefined && deps.only.happyAgentId !== item.id) continue;
                let remote = remotes.get(item.id);
                if (!remote) {
                    const cloudServerName = happyCloudServerNameOf(item.remoteId);
                    remote = {
                        entry: {
                            id: item.id,
                            remoteId: item.remoteId,
                            ...(item.authentication === undefined
                                ? {}
                                : { authentication: item.authentication }),
                            ...(item.organizationId === undefined
                                ? {}
                                : { organizationId: item.organizationId }),
                            ...(item.instanceId === undefined
                                ? {}
                                : { instanceId: item.instanceId }),
                            ...(item.url === undefined ? {} : { serverUrl: item.url }),
                            ...(cloudServerName === undefined
                                ? {}
                                : {
                                      happyCloud: true as const,
                                      happyCloudName: cloudServerName,
                                      webOrigin: happyCloudWebOrigin(cloudServerName),
                                  }),
                            label: item.name,
                            bots: [],
                            botsCreating: [],
                            chiefOfStaffName: chiefOfStaffNames.read(item.id),
                            projects: [],
                            projectsStatus: "loading",
                            projectAdd: PROJECT_ADD_IDLE,
                            subtaskFailures: NO_SUBTASK_FAILURES,
                            botFailures: NO_BOT_FAILURES,
                            tasks: NO_TASKS,
                            taskFailures: NO_TASK_FAILURES,
                            status: "connecting",
                        },
                    };
                    remotes.set(item.id, remote);
                    connectionOpen(
                        remote,
                        new HappyAgentClient({
                            endpoint: client.endpoint,
                            token: LOCAL_CAPABILITY,
                            // A Happy Cloud server's every request is watched for
                            // its refusal of the member, through the same transport.
                            fetch: apiFetchOf(
                                remote,
                                `${base}/v0/connections/${item.remoteId}/api`,
                                happyCloudServerNameOf(item.remoteId) === undefined
                                    ? undefined
                                    : accessWatchedFetch(remote),
                            ),
                        }).connection(item.remoteId, {
                            vaultsApi: happyCloudServerNameOf(item.remoteId) !== undefined,
                        }),
                        `${base}/connections/${item.remoteId}`,
                    );
                } else {
                    // The roster names a remote's instance before it has
                    // connected here, so its links are matched at once.
                    const instanceId = instanceIdRead(remote, item);
                    if (
                        remote.entry.label !== item.name ||
                        (item.authentication !== undefined &&
                            remote.entry.authentication !== item.authentication) ||
                        remote.entry.organizationId !== item.organizationId ||
                        remote.entry.instanceId !== instanceId ||
                        remote.entry.serverUrl !== item.url
                    ) {
                        const {
                            organizationId: _previous,
                            serverUrl: _url,
                            ...entry
                        } = remote.entry;
                        remote.entry = {
                            ...entry,
                            label: item.name,
                            ...(item.authentication === undefined
                                ? {}
                                : { authentication: item.authentication }),
                            ...(item.organizationId === undefined
                                ? {}
                                : { organizationId: item.organizationId }),
                            ...(item.url === undefined ? {} : { serverUrl: item.url }),
                            instanceId,
                        };
                    }
                }
            }
            publish();
        };
        // The direct connections are known before the roster first answers.
        sessionsReconcile();
        rosterUnsubscribe = next.subscribe(() => {
            rosterReconcile();
            sessionsReconcile();
        });
        // The membership last confirmed is opened now, before the daemon is asked again.
        rosterReconcile();
        sessionsReconcile();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                runtimeUnsubscribe = runtime.subscribe(localReconcile);
                sessionsUnsubscribe = deps.serverSessions?.subscribe(() => sessionsReconcile(true));
                // A new diagnosis changes what a failing connection says.
                networkUnsubscribe = deps.network?.subscribe(publish);
                browserOpenUnsubscribe = bridge.browserOpenSubscribe((url) => {
                    if (deps.appLinkTake?.(url)) return;
                    // A share link, or a web link to a Happy Cloud server
                    // this window holds, opens there rather than as a page.
                    const web = happyCloudWebLinkParse(url);
                    if (
                        deps.happyLinkReceive &&
                        (happyShareLinkParse(url) !== undefined ||
                            (web !== undefined &&
                                snapshot.happyAgents.some(
                                    (entry) => entry.webOrigin === web.webOrigin,
                                )))
                    ) {
                        deps.happyLinkReceive(url);
                        return;
                    }
                    if (deps.webLinkOpen) {
                        deps.webLinkOpen(url);
                        return;
                    }
                    snapshot.happyAgents
                        .find((entry) => entry.id === snapshot.activeHappyAgentId)
                        ?.session?.workspace.panel.browserLinkAdd(url);
                });
                localReconcile();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                runtimeUnsubscribe?.();
                runtimeUnsubscribe = undefined;
                browserOpenUnsubscribe?.();
                browserOpenUnsubscribe = undefined;
                networkUnsubscribe?.();
                networkUnsubscribe = undefined;
                rosterUnsubscribe?.();
                rosterUnsubscribe = undefined;
                roster?.[Symbol.dispose]();
                roster = undefined;
                sessionsUnsubscribe?.();
                sessionsUnsubscribe = undefined;
                for (const remote of remotes.values()) connectionClose(remote);
                remotes.clear();
                connectionClose(happyAgent);
                snapshot = { happyAgents: [] };
            };
        },
        happyAgentActivate(id, joined) {
            if (joined) joining = id;
            if (snapshot.activeHappyAgentId === id) {
                const current = snapshot.happyAgents.find((entry) => entry.id === id)?.setup
                    ?.onboarding;
                const flow = current?.get().flow;
                // Selecting the server on screen again reopens the setup its
                // reader closed while it was still required.
                if (current && (joined || (flow?.screen === "away" && flow.offered))) {
                    joining = undefined;
                    current.onboardingShow(true, joined);
                }
            }
            selectedRestore = undefined;
            roster?.connectionSelect(id);
        },
        pictureFailureDismiss(id) {
            const remote = remotes.get(id);
            if (remote?.entry.pictureFailure === undefined) return;
            const { pictureFailure: _dismissed, ...entry } = remote.entry;
            remote.entry = entry;
            publish();
        },
        happyAgentReorder(id, afterId) {
            if (!roster) return;
            const cloud = cloudShown.map((item) => item.id);
            const moved = cloudShown.find((item) => item.id === id);
            if (moved) {
                // Happy Cloud's servers stay after the host's, in the order kept
                // here: one dropped among the host's leads them.
                const order = cloudShown.filter((item) => item !== moved);
                order.splice(order.findIndex((item) => item.id === afterId) + 1, 0, moved);
                cloudOrderPersistence.write(order.map((item) => item.remoteId!));
                sessionsReconcile();
                return;
            }
            // A host connection dropped among Happy Cloud's stays last of the host's.
            if (afterId !== null && cloud.includes(afterId))
                afterId =
                    roster
                        .get()
                        .items.filter(
                            (item) =>
                                item.remoteId !== undefined &&
                                item.id !== id &&
                                !cloud.includes(item.id),
                        )
                        .at(-1)?.id ?? null;
            roster.connectionReorder(id, afterId);
        },
        connectionsRetry() {
            for (const held of [happyAgent, ...remotes.values()]) {
                const entry = held.entry;
                if (networkOrigin(entry) === undefined || !networkFailing(entry)) continue;
                if (entry.session) entry.session.connection.retry();
                else if (held !== happyAgent && held.reopen) {
                    held.reopen();
                    held.entry = {
                        ...entry,
                        status: "connecting",
                        message: connectingMessage(entry),
                    };
                }
            }
            publish();
        },
        happyAgentReset(id) {
            const remote = remotes.get(id);
            if (remote) {
                if (!remote.reopen) return;
                remote.reopen();
                remote.entry = {
                    ...remote.entry,
                    status: "connecting",
                    message: connectingMessage(remote.entry),
                };
                publish();
                return;
            }
            if (id !== LOCAL_HAPPY_AGENT_ID || !happyAgent.connection) return;
            // The roster follows the local connection's feed, so it is opened
            // again with it; the remotes it lists keep their connections, and
            // the window stays on the server it was showing.
            const selected = roster?.get().selectedId;
            rosterSeed = roster?.get().items.filter((item) => item.remoteId !== undefined);
            connectionClose(happyAgent);
            localReconcile();
            rosterSeed = undefined;
            if (selected !== undefined) roster?.connectionSelect(selected);
        },
        ...(deps.servers
            ? {
                  happyAgentSignIn(id: string) {
                      const remote = remotes.get(id);
                      if (remote && deps.servers) void signIn(remote, deps.servers);
                  },
                  happyAgentSignInCancel(id: string) {
                      const remote = remotes.get(id);
                      if (remote) signInCancel(remote);
                  },
                  ...(deps.cloud
                      ? {
                            async happyAgentCloudConnect(
                                connectionId: string,
                                created?: { readonly picture?: HappyAgentAvatarImage },
                                wanted?: () => boolean,
                            ) {
                                const item = cloudItems([connectionId])[0];
                                // Its creator's setup ends in the Chief of
                                // Staff's conversation, even after a restart.
                                if (item && created && deps.serverSessions)
                                    desktopCloudServerCreatedUpdate(item.id, true);
                                const deadline = Date.now() + CLOUD_SIGNED_IN_WAIT_MS;
                                const asked = await cloudAsk(connectionId, deadline);
                                if (!asked.ok || !item) return asked.ok ? cloudUnknown() : asked;
                                // A waitlist or a ban is shown in the server's
                                // place, still signed in; one that cannot be
                                // read is left to the connection, as an older
                                // server is let in.
                                const remote = remotes.get(item.id);
                                if (
                                    remote &&
                                    (asked.access === "waitlisted" || asked.access === "banned")
                                )
                                    accessRefused(remote, asked.access);
                                // Whoever asked may have moved on while the
                                // shell's word was awaited: the server is in
                                // the list, and the screen is left as it is.
                                if (wanted && !wanted()) return { ok: true, selected: false };
                                joining = item.id;
                                selectedRestore = undefined;
                                roster?.connectionSelect(item.id);
                                if (created?.picture && remote) {
                                    remote.picturePending = created.picture;
                                    pictureFollow(remote);
                                }
                                // The screen that asked stays up until what
                                // follows it is drawn behind it, so the window
                                // changes once. Past the same wait it goes
                                // anyway, onto the server's own "Connecting".
                                await cloudLand(item.id, deadline);
                                return { ok: true };
                            },
                            happyAgentCloudAsk: (connectionId: string) =>
                                cloudAsk(connectionId, Date.now() + CLOUD_SIGNED_IN_WAIT_MS),
                            async happyAgentCloudKeep(
                                connectionId: string,
                                created?: CloudCreated,
                            ) {
                                const item = cloudItems([connectionId])[0];
                                if (!item) return cloudUnknown();
                                // Where the operating system can't encrypt
                                // sign-ins, none outlives a restart.
                                if (
                                    (await bridge.happyCloud?.signInsKept().catch(() => false)) !==
                                    true
                                )
                                    return cloudFailed(t().desktop.directory.cantStoreSignIn);
                                if (
                                    deps.serverSessions?.get().sessions.get(connectionId)?.state !==
                                    "signedIn"
                                )
                                    return cloudNotKept();
                                // Remembered as waiting, listed yet or not.
                                const remembered = deps.waitlist?.waitlisted(connectionId) ?? true;
                                const remote = cloudCreatedGive(item.id, created);
                                if (remote) accessRefused(remote, "waitlisted");
                                return remembered ? { ok: true as const } : cloudNotKept();
                            },
                            async happyAgentCloudEnter(
                                connectionId: string,
                                created?: CloudCreated,
                            ) {
                                const item = cloudItems([connectionId])[0];
                                if (!item) return cloudUnknown();
                                const remote = cloudCreatedGive(item.id, created);
                                // Kept waiting its turn until now: it connects afresh.
                                if (remote?.entry.access) accessAdmitted(remote);
                                // A server that never draws its first screen is Try again.
                                return (await cloudLand(
                                    item.id,
                                    Date.now() + CLOUD_SIGNED_IN_WAIT_MS,
                                ))
                                    ? { ok: true as const }
                                    : cloudFailed(t().desktop.directory.openFailed);
                            },
                            happyAgentCloudForget: cloudForget,
                        }
                      : {}),
              }
            : {}),
    };
}

/** The shell's phone pairing for one Happy Cloud server, by its connection ID. */
function desktopPhonePairingHostCreate(
    pairing: DesktopHappyCloudPhonePairing,
    connectionId: string,
): HappyAgentPhonePairingHost {
    return {
        begin: () => pairing.begin(connectionId),
        wait: (attemptId, version) => pairing.wait(attemptId, version),
        approve: (attemptId, claimId) => pairing.approve(attemptId, claimId),
        cancel: (attemptId) => pairing.cancel(attemptId),
    };
}
