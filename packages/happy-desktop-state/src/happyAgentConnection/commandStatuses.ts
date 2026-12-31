import { Value } from "@sinclair/typebox/value";
import {
    commandStatusSchema,
    type CommandStatus,
    type CommandStatusPayload,
    type ToolCallBlock,
} from "happy-desktop-client";
import type { ToolCallElement } from "./types.js";

const commandTools = new Set([
    "exec_command",
    "Bash",
    "bash",
    "write_stdin",
    "BashInput",
    "bash_input",
    "BashOutput",
    "bash_output",
]);

/** A yield leaves no status. Only the explicit exit result survives a history read. */
export function commandStatusFinal(block: ToolCallBlock): CommandStatus | undefined {
    const status = block.result?.commandStatus;
    return block.status !== "running" &&
        status !== undefined &&
        commandTools.has(block.name) &&
        Value.Check(commandStatusSchema, status)
        ? status
        : undefined;
}

interface LiveStatus {
    readonly label: CommandStatus;
    expiry: ReturnType<typeof setTimeout>;
    projected?: { readonly source: ToolCallElement; readonly shown: ToolCallElement };
}

/** One subscribed session. A status may arrive while the message itself is still loading. */
export class CommandStatuses {
    readonly #messages = new Map<string, Map<string, LiveStatus>>();

    receive(payload: CommandStatusPayload, occurredAt: number, changed: () => void): void {
        const { messageId, callId, title, status, expiresAt } = payload;
        const calls = this.#messages.get(messageId) ?? new Map<string, LiveStatus>();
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
        if (previous?.label.status === status && previous.label.title === title) {
            // A heartbeat extends the same label without publishing a new transcript.
            previous.expiry = expiry;
            return;
        }
        calls.set(callId, { label: { title, status }, expiry });
        this.#messages.set(messageId, calls);
        changed();
    }

    /** Overlay only the call, keeping its message, preview and unrelated projections intact. */
    project(call: ToolCallElement): ToolCallElement {
        if (
            call.messageId === undefined ||
            call.status !== "running" ||
            !commandTools.has(call.name)
        )
            return call;
        const status = this.#messages.get(call.messageId)?.get(call.toolCallId);
        if (!status) return call;
        if (status.projected?.source !== call)
            status.projected = { source: call, shown: { ...call, commandStatus: status.label } };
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
