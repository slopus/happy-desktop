import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";

/** The server knows a mutation ID again for a day. This is well before it forgets one, which would do the request twice. */
const RESEND_MS = 12 * 60 * 60 * 1_000;
/** How far the clock on the wall may fall behind the steady one before it was set back. */
const SET_BACK_MS = 60_000;
/** How often one that may still go again is looked at for its age. */
const AGE_LOOK_MS = 60_000;

/** The code of a write nobody can say the outcome of: the server may have done it, or not. */
export const QUEST_UNCONFIRMED = "write_unconfirmed";

/** One moment, by the clock on the wall and by one that nobody sets but that may sleep with the computer. */
export interface QuestMoment {
    readonly wall: number;
    readonly steady: number;
    /** Found too old once, it stays so, whatever becomes of the clocks. */
    late?: true;
}

export const questMomentNow = (): QuestMoment => ({
    wall: Date.now(),
    steady: performance.now(),
});

/**
 * Whether a write first sent then is too old to go again, by itself or because
 * the reader says so: the server may have forgotten it. That is so when
 * either clock says so, or when the one on the wall was set back since, which
 * leaves nobody to say how long the computer slept.
 */
export function questWriteLate(first: QuestMoment): boolean {
    const now = questMomentNow();
    const wall = now.wall - first.wall;
    const steady = now.steady - first.steady;
    if (Math.max(wall, steady) >= RESEND_MS || wall < steady - SET_BACK_MS) first.late = true;
    return first.late === true;
}

/** Tells once a write first sent then is too old to go again, so nobody is offered to send it. */
export function questWriteLateWatch(
    first: QuestMoment,
    signal: AbortSignal,
    late: () => void,
): void {
    // A computer that slept is not told by one long wait.
    const timer = setInterval(() => {
        if (signal.aborted) clearInterval(timer);
        else if (questWriteLate(first)) {
            clearInterval(timer);
            late();
        }
    }, AGE_LOOK_MS);
}

/** What is asked of the server, but for its mutation ID. */
export interface QuestWriteBody {
    readonly path: string;
    readonly body: Readonly<Record<string, unknown>>;
}

/** Whether this says that the request was turned away, so nothing of this try was done. */
export const questTurnedAway = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408;

/**
 * Whether this answers for the tries before it too. The server looks a
 * mutation ID up before it judges what is asked, so one it judges it had not
 * done. Who asks, how often, and whether the place is there come before that.
 */
export const questJudged = (error: unknown): boolean =>
    questTurnedAway(error) &&
    ![401, 403, 404, 429].includes((error as HappyCloudRequestRefusal).status);

/**
 * One write of the reader's, over every time it is sent. Once a try may have
 * reached the server, it goes again only as the very same request under the
 * same mutation ID, which the server does once. Only when it is known not to
 * have been done may it be sent, or written, as something else.
 */
export interface QuestSameWrite {
    /** Whether the server may have done it: no answer came, and nothing has said since. */
    unsure(): boolean;
    /** Whether the server may have done it, and it is too old to be sent again. */
    late(): boolean;
    /** Tells once it is `late`. */
    lateWatch(signal: AbortSignal, late: () => void): void;
    /** Sends it, as `build` makes it unless an earlier try has to be repeated. One too old never goes. */
    send(signal: AbortSignal, build: () => QuestWriteBody): Promise<unknown>;
}

export function questSameWriteCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly idCreate: () => string;
}): QuestSameWrite {
    /** What went out and may have been done. */
    let sent: (QuestWriteBody & { readonly first: QuestMoment }) | null = null;
    const late = (): boolean => sent !== null && questWriteLate(sent.first);
    return {
        unsure: () => sent !== null,
        late,
        lateWatch(signal, tell) {
            if (sent) questWriteLateWatch(sent.first, signal, tell);
        },
        async send(signal, build) {
            signal.throwIfAborted();
            if (late()) throw new UserError(t().quests.refusal.unconfirmed, QUEST_UNCONFIRMED);
            const before = sent;
            if (before === null) {
                const { path, body } = build();
                sent = {
                    path,
                    body: { ...body, mutationId: deps.idCreate() },
                    first: questMomentNow(),
                };
            }
            const one = sent!;
            try {
                const answer = await deps.request("POST", one.path, one.body, undefined, signal);
                // Dropped meanwhile: what it answers is nobody's to show any more.
                signal.throwIfAborted();
                sent = null;
                return answer;
            } catch (error) {
                // The server may have forgotten one that old, and says nothing of it then.
                if (before === null ? questTurnedAway(error) : questJudged(error) && !late())
                    sent = null;
                throw error;
            }
        },
    };
}
