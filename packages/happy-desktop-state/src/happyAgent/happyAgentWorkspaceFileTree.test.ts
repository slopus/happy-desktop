import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    happyAgentCloudFileTreeRead,
    happyAgentWorkspaceFileTreeRead,
    type HappyAgentWorkspaceClient,
    type HappyAgentWorkspaceFilesChanged,
} from "./happyAgentClient.js";
import type {
    HappyAgentCompute,
    HappyAgentGroupId,
    HappyAgentSessionId,
    HappyAgentWorkspaceFileTreeEntry,
    HappyAgentWorkspaceFileTreeRead,
    HappyAgentWorkspaceFilesUnavailable,
} from "./happyAgentTypes.js";
import type {
    HappyAgentViewPreferencesDocument,
    HappyAgentViewPreferencesPersistence,
} from "./happyAgentViewPreferences.js";
import {
    happyAgentTaskFileDisplayPath,
    happyAgentWorkspaceStoreCreate,
} from "./happyAgentWorkspaceStore.js";

const GROUP = "prj_hackathon" as HappyAgentGroupId;
const OTHER = "prj_elsewhere" as HappyAgentGroupId;

/**
 * A checkout on disk that the test edits, read through the one transport call
 * the all-files tree uses. Each read can be held so a disk change can land
 * while it is in flight.
 */
function checkout() {
    const directories = new Map<string, HappyAgentWorkspaceFileTreeEntry[]>([["", []]]);
    const reads: string[] = [];
    const failing = new Set<string>();
    let unavailable: HappyAgentWorkspaceFilesUnavailable | undefined;
    let held: Array<() => void> | undefined;
    let changed: ((change: HappyAgentWorkspaceFilesChanged) => void) | undefined;
    let runnersChanged: (() => void) | undefined;
    const gone = new Set<string>();
    const entry = (
        path: string,
        kind: "file" | "directory",
        modified?: number,
    ): HappyAgentWorkspaceFileTreeEntry => ({
        kind,
        name: path.slice(path.lastIndexOf("/") + 1),
        path,
        ...(modified === undefined ? {} : { modified, size: 1 }),
    });
    return {
        reads,
        failing,
        /** What the server answers for every directory, until it is cleared. */
        unavailableSet(reason: HappyAgentWorkspaceFilesUnavailable | undefined): void {
            unavailable = reason;
        },
        add(path: string, kind: "file" | "directory" = "file", modified?: number): void {
            const slash = path.lastIndexOf("/");
            const parent = slash < 0 ? "" : path.slice(0, slash);
            directories.get(parent)!.push(entry(path, kind, modified));
            if (kind === "directory") directories.set(path, []);
        },
        /** Writes a file again, or takes a file or folder away with all it held. */
        change(path: string, modified: number | undefined): void {
            const siblings = directories.get(path.slice(0, path.lastIndexOf("/")))!;
            const at = siblings.findIndex((held) => held.path === path);
            if (modified !== undefined) {
                siblings[at] = entry(path, siblings[at]!.kind, modified);
                return;
            }
            siblings.splice(at, 1);
            for (const held of [...directories.keys()])
                if (held === path || held.startsWith(`${path}/`)) {
                    directories.delete(held);
                    gone.add(held);
                }
        },
        hold(): void {
            held = [];
        },
        release(): void {
            const pending = held ?? [];
            held = undefined;
            for (const resume of pending) resume();
        },
        emit(paths: readonly string[] | null): void {
            changed?.({ groupId: GROUP, paths });
        },
        /** A runner somewhere changed, naming no agent. */
        runnersEmit(): void {
            runnersChanged?.();
        },
        runnersSubscribe(listener: () => void): () => void {
            runnersChanged = listener;
            return () => {
                runnersChanged = undefined;
            };
        },
        async read(path: string): Promise<HappyAgentWorkspaceFileTreeRead> {
            reads.push(path);
            // What the folder held when the read reached it, not when it returned.
            const entries = [...(directories.get(path) ?? [])];
            if (held) await new Promise<void>((resume) => held!.push(resume));
            if (failing.has(path)) throw new Error(`cannot read ${path}`);
            if (unavailable !== undefined) return { kind: "unavailable", reason: unavailable };
            if (gone.has(path)) return { kind: "gone" };
            return { kind: "page", page: { entries } };
        },
        subscribe(listener: (change: HappyAgentWorkspaceFilesChanged) => void): () => void {
            changed = listener;
            return () => {
                changed = undefined;
            };
        },
    };
}

/**
 * Every collaborator the tree does not exercise answers inertly: a method
 * returns nothing and a store holds nothing, so the workspace store runs its
 * real file-tree code against a client that only knows about the checkout.
 */
function inert(): unknown {
    return new Proxy(() => undefined, {
        get: (_target, property) =>
            property === "then"
                ? undefined
                : property === Symbol.iterator
                  ? function* () {}
                  : inert(),
        apply: () => undefined,
    });
}

/** The window's storage, which outlives every store that reads and writes it. */
function storage(): HappyAgentViewPreferencesPersistence {
    let document: HappyAgentViewPreferencesDocument | undefined;
    return {
        read: () => document,
        write: (next) => {
            document = next;
        },
    };
}

/**
 * The open conversation's chat, holding only where its tools run. The test
 * moves its compute the way the server would.
 */
function cloudChat(initial: HappyAgentCompute) {
    let compute = initial;
    const listeners = new Set<() => void>();
    let snapshot: unknown;
    const publish = (sessionId: HappyAgentSessionId): void => {
        snapshot = new Proxy(
            { sessionId, compute, ready: false, slashCommands: [] } as Record<PropertyKey, unknown>,
            {
                get: (target, property) => (property in target ? target[property] : inert()),
            },
        );
    };
    return {
        computeUpdate(next: HappyAgentCompute): void {
            compute = next;
            publish((snapshot as { sessionId: HappyAgentSessionId }).sessionId);
            for (const listener of listeners) listener();
        },
        acquire(sessionId: HappyAgentSessionId): Promise<unknown> {
            publish(sessionId);
            const chatStore = new Proxy(
                {
                    get: () => snapshot,
                    subscribe: (listener: () => void) => {
                        listeners.add(listener);
                        return () => listeners.delete(listener);
                    },
                } as Record<PropertyKey, unknown>,
                { get: (target, property) => (property in target ? target[property] : inert()) },
            );
            return Promise.resolve({ store: chatStore, [Symbol.dispose]: () => undefined });
        },
    };
}

function store(
    disk: ReturnType<typeof checkout>,
    viewPreferences: HappyAgentViewPreferencesPersistence = storage(),
    chat?: ReturnType<typeof cloudChat>,
    task?: HappyAgentSessionId,
) {
    const loading = { type: "loading" } as const;
    const list = new Proxy(
        {
            projects: loading,
            bots: [],
            tasks:
                task === undefined
                    ? []
                    : [
                          {
                              id: GROUP,
                              workspaceId: GROUP,
                              conversation: { id: task },
                              subtasks: [],
                              layout: null,
                          },
                      ],
            botsCreating: [],
            archivedSessions: [],
            revision: 0,
        } as Record<PropertyKey, unknown>,
        { get: (target, property) => (property in target ? target[property] : inert()) },
    );
    const client = new Proxy(
        {
            happyCloud: task !== undefined,
            models: {
                get: () => loading,
                load: () => new Promise(() => undefined),
                subscribe: () => () => undefined,
            },
            sessionList: () =>
                new Proxy(
                    { get: () => list, subscribe: () => () => undefined },
                    {
                        get: (target, property) =>
                            property in target ? target[property as keyof typeof target] : inert(),
                    },
                ),
            chat: (sessionId: HappyAgentSessionId) =>
                chat ? chat.acquire(sessionId) : new Promise(() => undefined),
            openInTargetsRead: () => new Promise(() => undefined),
            globalSkills: () => ({
                get: () => ({ skills: [] }),
                subscribe: () => () => undefined,
            }),
            workspaceFileRead: async (
                _group: HappyAgentGroupId,
                path: string,
                _signal: AbortSignal | undefined,
                agentId?: HappyAgentSessionId,
            ) => ({
                path,
                content: agentId,
                hash: "abc",
            }),
            workspaceFileTreeRead: (
                _group: HappyAgentGroupId,
                path: string,
                _cursor?: string,
                agentId?: HappyAgentSessionId,
            ) => {
                if (task && path.startsWith("/context")) expect(agentId).toBe(task);
                return disk.read(path);
            },
            workspaceFilesSubscribe: (
                listener: (change: HappyAgentWorkspaceFilesChanged) => void,
            ) => disk.subscribe(listener),
            computeRunnersSubscribe: (listener: () => void) => disk.runnersSubscribe(listener),
        } as Record<PropertyKey, unknown>,
        { get: (target, property) => (property in target ? target[property] : inert()) },
    ) as unknown as HappyAgentWorkspaceClient;
    const workspace = happyAgentWorkspaceStoreCreate(client, { viewPreferences });
    const unsubscribe = workspace.subscribe(() => undefined);
    return {
        workspace,
        unsubscribe,
        names(path = ""): string[] | undefined {
            return workspace
                .get()
                .workspaceFiles?.directories.get(path)
                ?.entries.map((entry) => entry.path);
        },
    };
}

async function settle(): Promise<void> {
    for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
}

describe("All files follows the checkout on disk", () => {
    it("lists files an agent creates after the tree was first opened empty", async () => {
        // A project made a moment ago in a fresh folder: nothing in it yet.
        const disk = checkout();
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(names()).toEqual([]);
        expect(workspace.get().workspaceFilesLoading).toBe(false);

        disk.add("README.md");
        disk.add("src", "directory");
        disk.emit(["README.md", "src"]);
        // The rows already shown stay on screen while the listing is re-read.
        expect(workspace.get().workspaceFilesLoading).toBe(false);
        await settle();

        expect(names()).toEqual(["README.md", "src"]);
        expect(workspace.get().workspaceFilesLoading).toBe(false);
        unsubscribe();
    });

    it("re-reads only the opened directory that holds the change", async () => {
        const disk = checkout();
        disk.add("src", "directory");
        disk.add("docs", "directory");
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        workspace.fileTreeExpandedUpdate("src", true);
        await settle();
        expect(names("src")).toEqual([]);
        disk.reads.length = 0;

        disk.add("src/index.ts");
        disk.emit(["src/index.ts"]);
        await settle();

        expect(names("src")).toEqual(["src/index.ts"]);
        // `docs` was never opened, so nothing reads it; the root did not change.
        expect(disk.reads).toEqual(["src"]);
        unsubscribe();
    });

    it("reads again when the disk changes while a read is in flight", async () => {
        const disk = checkout();
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();

        disk.hold();
        disk.add("a.txt");
        disk.emit(["a.txt"]);
        await settle();
        // The first refresh is now in flight, and has already read the folder.
        disk.add("b.txt");
        disk.emit(["b.txt"]);
        disk.release();
        await settle();

        expect(names()).toEqual(["a.txt", "b.txt"]);
        unsubscribe();
    });

    it("re-reads everything listed when the change names no paths", async () => {
        const disk = checkout();
        disk.add("src", "directory");
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        workspace.fileTreeExpandedUpdate("src", true);
        await settle();

        disk.add("top.md");
        disk.add("src/deep.ts");
        disk.emit(null);
        await settle();

        expect(names()).toEqual(["src", "top.md"]);
        expect(names("src")).toEqual(["src/deep.ts"]);
        unsubscribe();
    });
});

describe("All files reads the folders it shows open", () => {
    function nested() {
        const disk = checkout();
        disk.add("src", "directory");
        disk.add("src/lib", "directory");
        disk.add("src/lib/index.ts");
        return disk;
    }

    async function leaveOpen(workspace: ReturnType<typeof store>["workspace"]): Promise<void> {
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        workspace.fileTreeExpandedUpdate("src", true);
        await settle();
        workspace.fileTreeExpandedUpdate("src/lib", true);
        await settle();
    }

    it("lists the folders a reload left open without waiting for a hover", async () => {
        const disk = nested();
        const preferences = storage();
        const before = store(disk, preferences);
        await leaveOpen(before.workspace);
        before.unsubscribe();

        const { workspace, names, unsubscribe } = store(disk, preferences);
        workspace.groupOpen(GROUP);
        workspace.panel.filesSelect();
        await settle();

        expect(names("src")).toEqual(["src/lib"]);
        expect(names("src/lib")).toEqual(["src/lib/index.ts"]);
        unsubscribe();
    });

    it("lists them again after the reader visits another checkout and comes back", async () => {
        const disk = nested();
        const { workspace, names, unsubscribe } = store(disk);
        await leaveOpen(workspace);

        workspace.groupOpen(OTHER);
        workspace.fileScopeUpdate(OTHER, "all");
        await settle();
        expect(names("src")).toBeUndefined();
        workspace.groupOpen(GROUP);
        workspace.panel.filesSelect();
        await settle();

        expect(names("src")).toEqual(["src/lib"]);
        expect(names("src/lib")).toEqual(["src/lib/index.ts"]);
        unsubscribe();
    });

    it("lists a folder that appeared while the reader was in another checkout", async () => {
        const disk = checkout();
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        // Opened while the panel showed only the changes, so nothing read it.
        workspace.fileTreeExpandedUpdate("gen", true);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();

        // Away on a checkout showing its changes, this listing still follows
        // the disk, but its open folders are not the ones on screen.
        workspace.groupOpen(OTHER);
        disk.add("gen", "directory");
        disk.add("gen/out.js");
        disk.emit(["gen"]);
        await settle();
        expect(names()).toEqual(["gen"]);
        expect(names("gen")).toBeUndefined();

        workspace.conversationOpen("ses_back" as HappyAgentSessionId, GROUP);
        workspace.panel.filesSelect();
        await settle();

        expect(names("gen")).toEqual(["gen/out.js"]);
        unsubscribe();
    });

    it("lists a folder left open once it appears on disk", async () => {
        const disk = checkout();
        const { workspace, names, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        // Opened while the panel showed only the changes, so nothing read it.
        workspace.fileTreeExpandedUpdate("gen", true);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(names("gen")).toBeUndefined();

        disk.add("gen", "directory");
        disk.add("gen/out.js");
        disk.emit(["gen"]);
        await settle();

        expect(names("gen")).toEqual(["gen/out.js"]);
        unsubscribe();
    });

    it("leaves a folder that failed to read for the reader to retry", async () => {
        const disk = nested();
        const preferences = storage();
        const before = store(disk, preferences);
        await leaveOpen(before.workspace);
        before.unsubscribe();
        disk.failing.add("src");
        disk.reads.length = 0;

        const { workspace, unsubscribe } = store(disk, preferences);
        workspace.groupOpen(GROUP);
        workspace.panel.filesSelect();
        await settle();
        disk.add("top.md");
        disk.emit(["top.md"]);
        await settle();

        expect(workspace.get().workspaceFiles?.directories.get("src")?.error).toBe(true);
        expect(disk.reads).toEqual(["", "src", ""]);
        unsubscribe();
    });
});

describe("All files on a Happy Cloud conversation follows its compute", () => {
    const SESSION = "ses_cloud" as HappyAgentSessionId;
    const COMPUTER: HappyAgentCompute = { kind: "computer", computerId: "node_1", online: true };

    it("binds a context reference to the addressed agent and blocks editing even outside a layout tab", async () => {
        const { workspace, unsubscribe } = store(
            checkout(),
            storage(),
            cloudChat({ kind: "none" }),
            SESSION,
        );
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileReferenceOpen(GROUP, "/context/output.html", "document");
        await settle();
        const tab = workspace.get().fileTabs[0]!;
        expect(tab).toMatchObject({
            taskContext: true,
            kind: "file",
            document: { type: "ready", value: { content: SESSION } },
        });
        workspace.fileDraftUpdate(tab.id, "modified");
        expect(workspace.get().fileTabs[0]?.draft).toBeUndefined();
        unsubscribe();
    });

    it("only labels the task mount, preserving nested names and other paths", () => {
        expect(happyAgentTaskFileDisplayPath("/context")).toBe("Task files");
        expect(happyAgentTaskFileDisplayPath("/context/context/context.md")).toBe(
            "Task files/context/context.md",
        );
        expect(happyAgentTaskFileDisplayPath("/contextual/report.pdf")).toBe(
            "/contextual/report.pdf",
        );
        expect(happyAgentTaskFileDisplayPath("context/report.pdf")).toBe("context/report.pdf");
    });

    it("keeps the task context browsable while its computer joins and leaves", async () => {
        const disk = checkout();
        disk.add("src", "directory");
        disk.add("/context", "directory");
        disk.add("/context/report one.pdf");
        const chat = cloudChat({ kind: "none" });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat, SESSION);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.panel.activitySelect("context");
        await settle();
        expect(names("/context")).toEqual(["/context/report one.pdf"]);
        expect(names()).toBeUndefined();
        expect(disk.reads).toEqual(["/context"]);
        chat.computeUpdate(COMPUTER);
        workspace.panel.filesSelect();
        await settle();
        expect(names()).toEqual(["src"]);
        workspace.panel.activitySelect("context");
        chat.computeUpdate({ kind: "none" });
        await settle();
        expect(names()).toBeUndefined();
        expect(names("/context")).toEqual(["/context/report one.pdf"]);
        unsubscribe();
    });

    it("says no compute is attached, without asking the server", async () => {
        const disk = checkout();
        const chat = cloudChat({ kind: "none" });
        const { workspace, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();

        const files = workspace.get().workspaceFiles;
        expect(files?.unavailable).toBe("noCompute");
        expect(files?.directories.get("")).toBeUndefined();
        expect(workspace.get().workspaceFilesLoading).toBe(false);
        expect(disk.reads).toEqual([]);
        unsubscribe();
    });

    it("lists the root and the folders left open once compute attaches", async () => {
        const disk = checkout();
        disk.add("src", "directory");
        disk.add("src/index.ts");
        const chat = cloudChat({ kind: "none" });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileTreeExpandedUpdate("src", true);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(disk.reads).toEqual([]);

        // Attached, but its machine has not come up yet.
        chat.computeUpdate({ ...COMPUTER, online: false });
        await settle();
        expect(workspace.get().workspaceFiles?.unavailable).toBeUndefined();
        expect(names()).toEqual(["src"]);
        expect(names("src")).toEqual(["src/index.ts"]);
        unsubscribe();
    });

    it("reads again when compute comes online after the server said it had none", async () => {
        const disk = checkout();
        disk.add("README.md");
        disk.unavailableSet("noCompute");
        // The chat arrives saying nothing yet, so the server is asked.
        const chat = cloudChat({ ...COMPUTER, online: false });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(workspace.get().workspaceFiles?.unavailable).toBe("noCompute");
        expect(workspace.get().workspaceFiles?.directories.get("")).toBeUndefined();

        disk.unavailableSet(undefined);
        chat.computeUpdate(COMPUTER);
        await settle();

        expect(workspace.get().workspaceFiles?.unavailable).toBeUndefined();
        expect(names()).toEqual(["README.md"]);
        unsubscribe();
    });

    it("retries a root that failed while the machine was offline", async () => {
        const disk = checkout();
        disk.add("README.md");
        disk.failing.add("");
        const chat = cloudChat({ ...COMPUTER, online: false });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(workspace.get().workspaceFiles?.directories.get("")?.error).toBe(true);

        disk.failing.delete("");
        chat.computeUpdate(COMPUTER);
        await settle();

        expect(workspace.get().workspaceFiles?.directories.get("")?.error).toBeUndefined();
        expect(names()).toEqual(["README.md"]);
        unsubscribe();
    });

    it("stops listing when compute is taken away", async () => {
        const disk = checkout();
        disk.add("README.md");
        const chat = cloudChat(COMPUTER);
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(names()).toEqual(["README.md"]);

        chat.computeUpdate({ kind: "none" });
        await settle();

        expect(workspace.get().workspaceFiles?.unavailable).toBe("noCompute");
        expect(names()).toBeUndefined();
        unsubscribe();
    });

    it("says compute is offline, and asks again once it comes online", async () => {
        const disk = checkout();
        disk.add("README.md");
        disk.unavailableSet("computeOffline");
        const chat = cloudChat({ ...COMPUTER, online: false });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(workspace.get().workspaceFiles?.unavailable).toBe("computeOffline");
        expect(workspace.get().workspaceFiles?.directories.get("")).toBeUndefined();
        expect(workspace.get().workspaceFilesLoading).toBe(false);

        disk.unavailableSet(undefined);
        chat.computeUpdate(COMPUTER);
        await settle();

        expect(workspace.get().workspaceFiles?.unavailable).toBeUndefined();
        expect(names()).toEqual(["README.md"]);
        unsubscribe();
    });

    it("asks an offline machine again when a runner changes, and only then", async () => {
        const disk = checkout();
        disk.add("README.md");
        disk.unavailableSet("computeOffline");
        const chat = cloudChat({ ...COMPUTER, online: false });
        const { workspace, names, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(disk.reads).toEqual([""]);

        // Still offline: asked again, and still says so.
        disk.runnersEmit();
        await settle();
        expect(disk.reads).toEqual(["", ""]);
        expect(workspace.get().workspaceFiles?.unavailable).toBe("computeOffline");

        // The machine came up, but the agent's compute was not restated.
        disk.unavailableSet(undefined);
        disk.runnersEmit();
        await settle();
        expect(names()).toEqual(["README.md"]);

        // A listed tree has nothing to wait for.
        disk.runnersEmit();
        await settle();
        expect(disk.reads).toEqual(["", "", ""]);
        unsubscribe();
    });

    it("closes the conversation's browser pages while its compute is away, and opens them again", async () => {
        const disk = checkout();
        const chat = cloudChat(COMPUTER);
        const { workspace, unsubscribe } = store(disk, storage(), chat);
        workspace.conversationOpen(SESSION, GROUP);
        await settle();
        workspace.panel.browserLinkAdd("http://localhost:5173/");
        const page = () => workspace.panel.get().browserTabs[0];
        expect(page()).toMatchObject({ agentId: SESSION, reopenings: 0 });
        expect(page()).not.toHaveProperty("closed");

        chat.computeUpdate({ kind: "none" });
        await settle();
        expect(page()).toMatchObject({ closed: "computeDetached" });

        chat.computeUpdate(COMPUTER);
        await settle();
        expect(page()).toMatchObject({ url: "http://localhost:5173/", reopenings: 1 });
        expect(page()).not.toHaveProperty("closed");

        // Its computer went offline; coming back is only a runner change.
        chat.computeUpdate({ ...COMPUTER, online: false });
        await settle();
        expect(page()).toMatchObject({ closed: "computeOffline" });
        disk.runnersEmit();
        await settle();
        expect(page()).toMatchObject({ reopenings: 2 });
        expect(page()).not.toHaveProperty("closed");
        unsubscribe();
    });

    it("says a server without the route has no files, and does not ask it again", async () => {
        const disk = checkout();
        disk.unavailableSet("unsupported");
        const { workspace, unsubscribe } = store(disk);
        workspace.groupOpen(GROUP);
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(workspace.get().workspaceFiles?.unavailable).toBe("unsupported");
        expect(workspace.get().workspaceFilesLoading).toBe(false);

        workspace.fileScopeUpdate(GROUP, "changed");
        workspace.fileScopeUpdate(GROUP, "all");
        await settle();
        expect(disk.reads).toEqual([""]);
        unsubscribe();
    });
});

describe("Reading a checkout directory names why nothing can be listed", () => {
    const answering = (error: unknown) =>
        happyAgentWorkspaceFileTreeRead(
            {
                getFileTree: () => Promise.reject(error),
            } as unknown as Pick<HappyAgentClient, "getFileTree">,
            GROUP,
            "",
        );

    it("maps the server's no-compute answer, whatever its status", async () => {
        await expect(
            answering(
                new HappyAgentApiError(409, "No compute.", "no_compute", {
                    error: "No compute.",
                    code: "no_compute",
                }),
            ),
        ).resolves.toEqual({ kind: "unavailable", reason: "noCompute" });
    });

    it("maps an unreachable machine to offline compute", async () => {
        await expect(
            answering(
                new HappyAgentApiError(503, "Offline.", "runner_unavailable", {
                    error: "Offline.",
                    code: "runner_unavailable",
                }),
            ),
        ).resolves.toEqual({ kind: "unavailable", reason: "computeOffline" });
    });

    it("maps an unsupported route to a server without files", async () => {
        await expect(
            answering(
                new HappyAgentApiError(501, "Unsupported.", "unsupported", {
                    error: "Unsupported.",
                    code: "unsupported",
                }),
            ),
        ).resolves.toEqual({ kind: "unavailable", reason: "unsupported" });
    });

    it("keeps every other failure a failure", async () => {
        const failure = new HappyAgentApiError(500, "Broken.", "internal", null);
        await expect(answering(failure)).rejects.toBe(failure);
        const offline = new Error("socket closed");
        await expect(answering(offline)).rejects.toBe(offline);
    });
});

describe("A task's Context is browsed one folder at a time", () => {
    const TASK = "ses_cloud" as HappyAgentSessionId;
    afterEach(() => {
        vi.useRealTimers();
    });

    /** A task with its Context open, over `/context/a/b` with files at each level. */
    async function browse() {
        vi.useFakeTimers();
        const disk = checkout();
        disk.add("/context", "directory");
        disk.add("/context/note10.md", "file", 1);
        disk.add("/context/note9.md", "file", 1);
        disk.add("/context/a", "directory", 1);
        disk.add("/context/a/one.md", "file", 1);
        disk.add("/context/a/b", "directory", 1);
        disk.add("/context/a/b/deep.md", "file", 1);
        const opened = store(disk, storage(), cloudChat({ kind: "none" }), TASK);
        opened.workspace.conversationOpen(TASK, GROUP);
        await settle();
        opened.workspace.panel.activitySelect("context");
        await settle();
        const context = () => opened.workspace.get().taskContext!;
        return {
            ...opened,
            disk,
            context,
            rows: () => context().rows.map((row) => row.id),
            /** What agents did since is read by the next look at the folder. */
            async later(): Promise<void> {
                vi.advanceTimersByTime(5_000);
                await settle();
            },
        };
    }

    it("lists folders and then names as a vault does, and reads only the folder gone into", async () => {
        const { context, disk, rows, unsubscribe, workspace } = await browse();
        expect(context()).toMatchObject({ folder: null, status: "ready" });
        expect(rows()).toEqual(["/context/a", "/context/note9.md", "/context/note10.md"]);
        expect(disk.reads).toEqual(["/context"]);

        workspace.taskContextFolderOpen("/context/a");
        expect(context()).toMatchObject({ folder: "/context/a", status: "loading", rows: [] });
        await settle();
        workspace.taskContextFolderOpen("/context/a/b");
        await settle();
        expect(disk.reads).toEqual(["/context", "/context/a", "/context/a/b"]);
        expect(rows()).toEqual(["/context/a/b/deep.md"]);
        expect(context().crumbs).toEqual([
            { id: null, name: "" },
            { id: "/context/a", name: "a" },
            { id: "/context/a/b", name: "b" },
        ]);

        // Out again is at once what was there, read again behind it.
        workspace.taskContextFolderOpen(null);
        expect(context()).toMatchObject({ folder: null, status: "ready" });
        expect(rows()).toHaveLength(3);
        unsubscribe();
    });

    it("follows files added, written and deleted, leaving every other row as it was", async () => {
        const { context, disk, later, rows, unsubscribe, workspace } = await browse();
        const [folder, nine, ten] = context().rows;
        const before = context();
        await later();
        expect(context()).toBe(before);

        workspace.taskContextSelect("/context/note10.md");
        disk.add("/context/brief.md", "file", 2);
        disk.change("/context/note9.md", 7);
        await later();
        expect(rows()).toEqual([
            "/context/a",
            "/context/brief.md",
            "/context/note9.md",
            "/context/note10.md",
        ]);
        expect(context().rows[0]).toBe(folder);
        expect(context().rows[2]).not.toBe(nine);
        expect(context().rows[2]).toMatchObject({ item: { updatedAt: 7, size: 1 } });
        expect(context().rows[3]).toBe(ten);
        expect(context().selection).toEqual({ path: "/context/note10.md" });

        disk.change("/context/brief.md", undefined);
        await later();
        expect(rows()).toEqual(["/context/a", "/context/note9.md", "/context/note10.md"]);
        unsubscribe();
    });

    it("goes up to the nearest folder left when the one shown is deleted", async () => {
        const { context, disk, later, rows, unsubscribe, workspace } = await browse();
        workspace.taskContextFolderOpen("/context/a");
        await settle();
        workspace.taskContextFolderOpen("/context/a/b");
        await settle();

        const shown: (string | null)[] = [];
        const stop = workspace.subscribe(() => shown.push(context().folder));
        disk.change("/context/a", undefined);
        await later();
        stop();
        expect(context()).toMatchObject({ folder: null, status: "ready" });
        expect(rows()).toEqual(["/context/note9.md", "/context/note10.md"]);
        // Only ever up.
        expect(shown.filter((folder, index) => folder !== shown[index - 1])).toEqual([
            ...(shown[0] === "/context/a/b" ? ["/context/a/b"] : []),
            "/context/a",
            null,
        ]);
        unsubscribe();
    });

    it("keeps the folder and the reader's place over other sections, and stops reading there", async () => {
        const { context, disk, later, unsubscribe, workspace } = await browse();
        workspace.taskContextFolderOpen("/context/a");
        await settle();
        const place = { rowId: "/context/a/one.md", index: 1, offset: 12 };
        workspace.taskContextPlaceUpdate(context(), place);

        workspace.panel.activitySelect("threads");
        const reads = disk.reads.length;
        await later();
        expect(disk.reads).toHaveLength(reads);

        workspace.panel.activitySelect("context");
        await settle();
        expect(context().folder).toBe("/context/a");
        expect(workspace.taskContextPlaceRead(context())).toEqual(place);
        expect(disk.reads.slice(reads)).toEqual(["/context/a"]);
        workspace.taskContextFolderOpen(null);
        expect(workspace.taskContextPlaceRead(context())).toBeUndefined();
        unsubscribe();
    });

    it("keeps the rows when a later read fails, and says so until one succeeds", async () => {
        const { context, disk, later, rows, unsubscribe, workspace } = await browse();
        const listed = rows();
        disk.failing.add("/context");
        await later();
        expect(rows()).toEqual(listed);
        expect(context()).toMatchObject({ status: "ready", stale: true });
        disk.failing.clear();
        await later();
        expect(context().stale).toBeUndefined();

        disk.failing.add("/context/a");
        workspace.taskContextFolderOpen("/context/a");
        await settle();
        expect(context()).toMatchObject({ status: "failed", rows: [] });
        disk.failing.clear();
        await later();
        expect(rows()).toEqual(["/context/a/b", "/context/a/one.md"]);
        unsubscribe();
    });

    it("reveals a file in its folder, picked, whatever folder the reader was in", async () => {
        const { context, rows, unsubscribe, workspace } = await browse();
        const { placeKey } = context();
        workspace.taskContextReveal("/context/a/b/deep.md");
        await settle();
        expect(rows()).toEqual(["/context/a/b/deep.md"]);
        expect(context()).toMatchObject({
            folder: "/context/a/b",
            selection: { path: "/context/a/b/deep.md" },
        });
        expect(context().placeKey).not.toBe(placeKey);
        expect(workspace.taskContextPlaceRead(context())?.rowId).toBe("/context/a/b/deep.md");
        unsubscribe();
    });
});

describe("Reading a task's Context from the server", () => {
    const answering = (answer: () => unknown) =>
        ({ getAgentFileTree: () => Promise.resolve().then(answer) }) as unknown as Pick<
            HappyAgentClient,
            "getAgentFileTree"
        >;
    const refused = (status: number) => () => {
        throw new HappyAgentApiError(status, "No such folder.", "not_found", null);
    };
    const at = { agentId: "ses_cloud", computerId: null };
    const read = (answer: () => unknown, path: string) =>
        happyAgentCloudFileTreeRead(answering(answer) as never, at as never, path);

    it("says a folder is gone, and that the whole listing failed, apart", async () => {
        await expect(read(refused(404), "/context/old")).resolves.toEqual({ kind: "gone" });
        await expect(read(refused(400), "/context/old")).resolves.toEqual({ kind: "gone" });
        await expect(read(refused(404), "/context")).rejects.toThrow();
        await expect(read(refused(500), "/context/old")).rejects.toThrow();
    });
});
