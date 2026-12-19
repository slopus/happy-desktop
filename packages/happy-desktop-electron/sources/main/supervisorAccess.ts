import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dialog, safeStorage, type BrowserWindow } from "electron";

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
export type SupervisorDecision = Saved | { readonly kind: "later" };

const HOUR = 60 * 60_000;
const LATER = { kind: "later" } as const;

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

/** Native modal sheets belong to the main window. No web content or IPC can answer them. */
async function prompt(
    window: BrowserWindow,
    owner: SupervisorOwner,
    privateTask: boolean,
    signal: AbortSignal,
): Promise<SupervisorDecision> {
    const server = new URL(owner.origin).host;
    const warning = privateTask
        ? "The request comes from a private task."
        : "This request is outside a private task. Private-only access will keep it blocked.";
    const first = await dialog.showMessageBox(window, {
        type: "question",
        title: "Computer access",
        message: `Allow ${server} to use this computer?`,
        detail: `Your agents can run commands as you, read and change files, and open ports on your network. ${warning}\n\nWith the box unchecked, access applies anywhere on this server, including shared tasks and bots. This request expires after 10 minutes.`,
        checkboxLabel: owner.teamServer
            ? "Private tasks only (recommended for teams)"
            : "Private tasks only",
        checkboxChecked: owner.teamServer || privateTask,
        buttons: ["Allow for 8 hours", "Other duration…", "Not now", "Deny forever"],
        cancelId: 2,
        defaultId: 2,
        signal,
    });
    if (signal.aborted || window.isDestroyed() || typeof first.checkboxChecked !== "boolean")
        return LATER;
    const scope = first.checkboxChecked ? "private" : "anywhere";
    switch (first.response) {
        case 0:
            return { kind: "allow", scope, expiresAt: Date.now() + 8 * HOUR };
        case 1: {
            const where = scope === "private" ? "in private tasks only" : "anywhere on the server";
            const persistent = canKeepGrant();
            const buttons = ["Allow for 1 hour", "Allow for 24 hours"];
            if (persistent) buttons.push("Always allow");
            const cancelId = buttons.length;
            buttons.push("Cancel");
            const duration = await dialog.showMessageBox(window, {
                type: "question",
                title: "Computer access",
                message: `How long can ${server} use this computer?`,
                detail: `Allow commands, file access and ports ${where}. You can reset access in the Happy application menu.`,
                buttons,
                cancelId,
                defaultId: cancelId,
                signal,
            });
            if (signal.aborted || window.isDestroyed()) return LATER;
            switch (duration.response) {
                case 0:
                    return { kind: "allow", scope, expiresAt: Date.now() + HOUR };
                case 1:
                    return { kind: "allow", scope, expiresAt: Date.now() + 24 * HOUR };
                case 2:
                    return persistent ? { kind: "allow", scope, expiresAt: null } : LATER;
                default:
                    return LATER;
            }
        }
        case 3:
            return { kind: "deny" };
        default:
            return LATER;
    }
}

/** A denial survives removal and re-adding. An allow is also bound to this registration. */
export function supervisorAccessCreate(
    directory: string,
    mainWindow: () => BrowserWindow | undefined,
) {
    const memory = new Map<string, { nodeId: string; decision: Saved }>();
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
        decide(
            owner: SupervisorOwner,
            privateTask: boolean,
            signal: AbortSignal,
        ): Promise<SupervisorDecision> {
            if (signal.aborted) return Promise.resolve(LATER);
            // Saved decisions must not wait behind another server's dialog.
            const saved = read(owner);
            if (saved) return Promise.resolve(saved);
            return serial(async () => {
                if (signal.aborted) return LATER;
                const window = mainWindow();
                if (!window || window.isDestroyed() || signal.aborted) return LATER;
                return prompt(window, owner, privateTask, signal);
            });
        },
        /** Never turn a canceled prompt or a late approval into a saved grant. */
        remember(owner: SupervisorOwner, decision: SupervisorDecision): void {
            if (decision.kind === "later") return;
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
                            ? "No time limit."
                            : `Until ${new Date(saved.expiresAt).toLocaleString()}.`;
                    status = `${scope}. ${duration}`;
                }
                const { response } = await dialog.showMessageBox(window, {
                    type: "question",
                    title: "Computer access",
                    message: `Computer access for ${new URL(owner.origin).host}`,
                    detail: `${status}\n\nResetting stops this server’s running commands and ports. Happy will ask again the next time the server needs access.`,
                    buttons: ["Cancel", "Reset access"],
                    defaultId: 0,
                    cancelId: 0,
                    signal,
                });
                if (response !== 1 || window.isDestroyed() || signal.aborted) return false;
                const id = key(owner);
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
