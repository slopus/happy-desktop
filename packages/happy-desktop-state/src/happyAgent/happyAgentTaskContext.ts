import { vaultItemCompare } from "../vaults/vaultTree.js";
import type {
    HappyAgentVaultCrumb,
    HappyAgentVaultListItem,
    HappyAgentVaultRow,
} from "../vaults/vaultTypes.js";
import { happyAgentFileMediaType } from "./happyAgentClient.js";
import type {
    HappyAgentSessionId,
    HappyAgentWorkspaceFiles,
    HappyAgentWorkspaceFileTreeEntry,
} from "./happyAgentTypes.js";

/** The folder a task's agents share, which the server keeps and no computer holds. */
export const HAPPY_AGENT_TASK_CONTEXT_PATH = "/context";

/** One file or folder of a task's Context; its path is its ID. */
export type HappyAgentTaskContextItem = Exclude<
    HappyAgentVaultListItem,
    { readonly kind: "artifact" }
>;
export type HappyAgentTaskContextRow = HappyAgentVaultRow<HappyAgentTaskContextItem>;
/** One step of where the reader is; `id` is the folder's path, `null` at the top. */
export type HappyAgentTaskContextCrumb = Omit<HappyAgentVaultCrumb, "id"> & {
    readonly id: string | null;
};

/** The row at the top of the viewport and how far it is scrolled past, so changes above it move nothing. */
export interface HappyAgentTaskContextPlace {
    readonly rowId: string;
    /** Where the row stood, for when it is gone. */
    readonly index: number;
    readonly offset: number;
}

/** A task's Context as it is browsed: one folder at a time, as a vault is. */
export interface HappyAgentTaskContextSnapshot {
    /** Whose Context it is. */
    readonly agentId: HappyAgentSessionId;
    /** The folder shown, by path; `null` is the top. */
    readonly folder: string | null;
    /** From the top, whose name is the surface's to give, to the folder shown. */
    readonly crumbs: readonly HappyAgentTaskContextCrumb[];
    /** `failed` while the folder has never been read; a later failure keeps it `ready`. */
    readonly status: "loading" | "ready" | "failed";
    /** The last read failed, so the rows are as they last were. It is read again. */
    readonly stale?: true;
    readonly rows: readonly HappyAgentTaskContextRow[];
    readonly selection?: HappyAgentTaskContextSelection;
    /** Changes when the listing is to go to `taskContextPlaceRead`: another folder, or a file revealed. */
    readonly placeKey: string;
}

/** The row picked in the listing, and the file that was in front of the reader then. */
export interface HappyAgentTaskContextSelection {
    readonly path: string;
    readonly front?: string;
}

/** Where a reader is in one task's Context, kept while the window is open. */
export interface TaskContextBrowse {
    readonly folder: string;
    readonly selection?: HappyAgentTaskContextSelection;
    readonly reveals: number;
    /** By folder. Written as the reader scrolls, which announces nothing. */
    readonly places: Map<string, HappyAgentTaskContextPlace>;
}

export const taskContextBrowseStart = (): TaskContextBrowse => ({
    folder: HAPPY_AGENT_TASK_CONTEXT_PATH,
    reveals: 0,
    places: new Map(),
});

/** The folder holding `path`. */
export function taskContextParent(path: string): string {
    return path.slice(0, path.lastIndexOf("/")) || HAPPY_AGENT_TASK_CONTEXT_PATH;
}

/** Whether `path` is `folder` or lies inside it. */
export function taskContextWithin(folder: string, path: string): boolean {
    return path === folder || path.startsWith(`${folder}/`);
}

/** `next`, holding on to every entry of `previous` that did not change, and to the list itself. */
export function taskContextEntriesKeep(
    previous: readonly HappyAgentWorkspaceFileTreeEntry[],
    next: readonly HappyAgentWorkspaceFileTreeEntry[],
): readonly HappyAgentWorkspaceFileTreeEntry[] {
    const held = new Map(previous.map((entry) => [entry.path, entry]));
    // A file that lands between two pages moves the rest, so one may be read twice.
    const kept = new Map<string, HappyAgentWorkspaceFileTreeEntry>();
    for (const entry of next) {
        const before = held.get(entry.path);
        const same =
            before !== undefined &&
            before.kind === entry.kind &&
            before.size === entry.size &&
            before.modified === entry.modified;
        kept.set(entry.path, same ? before : entry);
    }
    const entries = [...kept.values()];
    return entries.length === previous.length &&
        entries.every((entry, index) => entry === previous[index])
        ? previous
        : entries;
}

const rowsByEntries = new WeakMap<
    readonly HappyAgentWorkspaceFileTreeEntry[],
    readonly HappyAgentTaskContextRow[]
>();
const rowByEntry = new WeakMap<HappyAgentWorkspaceFileTreeEntry, HappyAgentTaskContextRow>();
const NO_ROWS: readonly HappyAgentTaskContextRow[] = [];

function rowOf(entry: HappyAgentWorkspaceFileTreeEntry): HappyAgentTaskContextRow {
    const held = rowByEntry.get(entry);
    if (held) return held;
    const fields = {
        id: entry.path,
        name: entry.name,
        updatedAt: entry.modified ?? null,
        deletedAt: null,
    };
    const row: HappyAgentTaskContextRow = {
        kind: "item",
        id: entry.path,
        item:
            entry.kind === "directory"
                ? { ...fields, kind: "folder", role: null }
                : {
                      ...fields,
                      kind: "file",
                      size: entry.size ?? null,
                      mediaType: happyAgentFileMediaType(entry.name),
                  },
    };
    rowByEntry.set(entry, row);
    return row;
}

/** A folder's rows in a vault's order, the same list for the same entries. */
function rowsOf(
    entries: readonly HappyAgentWorkspaceFileTreeEntry[],
): readonly HappyAgentTaskContextRow[] {
    const held = rowsByEntries.get(entries);
    if (held) return held;
    const rows = entries
        .map(rowOf)
        .sort((left, right) =>
            left.kind === "item" && right.kind === "item"
                ? vaultItemCompare(left.item, right.item)
                : 0,
        );
    rowsByEntries.set(entries, rows);
    return rows;
}

function crumbsOf(folder: string): readonly HappyAgentTaskContextCrumb[] {
    const crumbs: HappyAgentTaskContextCrumb[] = [{ id: null, name: "" }];
    let path = HAPPY_AGENT_TASK_CONTEXT_PATH;
    for (const name of folder.slice(path.length).split("/").filter(Boolean)) {
        path += `/${name}`;
        crumbs.push({ id: path, name });
    }
    return crumbs;
}

/** What is shown of the folder the reader is in, the previous snapshot while nothing of it changed. */
export function taskContextProject(
    previous: HappyAgentTaskContextSnapshot | undefined,
    agentId: HappyAgentSessionId,
    browse: TaskContextBrowse,
    files: HappyAgentWorkspaceFiles | undefined,
): HappyAgentTaskContextSnapshot {
    const directory = files?.directories.get(browse.folder);
    // Nothing held and a read that failed is a failure; one that is being tried again still is.
    const status =
        directory?.error && directory.entries.length === 0
            ? "failed"
            : directory === undefined || (directory.loading && !directory.refreshing)
              ? "loading"
              : "ready";
    const rows = status === "ready" ? rowsOf(directory!.entries) : NO_ROWS;
    const stale = status === "ready" && directory!.error === true;
    const placeKey = `${agentId} ${String(browse.reveals)} ${browse.folder}`;
    if (
        previous !== undefined &&
        previous.placeKey === placeKey &&
        previous.status === status &&
        previous.rows === rows &&
        (previous.stale === true) === stale &&
        previous.selection === browse.selection
    )
        return previous;
    return {
        agentId,
        folder: browse.folder === HAPPY_AGENT_TASK_CONTEXT_PATH ? null : browse.folder,
        crumbs: previous?.placeKey === placeKey ? previous.crumbs : crumbsOf(browse.folder),
        status,
        ...(stale ? { stale: true as const } : {}),
        rows,
        ...(browse.selection === undefined ? {} : { selection: browse.selection }),
        placeKey,
    };
}
