import type { AppCloudOnboardingChat, AppCloudOnboardingChatKept } from "happy-desktop-app";
import {
    happyCloudOnboardingChatRead,
    type HappyAgentOnboardingStore,
    type HappyCloudOnboardingChatHost,
    type HappyCloudOnboardingChatItem,
} from "happy-desktop-state";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import { happyCloudConnectionId, happyCloudServerNameOf } from "../shared/happyCloud";

const KEY = "happy.cloud.onboardingChat.kept.v1";
const BEFORE_KEY = "happy.cloud.onboardingChat.stepsBefore.v1";

/** The Happy Cloud server a connection in the rail is, by name. */
function serverNameOf(happyAgentId: string): string | undefined {
    return happyCloudServerNameOf(happyAgentId.replace(/^connection:/u, ""));
}

/** Where a server's onboarding chat is kept, by its name; erased with the server's sign-in. */
export const desktopCloudOnboardingChatKeptKey = (happyAgentId: string): string =>
    `${KEY}:${serverNameOf(happyAgentId) ?? happyAgentId}`;

/** Where the steps already done before the chat are kept; erased with the server's sign-in. */
export const desktopCloudOnboardingChatBeforeKey = (happyAgentId: string): string =>
    `${BEFORE_KEY}:${happyAgentId}`;

/** How often a read that failed is tried before setup goes on without the chat. */
const READ_TRIES = 4;
const READ_RETRY_MS = 3_000;

type Transcript = Pick<AppCloudOnboardingChatKept, "messages" | "avatar">;
type Snapshot = ReturnType<AppCloudOnboardingChat["get"]>;

// This run's transcripts, for a renderer whose storage is denied.
const keptThisRun = new Map<string, Transcript>();
/** Servers whose chat was completed in this window, on this run. */
const completedHere = new Set<string>();
/** The reads waiting on a chat still open, by server name, to go again once it completes here. */
const openReads = new Map<string, Set<() => void>>();
/** How often a chat still open is read again, while the server is connected behind it. */
const OPEN_RETRY_MS = 5_000;

/** The chat's items as the chat drew them: an answer keyed by what it answers. */
function messagesOf(
    items: readonly HappyCloudOnboardingChatItem[],
): AppCloudOnboardingChatKept["messages"] {
    return items.map((item) => ({
        id: item.role === "user" && item.replyTo !== null ? `answer-${item.replyTo}` : item.id,
        role: item.role,
        text: item.text,
    }));
}

function storageGet(key: string): unknown {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : undefined;
    } catch {
        return undefined;
    }
}

function storageSet(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // A storage-denied renderer keeps it for this run only.
    }
}

function transcriptKeep(happyAgentId: string, transcript: Transcript): void {
    keptThisRun.set(desktopCloudOnboardingChatKeptKey(happyAgentId), transcript);
    storageSet(desktopCloudOnboardingChatKeptKey(happyAgentId), transcript);
}

function transcriptKept(happyAgentId: string): Transcript | undefined {
    return (
        keptThisRun.get(desktopCloudOnboardingChatKeptKey(happyAgentId)) ??
        transcriptRead(storageGet(desktopCloudOnboardingChatKeptKey(happyAgentId)))
    );
}

/**
 * Keeps a completed chat's transcript, as the window that completed it last
 * drew it, for the server's setup to draw at once.
 */
export function desktopCloudOnboardingChatKeep(
    serverName: string,
    chat: {
        readonly items: readonly HappyCloudOnboardingChatItem[];
        readonly avatar?: Transcript["avatar"];
    },
): void {
    completedHere.add(serverName);
    for (const again of openReads.get(serverName) ?? []) again();
    transcriptKeep(happyCloudConnectionId(serverName), {
        messages: messagesOf(chat.items),
        ...(chat.avatar ? { avatar: chat.avatar } : {}),
    });
}

/** The face the server's chat showed, as this window last read it. */
export function desktopCloudOnboardingChatAvatar(
    happyAgentId: string,
): Transcript["avatar"] | undefined {
    return transcriptKept(happyAgentId)?.avatar;
}

/**
 * A Happy Cloud server's onboarding chat, for the setup that goes on in it.
 * The transcript is the account's, read from the account API by the server's
 * ID, so every device and every restart shows the same conversation; this
 * window's copy draws it at once and the read brings it up to date. The steps
 * the server already counted as done when the window that completed the chat
 * first read its gates were done before the chat, and the chat leaves them out.
 */
export function desktopCloudOnboardingChatCreate(input: {
    readonly happyAgentId: string;
    /** The server's name, which the account lists it by. */
    readonly serverName: string;
    readonly cloud: Pick<DesktopHappyCloud, "serversList" | "serversRead" | "onboardingChatCall">;
}): AppCloudOnboardingChat & {
    /** Notes the steps done before the chat from the server's first gates. */
    follow(onboarding: HappyAgentOnboardingStore): () => void;
    [Symbol.dispose](): void;
} {
    const { happyAgentId } = input;
    const listeners = new Set<() => void>();
    const before = (): readonly string[] => {
        const kept = storageGet(desktopCloudOnboardingChatBeforeKey(happyAgentId));
        return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string") : [];
    };
    const snapshotOf = (transcript: Transcript | undefined): Snapshot =>
        transcript
            ? { kind: "ready", chat: { ...transcript, stepsDoneBefore: before() } }
            : { kind: "loading" };
    let snapshot = snapshotOf(transcriptKept(happyAgentId));
    const publish = (next: Snapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const none = (): void => {
        if (snapshot.kind === "loading") publish({ kind: "none" });
    };
    const call = input.cloud.onboardingChatCall?.bind(input.cloud);
    const host: HappyCloudOnboardingChatHost | undefined = call ? { call } : undefined;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // This chat's read waiting for it to complete, while it is open.
    let waitingOn: (() => void) | undefined;
    /** The server's ID at the account API, from the account's list, by its name. */
    const serverId = async (): Promise<string | undefined> => {
        const name = input.serverName;
        const listed = input.cloud.serversRead
            ? await input.cloud
                  .serversRead()
                  .then((read) =>
                      read.ok ? { ok: true as const, value: read.value.servers } : read,
                  )
            : await input.cloud.serversList();
        if (!listed.ok) throw new Error(listed.message);
        return listed.value.find((server) => server.name === name)?.id;
    };
    const read = async (tries: number): Promise<void> => {
        if (disposed) return;
        try {
            // No chat to read: a shell without the chat, or a server the account doesn't list.
            const id = host ? await serverId() : undefined;
            if (disposed) return;
            if (!host || id === undefined) return none();
            const answer = await happyCloudOnboardingChatRead(host, id, undefined, 0);
            if (disposed) return;
            if (!answer.ok) {
                // The account API says this server has no chat to show.
                if (answer.problem.kind !== "failed") return none();
                throw new Error(answer.problem.message);
            }
            // Still open: the chat's own screen is on show, and its steps are
            // drawn there; setup goes on here once it is completed.
            if (answer.value.status !== "completed") {
                const again = () => {
                    clearTimeout(timer);
                    openReads.get(input.serverName)?.delete(again);
                    waitingOn = undefined;
                    void read(READ_TRIES);
                };
                waitingOn = again;
                const waiting = openReads.get(input.serverName) ?? new Set();
                waiting.add(again);
                openReads.set(input.serverName, waiting);
                timer = setTimeout(again, OPEN_RETRY_MS);
                return;
            }
            const transcript: Transcript = {
                messages: messagesOf(answer.value.items),
                ...(answer.value.avatar ? { avatar: answer.value.avatar } : {}),
            };
            // A server made by name has a chat with nothing said in it.
            if (transcript.messages.length === 0) return none();
            transcriptKeep(happyAgentId, transcript);
            publish(snapshotOf(transcript));
        } catch {
            if (disposed) return;
            if (tries <= 1) return none();
            timer = setTimeout(() => void read(tries - 1), READ_RETRY_MS);
        }
    };
    void read(READ_TRIES);
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        follow(onboarding) {
            const key = desktopCloudOnboardingChatBeforeKey(happyAgentId);
            const note = (): boolean => {
                if (storageGet(key) !== undefined) return true;
                const flow = onboarding.get().flow;
                if (!flow) return false;
                // Only the window that completed the chat reads the gates as
                // they stood when it began; anywhere else, steps done since
                // would be taken for steps done before, and the chats would differ.
                storageSet(
                    key,
                    completedHere.has(input.serverName)
                        ? flow.gates
                              .filter((gate) => !gate.blocking && gate.status === "done")
                              .map((gate) => gate.id)
                        : [],
                );
                if (snapshot.kind === "ready") publish(snapshotOf(snapshot.chat));
                return true;
            };
            if (note()) return () => undefined;
            const unsubscribe = onboarding.subscribe(() => {
                if (note()) unsubscribe();
            });
            return unsubscribe;
        },
        [Symbol.dispose]() {
            disposed = true;
            clearTimeout(timer);
            if (waitingOn) openReads.get(input.serverName)?.delete(waitingOn);
            listeners.clear();
        },
    };
}

function transcriptRead(value: unknown): Transcript | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const entry = value as Record<string, unknown>;
    if (!Array.isArray(entry.messages)) return undefined;
    const messages = entry.messages.flatMap(
        (message: unknown): AppCloudOnboardingChatKept["messages"] => {
            if (typeof message !== "object" || message === null) return [];
            const { id, role, text } = message as Record<string, unknown>;
            return typeof id === "string" &&
                (role === "agent" || role === "user") &&
                typeof text === "string"
                ? [{ id, role, text }]
                : [];
        },
    );
    const avatar =
        entry.avatar === "founder" || entry.avatar === "happy" ? entry.avatar : undefined;
    return { messages, ...(avatar ? { avatar } : {}) };
}
