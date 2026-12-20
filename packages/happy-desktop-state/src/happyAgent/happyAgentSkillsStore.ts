import {
    HappyAgentApiError,
    type GlobalSkill,
    type GlobalSkillFile,
    type HappyAgentClient,
} from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/**
 * Where a skill comes from. A skill's path is `<pack>/<skill>` and the server
 * reserves the packs `system`, `team` and `personal` for its own skills, the
 * team's and the reader's; every other pack is a plugin's, a custom plugin's
 * or a vault's.
 */
export type HappyAgentSkillScope = "system" | "team" | "personal" | "other";

/** One skill agents see, as Settings › Skills lists it. */
export interface HappyAgentSkill {
    readonly id: string;
    /** `<pack>/<skill>`: the folder agents read it at under `/skills`. */
    readonly path: string;
    /** The pack it is in, the path's first segment: its folder under `/skills`. */
    readonly pack: string;
    readonly name: string;
    readonly description: string;
    readonly scope: HappyAgentSkillScope;
    /** Why agents cannot use it; absent on a skill that is ready. */
    readonly problem?: string;
    /** The installed plugin it came with, by name. */
    readonly pluginName?: string;
}

/** One file of the open skill. */
export interface HappyAgentSkillFile {
    /** Relative to the skill's folder: `SKILL.md`, `references/checklist.md`. */
    readonly path: string;
    readonly size: number;
    /** `SKILL.md`, the skill itself; every other file is auxiliary. */
    readonly main: boolean;
}

export type HappyAgentSkillFiles =
    | { readonly kind: "reading" }
    | { readonly kind: "ready"; readonly files: readonly HappyAgentSkillFile[] }
    | { readonly kind: "failed"; readonly message: string };

/** What the open file holds, once read. */
export type HappyAgentSkillFileContent =
    | { readonly kind: "reading" }
    | { readonly kind: "text"; readonly text: string }
    /** Bytes that are not text, of which only the size is shown. */
    | { readonly kind: "binary" }
    | { readonly kind: "failed"; readonly message: string };

/** The skill whose files are open, and the one file being read. */
export interface HappyAgentSkillOpen {
    readonly skillId: string;
    readonly files: HappyAgentSkillFiles;
    /** The file shown, `SKILL.md` until another is opened. */
    readonly filePath: string;
    readonly content: HappyAgentSkillFileContent;
}

export interface HappyAgentSkillsSnapshot {
    /**
     * Whether this server serves skills: `reading` until the first answer,
     * `unsupported` once it said it has no `/v0/skills`.
     */
    readonly support: "reading" | "supported" | "unsupported";
    /** Every skill agents see, ready or not, by path. */
    readonly skills: readonly HappyAgentSkill[];
    /** Why the last read failed; the skills read before stay. */
    readonly error?: string;
    readonly open?: HappyAgentSkillOpen;
}

/** Settings › Skills: the skills agents see and their files, read-only and live while watched. */
export interface HappyAgentSkillsStore {
    get(): HappyAgentSkillsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens a skill's files, showing its `SKILL.md`. */
    skillOpen(skillId: string): void;
    skillClose(): void;
    /** Shows one of the open skill's files. */
    fileOpen(path: string): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentSkillsStoreDeps {
    readonly client: Pick<
        HappyAgentClient,
        "listGlobalSkills" | "listGlobalSkillFiles" | "readGlobalSkillFile"
    >;
    readonly sync: HappyAgentSync;
}

/** The main file of every skill. */
export const HAPPY_AGENT_SKILL_MAIN_FILE = "SKILL.md";

const INITIAL: HappyAgentSkillsSnapshot = { support: "reading", skills: [] };
/** How long a failed read waits before it is tried again while the page is watched. */
const SKILLS_RETRY_MS = 4_000;
const SKILLS_PAGE_SIZE = 100;
/** How many times a catalog that changed under its own pagination is read again from the start. */
const SKILLS_RESTART_LIMIT = 3;
const SKILL_EVENTS = ["skills.updated"] as const;

/**
 * Settings › Skills.
 *
 * Live while watched, as the global skills store is: the connection's
 * bootstrap, reconciles and `skills.updated` are delivery hints, each answered
 * by authoritative reads of the catalog and, while a skill is open, of its
 * files and the file shown. A server without `/v0/skills` is `unsupported`
 * until the connection changes; any other failure keeps what was read and
 * tries again.
 */
export function happyAgentSkillsStoreCreate(
    deps: HappyAgentSkillsStoreDeps,
): HappyAgentSkillsStore {
    const store = createStore<HappyAgentSkillsSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let disposed = false;
    let follower: AbortController | undefined;
    let listController: AbortController | undefined;
    /** A hint arrived while a read was out, so the read may predate what it hinted at. */
    let listAgain = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** The open skill's reads, replaced whenever another skill or file is opened. */
    let filesController: AbortController | undefined;
    let contentController: AbortController | undefined;

    const watched = (): boolean => !disposed && listeners.size > 0;

    const retryCancel = (): void => {
        if (retry === undefined) return;
        clearTimeout(retry);
        retry = undefined;
    };

    const retrySchedule = (): void => {
        if (!watched() || retry !== undefined) return;
        retry = setTimeout(() => {
            retry = undefined;
            reconcile();
        }, SKILLS_RETRY_MS);
    };

    const patch = (next: Partial<HappyAgentSkillsSnapshot>): void => {
        const current = store.getState();
        const merged = { ...current, ...next };
        if (deepEqual(current, merged)) return;
        store.setState(merged, true);
    };

    const openPatch = (skillId: string, next: Partial<HappyAgentSkillOpen>): void => {
        const open = store.getState().open;
        if (open?.skillId !== skillId) return;
        const merged = { ...open, ...next };
        if (deepEqual(open, merged)) return;
        store.setState({ ...store.getState(), open: merged }, true);
    };

    const listRead = async (signal: AbortSignal): Promise<readonly GlobalSkill[]> => {
        for (let attempt = 0; ; attempt += 1) {
            const skills: GlobalSkill[] = [];
            let cursor: string | undefined;
            try {
                do {
                    const page = await deps.client.listGlobalSkills(
                        {
                            limit: SKILLS_PAGE_SIZE,
                            ...(cursor === undefined ? {} : { pageCursor: cursor }),
                        },
                        { signal },
                    );
                    skills.push(...page.skills);
                    const next = page.nextPageCursor ?? undefined;
                    if (next !== undefined && next === cursor)
                        throw new Error("Happy Agent returned a repeating skills cursor.");
                    cursor = next;
                } while (cursor !== undefined);
                return skills;
            } catch (error) {
                // The catalog changed between two pages; the only coherent
                // answer is a fresh read from its first page.
                if (
                    error instanceof HappyAgentApiError &&
                    error.status === 409 &&
                    attempt < SKILLS_RESTART_LIMIT
                )
                    continue;
                throw error;
            }
        }
    };

    const listFinish = (): void => {
        listController = undefined;
        if (!listAgain) return;
        listAgain = false;
        listLoad();
    };

    /** Reads the catalog once, or once more after the read already out. */
    const listLoad = (): void => {
        if (!watched()) return;
        if (listController !== undefined) {
            listAgain = true;
            return;
        }
        retryCancel();
        const controller = new AbortController();
        listController = controller;
        void listRead(controller.signal).then(
            (read) => {
                if (disposed || listController !== controller) return;
                const skills = read.map(skillProject).sort((a, b) => a.path.localeCompare(b.path));
                const current = store.getState();
                const open = current.open;
                // A skill removed while open closes; its page has nothing left to show.
                const kept = open !== undefined && skills.some((s) => s.id === open.skillId);
                if (open !== undefined && !kept) openStop();
                const next: HappyAgentSkillsSnapshot = {
                    support: "supported",
                    // Unchanged skills keep their identity, so their rows do too.
                    skills: deepEqual(current.skills, skills) ? current.skills : skills,
                    ...(kept ? { open } : {}),
                };
                if (!deepEqual(current, next)) store.setState(next, true);
                listFinish();
            },
            (error: unknown) => {
                if (disposed || listController !== controller || controller.signal.aborted) return;
                // A server without the catalog offers no skills, and says nothing about it.
                if (
                    error instanceof HappyAgentApiError &&
                    (error.status === 404 || error.status === 501)
                ) {
                    openStop();
                    store.setState({ support: "unsupported", skills: [] }, true);
                    listFinish();
                    return;
                }
                patch({ error: happyAgentUserError(error).message });
                listFinish();
                if (listController === undefined) retrySchedule();
            },
        );
    };

    const filesRead = async (
        skillId: string,
        signal: AbortSignal,
    ): Promise<readonly HappyAgentSkillFile[]> => {
        const files: GlobalSkillFile[] = [];
        let cursor: string | undefined;
        do {
            const page = await deps.client.listGlobalSkillFiles(
                skillId,
                {
                    limit: SKILLS_PAGE_SIZE,
                    ...(cursor === undefined ? {} : { pageCursor: cursor }),
                },
                { signal },
            );
            files.push(...page.files);
            const next = page.nextPageCursor ?? undefined;
            if (next !== undefined && next === cursor)
                throw new Error("Happy Agent returned a repeating skill files cursor.");
            cursor = next;
        } while (cursor !== undefined);
        return filesProject(files);
    };

    /**
     * Reads the open skill's files. A read that fails keeps the files already
     * shown; a first read that fails says why.
     */
    const filesLoad = (skillId: string): void => {
        filesController?.abort();
        const controller = new AbortController();
        filesController = controller;
        void filesRead(skillId, controller.signal).then(
            (files) => {
                if (disposed || filesController !== controller) return;
                filesController = undefined;
                const open = store.getState().open;
                if (open?.skillId !== skillId) return;
                // A file that is gone gives way to the skill's own.
                const shown = files.some((file) => file.path === open.filePath)
                    ? open.filePath
                    : HAPPY_AGENT_SKILL_MAIN_FILE;
                openPatch(skillId, { files: { kind: "ready", files } });
                if (shown !== open.filePath) contentShow(skillId, shown);
            },
            (error: unknown) => {
                if (disposed || filesController !== controller || controller.signal.aborted) return;
                filesController = undefined;
                const open = store.getState().open;
                if (open?.skillId !== skillId || open.files.kind === "ready") return;
                openPatch(skillId, {
                    files: { kind: "failed", message: happyAgentUserError(error).message },
                });
            },
        );
    };

    /** Reads the file shown. A read that fails keeps what it already showed. */
    const contentLoad = (skillId: string, path: string): void => {
        contentController?.abort();
        const controller = new AbortController();
        contentController = controller;
        void deps.client.readGlobalSkillFile(skillId, path, { signal: controller.signal }).then(
            (binary) => {
                if (disposed || contentController !== controller) return;
                contentController = undefined;
                const open = store.getState().open;
                if (open?.skillId !== skillId || open.filePath !== path) return;
                openPatch(skillId, { content: contentOf(binary.data) });
            },
            (error: unknown) => {
                if (disposed || contentController !== controller || controller.signal.aborted)
                    return;
                contentController = undefined;
                const open = store.getState().open;
                if (open?.skillId !== skillId || open.filePath !== path) return;
                if (open.content.kind !== "reading" && open.content.kind !== "failed") return;
                openPatch(skillId, {
                    content: { kind: "failed", message: happyAgentUserError(error).message },
                });
            },
        );
    };

    const contentShow = (skillId: string, path: string): void => {
        openPatch(skillId, { filePath: path, content: { kind: "reading" } });
        if (watched()) contentLoad(skillId, path);
    };

    const openStop = (): void => {
        filesController?.abort();
        filesController = undefined;
        contentController?.abort();
        contentController = undefined;
    };

    /** Every authoritative read the page shows, after a hint or a retry. */
    const reconcile = (): void => {
        if (!watched()) return;
        listLoad();
        const open = store.getState().open;
        if (open === undefined) return;
        filesLoad(open.skillId);
        contentLoad(open.skillId, open.filePath);
    };

    const follow = (): void => {
        if (!watched() || follower !== undefined) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: SKILL_EVENTS,
            })) {
                if (input.kind === "error") continue;
                // Every new connection may be a different server, which may
                // serve a catalog the last one did not.
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    input.update.kind === "event" ||
                    input.update.kind === "connected"
                )
                    reconcile();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        retryCancel();
        listController?.abort();
        listController = undefined;
        listAgain = false;
        openStop();
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) follow();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        skillOpen(skillId) {
            if (disposed) return;
            const current = store.getState();
            if (current.open?.skillId === skillId) return;
            openStop();
            store.setState(
                {
                    ...current,
                    open: {
                        skillId,
                        files: { kind: "reading" },
                        filePath: HAPPY_AGENT_SKILL_MAIN_FILE,
                        content: { kind: "reading" },
                    },
                },
                true,
            );
            if (!watched()) return;
            filesLoad(skillId);
            contentLoad(skillId, HAPPY_AGENT_SKILL_MAIN_FILE);
        },
        skillClose() {
            if (disposed) return;
            const { open, ...rest } = store.getState();
            if (open === undefined) return;
            openStop();
            store.setState(rest, true);
        },
        fileOpen(path) {
            if (disposed) return;
            const open = store.getState().open;
            if (open === undefined || open.filePath === path) return;
            contentShow(open.skillId, path);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}

const SKILLS_UNSUPPORTED: HappyAgentSkillsSnapshot = { support: "unsupported", skills: [] };

/** A store for a host without skills: never supported, never read. */
export const happyAgentSkillsStoreNone: HappyAgentSkillsStore = {
    get: () => SKILLS_UNSUPPORTED,
    subscribe: () => () => undefined,
    skillOpen: () => undefined,
    skillClose: () => undefined,
    fileOpen: () => undefined,
    [Symbol.dispose]: () => undefined,
};

function skillProject(skill: GlobalSkill): HappyAgentSkill {
    const pack = skill.path.slice(0, Math.max(0, skill.path.indexOf("/")));
    const problem =
        skill.status === "ready"
            ? undefined
            : (skill.error ??
              (skill.status === "unreadable"
                  ? t().desktop.skills.unreadable
                  : t().desktop.skills.invalid));
    return {
        id: skill.id,
        path: skill.path,
        pack,
        name: skill.name,
        description: skill.description,
        scope: scopeOf(pack),
        ...(problem === undefined ? {} : { problem }),
        ...(skill.plugin ? { pluginName: skill.plugin.name } : {}),
    };
}

/**
 * The scope a skill's pack names: its path's first segment is the pack, and
 * the server keeps `system`, `team` and `personal` for those scopes alone.
 */
function scopeOf(pack: string): HappyAgentSkillScope {
    switch (pack) {
        case "system":
        case "team":
        case "personal":
            return pack;
        default:
            return "other";
    }
}

/** The skill's own file first, then the auxiliary ones by path. */
function filesProject(files: readonly GlobalSkillFile[]): readonly HappyAgentSkillFile[] {
    return files
        .map((file) => ({
            path: file.path,
            size: file.size,
            main: file.path === HAPPY_AGENT_SKILL_MAIN_FILE,
        }))
        .sort((a, b) => (a.main === b.main ? a.path.localeCompare(b.path) : a.main ? -1 : 1));
}

/**
 * Text or not. The server sends every file as bytes without a type, so this is
 * the boundary where what they are is decided: valid UTF-8 without a NUL is
 * text, anything else is shown by its size alone.
 */
function contentOf(data: ArrayBuffer): HappyAgentSkillFileContent {
    const bytes = new Uint8Array(data);
    if (bytes.includes(0)) return { kind: "binary" };
    try {
        return { kind: "text", text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
    } catch {
        return { kind: "binary" };
    }
}
