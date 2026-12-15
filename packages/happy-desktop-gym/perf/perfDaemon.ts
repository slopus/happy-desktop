import { request } from "node:http";
import { readFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

/** The external perf daemon replaces this file on every successful restart.
 * Never send the credential to a redirected, relative or non-loopback origin. */
export async function perfDaemonRead(scratch = process.env.PERF_SCRATCH) {
    if (!scratch) throw new Error("PERF_SCRATCH is required");
    const manifest = JSON.parse(await readFile(join(scratch, "daemon.json"), "utf8"));
    if (
        typeof manifest?.httpUrl !== "string" ||
        typeof manifest.tokenPath !== "string" ||
        !isAbsolute(manifest.tokenPath) ||
        !Number.isFinite(manifest.readyMs)
    )
        throw new Error("Invalid performance daemon manifest");
    const endpoint = new URL(manifest.httpUrl);
    if (
        endpoint.protocol !== "http:" ||
        endpoint.hostname !== "127.0.0.1" ||
        !endpoint.port ||
        endpoint.origin !== manifest.httpUrl
    )
        throw new Error("Expected a loopback performance daemon");
    const token = (await readFile(manifest.tokenPath, "utf8")).trim();
    if (!token) throw new Error("Empty performance daemon token");
    return {
        endpoint: endpoint.origin,
        host: endpoint.hostname,
        port: Number(endpoint.port),
        token,
    };
}

export async function perfDaemonRequest<T>(
    method: string,
    path: string,
    body?: unknown,
): Promise<T> {
    const { host, port, token } = await perfDaemonRead();
    return new Promise((resolve, reject) => {
        const req = request(
            {
                headers: {
                    authorization: `Bearer ${token}`,
                    ...(body === undefined ? {} : { "content-type": "application/json" }),
                },
                method,
                path,
                host,
                port,
            },
            (res) => {
                let data = "";
                res.setEncoding("utf8");
                res.on("data", (chunk: string) => (data += chunk));
                res.on("end", () => {
                    if ((res.statusCode ?? 500) >= 300)
                        reject(
                            new Error(
                                `${method} ${path} ${String(res.statusCode)} ${data.slice(0, 300)}`,
                            ),
                        );
                    else resolve((data.length === 0 ? undefined : JSON.parse(data)) as T);
                });
            },
        );
        req.on("error", reject);
        if (body !== undefined) req.write(JSON.stringify(body));
        req.end();
    });
}
