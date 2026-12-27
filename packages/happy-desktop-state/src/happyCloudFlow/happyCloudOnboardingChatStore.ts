import {
    HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX,
    happyCloudOnboardingChatComplete,
    happyCloudOnboardingChatFaulted,
    happyCloudOnboardingChatRead,
    happyCloudOnboardingChatSend,
    type HappyCloudOnboardingChatAvatar,
    type HappyCloudOnboardingChatContent,
    type HappyCloudOnboardingChatFault,
    type HappyCloudOnboardingChatHost,
    type HappyCloudOnboardingChatInput,
    type HappyCloudOnboardingChatItem,
    type HappyCloudOnboardingChatRead,
    type HappyCloudOnboardingChatResult,
    type HappyCloudOnboardingChatServer,
    type HappyCloudOnboardingChatStatus,
    type HappyCloudOnboardingChatThemeId,
} from "./happyCloudOnboardingChatApi.js";
import type { happyCloudOnboardingChatServerHostCreate } from "./happyCloudOnboardingChatServerHost.js";
import { t } from "happy-desktop-i18n";
import { happyCloudOnboardingChatCards } from "./happyCloudOnboardingChatSteps.js";

/** An answer on its way: to which agent item, what it says, and how it reads in its bubble. */
type Installed = {
    readonly gate: string;
    readonly send: ReturnType<typeof happyCloudOnboardingChatServerHostCreate>["installed"];
};
type AnswerContent = HappyCloudOnboardingChatContent | Installed;
type Answer = {
    readonly replyTo: string;
    readonly content: AnswerContent;
    readonly text: string;
    /**
     * What the person did, to the question that was on screen. Absent for a
     * message beside one, and for an answer kept from before a restart.
     */
    readonly made?: { readonly how: HappyCloudOnboardingChatAnswerHow; readonly at: number };
};

/** How a question was answered: which button, how many ticks, never a word of it. */
export type HappyCloudOnboardingChatAnswerHow =
    /** `place`: the option's, from 1. */
    | { readonly kind: "option"; readonly optionId: string; readonly place: number }
    | { readonly kind: "options"; readonly picked: number }
    | { readonly kind: "text" }
    | { readonly kind: "theme"; readonly theme: HappyCloudOnboardingChatThemeId }
    | { readonly kind: "stepDone" }
    | { readonly kind: "stepSkipped" };

/** What happened in a chat on screen, as product facts: never a name or anything written. */
export type HappyCloudOnboardingChatActivity =
    /**
     * The server took an answer made here to the question `replyTo`, once
     * however often it was sent. `at`: when the person made it.
     */
    | {
          readonly kind: "answered";
          readonly replyTo: string;
          readonly how: HappyCloudOnboardingChatAnswerHow;
          readonly at: number;
      }
    /**
     * The chat began to say it cannot go on, once until it no longer says so.
     * `replyTo`: the question answered or open then.
     */
    | {
          readonly kind: "failed";
          readonly action: "read" | "answer" | "complete";
          readonly replyTo: string | null;
          readonly fault: HappyCloudOnboardingChatFault;
      }
    /** Completed after Complete was tapped here. */
    | { readonly kind: "completed" }
    /** A link or file of an agent message was opened. */
    | { readonly kind: "linkOpened" }
    /** A recording of an agent message was played. */
    | { readonly kind: "videoPlayed" }
    /** The browser page of a sign-in a card waits for was opened again. */
    | { readonly kind: "signInReopened" }
    /** The command that connects another computer was copied. */
    | { readonly kind: "commandCopied" };

export interface HappyCloudOnboardingChatPending {
    readonly replyTo: string;
    readonly content: HappyCloudOnboardingChatContent;
    readonly text: string;
}

/**
 * Where a chat's answer on its way is kept, by server ID, so it outlives a
 * restart and is sent again when the chat next opens. The store's creator
 * picks where; without one it lives as long as the store.
 */
export interface HappyCloudOnboardingChatPendingKeeper {
    get(serverId: string): HappyCloudOnboardingChatPending | undefined;
    set(serverId: string, pending: HappyCloudOnboardingChatPending | undefined): void;
}

/** What the onboarding chat's screen draws. */
export interface HappyCloudOnboardingChatSnapshot {
    /** The chat's server, under its current name. */
    readonly server: HappyCloudOnboardingChatServer;
    /** The first read answered: until then the chat has nothing to show. */
    readonly loaded: boolean;
    readonly status: HappyCloudOnboardingChatStatus;
    /** Every item so far, in order, each once. */
    readonly items: readonly HappyCloudOnboardingChatItem[];
    /**
     * What the agent asks for; `none` unless it waits. Options go while an
     * answer is on its way; a step's card stays.
     */
    readonly input: HappyCloudOnboardingChatInput;
    /** The agent item `input` belongs to, which an answer replies to; `null` when none is asked. */
    readonly awaiting: string | null;
    /**
     * Text may be sent now: the agent's question takes typed words, alone or
     * beside options (the server's word). Not while an answer is on its way.
     */
    readonly textOpen: boolean;
    /** The agent is at work (the server's word): the typing indicator. */
    readonly typing: boolean;
    /** What is typed into the text field. */
    readonly text: string;
    /**
     * The options ticked so far of a `multiple` input, in the options' order;
     * sent together by `optionsSubmit`. Empty for any other input.
     */
    readonly picked: readonly string[];
    /**
     * The chat's own media as read so far, by SHA-256: each picture a
     * message or an option names. Absent while it is being read.
     */
    readonly media: ReadonlyMap<string, HappyCloudOnboardingChatMediaShown>;
    /**
     * The host's page for YouTube's player (`HappyCloudOnboardingChatHost.youtubePage`),
     * asked for once a message shows a YouTube video. Absent where the host
     * has none or none was needed.
     */
    readonly youtubePage?:
        | { readonly state: "reading" }
        | { readonly state: "ready"; readonly origin: string }
        | { readonly state: "failed" };
    /**
     * The person's answer on its way, drawn as theirs until the transcript has
     * it. `key` names its row, which the item it becomes keeps: see `rowKeys`.
     */
    readonly pending?: {
        readonly key: string;
        readonly replyTo: string;
        readonly text: string;
        /**
         * The answer is a step card's own (`stepSkip`, `stepAnswer`): no words
         * of the person's, only the step's card, which says what became of it.
         */
        readonly hidden?: true;
    };
    /**
     * The row key of each item that was an answer sent from here, by item ID:
     * the key its answer had on its way, so the bubble turns into the item in
     * place instead of one going and another coming. Every other item's row is
     * keyed by its own ID.
     */
    readonly rowKeys: ReadonlyMap<string, string>;
    /** Complete was tapped and the server's real name is being settled. */
    readonly completing: boolean;
    /**
     * Several tries in a row did not go through, and go on by themselves:
     * unanswered (`network`), or answered with a server error (`server`).
     */
    readonly trouble?: "network" | "server";
    /** Why the last answer or Complete was not taken. Final: nothing is sent again for it. */
    readonly error?: { readonly message: string; readonly retry?: true };
    /** Completed: the server under its real name. */
    readonly completed?: HappyCloudOnboardingChatServer;
    /** The face beside the agent's messages, once a read named one. */
    readonly avatar?: HappyCloudOnboardingChatAvatar;
    /** The active card whose phone instructions are open over this chat. */
    readonly handoff?: { readonly step: string; readonly replyTo: string };
    /** The active card whose own form is open over this chat. */
    readonly form?: { readonly step: string; readonly replyTo: string };
}

/** How a card's form was opened: by its main button, or by the one beside it. */
export type HappyCloudOnboardingChatFormOpener = "main" | "other";
/** How a card's form went: closed by the person, or left for what they chose in it. */
export type HappyCloudOnboardingChatFormClosing = "closed" | "chosen";

/** One of the chat's own pictures, as this window has it: read, at an address of its own, or not to be. */
export type HappyCloudOnboardingChatMediaShown =
    | { readonly state: "ready"; readonly url: string }
    | { readonly state: "failed" };

export type HappyCloudOnboardingChatOutput =
    /** Over: the server, under its real name, is connected as any server is. */
    | { readonly type: "chatCompleted"; readonly server: HappyCloudOnboardingChatServer }
    /** The account's session is over. */
    | { readonly type: "sessionExpired" };

/**
 * One server's onboarding chat, while it is on screen. Constructing it calls
 * nothing. While `presenceUpdate(true)` says the screen shows, it sends the
 * answer on its way, or Complete, until either is answered, and otherwise
 * long-polls the chat; off screen it does neither, and the answer on its way
 * waits in its keeper.
 *
 * The account works a setup step's result out only as a read starts and as
 * an answer is sent, never while a read waits. So whoever hears that a gate
 * of the chat's server changed says so (`gateChange`), and the read that
 * waits is started again.
 */
export interface HappyCloudOnboardingChatStore {
    get(): HappyCloudOnboardingChatSnapshot;
    subscribe(listener: () => void): () => void;
    /** The chat's screen came on, or went off, screen. */
    presenceUpdate(present: boolean): void;
    textUpdate(value: string): void;
    /**
     * Sends what is typed, while text is open: an answer to what the agent
     * asks, or a message beside it, to the agent's latest item.
     */
    textSubmit(): void;
    /** Answers with an option the agent offers. */
    optionPick(optionId: string): void;
    /** Ticks an option of a `multiple` input, or takes its tick off. */
    optionToggle(optionId: string): void;
    /** Answers a `multiple` input with the options ticked. */
    optionsSubmit(): void;
    /**
     * Leaves the setup step the agent asks for (`gateId`) for later: answers
     * its card with the chat's `skip`, which the server writes as the step's
     * skipped result, whether or not the step is required.
     */
    stepSkip(gateId: string, replyTo: string): void;
    /**
     * The step `gateId` the agent asks for was done by this app (a card
     * added, an AI connected): answers its card so, hidden, as its result.
     */
    stepAnswer(gateId: string, replyTo: string, send: Installed["send"]): void;
    answerRetry(): void;
    handoffOpen(gateId: string, replyTo: string): void;
    /** Dismiss the instructions without answering the card. */
    handoffClose(replyTo: string): void;
    /** Leaves the handoff for the chat again, answering its step's card as skipped. */
    handoffSkip(replyTo: string): void;
    /** Opens the active card's own form over the chat. */
    formOpen(gateId: string, replyTo: string, opener: HappyCloudOnboardingChatFormOpener): void;
    formClose(replyTo: string, closing: HappyCloudOnboardingChatFormClosing): void;
    /** What the screen did by itself, which the chat only tells its `onActivity`. */
    linkOpened(): void;
    videoPlayed(): void;
    signInReopened(): void;
    commandCopied(): void;
    /** Answers the theme picker with one of the looks it offers. */
    themePick(themeId: HappyCloudOnboardingChatThemeId): void;
    /** Completes a completable chat. */
    completeTap(): void;
    /**
     * A setup gate of the chat's server changed, as its owner heard live from
     * that server. The read that waits is let go and a new one starts from the
     * same place, which brings the step's result and wakes the agent. Once
     * per call; nothing while an answer or Complete is on its way, whose own
     * read follows it.
     */
    gateChange(): void;
}

/** The answer that leaves a setup step's card for later. */
const HAPPY_CLOUD_ONBOARDING_CHAT_SKIP = "skip";

/** Tries that fail in a row before the chat says so. */
const RECONNECTING_AFTER = 3;
const BACKOFF_FIRST_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;

/** How long to wait after `failures` unanswered tries: doubling from 1s to 30s, less up to half at random. */
export function happyCloudOnboardingChatBackoff(failures: number, random = Math.random): number {
    const ceiling = Math.min(BACKOFF_MAX_MS, BACKOFF_FIRST_MS * 2 ** Math.max(0, failures - 1));
    return Math.round(ceiling * (0.5 + random() / 2));
}

/** What one try of the work under way came to: on, over, or failed and to be tried again. */
type Step =
    | "again"
    | "done"
    | {
          readonly failed: "network" | "server";
          readonly fault: HappyCloudOnboardingChatFault;
      };

export function happyCloudOnboardingChatStoreCreate(input: {
    readonly host: HappyCloudOnboardingChatHost;
    /** The server as the account's list or the create named it. */
    readonly server: HappyCloudOnboardingChatServer;
    readonly onOutput?: (output: HappyCloudOnboardingChatOutput) => void;
    readonly onActivity?: (activity: HappyCloudOnboardingChatActivity) => void;
    readonly pendingKeeper?: HappyCloudOnboardingChatPendingKeeper;
    /** Waits `ms`; answers false at once when `signal` is aborted. */
    readonly sleep?: (ms: number, signal: AbortSignal) => Promise<boolean>;
}): HappyCloudOnboardingChatStore {
    // A refused automatic answer waits for an explicit retry, even across rerenders.
    let refusedStep: { replyTo: string; content: Installed } | undefined;
    const answeredSteps = new Set<string>();
    const { host } = input;
    const output = input.onOutput ?? (() => undefined);
    const activity = input.onActivity ?? (() => undefined);
    const sleep = input.sleep ?? sleepFor;
    let kept: HappyCloudOnboardingChatPending | undefined;
    const keeper: HappyCloudOnboardingChatPendingKeeper = input.pendingKeeper ?? {
        get: () => kept,
        set: (_serverId, next) => {
            kept = next;
        },
    };
    const serverId = input.server.id;
    const listeners = new Set<() => void>();
    // Where the chat was last read up to, the answer on its way, whether the
    // screen shows, and the work under way, which aborting lets go.
    let cursor: string | undefined;
    let pending: Answer | undefined = keeper.get(serverId);
    // The row key of the answer on its way, new for each one made here.
    let sends = 0;
    let pendingKey = "sent-0";
    // How long the transcript was when the answer on its way was made.
    let pendingSince = 0;
    let present = false;
    let work: AbortController | undefined;
    // The work under way is a read of the chat.
    let reading = false;
    // A refused read pauses polling until the person retries.
    let readRefused = false;
    let retryRead = false;
    // The input an answer on its way hid, and whether text was open, for when it is refused.
    let lastInput: HappyCloudOnboardingChatInput = { kind: "none" };
    let lastTextOpen = false;
    let snapshot: HappyCloudOnboardingChatSnapshot = {
        server: input.server,
        loaded: false,
        status: "working",
        items: [],
        input: { kind: "none" },
        awaiting: null,
        textOpen: false,
        typing: true,
        text: "",
        picked: [],
        media: new Map(),
        ...(pending
            ? {
                  pending: {
                      key: pendingKey,
                      replyTo: pending.replyTo,
                      text: pending.text,
                      ...(happyCloudOnboardingChatQuiet(pending.content) ? { hidden: true } : {}),
                  },
              }
            : {}),
        rowKeys: new Map(),
        completing: false,
    };

    // The chat says it cannot go on: told once until it no longer says so.
    let failing = false;
    const failed = (
        action: "read" | "answer" | "complete",
        replyTo: string | null,
        fault: HappyCloudOnboardingChatFault,
    ): void => {
        if (failing) return;
        failing = true;
        activity({ kind: "failed", action, replyTo, fault });
    };
    /** The server took an answer made here. */
    const accepted = ({ replyTo, made }: Answer): void => {
        if (made) activity({ kind: "answered", replyTo, how: made.how, at: made.at });
    };

    // The chat's own pictures asked of the host, each once.
    const mediaAsked = new Set<string>();
    const set = (next: HappyCloudOnboardingChatSnapshot): void => {
        snapshot = happyCloudOnboardingChatOverSettle(next);
        // Off screen the chat stops trying, which mends nothing.
        if (present && !snapshot.error && !snapshot.trouble) failing = false;
        for (const listener of listeners) listener();
        mediaFollow();
    };
    /** Every picture of the chat's own media the transcript or the input names, read while on screen. */
    const mediaFollow = (): void => {
        if (!present) return;
        for (const digest of happyCloudOnboardingChatMediaNamed(snapshot)) {
            if (mediaAsked.has(digest)) continue;
            mediaAsked.add(digest);
            void mediaRead(digest);
        }
        const page = host.youtubePage;
        if (
            page &&
            snapshot.youtubePage === undefined &&
            snapshot.items.some((item) =>
                item.attachments?.some((attachment) => attachment.kind === "youtube"),
            )
        ) {
            set({ ...snapshot, youtubePage: { state: "reading" } });
            void page
                .call(host)
                .then(
                    (origin) => ({ state: "ready" as const, origin }),
                    () => ({ state: "failed" as const }),
                )
                .then((youtubePage) => set({ ...snapshot, youtubePage }));
        }
    };
    const mediaRead = async (digest: string): Promise<void> => {
        const bytes = await host.media?.(serverId, digest).catch(() => undefined);
        const url =
            bytes && typeof URL.createObjectURL === "function"
                ? URL.createObjectURL(bytes)
                : undefined;
        set({
            ...snapshot,
            media: new Map(snapshot.media).set(
                digest,
                url === undefined ? { state: "failed" } : { state: "ready", url },
            ),
        });
    };
    /**
     * A read as this host can answer it: a host that cannot send several
     * ticks offers a `multiple` input as plain options, one sent per tap.
     */
    const offered = (read: HappyCloudOnboardingChatRead): HappyCloudOnboardingChatRead => {
        if (host.picks || read.input.kind !== "options" || !read.input.multiple) return read;
        const { multiple: _multiple, ...input } = read.input;
        return { ...read, input };
    };
    const over = (): boolean => snapshot.completed !== undefined;
    const untroubled = (): HappyCloudOnboardingChatSnapshot => {
        const { trouble: _trouble, ...rest } = snapshot;
        return rest;
    };
    const settled = (): HappyCloudOnboardingChatSnapshot => {
        const { pending: _pending, error: _error, ...rest } = snapshot;
        return rest;
    };
    const pendingSet = (next: Answer | undefined): void => {
        pending = next;
        // Installed is derived from the live gate again on reopen. Never persist a transport.
        if (!next) keeper.set(serverId, undefined);
        else if (!("gate" in next.content))
            keeper.set(serverId, {
                replyTo: next.replyTo,
                content: next.content,
                text: next.text,
            });
    };

    /** A read's items joined to the transcript, each once, and where the chat stands now. */
    const merge = (
        answered: HappyCloudOnboardingChatRead,
        extra?: HappyCloudOnboardingChatItem,
    ): HappyCloudOnboardingChatSnapshot => {
        const read = offered(answered);
        cursor = read.cursor;
        if (pending && read.awaiting === pending.replyTo) {
            lastInput = read.input;
            lastTextOpen = read.textOpen;
        }
        const seen = new Set(snapshot.items.map((item) => item.id));
        const fresh = [...read.items, ...(extra ? [extra] : [])].filter((item) => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
        });
        return {
            ...snapshot,
            server: read.server,
            loaded: true,
            status: read.status,
            typing: read.typing,
            items: fresh.length === 0 ? snapshot.items : [...snapshot.items, ...fresh],
            // An answer on its way hides the input it answers; a step's card stays, whatever is typed beside it.
            input: pending && read.input.kind !== "step" ? { kind: "none" } : read.input,
            awaiting: read.awaiting,
            // Nothing more is typed while an answer is on its way.
            textOpen: pending ? false : read.textOpen,
            // Ticks belong to the question they were made for.
            picked: read.awaiting === snapshot.awaiting ? snapshot.picked : [],
            ...(read.avatar ? { avatar: read.avatar } : {}),
        };
    };

    /**
     * A read joined as `merge` does, with the answer on its way let go once
     * the read shows what became of it: its item, which names what it answers
     * and says the same, is in the transcript, or the chat no longer takes it
     * (an option whose item is no longer awaited, text once text is closed). Its
     * bubble goes in the same snapshot that brings the item, so the two never
     * show at once. One the chat moved past is sent once more to settle it,
     * and what that send comes to is left to the reads.
     */
    const reconciled = (
        answered: HappyCloudOnboardingChatRead,
        extra?: HappyCloudOnboardingChatItem,
    ): HappyCloudOnboardingChatSnapshot => {
        const read = offered(answered);
        const next = merge(read, extra);
        const answer = pending;
        if (refusedStep && refusedStep.replyTo !== read.awaiting) {
            refusedStep = undefined;
            const { error: _error, ...rest } = next;
            return rest;
        }
        if (!answer) return next;
        // Several messages may answer one item: the one on its way is the one
        // that says the same. An item that does not name what it answers is
        // it only when it came after the answer was made.
        const { content } = answer;
        // The latest such item is the one this answer became.
        const became = next.items
            .filter(
                (item, index) =>
                    item.role === "user" &&
                    (item.replyTo === answer.replyTo ||
                        (item.replyTo === null && index >= pendingSince)) &&
                    happyCloudOnboardingChatSays(item, content),
            )
            .at(-1);
        const taken = became !== undefined;
        const asked = read.awaiting === answer.replyTo || ("text" in content && read.textOpen);
        if (!taken && asked) return next;
        pendingSet(undefined);
        // Its item made since the answer was: the reply that said so was lost.
        if (became && next.items.indexOf(became) >= pendingSince) accepted(answer);
        if (!taken && !("gate" in content) && !happyCloudOnboardingChatSkips(content))
            void happyCloudOnboardingChatSend(host, serverId, answer.replyTo, content, undefined);
        const { pending: _pending, ...rest } = next;
        return {
            ...rest,
            input: read.input,
            textOpen: read.textOpen,
            // The item takes over the row its answer had on its way; one that
            // was in the transcript before the answer was made keeps its own.
            ...(became && next.items.indexOf(became) >= pendingSince
                ? { rowKeys: new Map(rest.rowKeys).set(became.id, pendingKey) }
                : {}),
        };
    };

    /** Completed, wherever that was learned: the server under its real name, told once. */
    const finish = (server: HappyCloudOnboardingChatServer): void => {
        if (over()) return;
        const asked = snapshot.completing;
        work?.abort();
        work = undefined;
        set({
            ...snapshot,
            server,
            completing: false,
            completed: server,
            input: { kind: "none" },
            textOpen: false,
        });
        if (asked) activity({ kind: "completed" });
        output({ type: "chatCompleted", server });
    };

    /**
     * Runs one kind of work while the screen shows: `step` once per try,
     * waiting longer after each that went unanswered, until it is done.
     */
    const run = (step: (live: () => boolean) => Promise<Step>): void => {
        work?.abort();
        const stop = new AbortController();
        work = stop;
        reading = step === readStep;
        const live = () => work === stop;
        void (async () => {
            let failures = 0;
            for (;;) {
                const next = await step(live);
                if (!live()) return;
                if (next === "done") break;
                if (next === "again") {
                    failures = 0;
                    if (snapshot.trouble) set(untroubled());
                    continue;
                }
                failures += 1;
                if (failures >= RECONNECTING_AFTER && snapshot.trouble !== next.failed) {
                    set({ ...snapshot, trouble: next.failed });
                    failed(
                        step === readStep ? "read" : step === sendStep ? "answer" : "complete",
                        pending?.replyTo ?? snapshot.awaiting,
                        next.fault,
                    );
                }
                if (!(await sleep(happyCloudOnboardingChatBackoff(failures), stop.signal))) return;
                if (!live()) return;
            }
            work = undefined;
            if (snapshot.trouble) set(untroubled());
            go();
        })();
    };

    /** A call's answer when it was not done: the session over, final, or worth another try. */
    const problemOf = <T>(
        result: HappyCloudOnboardingChatResult<T>,
        fault: HappyCloudOnboardingChatFault,
    ):
        | "expired"
        | { readonly failed: "network" | "server"; readonly fault: HappyCloudOnboardingChatFault }
        | { readonly refused: string; readonly fault: HappyCloudOnboardingChatFault }
        | undefined => {
        if (result.ok) return undefined;
        const { problem } = result;
        if (problem.kind === "expired") return "expired";
        if (problem.kind === "refused") return { refused: problem.message, fault };
        return { failed: problem.cause, fault };
    };
    /** Tried again like a failure: the sign-in may be refreshed while the chat still shows. */
    const expired = (fault: HappyCloudOnboardingChatFault): Step => {
        output({ type: "sessionExpired" });
        return { failed: "server", fault };
    };

    /** Whatever the chat needs next, while the screen shows and nothing is under way. */
    const go = (): void => {
        if (!present || over() || work) return;
        if (snapshot.completing) return run(completeStep);
        // The transcript first: an answer kept from before waits for it.
        if (pending && snapshot.loaded) return run(sendStep);
        if (readRefused) return;
        run(readStep);
    };

    const readStep = async (live: () => boolean): Promise<Step> => {
        // The first read starts the chat and answers at once.
        const wait = snapshot.loaded && !retryRead ? HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX : 0;
        const asking = happyCloudOnboardingChatFaulted(host);
        const read = await happyCloudOnboardingChatRead(asking.host, serverId, cursor, wait);
        if (!live()) return "done";
        if (!read.ok) {
            const fault = asking.fault();
            const problem = problemOf(read, fault);
            if (problem === "expired") return expired(fault);
            if (problem && "failed" in problem) return problem;
            // Do not repeat a refused read without an explicit retry.
            readRefused = true;
            refusedStep = undefined;
            const asked = snapshot.awaiting;
            // Keep the transcript and draft, but stale controls must not replace Retry.
            set({
                ...snapshot,
                input: { kind: "none" },
                awaiting: null,
                textOpen: false,
                typing: false,
                error: { message: problem?.refused ?? "", retry: true },
            });
            failed("read", asked, problem?.fault ?? {});
            return "done";
        }
        retryRead = false;
        set(reconciled(read.value));
        if (read.value.status === "completed") {
            finish(read.value.server);
            return "done";
        }
        // An answer kept from before is sent once the chat has been read.
        return pending ? "done" : "again";
    };

    const sendStep = async (live: () => boolean): Promise<Step> => {
        const answer = pending;
        if (!answer) return "done";
        const asking = happyCloudOnboardingChatFaulted(host);
        const sent =
            "gate" in answer.content
                ? await answer.content.send(
                      snapshot.server.id,
                      answer.replyTo,
                      answer.content.gate,
                      cursor,
                      asking.replied,
                  )
                : await happyCloudOnboardingChatSend(
                      asking.host,
                      serverId,
                      answer.replyTo,
                      answer.content,
                      cursor,
                  );
        if (!live() || pending !== answer) return "done";
        if (sent.ok) {
            // Taken, or no longer asked for: the transcript shows what became of it.
            const { read, answer: outcome } = sent.value;
            if (happyCloudOnboardingChatQuiet(answer.content)) answeredSteps.add(answer.replyTo);
            pendingSet(undefined);
            // Told before what the agent asks next is drawn.
            if (outcome.outcome === "accepted") accepted(answer);
            const item = outcome.outcome === "accepted" ? outcome.item : undefined;
            // The item the answer became takes over its row, unless it already shows.
            const became =
                item && !snapshot.items.some((known) => known.id === item.id) ? item : undefined;
            const { pending: _pending, error: _error, ...merged } = merge(read, item);
            set(
                became
                    ? { ...merged, rowKeys: new Map(merged.rowKeys).set(became.id, pendingKey) }
                    : merged,
            );
            if (read.status === "completed") finish(read.server);
            return "done";
        }
        const fault = asking.fault();
        const problem = problemOf(sent, fault);
        if (problem === "expired") return expired(fault);
        if (problem === undefined) return "done";
        if ("failed" in problem) {
            // The server may have taken it before failing: a read shows whether it did.
            const read = await happyCloudOnboardingChatRead(host, serverId, cursor, 0);
            if (!live() || pending !== answer) return "done";
            if (!read.ok) return problem;
            set(reconciled(read.value));
            if (read.value.status === "completed") {
                finish(read.value.server);
                return "done";
            }
            return pending === answer ? problem : "done";
        }
        // Only the person retries a refused installed answer. A rerender must not loop.
        if ("gate" in answer.content)
            refusedStep = { replyTo: answer.replyTo, content: answer.content };
        pendingSet(undefined);
        set({
            ...settled(),
            input: snapshot.awaiting === answer.replyTo ? lastInput : snapshot.input,
            textOpen: snapshot.awaiting === answer.replyTo ? lastTextOpen : snapshot.textOpen,
            text: "text" in answer.content ? answer.content.text : snapshot.text,
            error: { message: problem.refused, ...(refusedStep ? { retry: true as const } : {}) },
        });
        failed("answer", answer.replyTo, problem.fault);
        return "done";
    };

    const completeStep = async (live: () => boolean): Promise<Step> => {
        const asking = happyCloudOnboardingChatFaulted(host);
        const done = await happyCloudOnboardingChatComplete(asking.host, serverId);
        if (!live()) return "done";
        if (done.ok) {
            finish(done.value);
            return "done";
        }
        const fault = asking.fault();
        const problem = problemOf(done, fault);
        if (problem === "expired") return expired(fault);
        if (problem === undefined) return "done";
        if ("failed" in problem) return problem;
        set({ ...snapshot, completing: false, error: { message: problem.refused } });
        failed("complete", null, problem.fault);
        return "done";
    };

    /** An answer to the agent item `replyTo`, as the person's own, on its way until it is answered. */
    const answer = (
        replyTo: string,
        content: AnswerContent,
        text: string,
        how: HappyCloudOnboardingChatAnswerHow,
    ): void => {
        refusedStep = undefined;
        lastInput = snapshot.input;
        lastTextOpen = snapshot.textOpen;
        pendingSince = snapshot.items.length;
        sends += 1;
        pendingKey = `sent-${String(sends)}`;
        pendingSet({
            replyTo,
            content,
            text,
            // A message beside no question answers none.
            ...(snapshot.awaiting === replyTo ? { made: { how, at: Date.now() } } : {}),
        });
        set({
            ...settled(),
            text: "text" in content ? "" : snapshot.text,
            picked: [],
            pending: {
                key: pendingKey,
                replyTo,
                text,
                ...(happyCloudOnboardingChatQuiet(content) ? { hidden: true } : {}),
            },
            input: snapshot.input.kind === "step" ? snapshot.input : { kind: "none" },
            textOpen: false,
        });
        // The read under way is let go: the answer goes now.
        if (present) run(sendStep);
    };

    /** Skip on a step's card: its `skip` answer, to the item that asks for it. */
    const stepSkip = (gateId: string, replyTo: string): void => {
        const input = snapshot.input;
        if (input.kind !== "step" || input.step !== gateId) return;
        if (pending || over() || snapshot.awaiting !== replyTo || answeredSteps.has(replyTo))
            return;
        answer(
            snapshot.awaiting,
            { optionId: HAPPY_CLOUD_ONBOARDING_CHAT_SKIP },
            t().common.action.skip,
            { kind: "stepSkipped" },
        );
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
            if (present) {
                mediaFollow();
                return go();
            }
            // Off screen nothing is sent or read; an answer waits in its keeper.
            work?.abort();
            work = undefined;
            if (snapshot.trouble) set(untroubled());
        },
        textUpdate(value) {
            if (snapshot.text === value) return;
            set({ ...snapshot, text: value });
        },
        textSubmit() {
            const text = snapshot.text.trim();
            if (!snapshot.textOpen || text === "" || pending || over()) return;
            // What the agent asks, where it asks; otherwise its latest item, which
            // the server takes text for at any time and delivers after the agent's turn.
            const replyTo =
                snapshot.awaiting ??
                snapshot.items.filter((item) => item.role === "agent").at(-1)?.id;
            if (replyTo === undefined) return;
            answer(replyTo, { text }, text, { kind: "text" });
        },
        optionPick(optionId) {
            if (snapshot.status !== "waiting" || snapshot.input.kind !== "options") return;
            const place = snapshot.input.options.findIndex((option) => option.id === optionId);
            const option = snapshot.input.options[place];
            if (!option || pending || over() || snapshot.awaiting === null) return;
            answer(snapshot.awaiting, { optionId }, option.label, {
                kind: "option",
                optionId,
                place: place + 1,
            });
        },
        optionToggle(optionId) {
            const input = snapshot.input;
            if (snapshot.status !== "waiting" || input.kind !== "options" || !input.multiple)
                return;
            if (!input.options.some((option) => option.id === optionId) || pending || over())
                return;
            const ticked = snapshot.picked.includes(optionId)
                ? snapshot.picked.filter((id) => id !== optionId)
                : [...snapshot.picked, optionId];
            set({
                ...snapshot,
                picked: input.options.flatMap((option) =>
                    ticked.includes(option.id) ? [option.id] : [],
                ),
            });
        },
        optionsSubmit() {
            const input = snapshot.input;
            if (snapshot.status !== "waiting" || input.kind !== "options" || !input.multiple)
                return;
            if (snapshot.picked.length === 0 || pending || over() || snapshot.awaiting === null)
                return;
            // The bubble on its way reads as the item the server writes: the labels, in order.
            const labels = input.options.flatMap((option) =>
                snapshot.picked.includes(option.id) ? [option.label] : [],
            );
            answer(snapshot.awaiting, { optionIds: snapshot.picked }, labels.join(", "), {
                kind: "options",
                picked: snapshot.picked.length,
            });
        },
        stepSkip,
        stepAnswer(gateId, replyTo, send) {
            if (
                snapshot.input.kind !== "step" ||
                snapshot.input.step !== gateId ||
                snapshot.awaiting !== replyTo
            )
                return;
            if (pending || over() || refusedStep?.replyTo === replyTo || answeredSteps.has(replyTo))
                return;
            answer(replyTo, { gate: gateId, send }, "", { kind: "stepDone" });
        },
        answerRetry() {
            if (readRefused && !over()) {
                readRefused = false;
                retryRead = true;
                const { error: _error, ...rest } = snapshot;
                set(rest);
                go();
                return;
            }
            if (
                !refusedStep ||
                snapshot.awaiting !== refusedStep.replyTo ||
                pending ||
                over() ||
                snapshot.input.kind !== "step" ||
                snapshot.input.step !== refusedStep.content.gate
            )
                return;
            answer(refusedStep.replyTo, refusedStep.content, "", { kind: "stepDone" });
        },
        handoffOpen(gateId, replyTo) {
            if (
                over() ||
                snapshot.awaiting !== replyTo ||
                snapshot.input.kind !== "step" ||
                snapshot.input.step !== gateId ||
                snapshot.handoff?.step === gateId
            )
                return;
            set({ ...snapshot, handoff: { step: gateId, replyTo: snapshot.awaiting } });
        },
        handoffClose(replyTo) {
            if (snapshot.handoff?.replyTo !== replyTo) return;
            const { handoff: _handoff, ...rest } = snapshot;
            set(rest);
        },
        handoffSkip(replyTo) {
            const handoff = snapshot.handoff;
            if (!handoff || handoff.replyTo !== replyTo || pending || over()) return;
            const { handoff: _handoff, ...rest } = snapshot;
            set(rest);
            stepSkip(handoff.step, replyTo);
        },
        formOpen(gateId, replyTo) {
            if (
                over() ||
                snapshot.awaiting !== replyTo ||
                snapshot.input.kind !== "step" ||
                snapshot.input.step !== gateId ||
                snapshot.form
            )
                return;
            set({ ...snapshot, form: { step: gateId, replyTo } });
        },
        formClose(replyTo) {
            if (snapshot.form?.replyTo !== replyTo) return;
            const { form: _form, ...rest } = snapshot;
            set(rest);
        },
        linkOpened: () => activity({ kind: "linkOpened" }),
        videoPlayed: () => activity({ kind: "videoPlayed" }),
        signInReopened: () => activity({ kind: "signInReopened" }),
        commandCopied: () => activity({ kind: "commandCopied" }),
        themePick(themeId) {
            if (snapshot.status !== "waiting" || snapshot.input.kind !== "theme") return;
            const theme = snapshot.input.themes.find((theme) => theme.id === themeId);
            if (!theme || pending || over() || snapshot.awaiting === null) return;
            // The bubble on its way reads as the item the server writes for the pick.
            answer(
                snapshot.awaiting,
                { optionId: theme.id },
                t().desktop.cloudChat.themePicked({ theme: theme.label }),
                { kind: "theme", theme: theme.id },
            );
        },
        completeTap() {
            if (
                readRefused ||
                retryRead ||
                snapshot.status !== "completable" ||
                pending ||
                snapshot.completing ||
                over()
            )
                return;
            set({ ...settled(), completing: true });
            if (present) run(completeStep);
        },
        gateChange() {
            // The first read answers at once, and the one after it starts
            // after the change. The read let go cannot be called back from
            // the host: its answer is not looked at.
            if (!present || over() || !work || !reading || !snapshot.loaded) return;
            run(readStep);
        },
    };
}

/** Close a card's instructions and its form when the card is answered or superseded. */
function happyCloudOnboardingChatOverSettle(
    snapshot: HappyCloudOnboardingChatSnapshot,
): HappyCloudOnboardingChatSnapshot {
    const { handoff, form, ...rest } = snapshot;
    if ((!handoff && !form) || !snapshot.loaded) return snapshot;
    const cards = happyCloudOnboardingChatCards(snapshot);
    const live = (replyTo: string): boolean =>
        cards.get(replyTo)?.state === "live" && replyTo === snapshot.awaiting;
    const handoffStays = !handoff || (live(handoff.replyTo) && !snapshot.error);
    const formStays = !form || live(form.replyTo);
    if (handoffStays && formStays) return snapshot;
    return {
        ...rest,
        ...(handoff && handoffStays ? { handoff } : {}),
        ...(form && formStays ? { form } : {}),
    };
}

/** Whether an answer is a step card's own, drawn as no bubble. */
function happyCloudOnboardingChatQuiet(content: AnswerContent): boolean {
    return "gate" in content || happyCloudOnboardingChatSkips(content);
}

/** Whether an answer leaves a setup step for later. */
function happyCloudOnboardingChatSkips(content: HappyCloudOnboardingChatContent): boolean {
    return "optionId" in content && content.optionId === HAPPY_CLOUD_ONBOARDING_CHAT_SKIP;
}

/** Whether a person's item is what `content` sent: the same words, the same option, or the same ticks. */
function happyCloudOnboardingChatSays(
    item: HappyCloudOnboardingChatItem,
    content: AnswerContent,
): boolean {
    if ("gate" in content) return item.step?.id === content.gate && item.step.outcome === "done";
    if (happyCloudOnboardingChatSkips(content) && item.step) return item.step.outcome === "skipped";
    const ids = item.optionIds ?? (item.optionId === null ? [] : [item.optionId]);
    if ("text" in content) return ids.length === 0 && item.text === content.text;
    const sent = "optionId" in content ? [content.optionId] : content.optionIds;
    return ids.length === sent.length && sent.every((id) => ids.includes(id));
}

/** The chat's own media a snapshot names: its messages' pictures and its options'. */
function happyCloudOnboardingChatMediaNamed(
    snapshot: HappyCloudOnboardingChatSnapshot,
): readonly string[] {
    const images = [
        ...snapshot.items.flatMap((item) => item.attachments ?? []),
        ...(snapshot.input.kind === "options"
            ? snapshot.input.options.flatMap((option) => (option.image ? [option.image] : []))
            : []),
    ];
    return images.flatMap((image) => ("media" in image ? [image.media] : []));
}

function sleepFor(ms: number, signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
        if (signal.aborted) return resolve(false);
        const stopped = () => {
            clearTimeout(timer);
            resolve(false);
        };
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", stopped);
            resolve(true);
        }, ms);
        signal.addEventListener("abort", stopped, { once: true });
    });
}
