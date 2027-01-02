import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type {
    ConversationGenUiDocument,
    ConversationGenUiForm,
} from "../conversation/conversationEntry.js";
import { happyAgentFormRead, type HappyAgentForm } from "../happyAgent/happyAgentFormRequest.js";
import { happyAgentGenUiFormRead } from "../happyAgent/happyAgentGenUiForm.js";
import type { HappyAgentUserInputRequest } from "../happyAgent/happyAgentTypes.js";

/*
 * What a project's agents wait for people to answer, and the log of what was
 * decided in it (happy-cluster docs/project-inbox.md). What waits is the very
 * thing its conversation shows, answered on the same route.
 */

const time = Type.Union([Type.Number(), Type.Null()]);
const nullableText = Type.Union([Type.String(), Type.Null()]);

const questionSchema = Type.Object({
    id: Type.String(),
    toolCallId: Type.Optional(nullableText),
    context: Type.Optional(nullableText),
    questions: Type.Array(
        Type.Object({
            id: Type.String(),
            header: Type.String(),
            question: Type.String(),
            multiSelect: Type.Boolean(),
            options: Type.Array(Type.Object({ label: Type.String(), description: Type.String() })),
        }),
    ),
    status: Type.String(),
    answers: Type.Union([Type.Record(Type.String(), Type.Array(Type.String())), Type.Null()]),
    answeredAt: Type.Optional(time),
    answeredBy: Type.Optional(nullableText),
});

const itemSchema = Type.Object({
    id: Type.String(),
    kind: Type.String(),
    agentId: Type.String(),
    title: nullableText,
    forUserIds: Type.Array(Type.String()),
    canAnswer: Type.Boolean(),
    blocking: Type.Boolean(),
    createdAt: Type.Number(),
    expiresAt: time,
    question: Type.Optional(Type.Unknown()),
    approval: Type.Optional(Type.Unknown()),
    card: Type.Optional(
        Type.Object({ callId: Type.String(), render: Type.Unknown(), form: Type.Unknown() }),
    ),
});

const inboxSchema = Type.Object({
    items: Type.Array(itemSchema),
    yours: Type.Number(),
    others: Type.Number(),
});

/** What an agent waits with, by how it is answered. */
export type HappyAgentProjectInboxAsk =
    | {
          /** `request_user_input`, answered in place. */
          readonly kind: "question";
          readonly request: HappyAgentUserInputRequest;
      }
    | {
          /** A Gen UI form its call waits on, answered in place. */
          readonly kind: "form";
          readonly document: ConversationGenUiDocument;
          readonly form: ConversationGenUiForm;
      }
    /** Something to allow or deny, which only its conversation's own checked form takes. */
    | { readonly kind: "approval"; readonly form: HappyAgentForm }
    /** A value to save, which only its conversation's own card takes. */
    | { readonly kind: "secret"; readonly document: ConversationGenUiDocument }
    /** One this version does not know. */
    | { readonly kind: "other" };

/** One thing an agent of the project waits for. */
export interface HappyAgentProjectInboxItem {
    readonly id: string;
    readonly agentId: string;
    /** That agent's title; null where it has none. */
    readonly title: string | null;
    readonly forUserIds: readonly string[];
    /** Whether the reader may answer it: a hint for drawing, the answering route decides. */
    readonly canAnswer: boolean;
    readonly blocking: boolean;
    readonly createdAt: number;
    readonly expiresAt: number | null;
    readonly ask: HappyAgentProjectInboxAsk;
}

export interface HappyAgentProjectInbox {
    /** The reader's own first, then the others', each oldest first. */
    readonly items: readonly HappyAgentProjectInboxItem[];
    /** Of all that waits, listed or not. */
    readonly yours: number;
    readonly others: number;
}

/** How a question ended, as the server says it. */
export interface HappyAgentProjectQuestionEnd {
    /** Null where nobody answered. */
    readonly answers: Readonly<Record<string, readonly string[]>> | null;
    readonly userId: string | null;
}

function askRead(item: Static<typeof itemSchema>): HappyAgentProjectInboxAsk {
    const { kind, agentId, card } = item;
    if (kind === "question" && Value.Check(questionSchema, item.question)) {
        const { id, toolCallId, context, questions } = item.question;
        return {
            kind,
            request: {
                requestId: id,
                toolCallId: toolCallId ?? id,
                ...(context ? { context } : {}),
                // The server takes an answer only with a value for each.
                questions: questions.map((question) => ({ ...question, required: true })),
            },
        };
    }
    if (kind === "form" && card) {
        const form = happyAgentGenUiFormRead(card.form);
        if (form)
            return {
                kind,
                document: card.render as ConversationGenUiDocument,
                form: { ...form, toolCall: { agentId, callId: card.callId } },
            };
    }
    if (kind === "approval") {
        const form = happyAgentFormRead(item.approval);
        if (form) return { kind, form };
    }
    if (kind === "secret" && card)
        return { kind, document: card.render as ConversationGenUiDocument };
    return { kind: "other" };
}

/** What the Inbox route answered. */
export function projectInboxRead(answer: unknown): HappyAgentProjectInbox {
    if (!Value.Check(inboxSchema, answer)) throw new Error("The server did not say what waits.");
    return {
        yours: answer.yours,
        others: answer.others,
        items: answer.items.map((item) => ({
            id: item.id,
            agentId: item.agentId,
            title: item.title,
            forUserIds: item.forUserIds,
            canAnswer: item.canAnswer,
            blocking: item.blocking,
            createdAt: item.createdAt,
            expiresAt: item.expiresAt,
            ask: askRead(item),
        })),
    };
}

/** How a question ended, from the question itself; undefined while it is open or unreadable. */
export function projectQuestionEndRead(value: unknown): HappyAgentProjectQuestionEnd | undefined {
    const question = value as Partial<Static<typeof questionSchema>> | null | undefined;
    if (typeof question?.status !== "string" || question.status === "pending") return undefined;
    const answered = question.status === "answered" && question.answers != null;
    return {
        answers: answered ? question.answers! : null,
        userId: answered ? (question.answeredBy ?? null) : null,
    };
}

const personSchema = Type.Object({ userId: Type.String(), name: nullableText });
const decisionSchema = Type.Object({
    id: Type.String(),
    /** What was asked, or what it is about. */
    topic: nullableText,
    decision: Type.String(),
    /** The person's own words. */
    quote: nullableText,
    decidedBy: Type.Union([personSchema, Type.Null()]),
    decidedAt: Type.Number(),
    /** The conversation it was made in. */
    agentId: Type.String(),
    agentTitle: nullableText,
    /** An answered question, or what an agent wrote down. */
    source: Type.String(),
    /** Written down by an agent acting for someone else, and not confirmed by the person named. */
    secondHand: Type.Boolean(),
    replaces: nullableText,
    /** The one in force in its place; null while it is in force itself. */
    replacedBy: nullableText,
    editedBy: Type.Union([personSchema, Type.Null()]),
    editedAt: time,
    version: Type.Number(),
});

/** One entry of a project's log of decisions: what someone wrote down, never a permission. */
export type HappyAgentProjectDecision = Readonly<Static<typeof decisionSchema>>;

const decisionsSchema = Type.Object({
    decisions: Type.Array(decisionSchema),
    nextBefore: nullableText,
});
const decisionAnswerSchema = Type.Object({ decision: decisionSchema });

/** One page of the log, newest first. */
export function projectDecisionsRead(answer: unknown): {
    readonly decisions: readonly HappyAgentProjectDecision[];
    readonly nextBefore: string | null;
} {
    if (!Value.Check(decisionsSchema, answer))
        throw new Error("The server did not say what was decided.");
    return answer;
}

/** The one decision a route answered with, or refused with as it is now. */
export function projectDecisionRead(answer: unknown): HappyAgentProjectDecision | undefined {
    return Value.Check(decisionAnswerSchema, answer) ? answer.decision : undefined;
}
