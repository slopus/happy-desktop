import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";

/** The longest a listener stays open whatever the window does: well past any sign-in's expiry. */
const LISTEN_MAX_MS = 30 * 60_000;

/** One sign-in callback listener a window opened, as it is told about it. */
export interface CloudSignInLoopbackOpened {
    readonly id: string;
    readonly port: number;
}

/**
 * Loopback listeners that catch a vendor's OAuth redirect for a Happy Cloud
 * subscription sign-in, such as ChatGPT's to `http://127.0.0.1:1455/auth/callback`.
 * The server keeps the sign-in's secrets; the listener only matches the
 * redirect to the `state` the window says the vendor's page carries, answers
 * the browser, and hands the full URL to the window once, which forwards it
 * to the server. Each window has at most one, closed when it is answered,
 * cancelled, replaced, timed out, or the window goes away.
 */
export interface CloudSignInLoopbackHost {
    /** Binds `127.0.0.1` on the first of `ports` that is free; `null` when none is. */
    open(
        owner: number,
        ports: readonly number[],
        path: string,
    ): Promise<CloudSignInLoopbackOpened | null>;
    /**
     * Waits for the redirect carrying `state`; the URL it reached, or `null`
     * once the listener closed without one.
     */
    callback(owner: number, id: string, state: string): Promise<string | null>;
    close(owner: number, id: string): void;
    /** Closes whatever a window that went away left open. */
    ownerClose(owner: number): void;
}

interface Listener {
    readonly id: string;
    readonly owner: number;
    readonly server: Server;
    readonly port: number;
    readonly path: string;
    readonly timer: ReturnType<typeof setTimeout>;
    state: string | undefined;
    waiters: ((url: string | null) => void)[];
    answered: boolean;
}

/** Whether a window asked for ports and a path a vendor's redirect can take. */
export function cloudSignInLoopbackRequestValid(ports: unknown, path: unknown): boolean {
    return (
        Array.isArray(ports) &&
        ports.length > 0 &&
        ports.length <= 4 &&
        ports.every((port) => Number.isInteger(port) && port >= 1024 && port <= 65535) &&
        typeof path === "string" &&
        /^\/[A-Za-z0-9/_-]{0,63}$/u.test(path)
    );
}

function page(title: string, detail: string): string {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width"><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f6f6f4;color:#1c1c1a}@media(prefers-color-scheme:dark){body{background:#1c1c1a;color:#ececea}}main{display:flex;flex-direction:column;gap:6px;max-width:360px;padding:24px;text-align:center}h1{margin:0;font-size:20px;font-weight:600}p{margin:0;opacity:.7}</style></head><body><main><h1>${title}</h1><p>${detail}</p></main></body></html>`;
}

function answer(response: ServerResponse, status: number, html: string): void {
    response
        .writeHead(status, {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
            "referrer-policy": "no-referrer",
            "x-content-type-options": "nosniff",
        })
        .end(html);
}

function listen(server: Server, port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const failed = (): void => {
            server.off("listening", bound);
            resolve(false);
        };
        const bound = (): void => {
            server.off("error", failed);
            resolve(true);
        };
        server.once("error", failed);
        server.once("listening", bound);
        // Loopback only, IPv4 only: the vendor redirects to 127.0.0.1 itself.
        server.listen({ host: "127.0.0.1", port, exclusive: true });
    });
}

export function cloudSignInLoopbackHostCreate(): CloudSignInLoopbackHost {
    const listeners = new Map<string, Listener>();

    const close = (listener: Listener): void => {
        if (!listeners.delete(listener.id)) return;
        clearTimeout(listener.timer);
        listener.server.close();
        listener.server.closeAllConnections();
        for (const waiter of listener.waiters.splice(0)) waiter(null);
    };

    const handle = (listener: Listener, request: IncomingMessage, response: ServerResponse) => {
        const target = request.url ?? "";
        let url: URL;
        try {
            url = new URL(target, `http://127.0.0.1:${listener.port}`);
        } catch {
            answer(response, 400, page("Not found", "This address isn’t part of a sign-in."));
            return;
        }
        if (request.method !== "GET" || url.pathname !== listener.path || !target.startsWith("/")) {
            answer(response, 404, page("Not found", "This address isn’t part of a sign-in."));
            return;
        }
        // Only the redirect of the sign-in the window started; anything else is ignored.
        if (
            listener.answered ||
            listener.state === undefined ||
            url.searchParams.get("state") !== listener.state
        ) {
            answer(
                response,
                400,
                page("This sign-in has ended", "Return to Happy and start signing in again."),
            );
            return;
        }
        listener.answered = true;
        const failed = url.searchParams.has("error");
        answer(
            response,
            200,
            failed
                ? page("Sign-in didn’t finish", "Return to Happy to try again.")
                : page("Signed in — return to Happy", "You can close this tab."),
        );
        const forwarded = `http://127.0.0.1:${listener.port}${target}`;
        for (const waiter of listener.waiters.splice(0)) waiter(forwarded);
        response.once("finish", () => close(listener));
    };

    const ownerClose = (owner: number): void => {
        for (const listener of [...listeners.values()])
            if (listener.owner === owner) close(listener);
    };

    return {
        async open(owner, ports, path) {
            // A window signs in one subscription at a time; a new one replaces the last.
            ownerClose(owner);
            for (const port of ports) {
                const server = createServer();
                if (!(await listen(server, port))) continue;
                const listener: Listener = {
                    id: randomUUID(),
                    owner,
                    server,
                    port,
                    path,
                    timer: setTimeout(() => close(listener), LISTEN_MAX_MS),
                    state: undefined,
                    waiters: [],
                    answered: false,
                };
                server.on("request", (request: IncomingMessage, response: ServerResponse) =>
                    handle(listener, request, response),
                );
                listeners.set(listener.id, listener);
                return { id: listener.id, port };
            }
            return null;
        },
        callback(owner, id, state) {
            const listener = listeners.get(id);
            if (!listener || listener.owner !== owner || listener.answered || state === "")
                return Promise.resolve(null);
            listener.state = state;
            return new Promise((resolve) => listener.waiters.push(resolve));
        },
        close(owner, id) {
            const listener = listeners.get(id);
            if (listener?.owner === owner) close(listener);
        },
        ownerClose,
    };
}
