import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { UserError } from "../types.js";
import type { HappyAgentOnboardingGate } from "./happyAgentOnboardingGates.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentThisComputerStore } from "./happyAgentThisComputer.js";
import { t } from "happy-desktop-i18n";

/**
 * Who a machine joined by the command is for: `shared`, the team's, minted
 * for an owner, who sets the server up for everyone; `private`, the reader's
 * own, for a member.
 */
export type HappyAgentOnboardingComputerAccess = "shared" | "private";

/**
 * The one-time command a machine joins with, as a team computer or one of the
 * reader's own. It works once and expires, so it is minted when it is asked
 * for and dropped once it expires or a new computer shows up on the step,
 * which may have spent it.
 */
export type HappyAgentOnboardingComputerCommand =
    | { readonly step: "none" }
    | { readonly step: "minting" }
    | {
          readonly step: "ready";
          /** `curl … | sh`, the same on macOS and Linux. */
          readonly unix: string;
          /** `irm … | iex`, for an administrator PowerShell; the same join URL and token. */
          readonly windows: string;
          /** In milliseconds. */
          readonly expiresAt: number;
      }
    | { readonly step: "failed"; readonly error: string };

export interface HappyAgentOnboardingComputerSnapshot {
    /**
     * Where the shell runs this computer itself: the reader opened
     * "Advanced", so the step shows the command for another machine.
     */
    readonly remote: boolean;
    /** Who the command's machine is for, by whether the reader is an owner. */
    readonly access: HappyAgentOnboardingComputerAccess;
    /** The command for another machine, minted while the step shows it. */
    readonly command: HappyAgentOnboardingComputerCommand;
}

/** The computer gate's own actions, while it is on screen. */
export interface HappyAgentOnboardingComputerStore {
    /** This computer through the desktop shell's own runner, where it has one. */
    readonly thisComputer: HappyAgentThisComputerStore | undefined;
    get(): HappyAgentOnboardingComputerSnapshot;
    subscribe(listener: () => void): () => void;
    /** "Advanced": the command for another machine, or back to this computer. */
    remoteUpdate(value: boolean): void;
    /**
     * "Use this Mac", where the shell runs this computer itself: sets it up,
     * and the step moves on by itself once the server counts it.
     */
    thisComputerUse(): void;
}

/** The onboarding store's side: the gate as the server last said it, and disposal. */
export interface HappyAgentOnboardingComputerOwner extends HappyAgentOnboardingComputerStore {
    /** The computer gate, and whether it is the one on screen. */
    gateUpdate(gate: HappyAgentOnboardingGate | undefined, current: boolean): void;
    /** Whether "Use this Mac" was pressed since last asked, so the step moves on once; clears it. */
    usedTake(): boolean;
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
        !("windows" in commands) ||
        typeof commands.windows !== "string" ||
        commands.windows === "" ||
        typeof expiresAt !== "number" ||
        !Number.isFinite(expiresAt)
    )
        return undefined;
    return { step: "ready", unix: commands.unix, windows: commands.windows, expiresAt };
}

export function happyAgentOnboardingComputerCreate(deps: {
    readonly request: HappyCloudRequest | undefined;
    /** This computer through the desktop shell's runner, where it has one. */
    readonly thisComputer?: (() => HappyAgentThisComputerStore | undefined) | undefined;
}): HappyAgentOnboardingComputerOwner {
    let snapshot: HappyAgentOnboardingComputerSnapshot = {
        access: "private",
        command: { step: "none" },
        remote: false,
    };
    const listeners = new Set<() => void>();
    let disposed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let minting: Promise<CommandReady> | undefined;
    /** Asks again for a command that failed, while the step shows it. */
    const retry = happyAgentReadRetryCreate(() => commandShow());
    /** "Use this Mac" was pressed, and the step has not moved on for it yet. */
    let used = false;
    /** The computer gate is the one on screen. */
    let current = false;
    /** The reader's own computers and the team's on the last gate read, by ID; absent before the first. */
    let known: ReadonlySet<string> | undefined;

    const set = (change: Partial<HappyAgentOnboardingComputerSnapshot>): void => {
        snapshot = { ...snapshot, ...change };
        for (const listener of listeners) listener();
    };

    /** The step shows the command: on screen, without a runner here or with "Advanced" open. */
    const commandShown = (): boolean =>
        current && (snapshot.remote || deps.thisComputer?.() === undefined);

    /** The command is gone: it expired, or a computer that joined may have spent it. */
    const commandDrop = (): void => {
        if (expiry) clearTimeout(expiry);
        expiry = undefined;
        set({ command: { step: "none" } });
        commandShow();
    };

    const commandMint = async (request: HappyCloudRequest): Promise<CommandReady> => {
        try {
            const command = commandRead(
                await request("POST", "v0/computers/join-tokens", { access: snapshot.access }),
            );
            if (!command) throw new UserError(t().desktop.computerSetup.noCommand);
            if (command.expiresAt <= Date.now())
                throw new UserError(t().desktop.computerSetup.commandExpired);
            if (disposed) return command;
            retry.reset();
            set({ command });
            if (expiry) clearTimeout(expiry);
            expiry = setTimeout(
                () => {
                    expiry = undefined;
                    if (snapshot.command === command) commandDrop();
                },
                Math.max(0, command.expiresAt - Date.now()),
            );
            return command;
        } catch (error) {
            const refused = happyAgentUserError(error);
            if (!disposed) {
                set({ command: { step: "failed", error: refused.message } });
                retry.failed(error);
            }
            throw refused;
        }
    };

    /** One pending token request, however many times the command is asked for. */
    const commandEnsure = async (): Promise<CommandReady> => {
        const ready = snapshot.command;
        if (ready.step === "ready" && ready.expiresAt > Date.now()) return ready;
        if (minting) return minting;
        const request = deps.request;
        if (!request) throw new UserError(t().desktop.computerSetup.cantAdd);
        if (expiry) clearTimeout(expiry);
        expiry = undefined;
        minting = Promise.resolve()
            .then(() => commandMint(request))
            .finally(() => {
                minting = undefined;
            });
        // The reason stays up while a failed one is asked for again.
        if (snapshot.command.step !== "failed") set({ command: { step: "minting" } });
        return minting;
    };

    /** Mints the command where the step shows it and has none, or only why the last one failed. */
    const commandShow = (): void => {
        const { step } = snapshot.command;
        if (disposed || !commandShown() || (step !== "none" && step !== "failed")) return;
        void commandEnsure().catch(() => undefined);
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
        remoteUpdate(value) {
            if (disposed || value === snapshot.remote) return;
            set({ remote: value });
            commandShow();
        },
        thisComputerUse() {
            const store = deps.thisComputer?.();
            if (disposed || !store) return;
            used = true;
            store.thisComputerConnect();
        },
        usedTake() {
            const was = used;
            used = false;
            return was;
        },
        gateUpdate(gate, shown) {
            if (disposed || gate?.kind !== "computer") return;
            const returned = shown && !current;
            current = shown;
            const access = gate.owner === true ? "shared" : "private";
            const listed = new Set(gate.computers.map((computer) => computer.id));
            const arrived = known ? [...listed].filter((id) => !known!.has(id)) : [];
            known = listed;
            if (access !== snapshot.access) {
                set({ access });
                // A command minted for the other access installs the wrong kind of computer.
                if (snapshot.command.step === "ready" || snapshot.command.step === "failed")
                    return commandDrop();
            }
            if (arrived.length > 0 && snapshot.command.step === "ready") commandDrop();
            // A failed one waits its turn, except where the reader just came back to the step.
            else if (returned || snapshot.command.step !== "failed") commandShow();
        },
        [Symbol.dispose]() {
            disposed = true;
            retry.reset();
            if (expiry) clearTimeout(expiry);
            expiry = undefined;
            listeners.clear();
        },
    };
}
