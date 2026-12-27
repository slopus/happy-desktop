import { HappyAgentApiError } from "happy-desktop-client";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";

/*
 * The engines that drive an artifact's document and todo list drive a task's
 * unchanged. They read a refusal from the client's own error; these requests go
 * past that client, so their refusals are said as it says them.
 */

/** What a task's content asked of the server, with a refusal as the engines read one. */
export async function taskContentAnswered<T>(
    request: Promise<unknown>,
    options: {
        /** Told when there is no such content for this reader, or no longer. */
        readonly gone: () => void;
        /** A refusal's body with the names the engine reads. */
        readonly body?: (body: Record<string, unknown>) => Record<string, unknown>;
    },
): Promise<T> {
    try {
        return (await request) as T;
    } catch (error) {
        if (!(error instanceof HappyCloudRequestRefusal)) throw error;
        if (error.status === 404) options.gone();
        const body = error.body;
        throw new HappyAgentApiError(
            error.status,
            error.message,
            error.code ?? null,
            typeof body === "object" && body !== null && !Array.isArray(body)
                ? (options.body?.(body as Record<string, unknown>) ??
                      (body as Record<string, unknown>))
                : null,
        );
    }
}

/** A path with the fields that are given, as its query. */
export function taskContentQuery(
    path: string,
    fields: Readonly<Record<string, string | undefined>>,
): string {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(fields)) if (value) search.set(name, value);
    return search.size === 0 ? path : `${path}?${search}`;
}
