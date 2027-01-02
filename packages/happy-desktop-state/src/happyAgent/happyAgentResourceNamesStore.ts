import { deepEqual } from "./happyAgentSupport.js";
import { happyAgentComputerNamesRead } from "../links/linksStore.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";

/** What a Happy Cloud server holds beside its content: a computer agents join, or a repository. */
export type HappyAgentResourceKind = "computer" | "repository";

/**
 * What each computer and repository the server lists for the reader is called,
 * by ID; a kind is absent until its list has been asked for and read.
 */
export type HappyAgentResourceNamesSnapshot = Readonly<
    Partial<Record<HappyAgentResourceKind, ReadonlyMap<string, string>>>
>;

/**
 * The names links to computers and repositories read as. Each kind's list is
 * read whole, once, when a message first names one of it, and again when the
 * server says it changed, while subscribed. One the list leaves out is not
 * the reader's to see or is gone, and nothing here tells which.
 *
 * `request` only records what is wanted and starts the read; it never
 * publishes in its own call, so a surface may ask while it renders.
 */
export interface HappyAgentResourceNamesStore {
    get(): HappyAgentResourceNamesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Owner input: the visible messages name something of this kind. */
    request(kind: HappyAgentResourceKind): void;
    [Symbol.dispose](): void;
}

const RETRY_DELAY_MS = 5_000;

const KINDS: readonly HappyAgentResourceKind[] = ["computer", "repository"];

const PATHS: Readonly<Record<HappyAgentResourceKind, string>> = {
    computer: "v0/computers",
    repository: "v0/repositories",
};

/** What says a kind's list may have changed: itself, or who may see it. */
const EVENTS: Readonly<Record<HappyAgentResourceKind, ReadonlySet<string>>> = {
    computer: new Set(["runners.updated", "compute.nodes.updated", "policies.changed"]),
    repository: new Set(["repository.updated", "repository.deleted", "policies.changed"]),
};

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function repositoryNamesRead(answer: unknown): ReadonlyMap<string, string> {
    const list = recordOf(answer)?.repositories;
    const names = new Map<string, string>();
    for (const entry of Array.isArray(list) ? list : []) {
        const repository = recordOf(entry);
        if (typeof repository?.id !== "string") continue;
        names.set(
            repository.id,
            typeof repository.name === "string" ? repository.name : repository.id,
        );
    }
    return names;
}

/** The list is not this reader's, or this server has none: it holds nothing for them. */
function withheld(error: unknown): boolean {
    return (
        error instanceof HappyCloudRequestRefusal && (error.status === 403 || error.status === 404)
    );
}

export function happyAgentResourceNamesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentResourceNamesStore {
    const listeners = new Set<() => void>();
    const disposal = new AbortController();
    const wanted = new Set<HappyAgentResourceKind>();
    /** The kinds being read, and whether something changed since that read was sent. */
    const reading = new Map<HappyAgentResourceKind, { again: boolean }>();
    const retries = new Map<HappyAgentResourceKind, ReturnType<typeof setTimeout>>();
    let snapshot: HappyAgentResourceNamesSnapshot = {};
    let following: AbortController | undefined;

    const namesSet = (kind: HappyAgentResourceKind, names: ReadonlyMap<string, string>): void => {
        const held = snapshot[kind];
        if (held && deepEqual([...held], [...names])) return;
        snapshot = { ...snapshot, [kind]: names };
        for (const listener of listeners) listener();
    };

    const retryClear = (kind: HappyAgentResourceKind): void => {
        clearTimeout(retries.get(kind));
        retries.delete(kind);
    };

    const read = (kind: HappyAgentResourceKind): void => {
        if (disposal.signal.aborted) return;
        const current = reading.get(kind);
        if (current) {
            current.again = true;
            return;
        }
        retryClear(kind);
        const started = { again: false };
        reading.set(kind, started);
        void deps
            .request("GET", PATHS[kind], undefined, undefined, disposal.signal)
            .then(
                (answer) => {
                    if (disposal.signal.aborted) return;
                    namesSet(
                        kind,
                        kind === "computer"
                            ? happyAgentComputerNamesRead(answer)
                            : repositoryNamesRead(answer),
                    );
                },
                (error: unknown) => {
                    if (disposal.signal.aborted) return;
                    if (withheld(error)) namesSet(kind, new Map());
                    // Any other failure keeps what is known, and is tried again while shown.
                    else if (listeners.size > 0)
                        retries.set(
                            kind,
                            setTimeout(() => read(kind), RETRY_DELAY_MS),
                        );
                },
            )
            .finally(() => {
                reading.delete(kind);
                if (started.again) read(kind);
            });
    };

    const follow = async (signal: AbortSignal): Promise<void> => {
        let greeted = false;
        for await (const input of deps.sync.follow({
            signal,
            events: [
                "runners.updated",
                "compute.nodes.updated",
                "repository.updated",
                "repository.deleted",
                "policies.changed",
            ],
        })) {
            const greeting = !greeted;
            greeted = true;
            if (input.kind === "error") continue;
            if (input.kind === "update") {
                if (input.update.kind !== "event") continue;
                const event: string = input.update.event.type;
                for (const kind of wanted) if (EVENTS[kind].has(event)) read(kind);
                continue;
            }
            // Following just began, or reconnected, and may have missed a change. A
            // read the message that began it just sent is not sent twice.
            for (const kind of wanted) if (!greeting || !reading.has(kind)) read(kind);
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposal.signal.aborted) return () => undefined;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void follow(following.signal).catch(() => undefined);
            }
            return () => {
                if (!listeners.delete(listener) || listeners.size > 0) return;
                following?.abort();
                following = undefined;
                for (const kind of KINDS) retryClear(kind);
            };
        },
        request(kind) {
            if (disposal.signal.aborted || wanted.has(kind)) return;
            wanted.add(kind);
            read(kind);
        },
        [Symbol.dispose]() {
            disposal.abort();
            following?.abort();
            for (const kind of KINDS) retryClear(kind);
            listeners.clear();
        },
    };
}
