import { afterEach, expect, it, vi } from "vitest";

/*
 * The connect flow's ordering test: the real driver, the real
 * `happyCloudFlowStep`, the real directory (`happyAgentCloudAsk`, `Keep`,
 * `Enter`, sign-in again), the real invitation store and the real sessions
 * store, over a fake shell in which every call returns a promise this test
 * settles later, in any order, with any answer that call can have.
 *
 * From a seed, it makes a long run of moves chosen among those possible now:
 * what a person does, what covers the flow, and what the shell does (settle
 * one outstanding call, let time pass, tell of a sign-in changing). After
 * every move it checks the driver's contract (`check*` below). A failure
 * prints the seed and the shortest run of moves it could shrink the failure
 * to. The suite runs seeds 1 to 600, 300 moves each, in about two seconds.
 *
 * - `HAPPY_CLOUD_ORDERING_SEEDS=<n>` runs seeds 1 to `n`; `…_SEED=<seed>` one.
 * - `HAPPY_CLOUD_ORDERING_MOVES=<n>` makes each run `n` moves long.
 * - `HAPPY_CLOUD_ORDERING_SURVEY=1` runs every seed to the end and prints each
 *   kind of failure found with the seeds that found it, and what was covered.
 * - `HAPPY_CLOUD_ORDERING_IGNORE=<regex>` lets failures matching it pass.
 * - `HAPPY_CLOUD_ORDERING_TRACE=1` adds the flow's steps to a printed run;
 *   `…_LOG=1` prints every run; `…_SHRINK=0` prints the run unshrunk.
 *
 * Every invariant is in the `check*` functions and the step and shell
 * watchers; "sign-outs of a session the window had not heard of" counts the
 * one race only the host can close (see `signOutCheck`).
 */

type Step = typeof import("happy-desktop-state").happyCloudFlowStep;

const hooks = vi.hoisted(() => ({
    /** Told of every step the driver takes, with what it returned. */
    step: undefined as
        | undefined
        | ((
              before: import("happy-desktop-state").HappyCloudFlow,
              event: import("happy-desktop-state").HappyCloudFlowEvent,
              out: import("happy-desktop-state").HappyCloudFlowOut,
          ) => void),
    /** Every connection the directory opened, with what it was handed. */
    connections: [] as {
        happyAgentId: string;
        deps: { changed(): void; unavailable?(error: unknown): void };
        session: unknown;
        disposed: boolean;
    }[],
}));

// The real step, watched: the test reads the flow's screens and tickets from it.
vi.mock("happy-desktop-state", async (importOriginal) => {
    const actual = await importOriginal<typeof import("happy-desktop-state")>();
    const happyCloudFlowStep: Step = (flow, event) => {
        const out = actual.happyCloudFlowStep(flow, event);
        hooks.step?.(flow, event, out);
        return out;
    };
    return { ...actual, happyCloudFlowStep };
});

// A server's connection the test lands or refuses by hand.
vi.mock("./happyAgentConnection", () => ({
    happyAgentConnectionOpen(input: {
        happyAgentId: string;
        deps: (typeof hooks.connections)[number]["deps"];
    }) {
        const record: (typeof hooks.connections)[number] = {
            happyAgentId: input.happyAgentId,
            deps: input.deps,
            session: undefined,
            disposed: false,
        };
        hooks.connections.push(record);
        return {
            setup: undefined,
            sync: {
                follow: ({ signal }: { signal: AbortSignal }) => ({
                    async *[Symbol.asyncIterator]() {
                        await new Promise((resolve) => signal.addEventListener("abort", resolve));
                    },
                }),
                health: () => undefined,
            },
            get: () => record.session,
            failure: () => undefined,
            starting: () => false,
            dispose: () => {
                record.disposed = true;
            },
        };
    },
}));

import {
    HappyAgentApiError,
    happyCloudFlowWaits,
    serverSessionsStoreCreate,
    serverSourceHostCreate,
    type HappyCloudFlowEffect,
    type HappyCloudFlowScreen,
    type HappyCloudInvitePreview,
    type ServerAccess,
    type ServerSession,
    type ServerSignInStep,
} from "happy-desktop-state";
import type { DesktopHappyCloud, HappyDesktopBridge } from "../shared/desktopContract";
import { happyCloudConnectionId, happyCloudServerNameOf } from "../shared/happyCloud";
import {
    desktopCloudConnectStoreCreate,
    type DesktopCloudConnectReport,
} from "./desktopCloudConnectStore";
import { desktopCloudInviteStoreCreate, desktopCloudServerLeft } from "./desktopCloudInviteStore";
import { desktopCloudServerSignInCreate } from "./desktopCloudServerSignIn";
import { desktopCloudSelectionAdopt } from "./desktopCloudSelectionAdopt";
import { desktopCloudSignedInAgain, desktopReservationShown } from "./desktopCloudServerShown";
import { desktopCloudSignInMemoryCreate } from "./desktopCloudSignInMemory";
import { desktopCloudWaitlistStoreCreate } from "./desktopCloudWaitlistStore";
import {
    happyAgentDirectoryStoreCreate,
    type HappyAgentDirectoryDeps,
} from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";

/** A small fast generator, so a seed is a run. */
function rngCreate(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return (t ^ (t >>> 14)) >>> 0;
    };
}

/** Anything not given answers with a no-op, as a quiet host would. */
function quiet<T>(known: Record<PropertyKey, unknown> = {}): T {
    return new Proxy(known, {
        get: (target, key) =>
            key in target ? target[key] : () => (key === "then" ? undefined : () => undefined),
    }) as T;
}

const A = "a@example.com";
const B = "b@example.com";
type Email = typeof A | typeof B;

/** A server on Happy Cloud: who is on it, and how it lets each of them in. */
interface CloudServer {
    readonly id: string;
    readonly name: string;
    readonly members: Map<Email, ServerAccess>;
}

/** One way a call the shell holds can end. */
interface Outcome {
    readonly label: string;
    apply(): void;
}

/** A call into the shell, answered when the test settles it. */
interface Call {
    readonly label: string;
    /** Who made it: the flow, the invitation, the directory, the sessions store. */
    readonly by: string;
    /** For the flow's calls about a server: its handle. */
    readonly server?: string;
    outcomes(): readonly Outcome[];
}

/** A move, as recorded: its kind and the numbers that chose among what it could do. */
interface Move {
    readonly kind: MoveKind;
    readonly r: readonly [number, number, number];
    /** How much of what the move started runs before the next one: none, some turns, or all. */
    readonly flush: number;
}

type MoveKind =
    | "open"
    | "signIn"
    | "cancel"
    | "confirm"
    | "back"
    | "pick"
    | "createOpen"
    | "name"
    | "submit"
    | "retry"
    | "focus"
    | "serversShow"
    | "rail"
    | "signInAgain"
    | "signInAgainCancel"
    | "keptOpen"
    | "inviteOpen"
    | "inviteJoin"
    | "inviteSignIn"
    | "inviteSignInSame"
    | "inviteSignInCancel"
    | "inviteSwitch"
    | "inviteRetry"
    | "inviteServerOpen"
    | "inviteClose"
    | "inviteLeft"
    | "sheet"
    | "settle"
    | "notice"
    | "time"
    | "land"
    | "admit"
    | "serverSessionEnd"
    | "restored"
    | "accountEnd"
    | "drain";

/** Moves a person makes: anything on screen may change after one. */
const PERSON: ReadonlySet<MoveKind> = new Set([
    "open",
    "signIn",
    "cancel",
    "confirm",
    "back",
    "pick",
    "createOpen",
    "name",
    "submit",
    "retry",
    "focus",
    "serversShow",
    "rail",
    "signInAgain",
    "signInAgainCancel",
    "keptOpen",
]);
/** Moves inside what covers the flow, also made by a person. */
const COVER: ReadonlySet<MoveKind> = new Set([
    "inviteOpen",
    "inviteJoin",
    "inviteSignIn",
    "inviteSignInSame",
    "inviteSignInCancel",
    "inviteSwitch",
    "inviteRetry",
    "inviteServerOpen",
    "inviteClose",
    "inviteLeft",
    "sheet",
]);

/** The flow's waiting screens and how long each ticket may wait, by effect. */
const LIMITS: Record<string, number> = {
    load: 20_000,
    create: 30_000,
    ask: 45_000,
    enter: 30_000,
    keep: 10_000,
};

/** How often each screen and effect was reached, for the survey. */
const coverage = new Map<string, number>();
/** Sign-outs that ended a session the window was not told of yet: the host's to tell apart. */
let hostRaces = 0;

class Violation extends Error {
    /** The moves made up to the failure, and what each did. */
    moves: readonly Move[] = [];
    log: readonly string[] = [];
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((settle, fail) => {
        resolve = settle;
        reject = fail;
    });
    return { promise, resolve, reject };
}

const FAILED = { ok: false as const, code: "unreachable", message: "Happy Cloud isn't reachable." };
const SIGN_IN_REQUIRED = { ok: false as const, code: "sign_in_required", message: "Sign in." };

/**
 * One run: the world, the stores, the moves, and the checks. `moves` replays
 * a recorded run; otherwise `count` moves are chosen from `seed`.
 */
async function run(
    seed: number,
    plan: { readonly moves?: readonly Move[]; readonly count?: number },
): Promise<{ readonly moves: readonly Move[]; readonly log: readonly string[] }> {
    const rng = rngCreate(seed);
    const pick = <T>(items: readonly T[], r: number): T => items[r % items.length]!;
    const log: string[] = [];
    const violations: string[] = [];
    const ignored = process.env.HAPPY_CLOUD_ORDERING_IGNORE;
    const violated = (message: string): void => {
        if (ignored && new RegExp(ignored, "u").test(message)) return;
        violations.push(message);
    };

    /*
     * The shell.
     */
    const world = {
        holder: undefined as Email | undefined,
        servers: [] as CloudServer[],
        /** Servers the shell has seen listed, which `serverConnect` takes. */
        known: new Set<string>(),
        sessions: new Map<string, { state: ServerSession["state"]; account?: Email }>(),
        /** Sign-in changes the window has not been told of yet. */
        notices: 0,
        waitlist: new Map<Email, boolean>(),
        keyring: true,
        homeRead: false,
        /** How many times the account was signed in. */
        signIns: 0,
        /** How many of those the window was told of. */
        heard: 0,
        calls: [] as Call[],
        attempts: new Map<string, { by: string; cancelled: boolean }>(),
        attemptsMade: 0,
        invites: new Map<string, string>(),
        serversMade: 0,
    };
    const serverNamed = (name: string) => world.servers.find((server) => server.name === name);
    const serverOf = (id: string) => world.servers.find((server) => server.id === id);
    const serverAdd = (name: string, members: [Email, ServerAccess][]): CloudServer => {
        const server = { id: `id-${name}`, name, members: new Map(members) };
        world.servers.push(server);
        return server;
    };
    const listOf = (account: Email) =>
        world.servers
            .filter((server) => {
                const access = server.members.get(account);
                return access !== undefined;
            })
            .map((server) => ({
                id: server.id,
                name: server.name,
                displayName: server.name,
                url: `https://${server.name}.example`,
            }));
    const sessionChanged = (): void => {
        world.notices += 1;
    };
    /** A call held until the test settles it with one of `outcomes`. */
    const hold = <T>(
        label: string,
        by: string,
        outcomes: (answer: (value: T) => void, fail: (error: unknown) => void) => Outcome[],
        server?: string,
    ): Promise<T> => {
        const { promise, resolve, reject } = deferred<T>();
        world.calls.push({
            label,
            by,
            ...(server === undefined ? {} : { server }),
            outcomes: () => [
                ...outcomes(resolve, reject),
                { label: "rejects", apply: () => reject(new Error("The shell failed.")) },
            ],
        });
        return promise;
    };
    const listed = (account: Email) => {
        const servers = listOf(account);
        for (const server of servers) world.known.add(server.id);
        return servers;
    };

    /** A read the flow makes for its load: asked as of the sign-ins the window has heard of. */
    const flowRead = (by: string): void => {
        if (by !== "flow") return;
        const waits = happyCloudFlowWaits(model.screen);
        const ticket = waits === undefined ? undefined : model.tickets.get(waits);
        if (ticket?.effect.type === "load") ticket.heard = world.heard;
    };

    /** Happy Cloud as one caller sees it; every caller shares the one shell. */
    const cloudFor = (by: string): DesktopHappyCloud => ({
        serversList: () =>
            (flowRead(by), hold)("serversList", by, (answer) => [
                {
                    label: "answers",
                    apply: () =>
                        answer(
                            world.holder
                                ? { ok: true, value: listed(world.holder) }
                                : SIGN_IN_REQUIRED,
                        ),
                },
                { label: "fails", apply: () => answer(FAILED) },
            ]),
        ...(world.homeRead
            ? {
                  homeRead: () =>
                      (flowRead(by), hold)("homeRead", by, (answer) => [
                          {
                              label: "answers",
                              apply: () => {
                                  const holder = world.holder;
                                  answer(
                                      holder
                                          ? {
                                                ok: true,
                                                value: {
                                                    servers: listed(holder),
                                                    account: { email: holder },
                                                    serverWaitlist:
                                                        world.waitlist.get(holder) === true,
                                                },
                                            }
                                          : SIGN_IN_REQUIRED,
                                  );
                              },
                          },
                          { label: "fails", apply: () => answer(FAILED) },
                      ]),
              }
            : {
                  accountRead: () =>
                      (flowRead(by), hold)("accountRead", by, (answer) => [
                          {
                              label: "answers",
                              apply: () => {
                                  const holder = world.holder;
                                  answer(
                                      holder
                                          ? {
                                                ok: true,
                                                value: {
                                                    email: holder,
                                                    serverWaitlist:
                                                        world.waitlist.get(holder) === true,
                                                },
                                            }
                                          : SIGN_IN_REQUIRED,
                                  );
                              },
                          },
                          { label: "fails", apply: () => answer(FAILED) },
                      ]),
              }),
        availability: (name) =>
            hold("availability", by, (answer) => [
                {
                    label: "answers",
                    apply: () =>
                        answer(
                            !world.holder
                                ? SIGN_IN_REQUIRED
                                : serverNamed(name)
                                  ? { ok: true, value: { available: false, reason: "taken" } }
                                  : { ok: true, value: { available: true } },
                        ),
                },
                { label: "fails", apply: () => answer(FAILED) },
            ]),
        serverCreate: (name) => {
            if (by === "flow") flowCall("create", name);
            return hold(
                `serverCreate ${name}`,
                by,
                (answer) => {
                    const made = (): CloudServer | undefined => {
                        const holder = world.holder;
                        if (!holder || serverNamed(name)) return undefined;
                        world.serversMade += 1;
                        return serverAdd(name, [
                            [holder, world.waitlist.get(holder) ? "waitlisted" : "active"],
                        ]);
                    };
                    return [
                        {
                            label: "answers",
                            apply: () => {
                                if (!world.holder) return answer(SIGN_IN_REQUIRED);
                                const existing = serverNamed(name);
                                if (existing)
                                    return answer(
                                        existing.members.has(world.holder)
                                            ? { ok: false, code: "conflict", message: "Exists." }
                                            : { ok: false, code: "taken", message: "Taken." },
                                    );
                                const server = made()!;
                                world.known.add(server.id);
                                answer({
                                    ok: true,
                                    value: {
                                        id: server.id,
                                        name,
                                        displayName: name,
                                        url: `https://${name}.example`,
                                    },
                                });
                            },
                        },
                        {
                            label: "makes it but its answer is lost",
                            apply: () => {
                                made();
                                answer(FAILED);
                            },
                        },
                    ];
                },
                name,
            );
        },
        serverJoin: () => Promise.resolve(FAILED),
        serverConnect: (serverId) => {
            const name = serverOf(serverId)?.name;
            if (by === "flow") flowCall("token", name);
            const before = name !== undefined && inApp(happyCloudConnectionId(name));
            // A connection asked for anew: whatever took up one before has
            // not taken this, though what takes it up from now on has.
            if (by === "flow" && !before && name !== undefined)
                model.takenUp.delete(happyCloudConnectionId(name));
            return hold(
                `serverConnect ${name ?? serverId}`,
                by,
                (answer) => [
                    {
                        label: "answers",
                        apply: () => {
                            const server = serverOf(serverId);
                            const holder = world.holder;
                            if (!server || !world.known.has(serverId))
                                return answer({ ok: false, code: "not_found", message: "No." });
                            if (!holder) return answer(SIGN_IN_REQUIRED);
                            if (!server.members.has(holder))
                                return answer({ ok: false, code: "forbidden", message: "No." });
                            const connectionId = happyCloudConnectionId(server.name);
                            // The account's pass is spent on the server's sign-in.
                            world.holder = undefined;
                            world.sessions.set(connectionId, {
                                state: "signedIn",
                                account: holder,
                            });
                            sessionChanged();
                            if (by === "flow" && !before) {
                                model.made.add(connectionId);
                                model.removed.delete(connectionId);
                            }
                            answer({ ok: true, value: connectionId });
                        },
                    },
                    { label: "fails", apply: () => answer(FAILED) },
                ],
                name,
            );
        },
        imageRead: async () => undefined,
        serverRemove: (name) => {
            if (by === "flow") removalCheck(name);
            return hold(`serverRemove ${name}`, by, (answer) => [
                {
                    label: "answers",
                    apply: () => {
                        world.sessions.delete(happyCloudConnectionId(name));
                        sessionChanged();
                        answer(undefined);
                    },
                },
            ]);
        },
        serverSignOut: (name) =>
            hold(`serverSignOut ${name}`, by, (answer) => [
                {
                    label: "answers",
                    apply: () => {
                        world.sessions.set(happyCloudConnectionId(name), { state: "signedOut" });
                        sessionChanged();
                        answer(undefined);
                    },
                },
            ]),
        signInsKept: () =>
            hold("signInsKept", by, (answer) => [
                { label: String(world.keyring), apply: () => answer(world.keyring) },
            ]),
        accountSignOut: () => {
            if (by === "flow") {
                signOutCheck();
                model.account = undefined;
                model.heardAs = undefined;
            }
            // Replaced unless the same account signs in again before the
            // invitation is gone.
            if (by === "invite") model.signedOutUnder = true;
            return hold("accountSignOut", by, (answer) => [
                {
                    label: "answers",
                    apply: () => {
                        world.holder = undefined;
                        answer(undefined);
                    },
                },
            ]);
        },
        passwordSignIn: () => Promise.resolve(FAILED),
        credentialScan: async () => [],
        credentialImport: async () => ({ ok: true as const, value: [] }),
        invitePreview: (token) =>
            hold(`invitePreview`, by, (answer) => {
                const name = world.invites.get(token) ?? "alpha";
                const invite: HappyCloudInvitePreview = {
                    server: { name },
                    roleName: "Member",
                    expiresAt: "2030-01-01T00:00:00Z",
                };
                return [
                    { label: "answers", apply: () => answer({ kind: "invite", invite }) },
                    {
                        label: "closed",
                        apply: () => answer({ kind: "closed", code: "expired", detail: "Old." }),
                    },
                    { label: "fails", apply: () => answer({ kind: "failed", message: "No." }) },
                ];
            }),
        inviteAccept: (token) =>
            hold(`inviteAccept`, by, (answer) => {
                const name = world.invites.get(token) ?? "alpha";
                const joins = (access: ServerAccess): Outcome => ({
                    label: `joins, ${access}`,
                    apply: () => {
                        const holder = world.holder;
                        if (!holder) return answer({ kind: "signInRequired" });
                        const server = serverNamed(name) ?? serverAdd(name, []);
                        if (!server.members.has(holder)) server.members.set(holder, access);
                        world.known.add(server.id);
                        answer({ kind: "joined", server: { id: server.id, name } });
                    },
                });
                return [
                    joins("active"),
                    joins("waitlisted"),
                    {
                        label: "another email",
                        apply: () => answer({ kind: "emailMismatch", emailHint: "c***@x" }),
                    },
                    { label: "fails", apply: () => answer({ kind: "failed", message: "No." }) },
                ];
            }),
    });

    /** The shell's sign-in to the account, as one caller begins it. */
    const signInFor = (by: string) => ({
        serverSignInBegin: (_account: string, _way?: unknown) =>
            hold<ServerSignInStep<{ readonly attemptId: string; readonly host: string }>>(
                "signInBegin",
                by,
                (answer) => [
                    {
                        label: "opens",
                        apply: () => {
                            world.attemptsMade += 1;
                            const attemptId = `attempt-${String(world.attemptsMade)}`;
                            world.attempts.set(attemptId, { by, cancelled: false });
                            answer({ ok: true, value: { attemptId, host: "auth.example" } });
                        },
                    },
                    {
                        label: "fails",
                        apply: () =>
                            answer({ ok: false, code: "failed", message: "Couldn't open." }),
                    },
                ],
            ),
        serverSignInFinish: (attemptId: string) =>
            hold<ServerSignInStep<null>>(`signInFinish ${attemptId}`, by, (answer) => {
                const attempt = world.attempts.get(attemptId);
                const cancelled = {
                    label: "cancelled",
                    apply: () =>
                        answer({
                            ok: false,
                            code: "cancelled",
                            message: "Signing in was cancelled.",
                        }),
                };
                if (!attempt || attempt.cancelled) return [cancelled];
                const as = (account: Email): Outcome => ({
                    label: `signs in as ${account}`,
                    apply: () => {
                        world.holder = account;
                        world.signIns += 1;
                        if (by === "flow") model.heardAs = account;

                        answer({ ok: true, value: null });
                    },
                });
                return [
                    as(A),
                    as(B),
                    {
                        label: "fails",
                        apply: () => answer({ ok: false, code: "denied", message: "Denied." }),
                    },
                    cancelled,
                ];
            }),
        serverSignInCancel: (attemptId: string) => {
            const attempt = world.attempts.get(attemptId);
            if (attempt) attempt.cancelled = true;
            return Promise.resolve();
        },
    });

    /** The shell's word on every server's sign-in, read when asked. */
    const sessionListeners = new Set<() => void>();
    const sessionsHost = {
        get: () =>
            hold<readonly ServerSession[]>("sessionsRead", "sessions", (answer) => [
                {
                    label: "answers",
                    apply: () =>
                        answer(
                            [...world.sessions].map(([connectionId, session]) => ({
                                connectionId,
                                state: session.state,
                                ...(session.state === "signedOut"
                                    ? { message: "Your sign-in to this server ended." }
                                    : {}),
                            })),
                        ),
                },
            ]),
        subscribe(listener: () => void) {
            sessionListeners.add(listener);
            return () => void sessionListeners.delete(listener);
        },
    };

    /** A server's own answer to `GET /v0/server/access`. */
    const fetchFake = (input: string | URL | Request): Promise<Response> => {
        const url = String(input instanceof Request ? input.url : input);
        const match = /\/connections\/([^/]+)\/(?:api\/)?v0\/server\/access$/u.exec(url);
        if (!match) return new Promise(() => undefined);
        const connectionId = match[1]!;
        return hold<Response>(`access ${connectionId}`, "directory", (answer, fail) => [
            {
                label: "answers",
                apply: () => {
                    const session = world.sessions.get(connectionId);
                    const name = happyCloudServerNameOf(connectionId);
                    const server = name === undefined ? undefined : serverNamed(name);
                    if (session?.state !== "signedIn" || !session.account || !server)
                        return answer(new Response("", { status: 401 }));
                    const access = server.members.get(session.account);
                    answer(
                        access === undefined
                            ? Response.json({ code: "forbidden" }, { status: 403 })
                            : Response.json({ access }),
                    );
                },
            },
            { label: "can't be reached", apply: () => fail(new TypeError("Failed to fetch")) },
        ]);
    };

    /*
     * What the test knows of the flow, from its steps, and what it owes.
     */
    const model = {
        screen: { kind: "closed" } as HappyCloudFlowScreen,
        tickets: new Map<
            number,
            {
                readonly effect: HappyCloudFlowEffect;
                readonly at: number;
                readonly epoch: number;
                /** The account the flow acted as when it was given out. */
                readonly actingAs: Email | undefined;
                /** How many changes of account the window had heard of then. */
                readonly changes: number;
                /** Issued for a screen with the account's list under it. */
                readonly listed: boolean;
                answers: number;
                readonly calls: Map<string, number>;
                /** How many times the account was signed in when it was given out. */
                readonly signIns: number;
                /** How many of those sign-ins the window was told of by its last call. */
                heard: number;
            }
        >(),
        /** Bumped whenever something outside the flow replaced the account. */
        epoch: 0,
        /** The invitation signed the account out, and nobody in again yet. */
        signedOutUnder: false,
        /** The account the window last heard was signed in. */
        heardAs: undefined as Email | undefined,
        /**
         * Servers whose sign-in again the person cancelled: the shell may
         * still issue its sign-in, which the window then hears of late.
         */
        signInsCancelled: new Set<string>(),
        /** How many changes of account the window heard of. */
        changes: 0,
        /** When the window last heard the account was signed in. */
        heardAt: -Infinity,
        /** The account the flow acts as: whoever was signed in when it last loaded. */
        account: undefined as Email | undefined,
        /** The last step: what a write or a report made during it belongs to. */
        last: undefined as
            | undefined
            | {
                  readonly before: HappyCloudFlowScreen;
                  readonly event: import("happy-desktop-state").HappyCloudFlowEvent;
                  readonly after: HappyCloudFlowScreen;
                  readonly effects: readonly HappyCloudFlowEffect[];
                  readonly taken: boolean;
              },
        /** Connections the flow's own tokens made, new to this app. */
        made: new Set<string>(),
        /** Connections taken up: by an answer the flow took, an open, an invitation, a selection. */
        takenUp: new Set<string>(),
        removed: new Set<string>(),
        joined: new Map<string, number>(),
        created: new Set<string>(),
        signedInEvents: 0,
        signInsTold: 0,
        /** A sign-in again that finished on a waitlisted server the person is on. */
        signedInAgain: undefined as string | undefined,
        /** Whether the move being made may open the flow's screen. */
        opening: false,
    };
    hooks.step = (before, event, out) => {
        const [next, effects] = out;
        if (model.signedOutUnder && !covered()) {
            model.signedOutUnder = false;
            model.epoch += 1;
            model.heardAs = undefined;
            model.changes += 1;
        }
        const taken =
            event.type === "answer" && happyCloudFlowWaits(before.screen) === event.ticket;
        if (event.type === "answer") {
            const ticket = model.tickets.get(event.ticket);
            if (ticket) {
                ticket.answers += 1;
                if (ticket.answers > 1)
                    violated(`ticket ${String(event.ticket)} was answered twice`);
                if (
                    taken &&
                    ticket.listed &&
                    model.changes > ticket.changes &&
                    model.heardAs !== ticket.actingAs &&
                    ["home", "admitted", "created", "expired"].includes(event.result.type)
                )
                    violated(
                        `an answer (${event.result.type}) asked as an account since replaced was taken`,
                    );
            }
            // The same account signed in again since it was asked, and the
            // window was told: its refusal was the session before's, and is
            // asked again instead.
            if (
                taken &&
                ticket &&
                event.result.type === "expired" &&
                world.holder !== undefined &&
                world.holder === model.account &&
                world.heard > ticket.heard
            )
                violated(
                    `ticket ${String(event.ticket)} answered expired though ${world.holder} signed in again since`,
                );
            if (taken && event.result.type === "admitted") {
                const server = "server" in before.screen ? before.screen.server : undefined;
                if (server !== undefined) model.takenUp.add(happyCloudConnectionId(server));
            }
            if (taken && event.result.type === "created") model.created.add(event.result.server);
            // The flow acts as whoever the list it took says, or as nobody it knows.
            if (taken && event.result.type === "home")
                model.account = event.result.home.account?.email as Email | undefined;
            if (before.screen.kind === "keeping" && next.screen.kind === "reserved") {
                const connectionId = happyCloudConnectionId(before.screen.server);
                if (!waitlistStored.has(connectionId))
                    violated(
                        `You're on the waitlist shown for ${connectionId} before keep stored it`,
                    );
            }
        }
        if (event.type === "signedIn" && effects.some((effect) => effect.type === "load"))
            model.signedInEvents += 1;
        for (const effect of effects) {
            if (!("ticket" in effect)) continue;
            model.tickets.set(effect.ticket, {
                effect,
                at: Date.now(),
                epoch: model.epoch,
                actingAs: model.account,
                changes: model.changes,
                listed: "home" in next.screen ? next.screen.home !== undefined : true,
                answers: 0,
                calls: new Map(),
                signIns: world.signIns,
                heard: world.heard,
            });
        }
        for (const effect of effects) {
            if (effect.type === "open") model.takenUp.add(happyCloudConnectionId(effect.server));
            // Each keep stores its own.
            if (effect.type === "keep")
                waitlistStored.delete(happyCloudConnectionId(effect.server));
        }
        model.last = { before: before.screen, event, after: next.screen, effects, taken };
        coverage.set(next.screen.kind, (coverage.get(next.screen.kind) ?? 0) + 1);
        if (taken && event.type === "answer") {
            const key = `${before.screen.kind}←${event.result.type}${event.result.type === "admitted" ? ` ${event.result.access}` : ""}`;
            coverage.set(key, (coverage.get(key) ?? 0) + 1);
        }
        for (const effect of effects)
            coverage.set(`effect ${effect.type}`, (coverage.get(`effect ${effect.type}`) ?? 0) + 1);
        if (process.env.HAPPY_CLOUD_ORDERING_TRACE === "1")
            log.push(
                `      · ${event.type}${event.type === "answer" ? ` ${String(event.ticket)} ${event.result.type}${taken ? "" : " (not taken)"}` : ""}: ${before.screen.kind} → ${next.screen.kind}${effects.length ? ` [${effects.map((effect) => effect.type + ("ticket" in effect ? ` ${String(effect.ticket)}` : "")).join(", ")}]` : ""}`,
            );
        model.screen = next.screen;
    };

    /** The window is told the account was signed in. */
    const heardSignIn = (): void => {
        world.heard = world.signIns;
        // Replaced once the window hears of another account: until then
        // what it takes is the shell's race, not the flow's.
        if (world.holder !== model.account) model.epoch += 1;
        model.heardAs = world.holder;
        model.heardAt = Date.now();
        model.changes += 1;
        model.signedOutUnder = false;
    };

    /** Whether something outside the flow is drawn over it. */
    let sheet = false;
    const covered = (): boolean => invite.get() !== undefined || sheet;

    /** A call to the shell the flow made: only for the ticket it waits for, with nothing over it. */
    function flowCall(kind: string, server: string | undefined): void {
        if (covered()) violated(`${kind} for ${String(server)} was made while covered`);
        const waits = happyCloudFlowWaits(model.screen);
        const ticket = waits === undefined ? undefined : model.tickets.get(waits);
        const effect = ticket?.effect;
        const about =
            effect === undefined
                ? undefined
                : effect.type === "create"
                  ? effect.name
                  : "server" in effect
                    ? effect.server
                    : undefined;
        const types: Record<string, string> = {
            create: "create",
            token: "ask",
            ask: "ask",
            enter: "enter",
            keep: "keep",
        };
        if (!ticket || effect?.type !== types[kind] || about !== server) {
            violated(
                `${kind} for ${String(server)} was made for a ticket the flow no longer awaits`,
            );
            return;
        }
        // Made again only once the window heard the account was signed in
        // again since: the session it was refused under was replaced.
        const last = ticket.calls.get(kind);
        if (last !== undefined && last === world.heard)
            violated(`${kind} for ${String(server)} was made twice for one ticket`);
        ticket.calls.set(kind, world.heard);
        ticket.heard = world.heard;
    }

    /** The flow removes a connection it made: never one in use, and only once. */
    function removalCheck(name: string): void {
        const connectionId = happyCloudConnectionId(name);
        const entry = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === connectionId);
        if (entry && directory.get().activeHappyAgentId === entry.id)
            violated(`${connectionId} was removed while selected`);
        if (model.takenUp.has(connectionId))
            violated(`${connectionId} was removed after it was taken up`);
        if (model.removed.has(connectionId)) violated(`${connectionId} was removed twice`);
        if (
            world.calls.some(
                (call) =>
                    call.by === "flow" &&
                    call.server === name &&
                    call.label.startsWith("serverConnect"),
            ) ||
            asking.has(connectionId)
        )
            violated(`${connectionId} was removed before its last ask settled`);
        model.removed.add(connectionId);
        model.made.delete(connectionId);
    }

    /** The account is signed out only by the model's `signOut`, and only as the flow's account. */
    function signOutCheck(): void {
        if (!model.last?.effects.some((effect) => effect.type === "signOut"))
            violated("the account was signed out without the flow's signOut");
        // The person's own "Use another account" leaves whoever is signed in.
        const asked =
            model.last?.event.type === "back" || model.last?.event.type === "anotherAccount";
        if (asked || world.holder === undefined) return;
        const event = model.last?.event;
        const ticket = event?.type === "answer" ? model.tickets.get(event.ticket) : undefined;
        // Signed in again after the session the flow found ended, and the
        // window already told: that refusal is asked again, never signed out.
        if (ticket && world.heard > ticket.heard)
            violated(
                `${world.holder}, signed in again since, was signed out for an earlier session's expiry`,
            );
        if (world.holder === model.account && (!ticket || world.signIns === ticket.signIns)) return;
        // The shell signed someone in that the window has not heard of yet:
        // its sign-out ends whichever session it holds. Only the host can
        // tell sessions apart there.
        if (world.signIns > world.heard) {
            hostRaces += 1;
            return;
        }
        violated(`${world.holder} was signed out by a flow acting as ${String(model.account)}`);
    }

    /*
     * The window: the real stores, wired as the renderer wires them.
     */
    const storage = new Map<string, string>();
    const localStorageFake = {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
    } as Storage;
    vi.stubGlobal("localStorage", localStorageFake);
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", { visibilityState: "visible", hasFocus: () => true });
    vi.stubGlobal("fetch", fetchFake);

    // The world before the window opens.
    world.homeRead = rng() % 2 === 0;
    world.keyring = rng() % 5 !== 0;
    world.waitlist.set(A, rng() % 2 === 0);
    world.waitlist.set(B, rng() % 2 === 0);
    serverAdd("alpha", [
        [A, "active"],
        [B, "banned"],
    ]);
    serverAdd("bravo", [[A, "waitlisted"]]);
    serverAdd("carol", [
        [B, "active"],
        [A, "waitlisted"],
    ]);
    if (rng() % 2 === 0) world.holder = A;
    model.heardAs = world.holder;
    // Kept from an earlier run: a reservation, its sign-in being restored or not.
    if (rng() % 2 === 0) {
        world.sessions.set("cloud-bravo", {
            state: rng() % 2 === 0 ? "restoring" : "signedIn",
            account: A,
        });
        storage.set("happy.cloud.waitlist.v1", JSON.stringify({ "cloud-bravo": "waitlisted" }));
    }
    if (rng() % 3 === 0) world.sessions.set("cloud-alpha", { state: "signedIn", account: A });

    const sessions = serverSessionsStoreCreate(sessionsHost);
    const waitlistStore = desktopCloudWaitlistStoreCreate({
        storage: localStorageFake,
        open: () => undefined,
    });
    /** Every server the waitlist was told waits its turn, by connection ID. */
    const waitlistStored = new Set<string>();
    const waitlist: typeof waitlistStore = {
        ...waitlistStore,
        waitlisted: (connectionId) => {
            waitlistStored.add(connectionId);
            return waitlistStore.waitlisted(connectionId);
        },
    };
    const runtime: DesktopRuntimeStore = {
        get: () => ({
            phase: "off",
            directHttpUrl: "http://direct",
            targets: [],
            update: { status: "idle" },
        }),
        subscribe: () => () => undefined,
    } as unknown as DesktopRuntimeStore;
    let connect!: ReturnType<typeof desktopCloudConnectStoreCreate>;
    const directoryBridge = quiet<HappyDesktopBridge>({
        happyCloud: cloudFor("directory"),
        browserOpenSubscribe: () => () => undefined,
    });
    const directory = happyAgentDirectoryStoreCreate(directoryBridge, runtime, {
        cloudHostFor: () => quiet(),
        conversationOpen: () => undefined,
        groupOpen: () => undefined,
        groupForget: () => undefined,
        subtasksForget: () => undefined,
        modelPreferencePersistence: () => quiet({ read: () => undefined }),
        terminalColorScheme: () => "light",
        cloud: true,
        servers: serverSourceHostCreate(
            desktopCloudServerSignInCreate(
                {
                    signInBegin: (connectionId) =>
                        signInFor("server").serverSignInBegin(connectionId),
                    signInFinish: signInFor("server").serverSignInFinish,
                    signInCancel: signInFor("server").serverSignInCancel,
                },
                cloudFor("server"),
                {
                    renewed: () => {
                        // Heard, though not as another account: the shell
                        // ends its session again as it issues the server's.
                        world.heard = world.signIns;
                        connect.accountRenewed();
                    },
                    signedIn: () => {
                        heardSignIn();
                        connect.accountChanged("signedIn");
                    },
                },
            ),
        ),
        serverSessions: sessions,
        waitlist,
        signInEnded: (happyAgentId: string, result: { readonly ok: boolean }) => {
            if (!result.ok) return;
            const before = directory.get();
            const entry = before.happyAgents.find((candidate) => candidate.id === happyAgentId);
            if (entry?.remoteId !== undefined) connect.serverSignedIn(entry.remoteId);
            const waiting =
                entry?.access?.state === "waitlisted" ||
                (entry?.remoteId !== undefined && waitlist.remembered(entry.remoteId));
            // The person is still on it: nothing of the flow's stands over
            // it but its own reservation.
            const screen = model.screen;
            const over =
                screen.kind !== "closed" &&
                screen.kind !== "entered" &&
                !("server" in screen && happyCloudConnectionId(screen.server) === entry?.remoteId);
            if (waiting && before.activeHappyAgentId === happyAgentId && !over)
                model.signedInAgain = entry?.remoteId;
            desktopCloudSignedInAgain(before, happyAgentId, {
                remembered: waitlist.remembered,
                waitlistShow: connect.waitlistShow,
            });
        },
    } as unknown as HappyAgentDirectoryDeps);
    const directoryStop = directory.subscribe(() => undefined);
    // A server selected is taken up: nothing of the flow's removes it.
    const selectionFollow = (): void => {
        const snapshot = directory.get();
        const entry = snapshot.happyAgents.find(
            (candidate) => candidate.id === snapshot.activeHappyAgentId,
        );
        if (entry?.remoteId !== undefined) model.takenUp.add(entry.remoteId);
    };
    const selectionStop = directory.subscribe(selectionFollow);
    if (rng() % 2 === 0) directory.happyAgentActivate("local");

    const inApp = (connectionId: string): boolean =>
        directory.get().happyAgents.some((entry) => entry.remoteId === connectionId);
    /** The flow's asks out, by connection: none of them may find its connection removed. */
    const asking = new Map<string, number>();
    const asked = <T>(connectionId: string, work: Promise<T>): Promise<T> => {
        asking.set(connectionId, (asking.get(connectionId) ?? 0) + 1);
        return work.finally(() => {
            const left = (asking.get(connectionId) ?? 1) - 1;
            if (left === 0) asking.delete(connectionId);
            else asking.set(connectionId, left);
        });
    };
    const cloudServerOpen = (connectionId: string): void => {
        const entry = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === connectionId);
        if (entry) directory.happyAgentActivate(entry.id);
    };
    const reports: DesktopCloudConnectReport[] = [];
    const flowBridge = signInFor("flow");
    connect = desktopCloudConnectStoreCreate({
        cloud: cloudFor("flow"),
        bridge: flowBridge,
        memory: desktopCloudSignInMemoryCreate(localStorageFake),
        inApp,
        sessions,
        servers: {
            ask: (connectionId) => {
                flowCall("ask", happyCloudServerNameOf(connectionId));
                return asked(connectionId, directory.happyAgentCloudAsk!(connectionId));
            },
            keep: (connectionId, created, gate) => {
                const name = happyCloudServerNameOf(connectionId);
                // Whatever the gate is, the write behind it is checked as it is let through.
                const watched = ((...args: unknown[]) => {
                    const [write] = args;
                    if (typeof write === "function")
                        return (gate as unknown as (w: () => unknown) => unknown)(() => {
                            flowCall("keep", name);
                            return (write as () => unknown)();
                        });
                    const wanted = (gate as unknown as () => boolean)();
                    if (wanted) flowCall("keep", name);
                    return wanted;
                }) as typeof gate;
                return directory.happyAgentCloudKeep!(connectionId, created, watched);
            },
            enter: (connectionId, created) => {
                flowCall("enter", happyCloudServerNameOf(connectionId));
                return directory.happyAgentCloudEnter!(connectionId, created);
            },
            open: (connectionId) => {
                const name = happyCloudServerNameOf(connectionId);
                if (
                    name !== undefined &&
                    model.made.has(connectionId) &&
                    !model.created.has(name) &&
                    (model.joined.get(connectionId) ?? 0) === 0
                )
                    violated(`${connectionId} was joined and opened but never told as joined`);
                cloudServerOpen(connectionId);
            },
            forget: (connectionId) => directory.happyAgentCloudForget!(connectionId),
            signInShow: cloudServerOpen,
        },
        report: (report) => {
            reports.push(report);
            if (covered() && report.kind !== "signInFailed")
                violated(`${report.kind} was told while covered`);
            if (report.kind === "serverJoined") {
                const told = (model.joined.get(report.connectionId) ?? 0) + 1;
                model.joined.set(report.connectionId, told);
                if (told > 1) violated(`${report.connectionId} was told as joined twice`);
            }
            if (report.kind === "signInCompleted") {
                model.signInsTold += 1;
                if (model.signInsTold > model.signedInEvents)
                    violated("a sign-in was told as completed more often than it happened");
            }
            if (report.kind === "serverCreated") {
                const last = model.last;
                if (
                    !last?.taken ||
                    last.event.type !== "answer" ||
                    model.tickets.get(last.event.ticket)?.effect.type !== "create"
                )
                    violated("a create was told that the flow did not take");
            }
        },
    });
    const invite = desktopCloudInviteStoreCreate({
        cloud: cloudFor("invite"),
        bridge: signInFor("invite"),
        inApp,
        connect: (connectionId, wanted) =>
            directory.happyAgentCloudConnect!(connectionId, undefined, wanted),
        left: (connectionId) => desktopCloudServerLeft(sessions, connectionId, 5_000),
        entered: () => {
            lastEntered = true;
            model.opening = true;
            connect.connectCancel();
            model.opening = false;
        },
        accountChanged: (change) => {
            if (change === "signedIn") heardSignIn();
            connect.accountChanged(change);
        },
        adopt: (connectionId) => {
            model.takenUp.add(connectionId);
            connect.connectionAdopt(connectionId);
        },
    });
    const adoptStop = desktopCloudSelectionAdopt(directory, connect.connectionAdopt);
    const coveredFollow = (): void => connect.coveredUpdate(covered());
    const inviteStop = invite.subscribe(coveredFollow);
    coveredFollow();

    /*
     * The moves.
     */
    const view = () => connect.get();
    const entries = () => directory.get().happyAgents.filter((entry) => entry.remoteId);
    const names = ["delta", "alpha", "echo", "x", "delt", ""];
    const possible = (kind: MoveKind): boolean => {
        const shown = view();
        const shownInvite = invite.get();
        // Under an invitation or a sheet, the person acts on that alone.
        if (PERSON.has(kind) && covered()) return false;
        if (COVER.has(kind) && sheet && kind !== "sheet") return false;
        switch (kind) {
            case "open":
            case "serversShow":
            case "focus":
            case "rail":
            case "inviteOpen":
            case "sheet":
            case "time":
            case "drain":
            case "admit":
            case "accountEnd":
                return true;
            case "signIn":
                return shown?.kind === "welcome";
            case "cancel":
            case "back":
                return shown !== undefined;
            case "confirm":
                return shown?.kind === "failed";
            case "pick":
            case "createOpen":
                return shown?.kind === "servers" && shown.servers.status === "ready";
            case "retry":
                return shown?.kind === "servers" && shown.servers.status === "error";
            case "name":
            case "submit":
                return shown?.kind === "create" && shown.waitlist?.joined !== true;
            case "signInAgain":
                return entries().some(
                    (entry) => entry.signIn !== undefined && entry.signIn.phase !== "browser",
                );
            case "signInAgainCancel":
                return entries().some((entry) => entry.signIn?.phase === "browser");
            case "keptOpen":
                return entries().some((entry) => entry.access?.state === "waitlisted");
            case "inviteJoin":
                return shownInvite?.kind === "offered" && shownInvite.signedIn;
            case "inviteSignIn":
                return shownInvite?.kind === "offered" && !shownInvite.signedIn;
            case "inviteSignInSame":
                // An invitation signs in again as the account the flow acts
                // as, while the flow waits with calls out.
                return (
                    model.account !== undefined &&
                    shownInvite === undefined &&
                    happyCloudFlowWaits(model.screen) !== undefined &&
                    world.calls.some((call) => call.by === "flow")
                );
            case "inviteSignInCancel":
                return shownInvite?.kind === "signingIn";
            case "inviteSwitch":
                return shownInvite?.kind === "mismatch";
            case "inviteRetry":
                return shownInvite?.kind === "failed";
            case "inviteServerOpen":
                return shownInvite?.kind === "closed" && shownInvite.server !== undefined;
            case "inviteClose":
                return shownInvite !== undefined && shownInvite.kind !== "leaving";
            case "inviteLeft":
                return shownInvite?.kind === "leaving";
            case "settle":
                return world.calls.length > 0;
            case "notice":
                return world.notices > 0;
            case "land":
                return hooks.connections.some((record) => !record.disposed);
            case "serverSessionEnd":
                return [...world.sessions.values()].some((session) => session.state === "signedIn");
            case "restored":
                return [...world.sessions.values()].some(
                    (session) => session.state === "restoring",
                );
        }
    };
    const WEIGHTS: readonly [MoveKind, number][] = [
        ["open", 30],
        ["signIn", 40],
        ["cancel", 10],
        ["confirm", 30],
        ["back", 20],
        ["pick", 50],
        ["createOpen", 25],
        ["name", 40],
        ["submit", 40],
        ["retry", 20],
        ["focus", 10],
        ["serversShow", 5],
        ["rail", 20],
        ["signInAgain", 40],
        ["signInAgainCancel", 10],
        ["keptOpen", 30],
        ["inviteOpen", 8],
        ["inviteJoin", 30],
        ["inviteSignIn", 30],
        ["inviteSignInSame", 60],
        ["inviteSignInCancel", 5],
        ["inviteSwitch", 20],
        ["inviteRetry", 10],
        ["inviteServerOpen", 10],
        ["inviteClose", 15],
        ["inviteLeft", 60],
        ["sheet", 6],
        ["settle", 400],
        ["notice", 80],
        ["time", 25],
        ["land", 25],
        ["admit", 4],
        ["serverSessionEnd", 4],
        ["restored", 30],
        ["accountEnd", 2],
        ["drain", 6],
    ];
    const moveChoose = (): Move => {
        // A person mostly lets what they started go on: while the flow waits,
        // they act a fraction as often.
        const patient = happyCloudFlowWaits(model.screen) !== undefined;
        const open = WEIGHTS.filter(([kind]) => possible(kind)).map(
            ([kind, weight]): [MoveKind, number] => {
                if (kind === "sheet" && sheet) return [kind, 60];
                // Something covering the flow while it waits is what most often
                // goes wrong, so it comes more often then.
                if (patient && (kind === "inviteOpen" || kind === "sheet"))
                    return [kind, weight * 6];
                if (patient && PERSON.has(kind)) return [kind, Math.ceil(weight / 8)];
                return [kind, weight];
            },
        );
        const total = open.reduce((sum, [, weight]) => sum + weight, 0);
        let at = rng() % total;
        let kind: MoveKind = open[0]![0];
        for (const [candidate, weight] of open) {
            if (at < weight) {
                kind = candidate;
                break;
            }
            at -= weight;
        }
        const flushRoll = rng() % 10;
        return {
            kind,
            r: [rng(), rng(), rng()],
            flush:
                kind === "time" || kind === "drain"
                    ? 99
                    : flushRoll < 3
                      ? 0
                      : flushRoll < 6
                        ? 1 + (flushRoll % 4)
                        : 99,
        };
    };

    /** Settles one outstanding call: the `r`th, its `o`th outcome. */
    const settleOne = (r: number, o: number): string => {
        const index = r % world.calls.length;
        const call = world.calls[index]!;
        const outcomes = call.outcomes();
        // Each outcome can happen; the first, the call doing what it was asked, most often.
        const outcome = o % 2 === 0 ? outcomes[0]! : pick(outcomes, o >>> 1);
        world.calls.splice(index, 1);
        // Who holds the account could not be read: the flow cannot tell a
        // renewal from a replacement, and replaces.
        if (call.by === "flow" && (call.label === "accountRead" || call.label === "homeRead"))
            whoUnread = outcome.label !== "answers";
        outcome.apply();
        return `${call.by} ${call.label} ${outcome.label}`;
    };
    const noticeOne = (): void => {
        world.notices -= 1;
        for (const listener of [...sessionListeners]) listener();
    };
    const flush = async (turns: number): Promise<void> => {
        if (turns >= 99) {
            await vi.advanceTimersByTimeAsync(0);
            for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
            return;
        }
        for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
    };

    /** Every call settled, every notice told, any number of times, then `ms` of time. */
    const settleAll = async (r: () => number): Promise<void> => {
        for (let round = 0; round < 400; round += 1) {
            await flush(99);
            if (world.calls.length === 0 && world.notices === 0) return;
            if (world.notices > 0) {
                noticeOne();
                log.push("    sessions changed");
            } else log.push(`    ${settleOne(r(), r())}`);
        }
    };
    const drain = async (r: () => number): Promise<void> => {
        for (let round = 0; round < 6; round += 1) {
            await settleAll(r);
            await vi.advanceTimersByTimeAsync(50_000);
        }
        await settleAll(r);
    };

    const apply = async (move: Move): Promise<string> => {
        const [r1, r2, r3] = move.r;
        const shown = view();
        switch (move.kind) {
            case "open": {
                const how = r1 % 3;
                model.opening = true;
                if (how === 0) connect.connectOpen();
                else if (how === 1) connect.welcomeConnectOpen();
                else connect.setupServersOpen();
                model.opening = false;
                return ["connectOpen", "welcomeConnectOpen", "setupServersOpen"][how]!;
            }
            case "signIn": {
                const way = pick(["apple", "google", "github"] as const, r1);
                connect.signInStart(way);
                return `signInStart ${way}`;
            }
            case "cancel":
                connect.connectCancel();
                return "connectCancel";
            case "confirm":
                connect.connectConfirm();
                return "connectConfirm";
            case "back":
                connect.back();
                return "back";
            case "pick": {
                if (shown?.kind !== "servers" || shown.servers.status !== "ready")
                    return "pick: none";
                const server =
                    shown.servers.servers[r1 % Math.max(1, shown.servers.servers.length)];
                if (!server) return "pick: none";
                connect.serverPick(server.id);
                return `serverPick ${server.name}`;
            }
            case "createOpen":
                connect.createOpen();
                return "createOpen";
            case "name": {
                const edits = 1 + (r2 % 3);
                const typed: string[] = [];
                for (let edit = 0; edit < edits; edit += 1) {
                    const name = pick(names, r1 + edit * r3);
                    connect.createNameUpdate(name);
                    typed.push(name);
                }
                // Half the time the person stops typing, long enough for the check.
                if (r3 % 2 === 0) {
                    await vi.advanceTimersByTimeAsync(800);
                    return `createNameUpdate ${typed.join(" → ")}, then a pause`;
                }
                return `createNameUpdate ${typed.join(" → ")}`;
            }
            case "submit":
                connect.serverCreate();
                return "serverCreate";
            case "retry":
                connect.serversRetry();
                return "serversRetry";
            case "focus":
                connect.serversRefresh();
                window.dispatchEvent(new Event("focus"));
                return "window focus";
            case "serversShow":
                model.opening = true;
                connect.serversShow();
                model.opening = false;
                return "serversShow";
            case "rail": {
                const all = directory.get().happyAgents;
                const entry = pick(all, r1);
                const name =
                    entry.remoteId === undefined
                        ? undefined
                        : happyCloudServerNameOf(entry.remoteId);
                model.opening = true;
                if (desktopReservationShown(entry) && name !== undefined)
                    connect.waitlistShow(name);
                else directory.happyAgentActivate(entry.id);
                model.opening = false;
                return `rail ${entry.id}`;
            }
            case "signInAgain": {
                const candidates = entries().filter(
                    (entry) => entry.signIn !== undefined && entry.signIn.phase !== "browser",
                );
                const entry = pick(candidates, r1);
                // Pressed on the server's own screen, which is the one on show.
                directory.happyAgentActivate(entry.id);
                if (entry.remoteId !== undefined) model.signInsCancelled.delete(entry.remoteId);
                directory.happyAgentSignIn!(entry.id);
                return `signInAgain ${entry.id}`;
            }
            case "signInAgainCancel": {
                const entry = pick(
                    entries().filter((candidate) => candidate.signIn?.phase === "browser"),
                    r1,
                );
                directory.happyAgentSignInCancel!(entry.id);
                if (entry.remoteId !== undefined) model.signInsCancelled.add(entry.remoteId);
                return `signInAgainCancel ${entry.id}`;
            }
            case "keptOpen": {
                const entry = pick(
                    entries().filter((candidate) => candidate.access?.state === "waitlisted"),
                    r1,
                );
                const name = happyCloudServerNameOf(entry.remoteId!)!;
                model.opening = true;
                connect.waitlistShow(name);
                model.opening = false;
                return `waitlistShow ${name}`;
            }
            case "inviteOpen": {
                const token = `token${String(r1 % 1000)}`;
                const name = pick(["alpha", "bravo", "carol", "golf"], r2);
                world.invites.set(token, name);
                invite.inviteOpen({ kind: "invite", token });
                return `inviteOpen ${name}`;
            }
            case "inviteJoin":
                invite.inviteJoin();
                return "inviteJoin";
            case "inviteSignIn":
                invite.inviteSignIn();
                return "inviteSignIn";
            case "inviteSignInSame": {
                // Opened, read, and signed in to as the same account, with
                // the flow's calls left out all along.
                const account = model.account!;
                const steps: string[] = [];
                const settleInvite = async (label: string, outcome?: string): Promise<boolean> => {
                    await flush(99);
                    const index = world.calls.findIndex(
                        (call) => call.by === "invite" && call.label.startsWith(label),
                    );
                    if (index < 0) return false;
                    const call = world.calls[index]!;
                    const chosen = call
                        .outcomes()
                        .find((candidate) => outcome === undefined || candidate.label === outcome);
                    if (!chosen) return false;
                    world.calls.splice(index, 1);
                    chosen.apply();
                    steps.push(`invite ${call.label} ${chosen.label}`);
                    return true;
                };
                const name = pick(["alpha", "bravo", "carol", "golf"], r1);
                const token = `same${String(r2 % 1000)}`;
                world.invites.set(token, name);
                invite.inviteOpen({ kind: "invite", token });
                await settleInvite("serversList");
                await settleInvite("invitePreview");
                await flush(99);
                const offered = invite.get();
                if (offered?.kind !== "offered" || offered.signedIn)
                    return `inviteOpen ${name}, ${steps.join(", ")}: no sign-in offered`;
                invite.inviteSignIn();
                if (!(await settleInvite("signInBegin", "opens")))
                    return `inviteOpen ${name}, ${steps.join(", ")}, inviteSignIn: not begun`;
                await settleInvite("signInFinish", `signs in as ${account}`);
                coverage.set(
                    "same account again under an invitation",
                    (coverage.get("same account again under an invitation") ?? 0) + 1,
                );
                return `inviteOpen ${name}, ${steps.join(", ")} again, with the flow's calls out`;
            }
            case "inviteSignInCancel":
                invite.inviteSignInCancel();
                return "inviteSignInCancel";
            case "inviteSwitch":
                invite.inviteAccountSwitch();
                return "inviteAccountSwitch";
            case "inviteRetry":
                invite.inviteRetry();
                return "inviteRetry";
            case "inviteServerOpen":
                invite.inviteServerOpen();
                return "inviteServerOpen";
            case "inviteClose":
                invite.inviteClose();
                return "inviteClose";
            case "inviteLeft": {
                const leaving = invite.get();
                if (leaving?.kind === "leaving") invite.inviteLeft(leaving.invitation);
                return "inviteLeft";
            }
            case "sheet":
                sheet = !sheet;
                coveredFollow();
                return sheet ? "sheet opens" : "sheet closes";
            case "settle":
                return settleOne(r1, r2);
            case "notice":
                noticeOne();
                return "sessions changed";
            case "time": {
                // Mostly a moment, sometimes long enough for a limit to run out.
                const ms = pick(
                    [50, 300, 800, 2_000, 5_000, 10_000, 20_000, 46_000],
                    Math.min(r1 % 8, r2 % 8),
                );
                await vi.advanceTimersByTimeAsync(ms);
                return `${String(ms)} ms pass`;
            }
            case "land": {
                const open = hooks.connections.filter((record) => !record.disposed);
                const record = pick(open, r1);
                const connectionId = record.happyAgentId.replace(/^connection:/u, "");
                const session = world.sessions.get(connectionId);
                const name = happyCloudServerNameOf(connectionId);
                const server = name === undefined ? undefined : serverNamed(name);
                const access =
                    session?.state === "signedIn" && session.account
                        ? server?.members.get(session.account)
                        : undefined;
                if (access === "waitlisted" || access === "banned") {
                    record.deps.unavailable?.(
                        new Error("Refused.", {
                            cause: new HappyAgentApiError(
                                403,
                                "Refused.",
                                access === "waitlisted" ? "server_waitlisted" : "server_banned",
                                null,
                            ),
                        }),
                    );
                    return `${connectionId} is refused: ${access}`;
                }
                if (access !== "active") return `${connectionId} does not answer`;
                record.session = sessionFake();
                record.deps.changed();
                return `${connectionId} lands`;
            }
            case "admit": {
                const server = pick(world.servers, r1);
                const account = pick([A, B] as const, r2);
                if (!server.members.has(account)) return "admit: none";
                server.members.set(account, "active");
                return `${server.name} lets ${account} in`;
            }
            case "serverSessionEnd": {
                const signedIn = [...world.sessions].filter(
                    ([, session]) => session.state === "signedIn",
                );
                const [connectionId] = pick(signedIn, r1);
                world.sessions.set(connectionId, { state: "signedOut" });
                sessionChanged();
                return `${connectionId}'s own sign-in ends`;
            }
            case "restored": {
                const restoring = [...world.sessions].filter(
                    ([, session]) => session.state === "restoring",
                );
                const [connectionId, session] = pick(restoring, r1);
                const state = r2 % 3 === 0 ? "signedOut" : "signedIn";
                world.sessions.set(connectionId, { ...session, state });
                sessionChanged();
                return `${connectionId} restored: ${state}`;
            }
            case "accountEnd":
                world.holder = undefined;
                return "the account's session ends";
            case "drain": {
                const drainRng = rngCreate(r1);
                await drain(drainRng);
                quiescentCheck();
                return "everything settles";
            }
        }
    };

    /*
     * The checks.
     */

    /** Every ticket the flow waits for is answered within its limit, while nothing covers it. */
    const limitCheck = (): void => {
        if (covered()) return;
        // Who signed in is still being read: the flow hears nothing until then.
        if (Date.now() <= model.heardAt + 10_000 + 50) return;
        const waits = happyCloudFlowWaits(model.screen);
        if (waits === undefined) return;
        const ticket = model.tickets.get(waits);
        if (!ticket) return;
        const limit = LIMITS[ticket.effect.type] ?? 0;
        if (Date.now() > ticket.at + limit + 50)
            violated(
                `${model.screen.kind} waited ${String(Date.now() - ticket.at)} ms for ${ticket.effect.type}, past its limit`,
            );
    };

    /** Once everything has settled: nothing waits for nothing. */
    function quiescentCheck(): void {
        limitCheck();
        if (!covered()) {
            const shown = view();
            if (shown?.kind === "create" && shown.availability === "checking")
                violated(`the name ${shown.name} is left checking with nothing asked`);
            if (shown?.kind === "signingIn")
                violated("Signing in… is left with nothing outstanding");
        }
        for (const entry of entries())
            if (entry.signIn?.phase === "browser")
                violated(`${entry.id} is left on Signing in… with nothing outstanding`);
        if (!sessions.get().loaded)
            violated("the sessions are never read: the first read failed and none followed");
        for (const connectionId of model.made) {
            if (model.takenUp.has(connectionId) || model.removed.has(connectionId)) continue;
            const screen = model.screen;
            if ("server" in screen && happyCloudConnectionId(screen.server) === connectionId)
                continue;
            if (!inApp(connectionId)) continue;
            violated(
                `${connectionId}, made by the flow and taken up by nothing, was never removed`,
            );
        }
        const again = model.signedInAgain;
        if (again !== undefined && !covered()) {
            const screen = model.screen;
            const onIt = "server" in screen && happyCloudConnectionId(screen.server) === again;
            const entry = directory
                .get()
                .happyAgents.find((candidate) => candidate.remoteId === again);
            const opened =
                entry !== undefined &&
                directory.get().activeHappyAgentId === entry.id &&
                (entry.access === undefined || entry.signIn !== undefined);
            if (!onIt && !opened)
                violated(
                    `a sign-in again on ${again} ended on neither its reservation nor the server`,
                );
        }
    }

    /** A reservation on show stays, unless the person, the server, or another account moved it. */
    const reservationCheck = (
        move: Move,
        before: HappyCloudFlowScreen,
        epoch: number,
        account: Email | undefined,
    ): void => {
        if (before.kind !== "reserved") return;
        if (PERSON.has(move.kind) || move.kind === "drain") return;
        const after = model.screen;
        const server = before.server;
        if ("server" in after && after.server === server) return;
        if (after.kind === "entered" && after.server === server) return;
        // The account was replaced: a list under it is read again as the new one.
        if (model.epoch !== epoch && before.home !== undefined) return;
        // The account's session ended, or another's began: read again as whoever holds it.
        if (
            (after.kind === "signedOut" ||
                (after.kind === "loading" && before.home !== undefined)) &&
            (world.holder === undefined || world.holder !== account)
        )
            return;
        // Its own sign-in ended: the server itself, signed out.
        const session = world.sessions.get(happyCloudConnectionId(server));
        if (after.kind === "closed" && session?.state !== "signedIn") return;
        // Found ended while its own sign-in was being made again: the server
        // itself, whose sign-in, once made, brings the reservation back.
        const entry = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === happyCloudConnectionId(server));
        if (after.kind === "closed" && entry?.signIn?.phase === "browser") return;
        // Or cancelled as the shell issued it: the window was told it ended.
        if (after.kind === "closed" && model.signInsCancelled.has(happyCloudConnectionId(server)))
            return;
        // An invitation opened a server over it.
        if (after.kind === "closed" && COVER.has(move.kind)) return;
        if (after.kind === "closed" && lastEntered) return;
        // The account was signed in again and who it is could not be read.
        if (after.kind === "loading" && whoUnread && before.home !== undefined) return;
        // Or it was not read in time.
        const whoUnanswered = world.calls.some(
            (call) =>
                call.by === "flow" && (call.label === "accountRead" || call.label === "homeRead"),
        );
        if (after.kind === "loading" && whoUnanswered && before.home !== undefined) return;
        violated(`the reservation of ${server} gave way to ${after.kind} on its own`);
    };
    let lastEntered = false;
    let whoUnread = false;

    /*
     * The run.
     */
    const moves: Move[] = [];
    const count = plan.moves?.length ?? plan.count ?? 0;
    try {
        for (let index = 0; index < count; index += 1) {
            const move = plan.moves ? plan.moves[index]! : moveChoose();
            if (!possible(move.kind)) {
                moves.push(move);
                continue;
            }
            moves.push(move);
            const before = model.screen;
            const epoch = model.epoch;
            const account = model.account;
            const shownBefore = view();
            if (PERSON.has(move.kind) || COVER.has(move.kind)) model.signedInAgain = undefined;
            lastEntered = false;
            const at = log.length;
            log.push("");
            log[at] = await apply(move);
            await flush(move.flush);
            reservationCheck(move, before, epoch, account);
            if (
                shownBefore === undefined &&
                view() !== undefined &&
                !PERSON.has(move.kind) &&
                !model.opening
            ) {
                const screen = model.screen;
                const active = directory.get().activeHappyAgentId;
                const entry = directory
                    .get()
                    .happyAgents.find((candidate) => candidate.id === active);
                if (
                    !("server" in screen) ||
                    entry?.remoteId !== happyCloudConnectionId(screen.server)
                )
                    violated(`the flow's screen opened over ${String(active)} with nobody asking`);
            }
            if (move.flush >= 99) limitCheck();
            const failedView = view();
            if (
                failedView?.kind === "failed" &&
                failedView.message === "Keeping this server was stopped."
            )
                violated("a keep the flow still waited for was told it was stopped");
            if (violations.length > 0) throw new Violation(violations.join("\n"));
        }
        // The end: everything settles, and nothing is left waiting.
        const endRng = rngCreate(seed ^ 0x5bd1e995);
        if (covered()) {
            const leaving = invite.get();
            if (leaving && leaving.kind !== "leaving" && leaving.kind !== "joining")
                invite.inviteClose();
            await drain(endRng);
            const left = invite.get();
            if (left?.kind === "leaving") invite.inviteLeft(left.invitation);
            sheet = false;
            coveredFollow();
        }
        await drain(endRng);
        log.push("everything settles");
        quiescentCheck();
        if (violations.length > 0) throw new Violation(violations.join("\n"));
    } catch (error) {
        if (error instanceof Violation) {
            error.moves = moves;
            error.log = log;
        }
        throw error;
    } finally {
        hooks.step = undefined;
        hooks.connections.length = 0;
        inviteStop();
        selectionStop();
        adoptStop();
        directoryStop();
        world.calls.length = 0;
        vi.clearAllTimers();
        vi.unstubAllGlobals();
    }
    return { moves, log };
}

/** What a server's connection that landed shows: its workspace, connected. */
function sessionFake() {
    return {
        workspace: {
            get: () => ({
                list: {
                    projects: { type: "ready", value: [] },
                    bots: [],
                    botsCreating: [],
                    subtaskFailures: new Map(),
                    botFailures: new Map(),
                    tasks: [],
                    taskFailures: new Map(),
                },
                projectAdd: { status: "idle" },
            }),
            subscribe: () => () => undefined,
        },
        taskRepositories: () => undefined,
        connection: {
            get: () => ({ attempt: 0, connection: "connected", daemon: "ready" }),
            subscribe: () => () => undefined,
        },
    };
}

/** Whether a run of moves fails, and how. */
async function failure(seed: number, moves: readonly Move[]): Promise<string | undefined> {
    try {
        await run(seed, { moves });
        return undefined;
    } catch (error) {
        return error instanceof Violation ? error.message : String(error);
    }
}

/** Removes moves while the run still fails the same way, as far as is cheap. */
async function shrink(seed: number, moves: readonly Move[], message: string): Promise<Move[]> {
    let current = [...moves];
    const first = message.split("\n")[0]!;
    const same = (found: string | undefined) => found?.split("\n")[0] === first;
    let chunk = Math.max(1, Math.floor(current.length / 2));
    let budget = 3_000;
    while (chunk >= 1 && budget > 0) {
        let removed = false;
        const stride = chunk <= 2 ? 1 : chunk;
        for (let start = current.length - chunk; start >= 0 && budget > 0; start -= stride) {
            const candidate = [...current.slice(0, start), ...current.slice(start + chunk)];
            budget -= 1;
            if (same(await failure(seed, candidate))) {
                current = candidate;
                removed = true;
            }
        }
        if (!removed) chunk = Math.floor(chunk / 2);
    }
    return current;
}

afterEach(() => {
    vi.useRealTimers();
});

const seedsWanted = Number(process.env.HAPPY_CLOUD_ORDERING_SEEDS ?? "0");
const seedOne = process.env.HAPPY_CLOUD_ORDERING_SEED;
const SEEDS: readonly number[] =
    seedOne !== undefined
        ? [Number(seedOne)]
        : seedsWanted > 0
          ? Array.from({ length: seedsWanted }, (_, index) => index + 1)
          : Array.from({ length: 600 }, (_, index) => index + 1);
const MOVES = Number(process.env.HAPPY_CLOUD_ORDERING_MOVES ?? "300");

/** A violation's kind, without the names and numbers of one run. */
const kindOf = (message: string): string =>
    message
        .split("\n")[0]!
        .replace(
            /cloud-[a-z]+|ticket \d+|\d+ ms|[a-z]@example\.com|\b(alpha|bravo|carol|delta|echo|golf|delt)\b/gu,
            "…",
        );

it.runIf(process.env.HAPPY_CLOUD_ORDERING_SURVEY === "1")(
    "surveys what the ordering test finds over many seeds",
    { timeout: 3_600_000 },
    async () => {
        const found = new Map<string, { count: number; seeds: number[] }>();
        for (const seed of SEEDS) {
            vi.useFakeTimers({
                toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
            });
            try {
                await run(seed, { count: MOVES });
            } catch (error) {
                const kind =
                    error instanceof Violation ? kindOf(error.message) : `thrown: ${String(error)}`;
                const known = found.get(kind) ?? { count: 0, seeds: [] };
                known.count += 1;
                if (known.seeds.length < 5) known.seeds.push(seed);
                found.set(kind, known);
            } finally {
                vi.useRealTimers();
            }
        }
        console.log([...coverage].map(([key, count]) => `${key}: ${String(count)}`).join(", "));
        console.log(`sign-outs of a session the window had not heard of: ${String(hostRaces)}`);
        console.log(
            [...found]
                .sort((a, b) => b[1].count - a[1].count)
                .map(
                    ([kind, { count, seeds }]) =>
                        `${String(count)}× ${kind}  (seeds ${seeds.join(", ")})`,
                )
                .join("\n") || "nothing found",
        );
    },
);

it.skipIf(process.env.HAPPY_CLOUD_ORDERING_SURVEY === "1")(
    "keeps the connect flow's contract whatever order its answers come in",
    { timeout: 3_600_000 },
    async () => {
        for (const seed of SEEDS) {
            vi.useFakeTimers({
                toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
            });
            try {
                const { log } = await run(seed, { count: MOVES });
                if (process.env.HAPPY_CLOUD_ORDERING_LOG === "1")
                    console.log(`Seed ${String(seed)}:\n${log.join("\n")}`);
            } catch (error) {
                if (!(error instanceof Violation)) throw error;
                const shortest =
                    process.env.HAPPY_CLOUD_ORDERING_SHRINK === "0"
                        ? [...error.moves]
                        : await shrink(seed, error.moves, error.message);
                const replayed = await replay(seed, shortest);
                expect.fail(
                    `Seed ${String(seed)} broke the contract:\n${error.message}\n\n` +
                        `Its shortest run (${String(shortest.length)} moves):\n` +
                        replayed.map((line, index) => `  ${String(index + 1)}. ${line}`).join("\n"),
                );
            } finally {
                vi.useRealTimers();
            }
        }
    },
);

/** What a replay of `moves` did, move by move. */
async function replay(seed: number, moves: readonly Move[]): Promise<readonly string[]> {
    try {
        return (await run(seed, { moves })).log;
    } catch (error) {
        return error instanceof Violation ? [...error.log, `✗ ${error.message}`] : [String(error)];
    }
}
