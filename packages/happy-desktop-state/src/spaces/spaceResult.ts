import { happyAgentSpaceIdValid, type HappyAgentSpaceLink } from "./spaceLink.js";

/** The destination and the facts a Space call recorded for its chat card. */
export type HappyAgentSpaceResult =
    | (HappyAgentSpaceLink & { readonly title: string; readonly version: number })
    | { readonly spaceId: string; readonly preview: false; readonly joined: boolean | null }
    /** A Space an agent posted to a channel: the live Space, under the title it was posted with. */
    | {
          readonly spaceId: string;
          readonly preview: false;
          readonly title: string;
          readonly version: null;
      };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function versionValid(value: unknown): value is number | null {
    return (
        value === null || (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    );
}

/** Read the named Cluster tools' structured results before the transcript turns them into text. */
export function happyAgentSpaceResultRead(
    toolName: string,
    result: unknown,
): HappyAgentSpaceResult | undefined {
    if (!isRecord(result)) return undefined;
    switch (toolName) {
        case "join_space":
        case "leave_space":
            if (
                typeof result.spaceId === "string" &&
                happyAgentSpaceIdValid(result.spaceId) &&
                (result.joined === undefined || typeof result.joined === "boolean")
            )
                return { spaceId: result.spaceId, preview: false, joined: result.joined ?? null };
            return undefined;
        case "create_space":
        case "save_space_draft":
        case "publish_space":
        case "share_space":
        case "discard_space_draft":
        case "fork_space":
        case "read_space":
            break;
        default:
            return undefined;
    }
    const space = result.space;
    // Personal membership and sharing fields are absent from shared tasks.
    if (
        !isRecord(space) ||
        space.type !== "html" ||
        typeof space.id !== "string" ||
        !happyAgentSpaceIdValid(space.id) ||
        typeof space.title !== "string" ||
        !versionValid(space.draftVersion) ||
        !versionValid(space.publishedVersion)
    )
        return undefined;
    // A save points at the draft even when an earlier version is already live.
    const preview = space.publishedVersion === null || toolName === "save_space_draft";
    const version = preview ? space.draftVersion : space.publishedVersion;
    if (version === null) return undefined;
    return { spaceId: space.id, title: space.title, preview, version };
}
