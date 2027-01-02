import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    HAPPY_AGENT_PROJECT_TASK_DETAILS_MAX,
    HAPPY_AGENT_PROJECT_TASK_TITLE_MAX,
    HAPPY_AGENT_PROJECT_TASK_WAITING_FOR_MAX,
    teamProjectTaskDeletedRead,
    teamProjectTaskDoneRead,
    teamProjectTaskListRead,
    teamProjectTaskRead,
    type HappyAgentProjectTask,
    type HappyAgentProjectTaskAutonomy,
    type HappyAgentProjectTaskPriority,
    type HappyAgentProjectTaskStatus,
} from "./teamProjectTask.js";

const RESPONSE_MS = 30_000;
/** How long after a read failed it is tried again. */
const RETRY_MS = 5_000;
/** The longest wait before a change that did not arrive is sent again. */
const RESEND_MAX_MS = 15_000;
/** How long a list nobody looks at is kept: tabs move between a project's pages. */
const KEPT_MS = 60_000;

/** The texts of a task two people may write at once. */
type TextField = "title" | "details";

/** The task opened to be read and changed, with what is being written of it. */
export interface HappyAgentProjectTaskOpened {
    readonly task: HappyAgentProjectTask;
    /** What its fields hold: as written here, else as everyone has it. */
    readonly title: string;
    readonly details: string;
    readonly waitingFor: string;
    /** "Waiting" was chosen, and on whom or for what is still to be said. */
    readonly waitingUnsaid: boolean;
    /** Somebody else changed the text being written here; neither text is lost until one is chosen. */
    readonly conflict?: {
        readonly field: TextField;
        /** What they wrote. */
        readonly theirs: string;
        readonly byUserId: string | null;
    };
}

/** A project's tasks by where each stands, this window's own changes applied. */
export interface HappyAgentProjectTasksSnapshot {
    /** Loading until the list was read once. */
    readonly status: "loading" | "ready";
    readonly inProgress: readonly HappyAgentProjectTask[];
    readonly waiting: readonly HappyAgentProjectTask[];
    readonly todo: readonly HappyAgentProjectTask[];
    /** The last done first. */
    readonly done: readonly HappyAgentProjectTask[];
    readonly doneShown: boolean;
    /** There are older done tasks than those held. */
    readonly doneMore: boolean;
    readonly doneReading: boolean;
    /** What the field that adds a task holds. */
    readonly draft: string;
    readonly opened?: HappyAgentProjectTaskOpened;
    /** The task asked to be deleted, until that is confirmed or called off. */
    readonly deletion?: HappyAgentProjectTask;
    /** Why a change was refused; what it changed is as the server has it again. */
    readonly failure?: UserError;
}

/** The task list of one project, kept current while someone looks. Every change applies at once. */
export interface HappyAgentProjectTasksStore {
    get(): HappyAgentProjectTasksSnapshot;
    subscribe(listener: () => void): () => void;
    draftUpdate(text: string): void;
    /** Adds what the field holds as the last task to build. */
    draftSubmit(): void;
    taskOpen(taskId: string): void;
    taskClose(): void;
    /** "Waiting" opens the task to say on whom or for what, when it does not say yet. */
    statusUpdate(taskId: string, status: HappyAgentProjectTaskStatus): void;
    priorityUpdate(taskId: string, priority: HappyAgentProjectTaskPriority): void;
    autonomyUpdate(taskId: string, autonomy: HappyAgentProjectTaskAutonomy): void;
    forUserUpdate(taskId: string, userId: string | null): void;
    threadUpdate(taskId: string, agentId: string | null): void;
    /** Of the open task. */
    waitingOnUpdate(userId: string | null): void;
    waitingForUpdate(text: string): void;
    titleUpdate(text: string): void;
    detailsUpdate(text: string): void;
    /** Keeps what was written in the open task, as leaving a field does. */
    textCommit(): void;
    /** Keeps what is written here over what somebody else wrote. */
    conflictMineKeep(): void;
    conflictTheirsTake(): void;
    /** A task was dragged across a slot among those of its status; for every slot it crosses. */
    taskMove(taskId: string, toIndex: number): void;
    taskMoveEnd(taskId: string): void;
    deletionOpen(taskId: string): void;
    deletionCancel(): void;
    deletionConfirm(): void;
    doneShownUpdate(shown: boolean): void;
    doneMoreRead(): void;
    failureDismiss(): void;
}

/** What one request changes of a task. */
interface TaskChange {
    readonly title?: string;
    readonly details?: string;
    readonly status?: HappyAgentProjectTaskStatus;
    readonly waitingOnUserId?: string | null;
    readonly waitingFor?: string | null;
    readonly priority?: HappyAgentProjectTaskPriority;
    readonly autonomy?: HappyAgentProjectTaskAutonomy;
    readonly forUserId?: string | null;
    readonly threadAgentId?: string | null;
    readonly afterId?: string | null;
}

/** A change shown already and not yet said by the server, in the order they were made. */
type Pending =
    | {
          readonly kind: "create";
          readonly taskId: string;
          readonly mutationId: string;
          readonly task: HappyAgentProjectTask;
      }
    | {
          readonly kind: "change";
          readonly taskId: string;
          readonly mutationId: string;
          readonly change: TaskChange;
          readonly at: number;
          /** For a text: what the writer saw, which it may replace and nothing else. */
          readonly text?: { readonly field: TextField; readonly base: string };
      }
    | { readonly kind: "delete"; readonly taskId: string; readonly mutationId: string };

interface Editing {
    readonly taskId: string;
    /** Absent while the field shows what everyone has. `base` is what the writer saw. */
    readonly title?: { readonly text: string; readonly base: string };
    readonly details?: { readonly text: string; readonly base: string };
    readonly waitingFor?: string;
    readonly waitingUnsaid: boolean;
    readonly conflict?: TextField;
}

const EMPTY: HappyAgentProjectTasksSnapshot = {
    status: "loading",
    inProgress: [],
    waiting: [],
    todo: [],
    done: [],
    doneShown: false,
    doneMore: false,
    doneReading: false,
    draft: "",
};

const isOpen = (task: HappyAgentProjectTask): boolean => task.status !== "done";
const byOrder = (a: HappyAgentProjectTask, b: HappyAgentProjectTask): number =>
    a.orderKey < b.orderKey ? -1 : a.orderKey > b.orderKey ? 1 : a.id < b.id ? -1 : 1;

/** A task with a change applied, as the server will have it. */
function changed(
    task: HappyAgentProjectTask,
    change: TaskChange,
    at: number,
): HappyAgentProjectTask {
    const { afterId: _, ...fields } = change;
    const next = { ...task, ...fields };
    if (change.status === undefined) return next;
    return {
        ...next,
        ...(change.status === "waiting" ? {} : { waitingOnUserId: null, waitingFor: null }),
        doneAt: change.status === "done" ? (task.doneAt ?? at) : null,
    };
}

/** The same array when it holds the same tasks, so what is drawn of it is not drawn again. */
function kept(
    before: readonly HappyAgentProjectTask[],
    after: readonly HappyAgentProjectTask[],
): readonly HappyAgentProjectTask[] {
    return before.length === after.length && before.every((task, index) => task === after[index])
        ? before
        : after;
}

/** Constructing it opens nothing; the list is read and followed while it is subscribed to. */
export function teamProjectTasksCreate(deps: {
    readonly projectId: string;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly viewerId: () => string | undefined;
}): HappyAgentProjectTasksStore & Disposable {
    const { projectId, request, sync, idCreate } = deps;
    const path = `v0/projects/${encodeURIComponent(projectId)}/tasks`;
    const state = createStore<HappyAgentProjectTasksSnapshot>()(() => EMPTY);
    const life = new AbortController();
    /** The server refuses an ID of any other shape. */
    const taskIdCreate = cuid2Create(Date.now);

    /** What the server last said of each task, and which it said are gone. */
    const held = new Map<string, HappyAgentProjectTask>();
    const gone = new Set<string>();
    let pending: readonly Pending[] = [];
    let editing: Editing | undefined;
    let deletion: string | undefined;
    let drag: { readonly taskId: string; readonly index: number } | undefined;
    let nextDone: string | null = null;
    /** What was told since a read began, which that read may not know yet. */
    let touched: Set<string> | undefined;
    let stream: AbortController | undefined;
    let reading = false;
    let again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let letGo: ReturnType<typeof setTimeout> | undefined;
    let wake: (() => void) | undefined;
    let sending = false;
    let count = 0;

    /* ---- What is shown ---------------------------------------------------- */

    const shownTasks = (): readonly HappyAgentProjectTask[] => {
        const tasks = new Map(held);
        const order = [...held.values()].sort(byOrder).map((task) => task.id);
        const place = (taskId: string, afterId: string | null | undefined): void => {
            const from = order.indexOf(taskId);
            if (from >= 0) order.splice(from, 1);
            const after = afterId === undefined ? order.length - 1 : order.indexOf(afterId ?? "");
            order.splice(after + 1, 0, taskId);
        };
        for (const entry of pending) {
            if (entry.kind === "create") {
                if (!held.has(entry.taskId)) {
                    tasks.set(entry.taskId, entry.task);
                    place(entry.taskId, undefined);
                }
            } else if (entry.kind === "delete") tasks.delete(entry.taskId);
            else {
                const task = tasks.get(entry.taskId);
                if (task === undefined) continue;
                tasks.set(entry.taskId, changed(task, entry.change, entry.at));
                if (entry.change.afterId !== undefined) place(entry.taskId, entry.change.afterId);
            }
        }
        return order.flatMap((id) => tasks.get(id) ?? []);
    };
    const publish = (more: Partial<HappyAgentProjectTasksSnapshot> = {}): void => {
        const before = state.getState();
        const tasks = shownTasks();
        const sectionOf = (status: HappyAgentProjectTaskStatus): HappyAgentProjectTask[] => {
            const section = tasks.filter((task) => task.status === status);
            const from = drag ? section.findIndex((task) => task.id === drag?.taskId) : -1;
            if (drag && from >= 0) section.splice(drag.index, 0, ...section.splice(from, 1));
            return section;
        };
        const find = (taskId: string | undefined): HappyAgentProjectTask | undefined =>
            tasks.find((task) => task.id === taskId);
        const openTask = find(editing?.taskId);
        if (editing !== undefined && openTask === undefined) editing = undefined;
        const asked = find(deletion);
        if (asked === undefined) deletion = undefined;
        const { opened: _, deletion: __, ...rest } = before;
        state.setState(
            {
                ...rest,
                inProgress: kept(before.inProgress, sectionOf("in_progress")),
                waiting: kept(before.waiting, sectionOf("waiting")),
                todo: kept(before.todo, sectionOf("todo")),
                done: kept(
                    before.done,
                    tasks
                        .filter((task) => !isOpen(task))
                        .sort(
                            (a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || (a.id < b.id ? 1 : -1),
                        ),
                ),
                doneMore: nextDone !== null,
                ...(editing === undefined || openTask === undefined
                    ? {}
                    : { opened: openedOf(editing, openTask) }),
                ...(asked === undefined ? {} : { deletion: asked }),
                ...more,
            },
            true,
        );
    };
    const openedOf = (edit: Editing, task: HappyAgentProjectTask): HappyAgentProjectTaskOpened => ({
        task,
        title: edit.title?.text ?? task.title,
        details: edit.details?.text ?? task.details,
        waitingFor: edit.waitingFor ?? task.waitingFor ?? "",
        waitingUnsaid: edit.waitingUnsaid,
        ...(edit.conflict === undefined
            ? {}
            : {
                  conflict: {
                      field: edit.conflict,
                      theirs: task[edit.conflict],
                      byUserId: task.updatedBy.userId,
                  },
              }),
    });
    const taskOf = (taskId: string): HappyAgentProjectTask | undefined =>
        shownTasks().find((task) => task.id === taskId);

    /* ---- What the server says ---------------------------------------------- */

    const adopt = (task: HappyAgentProjectTask): void => {
        if (gone.has(task.id)) return;
        touched?.add(task.id);
        const before = held.get(task.id);
        if (before === undefined || task.version > before.version) held.set(task.id, task);
    };
    const drop = (taskId: string): void => {
        gone.add(taskId);
        held.delete(taskId);
        pending = pending.filter((entry) => entry.taskId !== taskId);
    };
    const read = async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        clearTimeout(retry);
        reading = true;
        touched = new Set();
        try {
            const list = teamProjectTaskListRead(
                await request(
                    "GET",
                    path,
                    undefined,
                    undefined,
                    AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                ),
            );
            if (!signal.aborted) {
                const said = [...list.open, ...list.done];
                const ids = new Set(said.map((task) => task.id));
                for (const id of held.keys()) if (!ids.has(id) && !touched.has(id)) held.delete(id);
                for (const task of said) adopt(task);
                nextDone = list.nextDone;
                publish({ status: "ready" });
            }
        } catch (caught) {
            // One the reader lost is taken from their list by its task.
            if (!signal.aborted && !(caught instanceof HappyCloudRequestRefusal))
                retry = setTimeout(() => void read(signal), RETRY_MS);
        } finally {
            reading = false;
            touched = undefined;
        }
        if (again && !signal.aborted) {
            again = false;
            void read(signal);
        }
    };
    const follow = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({
            signal,
            events: ["project.task.changed", "project.task.deleted"],
        })) {
            if (input.kind !== "update") continue;
            const { update } = input;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void read(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const payload: unknown = update.event.payload;
                const task = teamProjectTaskRead(payload);
                const deleted =
                    task === undefined ? teamProjectTaskDeletedRead(payload) : undefined;
                if (task?.projectId === projectId) adopt(task);
                else if (deleted?.projectId === projectId) drop(deleted.projectTaskId);
                else continue;
                publish();
            }
        }
    };
    const start = (): void => {
        stream = new AbortController();
        const { signal } = stream;
        void read(signal);
        void follow(signal).catch(() => undefined);
    };
    const stop = (): void => {
        stream?.abort();
        stream = undefined;
        clearTimeout(retry);
        again = false;
    };

    /* ---- What is sent ------------------------------------------------------ */

    const settle = (entry: Pending): void => {
        pending = pending.filter((other) => other !== entry);
    };
    /** Somebody wrote the same text first: both are shown, for the writer to choose. */
    const clash = (taskId: string, field: TextField, text: string, base: string): void => {
        const kept = editing?.taskId === taskId ? editing : { taskId, waitingUnsaid: false };
        editing = { ...kept, [field]: kept[field] ?? { text, base }, conflict: field };
    };
    /** Sends one change, the same request each time; false when it has to be sent again. */
    const send = async (entry: Pending): Promise<boolean> => {
        const signal = AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]);
        const one = `${path}/${encodeURIComponent(entry.taskId)}`;
        const { mutationId } = entry;
        const now = held.get(entry.taskId);
        try {
            if (entry.kind === "delete") {
                await request("DELETE", one, { mutationId }, undefined, signal);
                drop(entry.taskId);
                return true;
            }
            if (entry.kind === "change" && entry.text) {
                const { field, base } = entry.text;
                if (now !== undefined && now[field] !== base) {
                    settle(entry);
                    clash(entry.taskId, field, entry.change[field] ?? "", base);
                    return true;
                }
            }
            const answer =
                entry.kind === "create"
                    ? await request(
                          "POST",
                          path,
                          { id: entry.taskId, title: entry.task.title, mutationId },
                          undefined,
                          signal,
                      )
                    : await request(
                          "PATCH",
                          one,
                          {
                              ...entry.change,
                              ...(entry.text && now ? { version: now.version } : {}),
                              mutationId,
                          },
                          undefined,
                          signal,
                      );
            const task = teamProjectTaskRead(answer);
            if (task !== undefined) adopt(task);
            settle(entry);
            return true;
        } catch (caught) {
            if (life.signal.aborted) return true;
            if (!(caught instanceof HappyCloudRequestRefusal) || caught.status >= 500) return false;
            const latest = caught.code === "stale" ? teamProjectTaskRead(caught.body) : undefined;
            if (latest !== undefined) {
                // Changed since, perhaps in another field: looked at again, and sent again.
                adopt(latest);
                return send(entry);
            }
            settle(entry);
            if (caught.status === 404 && entry.kind === "change") drop(entry.taskId);
            // The task it was dropped behind was done or deleted meanwhile: it goes back to its place.
            if (caught.code !== "no_such_place")
                state.setState({ failure: happyAgentUserError(caught) });
            return true;
        }
    };
    const drain = async (): Promise<void> => {
        if (sending) return;
        sending = true;
        let delay = 500;
        for (let entry = pending[0]; entry && !life.signal.aborted; entry = pending[0]) {
            if (await send(entry)) {
                delay = 500;
                if (!life.signal.aborted) publish();
                continue;
            }
            await new Promise<void>((resolve) => {
                wake = resolve;
                setTimeout(resolve, delay);
            });
            delay = Math.min(delay * 2, RESEND_MAX_MS);
        }
        sending = false;
    };
    const queue = (entry: Pending): void => {
        pending = [...pending, entry];
        publish();
        void drain();
    };
    const change = (
        taskId: string,
        what: TaskChange,
        text?: { readonly field: TextField; readonly base: string },
    ): void => {
        if (life.signal.aborted || taskOf(taskId) === undefined) return;
        queue({
            kind: "change",
            taskId,
            mutationId: idCreate(),
            change: what,
            at: Date.now(),
            ...(text ? { text } : {}),
        });
    };

    /* ---- The open task ----------------------------------------------------- */

    const edit = (what: Partial<Editing>): void => {
        if (editing === undefined) return;
        editing = { ...editing, ...what };
        publish();
    };
    const textUpdate = (field: TextField, text: string, max: number): void => {
        const task = editing && taskOf(editing.taskId);
        if (editing === undefined || task === undefined) return;
        const base = editing[field]?.base ?? task[field];
        edit({ [field]: { text: text.slice(0, max), base } });
    };
    const commit = (): void => {
        const task = editing && taskOf(editing.taskId);
        if (editing === undefined || task === undefined) return;
        for (const field of ["title", "details"] as const) {
            const written = editing[field];
            if (written === undefined || editing.conflict === field) continue;
            // As the server keeps it.
            const text =
                field === "title"
                    ? written.text.trim()
                    : written.text.replaceAll("\r\n", "\n").trimEnd();
            const { [field]: _, ...rest } = editing;
            editing = rest;
            if (text === task[field] || text === written.base || (field === "title" && text === ""))
                continue;
            change(task.id, { [field]: text }, { field, base: written.base });
        }
        if (editing.waitingFor !== undefined) {
            const waitingFor = editing.waitingFor.trim() || null;
            const { waitingFor: _, ...rest } = editing;
            // Nothing said is nothing kept: a waiting task says one or the other.
            const says = waitingFor !== null || task.waitingOnUserId !== null;
            editing = says ? { ...rest, waitingUnsaid: false } : rest;
            if (says && (waitingFor !== task.waitingFor || task.status !== "waiting"))
                change(task.id, { status: "waiting", waitingFor });
        }
        publish();
    };

    return {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            clearTimeout(letGo);
            if (++count === 1 && !life.signal.aborted && stream === undefined) start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) letGo = setTimeout(stop, KEPT_MS);
            };
        },
        draftUpdate(text) {
            state.setState({ draft: text.slice(0, HAPPY_AGENT_PROJECT_TASK_TITLE_MAX) });
        },
        draftSubmit() {
            const title = state.getState().draft.trim();
            if (title === "" || life.signal.aborted) return;
            const now = Date.now();
            const userId = deps.viewerId() ?? null;
            const taskId = taskIdCreate();
            const author = { userId, agentId: null };
            state.setState({ draft: "" });
            queue({
                kind: "create",
                taskId,
                mutationId: idCreate(),
                task: {
                    id: taskId,
                    projectId,
                    title,
                    details: "",
                    status: "todo",
                    waitingOnUserId: null,
                    waitingFor: null,
                    priority: "medium",
                    autonomy: "review",
                    forUserId: userId,
                    threadAgentId: null,
                    orderKey: "",
                    createdAt: now,
                    createdBy: author,
                    updatedAt: now,
                    updatedBy: author,
                    doneAt: null,
                    version: 0,
                },
            });
        },
        taskOpen(taskId) {
            commit();
            editing = { taskId, waitingUnsaid: false };
            publish();
        },
        taskClose() {
            commit();
            // A text that clashed is asked about before it can be lost.
            if (editing?.conflict !== undefined) return;
            editing = undefined;
            publish();
        },
        statusUpdate(taskId, status) {
            const task = taskOf(taskId);
            if (task === undefined) return;
            if (status === "waiting" && task.status !== "waiting") {
                commit();
                const open = editing?.taskId === taskId ? editing : { taskId };
                editing = { ...open, waitingUnsaid: true };
                publish();
                return;
            }
            if (editing?.taskId === taskId) {
                const { waitingFor: _, ...rest } = editing;
                editing = { ...rest, waitingUnsaid: false };
            }
            if (task.status === status) publish();
            else change(taskId, { status });
        },
        priorityUpdate(taskId, priority) {
            if (taskOf(taskId)?.priority !== priority) change(taskId, { priority });
        },
        autonomyUpdate(taskId, autonomy) {
            if (taskOf(taskId)?.autonomy !== autonomy) change(taskId, { autonomy });
        },
        forUserUpdate(taskId, userId) {
            if (taskOf(taskId)?.forUserId !== userId) change(taskId, { forUserId: userId });
        },
        threadUpdate(taskId, agentId) {
            if (taskOf(taskId)?.threadAgentId !== agentId)
                change(taskId, { threadAgentId: agentId });
        },
        waitingOnUpdate(userId) {
            const task = editing && taskOf(editing.taskId);
            if (editing === undefined || task === undefined) return;
            const waitingFor = (editing.waitingFor ?? task.waitingFor ?? "").trim() || null;
            if (userId === null && waitingFor === null) return;
            const { waitingFor: _, ...rest } = editing;
            editing = { ...rest, waitingUnsaid: false };
            change(task.id, { status: "waiting", waitingOnUserId: userId, waitingFor });
        },
        waitingForUpdate(text) {
            edit({ waitingFor: text.slice(0, HAPPY_AGENT_PROJECT_TASK_WAITING_FOR_MAX) });
        },
        titleUpdate(text) {
            textUpdate("title", text, HAPPY_AGENT_PROJECT_TASK_TITLE_MAX);
        },
        detailsUpdate(text) {
            textUpdate("details", text, HAPPY_AGENT_PROJECT_TASK_DETAILS_MAX);
        },
        textCommit: commit,
        conflictMineKeep() {
            const task = editing && taskOf(editing.taskId);
            const field = editing?.conflict;
            if (editing === undefined || task === undefined || field === undefined) return;
            const { conflict: _, ...rest } = editing;
            const text = editing[field]?.text ?? task[field];
            editing = { ...rest, [field]: { text, base: task[field] } };
            commit();
        },
        conflictTheirsTake() {
            const field = editing?.conflict;
            if (editing === undefined || field === undefined) return;
            const { conflict: _, [field]: __, ...rest } = editing;
            editing = rest;
            publish();
        },
        taskMove(taskId, toIndex) {
            drag = { taskId, index: toIndex };
            publish();
        },
        taskMoveEnd(taskId) {
            if (drag?.taskId !== taskId) return;
            const { inProgress, waiting, todo } = state.getState();
            const section = [inProgress, waiting, todo].find((tasks) =>
                tasks.some((task) => task.id === taskId),
            );
            drag = undefined;
            const index = section?.findIndex((task) => task.id === taskId) ?? -1;
            const before = section?.[index - 1];
            const after = section?.[index + 1];
            if (section === undefined) return publish();
            // Dropped where it was: nothing to say.
            const was = shownTasks().filter((task) => task.status === section[index]?.status);
            if (was[index]?.id === taskId) return publish();
            // First of its status stands just before the one that was: others may stand above both.
            const all = shownTasks().filter((task) => isOpen(task) && task.id !== taskId);
            const afterId =
                before?.id ?? all[all.findIndex((task) => task.id === after?.id) - 1]?.id ?? null;
            change(taskId, { afterId });
        },
        deletionOpen(taskId) {
            deletion = taskId;
            publish();
        },
        deletionCancel() {
            deletion = undefined;
            publish();
        },
        deletionConfirm() {
            const taskId = deletion;
            deletion = undefined;
            if (taskId === undefined) return;
            if (editing?.taskId === taskId) editing = undefined;
            queue({ kind: "delete", taskId, mutationId: idCreate() });
        },
        doneShownUpdate(shown) {
            state.setState({ doneShown: shown });
        },
        doneMoreRead() {
            const page = nextDone;
            if (page === null || state.getState().doneReading) return;
            state.setState({ doneReading: true });
            void request(
                "GET",
                `${path}?done=${encodeURIComponent(page)}`,
                undefined,
                undefined,
                AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
            )
                .then((answer) => {
                    const more = teamProjectTaskDoneRead(answer);
                    for (const task of more.done) adopt(task);
                    if (nextDone === page) nextDone = more.nextDone;
                })
                .catch((caught: unknown) => {
                    if (!life.signal.aborted)
                        state.setState({ failure: happyAgentUserError(caught) });
                })
                .finally(() => {
                    if (!life.signal.aborted) publish({ doneReading: false });
                });
        },
        failureDismiss() {
            if (state.getState().failure !== undefined) state.setState({ failure: undefined });
        },
        [Symbol.dispose]() {
            life.abort();
            clearTimeout(letGo);
            stop();
            wake?.();
        },
    };
}
