import type { HappyCloudAttachmentFile } from "../happyAgent/happyAgentAttachmentPlacement.js";
import type { HappyCloudFileBlock } from "../happyAgent/happyAgentTypes.js";
import type {
    AgentDraftSnapshot,
    FileBlock,
    SendMessageRequest,
    SendMessageResponse,
    TaskResponse,
} from "happy-desktop-client";
import type { MessageForwardedSend } from "./messageForwarded.js";
import type { MessageRepliedSend } from "./messageReplied.js";
import type { CreateTaskContent, CreateTaskMode } from "./types.js";
import { CLOUD_RETRY_MS, cloudRequest, cloudRetryable } from "./cloudRequest.js";

/** Keep the bytes even after the upload completes. Cloud can expire an unreferenced file. */
interface CloudUpload extends HappyCloudAttachmentFile {
    readonly uploaded?: { readonly block: HappyCloudFileBlock; readonly at: number };
}
const UPLOAD_EXPIRY_MS = 24 * 60 * 60 * 1000;
/** How long the window an item was written in has to send it before another one does. */
const WRITER_WAIT_MS = 10_000;

/**
 * Only idempotent operations belong here. The request, including its mode, changes
 * only for a retry of one the server refused; see `retried`.
 */
export type CloudOutgoing = {
    readonly id: string;
    readonly agentId: string;
    readonly createdAt: number;
    readonly pending?: boolean;
    readonly failed?: boolean;
    readonly retryAt?: number;
    readonly delay?: number;
} & (
    | {
          readonly kind: "task";
          readonly name?: string;
          readonly mode?: CreateTaskMode;
          readonly draft?: boolean;
          readonly content?: CreateTaskContent;
      }
    | {
          readonly kind: "message";
          readonly request: SendMessageRequest;
          /** What `request.forward` forwards, for showing the message until the server's copy. */
          readonly forwarded?: MessageForwardedSend;
          /** What `request.replyToId` answers, for the same. */
          readonly replied?: MessageRepliedSend;
          readonly uploads?: readonly CloudUpload[];
          /**
           * The block a sticker's row is drawn from until the server's message
           * arrives, a restart included: `request` names it by id alone.
           */
          readonly sticker?: FileBlock;
      }
);

export interface CloudDelivery {
    readonly id: string;
    readonly kind: "task" | "message";
    readonly status: "pending" | "failed";
}

export type CloudNetworkEvent =
    | {
          readonly type: "deliveryChanged";
          readonly outcome: "pending" | "confirmed" | "failed";
          readonly durationMs: number;
      }
    | { readonly type: "recoveryCompleted"; readonly durationMs: number }
    | { readonly type: "syncFailed"; readonly surface: "home" | "chat" };

export interface CloudIdentity {
    readonly instanceId: string;
    readonly userId: string;
}

export interface CloudDirtyDraft {
    readonly agentId: string;
    readonly mutationId: string;
    readonly draft: AgentDraftSnapshot;
    readonly updatedAt: number;
}

/** The renderer owns the ordered journal and cross-window exclusion. */
export interface CloudJournal {
    readonly drafts?: {
        read(): Promise<readonly CloudDirtyDraft[]>;
        write(edit: CloudDirtyDraft): Promise<void>;
        clear(agentId: string, updatedAt: number): Promise<void>;
    };
    read(agentId?: string): Promise<readonly CloudOutgoing[]>;
    append(item: CloudOutgoing, first?: CloudOutgoing): Promise<void>;
    /** Update only an existing item. A concurrent confirmation always wins. */
    update(item: CloudOutgoing): Promise<boolean>;
    remove(id: string): Promise<boolean>;
    exclusive(agentId: string, signal: AbortSignal, work: () => Promise<void>): Promise<void>;
    /**
     * Whether another window that is still open wrote this item. The server
     * takes the window that sends a message for the one the person wrote it
     * in, so that window goes first.
     */
    writtenElsewhere?(id: string): Promise<boolean>;
    subscribe(changed: (agentId: string) => void): () => void;
}

type Answer =
    | { readonly kind: "task"; readonly response: TaskResponse }
    | { readonly kind: "message"; readonly response: SendMessageResponse };

interface CloudOutboxOptions {
    readonly journal?: CloudJournal;
    readonly now: () => number;
    readonly waitingForChat: (agentId: string) => boolean;
    readonly signal: AbortSignal;
    readonly request: (item: CloudOutgoing, signal: AbortSignal) => Promise<Answer>;
    readonly upload: (
        agentId: string,
        attachment: HappyCloudAttachmentFile,
        signal: AbortSignal,
    ) => Promise<HappyCloudFileBlock>;
    readonly restored: (item: CloudOutgoing) => void;
    readonly changed: (agentId: string) => void;
    readonly accepted: (item: CloudOutgoing, answer?: Answer) => void;
    readonly missing: (item: CloudOutgoing) => void;
    /** An item leaves the queue unsent: put away by the reader, or for `reason`. */
    readonly refused: (item: CloudOutgoing, reason?: Error) => void;
    /** Why an answer means this item can never be sent, when it does; it then leaves the queue. */
    readonly unsendable: (item: CloudOutgoing, error: unknown) => Error | undefined;
    /** What a refused item waits as instead, when no attempt can send it as it is. */
    readonly revised: (item: CloudOutgoing, error: unknown) => CloudOutgoing | undefined;
    /** What a refused item is sent as when the reader asks to try it again. */
    readonly retried: (item: CloudOutgoing) => CloudOutgoing;
    readonly event?: (event: CloudNetworkEvent) => void;
}

/** One independent FIFO per chat. An event can settle a send during a request, backoff or refusal. */
export function cloudOutboxCreate(options: CloudOutboxOptions) {
    const { signal, journal, now } = options;
    const queues = new Map<string, readonly CloudOutgoing[]>();
    const busy = new Set<string>();
    const dirty = new Set<string>();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const sending = new Map<string, AbortController>();
    const confirmed = new Set<string>();
    const failed = new Set<string>();
    const retry = new Set<string>();
    const discard = new Set<string>();
    /** The head left to the window that wrote it, and since when it could have gone out. */
    const left = new Map<string, { readonly id: string; readonly since: number }>();
    /** Why an item being put away can never be sent. */
    const unsendable = new Map<string, Error>();
    let online = false;
    const resume = new Set<string>();
    const entries = (agentId: string) => queues.get(agentId) ?? [];
    const event = (item: CloudOutgoing, outcome: "pending" | "confirmed" | "failed") => {
        if (item.kind === "message")
            options.event?.({
                type: "deliveryChanged",
                outcome,
                durationMs: Math.max(0, now() - item.createdAt),
            });
    };
    const set = (agentId: string, next: readonly CloudOutgoing[]) => {
        if (next.length === 0) {
            queues.delete(agentId);
            left.delete(agentId);
        } else queues.set(agentId, next);
        options.changed(agentId);
    };
    const restore = (agentId: string, next: readonly CloudOutgoing[]) => {
        const previous = entries(agentId);
        for (const item of next)
            if (!previous.some((old) => old.id === item.id)) options.restored(item);
        // A different window can discard a refused message. Absence from the
        // journal alone does not prove that the server accepted it.
        for (const item of previous)
            if (!next.some((live) => live.id === item.id)) {
                failed.delete(item.id);
                resume.delete(item.id);
                discard.delete(item.id);
                retry.delete(item.id);
                if (confirmed.delete(item.id)) options.accepted(item);
                else options.missing(item);
            }
        set(agentId, next);
    };
    const complete = async (item: CloudOutgoing, answer?: Answer) => {
        // What was said to a task the server never made goes before the task does, so
        // no message is ever left without the task it is for.
        if (item.kind === "task" && discard.has(item.id))
            for (const said of entries(item.agentId)) {
                if (said.id === item.id) continue;
                await journal?.remove(said.id);
                if (signal.aborted) return;
                options.refused(said);
                set(
                    item.agentId,
                    entries(item.agentId).filter((other) => other.id !== said.id),
                );
            }
        const removed = !journal || (await journal.remove(item.id));
        if (signal.aborted) return;
        confirmed.delete(item.id);
        resume.delete(item.id);
        retry.delete(item.id);
        failed.delete(item.id);
        const discarded = discard.delete(item.id);
        const reason = unsendable.get(item.id);
        unsendable.delete(item.id);
        if (discarded) options.refused(item, reason);
        else {
            if (removed) event(item, "confirmed");
            options.accepted(item, answer);
            // Adopting a successful reply can itself confirm the echo.
            confirmed.delete(item.id);
        }
        set(
            item.agentId,
            entries(item.agentId).filter((other) => other.id !== item.id),
        );
    };
    const change = async (item: CloudOutgoing) => {
        if (journal && !(await journal.update(item))) return false;
        if (signal.aborted) return false;
        set(
            item.agentId,
            entries(item.agentId).map((other) => (other.id === item.id ? item : other)),
        );
        return true;
    };
    const later = (agentId: string, ms: number) => {
        clearTimeout(timers.get(agentId));
        timers.set(
            agentId,
            setTimeout(() => wake(agentId), ms),
        );
    };
    const run = async (agentId: string) => {
        if (journal) {
            // Re-read after gaining the lock. Another window may have delivered
            // the head while we waited, or a new window may have taken over.
            const previous = entries(agentId);
            const next = await journal.read(agentId);
            if (signal.aborted) return;
            // append() may have committed since this read started.
            const appended = entries(agentId).filter(
                (item) => !previous.includes(item) && !next.some((live) => live.id === item.id),
            );
            restore(agentId, [...next, ...appended]);
        }
        for (const item of entries(agentId)) {
            if (confirmed.has(item.id) || discard.has(item.id)) await complete(item);
        }
        let item = entries(agentId)[0];
        if (!item || signal.aborted) return;
        const manual = retry.delete(item.id);
        const resumed = resume.delete(item.id);
        if (item.failed && !manual) return;
        if (item.failed) {
            const retried = options.retried(item);
            if (retried !== item) {
                if (!(await change(retried))) return;
                item = retried;
            }
        }
        if (!online || options.waitingForChat(agentId)) {
            left.delete(agentId);
            if (!item.pending && (await change({ ...item, pending: true }))) event(item, "pending");
            return;
        }
        const remaining = Math.min(item.delay ?? 0, (item.retryAt ?? 0) - now());
        if (!manual && !resumed && remaining > 0) {
            later(agentId, remaining);
            return;
        }
        if (!manual && (await journal?.writtenElsewhere?.(item.id))) {
            if (signal.aborted) return;
            const known = left.get(agentId);
            const since = known?.id === item.id ? known.since : now();
            left.set(agentId, { id: item.id, since });
            // One that stalls never keeps a message: this window then sends it.
            const wait = Math.max(since, item.retryAt ?? 0) + WRITER_WAIT_MS - now();
            if (wait > 0) {
                later(agentId, wait);
                return;
            }
        }
        left.delete(agentId);
        const attempt = new AbortController();
        sending.set(item.id, attempt);
        let answer: Answer | undefined;
        try {
            const active = AbortSignal.any([signal, attempt.signal]);
            // Persist each returned attachment under the existing message ID
            // before starting another upload or issuing the first message POST.
            // A lost PUT answer can be repeated: both Cloud upload routes key
            // the bytes by their hash within this conversation.
            if (item.kind === "message" && item.uploads?.length) {
                const uploads = [...item.uploads];
                for (const [index, upload] of uploads.entries()) {
                    if (upload.uploaded && now() - upload.uploaded.at < UPLOAD_EXPIRY_MS) continue;
                    active.throwIfAborted();
                    const block = await options.upload(agentId, upload, active);
                    active.throwIfAborted();
                    uploads[index] = { ...upload, uploaded: { block, at: now() } };
                    const checkpoint: CloudOutgoing = { ...item, uploads: [...uploads] };
                    if (!(await change(checkpoint))) return;
                    item = checkpoint;
                }
            }
            const prepared = item;
            answer = await cloudRequest(active, (attemptSignal) =>
                options.request(prepared, attemptSignal),
            );
        } catch (error) {
            if (signal.aborted) return;
            const reason = confirmed.has(item.id) ? undefined : options.unsendable(item, error);
            if (reason !== undefined) {
                discard.add(item.id);
                unsendable.set(item.id, reason);
                event(item, "failed");
            } else if (!confirmed.has(item.id)) {
                const requiresAction = !cloudRetryable(error);
                const delay = Math.min((item.delay ?? CLOUD_RETRY_MS / 2) * 2, 30_000);
                const next = {
                    ...(options.revised(item, error) ?? item),
                    failed: requiresAction,
                    pending: !requiresAction || item.pending === true,
                    delay,
                    retryAt: now() + delay,
                };
                if (!(await change(next))) return;
                if (requiresAction && !item.failed && !failed.has(item.id)) {
                    failed.add(item.id);
                    event(item, "failed");
                }
                if (!requiresAction && !item.pending) event(item, "pending");
                if (!requiresAction && online) later(agentId, delay);
                return;
            }
        } finally {
            sending.delete(item.id);
        }
        if (signal.aborted) return;
        confirmed.add(item.id);
        await complete(item, answer);
        if (entries(agentId).length) dirty.add(agentId);
    };
    function wake(agentId: string) {
        if (signal.aborted) return;
        clearTimeout(timers.get(agentId));
        timers.delete(agentId);
        if (busy.has(agentId)) {
            dirty.add(agentId);
            return;
        }
        busy.add(agentId);
        const work = () => run(agentId);
        void (journal ? journal.exclusive(agentId, signal, work) : work())
            .catch(() => {
                if (!signal.aborted) later(agentId, 5_000);
            })
            .finally(() => {
                busy.delete(agentId);
                if (dirty.delete(agentId)) wake(agentId);
            });
    }
    const unsubscribe = journal?.subscribe(wake);
    signal.addEventListener(
        "abort",
        () => {
            unsubscribe?.();
            for (const timer of timers.values()) clearTimeout(timer);
        },
        { once: true },
    );
    return {
        async restore() {
            if (!journal) return;
            const stored = await journal.read();
            if (signal.aborted) return;
            for (const id of new Set(stored.map((item) => item.agentId)))
                restore(
                    id,
                    stored.filter((item) => item.agentId === id),
                );
        },
        entries,
        async enqueue(item: CloudOutgoing, first?: CloudOutgoing) {
            signal.throwIfAborted();
            if (journal) await journal.append(item, first);
            if (signal.aborted) return;
            const current = entries(item.agentId);
            const additions = (first ? [item, first] : [item]).filter(
                (record) => !current.some((other) => other.id === record.id),
            );
            if (additions.length) set(item.agentId, [...current, ...additions]);
            wake(item.agentId);
        },
        refreshed(agentId: string) {
            if (online && queues.has(agentId)) wake(agentId);
        },
        onlineSet(next: boolean) {
            if (online === next) return;
            online = next;
            if (!next) for (const attempt of sending.values()) attempt.abort();
            else for (const queue of queues.values()) if (queue[0]) resume.add(queue[0].id);
            for (const id of queues.keys()) wake(id);
        },
        confirm(id: string) {
            for (const [agentId, queue] of queues)
                if (queue.some((item) => item.id === id)) {
                    confirmed.add(id);
                    sending.get(id)?.abort();
                    wake(agentId);
                    break;
                }
        },
        action(agentId: string, id: string, action: "retry" | "discard") {
            const head = entries(agentId)[0];
            if (head?.id !== id || sending.has(id)) return;
            if (action === "discard") {
                if (!head.failed) return;
                discard.add(id);
            } else retry.add(id);
            wake(agentId);
        },
        delivery(agentId: string): CloudDelivery | undefined {
            const head = entries(agentId)[0];
            return head && (head.pending || head.failed)
                ? { id: head.id, kind: head.kind, status: head.failed ? "failed" : "pending" }
                : undefined;
        },
    };
}
