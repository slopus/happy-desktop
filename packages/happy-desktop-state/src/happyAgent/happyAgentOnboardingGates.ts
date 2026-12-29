/** Whose step a gate is: each member's own, or done once for the whole server. */
export type HappyAgentOnboardingGateScope = "member" | "server";
export type HappyAgentOnboardingGateRequirement = "optional" | "required";
/** `unavailable`: the server cannot evaluate the gate yet. */
export type HappyAgentOnboardingGateStatus = "done" | "open" | "skipped" | "unavailable";

interface HappyAgentOnboardingGateCommon {
    /** The server's gate ID; for an `unknown` gate, the ID this client does not know. */
    readonly id: string;
    readonly scope: HappyAgentOnboardingGateScope;
    readonly requirement: HappyAgentOnboardingGateRequirement;
    readonly status: HappyAgentOnboardingGateStatus;
    /** Holds the reader back until it is done. */
    readonly blocking: boolean;
    /** False when the reader's role cannot complete this server gate. */
    readonly canComplete: boolean;
}

export interface HappyAgentOnboardingPluginGateEntry {
    readonly id: string;
    readonly name: string;
    readonly required: boolean;
    readonly active: boolean;
    /** Every team starts with it on; the gate waits for one the team chose. */
    readonly defaultOn: boolean;
}

/** Where a computer on the computer gate stands; a revoked one is left out. */
export type HappyAgentOnboardingComputerStatus = "enrolling" | "online" | "offline" | "draining";

/** A computer the reader's agents could use: one of their own, or one of the team's. */
export interface HappyAgentOnboardingComputer {
    readonly id: string;
    readonly name: string;
    readonly access: "private" | "shared";
    readonly status: HappyAgentOnboardingComputerStatus;
    /** `macos`, `linux` or `windows`, as the computer reported it; null before it did. */
    readonly os: string | null;
    /** False where the server cannot run agents' work, as on Windows. */
    readonly runsWork: boolean;
    /** Its Windows is too old to have a sandbox: commands in Auto run there with full access. */
    readonly unrestricted: boolean;
}

/** One step of a Happy Cloud server's onboarding, as the server decides it. */
export type HappyAgentOnboardingGate = HappyAgentOnboardingGateCommon &
    (
        | { readonly kind: "profile" }
        | {
              readonly kind: "inference";
              /** The connections the team or reader already has, by provider. */
              readonly connected: readonly string[];
              /**
               * The providers whose credential has passed a real request, built-ins
               * first, then the team's own endpoints. Only these count.
               * Undefined from a server that does not say.
               */
              readonly signedIn: readonly string[] | undefined;
          }
        | {
              readonly kind: "plugins";
              /** Plugin IDs that must have an active installation. */
              readonly required: readonly string[];
              readonly plugins: readonly HappyAgentOnboardingPluginGateEntry[];
          }
        | {
              readonly kind: "computer";
              /** One of the reader's own computers is online and runs work. */
              readonly own: boolean;
              /** One of the team's shared computers is online and runs work. */
              readonly shared: boolean;
              /** The reader's own computers and the team's shared ones. */
              readonly computers: readonly HappyAgentOnboardingComputer[];
              /**
               * Whether the reader is an owner, who has nobody to ask; absent
               * from a server that does not say.
               */
              readonly owner: boolean | undefined;
              /**
               * A computer that runs work has been connected, online now or not.
               * Absent from a server that does not ask Desktop to connect one:
               * there the step is done once Desktop opens the chat.
               */
              readonly linked: boolean | undefined;
              /** The step waits for that computer; Desktop opening the chat no longer ends it. */
              readonly linkRequired: boolean;
          }
        | { readonly kind: "teammates"; readonly invited: boolean; readonly members: number }
        | {
              readonly kind: "mobileApp";
              /** One of the reader's phones or tablets has signed in and reported itself. */
              readonly phone: boolean;
              readonly appStoreUrl: string | null;
              readonly playStoreUrl: string | null;
          }
        | {
              /** The phone's to do: Desktop has no step for it of its own. */
              readonly kind: "notifications";
              /** One of the reader's phones or tablets has signed in and reported itself. */
              readonly phone: boolean;
              /** One of their phones holds a live push registration. */
              readonly registered: boolean;
          }
        | { readonly kind: "paymentMethod" }
        | {
              readonly kind: "payment";
              /** The top-ups the step offers, in minor units of `currency`, smallest first. */
              readonly amounts: readonly number[];
              /** The team's billing currency, lowercase, such as `usd`. */
              readonly currency: string;
              /**
               * The team runs on Happy Inference and holds no credit, so its
               * agents cannot answer until some is added.
               */
              readonly requiredForInference: boolean;
          }
        /** A gate this client predates. Blocking, it asks for an update; otherwise it is passed over. */
        | { readonly kind: "unknown" }
    );

export type HappyAgentOnboardingGateKind = HappyAgentOnboardingGate["kind"];

/**
 * Gates the server no longer has, which one deployed before their removal
 * still sends: no step, no setting. `avatar`: the photo is an optional field
 * of the profile step, never a step of its own.
 */
export type HappyAgentOnboardingGateRetired = "avatar";

export function happyAgentOnboardingGateRetired(id: string): id is HappyAgentOnboardingGateRetired {
    return id === "avatar";
}

/**
 * The top-up step, whose requirement the server sets from the team's credit
 * and inference: a step of the flow, but no setting an owner changes.
 */
export function happyAgentOnboardingGateTopUp(id: string): boolean {
    return id === "payment";
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function urlOf(value: unknown): string | null {
    return typeof value === "string" && value.startsWith("https://") ? value : null;
}

function countOf(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function textsOf(value: unknown): readonly string[] {
    return Array.isArray(value)
        ? value.filter((entry): entry is string => typeof entry === "string")
        : [];
}

const STATUSES: readonly HappyAgentOnboardingGateStatus[] = [
    "done",
    "open",
    "skipped",
    "unavailable",
];

const COMPUTER_STATUSES: readonly HappyAgentOnboardingComputerStatus[] = [
    "enrolling",
    "online",
    "offline",
    "draining",
];

function gateRead(value: unknown): HappyAgentOnboardingGate | undefined {
    const gate = recordOf(value);
    const id = textOf(gate?.id);
    if (!gate || id === "" || happyAgentOnboardingGateRetired(id)) return undefined;
    // `off` gates are omitted by the server; anything else unrecognised is the stricter reading.
    const requirement = gate.requirement === "optional" ? "optional" : "required";
    const status = STATUSES.find((status) => status === gate.status) ?? "open";
    const common: HappyAgentOnboardingGateCommon = {
        id,
        scope: gate.scope === "member" ? "member" : "server",
        requirement,
        status,
        blocking:
            typeof gate.blocking === "boolean"
                ? gate.blocking
                : requirement === "required" && (status === "open" || status === "unavailable"),
        canComplete: gate.canComplete !== false,
    };
    const data = recordOf(gate.data) ?? {};
    switch (id) {
        case "profile":
        case "paymentMethod":
            return { ...common, kind: id };
        case "payment":
            return {
                ...common,
                kind: "payment",
                amounts: (Array.isArray(data.amounts) ? data.amounts : [])
                    .filter((amount): amount is number => Number.isInteger(amount) && amount > 0)
                    .sort((a, b) => a - b),
                currency: textOf(data.currency).toLowerCase(),
                requiredForInference: data.requiredForInference === true,
            };
        case "inference":
            return {
                ...common,
                // A skip recorded while AI was optional is not a sign-in.
                blocking: requirement === "required" && status !== "done" ? true : common.blocking,
                kind: "inference",
                connected: textsOf(data.connected),
                signedIn: Array.isArray(data.signedIn) ? textsOf(data.signedIn) : undefined,
            };
        case "plugins":
            return {
                ...common,
                kind: "plugins",
                required: textsOf(data.required),
                plugins: (Array.isArray(data.plugins) ? data.plugins : []).flatMap((entry) => {
                    const plugin = recordOf(entry);
                    const pluginId = textOf(plugin?.id);
                    return plugin && pluginId !== ""
                        ? [
                              {
                                  id: pluginId,
                                  name: textOf(plugin.name) || pluginId,
                                  required: plugin.required === true,
                                  active: plugin.active === true,
                                  defaultOn: plugin.defaultOn === true,
                              },
                          ]
                        : [];
                }),
            };
        case "computer":
            return {
                ...common,
                kind: "computer",
                own: data.own === true,
                shared: data.shared === true,
                computers: (Array.isArray(data.computers) ? data.computers : []).flatMap(
                    (entry) => {
                        const computer = recordOf(entry);
                        const computerId = textOf(computer?.id);
                        const status = COMPUTER_STATUSES.find(
                            (value) => value === computer?.status,
                        );
                        if (!computer || computerId === "" || !status) return [];
                        return [
                            {
                                id: computerId,
                                name: textOf(computer.name) || computerId.slice(0, 8),
                                access: computer.access === "shared" ? "shared" : "private",
                                status,
                                os: textOf(computer.os) || null,
                                runsWork: computer.runsWork !== false,
                                unrestricted: computer.unrestricted === true,
                            } satisfies HappyAgentOnboardingComputer,
                        ];
                    },
                ),
                owner: typeof data.owner === "boolean" ? data.owner : undefined,
                linked: typeof data.linked === "boolean" ? data.linked : undefined,
                linkRequired: data.linkRequired === true,
            };
        case "teammates":
            return {
                ...common,
                kind: "teammates",
                invited: data.invited === true,
                members: countOf(data.members),
            };
        case "mobileApp":
            return {
                ...common,
                kind: "mobileApp",
                phone: data.phone === true,
                appStoreUrl: urlOf(data.appStoreUrl),
                playStoreUrl: urlOf(data.playStoreUrl),
            };
        case "notifications":
            return {
                ...common,
                kind: "notifications",
                phone: data.phone === true,
                registered: data.registered === true,
            };
        default:
            return { ...common, kind: "unknown" };
    }
}

/**
 * The gates of `GET /v0/onboarding`, in the server's order, or `undefined`
 * from a server that has no gates (a Happy Agent, or a Happy Cloud server from
 * before them).
 */
export function happyAgentOnboardingGatesRead(
    onboarding: unknown,
): readonly HappyAgentOnboardingGate[] | undefined {
    const gates = recordOf(onboarding)?.gates;
    if (!Array.isArray(gates)) return undefined;
    return gates.flatMap((gate) => {
        const read = gateRead(gate);
        return read ? [read] : [];
    });
}

/**
 * The gates with the computer step moved to just before the AI step, where
 * the server put it after: in a desktop that sets this computer up itself,
 * the computer step finds the AI sign-ins on it.
 */
export function happyAgentOnboardingGatesComputerFirst(
    gates: readonly HappyAgentOnboardingGate[],
): readonly HappyAgentOnboardingGate[] {
    const inference = gates.findIndex((gate) => gate.kind === "inference");
    const computer = gates.findIndex((gate) => gate.kind === "computer");
    if (inference < 0 || computer < inference) return gates;
    const moved = gates.filter((_, index) => index !== computer);
    moved.splice(inference, 0, gates[computer]!);
    return moved;
}

const HANDOFF_STATES = ["none", "pending", "waiting", "desktop", "paired", "complete"] as const;

/** The server's answer for this sign-in, also returned by bootstrap and skip. */
export interface HappyAgentOnboardingDesktopHandoff {
    readonly state: (typeof HANDOFF_STATES)[number];
    /** Whether inference is blocking now. Other required gates can also block. */
    readonly required: boolean;
    readonly expiresAt?: number;
    /** Opaque precondition for writes, stable across refreshes of this sign-in. */
    readonly sessionBinding?: string;
}

function desktopHandoffRead(value: unknown): HappyAgentOnboardingDesktopHandoff | undefined {
    const handoff = recordOf(value);
    const state = HANDOFF_STATES.find((state) => state === handoff?.state);
    if (!state || typeof handoff?.required !== "boolean") return undefined;
    const { required, expiresAt, sessionBinding } = handoff;
    return {
        state,
        required,
        ...(typeof expiresAt === "number" && Number.isFinite(expiresAt) ? { expiresAt } : {}),
        ...(typeof sessionBinding === "string" && /^[A-Za-z0-9_-]{43}$/u.test(sessionBinding)
            ? { sessionBinding }
            : {}),
    };
}

/** The server's completion, handoff and owners alongside its gates. */
export function happyAgentOnboardingSummaryRead(onboarding: unknown): {
    readonly finished: boolean | undefined;
    readonly desktopHandoff?: HappyAgentOnboardingDesktopHandoff;
    readonly owners: readonly string[];
} {
    const body = recordOf(onboarding);
    return {
        finished: typeof body?.finished === "boolean" ? body.finished : undefined,
        desktopHandoff: desktopHandoffRead(body?.desktopHandoff),
        owners: (Array.isArray(body?.owners) ? body.owners : []).flatMap((owner) => {
            const name = textOf(recordOf(owner)?.name).trim();
            return name ? [name] : [];
        }),
    };
}

/**
 * The conversation a finished setup opens: the reader's own Chief of Staff,
 * whose welcome is sent once. A reader the server sends home opens none.
 */
export interface HappyAgentOnboardingLanding {
    readonly agentId: string;
}

/** What `POST /v0/onboarding/complete` answered. */
export interface HappyAgentOnboardingCompletion {
    /**
     * For completion analytics only. `undefined` from a server that predates the field.
     */
    readonly first: boolean | undefined;
    readonly landing?: HappyAgentOnboardingLanding;
    /**
     * The server finished onboarding without sending the Chief of Staff its
     * first prompt (`chiefStarted: false`): the intro page sends it. A server
     * that predates the intro starts it itself and says nothing.
     */
    readonly chiefWaiting: boolean;
}

/**
 * The completion response chooses the conversation, not the reader's current
 * role: `landOn: "chief"` names one, `landOn: "home"` none. It also says
 * whether it is the one that finished onboarding. The SDK's response type
 * predates these fields.
 */
export function happyAgentOnboardingCompletion(answer: unknown): HappyAgentOnboardingCompletion {
    const body = recordOf(answer);
    const first = typeof body?.firstCompletion === "boolean" ? body.firstCompletion : undefined;
    const chiefWaiting = body?.completed === true && body.chiefStarted === false;
    if (
        body?.completed !== true ||
        body.landOn !== "chief" ||
        typeof body.landingAgentId !== "string" ||
        body.landingAgentId === ""
    )
        return { first, chiefWaiting };
    return { first, chiefWaiting, landing: { agentId: body.landingAgentId } };
}

/**
 * The conversation `POST /v0/onboarding/chief/start` sent the first prompt
 * to, or `undefined` from an answer that names none.
 */
export function happyAgentOnboardingChiefStarted(answer: unknown): string | undefined {
    const agentId = recordOf(answer)?.agentId;
    return typeof agentId === "string" && agentId !== "" ? agentId : undefined;
}

/**
 * Whether the reader can stand on this gate: a step of the flow, which the
 * progress bar names and Back returns to whether or not it is finished. A gate
 * that holds them back always is one. Otherwise it is one they can act on and
 * the server can evaluate; an optional gate this client does not know is not,
 * nor notifications, which only the phone turns on.
 */
export function happyAgentOnboardingGateStop(gate: HappyAgentOnboardingGate): boolean {
    if (gate.blocking) return true;
    if (gate.kind === "unknown" || gate.kind === "notifications") return false;
    return gate.canComplete && gate.status !== "unavailable";
}

/**
 * Whether the flow puts this step in front of the reader on its own: it holds
 * them back, which says why (waiting for an admin, or an update) when they
 * cannot act on it, or it is still open.
 */
export function happyAgentOnboardingGateShown(gate: HappyAgentOnboardingGate): boolean {
    return happyAgentOnboardingGateStop(gate) && (gate.blocking || gate.status === "open");
}

/**
 * Whether the onboarding chat's card for this step stands until the person
 * says to go on, however much is done in it: the AI step, where more than one
 * account may be connected, and the code step, where more than one host may.
 * Every other step's card ends once it is done.
 */
export function happyAgentOnboardingGateStands(
    gate: Pick<HappyAgentOnboardingGate, "kind">,
): boolean {
    return gate.kind === "inference" || gate.kind === "plugins";
}

/** What the reader can do about the gate on screen. */
export type HappyAgentOnboardingGateStance =
    /** Act on it. */
    | "act"
    /** It holds them back, and only someone else can complete it. */
    | "waitForAdmin"
    /** It holds them back, and only a newer client can show it. */
    | "update"
    /** The server cannot evaluate it yet. */
    | "unavailable";

export function happyAgentOnboardingGateStance(
    gate: HappyAgentOnboardingGate,
): HappyAgentOnboardingGateStance {
    if (gate.kind === "unknown") return "update";
    if (gate.status === "unavailable") return "unavailable";
    if (!gate.canComplete && gate.status !== "done") return "waitForAdmin";
    return "act";
}

/** The flow a reader walks through, derived from the server's gates and where they are. */
export interface HappyAgentOnboardingFlow {
    /** Every gate, in the server's order. */
    readonly gates: readonly HappyAgentOnboardingGate[];
    /**
     * The steps the progress bar names. A desktop continuing setup from a
     * phone shows just the blockers it was asked to resolve.
     */
    readonly sequence: readonly string[];
    /** The gate on screen, or `undefined` once nothing is left to show. */
    readonly current?: HappyAgentOnboardingGate;
    /** A required step is still open, so the server refuses work until it is done. */
    readonly blocked: boolean;
    readonly screen: import("./happyAgentOnboardingFlow.js").OnboardingFlow["screen"]["kind"];
    /** A detached server has a step to present when selected. */
    readonly offered: boolean;
    readonly stance?: HappyAgentOnboardingGateStance;
    /** The owners' names, for a reader waiting on one of them. */
    readonly owners: readonly string[];
    /**
     * The reader created this server, at step 0 before these: their bar leads
     * with that step.
     */
    readonly creator?: true;
    /** Passing this blocking gate would put the reader straight back on it. */
    readonly skipUnavailable?: true;
    /** The gate whose skip, rename or continue the server has not answered yet. */
    readonly pending?: string;
    /** Why the last action on the current gate was refused. */
    readonly error?: string;
}
