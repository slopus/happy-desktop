import { randomBytes } from "node:crypto";
import { HAPPY_CLOUD_API_URL } from "../shared/happyCloud.js";

/**
 * Happy Cloud's account API as the shell meets it, for tests: account
 * sessions, the servers an account belongs to, their tokens, and invitations
 * previewed and accepted by token. It answers requests in memory, as a
 * `fetch` the shell is given in place of the network, because the account
 * API's address is fixed in the shell.
 *
 * Invitations behave as the cluster's do. A preview needs no session. An
 * accept needs the account's session, checks an email invitation's address
 * before anything else, and is idempotent for an account already on the
 * server while the invitation is still pending. An invitation that is no
 * longer pending answers `410` with why, to whoever asks.
 */
export interface FakeHappyCloudAccount {
    /** Give this to the shell as its `fetch`. */
    readonly fetch: typeof globalThis.fetch;
    /** Every request received, oldest first. */
    readonly requests: readonly FakeHappyCloudAccountRequest[];
    /** Opens a session for the account with this verified address; answers its access token. */
    sessionOpen(email: string): string;
    /** Ends a session: its token is refused from then on. */
    sessionEnd(accessToken: string): void;
    serverAdd(server: FakeHappyCloudAccountServer): void;
    /** Puts the account with this address on a server, as an invitation accepted elsewhere would. */
    memberAdd(serverId: string, email: string): void;
    inviteAdd(invite: FakeHappyCloudAccountInvite): void;
    /**
     * The address of the account a server's access token was issued to, or
     * nothing for a token this API never issued. A server token belongs to
     * one member: this is how a test tells whose sign-in the app holds.
     */
    serverTokenAccount(accessToken: string): string | undefined;
    inviteRevoke(token: string): void;
    /** Makes every request fail as an unreachable network does, until set back. */
    offline: boolean;
    /** Makes every request answer `500`, until set back. */
    failing: boolean;
    /**
     * The onboarding chat is on: an account may create a server with a
     * temporary name and chat. The chat asks one question, takes one answer,
     * and completes under `chatName`.
     */
    onboardingChat: boolean;
    /** The real name a completed chat gives its server. */
    chatName: string;
    /**
     * How many answers next are taken, or found taken already, and then
     * answered `503`, as a server failing after its commit does.
     */
    chatAnswerFailAfterTaking: number;
    /** User items leave out `reply_to`, as the API did before it named it. */
    chatReplyToHidden: boolean;
    /**
     * What the chat's agent says and asks, one turn per answer; after the
     * last it says it is done and the chat can be completed. By default one
     * turn, asking for the team's name.
     */
    chatTurns: readonly FakeHappyCloudAccountChatTurn[];
    /**
     * How long the agent works on an answer before it speaks, in
     * milliseconds. Above 0 the agent works in the background, and a read
     * that asks to wait does, until the chat changes or its wait is up.
     */
    chatReplyDelayMs: number;
}

/** One turn of the fake onboarding chat: what the agent says, and the answer it asks for. */
export interface FakeHappyCloudAccountChatTurn {
    readonly text: string;
    readonly input:
        | { readonly kind: "text"; readonly placeholder?: string }
        | {
              readonly kind: "options";
              readonly options: readonly { readonly id: string; readonly label: string }[];
              /** An answer may be typed instead of tapped. */
              readonly text?: { readonly placeholder?: string };
          };
}

export interface FakeHappyCloudAccountRequest {
    readonly method: string;
    /** The whole address asked for, query included. */
    readonly url: string;
    readonly path: string;
    readonly authorization?: string;
    readonly credentials?: RequestCredentials;
    /** The body as sent. */
    readonly body?: string;
}

export interface FakeHappyCloudAccountServer {
    readonly id: string;
    readonly name: string;
    readonly displayName?: string;
    /** The server's picture, as the invitation carries it inline. */
    readonly image?: string;
}

export interface FakeHappyCloudAccountInvite {
    readonly token: string;
    readonly serverId: string;
    readonly roleName: string;
    readonly inviter?: { readonly name?: string; readonly image?: string };
    /** Defaults to a week from now. */
    readonly expiresAt?: string;
    /** An email invitation: only the account with this address may accept it, once. */
    readonly email?: string;
    /** A link invitation: how many new members it admits. Unlimited when absent. */
    readonly uses?: number;
}

type InviteStatus = "pending" | "expired" | "revoked" | "exhausted" | "accepted";

const SENTENCES: Record<Exclude<InviteStatus, "pending"> | "invalid", string> = {
    invalid: "This invitation link isn't valid.",
    expired: "This invitation has expired. Ask for a new one.",
    revoked: "This invitation was revoked.",
    exhausted: "This invitation has been used as many times as it allows.",
    accepted: "This invitation has already been accepted.",
};

export function fakeHappyCloudAccountCreate(): FakeHappyCloudAccount {
    const origin = new URL(HAPPY_CLOUD_API_URL).origin;
    const requests: FakeHappyCloudAccountRequest[] = [];
    /** Access token to the account's verified address. */
    const sessions = new Map<string, string>();
    const servers = new Map<string, FakeHappyCloudAccountServer>();
    /** Server ID to its members' addresses. */
    const members = new Map<string, Set<string>>();
    const invites = new Map<
        string,
        { readonly invite: FakeHappyCloudAccountInvite; status: InviteStatus; used: number }
    >();

    /** The server each create's idempotency key made, by its creator and the key. */
    const keyed = new Map<string, string>();
    /** Each open or completed onboarding chat, by its server's ID. */
    const chats = new Map<
        string,
        {
            creator: string;
            items: {
                id: string;
                role: "agent" | "user";
                text: string;
                option_id: string | null;
                reply_to: string | null;
                created_at: string;
            }[];
            answered: Map<string, number>;
            status: "working" | "waiting" | "completable" | "completed";
            /** The turn the agent is on. */
            turn: number;
        }
    >();
    /** An item as the API sends it: without `reply_to` while it is hidden. */
    const itemView = <T extends { readonly reply_to: string | null }>(item: T) => {
        if (!fake.chatReplyToHidden) return item;
        const { reply_to: _replyTo, ...rest } = item;
        return rest;
    };
    /** A chat's read, the items after `after`. */
    const chatRead = (serverId: string, after: string | null) => {
        const chat = chats.get(serverId)!;
        const server = servers.get(serverId)!;
        const from = after === null ? 0 : Number(after);
        const asking = chat.status === "waiting";
        const input = fake.chatTurns[chat.turn]?.input;
        return {
            status: chat.status,
            items: chat.items.slice(Number.isFinite(from) ? from : 0).map((item) => itemView(item)),
            input: asking && input ? input : { kind: "none" },
            awaiting: asking ? chat.items[chat.items.length - 1]!.id : null,
            // Text is open while what the agent asks takes typed words.
            text_open:
                asking &&
                (input?.kind === "text" || (input?.kind === "options" && input.text !== undefined)),
            server: serverView(server),
            cursor: String(chat.items.length),
        };
    };

    /** A server's access token to the address of the account it was issued to. */
    const serverTokens = new Map<string, string>();

    const membersOf = (serverId: string): Set<string> => {
        const existing = members.get(serverId);
        if (existing) return existing;
        const created = new Set<string>();
        members.set(serverId, created);
        return created;
    };
    const serverView = (server: FakeHappyCloudAccountServer) => ({
        id: server.id,
        name: server.name,
        displayName: server.displayName ?? null,
        image: null,
        onboarding_chat_open: (chats.get(server.id)?.status ?? "completed") !== "completed",
    });
    /** The address with all but its first letter and its domain hidden. */
    const emailMask = (email: string): string => {
        const [local = "", domain = ""] = email.split("@");
        return `${local.slice(0, 1)}•••@${domain}`;
    };
    const closed = (code: keyof typeof SENTENCES): Response =>
        Response.json({ code, error: SENTENCES[code] }, { status: 410 });
    /** The invitation a token names, with its expiry applied; nothing for an unknown token. */
    const inviteRead = (token: unknown) => {
        const entry = typeof token === "string" ? invites.get(token) : undefined;
        if (!entry) return undefined;
        if (
            entry.status === "pending" &&
            entry.invite.expiresAt !== undefined &&
            Date.parse(entry.invite.expiresAt) <= Date.now()
        )
            entry.status = "expired";
        return entry;
    };

    const answer = (request: FakeHappyCloudAccountRequest): Response => {
        const { method, path } = request;
        let body: Record<string, unknown> = {};
        try {
            body = request.body ? (JSON.parse(request.body) as Record<string, unknown>) : {};
        } catch {
            // A body that is not JSON carries nothing this API reads.
        }
        if (method === "POST" && path === "/revoke") return new Response("", { status: 200 });
        if (method === "POST" && path === "/v1/invites/preview") {
            const entry = inviteRead(body.token);
            if (!entry) return closed("invalid");
            if (entry.status !== "pending") return closed(entry.status);
            const server = servers.get(entry.invite.serverId);
            if (!server) return closed("invalid");
            const { inviter } = entry.invite;
            return Response.json({
                server: {
                    name: server.name,
                    displayName: server.displayName ?? null,
                    image: server.image ?? null,
                },
                inviter: inviter
                    ? { name: inviter.name ?? null, image: inviter.image ?? null }
                    : null,
                roleName: entry.invite.roleName,
                expiresAt:
                    entry.invite.expiresAt ??
                    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            });
        }
        // Everything below is the account's own.
        const bearer = /^Bearer (.+)$/u.exec(request.authorization ?? "")?.[1];
        const email = bearer === undefined ? undefined : sessions.get(bearer);
        if (email === undefined)
            return Response.json(
                { code: "unauthorized", error: "Sign in to continue." },
                { status: 401 },
            );
        if (method === "POST" && path === "/v1/invites/accept") {
            const entry = inviteRead(body.token);
            if (!entry) return closed("invalid");
            if (entry.status !== "pending") return closed(entry.status);
            const server = servers.get(entry.invite.serverId);
            if (!server) return closed("invalid");
            // The address is checked before membership: a member signed in
            // with another address is still told to use the invited one.
            if (entry.invite.email !== undefined && entry.invite.email !== email)
                return Response.json(
                    {
                        code: "email_mismatch",
                        error: "This invitation was sent to another email address.",
                        emailHint: emailMask(entry.invite.email),
                    },
                    { status: 403 },
                );
            const serverMembers = membersOf(server.id);
            const joining = !serverMembers.has(email);
            serverMembers.add(email);
            if (entry.invite.email !== undefined) entry.status = "accepted";
            else if (joining) {
                entry.used += 1;
                if (entry.invite.uses !== undefined && entry.used >= entry.invite.uses)
                    entry.status = "exhausted";
            }
            return Response.json({ server: serverView(server) });
        }
        if (method === "GET" && path === "/v1/servers")
            return Response.json({
                onboarding_chat: fake.onboardingChat,
                servers: [...servers.values()]
                    .filter((server) => membersOf(server.id).has(email))
                    .map(serverView),
            });
        if (method === "POST" && path === "/v1/servers" && body.onboarding_chat === true) {
            const key = body.idempotency_key;
            if (typeof key !== "string" || !/^[\w-]{16,128}$/u.test(key))
                return Response.json({ code: "invalid", error: "invalid" }, { status: 400 });
            // The same key again: the server it made, while the caller is its member.
            const made = keyed.get(`${email}\n${key}`);
            if (made !== undefined && membersOf(made).has(email))
                return Response.json({ server: serverView(servers.get(made)!) });
            if (!fake.onboardingChat)
                return Response.json({ error: "unavailable" }, { status: 409 });
            const id = `chat-${String(chats.size + 1)}`;
            keyed.set(`${email}\n${key}`, id);
            const server = { id, name: `new-${"a".repeat(25)}${String(chats.size + 2)}` };
            servers.set(id, server);
            membersOf(id).add(email);
            chats.set(id, {
                creator: email,
                items: [],
                answered: new Map(),
                status: "working",
                turn: 0,
            });
            return Response.json({ server: serverView(server) }, { status: 201 });
        }
        const chatPath = /^\/v1\/servers\/([^/]+)\/onboarding-chat(\/messages|\/complete)?$/u.exec(
            path,
        );
        if (chatPath) {
            const serverId = decodeURIComponent(chatPath[1] ?? "");
            const chat = chats.get(serverId);
            if (!chat || chat.creator !== email)
                return Response.json({ error: "not_found" }, { status: 404 });
            const at = new Date(0).toISOString();
            if (method === "GET" && chatPath[2] === undefined) {
                // The first read starts the chat: the agent speaks first.
                if (chat.items.length === 0) {
                    chat.items.push({
                        id: `${serverId}-1`,
                        role: "agent",
                        text: fake.chatTurns[0]?.text ?? "What's your team called?",
                        option_id: null,
                        reply_to: null,
                        created_at: at,
                    });
                    chat.status = "waiting";
                }
                return Response.json(
                    chatRead(serverId, new URL(request.url).searchParams.get("after")),
                );
            }
            if (method === "POST" && chatPath[2] === "/messages") {
                const replyTo = typeof body.reply_to === "string" ? body.reply_to : "";
                const after = typeof body.after === "string" ? body.after : null;
                const done = chat.answered.get(replyTo);
                if (done !== undefined && fake.chatAnswerFailAfterTaking > 0) {
                    fake.chatAnswerFailAfterTaking -= 1;
                    return Response.json({ error: "internal" }, { status: 503 });
                }
                if (done !== undefined)
                    return Response.json({
                        ...chatRead(serverId, after),
                        answer: {
                            reply_to: replyTo,
                            outcome: "accepted",
                            item: itemView(chat.items[done]!),
                        },
                    });
                if (!chat.items.some((item) => item.id === replyTo))
                    return Response.json({ error: "unknown_message" }, { status: 404 });
                if (chat.status !== "waiting" || chat.items[chat.items.length - 1]!.id !== replyTo)
                    return Response.json({
                        ...chatRead(serverId, after),
                        answer: { reply_to: replyTo, outcome: "superseded" },
                    });
                const optionId = typeof body.option_id === "string" ? body.option_id : null;
                if (typeof body.text !== "string" && optionId === null)
                    return Response.json({ error: "invalid_answer" }, { status: 422 });
                const asked = fake.chatTurns[chat.turn]?.input;
                const picked =
                    asked?.kind === "options"
                        ? asked.options.find((option) => option.id === optionId)?.label
                        : undefined;
                const taken = chat.items.length;
                chat.answered.set(replyTo, taken);
                chat.items.push({
                    id: `${serverId}-${String(chat.items.length + 1)}`,
                    role: "user",
                    text: typeof body.text === "string" ? body.text : (picked ?? String(optionId)),
                    option_id: optionId,
                    reply_to: replyTo,
                    created_at: at,
                });
                const reply = () => {
                    const next = fake.chatTurns[chat.turn + 1];
                    chat.items.push({
                        id: `${serverId}-${String(chat.items.length + 1)}`,
                        role: "agent",
                        text: next?.text ?? "All set. Press Complete.",
                        option_id: null,
                        reply_to: null,
                        created_at: at,
                    });
                    chat.turn += 1;
                    chat.status = next ? "waiting" : "completable";
                };
                if (fake.chatReplyDelayMs > 0) {
                    chat.status = "working";
                    setTimeout(reply, fake.chatReplyDelayMs);
                } else reply();
                if (fake.chatAnswerFailAfterTaking > 0) {
                    fake.chatAnswerFailAfterTaking -= 1;
                    return Response.json({ error: "internal" }, { status: 503 });
                }
                return Response.json({
                    ...chatRead(serverId, after),
                    answer: {
                        reply_to: replyTo,
                        outcome: "accepted",
                        item: itemView(chat.items[taken]!),
                    },
                });
            }
            if (method === "POST" && chatPath[2] === "/complete") {
                if (chat.status !== "completable" && chat.status !== "completed")
                    return Response.json({ error: "not_completable" }, { status: 409 });
                chat.status = "completed";
                const renamed = { ...servers.get(serverId)!, name: fake.chatName };
                servers.set(serverId, renamed);
                return Response.json({ server: serverView(renamed) });
            }
        }
        const token = /^\/v1\/servers\/([^/]+)\/token$/u.exec(path);
        if (method === "POST" && token) {
            const serverId = decodeURIComponent(token[1] ?? "");
            if (!servers.has(serverId) || !membersOf(serverId).has(email))
                return Response.json(
                    { code: "not_found", error: "No such server." },
                    { status: 404 },
                );
            // A token of its own for every issue, to the account that asked.
            const issue = String(serverTokens.size + 1);
            const accessToken = `server-access-${serverId}-${issue}`;
            serverTokens.set(accessToken, email);
            return Response.json({
                access_token: accessToken,
                refresh_token: `server-refresh-${serverId}-${issue}`,
                expires_in: 900,
            });
        }
        return Response.json({ code: "not_found", error: "Not found." }, { status: 404 });
    };

    /**
     * While the agent works in the background, a read that asks to wait for
     * news does: until the chat has more than the reader has seen, or its
     * status changes, or its wait is up.
     */
    const chatChangeWait = async (request: FakeHappyCloudAccountRequest) => {
        if (fake.chatReplyDelayMs <= 0 || request.method !== "GET") return;
        const match = /^\/v1\/servers\/([^/]+)\/onboarding-chat$/u.exec(request.path);
        const chat = match ? chats.get(decodeURIComponent(match[1] ?? "")) : undefined;
        const query = new URL(request.url).searchParams;
        const wait = Number(query.get("wait") ?? 0);
        if (!chat || !(wait > 0)) return;
        const seen = Number(query.get("after") ?? 0);
        const status = chat.status;
        const until = Date.now() + wait * 1000;
        while (Date.now() < until && chat.items.length <= seen && chat.status === status)
            await new Promise((resolve) => setTimeout(resolve, 50));
    };

    const fake: FakeHappyCloudAccount = {
        requests,
        offline: false,
        failing: false,
        onboardingChat: false,
        chatName: "acme",
        chatAnswerFailAfterTaking: 0,
        chatReplyToHidden: false,
        chatTurns: [
            {
                text: "What's your team called?",
                input: { kind: "text", placeholder: "Your team's name" },
            },
        ],
        chatReplyDelayMs: 0,
        fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = new URL(input instanceof Request ? input.url : input.toString());
            if (url.origin !== origin)
                throw new TypeError(`The fake account API was asked for ${url.origin}.`);
            const headers = new Headers(init?.headers);
            const authorization = headers.get("authorization");
            const request: FakeHappyCloudAccountRequest = {
                method: init?.method ?? "GET",
                url: url.href,
                path: url.pathname,
                ...(authorization === null ? {} : { authorization }),
                ...(init?.credentials === undefined ? {} : { credentials: init.credentials }),
                ...(typeof init?.body === "string" ? { body: init.body } : {}),
            };
            requests.push(request);
            if (fake.offline) throw new TypeError("fetch failed");
            await chatChangeWait(request);
            if (fake.failing)
                return Response.json({ code: "internal", error: "Try again." }, { status: 500 });
            return answer(request);
        }) as typeof globalThis.fetch,
        sessionOpen(email) {
            const accessToken = `account-${randomBytes(12).toString("base64url")}`;
            sessions.set(accessToken, email);
            return accessToken;
        },
        sessionEnd(accessToken) {
            sessions.delete(accessToken);
        },
        serverAdd(server) {
            servers.set(server.id, server);
        },
        memberAdd(serverId, email) {
            membersOf(serverId).add(email);
        },
        inviteAdd(invite) {
            invites.set(invite.token, { invite, status: "pending", used: 0 });
        },
        serverTokenAccount: (accessToken) => serverTokens.get(accessToken),
        inviteRevoke(token) {
            const entry = invites.get(token);
            if (entry) entry.status = "revoked";
        },
    };
    return fake;
}
