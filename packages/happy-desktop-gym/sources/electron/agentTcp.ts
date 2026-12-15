import { request as httpRequest, type RequestOptions, type IncomingMessage } from "node:http";
import { connect as tcpConnect } from "node:net";

/** This module is resolved only by the private gym build, only as the
 * daemon client's dialer. Reject any location other than this run's agent. */
function target(endpoint: string | undefined) {
    if (!endpoint || endpoint !== process.env.HAPPY_DESKTOP_GYM_AGENT_ENDPOINT)
        throw new Error("Unrecognized gym Agent endpoint");
    const url = new URL(endpoint);
    if (
        url.protocol !== "http:" ||
        url.hostname !== "127.0.0.1" ||
        !url.port ||
        url.origin !== endpoint
    )
        throw new Error("Expected a loopback gym Agent");
    return { host: url.hostname, port: Number(url.port) };
}

export function request(options: RequestOptions, onResponse?: (incoming: IncomingMessage) => void) {
    const { socketPath, ...rest } = options;
    return httpRequest({ ...rest, ...target(socketPath) }, onResponse);
}

export function connect(endpoint: string) {
    return tcpConnect(target(endpoint));
}
