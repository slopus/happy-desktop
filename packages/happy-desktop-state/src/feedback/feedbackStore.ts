/** The longest report the Happy team's intake takes, after trimming. */
export const FEEDBACK_TEXT_LIMIT = 10_000;
/** The longest version string it takes. */
const VERSION_LIMIT = 100;
/** The longest link it takes. */
const LINK_LIMIT = 500;

/** Where the person was when they sent a report. */
export interface FeedbackPlace {
    /** A chat, or any other page a link can name: a vault, a Surface, an artifact. */
    readonly kind: "chat" | "page";
    /** The Happy Cloud server the place is on, by its directory name; `null` on any other Happy Agent. */
    readonly serverName: string | null;
    /** The installation that server reports itself to be; `null` until it has answered. */
    readonly serverId: string | null;
    readonly link: string;
}

/** What goes along with a report besides its text and the app it is written in. */
export interface FeedbackContext {
    readonly agentVersion: string | null;
    readonly place: FeedbackPlace | null;
}

/** One report as the Happy team's intake takes it. */
export interface FeedbackReport {
    /** One per written report, and the same on every retry of it. */
    readonly id: string;
    readonly text: string;
    readonly client: "desktop";
    readonly appVersion: string | null;
    readonly os: string | null;
    readonly agentVersion: string | null;
    readonly sentFrom: {
        readonly serverName: string | null;
        readonly serverId: string | null;
        readonly link: string;
    } | null;
}

/** What the intake answered; a report that never reached it rejects instead. */
export interface FeedbackAnswer {
    readonly status: number;
    /** Seconds to wait before trying again, when it said so. */
    readonly retryAfterSeconds?: number;
}

export type FeedbackPost = (report: FeedbackReport) => Promise<FeedbackAnswer>;

/** Why the last send did not store the report; its text is kept. */
export type FeedbackFailure =
    | { readonly kind: "unreachable" }
    | { readonly kind: "busy"; readonly retryAfterMinutes: number }
    | { readonly kind: "tooLong" }
    | { readonly kind: "refused" };

export interface FeedbackSnapshot {
    /** The app this is, sent with every report. */
    readonly appVersion: string;
    readonly os: string | null;
    readonly text: string;
    readonly phase: "writing" | "sending" | "sent";
    /** Set while the text is the one that failed to send; an edit clears it. */
    readonly failure?: FeedbackFailure;
    /** The text is longer than a report may be. */
    readonly tooLong: boolean;
    /** Whether `reportSubmit` would send now. */
    readonly sendable: boolean;
    /**
     * What goes along with the report on its way, or with the same text sent
     * again after a failure: it was taken at the first send and is kept.
     * Absent for a report not sent yet, which takes it as it is sent.
     */
    readonly context?: FeedbackContext;
}

/**
 * The report being written to the Happy team, one for the whole window, so
 * closing its card, or opening it from another button, loses nothing.
 */
export interface FeedbackStore {
    get(): FeedbackSnapshot;
    subscribe(listener: () => void): () => void;
    /** Changes the text; refused while it is being sent. */
    textUpdate(text: string): void;
    /** Sends what is written, with where the person is now. */
    reportSubmit(context: FeedbackContext): void;
    /** After a report was sent, makes room for another. */
    reportRestart(): void;
}

const capped = (value: string | null, limit: number): string | null =>
    value === null || value === "" ? null : value.slice(0, limit);

function answerFailure(answer: FeedbackAnswer): FeedbackFailure | undefined {
    if (answer.status >= 200 && answer.status < 300) return undefined;
    if (answer.status === 413) return { kind: "tooLong" };
    if (answer.status === 429)
        return {
            kind: "busy",
            retryAfterMinutes: Math.max(1, Math.ceil((answer.retryAfterSeconds ?? 60) / 60)),
        };
    return { kind: "refused" };
}

export function feedbackStoreCreate(input: {
    readonly appVersion: string;
    readonly os: string | null;
    readonly post: FeedbackPost;
}): FeedbackStore {
    const appVersion = input.appVersion.slice(0, VERSION_LIMIT);
    const os = capped(input.os, VERSION_LIMIT);
    const listeners = new Set<() => void>();
    let text = "";
    let phase: FeedbackSnapshot["phase"] = "writing";
    let failure: FeedbackFailure | undefined;
    // The last report that went out without being stored. The same text sent
    // again is that report, whole. Another text is another report: were the
    // first one stored with its answer lost, the edit under the old ID would
    // be taken for it and dropped.
    let attempt: { readonly report: FeedbackReport; readonly context: FeedbackContext } | undefined;

    const snapshotOf = (): FeedbackSnapshot => {
        const trimmed = text.trim();
        // The limit counts characters, not the UTF-16 units `length` does.
        const tooLong =
            trimmed.length > FEEDBACK_TEXT_LIMIT && [...trimmed].length > FEEDBACK_TEXT_LIMIT;
        const same = attempt !== undefined && attempt.report.text === trimmed;
        return {
            appVersion,
            os,
            text,
            phase,
            ...(failure !== undefined && same ? { failure } : {}),
            tooLong,
            sendable: phase === "writing" && trimmed !== "" && !tooLong,
            ...(attempt !== undefined && same ? { context: attempt.context } : {}),
        };
    };
    let snapshot = snapshotOf();
    const publish = (): void => {
        snapshot = snapshotOf();
        for (const listener of listeners) listener();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        textUpdate(next) {
            if (phase !== "writing" || next === text) return;
            text = next;
            publish();
        },
        reportSubmit(given) {
            if (!snapshot.sendable) return;
            const trimmed = text.trim();
            if (attempt?.report.text !== trimmed) {
                const place =
                    given.place !== null && given.place.link.length <= LINK_LIMIT
                        ? given.place
                        : null;
                const context: FeedbackContext = {
                    agentVersion: capped(given.agentVersion, VERSION_LIMIT),
                    place,
                };
                attempt = {
                    context,
                    report: {
                        id: globalThis.crypto.randomUUID(),
                        text: trimmed,
                        client: "desktop",
                        appVersion,
                        os,
                        agentVersion: context.agentVersion,
                        sentFrom: place && {
                            serverName: place.serverName,
                            serverId: place.serverId,
                            link: place.link,
                        },
                    },
                };
            }
            phase = "sending";
            failure = undefined;
            publish();
            const settled = (next: FeedbackFailure | undefined): void => {
                failure = next;
                if (next === undefined) {
                    phase = "sent";
                    text = "";
                    attempt = undefined;
                } else phase = "writing";
                publish();
            };
            void input.post(attempt.report).then(
                (answer) => settled(answerFailure(answer)),
                () => settled({ kind: "unreachable" }),
            );
        },
        reportRestart() {
            if (phase !== "sent") return;
            phase = "writing";
            publish();
        },
    };
}
