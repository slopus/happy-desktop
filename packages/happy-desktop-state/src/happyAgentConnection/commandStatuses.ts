import type { CommandStatusPayload } from "happy-desktop-client";
import type { ToolCallElement } from "./types.js";

interface CommandStatus {
    readonly text: string;
    expiry: ReturnType<typeof setTimeout>;
    projected?: { readonly source: ToolCallElement; readonly shown: ToolCallElement };
}

/** One subscribed session. A status may arrive while the message itself is still loading. */
export class CommandStatuses {
    readonly #messages = new Map<string, Map<string, CommandStatus>>();

    receive(payload: CommandStatusPayload, occurredAt: number, changed: () => void): void {
        const { messageId, callId, status, expiresAt } = payload;
        const calls = this.#messages.get(messageId) ?? new Map<string, CommandStatus>();
        const previous = calls.get(callId);
        if (previous) clearTimeout(previous.expiry);
        const remove = () => {
            if (!calls.delete(callId)) return;
            if (!calls.size) this.#messages.delete(messageId);
            changed();
        };
        // Both timestamps are on the server's clock. Count the remaining life from receipt.
        const lifetime = Math.min(expiresAt - occurredAt, 30_000);
        if (status === null || lifetime <= 0) return remove();
        const expiry = setTimeout(remove, lifetime);
        if (previous?.text === status) {
            // A heartbeat extends the same label without publishing a new transcript.
            previous.expiry = expiry;
            return;
        }
        calls.set(callId, { text: status, expiry });
        this.#messages.set(messageId, calls);
        changed();
    }

    /** Overlay only the call, keeping its message, preview and unrelated projections intact. */
    project(call: ToolCallElement): ToolCallElement {
        if (
            call.messageId === undefined ||
            (call.name !== "exec_command" && call.name !== "Bash" && call.name !== "bash")
        )
            return call;
        const status = this.#messages.get(call.messageId)?.get(call.toolCallId);
        if (!status) return call;
        if (status.projected?.source !== call)
            status.projected = { source: call, shown: { ...call, commandStatus: status.text } };
        return status.projected.shown;
    }

    forget(messageId: string): void {
        const calls = this.#messages.get(messageId);
        if (!calls) return;
        for (const call of calls.values()) clearTimeout(call.expiry);
        this.#messages.delete(messageId);
    }

    clear(): void {
        for (const id of this.#messages.keys()) this.forget(id);
    }
}
