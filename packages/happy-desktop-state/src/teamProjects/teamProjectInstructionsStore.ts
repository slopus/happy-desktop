import { createStore } from "zustand/vanilla";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { UserError } from "../types.js";
import {
    teamProjectInstructionsConflict,
    teamProjectInstructionsRead,
    teamProjectRevisionsRead,
    type HappyAgentTeamProjectInstructions,
    type HappyAgentTeamProjectRevision,
} from "./teamProjectInstructions.js";

/** What of them the dialog shows. */
export type HappyAgentTeamProjectInstructionsPage =
    | { readonly kind: "text" }
    /** Every revision, newest first. */
    | { readonly kind: "history" }
    /** One of them: its text, and the one before it to compare with. */
    | {
          readonly kind: "revision";
          readonly revision: HappyAgentTeamProjectRevision;
          readonly texts?: { readonly before: string; readonly after: string };
      };

/** A project's instructions, open in the window's dialog. */
export interface HappyAgentTeamProjectInstructionsOpen {
    readonly projectId: string;
    /** Those in force; undefined until they were read. */
    readonly current?: HappyAgentTeamProjectInstructions;
    /** What stands in the field: what was typed, else what is in force. */
    readonly text: string;
    readonly bytes: number;
    /** Something typed is not saved. */
    readonly changed: boolean;
    /** Somebody changed them since typing began: saving replaces theirs. */
    readonly overtaken: boolean;
    readonly page: HappyAgentTeamProjectInstructionsPage;
    readonly revisions?: readonly HappyAgentTeamProjectRevision[];
    /** There are older revisions than those listed. */
    readonly more: boolean;
    readonly saving: boolean;
    /** Why something could not be read or saved. */
    readonly failure?: UserError;
}

export interface HappyAgentTeamProjectInstructionsSnapshot {
    readonly open: HappyAgentTeamProjectInstructionsOpen | null;
}

/**
 * The instructions of whichever project is open in the dialog. What was typed
 * and not saved is kept for each project while the window is open.
 */
export interface HappyAgentTeamProjectInstructionsStore {
    get(): HappyAgentTeamProjectInstructionsSnapshot;
    subscribe(listener: () => void): () => void;
    instructionsOpen(projectId: string): void;
    instructionsClose(): void;
    textUpdate(text: string): void;
    textDiscard(): void;
    textSubmit(): void;
    historyOpen(): void;
    historyMore(): void;
    revisionOpen(revision: number): void;
    /** Makes the open revision the one in force again. */
    revisionRestore(): void;
    /** One page back: from a revision to the list, from the list to the text. */
    pageBack(): void;
    [Symbol.dispose](): void;
}

interface Draft {
    readonly text: string;
    /** The revision it was typed over. */
    readonly over: number;
}

type Held = Omit<
    HappyAgentTeamProjectInstructionsOpen,
    "text" | "bytes" | "changed" | "overtaken"
> & { readonly draft?: Draft };

const RESPONSE_MS = 30_000;
const TEXT: HappyAgentTeamProjectInstructionsPage = { kind: "text" };
const noop = () => undefined;

function project(held: Held): HappyAgentTeamProjectInstructionsOpen {
    const { draft, ...rest } = held;
    const text = draft?.text ?? held.current?.text ?? "";
    return {
        ...rest,
        text,
        bytes: new TextEncoder().encode(text).byteLength,
        changed: draft !== undefined,
        overtaken: draft !== undefined && draft.over !== held.current?.revision,
    };
}

export function teamProjectInstructionsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyAgentTeamProjectInstructionsStore {
    const state = createStore<HappyAgentTeamProjectInstructionsSnapshot>()(() => ({ open: null }));
    const drafts = new Map<string, Draft>();
    let held: Held | undefined;
    /** Ends with the open dialog. */
    let life: AbortController | undefined;
    let disposed = false;
    /** The last change sent, so that sending it again is the same request. */
    let sent: { readonly key: string; readonly mutationId: string } | undefined;

    const pathOf = (projectId: string): string =>
        `v0/projects/${encodeURIComponent(projectId)}/instructions`;
    const publish = (next: Held | undefined): void => {
        held = next;
        state.setState({ open: next ? project(next) : null });
    };
    /** Changes what is open, unless it was closed since `signal` was given. */
    const change = (signal: AbortSignal, next: Partial<Held>): void => {
        if (held && !signal.aborted) publish({ ...held, ...next });
    };
    const get = async (path: string, signal: AbortSignal): Promise<unknown> =>
        deps.request(
            "GET",
            path,
            undefined,
            undefined,
            AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
        );

    /** Takes what the server says is in force; a draft that says the same is none. */
    const adopt = (signal: AbortSignal, current: HappyAgentTeamProjectInstructions): void => {
        if (!held || signal.aborted) return;
        // Two reads may cross: the older one says nothing new.
        if (held.current && held.current.revision > current.revision) return;
        const { draft, ...rest } = held;
        const kept = draft !== undefined && draft.text !== current.text ? draft : undefined;
        if (kept === undefined) drafts.delete(held.projectId);
        publish({ ...rest, current, ...(kept ? { draft: kept } : {}) });
    };

    let reading = false;
    let again = false;
    const read = (signal: AbortSignal): void => {
        if (!held || signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        reading = true;
        const { projectId } = held;
        void happyAgentSyncRead(
            signal,
            async () => teamProjectInstructionsRead(await get(pathOf(projectId), signal)),
            (error) => change(signal, { failure: happyAgentUserError(error) }),
        )
            .then((current) => {
                const newer = current.revision !== held?.current?.revision;
                change(signal, { failure: undefined });
                adopt(signal, current);
                if (newer && held?.revisions) void list(signal);
            }, noop)
            .finally(() => {
                if (signal.aborted) return;
                reading = false;
                if (!again) return;
                again = false;
                read(signal);
            });
    };

    /** Reads the newest revisions, or those before the last one listed. */
    const list = async (signal: AbortSignal, older = false): Promise<void> => {
        if (!held) return;
        const known = older ? (held.revisions ?? []) : [];
        const before = known.at(-1)?.revision;
        const query = before === undefined ? "" : `?before=${String(before)}`;
        try {
            const { revisions, more } = teamProjectRevisionsRead(
                await get(`${pathOf(held.projectId)}/revisions${query}`, signal),
            );
            change(signal, { revisions: [...known, ...revisions], more, failure: undefined });
        } catch (error) {
            change(signal, { failure: happyAgentUserError(error) });
        }
    };

    const follow = async (projectId: string, signal: AbortSignal): Promise<void> => {
        for await (const input of deps.sync.follow({ signal, events: ["project.updated"] })) {
            if (input.kind !== "update") {
                read(signal);
                continue;
            }
            const { update } = input;
            if (update.kind === "connected") read(signal);
            else if (update.kind === "event") {
                const payload = update.event.payload as { readonly projectId?: unknown } | null;
                if (payload?.projectId === projectId) read(signal);
            }
        }
    };

    const close = (): void => {
        life?.abort();
        life = undefined;
        reading = false;
        again = false;
        sent = undefined;
        if (held) publish(undefined);
    };

    /** Sends one change over the revision in force as the reader sees it. */
    const write = async (body: { readonly text: string } | { readonly restore: number }) => {
        if (!held?.current || held.saving || !life) return;
        const { projectId, current } = held;
        const { signal } = life;
        const key = JSON.stringify([projectId, current.revision, body]);
        if (sent?.key !== key) sent = { key, mutationId: deps.idCreate() };
        const { mutationId } = sent;
        publish({ ...held, saving: true, failure: undefined });
        try {
            const saved = teamProjectInstructionsRead(
                await deps.request(
                    "PUT",
                    pathOf(projectId),
                    { revision: current.revision, ...body, mutationId },
                    undefined,
                    AbortSignal.timeout(RESPONSE_MS),
                ),
            );
            if ("text" in body) drafts.delete(projectId);
            if (!held || signal.aborted) return;
            const { draft: _draft, revisions: _revisions, ...rest } = held;
            publish({ ...rest, current: saved, page: TEXT, more: false, saving: false });
        } catch (error) {
            // Somebody was first: theirs is shown to be there, and what was typed stays.
            const newer = teamProjectInstructionsConflict(error);
            change(signal, {
                saving: false,
                ...(newer ? {} : { failure: happyAgentUserError(error) }),
            });
            if (newer) adopt(signal, newer);
        }
    };

    return {
        get: state.getState,
        subscribe: state.subscribe,
        instructionsOpen(projectId) {
            if (disposed || held?.saving || held?.projectId === projectId) return;
            close();
            const draft = drafts.get(projectId);
            publish({
                projectId,
                page: TEXT,
                more: false,
                saving: false,
                ...(draft ? { draft } : {}),
            });
            life = new AbortController();
            read(life.signal);
            void follow(projectId, life.signal).catch(noop);
        },
        instructionsClose() {
            if (!held?.saving) close();
        },
        textUpdate(text) {
            if (!held?.current?.canWrite || held.saving) return;
            const { draft: was, failure: _failure, ...rest } = held;
            const draft =
                text === held.current.text
                    ? undefined
                    : { text, over: was?.over ?? held.current.revision };
            if (draft) drafts.set(held.projectId, draft);
            else drafts.delete(held.projectId);
            publish({ ...rest, ...(draft ? { draft } : {}) });
        },
        textDiscard() {
            if (!held || held.saving) return;
            drafts.delete(held.projectId);
            const { draft: _draft, failure: _failure, ...rest } = held;
            publish(rest);
        },
        textSubmit() {
            if (held?.draft) void write({ text: held.draft.text });
        },
        historyOpen() {
            if (!held || held.saving || !life) return;
            publish({ ...held, page: { kind: "history" } });
            void list(life.signal);
        },
        historyMore() {
            if (held?.more && life) void list(life.signal, true);
        },
        revisionOpen(number) {
            const revision =
                held?.revisions?.find((entry) => entry.revision === number) ??
                (held?.current?.revision === number ? held.current : undefined);
            if (!held || !revision || held.saving || !life) return;
            const { signal } = life;
            const path = pathOf(held.projectId);
            publish({ ...held, page: { kind: "revision", revision }, failure: undefined });
            const textOf = async (at: number): Promise<string> =>
                at === 0
                    ? ""
                    : teamProjectInstructionsRead(
                          await get(`${path}?revision=${String(at)}`, signal),
                      ).text;
            void Promise.all([textOf(number - 1), textOf(number)]).then(
                ([before, after]) => {
                    // Another page may be open by now.
                    if (held?.page.kind === "revision" && held.page.revision.revision === number)
                        change(signal, {
                            page: { kind: "revision", revision, texts: { before, after } },
                        });
                },
                (error: unknown) => change(signal, { failure: happyAgentUserError(error) }),
            );
        },
        revisionRestore() {
            if (held?.page.kind === "revision" && held.draft === undefined)
                void write({ restore: held.page.revision.revision });
        },
        pageBack() {
            if (!held || held.saving) return;
            const back = held.page.kind === "revision" && held.revisions !== undefined;
            publish({
                ...held,
                page: back ? { kind: "history" } : TEXT,
                failure: undefined,
            });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            close();
            disposed = true;
            drafts.clear();
        },
    };
}
