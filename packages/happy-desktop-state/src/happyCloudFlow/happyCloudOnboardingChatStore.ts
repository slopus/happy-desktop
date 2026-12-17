import {
    HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX,
    happyCloudOnboardingChatComplete,
    happyCloudOnboardingChatRead,
    happyCloudOnboardingChatSend,
    type HappyCloudOnboardingChatContent,
    type HappyCloudOnboardingChatHost,
    type HappyCloudOnboardingChatInput,
    type HappyCloudOnboardingChatItem,
    type HappyCloudOnboardingChatRead,
    type HappyCloudOnboardingChatServer,
    type HappyCloudOnboardingChatStatus,
} from "./happyCloudOnboardingChatApi.js";

/** What the onboarding chat's screen draws. */
export interface HappyCloudOnboardingChatSnapshot {
    /** The chat's server, under its current name. */
    readonly server: HappyCloudOnboardingChatServer;
    /** The first read answered: until then the chat has nothing to show. */
    readonly loaded: boolean;
    readonly status: HappyCloudOnboardingChatStatus;
    /** Every item so far, in order, each once. */
    readonly items: readonly HappyCloudOnboardingChatItem[];
    /** What may be answered; `none` unless the agent waits and nothing is on its way. */
    readonly input: HappyCloudOnboardingChatInput;
    /** What is typed into the text field. */
    readonly text: string;
    /** The person's message on its way, drawn as theirs until the transcript has it. */
    readonly sending?: { readonly key: string; readonly text: string };
    /** Complete was tapped and the server's real name is being settled. */
    readonly completing: boolean;
    /** What went wrong; `retry` offers Try again, which sends the same message again. */
    readonly error?: { readonly message: string; readonly retry: boolean };
    /** Completed: the server under its real name. */
    readonly completed?: HappyCloudOnboardingChatServer;
}

export type HappyCloudOnboardingChatOutput =
    /** Over: the server, under its real name, is connected as any server is. */
    | { readonly type: "chatCompleted"; readonly server: HappyCloudOnboardingChatServer }
    /** The account's session is over. */
    | { readonly type: "sessionExpired" };

/**
 * One server's onboarding chat, while it is on screen. It reads the chat only
 * while `presenceUpdate(true)` says the screen shows, long-polling the API, and
 * stops the moment it does not. Constructing it calls nothing.
 */
export interface HappyCloudOnboardingChatStore {
    get(): HappyCloudOnboardingChatSnapshot;
    subscribe(listener: () => void): () => void;
    /** The chat's screen came on, or went off, screen. */
    presenceUpdate(present: boolean): void;
    textUpdate(value: string): void;
    /** Sends what is typed, while the agent waits for text. */
    textSubmit(): void;
    /** Sends an option the agent offers. */
    optionPick(optionId: string): void;
    /** Completes a completable chat. */
    completeTap(): void;
    /** Try again after an error: the same message with the same key, or the same read. */
    errorRetry(): void;
}

const ID = (): string => crypto.randomUUID();

/** What the last call that failed was, for Try again. */
type Failed = "read" | "send" | "complete";

export function happyCloudOnboardingChatStoreCreate(input: {
    readonly host: HappyCloudOnboardingChatHost;
    /** The server as the account's list or the create named it. */
    readonly server: HappyCloudOnboardingChatServer;
    readonly onOutput?: (output: HappyCloudOnboardingChatOutput) => void;
    /** Makes a message's idempotency key. */
    readonly keyCreate?: () => string;
}): HappyCloudOnboardingChatStore {
    const { host } = input;
    const output = input.onOutput ?? (() => undefined);
    const keyCreate = input.keyCreate ?? ID;
    const listeners = new Set<() => void>();
    let snapshot: HappyCloudOnboardingChatSnapshot = {
        server: input.server,
        loaded: false,
        status: "working",
        items: [],
        input: { kind: "none" },
        text: "",
        completing: false,
    };
    // Where the chat was last read up to, the call whose answer counts now
    // (each new one lets the one before go), and what the message on its way
    // carries.
    let cursor: string | undefined;
    let call: object | undefined;
    let present = false;
    let failed: Failed | undefined;
    let outgoing:
        | { readonly key: string; readonly content: HappyCloudOnboardingChatContent }
        | undefined;

    const set = (next: HappyCloudOnboardingChatSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const begin = (): (() => boolean) => {
        const token = {};
        call = token;
        return () => call === token;
    };
    const over = (): boolean => snapshot.completed !== undefined;

    /** A read's items joined to the transcript, each once, and where the chat stands now. */
    const merge = (read: HappyCloudOnboardingChatRead): HappyCloudOnboardingChatSnapshot => {
        cursor = read.cursor;
        const seen = new Set(snapshot.items.map((item) => item.id));
        const fresh = read.items.filter((item) => !seen.has(item.id));
        return {
            ...snapshot,
            server: read.server,
            loaded: true,
            status: read.status,
            items: fresh.length === 0 ? snapshot.items : [...snapshot.items, ...fresh],
            input: read.input,
        };
    };

    const fail = (kind: Failed, message: string, retry = true): void => {
        failed = retry ? kind : undefined;
        set({ ...snapshot, error: { message, retry } });
    };

    /** Completed, wherever that was learned: the server under its real name, told once. */
    const finish = (server: HappyCloudOnboardingChatServer): void => {
        if (over()) return;
        call = undefined;
        set({ ...snapshot, server, completing: false, completed: server, input: { kind: "none" } });
        output({ type: "chatCompleted", server });
    };

    /** Reads on, long-polling, for as long as the screen shows and nothing else is asked. */
    const poll = (): void => {
        if (!present || over() || outgoing || snapshot.completing) return;
        const live = begin();
        const step = async (): Promise<void> => {
            while (live()) {
                // The first read starts the chat and answers at once.
                const wait = snapshot.loaded ? HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX : 0;
                const read = await happyCloudOnboardingChatRead(
                    host,
                    snapshot.server.id,
                    cursor,
                    wait,
                );
                if (!live()) return;
                if (!read.ok) {
                    call = undefined;
                    if (read.problem.kind === "expired") return output({ type: "sessionExpired" });
                    return fail("read", read.problem.message);
                }
                set(merge(read.value));
                if (read.value.status === "completed") return finish(read.value.server);
            }
        };
        void step();
    };

    const send = (): void => {
        const message = outgoing;
        if (!message) return;
        const live = begin();
        failed = undefined;
        const { error: _error, ...rest } = snapshot;
        set(rest);
        void happyCloudOnboardingChatSend(
            host,
            snapshot.server.id,
            message.key,
            message.content,
            cursor,
        ).then((answer) => {
            if (!live() || outgoing !== message) return;
            call = undefined;
            if (answer.ok) {
                outgoing = undefined;
                const { sending: _sending, ...rest } = merge(answer.value);
                set(rest);
                if (answer.value.status === "completed") return finish(answer.value.server);
                return poll();
            }
            const { problem } = answer;
            if (problem.kind === "expired") return output({ type: "sessionExpired" });
            if (problem.kind === "failed") return fail("send", problem.message);
            // Not taken: the words go back where they were typed, and the chat reads on.
            outgoing = undefined;
            const { sending: _sending, ...rest } = snapshot;
            const typed = "text" in message.content ? message.content.text : snapshot.text;
            set({ ...rest, text: typed });
            if (problem.kind === "limit") fail("send", problem.message, false);
            poll();
        });
    };

    /** A message, as the person's own, on its way. */
    const sendStart = (content: HappyCloudOnboardingChatContent, text: string): void => {
        outgoing = { key: keyCreate(), content };
        set({
            ...snapshot,
            text: "text" in content ? "" : snapshot.text,
            sending: { key: outgoing.key, text },
            input: { kind: "none" },
        });
        send();
    };

    const complete = (): void => {
        const live = begin();
        failed = undefined;
        const { error: _error, ...rest } = snapshot;
        set({ ...rest, completing: true });
        void happyCloudOnboardingChatComplete(host, snapshot.server.id).then((answer) => {
            if (!live()) return;
            call = undefined;
            if (answer.ok) return finish(answer.value);
            set({ ...snapshot, completing: false });
            if (answer.problem.kind === "expired") return output({ type: "sessionExpired" });
            fail("complete", answer.problem.message);
        });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        presenceUpdate(next) {
            if (present === next) return;
            present = next;
            // Off screen, the read under way is let go; what was asked otherwise finishes.
            if (!present && !outgoing && !snapshot.completing) call = undefined;
            if (present && call === undefined && failed === undefined) poll();
        },
        textUpdate(value) {
            if (snapshot.text === value) return;
            set({ ...snapshot, text: value });
        },
        textSubmit() {
            const text = snapshot.text.trim();
            if (snapshot.status !== "waiting" || snapshot.input.kind !== "text") return;
            if (text === "" || outgoing || over()) return;
            sendStart({ text }, text);
        },
        optionPick(optionId) {
            if (snapshot.status !== "waiting" || snapshot.input.kind !== "options") return;
            const option = snapshot.input.options.find((option) => option.id === optionId);
            if (!option || outgoing || over()) return;
            sendStart({ optionId }, option.label);
        },
        completeTap() {
            if (snapshot.status !== "completable" || snapshot.completing || over()) return;
            complete();
        },
        errorRetry() {
            const kind = failed;
            if (kind === undefined) return;
            failed = undefined;
            const { error: _error, ...rest } = snapshot;
            set(rest);
            if (kind === "send") return send();
            if (kind === "complete") return complete();
            poll();
        },
    };
}
