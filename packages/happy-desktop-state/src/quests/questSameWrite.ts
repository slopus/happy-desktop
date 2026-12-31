import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";

/** The server knows a mutation ID again for a day. This is well before it forgets one. */
const RESEND_MS = 12 * 60 * 60 * 1_000;
/** How far the clock on the wall may fall behind the steady one before it was set back. */
const SET_BACK_MS = 60_000;

/** The code of a write nobody can say the outcome of: the server may have done it, or not. */
export const QUEST_UNCONFIRMED = "write_unconfirmed";

/** One moment, by the clock on the wall and by one that nobody sets but that may sleep with the computer. */
interface QuestMoment {
    readonly wall: number;
    readonly steady: number;
}

export const questMomentNow = (): QuestMoment => ({
    wall: Date.now(),
    steady: performance.now(),
});

/**
 * Whether a write first sent then is too old to go again by itself: when
 * either clock says so, or when the one on the wall was set back since, which
 * leaves nobody to say how long the computer slept.
 */
export function questWriteLate(first: QuestMoment): boolean {
    const now = questMomentNow();
    const wall = now.wall - first.wall;
    const steady = now.steady - first.steady;
    return Math.max(wall, steady) >= RESEND_MS || wall < steady - SET_BACK_MS;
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
    /** The reader says to send it again themself, however old it is: that is for one try. */
    askAgain(): void;
    /** Sends it, as `build` makes it unless an earlier try has to be repeated. */
    send(signal: AbortSignal, build: () => QuestWriteBody): Promise<unknown>;
}

export function questSameWriteCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly idCreate: () => string;
}): QuestSameWrite {
    /** What went out and may have been done. */
    let sent: (QuestWriteBody & { readonly first: QuestMoment }) | null = null;
    let asked = false;
    return {
        unsure: () => sent !== null,
        askAgain() {
            asked = true;
        },
        async send(signal, build) {
            signal.throwIfAborted();
            const again = asked;
            asked = false;
            const late = sent !== null && questWriteLate(sent.first);
            if (late && !again)
                throw new UserError(t().quests.refusal.unconfirmed, QUEST_UNCONFIRMED);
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
                if (before === null ? questTurnedAway(error) : questJudged(error) && !late)
                    sent = null;
                throw error;
            }
        },
    };
}
