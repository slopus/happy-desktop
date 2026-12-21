import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomBytes } from "node:crypto";

/** A YouTube video ID: exactly 11 of `[A-Za-z0-9_-]`. */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/u;
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/**
 * A loopback page that holds YouTube's embedded player for the window.
 *
 * YouTube plays an embed only for a page that names itself in a Referer
 * (error 153 otherwise), and the bundled window is a `file:` document, which
 * sends none. Only this page gets an `http:` origin: the window frames
 * `/youtube/<id>?start=<s>`, which frames YouTube's own player and passes the
 * player's messages (its errors) up to the window and the window's down to
 * the player. It answers nothing else, only to its own Host, and is started
 * on the first video, on a port the system picks.
 */
export interface YoutubeEmbedHost {
    /** The page's origin, `http://127.0.0.1:<port>`, starting it on first use. */
    origin(): Promise<string>;
}

function page(origin: string, id: string, start: number | undefined, nonce: string): string {
    const player = new URL(`${PLAYER_ORIGIN}/embed/${id}`);
    player.searchParams.set("rel", "0");
    player.searchParams.set("enablejsapi", "1");
    player.searchParams.set("origin", origin);
    if (start !== undefined) player.searchParams.set("start", String(start));
    return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe src="${player.href.replaceAll("&", "&amp;")}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><script nonce="${nonce}">const player=document.querySelector("iframe");addEventListener("message",(event)=>{if(event.source===parent)player.contentWindow?.postMessage(event.data,${JSON.stringify(PLAYER_ORIGIN)});else if(event.source===player.contentWindow&&event.origin===${JSON.stringify(PLAYER_ORIGIN)})parent.postMessage(event.data,"*");});</script></body></html>`;
}

export function youtubeEmbedHostCreate(): YoutubeEmbedHost {
    let started: Promise<string> | undefined;
    const handle = (origin: string, request: IncomingMessage, response: ServerResponse) => {
        const url = new URL(request.url ?? "/", origin);
        const id = /^\/youtube\/([^/]+)$/u.exec(url.pathname)?.[1];
        const startText = url.searchParams.get("start");
        const start = startText === null ? undefined : Number(startText);
        if (
            request.method !== "GET" ||
            request.headers.host !== new URL(origin).host ||
            id === undefined ||
            !VIDEO_ID.test(id) ||
            (start !== undefined && !(Number.isInteger(start) && start >= 0 && start < 1e7))
        ) {
            response.writeHead(404, { "cache-control": "no-store" }).end();
            return;
        }
        const nonce = randomBytes(16).toString("base64");
        response
            .writeHead(200, {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-src ${PLAYER_ORIGIN}`,
                "referrer-policy": "strict-origin-when-cross-origin",
                "x-content-type-options": "nosniff",
            })
            .end(page(origin, id, start, nonce));
    };
    return {
        origin() {
            started ??= new Promise<string>((resolve, reject) => {
                let origin = "";
                const server = createServer((request, response) =>
                    handle(origin, request, response),
                );
                server.once("error", (error) => {
                    started = undefined;
                    reject(error);
                });
                server.listen({ host: "127.0.0.1", port: 0, exclusive: true }, () => {
                    const address = server.address();
                    if (address === null || typeof address === "string") {
                        reject(new Error("The YouTube page has no port."));
                        return;
                    }
                    origin = `http://127.0.0.1:${String(address.port)}`;
                    server.unref();
                    resolve(origin);
                });
            });
            return started;
        },
    };
}
