import { UserError } from "../types.js";
import type { HappyAgentOnboardingGate } from "./happyAgentOnboardingGates.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentThisComputerStore } from "./happyAgentThisComputer.js";

/**
 * The one-time command a machine joins with as one of the reader's own
 * computers. It works once and expires, so it is minted when it is asked for
 * and dropped once it expires or a new computer of the reader's shows up,
 * which may have spent it.
 */
export type HappyAgentOnboardingComputerCommand =
    | { readonly step: "none" }
    | { readonly step: "minting" }
    | {
          readonly step: "ready";
          /** `curl … | sh`, the same on macOS and Linux. */
          readonly unix: string;
          /** In milliseconds. */
          readonly expiresAt: number;
      }
    | { readonly step: "failed"; readonly error: string };

/**
 * "Connect this Mac" where the desktop shell has no runner of its own: the
 * press copies the command, and the first computer of the reader's that
 * shows up after it is taken to be this one. A shell with a runner sets this
 * computer up through `thisComputer` instead.
 */
export type HappyAgentOnboardingThisComputer =
    | { readonly step: "idle" }
    /** Getting the token ready and copying the command. */
    | { readonly step: "preparing" }
    /** The command was copied; no new computer of the reader's has shown up yet. */
    | { readonly step: "waiting" }
    /** The first computer of the reader's that showed up after the press, by ID. */
    | { readonly step: "joined"; readonly computerId: string }
    | { readonly step: "failed"; readonly error: string };

export type HappyAgentOnboardingComputerDialog = "add" | "explainer";

export interface HappyAgentOnboardingComputerSnapshot {
    readonly dialog?: HappyAgentOnboardingComputerDialog;
    /**
     * Where the shell runs this computer itself: the reader chose to start
     * with a remote server instead, so the step offers a setup command.
     */
    readonly remote: boolean;
    readonly command: HappyAgentOnboardingComputerCommand;
    readonly thisComputer: HappyAgentOnboardingThisComputer;
}

/** Where "Connect this Mac" sends the command when the shell has no runner: the clipboard. */
export interface HappyAgentOnboardingComputerConnectTarget {
    copy(text: string): Promise<void>;
}

/** The computer gate's own actions, while it is on screen. */
export interface HappyAgentOnboardingComputerStore {
    /**
     * This computer through the desktop shell's own runner, where it has
     * one; "Connect this Mac" then sets it up there instead of copying.
     */
    readonly thisComputer: HappyAgentThisComputerStore | undefined;
    get(): HappyAgentOnboardingComputerSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens a dialog; "add" mints the command its rows show. */
    dialogOpen(dialog: HappyAgentOnboardingComputerDialog): void;
    dialogClose(): void;
    /** "Start with a remote server instead", or back to this computer. */
    remoteUpdate(value: boolean): void;
    /** Copies the command to `target`, where the shell has no runner of its own. */
    thisComputerConnect(target: HappyAgentOnboardingComputerConnectTarget): void;
}

/** The onboarding store's side: the gate as the server last said it, and disposal. */
export interface HappyAgentOnboardingComputerOwner extends HappyAgentOnboardingComputerStore {
    gateUpdate(gate: HappyAgentOnboardingGate | undefined): void;
    [Symbol.dispose](): void;
}

type CommandReady = Extract<HappyAgentOnboardingComputerCommand, { readonly step: "ready" }>;

function commandRead(answer: unknown): CommandReady | undefined {
    if (typeof answer !== "object" || answer === null) return undefined;
    if (!("commands" in answer && "expiresAt" in answer)) return undefined;
    const { commands, expiresAt } = answer;
    if (
        typeof commands !== "object" ||
        commands === null ||
        !("unix" in commands) ||
        typeof commands.unix !== "string" ||
        commands.unix === "" ||
        typeof expiresAt !== "number" ||
        !Number.isFinite(expiresAt)
    )
        return undefined;
    return { step: "ready", unix: commands.unix, expiresAt };
}

export function happyAgentOnboardingComputerCreate(deps: {
    readonly request: HappyCloudRequest | undefined;
    /** This computer through the desktop shell's runner, where it has one. */
    readonly thisComputer?: (() => HappyAgentThisComputerStore | undefined) | undefined;
}): HappyAgentOnboardingComputerOwner {
    let snapshot: HappyAgentOnboardingComputerSnapshot = {
        command: { step: "none" },
        thisComputer: { step: "idle" },
        remote: false,
    };
    const listeners = new Set<() => void>();
    let disposed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let minting: Promise<CommandReady> | undefined;
    let pending = false;
    /** The reader's own computers on the last gate read, by ID; absent before the first. */
    let known: ReadonlySet<string> | undefined;
    /** The reader's own computers when "Connect this Mac" was pressed. */
    let before: ReadonlySet<string> = new Set();

    const set = (change: Partial<HappyAgentOnboardingComputerSnapshot>): void => {
        snapshot = { ...snapshot, ...change };
        for (const listener of listeners) listener();
    };

    /** The command is gone: it expired, or a computer that joined may have spent it. */
    const commandDrop = (reason: "expired" | "spent"): void => {
        if (expiry) clearTimeout(expiry);
        expiry = undefined;
        const waiting = snapshot.thisComputer.step === "waiting";
        set({
            command: { step: "none" },
            ...(waiting && reason === "expired"
                ? { thisComputer: { step: "failed", error: "The command expired." } }
                : {}),
        });
        if (snapshot.dialog === "add") void commandEnsure();
    };

    const commandMint = async (request: HappyCloudRequest): Promise<CommandReady> => {
        try {
            const command = commandRead(
                await request("POST", "v0/computers/join-tokens", { access: "private" }),
            );
            if (!command) throw new UserError("Happy Cloud didn't send a setup command.");
            if (command.expiresAt <= Date.now()) throw new UserError("The command expired.");
            if (disposed) return command;
            set({ command });
            if (expiry) clearTimeout(expiry);
            expiry = setTimeout(
                () => {
                    expiry = undefined;
                    if (snapshot.command === command) commandDrop("expired");
                },
                Math.max(0, command.expiresAt - Date.now()),
            );
            return command;
        } catch (error) {
            const refused = happyAgentUserError(error);
            if (!disposed) set({ command: { step: "failed", error: refused.message } });
            throw refused;
        }
    };

    /** The dialog and "Connect this Mac" share a pending token request. */
    const commandEnsure = async (): Promise<CommandReady> => {
        const current = snapshot.command;
        if (current.step === "ready" && current.expiresAt > Date.now()) return current;
        if (minting) return minting;
        const request = deps.request;
        if (!request) throw new UserError("This server can't add computers.");
        if (expiry) clearTimeout(expiry);
        expiry = undefined;
        minting = Promise.resolve()
            .then(() => commandMint(request))
            .finally(() => {
                minting = undefined;
            });
        set({ command: { step: "minting" } });
        return minting;
    };

    return {
        get thisComputer() {
            return deps.thisComputer?.();
        },
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dialogOpen(dialog) {
            if (disposed) return;
            set({ dialog });
            if (dialog === "add" && snapshot.command.step !== "minting")
                void commandEnsure().catch(() => undefined);
        },
        remoteUpdate(value) {
            if (!disposed && value !== snapshot.remote) set({ remote: value });
        },
        dialogClose() {
            if (disposed || !snapshot.dialog) return;
            const { dialog: _closed, ...rest } = snapshot;
            snapshot = rest;
            for (const listener of listeners) listener();
        },
        thisComputerConnect(target) {
            const mine = snapshot.thisComputer;
            if (disposed || pending || (mine.step !== "idle" && mine.step !== "failed")) return;
            pending = true;
            set({ thisComputer: { step: "preparing" } });
            void commandEnsure()
                .then(async (command) => {
                    if (disposed) return;
                    if (command.expiresAt <= Date.now())
                        throw new UserError("The command expired.");
                    try {
                        await target.copy(command.unix);
                    } catch {
                        throw new UserError("Happy couldn't copy the command.");
                    }
                    if (disposed) return;
                    before = known ?? new Set();
                    set({ thisComputer: { step: "waiting" } });
                })
                .catch((error: unknown) => {
                    if (!disposed)
                        set({
                            thisComputer: {
                                step: "failed",
                                error: happyAgentUserError(error).message,
                            },
                        });
                })
                .finally(() => {
                    pending = false;
                });
        },
        gateUpdate(gate) {
            if (disposed || gate?.kind !== "computer") return;
            const own = new Set(
                gate.computers
                    .filter((computer) => computer.access === "private")
                    .map((computer) => computer.id),
            );
            const arrived = known ? [...own].filter((id) => !known!.has(id)) : [];
            known = own;
            const mine = snapshot.thisComputer;
            if (mine.step === "waiting") {
                const joined = [...own].find((id) => !before.has(id));
                if (joined) set({ thisComputer: { step: "joined", computerId: joined } });
            } else if (mine.step === "joined" && !own.has(mine.computerId))
                set({ thisComputer: { step: "idle" } });
            if (arrived.length > 0 && snapshot.command.step === "ready") commandDrop("spent");
        },
        [Symbol.dispose]() {
            disposed = true;
            if (expiry) clearTimeout(expiry);
            expiry = undefined;
            listeners.clear();
        },
    };
}
