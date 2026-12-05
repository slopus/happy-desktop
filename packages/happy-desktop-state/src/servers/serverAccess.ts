import { HappyAgentApiError } from "@slopus/happy-agent-client";

/**
 * Whether a Happy Cloud server lets its members in, by the server's own
 * `GET /v0/server/access`: active as ever, on its waitlist, or banned. A
 * member holds a token in every state; a waitlisted or banned server refuses
 * every other route with `403 {"code":"server_waitlisted"}` or
 * `{"code":"server_banned"}`, which is never a sign-out: the tokens stay.
 */
export type ServerAccess = "active" | "waitlisted" | "banned";

/** A server that is not letting its member in. */
export type ServerAccessRefused = Exclude<ServerAccess, "active">;

/**
 * What `GET /v0/server/access` answered: the server's access, `forbidden`
 * when the person is not a member (`403 {"code":"forbidden"}`), or
 * `undefined` for anything that is not an answer to read (a failed sign-in,
 * an outage), which leaves the decision to the request that comes next.
 */
export type ServerAccessAnswer = ServerAccess | "forbidden" | undefined;

/** `access` as the server spells it. One this app does not know waits, as a waitlist does. */
export function serverAccessOf(value: unknown): ServerAccess {
    if (value === "active") return "active";
    if (value === "banned") return "banned";
    return "waitlisted";
}

/**
 * Reads `GET /v0/server/access`. A server older than the route (404) lets
 * everyone in. A 401 has already been refreshed and asked again by the
 * transport that holds the token, so one reaching here is no answer.
 */
export function serverAccessAnswer(
    status: number,
    contentType: string | null,
    body: string,
): ServerAccessAnswer {
    if (status === 200) return serverAccessOf(jsonField(body, "access"));
    if (status === 404) return "active";
    if (status === 403 && json(contentType) && jsonField(body, "code") === "forbidden")
        return "forbidden";
    return serverAccessRefusal(status, contentType, body);
}

/**
 * A route's refusal for the server's state: a JSON 403 whose `code` is
 * `server_waitlisted` or `server_banned`. Anything else is not about access.
 */
export function serverAccessRefusal(
    status: number,
    contentType: string | null,
    body: string,
): ServerAccessRefused | undefined {
    if (status !== 403 || !json(contentType)) return undefined;
    return refusalOf(jsonField(body, "code"));
}

/**
 * The same refusal, met as a client error: Happy's JSON `code` is what the
 * client reads into `HappyAgentApiError.code`, through any wrapping cause.
 */
export function serverAccessRefusalOf(error: unknown): ServerAccessRefused | undefined {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (!(current instanceof HappyAgentApiError)) continue;
        return current.status === 403 ? refusalOf(current.code) : undefined;
    }
    return undefined;
}

function refusalOf(code: unknown): ServerAccessRefused | undefined {
    if (code === "server_waitlisted") return "waitlisted";
    if (code === "server_banned") return "banned";
    return undefined;
}

function json(contentType: string | null): boolean {
    return contentType?.split(";")[0]?.trim().toLowerCase() === "application/json";
}

function jsonField(body: string, key: string): unknown {
    try {
        const root: unknown = JSON.parse(body);
        if (typeof root !== "object" || root === null || Array.isArray(root)) return undefined;
        const value = (root as Record<string, unknown>)[key];
        return typeof value === "string" ? value : undefined;
    } catch {
        return undefined;
    }
}
