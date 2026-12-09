import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
    appearanceStoreCreate,
    happyAgentSettingsStoreCreate,
    happyLinkInboxStoreCreate,
} from "happy-desktop-state";
import type {
    HappyAgentAgentTitlesSnapshot,
    HappyAgentAgentTitlesStore,
    HappyAgentSessionLocation,
} from "happy-desktop-state";
import type { AppHappyAgentDirectoryStore } from "../../sources/AppHappyAgentView";
import { happyAgentHistoryCreate } from "../../sources/navigation/happyAgentHistory";
import {
    happyAgentRouterCreate,
    happyAgentRouterHappyLinkOpen,
    type HappyAgentRouterContext,
} from "../../sources/navigation/happyAgentRouter";

/**
 * A `happy://` or `happy-file://` link the reader follows in an artifact or an
 * HTML preview page opens as a link in a message does, on the Happy Agent on
 * screen. An external link uses the same router after resolving its instance.
 */

beforeEach(() => {
    window.history.replaceState(null, "", "/");
});

const LOCAL_INSTANCE = "aaaaaaaaaaaaaaaaaaaaaaaa";
const PEER_INSTANCE = "bbbbbbbbbbbbbbbbbbbbbbbb";

function windowWith() {
    const agents: HappyAgentAgentTitlesSnapshot = new Map();
    const agentTitles: HappyAgentAgentTitlesStore = {
        get: () => agents,
        subscribe: () => () => undefined,
        request: () => undefined,
        [Symbol.dispose]: () => undefined,
    };
    const files: unknown[] = [];
    const artifacts: unknown[] = [];
    const conversation = (id: string, title: string) => ({ id, title, activity: "idle" });
    const list = {
        projects: {
            type: "ready",
            value: [
                {
                    id: "prj_one",
                    name: "happy-desktop",
                    lifecycle: { phase: "ready" },
                    conversations: [conversation("ses_one", "Review")],
                    worktrees: [
                        {
                            id: "wt_one",
                            name: "happy-links",
                            lifecycle: { phase: "ready" },
                            conversations: [conversation("ses_two", "Links")],
                        },
                    ],
                },
            ],
        },
        bots: [],
        tasks: [],
        taskDirectory: [],
        tasksArchived: [],
        archivedSessions: [],
    };
    // A page that is not live, already read: its link opens the panel's viewer.
    const titles = new Map([
        [
            "art_one",
            { type: "ready", title: "One", status: "active", latestVersion: 2, live: null },
        ],
    ]);
    const workspace = {
        agentTitles: () => agentTitles,
        get: () => ({ list, groupResume: new Map([["prj_one", "ses_one"]]) }),
        fileLinkOpen: (link: unknown, kind: unknown) => files.push({ link, kind }),
        panel: {
            artifactViewOpen: (id: unknown, version: unknown) => artifacts.push({ id, version }),
        },
    };
    const localRead = vi.fn<(sessionId: string) => Promise<HappyAgentSessionLocation | undefined>>(
        async () => undefined,
    );
    const peerRead = vi.fn<(sessionId: string) => Promise<HappyAgentSessionLocation | undefined>>(
        async () => undefined,
    );
    const happyAgents = [
        {
            id: "local",
            instanceId: LOCAL_INSTANCE,
            session: {
                workspace: { ...workspace, sessionLocationRead: localRead },
                artifacts: { titles: () => ({ get: () => titles }) },
            },
        },
        {
            id: "peer",
            instanceId: PEER_INSTANCE,
            session: { workspace: { ...workspace, sessionLocationRead: peerRead } },
        },
    ];
    let activeHappyAgentId = "local";
    const directory = {
        get: () => ({ activeHappyAgentId, happyAgents }),
        subscribe: () => () => undefined,
        happyAgentActivate: (id: string) => {
            activeHappyAgentId = id;
        },
    } as unknown as AppHappyAgentDirectoryStore;
    return { directory, files, artifacts, localRead, peerRead };
}

const NEW_SESSION = {
    groupId: "wt_one",
    sessionId: "ses_just_created",
} as HappyAgentSessionLocation;

function sessionLocationPending() {
    let resolve!: (location: HappyAgentSessionLocation | undefined) => void;
    const promise = new Promise<HappyAgentSessionLocation | undefined>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}

async function windowAt(directory: AppHappyAgentDirectoryStore, address: string) {
    const history = happyAgentHistoryCreate();
    const router = happyAgentRouterCreate(history);
    onTestFinished(() => router.history.destroy());
    router.update({
        context: {
            appearance: appearanceStoreCreate(),
            happyAgents: directory,
            settings: happyAgentSettingsStoreCreate(),
        } as HappyAgentRouterContext,
    });
    await router.load();
    history.push(address);
    await router.load();
    return router;
}

describe("A Happy link followed in a page", () => {
    it("opens an agent on its conversation, and a workspace where the reader left it", async () => {
        const { directory } = windowWith();
        const router = await windowAt(directory, "/artifacts/local/art_one");

        happyAgentRouterHappyLinkOpen(router, "happy://agents/ses_two");
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/wt_one/ses_two");

        happyAgentRouterHappyLinkOpen(router, "happy://projects/prj_one");
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");

        happyAgentRouterHappyLinkOpen(router, "happy://workspaces/wt_one");
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/wt_one");
    });

    it("opens an artifact beside the conversation and a file at its lines, in either scheme", async () => {
        const { directory, files, artifacts } = windowWith();
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");

        happyAgentRouterHappyLinkOpen(router, "happy://artifacts/art_one?version=2");
        happyAgentRouterHappyLinkOpen(router, "happy://agents/ses_two/files/src/F.ts#L3-L5");
        happyAgentRouterHappyLinkOpen(router, "happy-file://workspaces/wt_one/docs/plan.md#L2");

        expect(artifacts).toEqual([{ id: "art_one", version: 2 }]);
        expect(files).toEqual([
            {
                link: {
                    target: { type: "agent", agentId: "ses_two" },
                    path: "src/F.ts",
                    selection: { startLine: 3, endLine: 5 },
                },
                kind: "file",
            },
            {
                link: {
                    target: { type: "workspace", workspaceId: "wt_one" },
                    path: "docs/plan.md",
                    selection: { startLine: 2, endLine: 2 },
                },
                kind: "file",
            },
        ]);
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");
    });

    it("opens nothing for a malformed link, a mobile route, or what the list does not hold", async () => {
        const { directory, files, artifacts } = windowWith();
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");

        for (const url of [
            "happy://session/ses_two",
            "happy://artifacts/a/b",
            "happy-file://agents/ses_two/../etc/passwd",
            "happy://agents/ses_unknown",
            "happy://users/usr_one",
            "happy://workspaces/wt_one/services/svc_one",
            "https://example.com/",
        ]) {
            happyAgentRouterHappyLinkOpen(router, url);
            await router.load();
        }

        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");
        expect(files).toEqual([]);
        expect(artifacts).toEqual([]);
    });

    it("opens a link naming an instance only on the Happy Agent that is that instance", async () => {
        const { directory, artifacts } = windowWith();
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");

        happyAgentRouterHappyLinkOpen(router, "happy://bbbbbbbbbbbbbbbbbbbbbbbb/agents/ses_two");
        happyAgentRouterHappyLinkOpen(router, "happy://bbbbbbbbbbbbbbbbbbbbbbbb/artifacts/art_one");
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");
        expect(artifacts).toEqual([]);

        happyAgentRouterHappyLinkOpen(router, "happy://aaaaaaaaaaaaaaaaaaaaaaaa/agents/ses_two");
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/wt_one/ses_two");
    });

    it("opens the accepted external link by exact ID when the peer chat list is still behind", async () => {
        const { directory, localRead, peerRead } = windowWith();
        const pending = sessionLocationPending();
        peerRead.mockReturnValueOnce(pending.promise);
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");
        using inbox = happyLinkInboxStoreCreate({
            resolve: (instanceId) =>
                instanceId === PEER_INSTANCE
                    ? { kind: "live", happyAgentId: "peer" }
                    : { kind: "unknown" },
            open(id, url) {
                directory.happyAgentActivate(id);
                happyAgentRouterHappyLinkOpen(router, url, id);
            },
        });

        inbox.linkReceive(`happy://${PEER_INSTANCE}/agents/${NEW_SESSION.sessionId}`);
        expect(peerRead).toHaveBeenCalledExactlyOnceWith(NEW_SESSION.sessionId);
        expect(localRead).not.toHaveBeenCalled();
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");

        pending.resolve(NEW_SESSION);
        await vi.waitFor(() => {
            expect(router.state.location.pathname).toBe(
                `/chats/peer/wt_one/${NEW_SESSION.sessionId}`,
            );
        });
    });

    it("does not select another conversation when an exact read finds nothing or a different ID", async () => {
        const { directory, localRead } = windowWith();
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");

        localRead.mockResolvedValueOnce(undefined).mockResolvedValueOnce(NEW_SESSION);
        happyAgentRouterHappyLinkOpen(router, "happy://agents/ses_absent");
        await router.load();
        happyAgentRouterHappyLinkOpen(router, "happy://agents/ses_other");
        await router.load();

        expect(localRead.mock.calls).toEqual([["ses_absent"], ["ses_other"]]);
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");
    });

    it("does not take the selection back if the reader moves while the ID is being read", async () => {
        const { directory, localRead } = windowWith();
        const pending = sessionLocationPending();
        localRead.mockReturnValueOnce(pending.promise);
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");
        happyAgentRouterHappyLinkOpen(router, `happy://agents/${NEW_SESSION.sessionId}`);
        expect(localRead).toHaveBeenCalledExactlyOnceWith(NEW_SESSION.sessionId);
        await router.navigate({
            to: "/chats/$happyAgentId/$groupId/$chatId",
            params: { happyAgentId: "local", groupId: "wt_one", chatId: "ses_two" },
        });

        pending.resolve(NEW_SESSION);
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/wt_one/ses_two");
    });

    it("ignores a slow link once the reader follows a later one from the same page", async () => {
        const { directory, localRead } = windowWith();
        const pending = sessionLocationPending();
        localRead.mockReturnValueOnce(pending.promise);
        const router = await windowAt(directory, "/chats/local/prj_one/ses_one");

        happyAgentRouterHappyLinkOpen(router, `happy://agents/${NEW_SESSION.sessionId}`);
        happyAgentRouterHappyLinkOpen(router, "happy://agents/ses_absent");
        expect(localRead.mock.calls).toEqual([[NEW_SESSION.sessionId], ["ses_absent"]]);

        pending.resolve(NEW_SESSION);
        await router.load();
        expect(router.state.location.pathname).toBe("/chats/local/prj_one/ses_one");
    });

    it("does not change an inactive connection's route when its exact ID read finishes", async () => {
        const { directory, peerRead } = windowWith();
        const pending = sessionLocationPending();
        peerRead.mockReturnValueOnce(pending.promise);
        directory.happyAgentActivate("peer");
        const router = await windowAt(directory, "/chats/peer/prj_one/ses_one");
        happyAgentRouterHappyLinkOpen(
            router,
            `happy://${PEER_INSTANCE}/agents/${NEW_SESSION.sessionId}`,
        );
        expect(peerRead).toHaveBeenCalledExactlyOnceWith(NEW_SESSION.sessionId);

        directory.happyAgentActivate("local");
        pending.resolve(NEW_SESSION);
        await pending.promise;
        expect(directory.get().activeHappyAgentId).toBe("local");
        expect(router.history.location.pathname).toBe("/chats/peer/prj_one/ses_one");
    });
});
