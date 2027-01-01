import { entryTrace, type ConversationEntry } from "happy-desktop-state";

type MessageEntry = Extract<ConversationEntry, { kind: "message" }>;

/** Preceding message row, skipping inline tool activity and settled status rows. */
function previousMessage(
    entries: readonly ConversationEntry[],
    index: number,
): MessageEntry | undefined {
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const entry = entries[cursor];
        if (entry?.kind === "message") return entry;
        if (entry?.kind === "agentActivity" || entry?.kind === "turnStatus") continue;
        break;
    }
    return undefined;
}

function sameSender(left: MessageEntry, right: MessageEntry): boolean {
    const sender = left.message.sender?.id;
    const other = right.message.sender?.id;
    return sender !== undefined && sender === other;
}

/**
 * Whether this entry resumes prose directly under a run of tool rows. Those rows
 * are deliberately tight, so such a message stays grouped — no repeated avatar or
 * author — but needs the clearance a fresh block has, or the run reads as
 * belonging to the text below it instead of the text above. Roomier activity
 * (reasoning, shell runs) already carries that clearance itself.
 */
export function conversationEntryResumesAfterActivity(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const previous = entries[index - 1];
    const entry = entries[index];
    return (
        entry?.kind === "message" &&
        // A row carrying the trace control leads with its own header, as it
        // does folded, so opening the turn moves nothing in it.
        (entry.message.agentTrace === undefined || entry.message.agentTrace.quiet === true) &&
        ((previous?.kind === "agentActivity" && previous.activity.kind === "tool") ||
            // A quoted answer is as tight as a tool row.
            answeredQuestionRow(previous))
    );
}

/**
 * Whether this entry is prose the same turn's tool rows continue directly under.
 * It is the opening half of the boundary `conversationEntryResumesAfterActivity`
 * closes, and takes the same clearance: a fresh author's trailing padding here
 * would push the run further from the text that introduces it than the text
 * resuming below it sits from the run's last row.
 */
export function conversationEntryPrecedesActivity(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const next = entries[index + 1];
    return (
        entries[index]?.kind === "message" &&
        next?.kind === "agentActivity" &&
        next.activity.kind === "tool"
    );
}

/** Whether this message continues the previous row's author group. */
export function conversationMessageGrouped(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const entry = entries[index];
    if (entry?.kind !== "message") return false;
    if (entry.opensGroup) return false;
    /* The turn's one trace control owns its header, on the turn's first row
       on screen, expanded or collapsed. */
    if (entry.message.agentTrace && !entry.message.agentTrace.quiet) return false;
    if (entry.message.sender?.kind === "agent" && agentOwnedRow(entries[index - 1])) return true;
    const previous = previousMessage(entries, index);
    return previous !== undefined && sameSender(entry, previous);
}

/**
 * Whether the agent's next message follows this one directly in the same group.
 * The two are one reply, so a row leading it gives up the trailing padding that
 * sets a reply off from what comes after.
 */
export function conversationMessageContinued(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const entry = entries[index];
    return (
        entry?.kind === "message" &&
        entry.message.sender?.kind === "agent" &&
        conversationMessageGrouped(entries, index + 1)
    );
}

/**
 * How a transcript among people is drawn, as a messenger draws a group: in a
 * `group` each run of someone else's bubbles opens on their name and closes
 * beside their face; in a `direct` conversation with one other person their
 * bubbles carry neither. Either way a run's bubbles sit close together and
 * runs stand further apart. Absent, rows keep the agent conversation's look.
 */
export type ConversationPeople = "group" | "direct";
/**
 * Whose bubbles a transcript draws as a messenger's: a conversation among
 * people, or `agent`, an agent's conversation, where the people writing to
 * it get the same bubbles among the agent's own rows. There a teammate's run
 * opens on their name and closes beside their face, as in a group, and the
 * reader's own stands where it does in a direct message.
 */
export type ConversationBubbles = ConversationPeople | "agent";

/** Two messages from one person further apart than this are separate runs. */
const PEOPLE_RUN_GAP_MS = 5 * 60_000;

/**
 * Where a person's message stands in its run of consecutive messages from
 * them. Another author, five minutes without a message, or a divider or any
 * other row between two messages ends the run.
 */
export type ConversationPeopleRun = {
    /** No message of theirs directly precedes it. */
    readonly opens: boolean;
    /** No message of theirs directly follows it. */
    readonly closes: boolean;
};

/** Whether the message at `index` continues the run of the message before it. */
function peopleRunContinues(entries: readonly ConversationEntry[], index: number): boolean {
    const entry = entries[index];
    const previous = entries[index - 1];
    if (entry?.kind !== "message" || previous?.kind !== "message") return false;
    if (!conversationMessageGrouped(entries, index)) return false;
    const gap = Date.parse(entry.message.createdAt) - Date.parse(previous.message.createdAt);
    // Times that cannot be read break nothing: the authors already agree.
    return !(gap > PEOPLE_RUN_GAP_MS);
}

export function conversationPeopleRun(
    entries: readonly ConversationEntry[],
    index: number,
    /**
     * Agents' messages stand in runs too: in a conversation among people, a
     * member's own @happy agent answers there as one of them, in a bubble.
     */
    agents = false,
): ConversationPeopleRun | undefined {
    const entry = entries[index];
    const sender = entry?.kind === "message" ? entry.message.sender : undefined;
    if (sender?.kind !== "human" && !(agents && sender?.kind === "agent")) return undefined;
    return {
        opens: !peopleRunContinues(entries, index),
        closes: !peopleRunContinues(entries, index + 1),
    };
}

/**
 * Whether this is the reader's own message and the next row continues its
 * run, so the run's one copy sits further down.
 */
export function conversationOwnRunContinues(
    entries: readonly ConversationEntry[],
    index: number,
    viewerId: string | undefined,
): boolean {
    const entry = entries[index];
    return (
        entry?.kind === "message" &&
        viewerId !== undefined &&
        entry.message.sender?.id === viewerId &&
        entries[index + 1]?.kind === "message" &&
        conversationMessageGrouped(entries, index + 1)
    );
}

/**
 * What the copy under the reader's own message takes: the text of every
 * message in the run of theirs this row closes, joined by a blank line, and
 * how many messages that is. `undefined` when the row is not the reader's,
 * the next row continues its run, or the run has no text. The run reaches
 * back no further than `start`.
 */
export function conversationOwnRun(
    entries: readonly ConversationEntry[],
    index: number,
    viewerId: string | undefined,
    start = 0,
): { readonly text: string; readonly count: number } | undefined {
    const entry = entries[index];
    if (
        entry?.kind !== "message" ||
        viewerId === undefined ||
        entry.message.sender?.id !== viewerId ||
        conversationOwnRunContinues(entries, index, viewerId)
    )
        return undefined;
    let first = index;
    while (
        first > start &&
        entries[first - 1]?.kind === "message" &&
        conversationMessageGrouped(entries, first)
    )
        first -= 1;
    const texts: string[] = [];
    for (const row of entries.slice(first, index + 1))
        if (row.kind === "message" && row.message.text.length > 0) texts.push(row.message.text);
    return texts.length === 0 ? undefined : { text: texts.join("\n\n"), count: texts.length };
}

/**
 * A question the agent asked and the reader answered. It is the agent's turn
 * that asked it, so when nothing came before it the question opens that turn
 * and carries its header.
 */
function answeredQuestionRow(entry: ConversationEntry | undefined): boolean {
    return entry?.kind === "request" && entry.request.kind === "userInput";
}

/**
 * Whether this is the failure that ended a turn, standing after that turn's
 * footer as a card of its own. It belongs to the turn it follows and is not
 * part of what the agent said, so it never opens an author header.
 */
export function conversationFailureFollowsStatus(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const entry = entries[index];
    return (
        entry?.kind === "notice" &&
        entry.variant === "notice" &&
        entry.failure !== undefined &&
        entries[index - 1]?.kind === "turnStatus"
    );
}

/** Rows the agent itself produces, and which can therefore open its turn. */
function agentOwnedRow(entry: ConversationEntry | undefined): boolean {
    return (
        (entry?.kind === "agentActivity" && entry.forwardedIn !== true) ||
        entry?.kind === "delegation" ||
        answeredQuestionRow(entry) ||
        (entry?.kind === "notice" && entry.variant === "notice")
    );
}

/**
 * Whether a turn opening here continues the agent's own group: the rows before
 * it, past any settled status lines, are the agent's. A turn the agent starts
 * again without the reader speaking — a subagent reporting back, an answered
 * question resuming it — is still the agent going on, so it repeats no header.
 */
function agentGroupContinues(entries: readonly ConversationEntry[], index: number): boolean {
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const entry = entries[cursor];
        if (!entry) break;
        if (entry.kind === "turnStatus") continue;
        if (agentOwnedRow(entry) || entry.kind === "request") return true;
        if (entry.kind === "message") return entry.message.sender?.kind === "agent";
        break;
    }
    return false;
}

/**
 * Whether this row is the first agent-authored one after a user boundary. It
 * owns the identity header for a turn that opens with something other than
 * prose; later rows and the final answer continue that same visual group.
 *
 * A service notice counts, because a turn can fail before it does anything
 * else: two retries and an authentication failure are the whole turn, and
 * without this they would float in the transcript with nothing saying who
 * produced them.
 */
export function conversationAgentRowStartsGroup(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    const entry = entries[index];
    if (conversationFailureFollowsStatus(entries, index)) return false;
    if (entry?.opensGroup) return true;
    // The trace control rides the header, so a row carrying it opens one.
    const trace = entry && agentOwnedRow(entry) ? entryTrace(entry) : undefined;
    if (trace && !trace.quiet) return true;
    return agentOwnedRow(entry) && !agentGroupContinues(entries, index);
}

/**
 * Whether this status is the only thing its turn has to show for itself: it
 * was stopped, steered, or finished before it said or did anything the reader
 * sees. It takes no author header, as the live status it replaces had none:
 * bringing one in would move the rows under it.
 */
function turnStatusBare(entries: readonly ConversationEntry[], index: number): boolean {
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const entry = entries[cursor];
        if (!entry) break;
        // A failure card after a status closes that other turn with it.
        if (conversationFailureFollowsStatus(entries, cursor)) return true;
        if (agentOwnedRow(entry)) return false;
        if (entry.kind === "message") return entry.message.sender?.kind !== "agent";
        // Another turn's status: nothing of this one stands between them.
        if (entry.kind === "turnStatus") return true;
    }
    return true;
}

/**
 * Whether this status opens its own clearance above it, exactly the live
 * status's. It does where it closes a run of activity directly, since those
 * rows are tight, and where its turn has nothing else to show. Prose ending
 * the turn is not tight — it closes on the status like one paragraph on the
 * next — so a status under an answer takes no clearance of its own even when
 * the turn ran tools earlier.
 */
export function conversationTurnStatusAfterActivity(
    entries: readonly ConversationEntry[],
    index: number,
): boolean {
    if (entries[index]?.kind !== "turnStatus") return false;
    const previous = entries[index - 1];
    return (
        previous?.kind === "agentActivity" ||
        previous?.kind === "delegation" ||
        turnStatusBare(entries, index)
    );
}

/**
 * Whether this status takes no height: it closes a finished turn that ended on
 * a step and said nothing, so it has no actions to offer, and the agent goes
 * on under it, live or in its next turn. Its room would only push that away
 * from the step. Last in an idle transcript it keeps the room the live status
 * left, and gives it back to the next one, so neither moves a row. Before a
 * person's message it keeps it too: that message waited under the live status.
 */
export function conversationTurnStatusEmpty(
    entries: readonly ConversationEntry[],
    index: number,
    liveStatus = false,
): boolean {
    const entry = entries[index];
    if (entry?.kind !== "turnStatus" || entry.status !== "complete" || entry.answerId) return false;
    if (conversationMessageClosedByStatus(entries, index - 1)) return false;
    const next = entries[index + 1];
    if (next === undefined) return liveStatus;
    return !(next.kind === "message" && next.message.sender?.kind === "human");
}

/**
 * Whether this message is the answer the live or settled status closes. The two
 * are one block: the message gives up the trailing padding before completion so
 * replacing the live footer with the durable status cannot move the transcript.
 */
export function conversationMessageClosedByStatus(
    entries: readonly ConversationEntry[],
    index: number,
    liveStatus = false,
): boolean {
    const entry = entries[index];
    return (
        entry?.kind === "message" &&
        entry.message.sender?.kind === "agent" &&
        (entries[index + 1]?.kind === "turnStatus" || (liveStatus && index === entries.length - 1))
    );
}
