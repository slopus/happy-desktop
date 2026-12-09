/*
 * Happy Cloud's connect flow: from Happy Cloud's sign-in to a server opened,
 * or held on the waitlist. One state machine, the same on every Happy client.
 *
 * This file is a port of the Lean model, line for line: the `happy`
 * repository's `packages/happy-cloud-flow/CloudFlow/Model.lean`, whose
 * `Proofs.lean` proves what the flow guarantees. The model is the source of
 * truth. A change to the flow starts there, is ported here with the same
 * branches in the same order, and is held to it by `happyCloudFlow.test.ts`,
 * which replays every trace the model wrote against `happyCloudFlowStep`.
 *
 * A client keeps one `HappyCloudFlow`, gives `happyCloudFlowStep` every press
 * and every answer from the network, runs the effects it returns, and draws
 * `flow.screen`. Nothing else navigates. Nothing here reaches a bridge, a
 * timer or a screen.
 *
 * The rules that keep it sound:
 *
 * - One wait, one ticket. An effect that will answer later carries a ticket.
 *   A screen that waits holds the ticket it waits for. An answer with any
 *   other ticket changes nothing: a reply to a screen the person left, or to
 *   an account they signed out of, cannot move, save or open anything.
 * - Tickets are never reused, so an old answer never matches a new wait.
 * - What is saved or opened comes only from the step. `keep` (a waitlisted
 *   server saved on the device) and `open` are effects of the step that took
 *   the answer; the network code never does either on its own. You're on the
 *   waitlist shows only once `keep` has answered that the sign-in is stored.
 * - Nothing is derived twice. Whether the name form reserves or creates is
 *   `home.waitlist` of the list just read (`happyCloudFlowForm`), and where
 *   Back goes is whether that list has a server (`leave`). Neither is stored
 *   beside the list, so neither can disagree with it.
 */

/** Names one effect waiting for its answer. */
export type HappyCloudFlowTicket = number;
/** One of the account's servers, by what the client knows it by. */
export type HappyCloudFlowServer = string;
/** The name typed into the name form. */
export type HappyCloudFlowName = string;
/** What an admission hands back for the server: the sign-in the device keeps. */
export type HappyCloudFlowPass = string;

/** What a server says of the account: `GET /v0/server/access`. */
export type HappyCloudFlowAccess = "active" | "waitlisted" | "banned";

/** Whose list a `HappyCloudFlowHome` is, as the same answer said. */
export interface HappyCloudFlowAccount {
    readonly email: string;
    readonly name?: string;
}

/**
 * One answer of `GET /v1/servers`: the account's servers, and whether a
 * server it creates now starts on the waitlist. Its account travels with it,
 * so no screen shows another account's: the step carries `account` wherever
 * the list goes and never reads it.
 */
export interface HappyCloudFlowHome {
    readonly waitlist: boolean;
    readonly servers: readonly HappyCloudFlowServer[];
    readonly account?: HappyCloudFlowAccount;
}

/** `home` with `server` in it: a server just made is in the list at once. */
function having(home: HappyCloudFlowHome, server: HappyCloudFlowServer): HappyCloudFlowHome {
    return home.servers.includes(server) ? home : { ...home, servers: [...home.servers, server] };
}

/**
 * Why a name wasn't taken on.
 *
 * - `taken`: another account's.
 * - `refused`: the API's own refusal, such as one server per account while
 *   the waitlist is on, or an invalid name.
 * - `failed`: not answered, as when offline or timed out.
 */
export type HappyCloudFlowProblem = "taken" | "refused" | "failed";

/**
 * What is on screen. `home` is `undefined` only for a kept waitlisted server
 * opened on its own (the switcher's Waitlist row), where no account's list is
 * under it.
 */
export type HappyCloudFlowScreen =
    /** Not on screen. */
    | { readonly kind: "closed" }
    /** The welcome, with its sign-in. */
    | { readonly kind: "signedOut" }
    /** Signed in, the list being read. */
    | { readonly kind: "loading"; readonly ticket: HappyCloudFlowTicket }
    /** The list couldn't be read: Try again. */
    | { readonly kind: "loadFailed" }
    /** Your servers; `reload` while it is being read again. */
    | {
          readonly kind: "list";
          readonly home: HappyCloudFlowHome;
          readonly reload: HappyCloudFlowTicket | undefined;
      }
    /** The name form: Reserve server handle, or Create your server (`happyCloudFlowForm`). */
    | {
          readonly kind: "naming";
          readonly home: HappyCloudFlowHome;
          readonly problem: HappyCloudFlowProblem | undefined;
      }
    /** The name sent. */
    | {
          readonly kind: "creating";
          readonly home: HappyCloudFlowHome;
          readonly name: HappyCloudFlowName;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Connecting: the server asked whether the account may use it. */
    | {
          readonly kind: "connecting";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Connecting: let in, the device signing in (the member's profile, if asked for). */
    | {
          readonly kind: "entering";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Connecting: on the waitlist, the sign-in being saved on the device. */
    | {
          readonly kind: "keeping";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Connecting didn't go through: Try again. */
    | {
          readonly kind: "failed";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
      }
    /** You're on the waitlist; `asking` while the server is being asked again. */
    | {
          readonly kind: "reserved";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
          readonly asking: HappyCloudFlowTicket | undefined;
      }
    /** This server is unavailable. */
    | {
          readonly kind: "banned";
          readonly home: HappyCloudFlowHome | undefined;
          readonly server: HappyCloudFlowServer;
      }
    /** The server is open; the flow is over. */
    | { readonly kind: "entered"; readonly server: HappyCloudFlowServer };

/**
 * An answer from the network. Every effect with a ticket is answered exactly
 * once, within its time limit; a timeout is `failed`.
 */
export type HappyCloudFlowResult =
    | { readonly type: "home"; readonly home: HappyCloudFlowHome }
    | { readonly type: "created"; readonly server: HappyCloudFlowServer }
    | { readonly type: "rejected"; readonly problem: HappyCloudFlowProblem }
    | {
          readonly type: "admitted";
          readonly access: HappyCloudFlowAccess;
          readonly pass: HappyCloudFlowPass;
      }
    /**
     * The device is signed in to the server and the connection saved (`enter`),
     * or the waitlisted server's sign-in is saved (`keep`).
     */
    | { readonly type: "ready" }
    | { readonly type: "failed" }
    /** The account's session ended. */
    | { readonly type: "expired" };

export type HappyCloudFlowEvent =
    /** The flow comes on screen; `account`: a live session is held. */
    | { readonly type: "opened"; readonly account: boolean }
    /** A kept waitlisted server's own screen (the switcher's row). */
    | { readonly type: "openedKept"; readonly server: HappyCloudFlowServer }
    /** The flow is taken off screen without a choice made: Close, another flow in its place. */
    | { readonly type: "dismissed" }
    | { readonly type: "signedIn" }
    | { readonly type: "back" }
    /** Try again. */
    | { readonly type: "retry" }
    | { readonly type: "serverTapped"; readonly server: HappyCloudFlowServer }
    /** The list's +. */
    | { readonly type: "createTapped" }
    | { readonly type: "submitted"; readonly name: HappyCloudFlowName }
    /** Use another account. */
    | { readonly type: "anotherAccount" }
    /**
     * The account's session was found ended by something outside the flow's
     * own effects: the name check as the person types.
     */
    | { readonly type: "sessionEnded" }
    /** Time to ask again: the screen appeared, its timer fired, the app came back. */
    | { readonly type: "tick" }
    | {
          readonly type: "answer";
          readonly ticket: HappyCloudFlowTicket;
          readonly result: HappyCloudFlowResult;
      };

export type HappyCloudFlowEffect =
    /** `GET /v1/servers`. */
    | { readonly type: "load"; readonly ticket: HappyCloudFlowTicket }
    /** `POST /v1/servers`; repeating it for a server the account made answers that server. */
    | {
          readonly type: "create";
          readonly name: HappyCloudFlowName;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** A token for the server, then its answer: `admitted`, with the pass. */
    | {
          readonly type: "ask";
          readonly server: HappyCloudFlowServer;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Sign the device in with the pass and save the connection: `ready`. */
    | {
          readonly type: "enter";
          readonly server: HappyCloudFlowServer;
          readonly pass: HappyCloudFlowPass;
          readonly ticket: HappyCloudFlowTicket;
      }
    /**
     * Save the server on the device, waitlisted, with the pass: `ready` once it
     * is stored where a restart finds it, `failed` when it couldn't be.
     */
    | {
          readonly type: "keep";
          readonly server: HappyCloudFlowServer;
          readonly pass: HappyCloudFlowPass;
          readonly ticket: HappyCloudFlowTicket;
      }
    /** Open the server and end the flow. */
    | { readonly type: "open"; readonly server: HappyCloudFlowServer }
    | { readonly type: "signOut" }
    /** Take the flow off screen. */
    | { readonly type: "close" };

/** The ticket an effect waits on. */
export function happyCloudFlowEffectTicket(
    effect: HappyCloudFlowEffect,
): HappyCloudFlowTicket | undefined {
    switch (effect.type) {
        case "load":
        case "create":
        case "ask":
        case "enter":
        case "keep":
            return effect.ticket;
        default:
            return undefined;
    }
}

export interface HappyCloudFlow {
    readonly screen: HappyCloudFlowScreen;
    /** The next ticket to give out. */
    readonly next: HappyCloudFlowTicket;
}

export const happyCloudFlowStart: HappyCloudFlow = { screen: { kind: "closed" }, next: 0 };

/** The ticket a screen waits for. */
export function happyCloudFlowWaits(
    screen: HappyCloudFlowScreen,
): HappyCloudFlowTicket | undefined {
    switch (screen.kind) {
        case "loading":
        case "creating":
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

/** Which name form shows. */
export type HappyCloudFlowForm = "reserve" | "create";

export function happyCloudFlowForm(screen: HappyCloudFlowScreen): HappyCloudFlowForm | undefined {
    switch (screen.kind) {
        case "naming":
        case "creating":
            return screen.home.waitlist ? "reserve" : "create";
        default:
            return undefined;
    }
}

export type HappyCloudFlowOut = readonly [HappyCloudFlow, readonly HappyCloudFlowEffect[]];

function go(
    flow: HappyCloudFlow,
    screen: HappyCloudFlowScreen,
    effects: readonly HappyCloudFlowEffect[] = [],
): HappyCloudFlowOut {
    return [{ ...flow, screen }, effects];
}

/** A screen that waits, and the effect it waits for, under a new ticket. */
function issue(
    flow: HappyCloudFlow,
    screen: (ticket: HappyCloudFlowTicket) => HappyCloudFlowScreen,
    effect: (ticket: HappyCloudFlowTicket) => HappyCloudFlowEffect,
): HappyCloudFlowOut {
    return [{ screen: screen(flow.next), next: flow.next + 1 }, [effect(flow.next)]];
}

const load = (ticket: HappyCloudFlowTicket): HappyCloudFlowEffect => ({ type: "load", ticket });
const ask =
    (server: HappyCloudFlowServer) =>
    (ticket: HappyCloudFlowTicket): HappyCloudFlowEffect => ({ type: "ask", server, ticket });
const enter =
    (server: HappyCloudFlowServer, pass: HappyCloudFlowPass) =>
    (ticket: HappyCloudFlowTicket): HappyCloudFlowEffect => ({
        type: "enter",
        server,
        pass,
        ticket,
    });
const keep =
    (server: HappyCloudFlowServer, pass: HappyCloudFlowPass) =>
    (ticket: HappyCloudFlowTicket): HappyCloudFlowEffect => ({
        type: "keep",
        server,
        pass,
        ticket,
    });

/**
 * Back from a server's screen or the name form: the list where the account
 * has a server, read again as it shows; the sign-in where it has none; off
 * screen for a kept server.
 */
function leave(flow: HappyCloudFlow, home: HappyCloudFlowHome | undefined): HappyCloudFlowOut {
    if (home === undefined) return go(flow, { kind: "closed" }, [{ type: "close" }]);
    if (home.servers.length === 0) return go(flow, { kind: "signedOut" }, [{ type: "signOut" }]);
    return issue(flow, (ticket) => ({ kind: "list", home, reload: ticket }), load);
}

/** A list read: never an empty list, the name form in its place. */
function listed(flow: HappyCloudFlow, home: HappyCloudFlowHome): HappyCloudFlowOut {
    if (home.servers.length === 0) return go(flow, { kind: "naming", home, problem: undefined });
    return go(flow, { kind: "list", home, reload: undefined });
}

/** The answer the screen waits for. */
function answered(flow: HappyCloudFlow, result: HappyCloudFlowResult): HappyCloudFlowOut {
    if (result.type === "expired") return go(flow, { kind: "signedOut" }, [{ type: "signOut" }]);
    const screen = flow.screen;
    switch (screen.kind) {
        case "loading":
            if (result.type === "home") return listed(flow, result.home);
            return go(flow, { kind: "loadFailed" });
        case "list":
            if (result.type === "home") return listed(flow, result.home);
            // Not read again: the list stays as it was.
            return go(flow, { kind: "list", home: screen.home, reload: undefined });
        case "creating": {
            if (result.type === "created") {
                const { server } = result;
                const home = having(screen.home, server);
                return issue(
                    flow,
                    (ticket) => ({ kind: "connecting", home, server, ticket }),
                    ask(server),
                );
            }
            if (result.type === "rejected")
                return go(flow, { kind: "naming", home: screen.home, problem: result.problem });
            return go(flow, { kind: "naming", home: screen.home, problem: "failed" });
        }
        case "connecting": {
            const { home, server } = screen;
            if (result.type === "admitted" && result.access === "active")
                return issue(
                    flow,
                    (ticket) => ({ kind: "entering", home, server, ticket }),
                    enter(server, result.pass),
                );
            if (result.type === "admitted" && result.access === "waitlisted")
                return issue(
                    flow,
                    (ticket) => ({ kind: "keeping", home, server, ticket }),
                    keep(server, result.pass),
                );
            if (result.type === "admitted" && result.access === "banned")
                return go(flow, { kind: "banned", home, server });
            return go(flow, { kind: "failed", home, server });
        }
        case "entering": {
            const { home, server } = screen;
            if (result.type === "ready")
                return go(flow, { kind: "entered", server }, [{ type: "open", server }]);
            return go(flow, { kind: "failed", home, server });
        }
        // Saved: only now is it You're on the waitlist.
        case "keeping": {
            const { home, server } = screen;
            if (result.type === "ready")
                return go(flow, { kind: "reserved", home, server, asking: undefined });
            return go(flow, { kind: "failed", home, server });
        }
        case "reserved": {
            const { home, server } = screen;
            if (result.type === "admitted" && result.access === "active")
                return issue(
                    flow,
                    (ticket) => ({ kind: "entering", home, server, ticket }),
                    enter(server, result.pass),
                );
            if (result.type === "admitted" && result.access === "banned")
                return go(flow, { kind: "banned", home, server });
            // Still waitlisted, or not answered: asked again on the next tick.
            return go(flow, { kind: "reserved", home, server, asking: undefined });
        }
        default:
            return [flow, []];
    }
}

/**
 * The whole flow: what `event` makes of `flow`, and what the client must now
 * do. Pure; the same on every client.
 */
export function happyCloudFlowStep(
    flow: HappyCloudFlow,
    event: HappyCloudFlowEvent,
): HappyCloudFlowOut {
    const screen = flow.screen;
    switch (event.type) {
        case "opened":
            switch (screen.kind) {
                case "closed":
                case "entered":
                    return event.account
                        ? issue(flow, (ticket) => ({ kind: "loading", ticket }), load)
                        : go(flow, { kind: "signedOut" });
                default:
                    return [flow, []];
            }
        case "openedKept":
            switch (screen.kind) {
                case "closed":
                case "entered": {
                    const { server } = event;
                    return issue(
                        flow,
                        (ticket) => ({ kind: "reserved", home: undefined, server, asking: ticket }),
                        ask(server),
                    );
                }
                default:
                    return [flow, []];
            }
        case "dismissed":
            return go(flow, { kind: "closed" });
        case "signedIn":
            switch (screen.kind) {
                case "signedOut":
                    return issue(flow, (ticket) => ({ kind: "loading", ticket }), load);
                default:
                    return [flow, []];
            }
        case "back":
            switch (screen.kind) {
                case "closed":
                case "entered":
                    return [flow, []];
                case "signedOut":
                    return go(flow, { kind: "closed" }, [{ type: "close" }]);
                case "loading":
                case "loadFailed":
                case "list":
                    return go(flow, { kind: "signedOut" }, [{ type: "signOut" }]);
                case "naming":
                    return leave(flow, screen.home);
                // The name is the person's again; what the create answers now changes nothing.
                case "creating":
                    return go(flow, { kind: "naming", home: screen.home, problem: undefined });
                case "connecting":
                case "entering":
                case "keeping":
                case "failed":
                case "reserved":
                case "banned":
                    return leave(flow, screen.home);
            }
        case "retry":
            switch (screen.kind) {
                case "loadFailed":
                    return issue(flow, (ticket) => ({ kind: "loading", ticket }), load);
                case "failed": {
                    const { home, server } = screen;
                    return issue(
                        flow,
                        (ticket) => ({ kind: "connecting", home, server, ticket }),
                        ask(server),
                    );
                }
                default:
                    return [flow, []];
            }
        case "serverTapped":
            switch (screen.kind) {
                case "list": {
                    const { home } = screen;
                    const { server } = event;
                    return home.servers.includes(server)
                        ? issue(
                              flow,
                              (ticket) => ({ kind: "connecting", home, server, ticket }),
                              ask(server),
                          )
                        : [flow, []];
                }
                default:
                    return [flow, []];
            }
        case "createTapped":
            switch (screen.kind) {
                case "list":
                    return go(flow, { kind: "naming", home: screen.home, problem: undefined });
                default:
                    return [flow, []];
            }
        case "submitted":
            switch (screen.kind) {
                case "naming": {
                    const { home } = screen;
                    const { name } = event;
                    return issue(
                        flow,
                        (ticket) => ({ kind: "creating", home, name, ticket }),
                        (ticket) => ({ type: "create", name, ticket }),
                    );
                }
                default:
                    return [flow, []];
            }
        case "anotherAccount":
            switch (screen.kind) {
                case "loading":
                case "loadFailed":
                case "list":
                    return go(flow, { kind: "signedOut" }, [{ type: "signOut" }]);
                default:
                    return [flow, []];
            }
        case "sessionEnded":
            switch (screen.kind) {
                case "loading":
                case "loadFailed":
                case "list":
                case "naming":
                case "creating":
                    return go(flow, { kind: "signedOut" }, [{ type: "signOut" }]);
                // A kept server's own screen has no account under it.
                case "connecting":
                case "entering":
                case "keeping":
                case "failed":
                case "reserved":
                case "banned":
                    return screen.home !== undefined
                        ? go(flow, { kind: "signedOut" }, [{ type: "signOut" }])
                        : [flow, []];
                default:
                    return [flow, []];
            }
        case "tick":
            switch (screen.kind) {
                case "list": {
                    if (screen.reload !== undefined) return [flow, []];
                    const { home } = screen;
                    return issue(flow, (ticket) => ({ kind: "list", home, reload: ticket }), load);
                }
                case "reserved": {
                    if (screen.asking !== undefined) return [flow, []];
                    const { home, server } = screen;
                    return issue(
                        flow,
                        (ticket) => ({ kind: "reserved", home, server, asking: ticket }),
                        ask(server),
                    );
                }
                default:
                    return [flow, []];
            }
        case "answer":
            return happyCloudFlowWaits(screen) === event.ticket
                ? answered(flow, event.result)
                : [flow, []];
    }
}
