/*
 * Happy Cloud's connect flow, ported branch for branch from the Lean model, the
 * source of truth: `packages/happy-cloud-flow/CloudFlow/Model.lean` in the `happy`
 * repository. `happyCloudFlow.test.ts` replays the model's vectors against it.
 */

/** One `GET /v1/servers` answer; `account` is the client's, carried along and never read. */
export interface HappyCloudFlowHome {
    readonly waitlist: boolean;
    readonly servers: readonly string[];
    /** The onboarding chat is on: an account with no server makes a temporary one and chats. */
    readonly chat?: boolean;
    /** The servers, by name, whose onboarding chat is still open. */
    readonly chats?: readonly string[];
    readonly account?: { readonly email: string; readonly name?: string };
}

export type HappyCloudFlowProblem = "taken" | "refused" | "failed";

/** A server's screen; `home` is undefined for a kept waitlisted server opened on its own. */
type AtServer = { readonly home: HappyCloudFlowHome | undefined; readonly server: string };

export type HappyCloudFlowScreen =
    | { readonly kind: "closed" | "signedOut" }
    | { readonly kind: "loadFailed"; readonly retryChat?: HappyCloudFlowHome }
    | { readonly kind: "loading"; readonly ticket: number }
    | {
          readonly kind: "list";
          readonly home: HappyCloudFlowHome;
          readonly reload: number | undefined;
      }
    | {
          readonly kind: "naming";
          readonly home: HappyCloudFlowHome;
          readonly problem: HappyCloudFlowProblem | undefined;
      }
    | {
          readonly kind: "creating";
          readonly home: HappyCloudFlowHome;
          readonly name: string;
          readonly ticket: number;
      }
    | { readonly kind: "creatingChat"; readonly home: HappyCloudFlowHome; readonly ticket: number }
    /** A server's onboarding chat, open until it is completed under the server's real name. */
    | { readonly kind: "chatting"; readonly home: HappyCloudFlowHome; readonly server: string }
    | (AtServer & { readonly kind: "connecting" | "entering" | "keeping"; readonly ticket: number })
    | (AtServer & { readonly kind: "failed" | "banned" })
    | (AtServer & { readonly kind: "reserved"; readonly asking: number | undefined })
    | { readonly kind: "entered"; readonly server: string };

export type HappyCloudFlowResult =
    | { readonly type: "home"; readonly home: HappyCloudFlowHome }
    | { readonly type: "chatUnconfirmed" }
    | { readonly type: "created"; readonly server: string }
    | { readonly type: "rejected"; readonly problem: HappyCloudFlowProblem }
    | {
          readonly type: "admitted";
          readonly access: "active" | "waitlisted" | "banned";
          readonly pass: string;
      }
    | { readonly type: "ready" | "failed" | "expired" };

export type HappyCloudFlowEvent =
    | { readonly type: "opened"; readonly account: boolean }
    | { readonly type: "openedKept" | "serverTapped"; readonly server: string }
    | { readonly type: "submitted"; readonly name: string }
    /** The chat was completed: `server` is the server's real name, which it is connected by. */
    | { readonly type: "chatCompleted"; readonly server: string }
    | { readonly type: "answer"; readonly ticket: number; readonly result: HappyCloudFlowResult }
    | {
          readonly type:
              | "dismissed"
              | "signedIn"
              | "back"
              | "retry"
              | "createTapped"
              | "anotherAccount"
              | "sessionEnded"
              | "tick";
      };

export type HappyCloudFlowEffect =
    | { readonly type: "load"; readonly ticket: number }
    | { readonly type: "create"; readonly name: string; readonly ticket: number }
    /** A server with a temporary name whose onboarding chat is open. */
    | { readonly type: "createChat"; readonly ticket: number }
    | { readonly type: "ask"; readonly server: string; readonly ticket: number }
    | {
          readonly type: "enter" | "keep";
          readonly server: string;
          readonly pass: string;
          readonly ticket: number;
      }
    | { readonly type: "open"; readonly server: string }
    | { readonly type: "signOut" | "close" };

export interface HappyCloudFlow {
    readonly screen: HappyCloudFlowScreen;
    readonly next: number;
}

export const happyCloudFlowStart: HappyCloudFlow = { screen: { kind: "closed" }, next: 0 };

/** The ticket a screen waits for. */
export function happyCloudFlowWaits(screen: HappyCloudFlowScreen): number | undefined {
    switch (screen.kind) {
        case "loading":
        case "creating":
        case "creatingChat":
        case "connecting":
        case "entering":
        case "keeping":
            return screen.ticket;
        case "list":
            return screen.reload;
        case "reserved":
            return screen.asking;
        default:
            return undefined;
    }
}

/** Which name form shows: Reserve server handle while the waitlist is on, else Create. */
export function happyCloudFlowForm(screen: HappyCloudFlowScreen): "reserve" | "create" | undefined {
    if (screen.kind !== "naming" && screen.kind !== "creating") return undefined;
    return screen.home.waitlist ? "reserve" : "create";
}

/** Every server the account has is one whose chat is still open. */
const onlyChats = (home: HappyCloudFlowHome): boolean =>
    home.servers.every((server) => home.chats?.includes(server) === true);

/** `server` made for the chat: listed, and its chat open. */
const homeChatting = (home: HappyCloudFlowHome, server: string): HappyCloudFlowHome => {
    const chats = home.chats ?? [];
    return {
        ...home,
        servers: home.servers.includes(server) ? home.servers : [...home.servers, server],
        chats: chats.includes(server) ? chats : [...chats, server],
    };
};

/** A completed chat's server, `from` its temporary name `to` its real one. */
const homeRenamed = (home: HappyCloudFlowHome, from: string, to: string): HappyCloudFlowHome => ({
    ...home,
    servers: [...home.servers.filter((server) => server !== from), to],
    chats: (home.chats ?? []).filter((server) => server !== from),
});

type Out = readonly [HappyCloudFlow, readonly HappyCloudFlowEffect[]];

export function happyCloudFlowStep(flow: HappyCloudFlow, event: HappyCloudFlowEvent): Out {
    const { screen, next: ticket } = flow;
    const stay: Out = [flow, []];
    const go = (to: HappyCloudFlowScreen, ...effects: HappyCloudFlowEffect[]): Out => [
        { screen: to, next: ticket },
        effects,
    ];
    // A screen that waits, and the effect it waits for, under a new ticket.
    const issue = (to: HappyCloudFlowScreen, effect: HappyCloudFlowEffect): Out => [
        { screen: to, next: ticket + 1 },
        [effect],
    ];
    const load = (): Out => issue({ kind: "loading", ticket }, { type: "load", ticket });
    const reload = (home: HappyCloudFlowHome): Out =>
        issue({ kind: "list", home, reload: ticket }, { type: "load", ticket });
    const signOut = (): Out => go({ kind: "signedOut" }, { type: "signOut" });
    const connect = (home: HappyCloudFlowHome | undefined, server: string): Out =>
        issue({ kind: "connecting", home, server, ticket }, { type: "ask", server, ticket });
    const askAgain = (home: HappyCloudFlowHome | undefined, server: string): Out =>
        issue({ kind: "reserved", home, server, asking: ticket }, { type: "ask", server, ticket });
    const enter = ({ home, server }: AtServer, pass: string): Out =>
        issue({ kind: "entering", home, server, ticket }, { type: "enter", server, pass, ticket });
    // Back: the list, read again, where the account has a server; else the sign-in;
    // off screen for a kept server.
    const leave = (home: HappyCloudFlowHome | undefined): Out => {
        if (home === undefined) return go({ kind: "closed" }, { type: "close" });
        return home.servers.length === 0 ? signOut() : reload(home);
    };
    // A list read: never an empty list, but the chat or the name form in its
    // place; an account whose only servers are open chats, the first chat.
    const listed = (home: HappyCloudFlowHome): Out => {
        if (home.servers.length === 0)
            return home.chat === true
                ? issue({ kind: "creatingChat", home, ticket }, { type: "createChat", ticket })
                : go({ kind: "naming", home, problem: undefined });
        return onlyChats(home)
            ? go({ kind: "chatting", home, server: home.servers[0]! })
            : go({ kind: "list", home, reload: undefined });
    };

    switch (event.type) {
        case "opened":
            if (screen.kind !== "closed" && screen.kind !== "entered") return stay;
            return event.account ? load() : go({ kind: "signedOut" });
        case "openedKept":
            if (screen.kind !== "closed" && screen.kind !== "entered") return stay;
            return askAgain(undefined, event.server);
        case "dismissed":
            return go({ kind: "closed" });
        case "signedIn":
            return screen.kind === "signedOut" ? load() : stay;
        case "back":
            switch (screen.kind) {
                case "closed":
                case "entered":
                    return stay;
                case "signedOut":
                    return go({ kind: "closed" }, { type: "close" });
                case "loading":
                case "loadFailed":
                case "list":
                    return signOut();
                // The name is the person's again; what the create answers now changes nothing.
                case "creating":
                    return go({ kind: "naming", home: screen.home, problem: undefined });
                // Back from a chat: the list, read again, unless the chats are all there is.
                case "chatting":
                    return onlyChats(screen.home) ? signOut() : reload(screen.home);
                // The name form, and a server's screens.
                default:
                    return leave(screen.home);
            }
        case "retry":
            if (screen.kind === "loadFailed") {
                if (!screen.retryChat) return load();
                return issue(
                    { kind: "creatingChat", home: screen.retryChat, ticket },
                    { type: "createChat", ticket },
                );
            }
            return screen.kind === "failed" ? connect(screen.home, screen.server) : stay;
        case "serverTapped":
            if (screen.kind !== "list" || !screen.home.servers.includes(event.server)) return stay;
            if (screen.home.chats?.includes(event.server) === true)
                return go({ kind: "chatting", home: screen.home, server: event.server });
            return connect(screen.home, event.server);
        case "chatCompleted":
            if (screen.kind !== "chatting") return stay;
            return connect(homeRenamed(screen.home, screen.server, event.server), event.server);
        case "createTapped":
            if (screen.kind !== "list") return stay;
            // With the account's chat on, + opens a new chat; otherwise the name form.
            return screen.home.chat === true
                ? issue(
                      { kind: "creatingChat", home: screen.home, ticket },
                      { type: "createChat", ticket },
                  )
                : go({ kind: "naming", home: screen.home, problem: undefined });
        case "submitted": {
            if (screen.kind !== "naming") return stay;
            const { name } = event;
            return issue(
                { kind: "creating", home: screen.home, name, ticket },
                { type: "create", name, ticket },
            );
        }
        case "anotherAccount":
            return ["loading", "loadFailed", "list"].includes(screen.kind) ? signOut() : stay;
        case "sessionEnded":
            switch (screen.kind) {
                case "closed":
                case "signedOut":
                case "entered":
                    return stay;
                case "loading":
                case "loadFailed":
                case "list":
                case "naming":
                case "creating":
                case "creatingChat":
                case "chatting":
                    return signOut();
                // A kept server's own screen has no account under it.
                default:
                    return screen.home === undefined ? stay : signOut();
            }
        case "tick":
            if (screen.kind === "list" && screen.reload === undefined) return reload(screen.home);
            if (screen.kind === "reserved" && screen.asking === undefined)
                return askAgain(screen.home, screen.server);
            return stay;
        case "answer":
            break;
    }

    // An answer: only the one the screen waits for counts.
    if (happyCloudFlowWaits(screen) !== event.ticket) return stay;
    const { result } = event;
    if (result.type === "expired") return signOut();
    switch (screen.kind) {
        case "loading":
            return result.type === "home" ? listed(result.home) : go({ kind: "loadFailed" });
        case "list":
            if (result.type === "home") return listed(result.home);
            // Not read again: the list stays as it was.
            return go({ kind: "list", home: screen.home, reload: undefined });
        case "creating": {
            const { home } = screen;
            if (result.type === "created") {
                const { server } = result;
                return connect(
                    home.servers.includes(server)
                        ? home
                        : { ...home, servers: [...home.servers, server] },
                    server,
                );
            }
            const problem = result.type === "rejected" ? result.problem : "failed";
            return go({ kind: "naming", home, problem });
        }
        // A definitive refusal can fall back to the name form. A lost answer may have created a server.
        case "creatingChat": {
            const { home } = screen;
            if (result.type === "chatUnconfirmed")
                return go({ kind: "loadFailed", retryChat: home });
            if (result.type === "created")
                return go({
                    kind: "chatting",
                    home: homeChatting(home, result.server),
                    server: result.server,
                });
            const problem = result.type === "rejected" ? result.problem : "failed";
            return go({ kind: "naming", home, problem });
        }
        case "connecting": {
            const { home, server } = screen;
            if (result.type !== "admitted") return go({ kind: "failed", home, server });
            if (result.access === "active") return enter(screen, result.pass);
            if (result.access === "banned") return go({ kind: "banned", home, server });
            return issue(
                { kind: "keeping", home, server, ticket },
                { type: "keep", server, pass: result.pass, ticket },
            );
        }
        case "entering": {
            const { home, server } = screen;
            if (result.type === "ready")
                return go({ kind: "entered", server }, { type: "open", server });
            return go({ kind: "failed", home, server });
        }
        // Saved: only now is it You're on the waitlist.
        case "keeping": {
            const { home, server } = screen;
            if (result.type === "ready")
                return go({ kind: "reserved", home, server, asking: undefined });
            return go({ kind: "failed", home, server });
        }
        case "reserved": {
            const { home, server } = screen;
            if (result.type === "admitted" && result.access === "active")
                return enter(screen, result.pass);
            if (result.type === "admitted" && result.access === "banned")
                return go({ kind: "banned", home, server });
            // Still waitlisted, or not answered: asked again on the next tick.
            return go({ kind: "reserved", home, server, asking: undefined });
        }
        default:
            return stay;
    }
}
