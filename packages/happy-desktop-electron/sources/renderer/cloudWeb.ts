import {
    happyCloudNetworkFailed,
    happyCloudWebPathParse,
    type HappyCloudWebLinkTarget,
} from "happy-desktop-state";
import { CLOUD_WEB_PICKER_URL, cloudWebLogoutNext } from "./cloudWebLogout";
import { cloudWebOrigins } from "./cloudWebOrigins";
import { cloudWebLocked, cloudWebRefreshCreate, cloudWebStorageErase } from "./cloudWebRefresh";
import { t } from "happy-desktop-i18n";

export { CLOUD_WEB_PICKER_URL };

declare const __HAPPY_CLOUD_WEB__: boolean;

/**
 * Whether this renderer was built as the cloud web app (`HAPPY_TARGET=cloud-web`):
 * served at `https://<name>.happybases.com/` as one Happy Cloud server's
 * client, with no Electron shell and no local Happy Agent. Its API is the
 * page's own origin, and its session is the edge's cookies, which script
 * never sees.
 */
export const cloudWeb: boolean = typeof __HAPPY_CLOUD_WEB__ !== "undefined" && __HAPPY_CLOUD_WEB__;

const LOGIN_PATH = "/auth/login";
const REFRESH_PATH = "/auth/refresh";
const SESSION_PATH = "/auth/session";
const LOGOUT_PATH = "/auth/logout";
const PASSWORD_PATH = "/auth/password";

/**
 * The link this page was opened at, when it was a link to something on this
 * server, `https://<name>.happybases.com/artifacts/<id>` and the like: taken
 * off the address once, before the window's router reads it, and opened in
 * the window like any Happy link.
 */
let linkOpened: (HappyCloudWebLinkTarget & { readonly path: string }) | undefined;

/**
 * The link this page was opened at, when its path is a Happy link on the
 * server `serverName`; nothing for any other address. The address is left
 * as it is.
 */
export function cloudWebLinkRead(serverName: string): HappyCloudWebLinkTarget | undefined {
    const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    return happyCloudWebPathParse(serverName, path);
}

/**
 * Takes `target`, the link this page was opened at, off the address before
 * the window's router reads it, leaving the app's root, where the router
 * starts; the window opens it like any Happy link.
 */
export function cloudWebLinkTake(target: HappyCloudWebLinkTarget): void {
    linkOpened = {
        ...target,
        path: `${window.location.pathname}${window.location.search}${window.location.hash}`,
    };
    window.history.replaceState(window.history.state, "", "/");
}

/** Puts the link this page was opened at back on the address, for a page that shows it. */
export function cloudWebLinkRestore(): void {
    if (linkOpened === undefined) return;
    window.history.replaceState(window.history.state, "", linkOpened.path);
}

/** Sends the page to sign in, coming back to where it is now, or to the link it was opened at. */
export function cloudWebSignIn(): void {
    const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    // Signed out before the window went anywhere, the link is still where it is going.
    const back = linkOpened !== undefined && here === "/" ? linkOpened.path : here;
    window.location.assign(`${LOGIN_PATH}?return=${encodeURIComponent(back)}`);
}

/**
 * Signs in to a test account at the edge, which takes only accounts an
 * operator created. Resolves with the refusal to show, or reloads the page
 * into its new session.
 */
export async function cloudWebPasswordSignIn(
    login: string,
    password: string,
): Promise<string | undefined> {
    let response: Response;
    try {
        response = await originalFetch(PASSWORD_PATH, {
            method: "POST",
            credentials: "same-origin",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify({ login, password }),
        });
    } catch {
        return happyCloudNetworkFailed();
    }
    if (response.ok) {
        window.location.reload();
        return undefined;
    }
    const body = (await response.json().catch(() => undefined)) as
        | { readonly error?: unknown }
        | undefined;
    return typeof body?.error === "string" ? body.error : t().desktop.cloud.signInFailed;
}

/**
 * Signs out at the edge, then ends the sign-in at the accounts service when
 * the edge names its page, which returns to the server picker.
 */
export async function cloudWebSignOut(): Promise<void> {
    const response = await originalFetch(LOGOUT_PATH, {
        method: "POST",
        credentials: "same-origin",
        headers: { accept: "application/json" },
    }).catch(() => undefined);
    window.location.assign(await cloudWebLogoutNext(response, cloudWebOrigins.accountsOrigin));
}

/**
 * Back from a page Stripe hosts: Stripe returns to the server's address with
 * `?payments=setup|top-up|plan|portal` (and `&result=` for all but the last). The
 * marks leave the address, the page opens on Settings › Payments, and the
 * server is asked to read Stripe again; what changed arrives as
 * `payments.updated`.
 */
export function cloudWebPaymentsReturn(): void {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("payments")) return;
    url.searchParams.delete("payments");
    url.searchParams.delete("result");
    url.hash = "#/settings/payments";
    window.history.replaceState(window.history.state, "", url);
    void fetch("/v0/payments/sync", {
        method: "POST",
        credentials: "same-origin",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: "{}",
    }).catch(() => undefined);
}

/** Whether the edge itself answered, rather than a fault or a network on the way to it. */
function edgeAnswered(response: Response): boolean {
    return response.status < 500 && response.status !== 408 && response.status !== 429;
}

/**
 * Whether the edge holds a session for this page; never a token. Nothing when the edge could not
 * be asked: a signed-out page erases everything it stored, so only the edge's own word counts.
 */
export async function cloudWebSessionRead(): Promise<boolean | undefined> {
    try {
        const response = await originalFetch(SESSION_PATH, {
            credentials: "same-origin",
            headers: { accept: "application/json" },
            signal: AbortSignal.timeout(5_000),
        });
        if (!edgeAnswered(response)) return undefined;
        if (!response.ok) return false;
        // A sign-in page some network puts in the way is no JSON.
        const body = (await response.json()) as { readonly signedIn?: unknown } | null;
        return body?.signedIn === true;
    } catch {
        return undefined;
    }
}

const originalFetch: typeof globalThis.fetch = globalThis.fetch.bind(globalThis);

/** The page's own fetch, before the session's handling wraps it: for calls that need no sign-in. */
export const cloudWebFetch: typeof globalThis.fetch = originalFetch;

/**
 * What this server's health tells anyone, without a sign-in: the instance an
 * instance link, `happy://<instanceId>/…`, names, and the server's display
 * name and picture. Each is there only when the server says it.
 */
export interface CloudWebHealth {
    readonly instanceId?: string;
    readonly name?: string;
    readonly imageUrl?: string;
}

/** Reads this server's public health; nothing when it does not answer. */
export async function cloudWebHealthRead(): Promise<CloudWebHealth | undefined> {
    const response = await originalFetch("/v0/health", {
        credentials: "same-origin",
        headers: { accept: "application/json" },
    }).catch(() => undefined);
    if (!response?.ok) return undefined;
    const body = (await response.json().catch(() => undefined)) as
        | { readonly instanceId?: unknown; readonly name?: unknown; readonly image?: unknown }
        | undefined;
    const text = (value: unknown) =>
        typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
    const instanceId = text(body?.instanceId);
    const name = text(body?.name);
    const imageUrl = pictureUrl(text(body?.image));
    return {
        ...(instanceId === undefined ? {} : { instanceId }),
        ...(name === undefined ? {} : { name }),
        ...(imageUrl === undefined ? {} : { imageUrl }),
    };
}

/** A picture's address, resolved against this page, when it is a web address at all. */
function pictureUrl(value: string | undefined): string | undefined {
    if (value === undefined) return undefined;
    try {
        const url = new URL(value, window.location.origin);
        return url.protocol === "https:" || url.origin === window.location.origin
            ? url.href
            : undefined;
    } catch {
        return undefined;
    }
}

const refresh = cloudWebRefreshCreate({
    post: () =>
        originalFetch(REFRESH_PATH, {
            method: "POST",
            credentials: "same-origin",
            // Longer than a read: a refresh given up on may still have spent its token.
            signal: AbortSignal.timeout(60_000),
        }).then((response) => {
            if (!edgeAnswered(response))
                throw new TypeError(`The session refresh answered ${String(response.status)}.`);
            return response.ok;
        }),
    locked: cloudWebLocked,
    storage: globalThis.localStorage,
    now: () => Date.now(),
});

let sessionEnded = false;
/** When a session ended: before the window started (no sign-in at all), or during work. */
export type CloudWebSessionEnd = "start" | "work";

const sessionEndListeners = new Set<(when: CloudWebSessionEnd) => void>();

/** Whether this page's session ended; it then shows only the way to sign in. */
export function cloudWebSessionEnded(): boolean {
    return sessionEnded;
}

/** Calls `listener` once when this page's session ends. */
export function cloudWebSessionEndSubscribe(
    listener: (when: CloudWebSessionEnd) => void,
): () => void {
    sessionEndListeners.add(listener);
    return () => sessionEndListeners.delete(listener);
}

/**
 * Ends this page's session: everything the origin stored for this server is
 * erased, and the page shows nothing but a Sign in button.
 */
export function cloudWebSessionEnd(when: CloudWebSessionEnd = "work"): void {
    if (sessionEnded) return;
    sessionEnded = true;
    void cloudWebStorageErase();
    for (const listener of sessionEndListeners) listener(when);
}

function sameOriginApi(input: RequestInfo | URL): boolean {
    const raw = input instanceof Request ? input.url : input.toString();
    const url = new URL(raw, window.location.href);
    return url.origin === window.location.origin && url.pathname.startsWith("/v0/");
}

/**
 * A request to the page's own `/v0/*` refused with 401 refreshes the edge's
 * cookies once and is sent again; refused again, the session has ended. A
 * refresh the edge never answered ends nothing: the request fails as any other
 * on a bad network does, and its sender asks again. Every other request goes
 * out untouched.
 */
if (cloudWeb)
    globalThis.fetch = async (input, init) => {
        if (!sameOriginApi(input)) return originalFetch(input, init);
        // Once the session ended nothing is sent: a refused request would only
        // spend another refresh on cookies the edge already gave up.
        if (sessionEnded) return new Response(null, { status: 401 });
        // A Request body can be read once, so the retry sends a copy.
        const retry = input instanceof Request ? input.clone() : input;
        const response = await originalFetch(input, init);
        if (response.status !== 401) return response;
        if (!(await refresh(Date.now()))) {
            cloudWebSessionEnd();
            return response;
        }
        const again = await originalFetch(retry, init);
        if (again.status === 401) cloudWebSessionEnd();
        return again;
    };
