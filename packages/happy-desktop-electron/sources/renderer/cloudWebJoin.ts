import {
    happyCloudNetworkFailed,
    happyCloudWebOrigin,
    happyCloudInviteTokenValid,
    type HappyCloudInviteClosedCode,
    type HappyCloudInviteLink,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/*
 * The cloud web app's invitation page, `https://<name>.happybases.com/join#<token>`.
 * The token is the whole invitation: read from the fragment only, taken off
 * the address at once, held in memory, and sent nowhere but this server's own
 * invite preview and accept. Signing in to join is the one exception the
 * server asks for: the token waits in this tab's session storage while the
 * sign-in runs, and is taken back out the moment the page returns.
 */

const JOIN_PATH = "/join";
/** Where the token waits while a sign-in to join runs; this tab only. */
const JOIN_HELD_KEY = "happy-cloud-web-join";
const PREVIEW_PATH = "/v1/invites/preview";
const ACCEPT_PATH = "/v1/invites/accept";
/** Sign in to join: the account's sign-in, which comes back to the invitation. */
const JOIN_SIGN_IN_URL = `/auth/login?join=1&return=${encodeURIComponent(JOIN_PATH)}`;
/** Into the server once joined: the member's own sign-in, usually silent. */
const JOINED_URL = `/auth/login?return=${encodeURIComponent("/")}`;

/** The invitation this page was opened at. */
export interface CloudWebJoinOpened {
    /** The token, or nothing for a `/join` address without a well-formed one. */
    readonly token?: string;
    /** It came back from the sign-in to join: accepting is the next thing. */
    readonly signedInToJoin: boolean;
}

/**
 * The invitation this page was opened at, when its path is `/join`; nothing
 * for any other address. The token is taken off the address, or out of the
 * tab's storage after a sign-in to join, before anything else reads either.
 */
export function cloudWebJoinRead(): CloudWebJoinOpened | undefined {
    if (window.location.pathname !== JOIN_PATH) return undefined;
    const fragment = window.location.hash.slice(1);
    let held: string | null = null;
    try {
        held = window.sessionStorage.getItem(JOIN_HELD_KEY);
        window.sessionStorage.removeItem(JOIN_HELD_KEY);
    } catch {
        held = null;
    }
    window.history.replaceState(null, "", JOIN_PATH);
    if (fragment !== "")
        return happyCloudInviteTokenValid(fragment)
            ? { token: fragment, signedInToJoin: false }
            : { signedInToJoin: false };
    if (held !== null && happyCloudInviteTokenValid(held))
        return { token: held, signedInToJoin: true };
    return { signedInToJoin: false };
}

/** What the invitation says of itself before anyone signs in; never its role. */
export interface CloudWebInvitePreview {
    readonly server: {
        readonly handle: string;
        readonly displayName?: string;
        readonly imageUrl?: string;
    };
    readonly inviter?: { readonly name: string; readonly imageUrl?: string };
    /** The server's own web app, where its invitations are joined. */
    readonly webOrigin?: string;
    /** When it stops working, as an RFC 3339 instant. */
    readonly expiresAt?: string;
}

export type CloudWebJoinSnapshot =
    | { readonly kind: "loading" }
    | {
          readonly kind: "invite";
          readonly preview?: CloudWebInvitePreview;
          readonly signedIn: boolean;
          readonly joining: boolean;
          readonly note?: { readonly text: string; readonly attention?: boolean };
      }
    | { readonly kind: "closed"; readonly code: HappyCloudInviteClosedCode }
    | { readonly kind: "joined" };

export interface CloudWebJoinStore {
    get(): CloudWebJoinSnapshot;
    subscribe(listener: () => void): () => void;
    /** Accept, signed in. */
    join(): void;
    /** Sign in to join: the token waits in this tab while the sign-in runs. */
    signIn(): void;
    /** The app's own form of the invitation, which an installed app opens. */
    readonly appHref?: string;
}

const CLOSED_CODES: readonly HappyCloudInviteClosedCode[] = [
    "invalid",
    "expired",
    "revoked",
    "exhausted",
    "accepted",
];

function closedCode(body: Record<string, unknown>): HappyCloudInviteClosedCode {
    return CLOSED_CODES.find((code) => code === body.code) ?? "invalid";
}

function text(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function record(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

/** A picture the page may show: inline image data, or a web address of this server's or over https. */
function picture(value: unknown): string | undefined {
    const raw = text(value);
    if (raw === undefined) return undefined;
    if (/^data:image\/(?:png|jpeg|webp|gif);base64,/u.test(raw)) return raw;
    try {
        const url = new URL(raw, window.location.origin);
        return url.protocol === "https:" || url.origin === window.location.origin
            ? url.href
            : undefined;
    } catch {
        return undefined;
    }
}

/**
 * The server's web app from the preview's `webUrl`, taken only when it is the
 * one Happy Cloud address of the server the preview names.
 */
function webOriginRead(handle: string, webUrl: unknown): string | undefined {
    const raw = text(webUrl);
    if (raw === undefined) return undefined;
    try {
        const origin = new URL(raw).origin;
        return origin === happyCloudWebOrigin(handle) ? origin : undefined;
    } catch {
        return undefined;
    }
}

function previewRead(body: Record<string, unknown>): CloudWebInvitePreview | undefined {
    const server = record(body.server);
    const handle = text(server?.name);
    if (handle === undefined) return undefined;
    const displayName = text(server?.displayName);
    const imageUrl = picture(server?.image);
    const webOrigin = webOriginRead(handle, server?.webUrl);
    const expiresAt =
        typeof body.expiresAt === "string" && !Number.isNaN(Date.parse(body.expiresAt))
            ? body.expiresAt
            : undefined;
    const inviter = record(body.inviter);
    const inviterName = text(inviter?.name);
    const inviterImage = picture(inviter?.image);
    return {
        server: {
            handle,
            ...(displayName === undefined ? {} : { displayName }),
            ...(imageUrl === undefined ? {} : { imageUrl }),
        },
        ...(webOrigin === undefined ? {} : { webOrigin }),
        ...(expiresAt === undefined ? {} : { expiresAt }),
        ...(inviterName === undefined
            ? {}
            : {
                  inviter: {
                      name: inviterName,
                      ...(inviterImage === undefined ? {} : { imageUrl: inviterImage }),
                  },
              }),
    };
}

export function cloudWebJoinStoreCreate(input: {
    readonly opened: CloudWebJoinOpened;
    readonly fetch: typeof globalThis.fetch;
    /** Whether this page holds a member's session on this server. */
    readonly sessionRead: () => Promise<boolean>;
}): CloudWebJoinStore {
    const listeners = new Set<() => void>();
    const token = input.opened.token;
    let snapshot: CloudWebJoinSnapshot =
        token === undefined ? { kind: "closed", code: "invalid" } : { kind: "loading" };
    let started = false;
    const set = (next: CloudWebJoinSnapshot) => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const invite = (
        patch: Partial<Extract<CloudWebJoinSnapshot, { kind: "invite" }>>,
    ): Extract<CloudWebJoinSnapshot, { kind: "invite" }> => ({
        ...(snapshot.kind === "invite"
            ? snapshot
            : { kind: "invite" as const, signedIn: false, joining: false }),
        ...patch,
    });
    const post = (path: string, credentials: RequestCredentials) =>
        input.fetch(path, {
            method: "POST",
            credentials,
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify({ token }),
        });

    const accept = async () => {
        if (token === undefined || (snapshot.kind === "invite" && snapshot.joining)) return;
        set(invite({ joining: true, note: undefined }));
        let response: Response;
        try {
            response = await post(ACCEPT_PATH, "same-origin");
        } catch {
            set(
                invite({
                    joining: false,
                    note: { text: happyCloudNetworkFailed(), attention: true },
                }),
            );
            return;
        }
        const body = record(await response.json().catch(() => undefined)) ?? {};
        if (response.ok) {
            set({ kind: "joined" });
            window.location.assign(JOINED_URL);
            return;
        }
        if (response.status === 410 || response.status === 400) {
            set({ kind: "closed", code: closedCode(body) });
            return;
        }
        if (response.status === 401) {
            set(
                invite({
                    joining: false,
                    signedIn: false,
                    note: { text: t().desktop.cloudJoin.signInToJoin },
                }),
            );
            return;
        }
        const hint = text(body.emailHint);
        if (response.status === 403 && body.code === "email_mismatch" && hint !== undefined) {
            set(
                invite({
                    joining: false,
                    signedIn: false,
                    note: {
                        text: t().desktop.cloudJoin.invitationForEmail({ email: hint }),
                        attention: true,
                    },
                }),
            );
            return;
        }
        set(
            invite({
                joining: false,
                note: {
                    text:
                        response.status >= 500
                            ? happyCloudNetworkFailed()
                            : t().desktop.cloudJoin.couldNotAccept,
                    attention: true,
                },
            }),
        );
    };

    const start = async () => {
        if (token === undefined) return;
        const [previewed, signedIn] = await Promise.all([
            post(PREVIEW_PATH, "omit").then(
                async (response) => ({
                    status: response.status,
                    body: record(await response.json().catch(() => undefined)) ?? {},
                }),
                () => undefined,
            ),
            input.sessionRead().catch(() => false),
        ]);
        if (previewed?.status === 410 || previewed?.status === 400) {
            set({ kind: "closed", code: closedCode(previewed.body) });
            return;
        }
        const preview = previewed?.status === 200 ? previewRead(previewed.body) : undefined;
        // An invitation to another server is joined on that server's own page.
        if (preview?.webOrigin !== undefined && preview.webOrigin !== window.location.origin) {
            window.location.replace(`${preview.webOrigin}${JOIN_PATH}#${token}`);
            return;
        }
        set({
            kind: "invite",
            signedIn,
            joining: false,
            ...(preview === undefined ? {} : { preview }),
        });
        // Back from signing in to join: the press that started it was the join.
        if (input.opened.signedInToJoin) void accept();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (!started) {
                started = true;
                void start();
            }
            return () => listeners.delete(listener);
        },
        join: () => void accept(),
        signIn() {
            if (token === undefined) return;
            try {
                window.sessionStorage.setItem(JOIN_HELD_KEY, token);
            } catch {
                // Without the tab's storage the invitation is opened from its link again.
            }
            window.location.assign(JOIN_SIGN_IN_URL);
        },
        ...(token === undefined ? {} : { appHref: `happy://cloud/join#${token}` }),
    };
}

/**
 * Opens an invitation met in this web app on its server's own page,
 * `https://<name>.happybases.com/join#<token>`, in a new tab: which server it
 * is to, the preview says. The tab is opened on the press, before the answer,
 * so no popup blocker stands in the way; without an answer it shows this
 * server's own join page, which says what is wrong.
 */
export function cloudWebInviteOpen(
    invite: HappyCloudInviteLink,
    fetch: typeof globalThis.fetch,
): void {
    const here = `${window.location.origin}${JOIN_PATH}`;
    if (invite.kind === "invalid") {
        window.open(here, "_blank", "noopener");
        return;
    }
    const tab = window.open("about:blank", "_blank");
    if (tab === null) return;
    tab.opener = null;
    const token = invite.token;
    void fetch(PREVIEW_PATH, {
        method: "POST",
        credentials: "omit",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({ token }),
    })
        .then(async (response) =>
            response.ok ? previewRead(record(await response.json()) ?? {}) : undefined,
        )
        .catch(() => undefined)
        .then((preview) => {
            const origin = preview?.webOrigin ?? window.location.origin;
            tab.location.href = `${origin}${JOIN_PATH}#${token}`;
        });
}
