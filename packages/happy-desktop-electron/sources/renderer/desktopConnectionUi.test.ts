// @vitest-environment jsdom
import { expect, it, onTestFinished, vi } from "vitest";
import { happyAgentRouterHappyLinkOpen } from "happy-desktop-app";
import {
    appearanceStoreCreate,
    happyAgentSidebarVisibilityStoreCreate,
    type HappyAgentSessionLocation,
} from "happy-desktop-state";
import { desktopConnectionUiCreate } from "./desktopConnectionUi";
import type { HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";

const destination = { groupId: "wt_new", sessionId: "ses_new" } as HappyAgentSessionLocation;
const peerInstance = "bbbbbbbbbbbbbbbbbbbbbbbb";

it.each(["unchanged", "away", "away and back"] as const)(
    "settles a peer link after window selection stays %s",
    async (movement) => {
        let resolve!: (value: HappyAgentSessionLocation) => void;
        const pending = new Promise<HappyAgentSessionLocation>((done) => {
            resolve = done;
        });
        const sessionLocationRead = vi.fn(() => pending);
        const peer = {
            id: "peer",
            instanceId: peerInstance,
            session: {
                workspace: {
                    get: () => ({
                        list: {
                            projects: { type: "ready", value: [] },
                            bots: [],
                            tasks: [],
                            taskDirectory: [],
                            tasksArchived: [],
                            archivedSessions: [],
                        },
                    }),
                    agentTitles: () => ({ get: () => new Map() }),
                    sessionLocationRead,
                    conversationOpen: vi.fn(),
                },
            },
        };
        let activeHappyAgentId = peer.id;
        const listeners = new Set<() => void>();
        const directory = {
            get: () => ({ activeHappyAgentId, happyAgents: [peer] }),
            subscribe(listener: () => void) {
                listeners.add(listener);
                return () => {
                    listeners.delete(listener);
                };
            },
            happyAgentActivate(id: string) {
                activeHappyAgentId = id;
                for (const listener of listeners) listener();
            },
        } as unknown as HappyAgentDirectoryStore;
        const ui = desktopConnectionUiCreate({
            id: peer.id,
            directory,
            preferences: { read: () => undefined, write: () => undefined },
            sidebarVisibility: happyAgentSidebarVisibilityStoreCreate(),
        });
        onTestFinished(ui.dispose);
        ui.router.update({
            context: {
                appearance: appearanceStoreCreate(),
                happyAgents: ui.directory,
                settings: ui.settings,
            },
        });
        const from = ui.router.history.location.pathname;

        happyAgentRouterHappyLinkOpen(
            ui.router,
            `happy://${peerInstance}/agents/${destination.sessionId}`,
            peer.id,
        );
        expect(sessionLocationRead).toHaveBeenCalledExactlyOnceWith(destination.sessionId);
        if (movement !== "unchanged") directory.happyAgentActivate("local");
        if (movement === "away and back") directory.happyAgentActivate(peer.id);
        // Each connection router addresses its own server irrespective of the selected rail item.
        expect(ui.directory.get().activeHappyAgentId).toBe(peer.id);

        resolve(destination);
        await pending;
        if (movement === "unchanged") {
            await vi.waitFor(() =>
                expect(ui.router.history.location.pathname).toBe("/chats/peer/wt_new/ses_new"),
            );
        } else {
            expect(ui.router.history.location.pathname).toBe(from);
            expect(peer.session.workspace.conversationOpen).not.toHaveBeenCalled();
        }
        expect(directory.get().activeHappyAgentId).toBe(movement === "away" ? "local" : peer.id);
    },
);
