import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    HappyCloudFlowEffect,
    HappyCloudFlowEvent,
    HappyCloudFlowScreen,
    HappyCloudInvitePreview,
    ServerAccess,
    ServerSession,
    ServerSignInStep,
} from "happy-desktop-state";
import type { CloudConnectView } from "happy-desktop-ui";
import type {
    DesktopHappyCloud,
    DesktopHappyCloudEmailCodeResult,
    HappyDesktopBridge,
} from "../shared/desktopContract";
import type { DesktopCloudConnectReport } from "./desktopCloudConnectStore";
import type { HappyAgentDirectoryDeps } from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";

/*
 * The connect flow's ordering test: the real driver, the real
 * `happyCloudFlowStep`, the real directory (`happyAgentCloudAsk`, `Keep`,
 * `Enter`, sign-in again), the real invitation store, the real sessions
 * store, the real waitlist store, and the renderer's own ways of opening a
 * server (`desktopCloudServerOpenerCreate`), over a fake host in which every
 * call is held until the test lets it go, in any order, with any answer.
 *
 * The host separates what the real one does at different moments, and the
 * test orders them freely: a call is sent with the account's credential as
 * it is when it is made; the host executes it later (a write happens, a
 * snapshot is taken), as that credential, which may have been replaced by
 * then; its answer is delivered later still; and a change of sign-ins is
 * noticed by the window on its own, later again.
 *
 * What the test records is what the host and the person got, apart from the
 * driver's bookkeeping: each call's own effect, by the async context the
 * call was made in (`als`); which account each write was executed as; whose
 * list the screen shows; the server the directory really selected; and, for
 * a keep, the host's saved sign-in and the waitlist reopened from storage.
 *
 * From a seed, it makes a run of moves chosen among those possible now: what
 * a person does, what covers the flow, and what the host does. After every
 * move it checks the driver's contract (`check*` and the step and host
 * watchers). Every run then ends with a healthy continuation: the cover goes,
 * every call answers successfully, sign-ins being restored are restored, a
 * waiting member is let in and its server lands, and what that must lead to
 * is checked, not only that nothing went wrong. A failure prints the seed and
 * the shortest run of moves it could shrink the failure to.
 *
 * - `HAPPY_CLOUD_ORDERING_SEEDS=<n>` runs seeds 1 to `n`; `…_SEED=<seed>` one;
 *   `…_FROM=<seed>` starts the range there.
 * - `HAPPY_CLOUD_ORDERING_MOVES=<n>` makes each run `n` moves long.
 * - `HAPPY_CLOUD_ORDERING_SURVEY=1` runs every seed to the end and prints each
 *   kind of failure with the seeds that found it; it fails when it found any.
 *   `…_IGNORE=<regex>` hides matching failures there, and only there.
 * - `HAPPY_CLOUD_ORDERING_MUTATIONS=1` runs the mutation proof (`MUTATIONS`):
 *   each deliberate break must be caught within its number of seeds.
 * - `HAPPY_CLOUD_ORDERING_TRACE=1` adds the flow's steps to a printed run;
 *   `…_LOG=1` prints every run; `…_SHRINK=0` prints the run unshrunk.
 *
 * The one race only the host can close, its sign-out ending whichever
 * session it holds, is counted, narrowly, and printed (`signOutCheck`).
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
        /** Its place among every connection opened in the run. */
        index: number;
        happyAgentId: string;
        deps: { changed(): void; unavailable?(error: unknown): void };
        session: unknown;
        disposed: boolean;
    }[],
    /** `happy-desktop-state` functions replaced for the mutation proof, by name. */
    state: {} as Record<string, unknown>,
}));

// The real step, watched: the test reads the flow's screens and tickets from it.
vi.mock("happy-desktop-state", async (importOriginal) => {
    const actual = await importOriginal<typeof import("happy-desktop-state")>();
    const happyCloudFlowStep: Step = (flow, event) => {
        const out = actual.happyCloudFlowStep(flow, event);
        hooks.step?.(flow, event, out);
        return out;
    };
    // The sessions store the mutation proof breaks, when it does, chosen
    // as each store is made: the mocked module may outlive one mutation.
    const serverSessionsStoreCreate: typeof actual.serverSessionsStoreCreate = (host) =>
        (
            (hooks.state.serverSessionsStoreCreate as
                | typeof actual.serverSessionsStoreCreate
                | undefined) ?? actual.serverSessionsStoreCreate
        )(host);
    return { ...actual, happyCloudFlowStep, serverSessionsStoreCreate };
});

// A server's connection the test lands or refuses by hand.
vi.mock("./happyAgentConnection", () => ({
    happyAgentConnectionOpen(input: {
        happyAgentId: string;
        deps: (typeof hooks.connections)[number]["deps"];
    }) {
        const record: (typeof hooks.connections)[number] = {
            index: hooks.connections.length,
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

/** The modules under test, loaded afresh for each mutation. */
async function modulesLoad() {
    return {
        state: await import("happy-desktop-state"),
        connect: await import("./desktopCloudConnectStore"),
        invite: await import("./desktopCloudInviteStore"),
        signIn: await import("./desktopCloudServerSignIn"),
        adopt: await import("./desktopCloudSelectionAdopt"),
        shown: await import("./desktopCloudServerShown"),
        memory: await import("./desktopCloudSignInMemory"),
        waitlist: await import("./desktopCloudWaitlistStore"),
        directory: await import("./happyAgentDirectoryStore"),
        cloud: await import("../shared/happyCloud"),
    };
}
type Modules = Awaited<ReturnType<typeof modulesLoad>>;

/**
 * Which of the flow's tickets the code running now works for: entered as a
 * step hands out a ticketed effect, so the driver's work for it, and every
 * call that work makes, carries it whatever it awaits on the way.
 */
const als = new AsyncLocalStorage<{ readonly ticket: number } | undefined>();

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
const SELF_HOSTED = "self-hosted-1";

/** A server on Happy Cloud: who is on it, and how it lets each of them in. */
interface CloudServer {
    readonly id: string;
    readonly name: string;
    readonly members: Map<Email, ServerAccess>;
}

/** The account's session the host holds: whose, and which sign-in made it. */
interface Credential {
    readonly account: Email;
    readonly gen: number;
}

/** What the host answers a call it executed, and whether that is what was asked for. */
type Answered = { readonly ok: boolean } & (
    | { readonly value: unknown }
    | { readonly error: unknown }
);

/** One way a call can go once the host executes it. */
interface Outcome {
    readonly label: string;
    /** The host's side, at execution: what it does and what it will answer. */
    run(): Answered;
}

/** A call into the host, executed and answered when the test lets it. */
interface Call {
    readonly id: number;
    readonly label: string;
    /** Who made it: the flow, the invitation, the directory, the sessions store, a server's sign-in. */
    readonly by: string;
    /** For a call about one server: its handle. */
    readonly server?: string;
    /** The account's credential as it was when the call was made. */
    readonly as: Credential | undefined;
    /** That credential's sign-in was one the host made and its caller was not yet told of. */
    readonly untold: boolean;
    /** The flow's ticket whose work made it, by the call's own async context. */
    readonly ticket: number | undefined;
    /** How many changes of account the window had been told of when it was made. */
    readonly notices: number;
    readonly at: number;
    /** Executed: what it will answer once delivered. */
    executed?: {
        readonly label: string;
        readonly answered: Answered;
        /** When the host executed it, in the host's order of doing things. */
        readonly moment: number;
    };
    outcomes(): readonly Outcome[];
    deliver(answered: Answered): void;
}

/** A move, as recorded: its kind and the numbers that chose among what it could do. */
interface Move {
    readonly kind: MoveKind;
    readonly r: readonly [number, number, number];
    /** How much of what the move started runs before the next one: none, some turns, or all. */
    readonly flush: number;
}

const MOVE_KINDS = [
    "open",
    "signIn",
    "email",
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
    "railRemove",
    "link",
    "signInAgain",
    "signInAgainCancel",
    "selfHosted",
    "keptOpen",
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
    "coverLong",
    "execute",
    "whoEarly",
    "settle",
    "notice",
    "time",
    "land",
    "admit",
    "otherWindow",
    "serverSessionEnd",
    "restored",
    "accountEnd",
    "drain",
] as const;
type MoveKind = (typeof MOVE_KINDS)[number];

/** Moves a person makes: anything on screen may change after one. */
const PERSON: ReadonlySet<MoveKind> = new Set([
    "open",
    "signIn",
    "email",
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
    "railRemove",
    "link",
    "signInAgain",
    "signInAgainCancel",
    "selfHosted",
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
    "coverLong",
]);

/** How long each ticket may wait, by effect. */
const LIMITS: Record<HappyCloudFlowEffect["type"], number> = {
    load: 20_000,
    create: 30_000,
    ask: 45_000,
    enter: 30_000,
    keep: 10_000,
    open: 0,
    signOut: 0,
    close: 0,
};
/** How long the window may take to learn who an account signed in outside the flow is. */
const IDENTITY_LIMIT_MS = 10_000;
/** How much healthy time passes between rounds of everything answering well, at the end. */
const HEALTHY_STEP_MS = 5_000;
/** The longest the sessions store waits to read the host's sign-ins again after a read failed. */
const SESSIONS_RETRY_LAST_MS = 15_000;
/** How long the directory waits for an entered server's connection to land, from the enter. */
const LANDING_LIMIT_MS = 15_000;

/**
 * What the default seeds must reach, each at least `COVERAGE_MIN` times: a
 * move filtered out, or a branch no longer reached, fails the suite rather
 * than passing silently.
 */
const BRANCHES = [
    "screen loading",
    "screen loadFailed",
    "screen list",
    "screen naming",
    "screen creating",
    "screen connecting",
    "screen entering",
    "screen keeping",
    "screen failed",
    "screen reserved",
    "screen banned",
    "screen entered",
    "screen signedOut",
    "loading←home",
    "loading←failed",
    "loading←expired",
    "list←home",
    "creating←created",
    "creating←rejected",
    "creating←failed",
    "connecting←admitted active",
    "connecting←admitted waitlisted",
    "connecting←admitted banned",
    "connecting←failed",
    "entering←ready",
    "entering←failed",
    "keeping←ready",
    "keeping←failed",
    "reserved←admitted active",
    "an account with no servers goes straight to the name form",
    "the email code signs in",
    "a self-hosted server is signed in to",
    "the rail removes a server",
    "a link selects a server over the flow in one call stack",
    "a link shows a reservation",
    "another window signs a server in",
    "an accepted invitation's server is opened",
    "same account again under an invitation",
    "a server's sign-in again finishes",
    "a call executed with a replaced credential is refused",
    "a call executed with a replaced credential goes through",
    "an identity read answers after another account was installed",
    "a keep is stored where a restart finds it",
    "a cover outlasts the load limit with its call answered",
    "a cover outlasts the create limit with its call answered",
    "a cover outlasts the ask limit with its call answered",
    "a cover outlasts the keep limit with its call answered",
    "a held answer is delivered once uncovered",
    "the flow's connection is removed at the host",
    "the continuation lets a waiting member in",
    "the continuation lands an invitation's join",
] as const;
const COVERAGE_MIN = 3;
/**
 * Branches the default seeds reach rarely, each at least once: a read of who
 * signed in, made before another account's sign-in replaced the session and
 * answering after it, is reached about twice in a thousand seeds.
 */
const COVERAGE_RARE: ReadonlySet<string> = new Set([
    "an identity read answers after another account was installed",
]);

/** How often each move, screen, answer and named branch was reached. */
const coverage = new Map<string, number>();
const reach = (key: string): void => void coverage.set(key, (coverage.get(key) ?? 0) + 1);
/** The host signing out whichever session it holds: a race only it can close. */
let hostRaces = 0;
/**
 * The host's other race: a call the window made while the host held a
 * sign-in it had made and not yet told the window of goes with that
 * session, which only the host can tell apart. Counted, never hidden.
 */
let hostWrites = 0;
/** And a third: a token asked for a server new to the window gives a connection another window had just made. */
let hostGiven = 0;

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
/** Where this computer keeps the servers waiting their turn. */
const WAITLIST_KEY = "happy.cloud.waitlist.v1";

/** What a scripted run can reach: the stores, the host, and its calls. */
interface Harness {
    /** A move as the randomized run makes it, its numbers choosing as there, then its checks. */
    move(kind: MoveKind, r?: readonly [number, number, number]): Promise<void>;
    /** The checks a move ends with, now. */
    check(): void;
    /** Every call held answers as it was asked to, in the order made. */
    settleAll(): Promise<void>;
    readonly connect: import("./desktopCloudConnectStore").DesktopCloudConnectStore;
    readonly invite: import("happy-desktop-state").HappyCloudInviteStore;
    readonly directory: import("./happyAgentDirectoryStore").HappyAgentDirectoryStore;
    readonly opener: { open(connectionId: string): void; show(connectionId: string): void };
    readonly world: World;
    view(): CloudConnectView | undefined;
    screen(): HappyCloudFlowScreen;
    /** Whether a call whose label starts with `label` is held, by `by` where given. */
    held(label: string, by?: string): boolean;
    /** Executes the oldest such call, with the outcome so labelled or its first. */
    execute(label: string, options?: { readonly by?: string; readonly outcome?: string }): void;
    /** Executes it where it was not yet, then delivers its answer, and lets it be heard. */
    settle(
        label: string,
        options?: { readonly by?: string; readonly outcome?: string },
    ): Promise<void>;
    /** The host's word on sign-ins changed: the window notices. */
    notice(): Promise<void>;
    time(ms: number): Promise<void>;
    flush(): Promise<void>;
    sheet(open: boolean): void;
    /** A connection the directory opened for `connectionId` answers with its workspace. */
    land(connectionId: string): Promise<void>;
}

/** The host as the test holds it. */
interface World {
    cred: Credential | undefined;
    gens: number;
    readonly servers: CloudServer[];
    readonly known: Set<string>;
    readonly sessions: Map<
        string,
        { state: ServerSession["state"]; account?: Email; kept?: boolean }
    >;
    notices: number;
    readonly waitlist: Map<Email, boolean>;
    keyring: boolean;
    homeRead: boolean;
    signIns: number;
    heard: number;
    readonly calls: Call[];
    readonly attempts: Map<string, { by: string; for: string; cancelled: boolean }>;
    attemptsMade: number;
    readonly invites: Map<string, string>;
    serversMade: number;
    /** Sign-ins the host made that the caller has not been told of yet, by credential. */
    readonly signInsUntold: Set<number>;
    /** When each server's sign-in last changed at the host, in `moment`s. */
    readonly sessionChanged: Map<string, number>;
    /** Whether each server's sign-in, when it last held, was saved where a restart finds it. */
    readonly sessionKept: Map<string, boolean>;
    /** When another window last signed each server in, in `moment`s. */
    readonly otherWindowAt: Map<string, number>;
    /** Whether this machine's owner was welcomed before the window opened. */
    welcomed: boolean;
    /** Told each time the flow checks whether a server is selected. */
    selectedAsked?: (connectionId: string) => void;
}

interface Plan {
    readonly moves?: readonly Move[];
    readonly count?: number;
    /** The world before the window opens, for a scripted run; otherwise chosen from the seed. */
    readonly setup?: (
        world: World,
        add: (name: string, members: [Email, ServerAccess][]) => void,
        storage: Map<string, string>,
    ) => void;
    /** A scripted run: the sequence a named test describes, then the same ending and checks. */
    readonly script?: (h: Harness) => Promise<void>;
}

/**
 * One run: the host, the stores, the moves, and the checks. `moves` replays a
 * recorded run, `script` plays a named sequence; otherwise `count` moves are
 * chosen from `seed`.
 */
async function run(
    mods: Modules,
    seed: number,
    plan: Plan,
): Promise<{ readonly moves: readonly Move[]; readonly log: readonly string[] }> {
    const { happyCloudConnectionId, happyCloudServerNameOf, HAPPY_CLOUD_ACCOUNT_ID } = mods.cloud;
    const { happyCloudFlowWaits } = mods.state;
    const rng = rngCreate(seed);
    const pick = <T>(items: readonly T[], r: number): T => items[r % items.length]!;
    const log: string[] = [];
    const violations: string[] = [];
    const survey = process.env.HAPPY_CLOUD_ORDERING_SURVEY === "1";
    const ignored = survey ? process.env.HAPPY_CLOUD_ORDERING_IGNORE : undefined;
    const violated = (message: string): void => {
        if (ignored && new RegExp(ignored, "u").test(message)) return;
        violations.push(message);
    };
    als.enterWith(undefined);

    /*
     * The host.
     */
    const world: World = {
        cred: undefined,
        gens: 0,
        servers: [],
        known: new Set(),
        sessions: new Map(),
        notices: 0,
        waitlist: new Map(),
        keyring: true,
        homeRead: false,
        signIns: 0,
        heard: 0,
        calls: [],
        attempts: new Map(),
        attemptsMade: 0,
        invites: new Map(),
        serversMade: 0,
        signInsUntold: new Set(),
        sessionChanged: new Map(),
        sessionKept: new Map(),
        otherWindowAt: new Map(),
        welcomed: true,
    };
    /** The order in which the host did things, finer than the fake clock. */
    let moment = 0;
    const momentNext = (): number => (moment += 1);
    const sessionSet = (
        connectionId: string,
        session: { state: ServerSession["state"]; account?: Email; kept?: boolean },
    ): void => {
        world.sessions.set(connectionId, session);
        world.sessionChanged.set(connectionId, momentNext());
        if (session.state === "signedIn")
            world.sessionKept.set(connectionId, session.kept === true);
    };
    const sessionDelete = (connectionId: string): void => {
        world.sessions.delete(connectionId);
        world.sessionChanged.set(connectionId, momentNext());
    };
    const holder = (): Email | undefined => world.cred?.account;
    /** The host signs the account in: a new session, which no earlier credential is. */
    const accountSignIn = (account: Email): Credential => {
        world.gens += 1;
        world.cred = { account, gen: world.gens };
        world.signIns += 1;
        return world.cred;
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
            .filter((server) => server.members.has(account))
            .map((server) => ({
                id: server.id,
                name: server.name,
                displayName: server.name,
                url: `https://${server.name}.example`,
            }));
    const sessionChanged = (): void => {
        world.notices += 1;
    };
    let callIds = 0;
    /** Servers the flow's name form made at the host. */
    const flowMade = new Set<string>();
    /** A call held until the test executes it and delivers its answer. */
    const hold = <T>(
        label: string,
        by: string,
        outcomes: (call: Call) => Outcome[],
        server?: string,
    ): Promise<T> => {
        const { promise, resolve, reject } = deferred<T>();
        const call: Call = {
            id: (callIds += 1),
            label,
            by,
            ...(server === undefined ? {} : { server }),
            as: world.cred,
            untold: world.cred !== undefined && world.signInsUntold.has(world.cred.gen),
            ticket: als.getStore()?.ticket,
            notices: model.accountNotices,
            at: Date.now(),
            outcomes: () => [
                ...outcomes(call),
                {
                    label: "rejects",
                    run: () => ({
                        ok: false,
                        error: new Error(`The host failed ${by}'s ${label}.`),
                    }),
                },
            ],
            deliver: (answered) =>
                "error" in answered ? reject(answered.error) : resolve(answered.value as T),
        };
        world.calls.push(call);
        if (label === "sessionsRead") model.sessionsAsked = call.id;
        if (process.env.HAPPY_CLOUD_ORDERING_TRACE === "1")
            log.push(
                `      + ${by} ${label}${call.ticket === undefined ? "" : ` for ${String(call.ticket)}`}`,
            );
        callMade(call);
        limitTrack();
        return promise;
    };
    const answers = (label: string, value: unknown, ok = true): Outcome => ({
        label,
        run: () => ({ ok, value }),
    });
    /**
     * A call the account's credential goes with. Executed with the credential
     * it was made with: none, or one replaced since, is refused, though a
     * replaced one may still go through as its own account.
     */
    const bound = (
        call: Call,
        refused: unknown,
        outcomes: (account: Email) => Outcome[],
    ): Outcome[] => {
        const as = call.as;
        if (as === undefined) return [answers("refused: no credential", refused, false)];
        if (as.gen === world.cred?.gen) return outcomes(as.account);
        return [
            {
                label: "refused: its credential was replaced",
                run: () => {
                    reach("a call executed with a replaced credential is refused");
                    return { ok: false, value: refused };
                },
            },
            ...outcomes(as.account).map(
                (outcome): Outcome => ({
                    label: `${outcome.label}, with the replaced credential`,
                    run: () => {
                        reach("a call executed with a replaced credential goes through");
                        return outcome.run();
                    },
                }),
            ),
        ];
    };
    const listed = (account: Email) => {
        const servers = listOf(account);
        for (const server of servers) world.known.add(server.id);
        return servers;
    };

    /** Happy Cloud as one caller sees it; every caller shares the one host. */
    const cloudFor = (by: string): DesktopHappyCloud => ({
        serversList: () =>
            hold("serversList", by, (call) => [
                ...bound(call, SIGN_IN_REQUIRED, (account) => [
                    {
                        label: "answers",
                        run: () => ({ ok: true, value: { ok: true, value: listed(account) } }),
                    },
                ]),
                answers("fails", FAILED, false),
            ]),
        ...(world.homeRead
            ? {
                  homeRead: () =>
                      hold("homeRead", by, (call) => [
                          ...bound(call, SIGN_IN_REQUIRED, (account) => [
                              {
                                  label: "answers",
                                  run: () => ({
                                      ok: true,
                                      value: {
                                          ok: true,
                                          value: {
                                              servers: listed(account),
                                              account: { email: account },
                                              serverWaitlist: world.waitlist.get(account) === true,
                                          },
                                      },
                                  }),
                              },
                          ]),
                          answers("fails", FAILED, false),
                      ]),
              }
            : {
                  accountRead: () =>
                      hold("accountRead", by, (call) => [
                          ...bound(call, SIGN_IN_REQUIRED, (account) => [
                              {
                                  label: "answers",
                                  run: () => ({
                                      ok: true,
                                      value: {
                                          ok: true,
                                          value: {
                                              email: account,
                                              serverWaitlist: world.waitlist.get(account) === true,
                                          },
                                      },
                                  }),
                              },
                          ]),
                          answers("fails", FAILED, false),
                      ]),
              }),
        availability: (name) =>
            hold("availability", by, (call) => [
                ...bound(call, SIGN_IN_REQUIRED, () => [
                    answers(
                        "answers",
                        serverNamed(name)
                            ? { ok: true, value: { available: false, reason: "taken" } }
                            : { ok: true, value: { available: true } },
                    ),
                    // Free as it is checked, and someone else's a moment later.
                    {
                        label: "answers, then someone else takes it",
                        run: () => {
                            const free = serverNamed(name) === undefined && name !== "";
                            if (free) serverAdd(name, [["someone@example.com" as Email, "active"]]);
                            return {
                                ok: true,
                                value: free
                                    ? { ok: true, value: { available: true } }
                                    : { ok: true, value: { available: false, reason: "taken" } },
                            };
                        },
                    },
                ]),
                answers("fails", FAILED, false),
            ]),
        serverCreate: (name) =>
            hold(
                `serverCreate ${name}`,
                by,
                (call) => [
                    ...bound(call, SIGN_IN_REQUIRED, (account) => {
                        const made = (): CloudServer | undefined => {
                            if (serverNamed(name)) return undefined;
                            writtenAs(call, account);
                            world.serversMade += 1;
                            if (by === "flow") flowMade.add(name);
                            return serverAdd(name, [
                                [account, world.waitlist.get(account) ? "waitlisted" : "active"],
                            ]);
                        };
                        return [
                            {
                                label: "answers",
                                run: () => {
                                    const existing = serverNamed(name);
                                    if (existing)
                                        return {
                                            ok: false,
                                            value: existing.members.has(account)
                                                ? {
                                                      ok: false,
                                                      code: "conflict",
                                                      message: "Exists.",
                                                  }
                                                : { ok: false, code: "taken", message: "Taken." },
                                        };
                                    const server = made()!;
                                    world.known.add(server.id);
                                    return {
                                        ok: true,
                                        value: {
                                            ok: true,
                                            value: {
                                                id: server.id,
                                                name,
                                                displayName: name,
                                                url: `https://${name}.example`,
                                            },
                                        },
                                    };
                                },
                            },
                            {
                                label: "makes it but its answer is lost",
                                run: () => {
                                    made();
                                    return { ok: false, value: FAILED };
                                },
                            },
                        ];
                    }),
                    answers("fails", FAILED, false),
                ],
                name,
            ),
        serverJoin: () => Promise.resolve(FAILED),
        serverConnect: (serverId) => {
            const name = serverOf(serverId)?.name;
            const before = name !== undefined && inApp(happyCloudConnectionId(name));
            // The host's sign-ins as the window had read them when this was asked.
            const knownAt = model.captured.moment;
            return hold(
                `serverConnect ${name ?? serverId}`,
                by,
                (call) => [
                    ...bound(call, SIGN_IN_REQUIRED, (account) => [
                        {
                            label: "answers",
                            run: () => {
                                const server = serverOf(serverId);
                                if (!server || !world.known.has(serverId))
                                    return {
                                        ok: false,
                                        value: { ok: false, code: "not_found", message: "No." },
                                    };
                                if (!server.members.has(account))
                                    return {
                                        ok: false,
                                        value: { ok: false, code: "forbidden", message: "No." },
                                    };
                                writtenAs(call, account);
                                const connectionId = happyCloudConnectionId(server.name);
                                // The account's pass is spent on the server's sign-in.
                                world.cred = undefined;
                                const prior = world.sessions.get(connectionId);
                                const priorAt = world.sessionChanged.get(connectionId) ?? 0;
                                sessionSet(connectionId, {
                                    state: "signedIn",
                                    account,
                                    kept: world.keyring,
                                });
                                sessionChanged();
                                // A connection made anew: whatever took up one
                                // before has not taken this, though what takes
                                // it up from now on has.
                                // Signed in at the host since the window last
                                // read it afresh: the flow takes it for its own,
                                // which only the host can tell apart.
                                if (by === "flow" && !before && prior?.state === "signedIn") {
                                    // A race only the host can close: another
                                    // window signed it in after the newest read of
                                    // its sign-ins the window heard, itself read
                                    // since the ask began.
                                    const issued = ticketOf(call)?.issued ?? 0;
                                    if (
                                        world.otherWindowAt.get(connectionId) === priorAt &&
                                        priorAt > knownAt &&
                                        knownAt >= issued
                                    ) {
                                        model.hostGiven.set(connectionId, priorAt);
                                        // A connection made anew: whatever took up one before has not taken this.
                                        model.takenUp.delete(connectionId);
                                    } else
                                        violated(
                                            `${connectionId} was asked for as new, signed in at the host before the newest read of its sign-ins since the ask began`,
                                        );
                                }
                                if (by === "flow" && !before && prior?.state !== "signedIn") {
                                    model.made.add(connectionId);
                                    model.hostGiven.delete(connectionId);
                                    model.removed.delete(connectionId);
                                    model.takenUp.delete(connectionId);
                                }
                                return { ok: true, value: { ok: true, value: connectionId } };
                            },
                        },
                    ]),
                    answers("fails", FAILED, false),
                ],
                name,
            );
        },
        imageRead: async () => undefined,
        serverRemove: (name) => {
            if (by === "flow") removalCheck(name);
            return hold(`serverRemove ${name}`, by, () => [
                {
                    label: "answers",
                    run: () => {
                        if (by === "flow") reach("the flow's connection is removed at the host");
                        // Removed by someone else: the flow has nothing left to
                        // remove, and what took it up took up a connection now gone.
                        else {
                            model.made.delete(happyCloudConnectionId(name));
                            model.takenUp.delete(happyCloudConnectionId(name));
                        }
                        // Joined again after this is a join of its own.
                        model.joined.delete(happyCloudConnectionId(name));
                        sessionDelete(happyCloudConnectionId(name));
                        sessionChanged();
                        return { ok: true, value: undefined };
                    },
                },
            ]);
        },
        serverSignOut: (name) =>
            hold(`serverSignOut ${name}`, by, () => [
                {
                    label: "answers",
                    run: () => {
                        sessionSet(happyCloudConnectionId(name), { state: "signedOut" });
                        sessionChanged();
                        return { ok: true, value: undefined };
                    },
                },
            ]),
        signInsKept: () =>
            hold("signInsKept", by, () => [
                answers(String(world.keyring), world.keyring, world.keyring),
            ]),
        accountSignOut: () => {
            const requested = world.cred;
            if (by === "flow") {
                signOutCheck();
                model.account = undefined;
                model.heardAs = undefined;
            }
            // Replaced unless the same account signs in again before the
            // invitation is gone.
            if (by === "invite") model.signedOutUnder = true;
            return hold("accountSignOut", by, () => [
                {
                    // The host forgets whichever session it holds by then.
                    label: "answers",
                    run: () => {
                        // Signed in again between the flow's ask and the host
                        // executing it: only the host can tell sessions apart.
                        if (
                            by === "flow" &&
                            world.cred !== undefined &&
                            world.cred.gen !== requested?.gen
                        )
                            hostRaces += 1;
                        world.cred = undefined;
                        return { ok: true, value: undefined };
                    },
                },
            ]);
        },
        passwordSignIn: () => Promise.resolve(FAILED),
        emailCodeStart: (_email) =>
            hold<DesktopHappyCloudEmailCodeResult>("emailCodeStart", by, () => [
                answers("sends", { ok: true }),
                answers("refuses", { ok: false, code: "invalid", message: "No." }, false),
            ]),
        emailCodeVerify: (_email, code) =>
            hold<DesktopHappyCloudEmailCodeResult>("emailCodeVerify", by, () => {
                const as = (account: Email): Outcome => ({
                    label: `signs in as ${account}`,
                    run: () => {
                        const cred = accountSignIn(account);
                        world.signInsUntold.add(cred.gen);
                        return { ok: true, value: { ok: true } };
                    },
                });
                return [
                    as(code === "1" ? A : B),
                    as(code === "1" ? B : A),
                    answers("refuses", { ok: false, code: "invalid", message: "No." }, false),
                ];
            }),
        credentialScan: async () => [],
        credentialImport: async () => ({ ok: true as const, value: [] }),
        invitePreview: (token) =>
            hold("invitePreview", by, () => {
                const name = world.invites.get(token) ?? "alpha";
                const invite: HappyCloudInvitePreview = {
                    server: { name },
                    roleName: "Member",
                    expiresAt: "2030-01-01T00:00:00Z",
                };
                return [
                    answers("answers", { kind: "invite", invite }),
                    answers("closed", { kind: "closed", code: "expired", detail: "Old." }, false),
                    answers("fails", { kind: "failed", message: "No." }, false),
                ];
            }),
        inviteAccept: (token) =>
            hold("inviteAccept", by, (call) => {
                const name = world.invites.get(token) ?? "alpha";
                const joins =
                    (access: ServerAccess) =>
                    (account: Email): Outcome => ({
                        label: `joins, ${access}`,
                        run: () => {
                            const server = serverNamed(name) ?? serverAdd(name, []);
                            if (!server.members.has(account)) server.members.set(account, access);
                            world.known.add(server.id);
                            return {
                                ok: true,
                                value: { kind: "joined", server: { id: server.id, name } },
                            };
                        },
                    });
                return [
                    ...bound(call, { kind: "signInRequired" }, (account) => [
                        joins("active")(account),
                        joins("waitlisted")(account),
                        {
                            // Accepted already, as this account: its server is joined.
                            label: "accepted already",
                            run: () => {
                                const server = serverNamed(name) ?? serverAdd(name, []);
                                if (!server.members.has(account))
                                    server.members.set(account, "active");
                                world.known.add(server.id);
                                return {
                                    ok: false,
                                    value: {
                                        kind: "closed",
                                        code: "accepted",
                                        detail: "Already accepted.",
                                    },
                                };
                            },
                        },
                    ]),
                    answers("another email", { kind: "emailMismatch", emailHint: "c***@x" }, false),
                    answers("fails", { kind: "failed", message: "No." }, false),
                ];
            }),
    });

    /** The host's sign-in, as one caller begins it: the account's, or a server's own. */
    const signInFor = (by: string) => ({
        serverSignInBegin: (account: string, _way?: unknown) =>
            hold<ServerSignInStep<{ readonly attemptId: string; readonly host: string }>>(
                "signInBegin",
                by,
                () => [
                    {
                        label: "opens",
                        run: () => {
                            world.attemptsMade += 1;
                            const attemptId = `attempt-${String(world.attemptsMade)}`;
                            world.attempts.set(attemptId, {
                                by,
                                for: account,
                                cancelled: false,
                            });
                            return {
                                ok: true,
                                value: { ok: true, value: { attemptId, host: "auth.example" } },
                            };
                        },
                    },
                    answers(
                        "fails",
                        { ok: false, code: "failed", message: "Couldn't open." },
                        false,
                    ),
                ],
            ),
        serverSignInFinish: (attemptId: string) =>
            hold<ServerSignInStep<null>>(`signInFinish ${attemptId}`, by, () => {
                const attempt = world.attempts.get(attemptId);
                const cancelled = answers(
                    "cancelled",
                    { ok: false, code: "cancelled", message: "Signing in was cancelled." },
                    false,
                );
                if (!attempt || attempt.cancelled) return [cancelled];
                const failed = answers(
                    "fails",
                    { ok: false, code: "denied", message: "Denied." },
                    false,
                );
                // A server signed in to at its own page: the account is not touched.
                if (attempt.for !== HAPPY_CLOUD_ACCOUNT_ID)
                    return [
                        {
                            label: "signs in",
                            run: () => {
                                sessionSet(attempt.for, { state: "signedIn" });
                                sessionChanged();
                                return { ok: true, value: { ok: true, value: null } };
                            },
                        },
                        failed,
                        cancelled,
                    ];
                const as = (account: Email): Outcome => ({
                    label: `signs in as ${account}`,
                    run: () => {
                        const cred = accountSignIn(account);
                        world.signInsUntold.add(cred.gen);
                        return { ok: true, value: { ok: true, value: null } };
                    },
                });
                return [as(A), as(B), failed, cancelled];
            }),
        serverSignInCancel: (attemptId: string) => {
            const attempt = world.attempts.get(attemptId);
            if (attempt) attempt.cancelled = true;
            return Promise.resolve();
        },
    });

    /** What the host held of each server's sign-in as each read of them was taken, by call. */
    const sessionsTaken = new Map<
        number,
        ReadonlyMap<string, { state: ServerSession["state"]; account?: Email; kept?: boolean }>
    >();
    /** The host's word on every server's sign-in, a snapshot taken as it executes. */
    const sessionListeners = new Set<() => void>();
    const sessionsHost = {
        get: () =>
            hold<readonly ServerSession[]>("sessionsRead", "sessions", (call) => [
                {
                    label: "answers",
                    run: () => {
                        sessionsTaken.set(
                            call.id,
                            new Map(
                                [...world.sessions].map(([connectionId, session]) => [
                                    connectionId,
                                    { ...session },
                                ]),
                            ),
                        );
                        return {
                            ok: true,
                            value: [...world.sessions].map(([connectionId, session]) => ({
                                connectionId,
                                state: session.state,
                                ...(session.state === "signedOut"
                                    ? { message: "Your sign-in to this server ended." }
                                    : {}),
                            })),
                        };
                    },
                },
            ]),
        subscribe(listener: () => void) {
            sessionListeners.add(listener);
            return () => void sessionListeners.delete(listener);
        },
    };

    /** A server's own answer to `GET /v0/server/access`, as whoever is signed in to it. */
    const fetchFake = (input: string | URL | Request): Promise<Response> => {
        const url = String(input instanceof Request ? input.url : input);
        const match = /\/connections\/([^/]+)\/(?:api\/)?v0\/server\/access$/u.exec(url);
        if (!match) return new Promise(() => undefined);
        const connectionId = match[1]!;
        return hold<Response>(`access ${connectionId}`, "directory", () => [
            {
                label: "answers",
                run: () => {
                    const session = world.sessions.get(connectionId);
                    const name = happyCloudServerNameOf(connectionId);
                    const server = name === undefined ? undefined : serverNamed(name);
                    if (session?.state !== "signedIn" || !session.account || !server)
                        return { ok: false, value: new Response("", { status: 401 }) };
                    const access = server.members.get(session.account);
                    return access === undefined
                        ? {
                              ok: false,
                              value: Response.json({ code: "forbidden" }, { status: 403 }),
                          }
                        : { ok: true, value: Response.json({ access }) };
                },
            },
            {
                label: "can't be reached",
                run: () => ({ ok: false, error: new TypeError("Failed to fetch") }),
            },
        ]);
    };

    /*
     * What the test knows of the flow, from its steps, and what it owes.
     */
    interface Ticket {
        readonly effect: HappyCloudFlowEffect;
        readonly at: number;
        readonly epoch: number;
        /** The account the flow acted as when it was given out, as its list said. */
        readonly actingAs: Email | undefined;
        /** Whose list the screen it was given out for shows, as that list was read. */
        readonly listAs: Email | undefined;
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
        /** The last call made for it, as far as the host answered it. */
        last?: {
            readonly call: number;
            readonly label: string;
            /** The call that, answered well, answers the effect. */
            readonly final: boolean;
            ok?: boolean;
            settledAt?: number;
            /** Answered by a connection landing: still answered only while it stays. */
            landed?: { readonly disposed: boolean };
            /**
             * How long after it was given out it answered: at most what it
             * spent of its limit, so an answer this early was in time.
             */
            spent?: number;
        };
        /** Whose credential its last list read went with. */
        listReadAs?: Email;
        /** Its keep's write, checked as it was made: stored where a restart finds it. */
        kept?: boolean;
        /** The host's moment when it was issued. */
        issued: number;
        /** How many changes of account the window had been told of when it was given out. */
        noticesAt: number;
        /**
         * How long its work was held, not counted against its limit: the
         * flow covered (or held for a server's sign-in) with none of its
         * calls out. Covered time while a call is out counts.
         */
        heldMs: number;
        holdingSince?: number;
        /** One of its own calls answered with a failure. */
        callFailed?: boolean;
        /** A read of this computer's sign-ins failed while it waited. */
        sessionsFailed?: boolean;
        /** For an enter: when its call was made. */
        enterAt?: number;
        /** Its call answered while something covered the flow. */
        answeredCovered?: boolean;
        /** A call that answers it was made. */
        finalMade?: boolean;
        /** A call of its own was refused for want of a sign-in: what it makes next asks again. */
        refused?: boolean;
        /** For an enter: how many connections had been opened when it was asked. */
        enterFrom?: number;
    }
    const model = {
        screen: { kind: "closed" } as HappyCloudFlowScreen,
        tickets: new Map<number, Ticket>(),
        /** Bumped whenever something outside the flow replaced the account. */
        epoch: 0,
        /** The invitation signed the account out, and nobody in again yet. */
        signedOutUnder: false,
        /** The account the window last heard was signed in. */
        heardAs: undefined as Email | undefined,
        /** The host's sign-ins as the window last read them: the newest read's call, the moment it was taken, and what it held. */
        captured: {
            call: 0,
            moment: 0,
            sessions: new Map() as ReadonlyMap<
                string,
                { state: ServerSession["state"]; account?: Email; kept?: boolean }
            >,
        },
        /** The newest read of the host's sign-ins asked for. */
        sessionsAsked: 0,
        /** When the newest read of the host's sign-ins failed, with none since. */
        sessionsFailedAt: undefined as number | undefined,
        /** Servers whose sign-in again the person cancelled. */
        signInsCancelled: new Set<string>(),
        /** How many changes of account the window heard of. */
        changes: 0,
        /** When the window last heard the account was signed in. */
        heardAt: -Infinity,
        /** The account the flow acts as: whoever its last list said. */
        account: undefined as Email | undefined,
        /** Whose credential the list the flow last took was read with. */
        listAs: undefined as Email | undefined,
        /** How many changes of account the window had been told of when it took that list. */
        listNotices: 0,
        /** Changes of account told to the window: signed in or out outside the flow. */
        accountNotices: 0,
        /** Who the window learned the account is since the last change it was told of. */
        knownAs: undefined as Email | undefined,
        /** Server sign-ins under way that signed the account in, from finish to the end. */
        exchanging: 0,
        /** The last step: what a write or a report made during it belongs to. */
        last: undefined as
            | undefined
            | {
                  readonly before: HappyCloudFlowScreen;
                  readonly event: HappyCloudFlowEvent;
                  readonly after: HappyCloudFlowScreen;
                  readonly effects: readonly HappyCloudFlowEffect[];
                  readonly taken: boolean;
              },
        /** Connections the flow's own tokens made, new to this app. */
        made: new Set<string>(),
        /** Connections taken up: by an answer the flow took, an invitation, a selection. */
        takenUp: new Set<string>(),
        removed: new Set<string>(),
        joined: new Map<string, number>(),
        created: new Set<string>(),
        signedInEvents: 0,
        signInsTold: 0,
        /** A sign-in again that finished on a waitlisted server the person is on. */
        signedInAgain: undefined as string | undefined,
        /** Connections another window had just signed in, given to the flow's token as if new, by the moment of that sign-in. */
        hostGiven: new Map<string, number>(),
        /** When this window was last told each server, by connection ID, was signed in to again from its own screen. */
        serverTold: new Map<string, number>(),
        /** Whether the move being made may open the flow's screen. */
        opening: false,
        /** A control the person is pressing now, and whose list the screen it is on showed. */
        press: undefined as
            | { readonly label: string; readonly account: Email | undefined }
            | undefined,
        /** The name the form on show last showed, and the one it showed before it was hidden. */
        formSeen: undefined as string | undefined,
        formHidden: undefined as string | undefined,
        /** The form's name as the flow left it for an account change. */
        followFrom: undefined as string | undefined,
        /** A ticket the flow took `failed` for, until the screen says why. */
        failedTaken: undefined as number | undefined,
        /** The flow's opens, and how many selections the directory had made by then. */
        opens: [] as {
            readonly connectionId: string;
            readonly selections: number;
            /** The server on show once the renderer's open ran: it, already selected or not. */
            shown?: string;
        }[],
    };
    /** Servers an invitation took up. */
    const inviteAdopted = new Set<string>();
    /** Every server the directory really selected, in order. */
    const selections: string[] = [];

    /**
     * Whether a ticket's work is held, its limit standing still: something
     * covers the flow, or a server's sign-in holds it, and none of its own
     * calls is out.
     */
    const holding = (id: number): boolean =>
        (covered() || model.exchanging > 0) &&
        !world.calls.some(
            (call) => call.ticket === id && (call.by === "flow" || call.by === "directory"),
        );
    /** Brings every waiting ticket's held time up to now, then notes whether it is held from now. */
    function limitTrack(): void {
        const now = Date.now();
        for (const [id, ticket] of model.tickets) {
            if (ticket.answers > 0) continue;
            if (ticket.holdingSince !== undefined) ticket.heldMs += now - ticket.holdingSince;
            ticket.holdingSince = holding(id) ? now : undefined;
        }
    }
    /** How much of its one limit a ticket has spent by now. */
    function spentOf(ticket: Ticket): number {
        const held =
            ticket.heldMs +
            (ticket.holdingSince === undefined ? 0 : Date.now() - ticket.holdingSince) +
            // Who signed in is read after each change of account, up to its own limit.
            (model.accountNotices - ticket.noticesAt) * IDENTITY_LIMIT_MS;
        return Date.now() - ticket.at - held;
    }
    const ticketOf = (call: Call): Ticket | undefined =>
        call.ticket === undefined ? undefined : model.tickets.get(call.ticket);
    /** The call that, answered well, answers each effect. */
    const finalFor = (effect: HappyCloudFlowEffect["type"], label: string): boolean =>
        (effect === "load" && (label === "serversList" || label === "homeRead")) ||
        (effect === "create" && label.startsWith("serverCreate")) ||
        (effect === "ask" && label.startsWith("access "));
    /** The directory's ask for the flow is being made: a read it starts at once is not the ask's own. */
    let askStarting = false;
    /** Whether a flow call for `ticket` stands for its own effect, not a read of who signed in. */
    const forEffect = (call: Call): boolean => {
        const ticket = ticketOf(call);
        if (!ticket) return false;
        // Removing what an earlier ask saved is never an effect's own work.
        if (call.label.startsWith("serverRemove")) return false;
        if (
            call.label === "accountRead" ||
            call.label === "homeRead" ||
            call.label === "serversList"
        )
            return ticket.effect.type === "load" || ticket.effect.type === "create";
        return true;
    };
    function callMade(call: Call): void {
        const ticket = ticketOf(call);
        if (
            ticket &&
            (call.by === "flow" || call.by === "directory") &&
            forEffect(call) &&
            !(ticket.effect.type === "load" && call.label === "accountRead") &&
            !(call.label.startsWith("access ") && askStarting) &&
            // A server's access is the ask's own only while the ask is out.
            !(
                call.label.startsWith("access ") &&
                ticket.effect.type === "ask" &&
                !asking.has(call.label.slice("access ".length))
            ) &&
            !(
                call.label.startsWith("access ") &&
                "server" in ticket.effect &&
                call.label !== `access ${happyCloudConnectionId(ticket.effect.server)}`
            )
        ) {
            const final = finalFor(ticket.effect.type, call.label);
            // Asked again under a new sign-in, or read again as out of
            // date: the same limit, never started over.
            ticket.refused = false;
            if (final) ticket.finalMade = true;
            ticket.last = { call: call.id, label: call.label, final };
        }
        if (call.by !== "flow") return;
        if (ticket?.effect.type === "load" && forEffect(call)) ticket.heard = world.heard;
        if (call.label.startsWith("serverCreate")) flowCall("create", call.server, call);
        else if (call.label.startsWith("serverConnect")) flowCall("token", call.server, call);
    }
    function callDelivered(call: Call): void {
        const answered = call.executed!.answered;
        // The sessions store keeps only its newest read; an older one it drops.
        if (call.label === "sessionsRead" && answered.ok && call.id === model.sessionsAsked) {
            model.captured = {
                call: call.id,
                moment: call.executed!.moment,
                sessions: sessionsTaken.get(call.id) ?? new Map(),
            };
            model.sessionsFailedAt = undefined;
        }
        if (call.label === "sessionsRead" && !answered.ok && call.id === model.sessionsAsked) {
            model.sessionsFailedAt = Date.now();
            for (const waiting of model.tickets.values())
                if (waiting.answers === 0) waiting.sessionsFailed = true;
        }
        const ticket = ticketOf(call);
        if (
            ticket &&
            "value" in answered &&
            (answered.value as { code?: string } | undefined)?.code === SIGN_IN_REQUIRED.code
        )
            ticket.refused = true;
        if (ticket && !answered.ok && (call.by === "flow" || call.by === "directory"))
            ticket.callFailed = true;
        if (ticket?.last?.call === call.id) {
            ticket.last.ok = answered.ok;
            ticket.last.settledAt = Date.now();
            ticket.last.spent = Date.now() - ticket.at;
            if (covered()) ticket.answeredCovered = true;
        }
        if (
            ticket &&
            call.by === "flow" &&
            answered.ok &&
            (call.label === "serversList" || call.label === "homeRead") &&
            call.as !== undefined
        )
            ticket.listReadAs = call.as.account;
        // Who the account is, read since the window was told it changed.
        if (
            (call.by === "flow" || call.by === "server") &&
            call.ticket === undefined &&
            (call.label === "accountRead" || call.label === "homeRead") &&
            call.notices === model.accountNotices &&
            answered.ok &&
            call.as !== undefined &&
            // Past its limit the window has gone on without it.
            Date.now() - call.at < IDENTITY_LIMIT_MS
        ) {
            model.knownAs = call.as.account;
            if (holder() !== undefined && call.as.gen !== world.cred?.gen)
                reach("an identity read answers after another account was installed");
        }
    }
    /** A write the host executed for the flow: only as the account whose list the flow shows. */
    function writtenAs(call: Call, account: Email): void {
        if (call.by !== "flow") return;
        const ticket = ticketOf(call);
        if (ticket?.listAs !== undefined && ticket.listAs !== account) {
            if (call.untold) {
                hostWrites += 1;
                return;
            }
            violated(
                `${call.label} was executed as ${account} for a flow showing ${ticket.listAs}'s list`,
            );
        }
    }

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
                // An answer that answered successfully in time is no failure.
                const last = ticket.last;
                if (
                    taken &&
                    event.result.type === "failed" &&
                    last?.final &&
                    last.ok === true &&
                    last.landed?.disposed !== true &&
                    last.settledAt !== undefined &&
                    last.spent !== undefined &&
                    last.spent < LIMITS[ticket.effect.type] &&
                    (!last.landed ||
                        last.settledAt < (ticket.enterAt ?? ticket.at) + LANDING_LIMIT_MS)
                )
                    violated(
                        `ticket ${String(event.ticket)} (${ticket.effect.type}) failed though its ${last.label} answered in time`,
                    );
                if (!covered() && taken && ticket.answeredCovered)
                    reach("a held answer is delivered once uncovered");
            }
            // The same account signed in again since it was asked, and the
            // window was told: its refusal was the session before's, and is
            // asked again instead.
            if (
                taken &&
                ticket &&
                event.result.type === "expired" &&
                holder() !== undefined &&
                holder() === model.account &&
                world.heard > ticket.heard
            )
                violated(
                    `ticket ${String(event.ticket)} answered expired though ${String(holder())} signed in again since`,
                );
            // An admission the flow took is its connection taken on.
            if (taken && event.result.type === "admitted" && "server" in before.screen)
                model.takenUp.add(happyCloudConnectionId(before.screen.server));
            if (taken && event.result.type === "created") model.created.add(event.result.server);
            if (taken && event.result.type === "home") {
                // The flow acts as whoever the list it took says.
                model.account = event.result.home.account?.email as Email | undefined;
                model.listAs = ticket?.listReadAs;
                model.listNotices = model.accountNotices;
                const email = event.result.home.account?.email;
                if (
                    email !== undefined &&
                    ticket?.listReadAs !== undefined &&
                    email !== ticket.listReadAs
                )
                    violated(`a list read as ${ticket.listReadAs} was taken as ${email}'s`);
            }
            if (taken && before.screen.kind === "keeping" && next.screen.kind === "reserved") {
                if (ticket?.kept !== true)
                    violated(
                        `You're on the waitlist shown for ${before.screen.server} before keep stored it where a restart finds it`,
                    );
            }
        }
        // The flow's own sign-in told it.
        if (event.type === "signedIn") world.signInsUntold.clear();
        if (event.type === "signedIn" && view()?.kind === "emailCode")
            reach("the email code signs in");
        if (
            event.type === "answer" &&
            taken &&
            event.result.type === "home" &&
            event.result.home.servers.length === 0 &&
            next.screen.kind === "naming"
        )
            reach("an account with no servers goes straight to the name form");
        if (event.type === "signedIn" && effects.some((effect) => effect.type === "load"))
            model.signedInEvents += 1;
        for (const effect of effects) {
            if (!("ticket" in effect)) continue;
            model.tickets.set(effect.ticket, {
                effect,
                at: Date.now(),
                epoch: model.epoch,
                actingAs: model.account,
                listAs:
                    "home" in next.screen && next.screen.home !== undefined
                        ? model.listAs
                        : undefined,
                changes: model.changes,
                listed: "home" in next.screen ? next.screen.home !== undefined : true,
                answers: 0,
                calls: new Map(),
                signIns: world.signIns,
                heard: world.heard,
                issued: moment,
                noticesAt: model.accountNotices,
                heldMs: 0,
            });
            // The driver's work for it, and every call it makes, from here on.
            als.enterWith({ ticket: effect.ticket });
        }
        for (const effect of effects)
            if (effect.type === "open")
                model.opens.push({
                    connectionId: happyCloudConnectionId(effect.server),
                    selections: selections.length,
                });
        // The flow taken down and put up again for an account change: the
        // form's name goes only for another account, never the same.
        const followFrom = model.followFrom;
        model.followFrom = undefined;
        if (
            event.type === "dismissed" &&
            (before.screen.kind === "naming" || before.screen.kind === "creating")
        )
            model.followFrom = model.formHidden ?? model.formSeen;
        if (
            event.type === "opened" &&
            before.screen.kind === "closed" &&
            followFrom !== undefined &&
            followFrom !== "" &&
            model.account !== undefined &&
            model.knownAs === model.account &&
            holder() === model.account
        )
            violated(
                `the name ${followFrom} typed as ${model.account} was thrown away when ${model.account} signed in again`,
            );
        if (
            taken &&
            event.type === "answer" &&
            event.result.type === "failed" &&
            (before.screen.kind === "connecting" ||
                before.screen.kind === "keeping" ||
                before.screen.kind === "reserved")
        )
            model.failedTaken = event.ticket;
        model.last = { before: before.screen, event, after: next.screen, effects, taken };
        reach(`screen ${next.screen.kind}`);
        if (taken && event.type === "answer")
            reach(
                `${before.screen.kind}←${event.result.type}${event.result.type === "admitted" ? ` ${event.result.access}` : ""}`,
            );
        for (const effect of effects) reach(`effect ${effect.type}`);
        if (process.env.HAPPY_CLOUD_ORDERING_TRACE === "1")
            log.push(
                `      · ${event.type}${event.type === "answer" ? ` ${String(event.ticket)} ${event.result.type}${taken ? "" : " (not taken)"}` : ""}: ${before.screen.kind} → ${next.screen.kind}${effects.length ? ` [${effects.map((effect) => effect.type + ("ticket" in effect ? ` ${String(effect.ticket)}` : "")).join(", ")}]` : ""}`,
            );
        model.screen = next.screen;
        limitTrack();
    };

    /** The window is told the account was signed in, outside the flow. */
    const heardSignIn = (): void => {
        world.heard = world.signIns;
        world.signInsUntold.clear();
        // Replaced once the window hears of another account: until then
        // what it takes is the host's race, not the flow's.
        if (holder() !== model.account) model.epoch += 1;
        model.heardAs = holder();
        model.heardAt = Date.now();
        model.changes += 1;
        model.signedOutUnder = false;
        accountNoticed();
    };
    /** The window was told the account changed: who it is now is to be learned. */
    const accountNoticed = (): void => {
        model.accountNotices += 1;
        model.knownAs = undefined;
    };

    /** Whether something outside the flow is drawn over it. */
    let sheet = false;
    const covered = (): boolean => invite.get() !== undefined || sheet;

    /** A call to the host the flow made: for the ticket whose work made it, while it waits with nothing over it. */
    function flowCall(
        kind: string,
        server: string | undefined,
        call: { readonly ticket: number | undefined },
    ): void {
        if (covered()) violated(`${kind} for ${String(server)} was made while covered`);
        const ticket = call.ticket === undefined ? undefined : model.tickets.get(call.ticket);
        if (!ticket) {
            violated(`${kind} for ${String(server)} was made by no effect of the flow's`);
            return;
        }
        if (happyCloudFlowWaits(model.screen) !== call.ticket) {
            violated(
                `${kind} for ${String(server)} was made for a ticket the flow no longer awaits`,
            );
            return;
        }
        const effect = ticket.effect;
        const about =
            effect.type === "create" ? effect.name : "server" in effect ? effect.server : undefined;
        const types: Record<string, string> = {
            create: "create",
            token: "ask",
            ask: "ask",
            enter: "enter",
            keep: "keep",
        };
        if (effect.type !== types[kind] || about !== server) {
            violated(`${kind} for ${String(server)} was made for ${effect.type} ${String(about)}`);
            return;
        }
        // Made again only once the window heard the account was signed in
        // again since: the session it was refused under was replaced.
        const last = ticket.calls.get(kind);
        if (last !== undefined) {
            if (last === world.heard)
                violated(`${kind} for ${String(server)} was made twice for one ticket`);
        }
        ticket.calls.set(kind, world.heard);
        ticket.heard = world.heard;
    }

    /** The flow removes a connection it made: never one in use, and only once. */
    function removalCheck(name: string): void {
        const connectionId = happyCloudConnectionId(name);
        if (!model.made.has(connectionId)) {
            // Another window's sign-in, given to the flow's token as its own
            // after this window's last read: only the host can tell.
            if (model.hostGiven.has(connectionId)) {
                model.hostGiven.delete(connectionId);
                hostGiven += 1;
            } else violated(`${connectionId} was removed though the flow's token did not make it`);
        }
        model.hostGiven.delete(connectionId);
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
        const event = model.last?.event;
        const now = holder();
        // The person's own "Use another account", or a first server's Back,
        // offered by the screen on show, for the account it showed.
        const pressed = model.press;
        if (event?.type === "back" || event?.type === "anotherAccount") {
            if (!pressed) violated(`the account was signed out by a ${event.type} nobody pressed`);
            else if (now === undefined || now === pressed.account) return;
            // The host signed in someone its caller was not told of yet:
            // its sign-out ends whichever session it holds.
            else if (world.cred !== undefined && world.signInsUntold.has(world.cred.gen)) {
                hostRaces += 1;
                return;
            } else
                violated(
                    `"${pressed.label}" on ${String(pressed.account)}'s screen signed out ${now}`,
                );
            return;
        }
        if (now === undefined) return;
        const ticket = event?.type === "answer" ? model.tickets.get(event.ticket) : undefined;
        // Signed in again after the session the flow found ended, and the
        // window already told: that refusal is asked again, never signed out.
        if (ticket && world.heard > ticket.heard)
            violated(
                `${now}, signed in again since, was signed out for an earlier session's expiry`,
            );
        if (now === model.account && (!ticket || world.signIns === ticket.signIns)) return;
        // The host signed someone in that its caller has not been told of
        // yet, and the flow found the session before ended: the host's
        // sign-out ends whichever session it holds. Only the host can tell
        // sessions apart there.
        const expiry =
            (event?.type === "answer" && event.result.type === "expired") ||
            event?.type === "sessionEnded";
        if (expiry && world.cred !== undefined && world.signInsUntold.has(world.cred.gen)) {
            hostRaces += 1;
            return;
        }
        violated(`${now} was signed out by a flow acting as ${String(model.account)}`);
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
    if (plan.setup) plan.setup(world, (name, members) => void serverAdd(name, members), storage);
    else {
        world.homeRead = rng() % 2 === 0;
        world.keyring = rng() % 5 !== 0;
        // Now and then a first launch: the welcome covers the app.
        world.welcomed = rng() % 3 !== 0;
        world.waitlist.set(A, rng() % 2 === 0);
        world.waitlist.set(B, rng() % 2 === 0);
        // Now and then an account with no servers at all: the name form first.
        const empty = rng() % 6 === 0;
        serverAdd(
            "alpha",
            empty
                ? [[B, "active"]]
                : [
                      [A, "active"],
                      [B, "banned"],
                  ],
        );
        serverAdd("bravo", empty ? [] : [[A, "waitlisted"]]);
        serverAdd(
            "carol",
            empty
                ? [[B, "active"]]
                : [
                      [B, "active"],
                      [A, "waitlisted"],
                  ],
        );
        if (rng() % 2 === 0) accountSignIn(A);
        // Kept from an earlier run: a reservation, its sign-in being restored or not.
        if (rng() % 2 === 0 && !empty) {
            sessionSet("cloud-bravo", {
                state: rng() % 2 === 0 ? "restoring" : "signedIn",
                account: A,
                kept: true,
            });
            storage.set("happy.cloud.waitlist.v1", JSON.stringify({ "cloud-bravo": "waitlisted" }));
        }
        if (rng() % 3 === 0 && !empty)
            sessionSet("cloud-alpha", { state: "signedIn", account: A, kept: true });
    }
    world.heard = world.signIns;
    model.heardAs = holder();

    const sessions = mods.state.serverSessionsStoreCreate(sessionsHost);
    const waitlistStore = mods.waitlist.desktopCloudWaitlistStoreCreate({
        storage: localStorageFake,
        open: (connectionId) => opener.show(connectionId),
    });
    const runtime: DesktopRuntimeStore = {
        get: () => ({
            phase: "off",
            directHttpUrl: "http://direct",
            targets: [],
            update: { status: "idle" },
        }),
        subscribe: () => () => undefined,
    } as unknown as DesktopRuntimeStore;
    let connect!: ReturnType<typeof mods.connect.desktopCloudConnectStoreCreate>;
    const directoryBridge = quiet<HappyDesktopBridge>({
        happyCloud: cloudFor("directory"),
        browserOpenSubscribe: () => () => undefined,
    });
    const serverSource = mods.state.serverSourceHostCreate(
        mods.signIn.desktopCloudServerSignInCreate(
            {
                signInBegin: (connectionId) => signInFor("server").serverSignInBegin(connectionId),
                signInFinish: signInFor("server").serverSignInFinish,
                signInCancel: signInFor("server").serverSignInCancel,
            },
            cloudFor("server"),
            () => {
                // Told of a sign-in, whose it is not yet known: the flow is
                // held until the server's own sign-in is issued or not.
                heardSignIn();
                model.exchanging += 1;
                limitTrack();
                const exchange = connect.accountExchange();
                let ended = false;
                return {
                    read: exchange.read,
                    end: () => {
                        if (!ended) model.exchanging -= 1;
                        ended = true;
                        limitTrack();
                        exchange.end();
                    },
                };
            },
        ),
    );
    const directory = mods.directory.happyAgentDirectoryStoreCreate(directoryBridge, runtime, {
        cloudHostFor: () => quiet(),
        conversationOpen: () => undefined,
        groupOpen: () => undefined,
        groupForget: () => undefined,
        subtasksForget: () => undefined,
        modelPreferencePersistence: () => quiet({ read: () => undefined }),
        terminalColorScheme: () => "light",
        cloud: true,
        servers: serverSource,
        serverSessions: sessions,
        waitlist: waitlistStore,
        signInEnded: (happyAgentId: string, result: { readonly ok: boolean }) => {
            if (!result.ok) return;
            const before = directory.get();
            const entry = before.happyAgents.find((candidate) => candidate.id === happyAgentId);
            if (entry?.remoteId !== undefined) {
                model.serverTold.set(entry.remoteId, moment);
                connect.serverSignedIn(entry.remoteId);
            }
            reach("a server's sign-in again finishes");
            const waiting =
                entry?.access?.state === "waitlisted" ||
                (entry?.remoteId !== undefined && waitlistStore.remembered(entry.remoteId));
            // The person is still on it: nothing of the flow's stands over
            // it but its own reservation.
            const screen = model.screen;
            const over =
                screen.kind !== "closed" &&
                screen.kind !== "entered" &&
                !("server" in screen && happyCloudConnectionId(screen.server) === entry?.remoteId);
            if (waiting && before.activeHappyAgentId === happyAgentId && !over)
                model.signedInAgain = entry?.remoteId;
            mods.shown.desktopCloudSignedInAgain(before, happyAgentId, {
                remembered: waitlistStore.remembered,
                waitlistShow: connect.waitlistShow,
            });
        },
    } as unknown as HappyAgentDirectoryDeps);
    const directoryStop = directory.subscribe(() => undefined);
    // What the directory really selects: a server selected is taken up.
    let activeSeen = directory.get().activeHappyAgentId;
    const selectionFollow = (): void => {
        const snapshot = directory.get();
        if (snapshot.activeHappyAgentId === activeSeen) return;
        activeSeen = snapshot.activeHappyAgentId;
        const entry = snapshot.happyAgents.find(
            (candidate) => candidate.id === snapshot.activeHappyAgentId,
        );
        selections.push(entry?.remoteId ?? String(snapshot.activeHappyAgentId));
        if (entry?.remoteId !== undefined) model.takenUp.add(entry.remoteId);
    };
    const selectionStop = directory.subscribe(selectionFollow);
    if (rng() % 2 === 0) directory.happyAgentActivate("local");

    const inApp = (connectionId: string): boolean =>
        directory.get().happyAgents.some((entry) => entry.remoteId === connectionId);
    /** The flow's asks out, by connection: none of them may find its connection removed. */
    const asking = new Map<string, number>();
    const askWatch = <T>(connectionId: string, work: Promise<T>): Promise<T> => {
        asking.set(connectionId, (asking.get(connectionId) ?? 0) + 1);
        return work.finally(() => {
            const left = (asking.get(connectionId) ?? 1) - 1;
            if (left === 0) asking.delete(connectionId);
            else asking.set(connectionId, left);
        });
    };
    // The first-run welcome, which a server to work in leaves, as the renderer has it.
    const welcome = mods.state.welcomeStoreCreate();
    if (world.welcomed) welcome.welcomeAcknowledge();
    /** Whether the welcome covers the app: never welcomed, or nothing to work in (no Happy here). */
    const welcomeShown = (): boolean =>
        !welcome.get().welcomeAcknowledged || !mods.shown.desktopRemoteUsable(directory.get());
    const opener = mods.shown.desktopCloudServerOpenerCreate({
        directory,
        connect: () => connect,
        startLeave: () => {
            if (welcome.get().welcomeAcknowledged) return;
            welcome.welcomeAcknowledge();
        },
    });
    const reports: DesktopCloudConnectReport[] = [];
    const flowBridge = signInFor("flow");
    connect = mods.connect.desktopCloudConnectStoreCreate({
        cloud: cloudFor("flow"),
        bridge: flowBridge,
        memory: mods.memory.desktopCloudSignInMemoryCreate(localStorageFake),
        inApp,
        selected: (connectionId) => {
            world.selectedAsked?.(connectionId);
            const shown = directory.get();
            return (
                shown.happyAgents.find((entry) => entry.id === shown.activeHappyAgentId)
                    ?.remoteId === connectionId
            );
        },
        sessions,
        servers: {
            ask: (connectionId) => {
                flowCall("ask", happyCloudServerNameOf(connectionId), {
                    ticket: als.getStore()?.ticket,
                });
                askStarting = true;
                try {
                    return askWatch(connectionId, directory.happyAgentCloudAsk!(connectionId));
                } finally {
                    askStarting = false;
                }
            },
            keep: (connectionId, created, gate) => {
                const name = happyCloudServerNameOf(connectionId);
                // The writes, checked as the host and storage have them once made.
                const write = (writes: () => void): Promise<boolean> =>
                    gate(() => {
                        const ticket = als.getStore()?.ticket;
                        flowCall("keep", name, { ticket });
                        const stored = new Map(storage);
                        writes();
                        // Storage holds exactly what it did, with this server
                        // waiting its turn and, made here, marked so: nothing else.
                        const waitlistOf = (text: string | undefined): Record<string, string> =>
                            JSON.parse(text ?? "{}") as Record<string, string>;
                        const before = waitlistOf(stored.get(WAITLIST_KEY));
                        const expected = { ...before, [connectionId]: "waitlisted" };
                        const written = waitlistOf(storage.get(WAITLIST_KEY));
                        const order = (records: Record<string, string>) =>
                            JSON.stringify(Object.entries(records).sort());
                        // Kept, or, its sign-in not holding, nothing written.
                        if (order(written) !== order(expected) && order(written) !== order(before))
                            violated(
                                `a keep of ${connectionId} left the waitlist stored as ${order(written)}, not ${order(expected)}`,
                            );
                        for (const key of new Set([...stored.keys(), ...storage.keys()]))
                            if (
                                key !== WAITLIST_KEY &&
                                stored.get(key) !== storage.get(key) &&
                                !(
                                    created !== undefined &&
                                    key === `happy.cloud.created.v1:connection:${connectionId}`
                                )
                            )
                                violated(`a keep of ${connectionId} wrote ${key}`);
                        const session = world.sessions.get(connectionId);
                        const reopened = mods.waitlist.desktopCloudWaitlistStoreCreate({
                            storage: localStorageFake,
                            open: () => undefined,
                        });
                        const record = ticket === undefined ? undefined : model.tickets.get(ticket);
                        // Its sign-in ended at the host after the newest
                        // read the window took since the keep was asked:
                        // stored as it stood, ended later.
                        const captured = model.captured.sessions.get(connectionId);
                        const endedSince =
                            record !== undefined &&
                            model.captured.moment > record.issued &&
                            (world.sessionChanged.get(connectionId) ?? 0) > model.captured.moment &&
                            captured?.state === "signedIn" &&
                            captured.kept === true;
                        const kept =
                            ((session?.state === "signedIn" && session.kept === true) ||
                                endedSince) &&
                            reopened.remembered(connectionId);
                        if (kept) reach("a keep is stored where a restart finds it");
                        if (record) {
                            record.kept = kept;
                            record.last = {
                                call: -1,
                                label: "keep's write",
                                final: true,
                                // Stored, as the window's newest read of the
                                // host's sign-ins could say: one signed in at
                                // the host since only the host can tell.
                                ok:
                                    kept &&
                                    sessions.get().sessions.get(connectionId)?.state === "signedIn",
                                settledAt: Date.now(),
                                spent: Date.now() - record.at,
                            };
                        }
                    });
                return directory.happyAgentCloudKeep!(connectionId, created, write);
            },
            enter: (connectionId, created) => {
                const ticket = als.getStore()?.ticket;
                flowCall("enter", happyCloudServerNameOf(connectionId), { ticket });
                const record = ticket === undefined ? undefined : model.tickets.get(ticket);
                if (record) {
                    record.enterFrom = hooks.connections.length;
                    record.enterAt = Date.now();
                }
                return directory.happyAgentCloudEnter!(connectionId, created);
            },
            open: (connectionId) => {
                const name = happyCloudServerNameOf(connectionId);
                if (
                    name !== undefined &&
                    model.made.has(connectionId) &&
                    !model.created.has(name) &&
                    // Joined by an invitation, which tells its own join.
                    !inviteAdopted.has(connectionId) &&
                    (model.joined.get(connectionId) ?? 0) === 0
                )
                    violated(`${connectionId} was joined and opened but never told as joined`);
                opener.open(connectionId);
                const opened = [...model.opens]
                    .reverse()
                    .find((candidate) => candidate.connectionId === connectionId);
                const shown = directory.get();
                const active = shown.happyAgents.find(
                    (entry) => entry.id === shown.activeHappyAgentId,
                );
                if (opened) opened.shown = active?.remoteId;
                // Opened as itself, the server is what the window shows: not
                // the first-run welcome over it.
                if (
                    active?.remoteId === connectionId &&
                    mods.shown.desktopRemoteShownAsItself(active) &&
                    welcomeShown()
                )
                    violated(`the flow opened ${connectionId} and the welcome still covers it`);
            },
            forget: (connectionId) => directory.happyAgentCloudForget!(connectionId),
            signInShow: (connectionId) => opener.open(connectionId),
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
    // The driver ran what its step handed out: the code after it works for no ticket.
    const connectStop = connect.subscribe(() => als.enterWith(undefined));
    /** Words a failure says when a read of this computer's own sign-ins could not be made. */
    const LOCAL_READ_WORDS = new Set([
        "Happy Cloud isn't reachable right now.",
        "Happy is still signing in to this server. Try again.",
        "Happy couldn't save this server's sign-in on this computer.",
    ]);
    const viewFollow = (): void => {
        // Drawn: the flow was not taken down and put up again as one move.
        model.followFrom = undefined;
        const shown = connect.get();
        const screen = model.screen;
        // A failure from a read of this computer's sign-ins that could not
        // be made, inside the limit: a read that failed is no answer.
        const failedTicket = model.failedTaken;
        model.failedTaken = undefined;
        const ticket = failedTicket === undefined ? undefined : model.tickets.get(failedTicket);
        if (ticket && shown?.kind === "failed" && "server" in ticket.effect) {
            const connectionId = happyCloudConnectionId(ticket.effect.server);
            // A keep said not kept with no write made: only a read could say so.
            const local =
                LOCAL_READ_WORDS.has(shown.message) &&
                ticket.sessionsFailed === true &&
                (shown.message !== "Happy couldn't save this server's sign-in on this computer." ||
                    (ticket.kept === undefined &&
                        world.sessions.get(connectionId)?.state === "signedIn"));
            if (local && !ticket.callFailed && spentOf(ticket) < LIMITS[ticket.effect.type])
                violated(
                    `ticket ${String(failedTicket)} (${ticket.effect.type}) failed on a read of this computer's sign-ins that could not be made: ${shown.message}`,
                );
        }
        // The name typed into the form, hidden while who signed in is read,
        // is there again once it is known.
        if (screen.kind !== "naming" && screen.kind !== "creating") {
            model.formSeen = undefined;
            model.formHidden = undefined;
            return;
        }
        if (shown?.kind === "create" && shown.waitlist?.joined !== true) {
            if (model.formHidden !== undefined && shown.name !== model.formHidden)
                violated(
                    `the name ${model.formHidden} typed before the account signed in again shows as "${shown.name}"`,
                );
            model.formHidden = undefined;
            model.formSeen = shown.name;
        } else if (shown?.kind === "servers" && shown.accountUnknown)
            model.formHidden ??= model.formSeen;
    };
    const viewStop = connect.subscribe(viewFollow);
    const invite = mods.invite.desktopCloudInviteStoreCreate({
        cloud: cloudFor("invite"),
        bridge: signInFor("invite"),
        inApp,
        connect: async (connectionId, wanted) => {
            const connected = await directory.happyAgentCloudConnect!(
                connectionId,
                undefined,
                wanted,
            );
            // As the renderer has it: a server selected leaves the welcome.
            if (connected.ok && connected.selected !== false) welcome.welcomeAcknowledge();
            return connected;
        },
        left: (connectionId) => mods.invite.desktopCloudServerLeft(sessions, connectionId, 5_000),
        entered: () => {
            lastEntered = true;
            model.opening = true;
            connect.connectCancel();
            model.opening = false;
        },
        accountChanged: (change) => {
            if (change === "signedIn") heardSignIn();
            else accountNoticed();
            connect.accountChanged(change);
        },
        adopt: (connectionId) => {
            model.takenUp.add(connectionId);
            inviteAdopted.add(connectionId);
            connect.connectionAdopt(connectionId);
        },
    });
    const adoptStop = mods.adopt.desktopCloudSelectionAdopt(directory, connect.connectionAdopt);
    const coveredFollow = (): void => {
        limitTrack();
        connect.coveredUpdate(covered());
    };
    const inviteStop = invite.subscribe(coveredFollow);
    coveredFollow();

    /*
     * The moves.
     */
    const view = () => connect.get();
    const entries = () => directory.get().happyAgents.filter((entry) => entry.remoteId);
    const names = ["delta", "alpha", "echo", "x", "delt", ""];
    /** Reads of who signed in the window made after a change of account, not yet done at the host. */
    const identityReads = (): Call[] =>
        world.calls.filter(
            (call) =>
                call.by === "flow" &&
                call.ticket === undefined &&
                (call.label === "accountRead" || call.label === "homeRead") &&
                call.executed === undefined,
        );
    /** The flow's calls the ticket it waits for made and the host still holds. */
    const awaitedCalls = (): Call[] => {
        const waits = happyCloudFlowWaits(model.screen);
        return waits === undefined ? [] : world.calls.filter((call) => call.ticket === waits);
    };
    /**
     * Servers another window can sign in to: not signed in now, and not one
     * this window's name form made, which no other window has heard of.
     */
    const otherWindowServers = (): CloudServer[] =>
        world.servers.filter(
            (server) =>
                world.sessions.get(happyCloudConnectionId(server.name))?.state !== "signedIn" &&
                !flowMade.has(server.name),
        );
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
            case "link":
            case "inviteOpen":
            case "sheet":
            case "time":
            case "drain":
            case "admit":
            case "accountEnd":
            case "selfHosted":
                return true;
            case "signIn":
                return shown?.kind === "welcome";
            case "email":
                return (
                    shown?.kind === "welcome" ||
                    shown?.kind === "email" ||
                    shown?.kind === "emailCode"
                );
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
            case "railRemove":
                return entries().length > 0;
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
                return (
                    shownInvite?.kind === "closed" &&
                    shownInvite.server !== undefined &&
                    shownInvite.opening !== true
                );
            case "inviteClose":
                return shownInvite !== undefined && shownInvite.kind !== "leaving";
            case "inviteLeft":
                return shownInvite?.kind === "leaving";
            case "coverLong":
                return !covered() && awaitedCalls().length > 0;
            case "execute":
                return world.calls.some((call) => call.executed === undefined);
            case "whoEarly":
                return identityReads().length > 0;
            case "settle":
                return world.calls.length > 0;
            case "notice":
                return world.notices > 0;
            case "land":
                return hooks.connections.some((record) => !record.disposed);
            case "otherWindow":
                return otherWindowServers().length > 0;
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
        ["email", 12],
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
        ["railRemove", 3],
        ["link", 8],
        ["signInAgain", 40],
        ["signInAgainCancel", 10],
        ["selfHosted", 2],
        ["keptOpen", 30],
        ["inviteOpen", 8],
        ["inviteJoin", 30],
        ["inviteSignIn", 30],
        ["inviteSignInSame", 60],
        ["inviteSignInCancel", 5],
        ["inviteSwitch", 20],
        ["inviteRetry", 10],
        ["inviteServerOpen", 40],
        ["inviteClose", 15],
        ["inviteLeft", 60],
        ["sheet", 6],
        ["coverLong", 6],
        ["execute", 80],
        ["whoEarly", 40],
        ["settle", 400],
        ["notice", 80],
        ["time", 25],
        ["land", 25],
        ["admit", 4],
        ["otherWindow", 4],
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
                // A name found free is mostly sent.
                const form = view();
                if (
                    kind === "submit" &&
                    form?.kind === "create" &&
                    form.availability === "available"
                )
                    return [kind, weight * 8];
                // Creates and keeps are short: a cover outlasting one is made likelier.
                const waited = model.tickets.get(happyCloudFlowWaits(model.screen) ?? -1);
                if (
                    kind === "coverLong" &&
                    (waited?.effect.type === "create" || waited?.effect.type === "keep")
                )
                    return [kind, weight * 30];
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
                kind === "time" || kind === "drain" || kind === "coverLong"
                    ? 99
                    : flushRoll < 3
                      ? 0
                      : flushRoll < 6
                        ? 1 + (flushRoll % 4)
                        : 99,
        };
    };

    /** The host executes a call: what it does there, and what it will answer. */
    const execute = (call: Call, outcome: Outcome): void => {
        if (call.executed) return;
        const moment = momentNext();
        call.executed = { label: outcome.label, answered: outcome.run(), moment };
    };
    /** The host's answer to a call reaches its caller. */
    const deliver = (call: Call): void => {
        world.calls.splice(world.calls.indexOf(call), 1);
        limitTrack();
        callDelivered(call);
        call.deliver(call.executed!.answered);
    };
    const outcomeOf = (call: Call, o: number): Outcome => {
        const outcomes = call.outcomes();
        // Each outcome can happen; the first, the call doing what it was asked, most often.
        return o % 2 === 0 ? outcomes[0]! : pick(outcomes, o >>> 1);
    };
    /** Executes the `r`th call not yet executed, its `o`th outcome. */
    const executeOne = (r: number, o: number): string => {
        const waiting = world.calls.filter((call) => call.executed === undefined);
        const call = pick(waiting, r);
        execute(call, outcomeOf(call, o));
        return `${call.by} ${call.label} executed: ${call.executed!.label}`;
    };
    /** Settles one outstanding call: the `r`th, executed now with its `o`th outcome where it was not. */
    const settleOne = (r: number, o: number): string => {
        const call = pick(world.calls, r);
        const before = call.executed;
        if (!before) execute(call, outcomeOf(call, o));
        // Who holds the account could not be read: the flow cannot tell a
        // renewal from a replacement, and replaces.
        if (call.by === "flow" && (call.label === "accountRead" || call.label === "homeRead"))
            whoUnread = !call.executed!.answered.ok;
        deliver(call);
        return `${call.by} ${call.label} ${before ? "answers" : ""}${call.executed!.label}`;
    };
    /** Every call settled the way it was asked to go, for the healthy end. */
    const settleWell = (call: Call): string => {
        if (!call.executed) execute(call, call.outcomes()[0]!);
        deliver(call);
        return `${call.by} ${call.label} ${call.executed!.label}`;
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

    /** Every call settled, every notice told, any number of times. */
    const settleAll = async (r: () => number, well = false): Promise<void> => {
        for (let round = 0; round < 400; round += 1) {
            await flush(99);
            als.enterWith(undefined);
            if (world.calls.length === 0 && world.notices === 0) return;
            if (world.notices > 0) {
                noticeOne();
                log.push("    sessions changed");
            } else if (well) log.push(`    ${settleWell(world.calls[0]!)}`);
            else log.push(`    ${settleOne(r(), r())}`);
        }
    };
    const drain = async (r: () => number, well = false): Promise<void> => {
        for (let round = 0; round < 6; round += 1) {
            await settleAll(r, well);
            await vi.advanceTimersByTimeAsync(50_000);
        }
        await settleAll(r, well);
    };
    /** Lands every connection whose server lets in whoever is signed in to it. */
    const landAll = async (): Promise<void> => {
        for (const record of hooks.connections.filter((candidate) => !candidate.disposed)) {
            const connectionId = record.happyAgentId.replace(/^connection:/u, "");
            const session = world.sessions.get(connectionId);
            const name = happyCloudServerNameOf(connectionId);
            const server = name === undefined ? undefined : serverNamed(name);
            const access =
                session?.state === "signedIn" && session.account
                    ? server?.members.get(session.account)
                    : undefined;
            if (access !== "active" || record.session !== undefined) continue;
            record.session = sessionFake();
            record.deps.changed();
            enterLanded(record);
        }
        await flush(99);
    };
    /** A connection the flow's enter waits for landed: that enter has its answer. */
    const enterLanded = (record: (typeof hooks.connections)[number]): void => {
        const connectionId = record.happyAgentId.replace(/^connection:/u, "");
        const waits = happyCloudFlowWaits(model.screen);
        const ticket = waits === undefined ? undefined : model.tickets.get(waits);
        if (
            ticket?.effect.type === "enter" &&
            happyCloudConnectionId(ticket.effect.server) === connectionId &&
            ticket.enterFrom !== undefined &&
            record.index >= ticket.enterFrom
        ) {
            if (process.env.HAPPY_CLOUD_ORDERING_TRACE === "1")
                log.push(`      ⤓ ${connectionId} landed for ${String(waits)}`);
            ticket.last = {
                call: -1,
                label: "landing",
                final: true,
                ok: true,
                settledAt: Date.now(),
                spent: Date.now() - ticket.at,
                landed: record,
            };
        }
    };

    /** The person opened `name` on its reservation, where it shows: it is theirs. */
    const reservationOpened = (name: string): void => {
        const screen = model.screen;
        if (screen.kind === "reserved" && screen.server === name)
            model.takenUp.add(happyCloudConnectionId(name));
    };

    /** An email step's next press: the welcome's Continue with email, the address, the code. */
    const emailStep = (r: number): string => {
        const shown = view();
        if (shown?.kind === "welcome") {
            connect.emailOpen();
            return "emailOpen";
        }
        if (shown?.kind === "email") {
            connect.emailUpdate(r % 5 === 0 ? "" : "someone@example.com");
            connect.emailCodeSend();
            return "emailCodeSend";
        }
        if (shown?.kind === "emailCode") {
            if (r % 7 === 0) {
                connect.back();
                return "back to the address";
            }
            connect.emailCodeUpdate(r % 2 === 0 ? "1" : "2");
            connect.emailCodeVerify();
            return "emailCodeVerify";
        }
        return "email: nothing";
    };

    /**
     * The control a screen's Back offers, as the screen says it, and where
     * pressing it must lead; none on the neutral view, which offers nothing
     * until who signed in is known.
     */
    const backOffered = (
        shown: CloudConnectView | undefined,
    ): { label: string; leads: readonly HappyCloudFlowScreen["kind"][] } | undefined => {
        if (!shown) return undefined;
        switch (shown.kind) {
            case "servers":
                if (shown.accountUnknown) return undefined;
                return shown.joining !== undefined
                    ? { label: "Back", leads: ["list"] }
                    : { label: "Use another account", leads: ["signedOut"] };
            case "create":
                if (shown.waitlist?.joined) return { label: "Back", leads: ["list", "closed"] };
                if (shown.busy) return { label: "Back", leads: ["naming", "list"] };
                return shown.back
                    ? { label: "Back", leads: ["list"] }
                    : { label: "Back, signing out", leads: ["signedOut"] };
            case "failed":
                return model.screen.kind === "signedOut"
                    ? { label: "Back", leads: ["signedOut"] }
                    : { label: "Back", leads: ["list", "signedOut", "closed"] };
            case "banned":
                return { label: "Back", leads: ["list", "signedOut", "closed"] };
            default:
                return { label: "Back", leads: ["signedOut", "closed"] };
        }
    };
    /**
     * A control the shown screen offers, pressed: its label is recorded with
     * what pressing it did, which must be what its screen says.
     */
    const press = (
        shown: CloudConnectView | undefined,
        label: string,
        leads: readonly HappyCloudFlowScreen["kind"][],
        act: () => void,
    ): string => {
        // Whose screen it is: its list's account, or, loading the list
        // after a sign-in, whoever signed in.
        const screen = model.screen;
        model.press = {
            label,
            account: "home" in screen && screen.home !== undefined ? model.listAs : holder(),
        };
        try {
            act();
        } finally {
            model.press = undefined;
        }
        const did = model.screen.kind;
        if (!leads.includes(did))
            violated(`"${label}" on ${String(shown?.kind)} did ${did}, not ${leads.join(" or ")}`);
        return `"${label}" → ${did}`;
    };
    const apply = async (move: Move): Promise<string> => {
        const [r1, r2, r3] = move.r;
        const shown = view();
        reach(`move ${move.kind}`);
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
            case "email":
                return emailStep(r1);
            case "cancel":
                return press(shown, "Close", ["closed"], connect.connectCancel);
            case "confirm":
                return press(
                    shown,
                    "Try again",
                    model.screen.kind === "signedOut" ? ["signedOut"] : ["connecting"],
                    connect.connectConfirm,
                );
            case "back": {
                const offered = backOffered(shown);
                if (!offered) return "back: nothing offered";
                return press(shown, offered.label, offered.leads, connect.back);
            }
            case "pick": {
                if (
                    shown?.kind !== "servers" ||
                    shown.servers.status !== "ready" ||
                    shown.joining !== undefined
                )
                    return "pick: none offered";
                const server =
                    shown.servers.servers[r1 % Math.max(1, shown.servers.servers.length)];
                if (!server) return "pick: none";
                return press(
                    shown,
                    `${server.inApp ? "Open" : "Join"} ${server.name}`,
                    ["connecting"],
                    () => connect.serverPick(server.id),
                );
            }
            case "createOpen":
                if (shown?.kind !== "servers" || shown.joining !== undefined)
                    return "createOpen: not offered";
                return press(shown, "Create your own", ["naming"], connect.createOpen);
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
                if (
                    shown?.kind !== "create" ||
                    shown.busy === true ||
                    shown.waitlist?.joined === true ||
                    shown.availability !== "available"
                )
                    return "serverCreate: not offered";
                return press(
                    shown,
                    shown.waitlist ? "Reserve" : "Create",
                    ["creating"],
                    connect.serverCreate,
                );
            case "retry":
                return press(shown, "Try again", ["loading"], connect.serversRetry);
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
                if (mods.shown.desktopReservationShown(entry) && name !== undefined) {
                    connect.waitlistShow(name);
                    reservationOpened(name);
                } else directory.happyAgentActivate(entry.id);
                model.opening = false;
                return `rail ${entry.id}`;
            }
            case "railRemove": {
                const entry = pick(entries(), r1);
                // The person's to remove, as it goes or not: no longer the flow's.
                model.takenUp.add(entry.remoteId!);
                mods.shown.desktopCloudServerRemove(
                    cloudFor("rail"),
                    directory,
                    entry.remoteId!,
                    connect.connectionAdopt,
                );
                reach("the rail removes a server");
                return `rail: Remove ${entry.id} from Happy`;
            }
            case "link": {
                // A server's link from outside: dismisses the flow and selects
                // the server, in one call stack.
                const name = pick(["alpha", "bravo", "carol", "golf"], r1);
                const connectionId = happyCloudConnectionId(name);
                const entry = directory
                    .get()
                    .happyAgents.find((candidate) => candidate.remoteId === connectionId);
                model.opening = true;
                const flowUp = view() !== undefined;
                opener.show(connectionId);
                // Opened by the person: theirs, whatever the flow saved to ask it.
                if (entry) reservationOpened(name);
                model.opening = false;
                if (entry && mods.shown.desktopReservationShown(entry))
                    reach("a link shows a reservation");
                else if (entry && flowUp)
                    reach("a link selects a server over the flow in one call stack");
                return `link to @${name}`;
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
            case "selfHosted": {
                // A server added by its address, signed in to at its own page:
                // the account is not touched.
                void serverSource
                    .serverSignIn(
                        SELF_HOSTED,
                        { signInOpened: () => undefined },
                        new AbortController().signal,
                    )
                    .then(
                        () => reach("a self-hosted server is signed in to"),
                        () => undefined,
                    );
                return "a self-hosted server's sign-in";
            }
            case "keptOpen": {
                const entry = pick(
                    entries().filter((candidate) => candidate.access?.state === "waitlisted"),
                    r1,
                );
                const name = happyCloudServerNameOf(entry.remoteId!)!;
                model.opening = true;
                connect.waitlistShow(name);
                reservationOpened(name);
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
                    const call = world.calls.find(
                        (candidate) =>
                            candidate.by === "invite" && candidate.label.startsWith(label),
                    );
                    if (!call) return false;
                    const chosen = call
                        .outcomes()
                        .find((candidate) => outcome === undefined || candidate.label === outcome);
                    if (!chosen) return false;
                    execute(call, chosen);
                    deliver(call);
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
                reach("same account again under an invitation");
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
                reach("an accepted invitation's server is opened");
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
            case "coverLong": {
                // A sheet over the flow while it waits; the calls it waits on
                // answer well at once, and the sheet stays past the limit.
                const waits = happyCloudFlowWaits(model.screen)!;
                const ticket = model.tickets.get(waits)!;
                sheet = true;
                coveredFollow();
                for (let round = 0; round < 6; round += 1) {
                    const out = world.calls.filter((call) => call.ticket === waits);
                    if (out.length === 0) break;
                    for (const call of out) settleWell(call);
                    await flush(99);
                }
                await vi.advanceTimersByTimeAsync(LIMITS[ticket.effect.type] + 1_000);
                sheet = false;
                coveredFollow();
                if (
                    (ticket.last?.ok === true && ticket.last.final) ||
                    // A keep's last step, its write, waits for the screen to be on top.
                    (ticket.effect.type === "keep" && awaitedCalls().length === 0)
                )
                    reach(
                        `a cover outlasts the ${ticket.effect.type} limit with its call answered`,
                    );
                return `a sheet over ${ticket.effect.type} ${String(waits)} outlasts its limit, its calls answered`;
            }
            case "execute":
                return executeOne(r1, r2);
            case "whoEarly": {
                // A read of who signed in is done at once at the host, and
                // answers whenever: often after the account changed again.
                const call = pick(identityReads(), r1);
                execute(call, call.outcomes()[0]!);
                return `${call.by} ${call.label} executed early: ${call.executed!.label}`;
            }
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
                            cause: new mods.state.HappyAgentApiError(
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
                enterLanded(record);
                return `${connectionId} lands`;
            }
            case "admit": {
                const server = pick(world.servers, r1);
                const account = pick([A, B] as const, r2);
                if (!server.members.has(account)) return "admit: none";
                server.members.set(account, "active");
                return `${server.name} lets ${account} in`;
            }
            case "otherWindow": {
                // Another window signs a server in: the host's word changes
                // with nothing done here.
                const server = pick(otherWindowServers(), r1);
                const members = [...server.members.keys()];
                const account = members.length === 0 ? A : pick(members, r2);
                sessionSet(happyCloudConnectionId(server.name), {
                    state: "signedIn",
                    account,
                    kept: world.keyring,
                });
                world.otherWindowAt.set(
                    happyCloudConnectionId(server.name),
                    world.sessionChanged.get(happyCloudConnectionId(server.name))!,
                );
                sessionChanged();
                reach("another window signs a server in");
                return `another window signs @${server.name} in as ${account}`;
            }
            case "serverSessionEnd": {
                const signedIn = [...world.sessions].filter(
                    ([, session]) => session.state === "signedIn",
                );
                const [connectionId] = pick(signedIn, r1);
                sessionSet(connectionId, { state: "signedOut" });
                sessionChanged();
                return `${connectionId}'s own sign-in ends`;
            }
            case "restored": {
                const restoring = [...world.sessions].filter(
                    ([, session]) => session.state === "restoring",
                );
                const [connectionId, session] = pick(restoring, r1);
                const state = r2 % 3 === 0 ? "signedOut" : "signedIn";
                sessionSet(connectionId, { ...session, state });
                sessionChanged();
                return `${connectionId} restored: ${state}`;
            }
            case "accountEnd":
                world.cred = undefined;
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
    /** A read of the host's sign-ins that failed is tried again, notice or not. */
    const sessionsLiveCheck = (): void => {
        if (
            model.sessionsFailedAt !== undefined &&
            !world.calls.some((call) => call.label === "sessionsRead") &&
            Date.now() > model.sessionsFailedAt + SESSIONS_RETRY_LAST_MS + 50
        )
            violated(
                "the host's sign-ins were read, the read failed, and they were never read again",
            );
    };
    const limitCheck = (): void => {
        sessionsLiveCheck();
        if (covered() || model.exchanging > 0) return;
        // Who signed in is still being read: the flow hears nothing until then.
        if (Date.now() <= model.heardAt + IDENTITY_LIMIT_MS + 50) return;
        const waits = happyCloudFlowWaits(model.screen);
        if (waits === undefined) return;
        const ticket = model.tickets.get(waits);
        if (!ticket) return;
        // One limit for one ticket, asked again or not: time its work was
        // held under a cover before a call, or while who signed in was read,
        // is not counted against it.
        const limit = LIMITS[ticket.effect.type];
        if (spentOf(ticket) > limit + 50)
            violated(
                `${model.screen.kind} waited ${String(Date.now() - ticket.at)} ms for ${ticket.effect.type}, ${String(spentOf(ticket))} ms of it counted, past its limit`,
            );
    };

    /**
     * Nothing of an account the window cannot yet tell is the same is shown
     * as live: once told the account changed, the screen shows no list or
     * name form read before then until it knows the account is still that
     * list's.
     */
    const liveCheck = (): void => {
        if (covered()) return;
        const shown = view();
        const live =
            (shown?.kind === "servers" && shown.servers.status === "ready") ||
            (shown?.kind === "create" && shown.busy !== true && shown.waitlist?.joined !== true);
        if (!live) return;
        if (model.accountNotices > model.listNotices && model.knownAs !== model.listAs)
            violated(
                `${String(model.listAs)}'s ${shown.kind === "servers" ? "servers" : "name form"} shown live after the account changed to ${String(model.knownAs ?? holder() ?? "nobody")}, not yet known to be the same`,
            );
    };

    /**
     * What the screen projects is the account whose list is under it, as the
     * host recorded the credential that list was read with: on every
     * uncovered list, name form and reservation, the email shown is that
     * account's, and the rows shown are the list's, each a server that
     * account is on. A list on show is drawn as a list, and the neutral view
     * stands only while who signed in is not known to be the same.
     */
    const projectionCheck = (): void => {
        if (covered()) return;
        const shown = view();
        const screen = model.screen;
        if (!shown || !("home" in screen) || screen.home === undefined) return;
        if (shown.kind === "servers" && shown.accountUnknown) {
            if (
                model.knownAs !== undefined &&
                model.knownAs === model.account &&
                model.knownAs === holder()
            )
                violated(
                    `${screen.kind} is hidden behind the neutral view though ${model.knownAs} is known to be the account it showed`,
                );
            return;
        }
        const as = model.listAs;
        const email =
            shown.kind === "servers"
                ? shown.account?.email
                : shown.kind === "create"
                  ? shown.waitlist?.email
                  : undefined;
        if (as !== undefined && email !== undefined && email !== as)
            violated(
                `${email} is shown on ${as}'s ${shown.kind === "servers" ? "servers" : "name form"}`,
            );
        const drawnAsList =
            screen.kind === "list" ||
            (shown.kind === "servers" && shown.servers.status === "ready");
        if (!drawnAsList) return;
        if (shown.kind !== "servers" || shown.servers.status !== "ready") {
            violated(
                `a list of ${String(as)}'s servers is drawn as ${shown.kind}${shown.kind === "servers" ? ` ${shown.servers.status}` : ""}`,
            );
            return;
        }
        const rows = shown.servers.servers.map((server) => server.name);
        if (rows.join() !== screen.home.servers.join())
            violated(`the list shows ${rows.join()} for a list of ${screen.home.servers.join()}`);
        for (const name of rows) {
            const server = serverNamed(name);
            if (as !== undefined && !server?.members.has(as) && !model.created.has(name))
                violated(`${as}'s list shows ${name}, which ${as} is not on`);
        }
    };

    /** A sign-in the host's word says holds is never shown as failed or wanted. */
    const signInCheck = (): void => {
        const known = sessions.get();
        if (!known.loaded) return;
        for (const entry of entries()) {
            const phase = entry.signIn?.phase;
            if (phase !== "failed" && phase !== "required") continue;
            if (known.sessions.get(entry.remoteId!)?.state === "signedIn")
                violated(`${entry.id} shows its sign-in ${phase} though the host says signed in`);
        }
    };

    /** The flow's open selected that server, as the directory says. */
    const openCheck = (): void => {
        const snapshot = directory.get();
        const active = snapshot.happyAgents.find(
            (entry) => entry.id === snapshot.activeHappyAgentId,
        )?.remoteId;
        for (const opened of model.opens.splice(0))
            if (
                !selections.slice(opened.selections).includes(opened.connectionId) &&
                active !== opened.connectionId &&
                opened.shown !== opened.connectionId
            )
                violated(`the flow opened ${opened.connectionId}, and it was never selected`);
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
            // The flow over it went on to the account's own sign-in: its
            // session ended, and the person signs in again first.
            const signingIn = model.screen.kind === "signedOut" && holder() === undefined;
            // Or the person removed it from Happy meanwhile.
            if (!onIt && !opened && !signingIn && inApp(again))
                violated(
                    `a sign-in again on ${again} ended on neither its reservation nor the server`,
                );
            const shown = view();
            if (
                onIt &&
                shown?.kind === "failed" &&
                shown.message === "Your sign-in to this server ended." &&
                world.sessions.get(again)?.state === "signedIn"
            )
                violated(`a sign-in again on ${again} ended on a screen saying its sign-in ended`);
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
        if (before.home !== undefined && model.accountNotices > model.listNotices) return;
        // The account's session ended, or another's began: read again as whoever holds it.
        if (
            (after.kind === "signedOut" ||
                (after.kind === "loading" && before.home !== undefined)) &&
            (holder() === undefined || holder() !== account)
        )
            return;
        // Its own sign-in ended: the server itself, signed out.
        const session = world.sessions.get(happyCloudConnectionId(server));
        if (after.kind === "closed" && session?.state !== "signedIn") return;
        // Ended as the host's newest word since it was asked had it, and
        // signed in to again at the host after that word.
        const asked = [...model.tickets.values()]
            .reverse()
            .find((ticket) => ticket.effect.type === "ask" && ticket.effect.server === server);
        if (
            after.kind === "closed" &&
            asked !== undefined &&
            model.captured.moment > asked.issued &&
            sessions.get().sessions.get(happyCloudConnectionId(server))?.state !== "signedIn" &&
            // Not this window's own sign-in again, which it was told of.
            (model.serverTold.get(happyCloudConnectionId(server)) ?? 0) < asked.issued
        )
            return;
        // Found ended while its own sign-in was being made again: the server
        // itself, whose sign-in, once made, brings the reservation back.
        const entry = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === happyCloudConnectionId(server));
        if (after.kind === "closed" && entry?.signIn?.phase === "browser") return;
        // Or cancelled as the host issued it: the window was told it ended.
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

    /**
     * The end: whatever covers the flow goes, the host answers everything
     * well, sign-ins being restored are restored, and what that must lead to
     * happens with nobody pressing anything.
     */
    const continuation = async (): Promise<void> => {
        const endRng = rngCreate(seed ^ 0x5bd1e995);
        /** Healthy time: every call answers well and every connection lands, a few seconds at a time. */
        const healthy = async (ms: number, until?: () => boolean): Promise<void> => {
            for (
                let passed = 0;
                passed < ms && !(passed > 0 && until?.());
                passed += HEALTHY_STEP_MS
            ) {
                await settleAll(endRng, true);
                await landAll();
                await settleAll(endRng, true);
                await vi.advanceTimersByTimeAsync(HEALTHY_STEP_MS);
                sessionsLiveCheck();
            }
            await settleAll(endRng, true);
            await landAll();
        };
        // The invitation finishes or is closed; the sheet goes.
        for (let round = 0; round < 12 && covered(); round += 1) {
            sheet = false;
            const shown = invite.get();
            if (shown?.kind === "leaving") invite.inviteLeft(shown.invitation);
            else if (
                shown !== undefined &&
                shown.kind !== "joining" &&
                !(shown.kind === "closed" && shown.opening === true)
            )
                invite.inviteClose();
            coveredFollow();
            if (shown?.kind === "joining") reach("the continuation lands an invitation's join");
            await healthy(5_000, () => !covered());
        }
        if (covered()) violated(`the invitation never went: ${String(invite.get()?.kind)}`);
        for (const [connectionId, session] of world.sessions)
            if (session.state === "restoring") {
                sessionSet(connectionId, { ...session, state: "signedIn" });
                sessionChanged();
            }
        // Everything answers well, past every limit, or until nothing is left to answer.
        await healthy(
            Math.max(...Object.values(LIMITS)) + IDENTITY_LIMIT_MS,
            () =>
                world.calls.length === 0 &&
                world.notices === 0 &&
                model.sessionsFailedAt === undefined &&
                model.exchanging === 0 &&
                happyCloudFlowWaits(model.screen) === undefined &&
                [...model.tickets.values()].every((ticket) => ticket.answers > 0),
        );
        await settleAll(endRng, true);
        log.push("everything settles, well");
        // Every ticket ever given out was answered, exactly once.
        for (const [ticket, record] of model.tickets)
            if (record.answers !== 1)
                violated(
                    `ticket ${String(ticket)} (${record.effect.type}) was answered ${String(record.answers)} times`,
                );
        if (happyCloudFlowWaits(model.screen) !== undefined && model.screen.kind !== "list")
            violated(`the flow still waits on ${model.screen.kind} with everything answered`);
        /** Who the server would let in now, by its own sign-in or the account's. */
        const memberOf = (name: string, kept: boolean): Email | undefined => {
            const session = world.sessions.get(happyCloudConnectionId(name));
            if (session?.state === "signedIn") return session.account;
            // A kept server's own screen never asks the account for a token.
            return kept ? undefined : world.cred?.account;
        };
        // On a screen to try again from, the person does, with everything
        // healthy: the server opens or its reservation shows.
        const retried = model.screen;
        if (retried.kind === "loadFailed") {
            log.push("the person presses Try again");
            connect.serversRetry();
            await healthy(LIMITS.load + IDENTITY_LIMIT_MS, () => model.screen.kind !== "loading");
            if (model.screen.kind === "loadFailed")
                violated("the servers could not be read again with everything healthy");
        }
        if (retried.kind === "failed" && view()?.kind === "failed") {
            const server = serverNamed(retried.server);
            const account = memberOf(retried.server, retried.home === undefined);
            const access = account === undefined ? undefined : server?.members.get(account);
            // Nowhere to hold a place on the waitlist: let in first.
            if (access === "waitlisted" && !world.keyring && account !== undefined)
                server!.members.set(account, "active");
            log.push("the person presses Try again");
            connect.connectConfirm();
            await healthy(
                LIMITS.ask + LIMITS.enter + LANDING_LIMIT_MS,
                () => happyCloudFlowWaits(model.screen) === undefined,
            );
            const after = model.screen;
            const reached =
                (after.kind === "entered" && after.server === retried.server) ||
                (after.kind === "reserved" && after.server === retried.server) ||
                (after.kind === "banned" && access === "banned");
            if (access !== undefined && !reached)
                violated(
                    `Try again on ${retried.server}, which lets ${String(account)} in as ${access}, ended on ${after.kind}`,
                );
        }
        const screen = model.screen;
        // A waiting member is let in: the reservation goes onto the server.
        if (screen.kind === "reserved") {
            const connectionId = happyCloudConnectionId(screen.server);
            const session = world.sessions.get(connectionId);
            const server = serverNamed(screen.server);
            if (
                session?.state === "signedIn" &&
                session.account &&
                server?.members.has(session.account)
            ) {
                server.members.set(session.account, "active");
                await healthy(30_000, () => model.screen.kind === "entered");
                const after = model.screen;
                if (after.kind !== "entered" || after.server !== screen.server)
                    violated(
                        `the reservation of ${screen.server} let its member in, and the flow is on ${after.kind}`,
                    );
                else {
                    reach("the continuation lets a waiting member in");
                    const active = directory.get().activeHappyAgentId;
                    const entry = directory
                        .get()
                        .happyAgents.find((candidate) => candidate.id === active);
                    if (entry?.remoteId !== connectionId)
                        violated(
                            `${connectionId} let its member in and is not the server selected`,
                        );
                }
            }
        }
        openCheck();
        signInCheck();
        quiescentCheck();
    };

    /*
     * The run.
     */
    const moves: Move[] = [];
    const count = plan.moves?.length ?? plan.count ?? 0;
    /** One move, as the person, the host or the test makes it, and the checks after it. */
    const moveRun = async (move: Move): Promise<void> => {
        als.enterWith(undefined);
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
        als.enterWith(undefined);
        reservationCheck(move, before, epoch, account);
        if (
            shownBefore === undefined &&
            view() !== undefined &&
            !PERSON.has(move.kind) &&
            !model.opening
        ) {
            const screen = model.screen;
            const active = directory.get().activeHappyAgentId;
            const entry = directory.get().happyAgents.find((candidate) => candidate.id === active);
            if (!("server" in screen) || entry?.remoteId !== happyCloudConnectionId(screen.server))
                violated(`the flow's screen opened over ${String(active)} with nobody asking`);
        }
        openCheck();
        if (move.flush >= 99) {
            limitCheck();
            liveCheck();
            signInCheck();
            projectionCheck();
        }
        const failedView = view();
        if (
            failedView?.kind === "failed" &&
            failedView.message === "Keeping this server was stopped."
        )
            violated("a keep the flow still waited for was told it was stopped");
        if (violations.length > 0) throw new Violation(violations.join("\n"));
    };
    const harness: Harness = {
        async move(kind, r = [0, 0, 0]) {
            const move: Move = { kind, r, flush: 99 };
            moves.push(move);
            if (!possible(kind)) throw new Error(`No ${kind} can be made now.`);
            await moveRun(move);
        },
        async settleAll() {
            await settleAll(() => 0, true);
        },
        check() {
            openCheck();
            limitCheck();
            liveCheck();
            signInCheck();
            projectionCheck();
            if (violations.length > 0) throw new Violation(violations.join("\n"));
        },
        connect,
        invite,
        directory,
        opener,
        world,
        view,
        screen: () => model.screen,
        held: (label, by) =>
            world.calls.some(
                (call) => call.label.startsWith(label) && (by === undefined || call.by === by),
            ),
        execute(label, options = {}) {
            const call = world.calls.find(
                (candidate) =>
                    candidate.label.startsWith(label) &&
                    (options.by === undefined || candidate.by === options.by),
            );
            if (!call) throw new Error(`No call ${label} is held.`);
            const outcome = call
                .outcomes()
                .find(
                    (candidate) =>
                        options.outcome === undefined || candidate.label === options.outcome,
                );
            if (!outcome) throw new Error(`${label} cannot ${String(options.outcome)}.`);
            execute(call, outcome);
            log.push(`${call.by} ${call.label} executed: ${call.executed!.label}`);
        },
        async settle(label, options = {}) {
            const call = world.calls.find(
                (candidate) =>
                    candidate.label.startsWith(label) &&
                    (options.by === undefined || candidate.by === options.by),
            );
            if (!call) throw new Error(`No call ${label} is held.`);
            if (!call.executed) harness.execute(label, options);
            deliver(call);
            log.push(`${call.by} ${call.label} answers`);
            await flush(99);
        },
        async notice() {
            while (world.notices > 0) noticeOne();
            await flush(99);
        },
        async time(ms) {
            await vi.advanceTimersByTimeAsync(ms);
            await flush(99);
        },
        flush: () => flush(99),
        sheet(open) {
            sheet = open;
            coveredFollow();
        },
        async land(connectionId) {
            const record = hooks.connections.find(
                (candidate) =>
                    !candidate.disposed && candidate.happyAgentId === `connection:${connectionId}`,
            );
            if (!record) throw new Error(`${connectionId} has no connection to land.`);
            record.session = sessionFake();
            record.deps.changed();
            enterLanded(record);
            await flush(99);
        },
    };
    try {
        if (plan.script) {
            await plan.script(harness);
            if (violations.length > 0) throw new Violation(violations.join("\n"));
        }
        for (let index = 0; index < count; index += 1) {
            const move = plan.moves ? plan.moves[index]! : moveChoose();
            moves.push(move);
            if (!possible(move.kind)) continue;
            await moveRun(move);
        }
        await continuation();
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
        connectStop();
        viewStop();
        directoryStop();
        world.calls.length = 0;
        vi.clearAllTimers();
        vi.unstubAllGlobals();
        als.enterWith(undefined);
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

/** Runs with fake timers, as every run does. */
async function timed<T>(work: () => Promise<T>): Promise<T> {
    vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    try {
        return await work();
    } finally {
        vi.useRealTimers();
    }
}

/** Whether a run of moves fails, and how. */
async function failure(
    mods: Modules,
    seed: number,
    moves: readonly Move[],
): Promise<string | undefined> {
    try {
        await timed(() => run(mods, seed, { moves }));
        return undefined;
    } catch (error) {
        return error instanceof Violation ? error.message : String(error);
    }
}

/** Removes moves while the run still fails the same way, as far as is cheap. */
async function shrink(
    mods: Modules,
    seed: number,
    moves: readonly Move[],
    message: string,
): Promise<Move[]> {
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
            if (same(await failure(mods, seed, candidate))) {
                current = candidate;
                removed = true;
            }
        }
        if (!removed) chunk = Math.floor(chunk / 2);
    }
    return current;
}

/** What a replay of `moves` did, move by move. */
async function replay(
    mods: Modules,
    seed: number,
    moves: readonly Move[],
): Promise<readonly string[]> {
    try {
        return (await timed(() => run(mods, seed, { moves }))).log;
    } catch (error) {
        return error instanceof Violation ? [...error.log, `✗ ${error.message}`] : [String(error)];
    }
}

afterEach(() => {
    vi.useRealTimers();
});

const seedsWanted = Number(process.env.HAPPY_CLOUD_ORDERING_SEEDS ?? "0");
const seedFrom = Number(process.env.HAPPY_CLOUD_ORDERING_FROM ?? "1");
const seedOne = process.env.HAPPY_CLOUD_ORDERING_SEED;
const DEFAULT_SEEDS = 300;
const SEEDS: readonly number[] =
    seedOne !== undefined
        ? [Number(seedOne)]
        : Array.from(
              { length: seedsWanted > 0 ? seedsWanted : DEFAULT_SEEDS },
              (_, index) => index + seedFrom,
          );
const MOVES = Number(process.env.HAPPY_CLOUD_ORDERING_MOVES ?? "300");
const surveying = process.env.HAPPY_CLOUD_ORDERING_SURVEY === "1";
const mutating = process.env.HAPPY_CLOUD_ORDERING_MUTATIONS === "1";

/** A violation's kind, without the names and numbers of one run. */
const kindOf = (message: string): string =>
    message
        .split("\n")[0]!
        .replace(
            /cloud-[a-z]+|connection:cloud-[a-z]+|ticket \d+|\d+ ms|[a-z]@example\.com|\b(alpha|bravo|carol|delta|echo|golf|delt)\b/gu,
            "…",
        );

it.runIf(surveying)(
    "surveys what the ordering test finds over many seeds, and fails when it finds anything",
    { timeout: 3_600_000 },
    async () => {
        const mods = await modulesLoad();
        const found = new Map<string, { count: number; seeds: number[] }>();
        for (const seed of SEEDS) {
            try {
                await timed(() => run(mods, seed, { count: MOVES }));
            } catch (error) {
                const kind =
                    error instanceof Violation ? kindOf(error.message) : `thrown: ${String(error)}`;
                const known = found.get(kind) ?? { count: 0, seeds: [] };
                known.count += 1;
                if (known.seeds.length < 8) known.seeds.push(seed);
                found.set(kind, known);
            }
        }
        console.log(
            [...coverage]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, count]) => `${key}: ${String(count)}`)
                .join("\n"),
        );
        console.log(
            `the host signing out a session its caller was not told of: ${String(hostRaces)}; a call going with such a session: ${String(hostWrites)}; a connection another window had just made, given as new: ${String(hostGiven)}`,
        );
        const summary =
            [...found]
                .sort((a, b) => b[1].count - a[1].count)
                .map(
                    ([kind, { count, seeds }]) =>
                        `${String(count)}× ${kind}  (seeds ${seeds.join(", ")})`,
                )
                .join("\n") || "nothing found";
        console.log(summary);
        expect(found.size, summary).toBe(0);
    },
);

/*
 * The bugs the randomized test found, each as the sequence that showed it.
 * Each runs the same ending and checks as a randomized run.
 */

/** Signed in as `account`, before the window opens. */
function signedInAs(world: World, account: Email): void {
    world.gens += 1;
    world.cred = { account, gen: world.gens };
    world.signIns += 1;
}

/** The account's three servers, the same in every named test. */
function serversUsual(
    world: World,
    add: (name: string, members: [Email, ServerAccess][]) => void,
): void {
    world.homeRead = true;
    world.keyring = true;
    world.waitlist.set(A, false);
    world.waitlist.set(B, false);
    add("alpha", [
        [A, "active"],
        [B, "active"],
    ]);
    add("bravo", [[A, "waitlisted"]]);
    add("carol", [
        [B, "active"],
        [A, "waitlisted"],
    ]);
}

/** The named sequences, by title, for the mutation proof to play against each break. */
const SEQUENCES = new Map<string, Pick<Plan, "setup" | "script">>();

/** A named sequence, run as a scripted run. */
const sequence = (title: string, plan: Pick<Plan, "setup" | "script">): void => {
    SEQUENCES.set(title, plan);
    // Its first run loads the modules under test, which can take seconds.
    it.skipIf(surveying || mutating)(title, { timeout: 60_000 }, async () => {
        const mods = await modulesLoad();
        try {
            const { log } = await timed(() => run(mods, 1, plan));
            if (process.env.HAPPY_CLOUD_ORDERING_LOG === "1") console.log(log.join("\n"));
        } catch (error) {
            if (!(error instanceof Violation)) throw error;
            expect.fail(`${error.message}\n\n${error.log.map((line) => `  ${line}`).join("\n")}`);
        }
    });
};

describe("the bugs the ordering test found", () => {
    sequence("opening a server from outside never removes the sign-in it is opened with", {
        setup: (world, add, storage) => {
            serversUsual(world, add);
            signedInAs(world, A);
            // bravo, kept waiting its turn, is the server selected.
            world.sessions.set("cloud-bravo", { state: "signedIn", account: A, kept: true });
            storage.set("happy.cloud.waitlist.v1", JSON.stringify({ "cloud-bravo": "waitlisted" }));
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            expect(h.screen().kind).toBe("list");
            // alpha's row: its token is issued, then its access can't be read.
            await h.move("pick");
            await h.settle("sessionsRead");
            await h.settle("serverConnect", { by: "flow" });
            await h.notice();
            await h.settle("sessionsRead");
            await h.settle("access cloud-alpha", { outcome: "rejects" });
            expect(h.screen().kind).toBe("failed");
            // A link to alpha dismisses the flow and selects alpha in one call stack.
            await h.move("link", [0, 0, 0]);
            await h.settleAll();
            expect(h.world.sessions.get("cloud-alpha")?.state).toBe("signedIn");
        },
    });

    /** alpha's sign-in phase, as its own screen shows it. */
    const alphaSignIn = (h: Harness) =>
        h.directory.get().happyAgents.find((entry) => entry.remoteId === "cloud-alpha")?.signIn
            ?.phase;
    /** Another window signs alpha in: the host's word changes, and the window hears it. */
    const alphaSignedInElsewhere = async (h: Harness): Promise<void> => {
        h.world.sessions.set("cloud-alpha", { state: "signedIn", account: A, kept: true });
        h.world.notices += 1;
        await h.notice();
        await h.settle("sessionsRead");
    };
    /** alpha's own sign-in ended; its Sign in again goes as far as the account's list, which fails. */
    const alphaSignInFails = async (h: Harness, between?: () => Promise<void>): Promise<void> => {
        await h.settleAll();
        expect(alphaSignIn(h)).toBe("required");
        await h.move("signInAgain");
        await h.settle("signInBegin", { by: "server" });
        expect(alphaSignIn(h)).toBe("browser");
        await between?.();
        await h.settle("signInFinish", { by: "server", outcome: `signs in as ${A}` });
        // Who signed in is read before the server's own sign-in goes on.
        await h.settle(h.held("accountRead", "flow") ? "accountRead" : "homeRead", { by: "flow" });
        await h.settle("serversList", { by: "server", outcome: "rejects" });
    };
    const alphaEnded = (
        world: World,
        add: (name: string, members: [Email, ServerAccess][]) => void,
    ): void => {
        serversUsual(world, add);
        world.sessions.set("cloud-alpha", { state: "signedOut", account: A, kept: true });
    };

    sequence("a sign-in that failed gives way once the server is signed in to by another way", {
        setup: alphaEnded,
        async script(h) {
            await alphaSignInFails(h);
            expect(alphaSignIn(h)).toBe("failed");
            await alphaSignedInElsewhere(h);
            h.check();
            expect(alphaSignIn(h)).toBeUndefined();
        },
    });

    sequence("a list read in time stays in time however long a sheet covers the flow", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            expect(h.screen().kind).toBe("loading");
            h.sheet(true);
            await h.settle("homeRead", { by: "flow" });
            // Covered past the load's limit, its call long answered.
            await h.time(25_000);
            h.sheet(false);
            await h.flush();
            expect(h.screen().kind).toBe("list");
            h.check();
        },
    });

    sequence(
        "a create refused while another account signed in for a server is never sent again as that account",
        {
            setup: (world, add) => {
                alphaEnded(world, add);
                signedInAs(world, A);
            },
            async script(h) {
                await h.settleAll();
                await h.move("open");
                await h.settle("homeRead", { by: "flow" });
                await h.move("createOpen");
                h.connect.createNameUpdate("delta");
                await h.time(800);
                await h.settle("availability", { by: "flow" });
                h.connect.serverCreate();
                await h.flush();
                expect(h.screen().kind).toBe("creating");
                // alpha's Sign in again signs the account in as someone else.
                await h.move("signInAgain");
                await h.settle("signInBegin", { by: "server" });
                await h.settle("signInFinish", { by: "server", outcome: `signs in as ${B}` });
                h.check();
                // A's create is refused: the session it was sent under was replaced.
                await h.settle("serverCreate", {
                    by: "flow",
                    outcome: "refused: its credential was replaced",
                });
                await h.settleAll();
                h.check();
            },
        },
    );

    /** An invitation for another email, over the flow, its preview read. */
    const inviteOver = async (h: Harness): Promise<void> => {
        h.world.invites.set("token1", "golf");
        h.invite.inviteOpen({ kind: "invite", token: "token1" });
        for (const label of ["serversList", "invitePreview"])
            if (h.held(label, "invite")) await h.settle(label, { by: "invite" });
        h.invite.inviteJoin();
    };
    /** Its "Use another account" signs out, and in again as `account`. */
    const inviteSwitchTo = async (h: Harness, account: Email): Promise<void> => {
        await h.settle("inviteAccept", { by: "invite", outcome: "another email" });
        expect(h.invite.get()?.kind).toBe("mismatch");
        h.invite.inviteAccountSwitch();
        await h.settle("accountSignOut", { by: "invite" });
        await h.settle("signInBegin", { by: "invite", outcome: "opens" });
        await h.settle("signInFinish", { by: "invite", outcome: `signs in as ${account}` });
    };
    /** The invitation fails, and is closed and gone from over the flow. */
    const inviteGone = async (h: Harness): Promise<void> => {
        await h.settle("inviteAccept", { by: "invite", outcome: "fails" });
        h.invite.inviteClose();
        const leaving = h.invite.get();
        if (leaving?.kind === "leaving") h.invite.inviteLeft(leaving.invitation);
        await h.flush();
    };

    sequence(
        "the same account signed out and in again under an invitation keeps the flow's place",
        {
            setup: (world, add) => {
                serversUsual(world, add);
                signedInAs(world, A);
            },
            async script(h) {
                await h.settleAll();
                await h.move("open");
                await h.settle("homeRead", { by: "flow" });
                await h.move("createOpen");
                h.connect.createNameUpdate("delta");
                await h.time(800);
                await h.settle("availability", { by: "flow" });
                expect(h.screen().kind).toBe("naming");
                await inviteOver(h);
                await inviteSwitchTo(h, A);
                await h.settle(h.held("accountRead", "flow") ? "accountRead" : "homeRead", {
                    by: "flow",
                });
                await inviteGone(h);
                h.check();
                await h.settleAll();
                h.check();
                expect(h.view()).toMatchObject({ kind: "create", name: "delta" });
            },
        },
    );

    sequence("a read of who signed in before a sign-out never decides for the sign-in after it", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            expect(h.screen().kind).toBe("list");
            await inviteOver(h);
            await inviteSwitchTo(h, A);
            // Who signed in is read at once, A, and answers after the next switch.
            const read = h.held("accountRead", "flow") ? "accountRead" : "homeRead";
            h.execute(read, { by: "flow" });
            await inviteSwitchTo(h, B);
            await h.settle(read, { by: "flow" });
            await inviteGone(h);
            h.check();
            await h.settleAll();
            h.check();
            expect(h.screen().kind).toBe("list");
        },
    });

    sequence("a reservation whose sign-in was read as ended asks again once signed in again", {
        setup: (world, add, storage) => {
            serversUsual(world, add);
            signedInAs(world, A);
            // bravo, kept waiting its turn, its own sign-in ended.
            world.sessions.set("cloud-bravo", { state: "signedOut", account: A, kept: true });
            storage.set("happy.cloud.waitlist.v1", JSON.stringify({ "cloud-bravo": "waitlisted" }));
        },
        async script(h) {
            await h.settleAll();
            const bravo = h.directory
                .get()
                .happyAgents.find((entry) => entry.remoteId === "cloud-bravo")!;
            h.directory.happyAgentActivate(bravo.id);
            h.connect.waitlistShow("bravo");
            await h.flush();
            // Its reservation reads the host's sign-ins afresh: ended, as of now.
            h.execute("sessionsRead");
            // bravo's own Sign in again finishes before that read answers.
            await h.move("signInAgain");
            await h.settle("signInBegin", { by: "server" });
            await h.settle("signInFinish", { by: "server", outcome: `signs in as ${A}` });
            await h.settle(h.held("accountRead", "flow") ? "accountRead" : "homeRead", {
                by: "flow",
            });
            await h.settle("serversList", { by: "server" });
            await h.settle("serverConnect", { by: "server" });
            await h.settle("sessionsRead");
            await h.settleAll();
            h.check();
            expect(h.view()).not.toMatchObject({
                kind: "failed",
                message: "Your sign-in to this server ended.",
            });
        },
    });

    sequence(
        "a sign-in that fails after the server was signed in to by another way shows nothing failed",
        {
            setup: alphaEnded,
            async script(h) {
                await alphaSignInFails(h, () => alphaSignedInElsewhere(h));
                h.check();
                expect(alphaSignIn(h)).toBeUndefined();
            },
        },
    );
});

describe("the bugs the review found in round 6", () => {
    /** An account on no server yet: its first server is made on the name form. */
    const firstServer =
        (waitlisted: boolean) =>
        (world: World, add: (name: string, members: [Email, ServerAccess][]) => void): void => {
            world.homeRead = true;
            world.keyring = true;
            world.waitlist.set(A, waitlisted);
            world.waitlist.set(B, false);
            add("alpha", [[B, "active"]]);
            signedInAs(world, A);
        };
    /** The first server, `delta`, named and sent: its token is the next thing asked. */
    const deltaMade = async (h: Harness): Promise<void> => {
        await h.settleAll();
        await h.move("open");
        await h.settle("homeRead", { by: "flow" });
        expect(h.screen().kind).toBe("naming");
        h.connect.createNameUpdate("delta");
        await h.time(800);
        await h.settle("availability", { by: "flow" });
        await h.move("submit");
        await h.settle("serverCreate", { by: "flow" });
        expect(h.screen().kind).toBe("connecting");
    };
    /** A read of this computer's sign-ins fails, and the store's own retry answers. */
    const sessionsReadFailsThenRecovers = async (h: Harness): Promise<void> => {
        await h.settle("sessionsRead", { outcome: "rejects" });
        await h.time(500);
        await h.settle("sessionsRead");
    };

    sequence("bug 1: a new person's first server is joined though a read of its sign-ins failed", {
        setup: firstServer(false),
        async script(h) {
            await deltaMade(h);
            // A server this window just made needs no fresh read; one made
            // anyway that fails is no answer.
            if (h.held("sessionsRead")) await sessionsReadFailsThenRecovers(h);
            h.check();
            expect(h.screen().kind).toBe("connecting");
            await h.settle("serverConnect", { by: "flow" });
            await h.notice();
            await h.settle("sessionsRead");
            await h.settle("access cloud-delta");
            expect(h.screen().kind).toBe("entering");
            await h.land("cloud-delta");
            expect(h.screen().kind).toBe("entered");
        },
    });

    sequence("bug 1: a server joined from the list waits past a read of its sign-ins that failed", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("pick");
            await sessionsReadFailsThenRecovers(h);
            h.check();
            expect(h.screen().kind).toBe("connecting");
            expect(h.held("serverConnect", "flow")).toBe(true);
        },
    });

    sequence(
        "bug 1: a first server kept waiting its turn waits past a read of its sign-ins that failed",
        {
            setup: firstServer(true),
            async script(h) {
                await deltaMade(h);
                if (h.held("sessionsRead")) await h.settle("sessionsRead");
                await h.settle("serverConnect", { by: "flow" });
                await h.notice();
                await h.settle("sessionsRead");
                await h.settle("access cloud-delta");
                expect(h.screen().kind).toBe("keeping");
                await h.settle("signInsKept");
                await sessionsReadFailsThenRecovers(h);
                h.check();
                expect(h.screen().kind).toBe("reserved");
                expect(h.view()).toMatchObject({ kind: "create", waitlist: { joined: true } });
            },
        },
    );

    sequence("bug 2: the same account's typed name stays through a slow server sign-in", {
        setup: (world, add) => {
            serversUsual(world, add);
            world.sessions.set("cloud-alpha", { state: "signedOut", account: A, kept: true });
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("createOpen");
            h.connect.createNameUpdate("delta");
            await h.time(800);
            await h.settle("availability", { by: "flow" });
            // alpha's own Sign in again signs the account in: the same email.
            await h.move("signInAgain");
            await h.settle("signInBegin", { by: "server" });
            await h.settle("signInFinish", { by: "server", outcome: `signs in as ${A}` });
            await h.settle("homeRead", { by: "flow" });
            // Known the same: the form is back at once.
            expect(h.view()).toMatchObject({ kind: "create", name: "delta" });
            await h.settle("serversList", { by: "server" });
            // The server's token is slow, past the hold's limit.
            await h.time(31_000);
            h.check();
            expect(h.screen().kind).toBe("naming");
            expect(h.view()).toMatchObject({ kind: "create", name: "delta" });
            await h.settle("serverConnect", { by: "server" });
            h.check();
        },
    });

    /** The account signs in again as `A` under an invitation, the flow's calls out. */
    const sameAgainUnderInvitation = async (h: Harness): Promise<void> => {
        h.world.cred = undefined;
        h.world.invites.set("same1", "golf");
        h.invite.inviteOpen({ kind: "invite", token: "same1" });
        await h.settle("serversList", { by: "invite" });
        await h.settle("invitePreview", { by: "invite" });
        h.invite.inviteSignIn();
        await h.flush();
        await h.settle("signInBegin", { by: "invite", outcome: "opens" });
        await h.settle("signInFinish", { by: "invite", outcome: `signs in as ${A}` });
    };
    const invitationGone = async (h: Harness): Promise<void> => {
        if (h.held("inviteAccept", "invite"))
            await h.settle("inviteAccept", { by: "invite", outcome: "fails" });
        h.invite.inviteClose();
        const leaving = h.invite.get();
        if (leaving?.kind === "leaving") h.invite.inviteLeft(leaving.invitation);
        await h.flush();
    };

    sequence("bug 3: an ask asked again after the same account signed in spends one limit", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("pick");
            await h.settle("sessionsRead");
            expect(h.held("serverConnect", "flow")).toBe(true);
            await h.time(44_000);
            await sameAgainUnderInvitation(h);
            await h.settle("homeRead", { by: "flow" });
            await invitationGone(h);
            // Refused at second 44: its session was replaced. Asked again,
            // with what is left of the one limit.
            await h.settle("serverConnect", {
                by: "flow",
                outcome: "refused: its credential was replaced",
            });
            await h.time(40_000);
            h.check();
            expect(h.screen().kind).toBe("failed");
        },
    });

    sequence("an ask held under a cover before its token goes on when the cover goes", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("pick");
            h.sheet(true);
            await h.settle("sessionsRead");
            // Held before its token: the person's time, not the ask's.
            await h.time(120_000);
            expect(h.held("serverConnect", "flow")).toBe(false);
            h.sheet(false);
            await h.flush();
            h.check();
            expect(h.screen().kind).toBe("connecting");
            await h.settle("serverConnect", { by: "flow" });
            expect(h.screen().kind).toBe("connecting");
        },
    });

    sequence("bug 4: an ask never removes a sign-in this window learned another window made", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("pick");
            // Covered as its first read answers: its token waits for the screen.
            h.sheet(true);
            await h.settle("sessionsRead");
            // Another window signs alpha in; this window hears and reads it.
            await h.move("otherWindow", [0, 0, 0]);
            await h.notice();
            await h.settle("sessionsRead");
            h.sheet(false);
            await h.flush();
            // Already signed in: no token is asked for it.
            expect(h.held("serverConnect", "flow")).toBe(false);
            await h.move("cancel");
            await h.settleAll();
            h.check();
            expect(h.world.sessions.get("cloud-alpha")?.state).toBe("signedIn");
        },
    });

    sequence("bug 5: a clean-up never removes a sign-in adopted before the host is asked", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            // This computer's own server is on show: alpha is nobody's yet.
            h.directory.happyAgentActivate("local");
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("pick");
            await h.settle("sessionsRead");
            await h.settle("serverConnect", { by: "flow" });
            await h.notice();
            await h.settle("sessionsRead");
            await h.settle("access cloud-alpha", { outcome: "rejects" });
            expect(h.screen().kind).toBe("failed");
            // The server is selected, and taken on, in the very next turn
            // after the clean-up checks it: never before the host is asked.
            const alpha = h.directory
                .get()
                .happyAgents.find((entry) => entry.remoteId === "cloud-alpha")!;
            h.world.selectedAsked = () => {
                h.world.selectedAsked = undefined;
                queueMicrotask(() => h.directory.happyAgentActivate(alpha.id));
            };
            h.connect.connectCancel();
            await h.settleAll();
            h.check();
            expect(h.world.selectedAsked).toBeUndefined();
        },
    });

    sequence("bug 6: the neutral view offers no way back while who signed in is read", {
        setup: (world, add) => {
            serversUsual(world, add);
            signedInAs(world, A);
        },
        async script(h) {
            await h.settleAll();
            await h.move("open");
            await h.settle("homeRead", { by: "flow" });
            await h.move("createOpen");
            h.connect.createNameUpdate("delta");
            await h.time(800);
            await h.settle("availability", { by: "flow" });
            await sameAgainUnderInvitation(h);
            await invitationGone(h);
            // Who signed in is still being read: nothing to press.
            expect(h.view()).toMatchObject({ kind: "servers", servers: { status: "loading" } });
            await h.move("back");
            await h.settle("homeRead", { by: "flow" });
            h.check();
            expect(h.view()).toMatchObject({ kind: "create", name: "delta" });
        },
    });
});

it.skipIf(surveying || mutating)(
    "keeps the connect flow's contract whatever order its answers come in",
    { timeout: 3_600_000 },
    async () => {
        // A setting that hides failures belongs to a survey, never to this.
        expect(process.env.HAPPY_CLOUD_ORDERING_IGNORE).toBeUndefined();
        const mods = await modulesLoad();
        coverage.clear();
        hostRaces = 0;
        hostWrites = 0;
        hostGiven = 0;
        for (const seed of SEEDS) {
            try {
                const { log } = await timed(() => run(mods, seed, { count: MOVES }));
                if (process.env.HAPPY_CLOUD_ORDERING_LOG === "1")
                    console.log(`Seed ${String(seed)}:\n${log.join("\n")}`);
            } catch (error) {
                if (!(error instanceof Violation)) throw error;
                const shortest =
                    process.env.HAPPY_CLOUD_ORDERING_SHRINK === "0"
                        ? [...error.moves]
                        : await shrink(mods, seed, error.moves, error.message);
                const replayed = await replay(mods, seed, shortest);
                expect.fail(
                    `Seed ${String(seed)} broke the contract:\n${error.message}\n\n` +
                        `Its shortest run (${String(shortest.length)} moves):\n` +
                        replayed.map((line, index) => `  ${String(index + 1)}. ${line}`).join("\n"),
                );
            }
        }
        console.log(
            `${String(SEEDS.length)} seeds of ${String(MOVES)} moves; the host signing out a session its caller was not told of: ${String(hostRaces)}; a call going with such a session: ${String(hostWrites)}; a connection another window had just made, given as new: ${String(hostGiven)}`,
        );
        // Every move and every branch of interest was reached.
        if (seedOne === undefined && SEEDS.length >= DEFAULT_SEEDS && MOVES >= 300) {
            const missed = [...MOVE_KINDS.map((kind) => `move ${kind}`), ...BRANCHES].filter(
                (key) => (coverage.get(key) ?? 0) < (COVERAGE_RARE.has(key) ? 1 : COVERAGE_MIN),
            );
            if (process.env.HAPPY_CLOUD_ORDERING_COVERAGE === "1")
                console.log(
                    [...MOVE_KINDS.map((kind) => `move ${kind}`), ...BRANCHES]
                        .map((key) => `${key}: ${String(coverage.get(key) ?? 0)}`)
                        .join("\n"),
                );
            expect(
                missed.map((key) => `${key}: ${String(coverage.get(key) ?? 0)}`),
                "reached fewer than COVERAGE_MIN times",
            ).toEqual([]);
        }
    },
);

/*
 * The mutation proof: deliberate breaks of the driver and the stores around
 * it, each made in a copy of its module (in the ignored `.context`) that the
 * modules under test load in its place, or in `happy-desktop-state`'s own
 * function. Each must make the randomized test fail within its seeds.
 */

/** One deliberate break: in `file`, from this folder, each `from` made `to`. */
interface Mutation {
    readonly name: string;
    /** Each module it breaks, and how: every `from` found exactly once. */
    readonly changes: readonly {
        readonly file: string;
        readonly edits: readonly (readonly [from: string, to: string])[];
    }[];
    /** Caught within this many seeds, from 1. */
    readonly within: number;
    /** The named sequences that must fail with it too. */
    readonly sequences?: readonly string[];
}

const DRIVER = "./desktopCloudConnectStore.ts";
const DIRECTORY = "./happyAgentDirectoryStore.ts";
const SHOWN = "./desktopCloudServerShown.ts";
const ADOPT = "./desktopCloudSelectionAdopt.ts";
const SESSIONS = "../../../happy-desktop-state/src/servers/serverSessionsStore.ts";

/** A break in one module. */
const mutation = (
    name: string,
    file: string,
    edits: readonly (readonly [string, string])[],
    within = 1_000,
): Mutation => ({ name, changes: [{ file, edits }], within });

const MUTATIONS: readonly Mutation[] = [
    mutation("the flow's open selects nothing (servers.open deleted)", DRIVER, [
        [
            "joinedReport(effect.server);\n                input.servers.open(happyCloudConnectionId(effect.server));",
            "joinedReport(effect.server);",
        ],
    ]),
    mutation("a held answer is dropped", DRIVER, [
        [
            "for (const { ticket, answer } of replay) answerHear(ticket, answer);",
            "for (const { ticket, answer } of replay.slice(1)) answerHear(ticket, answer);",
        ],
    ]),
    mutation("a ticket is answered twice", DRIVER, [
        [
            "answerGive(ticket, answered);\n            if (covered) uncoveredWake();",
            "answerGive(ticket, answered);\n            answerGive(ticket, answered);\n            if (covered) uncoveredWake();",
        ],
    ]),
    mutation("a keep writes while covered", DRIVER, [
        [
            "input.servers.keep(pass, created, (write) =>\n                forTicket(ticket, () => {\n                    write();\n                    return true;\n                }).then((written) => written !== undefined),\n            ),",
            "input.servers.keep(pass, created, async (write) => {\n                write();\n                return true;\n            }),",
        ],
    ]),
    mutation("an adopted connection is removed anyway", DRIVER, [
        ["            saved.delete(server);\n            removals.delete(server);\n", ""],
    ]),
    // The six bugs of this round, each with its fix taken out again.
    {
        name: "bug 1: opening a server from outside removes its sign-in",
        sequences: ["opening a server from outside never removes the sign-in it is opened with"],
        changes: [
            {
                file: SHOWN,
                edits: [["            connect?.connectionAdopt(connectionId);\n", ""]],
            },
            {
                file: DRIVER,
                edits: [
                    [
                        "        void Promise.resolve().then(() => {\n            if (removals.get(server) !== removal) return;\n            removals.delete(server);\n            if (input.selected?.(connectionId) === true) return;\n            fresh.delete(server);",
                        "        void Promise.resolve().then(() => {\n            fresh.delete(server);",
                    ],
                ],
            },
        ],
        within: 1_000,
    },
    {
        ...mutation("bug 2: a sign-in held by another way still shows Try again", DIRECTORY, [
            [
                'if (!remote.entry.signIn || !signInHeld(remote))\n                        phase({ phase: "failed", message });',
                'phase({ phase: "failed", message });',
            ],
            ["        if (signInHeld(remote)) return;\n", ""],
            [
                'if (phase !== "required" && phase !== "failed") continue;',
                'if (phase !== "required") continue;',
            ],
        ]),
        sequences: [
            "a sign-in that failed gives way once the server is signed in to by another way",
            "a sign-in that fails after the server was signed in to by another way shows nothing failed",
        ],
    },
    {
        ...mutation(
            "bug 3: a server's sign-in is a renewal before who signed in is known",
            DRIVER,
            [
                [
                    "            const exchange = {};\n            const verdict = { at: ++changes, same: false };",
                    "            if (signIns > 0) return { read: Promise.resolve(), end: () => undefined };\n            const exchange = {};\n            const verdict = { at: ++changes, same: false };",
                ],
            ],
        ),
        sequences: [
            "a create refused while another account signed in for a server is never sent again as that account",
        ],
    },
    mutation("bug 5: the account before's screens stay live while who signed in is read", DRIVER, [
        [
            "const accountUnknown = (): boolean =>\n        !coverShown &&",
            "const accountUnknown = (): boolean =>\n        false &&\n        !coverShown &&",
        ],
    ]),
    {
        ...mutation("bug 6: a list read in time times out while the flow is covered", DRIVER, [
            [
                "            // Answered in time: no longer late, whatever it waits for now.\n            limitStop();\n",
                "",
            ],
            [
                'const expired = answered.result.type === "expired";',
                'const expired = answered.result.type === "expired" || answered.stale !== undefined;',
            ],
        ]),
        sequences: ["a list read in time stays in time however long a sheet covers the flow"],
    },
    // Round 4's fixes, each taken out again.
    mutation("round 4: a failed Sign in again is left on Signing in", DIRECTORY, [
        [
            'if (!remote.entry.signIn || !signInHeld(remote))\n                        phase({ phase: "failed", message });\n                    remote.signInAbort = undefined;',
            'remote.signInAbort = undefined;\n                    if (!remote.entry.signIn || !signInHeld(remote))\n                        phase({ phase: "failed", message });',
        ],
    ]),
    mutation("round 4: a connection put down takes its sign-in with it", DIRECTORY, [
        [
            "connectionReplace(happyAgent);\n        happyAgent.reopen =",
            "connectionClose(happyAgent);\n        happyAgent.reopen =",
        ],
        ["connectionReplace(remote);", "connectionClose(remote);"],
    ]),
    mutation("round 4: the sessions store never reads again after a failed read", SESSIONS, [
        ["retryTimer = setTimeout(read, retryMs);", "retryTimer = undefined;"],
    ]),
    mutation("round 4: a kept server is said signed out from a copy that may be behind", DRIVER, [
        [
            "                kept || (input.inApp?.(pass) !== true && made?.server !== server),",
            "                input.inApp?.(pass) !== true && made?.server !== server,",
        ],
    ]),
    mutation("round 4: a call for a ticket is made a turn after its check", DRIVER, [
        [
            "callSignIns.set(ticket, signIns);\n        return { made: call() };",
            "callSignIns.set(ticket, signIns);\n        await Promise.resolve();\n        return { made: call() };",
        ],
    ]),
    mutation("round 4: a keep under an invitation fails instead of waiting", DRIVER, [
        [
            "input.servers.keep(pass, created, (write) =>\n                forTicket(ticket, () => {\n                    write();\n                    return true;\n                }).then((written) => written !== undefined),\n            ),",
            "input.servers.keep(pass, created, async (write) => {\n                if (!wanted(ticket)()) return false;\n                write();\n                return true;\n            }),",
        ],
    ]),
    {
        ...mutation("round 4: the same account signed in again replaces the flow", DRIVER, [
            ["                else accountSame(at);", "                else accountReplaced(at);"],
        ]),
        sequences: [
            "the same account signed out and in again under an invitation keeps the flow's place",
        ],
    },
    mutation("round 4: a call refused under a replaced session is not asked again", DRIVER, [
        [
            "if (awaited() && (answered.stale?.() || (expired && signIns !== at))) {",
            "if (awaited() && answered.stale?.()) {",
        ],
    ]),
    mutation("round 4: an account that cannot be told apart is taken as the same", DRIVER, [
        [
            "if (who === undefined || who !== was) accountReplaced(at);",
            "if (who !== undefined && who !== was) accountReplaced(at);",
        ],
    ]),
    mutation("round 4: a server's sign-in again does not renew the account for the flow", DRIVER, [
        [
            "accountExchange() {\n            session += 1;\n            signIns += 1;",
            "accountExchange() {\n            session += 1;",
        ],
    ]),
    mutation(
        "round 4: a sign-in again behind another server brings its reservation over it",
        SHOWN,
        [["if (directory.activeHappyAgentId !== happyAgentId) return;", ""]],
    ),
    {
        ...mutation(
            "round 4: a reservation that found its sign-in ended gives way though signed in again",
            DRIVER,
            [
                ["            stale,\n            taken: () =>", "            taken: () =>"],
                [
                    "                    if (stale()) {\n                        tick();\n                        return;\n                    }\n",
                    "",
                ],
            ],
        ),
        sequences: [
            "a reservation whose sign-in was read as ended asks again once signed in again",
        ],
    },
    mutation("round 4: the server on show is removed (selection not adopted)", ADOPT, [
        [
            "if (connectionId !== undefined && happyCloudServerNameOf(connectionId) !== undefined)\n            adopt(connectionId);",
            "void adopt;",
        ],
    ]),
    mutation(
        "round 4: a server opened on its reservation is removed",
        DRIVER,
        [["            saved.delete(name);\n            removals.delete(name);\n", ""]],
        13_000,
    ),
    mutation("round 4: a failed screen left keeps the connection it saved", DRIVER, [
        ['if ("server" in before) savedRelease(before.server);', ""],
    ]),
    mutation(
        "round 4: an answer nobody waits for under an invitation releases nothing until it goes",
        DRIVER,
        [
            [
                "            held.push({ ticket, answer });\n            heldLetGo();",
                "            held.push({ ticket, answer });",
            ],
        ],
    ),
    mutation("round 4: a server joined is forgotten as new at a sign-out", DRIVER, [
        [
            "// A server new to this app stays new: its connection outlives the account's session.\n        session += 1;",
            "fresh.clear();\n        session += 1;",
        ],
    ]),
    // This round's other fixes.
    mutation("an ask for a server new to this app trusts a copy of the sign-ins", DRIVER, [
        [
            "                kept || (input.inApp?.(pass) !== true && made?.server !== server),",
            "                kept,",
        ],
    ]),
    mutation(
        "a keep decides from a copy of the sign-ins that may be behind",
        DIRECTORY,
        [
            [
                "                                if (\n                                    deps.serverSessions &&\n                                    !(await sessionsReadAfresh(\n                                        deps.serverSessions,\n                                        Date.now() + CLOUD_SIGNED_IN_WAIT_MS,\n                                    ))\n                                )\n                                    return CLOUD_NOT_READ;\n",
                "",
            ],
        ],
        1_500,
    ),
    // The reviewer's own breaks of round 5's code.
    mutation("reviewer 1: a different server is opened after admission", DRIVER, [
        [
            "input.servers.open(happyCloudConnectionId(effect.server));",
            "input.servers.open(\n                    happyCloudConnectionId(\n                        [...known.keys()].find((name) => name !== effect.server) ?? effect.server,\n                    ),\n                );",
        ],
    ]),
    mutation("reviewer 2: the server is removed right after it is selected", DRIVER, [
        [
            "input.servers.open(happyCloudConnectionId(effect.server));",
            "input.servers.open(happyCloudConnectionId(effect.server));\n                void cloud.serverRemove(effect.server);",
        ],
    ]),
    mutation("reviewer 3: a keep says kept without writing the waitlist", DIRECTORY, [
        [
            "const remembered =\n                                        deps.waitlist?.waitlisted(connectionId) ?? true;",
            "const remembered = true;",
        ],
        [
            '                                        accessRefused(remote, "waitlisted");\n                                    }\n                                    kept =',
            "                                    }\n                                    kept =",
        ],
    ]),
    mutation(
        "reviewer 4: a sign-in kept only in memory is taken as outliving a restart",
        DIRECTORY,
        [
            [
                "                                if (outlives !== true) return CLOUD_SIGN_INS_NOT_KEPT;\n",
                "",
            ],
        ],
    ),
    {
        ...mutation(
            "reviewer 5: the old account's create is kept across a change of account",
            DRIVER,
            [
                [
                    "        if (!listUnder(flow.screen)) return;\n        label = undefined;",
                    '        if (!listUnder(flow.screen) || flow.screen.kind === "creating") return;\n        label = undefined;',
                ],
            ],
        ),
        sequences: [
            "a create refused while another account signed in for a server is never sent again as that account",
        ],
    },
    mutation("reviewer 6: a list read and on show is drawn as loading", DRIVER, [
        [
            "                return listView(screen.home);",
            '                return { kind: "servers", servers: { status: "loading" } };',
        ],
    ]),
    mutation("reviewer 7: the first account's email is shown on another's list", DRIVER, [
        [
            "    /** Your servers, with who is signed in, as the same answer said both. */",
            '    let firstAccount: HappyCloudFlowHome["account"];\n    /** Your servers, with who is signed in, as the same answer said both. */',
        ],
        [
            "        ...(home.account ? { account: home.account } : {}),\n    });",
            "        ...(home.account ? { account: (firstAccount ??= home.account) } : {}),\n    });",
        ],
    ]),
    mutation("reviewer 8: the first server is selected but the first-run welcome stays", SHOWN, [
        ["        if (desktopRemoteShownAsItself(entry)) input.startLeave?.();\n", ""],
    ]),
    mutation("reviewer 9: a keep writes an unrelated server ID", DIRECTORY, [
        [
            "deps.waitlist?.waitlisted(connectionId) ?? true;",
            'deps.waitlist?.waitlisted(connectionId.replace("cloud-", "cloud-x")) ?? true;',
        ],
    ]),
    // Round 6's six bugs, each with its fix taken out again.
    {
        name: "round 6 bug 1: a read of the sign-ins that failed is taken as an answer",
        changes: [
            {
                file: DRIVER,
                edits: [
                    [
                        "            if (reading) void sessions.refresh?.().then((answered) => answered && heard());",
                        '            if (reading)\n                void sessions.refresh?.().then((answered) => (answered ? heard() : done("restoring")));',
                    ],
                    [
                        "                kept || (input.inApp?.(pass) !== true && made?.server !== server),",
                        "                kept || input.inApp?.(pass) !== true,",
                    ],
                ],
            },
            {
                file: DIRECTORY,
                edits: [
                    [
                        "                                    !(await sessionsReadAfresh(\n                                        deps.serverSessions,\n                                        Date.now() + CLOUD_SIGNED_IN_WAIT_MS,\n                                    ))",
                        "                                    !(await deps.serverSessions.refresh())",
                    ],
                ],
            },
        ],
        within: 1_000,
        sequences: [
            "bug 1: a new person's first server is joined though a read of its sign-ins failed",
            "bug 1: a server joined from the list waits past a read of its sign-ins that failed",
            "bug 1: a first server kept waiting its turn waits past a read of its sign-ins that failed",
        ],
    },
    {
        ...mutation(
            "round 6 bug 2: a slow server sign-in throws the same account's name away",
            DRIVER,
            [
                [
                    "                if (!verdict.same) accountReplaced(verdict.at);",
                    "                accountReplaced(verdict.at);",
                ],
                [
                    "            [...exchanges.values()].some(({ same }) => !same) ||",
                    "            exchanges.size > 0 ||",
                ],
            ],
        ),
        sequences: ["bug 2: the same account's typed name stays through a slow server sign-in"],
    },
    {
        ...mutation("round 6 bug 3: an ask asked again starts its limit over", DRIVER, [
            [
                "            callSignIns.delete(ticket);\n            limitRun();",
                "            callSignIns.delete(ticket);\n            limitStop();\n            left = limitMs;\n            limitRun();",
            ],
        ]),
        sequences: ["bug 3: an ask asked again after the same account signed in spends one limit"],
    },
    {
        ...mutation("round 6 bug 4: a token is asked for a server signed in meanwhile", DRIVER, [
            ['                    if (sessionState(pass) === "signedIn") return undefined;\n', ""],
        ]),
        sequences: [
            "bug 4: an ask never removes a sign-in this window learned another window made",
        ],
    },
    {
        ...mutation("round 6 bug 5: a removal is asked a turn after its checks", DRIVER, [
            [
                "            return cloud\n                .serverRemove(server)",
                "            return Promise.resolve()\n                .then(() => cloud.serverRemove(server))",
            ],
        ]),
        sequences: ["bug 5: a clean-up never removes a sign-in adopted before the host is asked"],
    },
    {
        ...mutation("round 6 bug 6: the neutral view's Back acts on the screen it hides", DRIVER, [
            [
                "            // Who is signed in is being read: the screen on show offers no\n            // way back, and the one hidden under it is not pressed.\n            if (accountUnknown()) return;\n",
                "",
            ],
            [
                '{ kind: "servers", servers: { status: "loading" }, accountUnknown: true }',
                '{ kind: "servers", servers: { status: "loading" } }',
            ],
        ]),
        sequences: ["bug 6: the neutral view offers no way back while who signed in is read"],
    },
    // What the strengthened test found in this round's code, each fix taken out again.
    mutation("round 6: a server removed from the rail is removed again by the flow", SHOWN, [
        ["    adopt?.(connectionId);\n", ""],
    ]),
];

const here = dirname(fileURLToPath(import.meta.url));
const mutantsDir = resolve(here, "../../.context/mutants");

/** The modules under test, with `mutation` made in its modules. */
async function mutantLoad(
    mutation: Mutation,
    index: number,
): Promise<{ mods: Modules; done: () => void }> {
    vi.resetModules();
    hooks.state = {};
    mkdirSync(mutantsDir, { recursive: true });
    const made: { original: string; target: string }[] = [];
    for (const [part, change] of mutation.changes.entries()) {
        const original = resolve(here, change.file);
        let text = readFileSync(original, "utf8");
        for (const [from, to] of change.edits) {
            const found = text.split(from).length - 1;
            if (found !== 1)
                throw new Error(
                    `"${mutation.name}" finds its text ${String(found)} times in ${change.file}.`,
                );
            text = text.replace(from, to);
        }
        // Its relative imports, from where the original is.
        text = text.replace(
            /(from\s+|import\()"(\.{1,2}\/[^"]+)"/gu,
            (_match, lead: string, specifier: string) =>
                `${lead}"${resolve(dirname(original), specifier).replace(/\.js$/u, "")}"`,
        );
        const target = join(mutantsDir, `mutant-${String(index)}-${String(part)}.ts`);
        writeFileSync(target, text);
        made.push({ original, target });
        if (change.file === SESSIONS) {
            const mutant = (await import(/* @vite-ignore */ target)) as Record<string, unknown>;
            hooks.state = { serverSessionsStoreCreate: mutant.serverSessionsStoreCreate };
        } else vi.doMock(original, () => import(/* @vite-ignore */ target));
    }
    const mods = await modulesLoad();
    return {
        mods,
        done: () => {
            for (const { original, target } of made) {
                vi.doUnmock(original);
                rmSync(target, { force: true });
            }
            hooks.state = {};
            vi.resetModules();
        },
    };
}

describe.runIf(mutating)("the mutation proof", () => {
    it("fails the randomized test for every deliberate break", { timeout: 3_600_000 }, async () => {
        const only = process.env.HAPPY_CLOUD_ORDERING_MUTATION;
        const rows: {
            name: string;
            caught: boolean;
            seed?: number;
            within: number;
            kind?: string;
        }[] = [];
        const sequencesHeld: string[] = [];
        // Every break still finds its text, before any is played.
        expect(
            MUTATIONS.flatMap((mutation) =>
                mutation.changes.flatMap(({ file, edits }) => {
                    const text = readFileSync(resolve(here, file), "utf8");
                    return edits
                        .filter(([from]) => text.split(from).length !== 2)
                        .map(([from]) => `${mutation.name}: ${from.slice(0, 60)}`);
                }),
            ),
        ).toEqual([]);
        for (const [index, mutation] of MUTATIONS.entries()) {
            if (only !== undefined && !only.split("|").some((part) => mutation.name.includes(part)))
                continue;
            const { mods, done } = await mutantLoad(mutation, index);
            let caught: { seed: number; kind: string } | undefined;
            try {
                for (const title of mutation.sequences ?? []) {
                    const plan = SEQUENCES.get(title);
                    if (!plan) throw new Error(`No sequence "${title}".`);
                    let failed: string | undefined;
                    try {
                        await timed(() => run(mods, 1, plan));
                    } catch (error) {
                        failed = String(error instanceof Error ? error.message : error).split(
                            "\n",
                        )[0];
                    }
                    sequencesHeld.push(
                        `${failed === undefined ? "PASSES" : "fails"} | ${mutation.name} | ${title}${failed === undefined ? "" : `: ${failed}`}`,
                    );
                }
                const within = Number(process.env.HAPPY_CLOUD_ORDERING_WITHIN ?? mutation.within);
                for (let seed = seedFrom; seed < seedFrom + within && !caught; seed += 1) {
                    try {
                        await timed(() => run(mods, seed, { count: MOVES }));
                    } catch (error) {
                        caught = {
                            seed,
                            kind:
                                error instanceof Violation
                                    ? kindOf(error.message)
                                    : `thrown: ${String(error)}`,
                        };
                    }
                }
            } finally {
                done();
            }
            // Missed by the random search, a break is still caught when each
            // of its named sequences fails: said apart in the table.
            const bySequence =
                caught === undefined &&
                (mutation.sequences ?? []).length > 0 &&
                !sequencesHeld.some((line) => line.startsWith(`PASSES | ${mutation.name} |`));
            rows.push({
                name: mutation.name,
                caught: caught !== undefined || bySequence,
                within: Number(process.env.HAPPY_CLOUD_ORDERING_WITHIN ?? mutation.within),
                ...(caught ? { seed: caught.seed, kind: caught.kind } : {}),
            });
        }
        console.log(
            rows
                .map(
                    (row) =>
                        `${row.caught ? "caught" : "MISSED"} | ${row.name} | ${row.seed !== undefined ? `seed ${String(row.seed)}: ${String(row.kind)}` : `not within ${String(row.within)} seeds${row.caught ? ", only by its named sequence" : ""}`}`,
                )
                .join("\n"),
        );
        console.log(sequencesHeld.join("\n"));
        expect(rows.filter((row) => !row.caught).map((row) => row.name)).toEqual([]);
        expect(sequencesHeld.filter((line) => line.startsWith("PASSES"))).toEqual([]);
    });
});
