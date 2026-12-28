import { request as httpsRequest } from "node:https";
import {
    request as httpRequest,
    type ClientRequest,
    type IncomingMessage,
    type ServerResponse,
} from "node:http";
import { pipeline } from "node:stream/promises";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import { signInAnswerRead } from "../shared/serverRemoteAuthorization";
import type { HappyAgentRemoteAuthorization } from "./happyAgentDaemonClient";
import { HappyCloudAgent, cloudNetworkFailure, type HappyCloudNetwork } from "./happyCloudAgent";

const CLOUD_PATH = /^\/v0\/connections\/([a-z][a-z0-9_-]{0,63})\/api(\/.*)?$/u;

/**
 * The largest body kept in memory so a refused request can be sent again
 * after a refresh. A larger or unsized body is streamed once and its refusal
 * handed on as it came.
 */
const RETRY_BODY_MAX = 8 * 1024 * 1024;

/** Headers the window's request never carries on to the cloud. */
const DROPPED = new Set([
    "authorization",
    "connection",
    "cookie",
    "happy-remote-authorization",
    "host",
    "origin",
    "proxy-authorization",
    "proxy-connection",
    "referer",
]);

/** The Happy Cloud connection a window path addresses, or `undefined` for any other path. */
export function happyCloudConnectionOf(path: string): string | undefined {
    const connectionId = CLOUD_PATH.exec(path)?.[1];
    return connectionId !== undefined && happyCloudServerNameOf(connectionId) !== undefined
        ? connectionId
        : undefined;
}

/**
 * Sends one window request straight to a Happy Cloud server with the person's
 * access token in `Authorization`. The host Happy Agent is not involved.
 * Without a sign-in it answers the host's own `403 remote_sign_in_required`,
 * so the window offers a sign-in exactly as it does for any team server.
 *
 * A `401` means the server never processed the request, so it is sent once
 * more after main refreshes the sign-in, as the daemon's team-server requests
 * are. That covers a token that expired while its scheduled refresh was late,
 * as after the computer slept. Refused again with a fresh token, the person
 * must sign in again.
 */
export function happyCloudForward(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    connectionId: string,
    remote: Pick<HappyAgentRemoteAuthorization, "credential" | "refresh" | "signInRequire">,
    network: HappyCloudNetwork,
): void {
    const json = (status: number, error: string, code: string): void => {
        response
            .writeHead(status, { "content-type": "application/json", "cache-control": "no-store" })
            .end(JSON.stringify({ error, code }));
    };
    const credential = remote.credential(connectionId);
    if (!credential) {
        json(403, "Sign in to this server to use it.", "remote_sign_in_required");
        return;
    }
    const rest = CLOUD_PATH.exec(url.pathname)?.[2]?.slice(1) ?? "";
    const target = new URL(`${rest}${url.search}`, credential.serverUrl);
    if (target.origin !== new URL(credential.serverUrl).origin) {
        json(400, "Invalid server path.", "invalid_path");
        return;
    }
    const headers: Record<string, string | string[]> = {};
    for (const [name, value] of Object.entries(request.headers))
        if (value !== undefined && !DROPPED.has(name)) headers[name] = value;
    const send = target.protocol === "https:" ? httpsRequest : httpRequest;
    let outgoing: ClientRequest | undefined;
    const canceled = new AbortController();
    let closed = false;
    const close = () => {
        closed = true;
        canceled.abort();
        outgoing?.destroy();
    };
    request.once("aborted", close);
    response.once("close", close);

    const unreachable = (): void => {
        if (response.headersSent) response.destroy();
        else json(502, "This server isn't reachable right now.", "remote_unavailable");
    };
    const answer = (incoming: IncomingMessage): void => {
        response.writeHead(incoming.statusCode ?? 502, incoming.headers);
        void pipeline(incoming, response).catch(() => response.destroy());
    };
    /** Sends the request with `token`; `body` is the kept body, or `undefined` to stream it. */
    const attempt = (
        token: string,
        body: Buffer | undefined,
        refused: (incoming: IncomingMessage) => void,
    ): void => {
        const sent = send(
            target,
            {
                method: request.method,
                headers: { ...headers, authorization: `Bearer ${token}` },
                agent: new HappyCloudAgent(network, target, canceled.signal),
            },
            (incoming) => {
                if (incoming.statusCode === 407) {
                    incoming.resume();
                    network.report("Cloud proxy requires authentication");
                    unreachable();
                } else if (incoming.statusCode === 401) refused(incoming);
                else answer(incoming);
            },
        );
        outgoing = sent;
        sent.on("error", (error: NodeJS.ErrnoException) => {
            if (closed) return;
            // Preserve the worker stack without serializing the request or its headers.
            console.error(error.stack ?? error.message);
            network.report(cloudNetworkFailure(error));
            unreachable();
        });
        if (body === undefined) request.pipe(sent);
        else sent.end(body.length > 0 ? body : undefined);
    };
    const retry = (token: string, body: Buffer) => (incoming: IncomingMessage) => {
        void remote.refresh(connectionId, token).then(
            (fresh) => {
                if (closed) {
                    incoming.destroy();
                    return;
                }
                // The fresh token is for the address this request was bound to, or none.
                if (
                    fresh === undefined ||
                    fresh.serverUrl !== credential.serverUrl ||
                    fresh.accessToken === token
                ) {
                    answer(incoming);
                    return;
                }
                incoming.resume();
                attempt(fresh.accessToken, body, (again) => {
                    remote.signInRequire(
                        connectionId,
                        fresh.accessToken,
                        signInAnswerRead(again.statusCode ?? 0, (name) =>
                            [again.headers[name] ?? ""].flat().at(0),
                        ),
                    );
                    answer(again);
                });
            },
            () => answer(incoming),
        );
    };

    const length = Number(request.headers["content-length"] ?? "0");
    const sized =
        request.headers["transfer-encoding"] === undefined &&
        Number.isSafeInteger(length) &&
        length >= 0 &&
        length <= RETRY_BODY_MAX;
    if (!sized) {
        attempt(credential.accessToken, undefined, answer);
        return;
    }
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.once("end", () => {
        if (closed) return;
        const body = Buffer.concat(chunks);
        attempt(credential.accessToken, body, retry(credential.accessToken, body));
    });
    request.once("error", () => response.destroy());
}
