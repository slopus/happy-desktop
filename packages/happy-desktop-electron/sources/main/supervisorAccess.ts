import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dialog, nativeTheme, safeStorage, type BrowserWindow } from "electron";
import { supervisorAccessSheet } from "./supervisorAccessSheet";

/** From the authenticated server exchange in main. No renderer input or labels. */
export interface SupervisorOwner {
    readonly origin: string;
    readonly connectionId: string;
    readonly memberId: string;
    readonly nodeId: string;
    readonly teamServer: boolean;
}

type Grant = {
    readonly kind: "allow";
    readonly scope: "private" | "anywhere";
    readonly expiresAt: number | null;
};
type Saved = Grant | { readonly kind: "deny" };
/** `task` approves only the task that asked. The supervisor keeps it, never this app. */
type TaskGrant = {
    readonly kind: "allow";
    readonly scope: "task";
    readonly expiresAt: number | null;
};
export type SupervisorDecision = Saved | TaskGrant | { readonly kind: "later" };

/** The task that asks, as the server named it to the supervisor. */
export interface SupervisorTask {
    readonly id: string;
    readonly name: string;
}

const LATER = { kind: "later" } as const;

/** The server's own look for, and import of, AI accounts and git sign-ins. No agent's task has this ID. */
const ACCOUNT_SETUP = "system:ai-account-setup";
/** How long connecting this computer also answers for that look. */
const ACCOUNT_SETUP_MS = 60 * 60_000;

function key(owner: SupervisorOwner): string {
    return createHash("sha256")
        .update(JSON.stringify([owner.origin, owner.connectionId, owner.memberId]))
        .digest("hex");
}

function canKeepGrant(): boolean {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const backend = safeStorage.getSelectedStorageBackend?.();
    return backend !== "basic_text" && backend !== "unknown";
}

/** A denial survives removal and re-adding. An allow is also bound to this registration. */
export function supervisorAccessCreate(
    directory: string,
    serverName: (connectionId: string) => string,
    mainWindow: () => BrowserWindow | undefined,
) {
    const memory = new Map<string, { nodeId: string; decision: Saved }>();
    /** Servers the person just connected this computer to, and until when their setup may look. */
    const setups = new Map<string, { nodeId: string; expiresAt: number }>();
    let queue = Promise.resolve();
    const serial = <T>(show: () => Promise<T>): Promise<T> => {
        const next = queue.then(show);
        queue = next.then(
            () => undefined,
            () => undefined,
        );
        return next;
    };
    const read = (owner: SupervisorOwner): Saved | undefined => {
        const id = key(owner);
        const current = memory.get(id);
        if (current?.decision.kind === "deny") return current.decision;
        if (current) {
            const { decision } = current;
            return current.nodeId === owner.nodeId &&
                (decision.expiresAt === null || decision.expiresAt > Date.now())
                ? decision
                : undefined;
        }
        try {
            const sealed = readFileSync(join(directory, id));
            if (sealed.equals(Buffer.from("deny"))) return { kind: "deny" };
            if (!canKeepGrant()) return undefined;
            const saved = JSON.parse(safeStorage.decryptString(sealed));
            if (saved?.id !== id || saved.nodeId !== owner.nodeId || saved.kind !== "allow")
                return undefined;
            const { scope, expiresAt } = saved;
            if (
                (scope === "private" || scope === "anywhere") &&
                (expiresAt === null || (Number.isSafeInteger(expiresAt) && expiresAt > Date.now()))
            )
                return { kind: "allow", scope, expiresAt };
        } catch {
            // Missing, corrupt or inaccessible saved choices never grant access.
        }
        return undefined;
    };
    return {
        /**
         * The person just asked to connect this computer. That press answers
         * for the setup's look for sign-ins too, for an hour and for this
         * registration alone; every agent's task still asks.
         */
        setupAllow(owner: SupervisorOwner): void {
            setups.set(key(owner), {
                nodeId: owner.nodeId,
                expiresAt: Date.now() + ACCOUNT_SETUP_MS,
            });
        },
        decide(
            owner: SupervisorOwner,
            privateTask: boolean,
            task: SupervisorTask | undefined,
            deadline: number,
            signal: AbortSignal,
        ): Promise<SupervisorDecision> {
            if (signal.aborted) return Promise.resolve(LATER);
            // Saved decisions must not wait behind another server's dialog. A task the saved
            // scope leaves out asks, rather than being answered with a grant that refuses it.
            const saved = read(owner);
            if (
                saved &&
                (!task ||
                    saved.kind === "deny" ||
                    saved.scope === "anywhere" ||
                    (saved.scope === "private" && privateTask))
            )
                return Promise.resolve(saved);
            // Never over a denial, which was answered above.
            const setup = task?.id === ACCOUNT_SETUP ? setups.get(key(owner)) : undefined;
            if (setup && setup.nodeId === owner.nodeId && setup.expiresAt > Date.now())
                return Promise.resolve({
                    kind: "allow",
                    scope: "task",
                    expiresAt: setup.expiresAt,
                });
            return serial(async () => {
                if (signal.aborted) return LATER;
                const window = mainWindow();
                if (!window || window.isDestroyed() || signal.aborted) return LATER;
                if (Date.now() >= deadline) return LATER;
                return supervisorAccessSheet(
                    window,
                    {
                        dark: nativeTheme.shouldUseDarkColors,
                        server: serverName(owner.connectionId),
                        privateTask,
                        ...(task
                            ? {
                                  task: {
                                      name: task.name,
                                      aiAccountSetup: task.id === ACCOUNT_SETUP,
                                  },
                              }
                            : {}),
                        teamServer: owner.teamServer,
                        privateOnly: owner.teamServer || privateTask,
                        persistent: canKeepGrant(),
                        deadline: new Date(deadline).toLocaleTimeString(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                        }),
                    },
                    signal,
                );
            });
        },
        /** Never turn a canceled prompt or a late approval into a saved grant. */
        remember(owner: SupervisorOwner, decision: SupervisorDecision): void {
            if (decision.kind === "later") return;
            if (decision.kind === "allow" && decision.scope === "task") return;
            const id = key(owner);
            if (memory.get(id)?.decision === decision) return;
            memory.set(id, { nodeId: owner.nodeId, decision });
            const temporary = join(directory, `${id}.${randomUUID()}`);
            try {
                if (decision.kind === "allow" && !canKeepGrant()) {
                    if (decision.expiresAt === null) throw new Error("Secure storage unavailable.");
                    return;
                }
                const data =
                    decision.kind === "deny"
                        ? Buffer.from("deny")
                        : safeStorage.encryptString(
                              JSON.stringify({ id, nodeId: owner.nodeId, ...decision }),
                          );
                mkdirSync(directory, { recursive: true, mode: 0o700 });
                writeFileSync(temporary, data, { mode: 0o600, flag: "wx" });
                renameSync(temporary, join(directory, id));
            } catch {
                try {
                    rmSync(temporary, { force: true });
                } catch {
                    // Uncommitted files are never read.
                }
                const window = mainWindow();
                if (window && !window.isDestroyed()) {
                    void dialog
                        .showMessageBox(window, {
                            type: "warning",
                            message: "Happy couldn't save your computer access choice.",
                            detail: "Your choice applies for this session. Happy may ask again after you restart.",
                        })
                        .catch(() => undefined);
                }
            }
        },
        review(owner: SupervisorOwner, signal: AbortSignal): Promise<boolean> {
            return serial(async () => {
                const window = mainWindow();
                if (!window || window.isDestroyed() || signal.aborted) return false;
                const saved = read(owner);
                const scope =
                    saved?.kind === "allow" && saved.scope === "private"
                        ? "Private tasks only"
                        : "Anywhere on this server";
                let status = "No access granted.";
                if (saved?.kind === "deny") status = "Access denied until you reset it.";
                if (saved?.kind === "allow") {
                    const duration =
                        saved.expiresAt === null
                            ? "Allowed forever."
                            : `Until ${new Date(saved.expiresAt).toLocaleString()}.`;
                    status = `${scope}. ${duration}`;
                }
                const { response } = await dialog.showMessageBox(window, {
                    type: "question",
                    title: "Computer access",
                    message: `Computer access for ${serverName(owner.connectionId)}`,
                    detail: `${status}\n\nResetting forgets this and every task you allowed on its own, and stops this server’s running commands and ports. Happy will ask again the next time the server needs access.`,
                    buttons: ["Cancel", "Reset access"],
                    defaultId: 0,
                    cancelId: 0,
                    signal,
                });
                if (response !== 1 || window.isDestroyed() || signal.aborted) return false;
                const id = key(owner);
                setups.delete(id);
                try {
                    rmSync(join(directory, id), { force: true });
                    memory.delete(id);
                } catch {
                    // Still revoke this session before the process can reconnect.
                    memory.set(id, { nodeId: owner.nodeId, decision: { kind: "deny" } });
                    void dialog
                        .showMessageBox(window, {
                            type: "warning",
                            message: "Happy couldn't remove the saved permission.",
                            detail: "Access is blocked for this session. Reset it again before restarting Happy.",
                        })
                        .catch(() => undefined);
                }
                return true;
            });
        },
    };
}
