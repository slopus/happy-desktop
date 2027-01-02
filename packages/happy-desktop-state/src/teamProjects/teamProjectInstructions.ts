import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";

/*
 * A Happy Cloud project's instructions: one Markdown text that says how work is
 * done there, which every agent of the project follows. Each change is a
 * revision, and every one is kept.
 */

const revisionSchema = Type.Object({
    /** From 1; 0 while there never were any. */
    revision: Type.Number(),
    changedAt: Type.Union([Type.Number(), Type.Null()]),
    /** Who changed them, or for whom the agent `agentId` did. */
    changedBy: Type.Union([
        Type.Object({
            userId: Type.String(),
            agentId: Type.Union([Type.String(), Type.Null()]),
        }),
        Type.Null(),
    ]),
    /** The revision it brought back. */
    restoredRevision: Type.Union([Type.Number(), Type.Null()]),
});

const instructionsSchema = Type.Intersect([
    revisionSchema,
    Type.Object({
        text: Type.String(),
        maxBytes: Type.Number(),
        canWrite: Type.Boolean(),
    }),
]);

const instructionsAnswer = Type.Object({ instructions: instructionsSchema });
const revisionsAnswer = Type.Object({
    revisions: Type.Array(revisionSchema),
    more: Type.Boolean(),
});

/** One revision, without its text. */
export type HappyAgentTeamProjectRevision = Readonly<Static<typeof revisionSchema>>;
/** The instructions at one revision, and what the reader may do with them. */
export type HappyAgentTeamProjectInstructions = Readonly<Static<typeof instructionsSchema>>;

export function teamProjectInstructionsRead(answer: unknown): HappyAgentTeamProjectInstructions {
    if (!Value.Check(instructionsAnswer, answer))
        throw new Error("The server did not say the project's instructions.");
    return answer.instructions;
}

export function teamProjectRevisionsRead(answer: unknown): {
    readonly revisions: readonly HappyAgentTeamProjectRevision[];
    readonly more: boolean;
} {
    if (!Value.Check(revisionsAnswer, answer))
        throw new Error("The server did not say the revisions of the project's instructions.");
    return answer;
}

/** The ones in force, which a refusal of an older revision carries. */
export function teamProjectInstructionsConflict(
    error: unknown,
): HappyAgentTeamProjectInstructions | undefined {
    return error instanceof HappyCloudRequestRefusal &&
        error.status === 409 &&
        Value.Check(instructionsAnswer, error.body)
        ? error.body.instructions
        : undefined;
}
