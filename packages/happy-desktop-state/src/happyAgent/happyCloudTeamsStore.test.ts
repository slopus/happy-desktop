import { afterEach, describe, expect, it, vi } from "vitest";
import {
    happyCloudTeamMemberId,
    happyCloudTeamMemberRead,
    happyCloudTeamPolicyOnly,
    happyCloudTeamRead,
    happyCloudTeamsStoreCreate,
    type HappyCloudTeamsStore,
} from "./happyCloudTeamsStore.js";

const ENDPOINT = "http://cloud.test";

const sharedBots = {
    id: "shared_bots",
    kind: "shared_bots",
    name: "Shared Bots",
    description: "",
    color: "indigo",
    image: null,
    permissions: [],
    people: null,
    teams: [],
    memberCount: 2,
    version: "v1",
    createdAt: 1,
    updatedAt: 1,
};

const externalUsers = {
    ...sharedBots,
    id: "external_users",
    kind: "external_users",
    name: "External Users",
    memberCount: 3,
};

const members = {
    ...sharedBots,
    id: "members",
    kind: "members",
    name: "Members",
    permissions: ["compute.use"],
};

describe("derived teams", () => {
    it("reads Shared Bots and External Users with no people of their own", () => {
        expect(happyCloudTeamRead(ENDPOINT, sharedBots)).toMatchObject({
            id: "shared_bots",
            kind: "shared_bots",
            people: null,
            permissions: [],
            memberCount: 2,
        });
        expect(happyCloudTeamRead(ENDPOINT, externalUsers)?.kind).toBe("external_users");
        expect(happyCloudTeamRead(ENDPOINT, { ...sharedBots, kind: "robots" })).toBeUndefined();
    });

    it("says which teams policies govern", () => {
        expect(happyCloudTeamPolicyOnly("shared_bots")).toBe(true);
        expect(happyCloudTeamPolicyOnly("external_users")).toBe(true);
        expect(happyCloudTeamPolicyOnly("members")).toBe(false);
        expect(happyCloudTeamPolicyOnly("custom")).toBe(false);
    });

    it("reads a team page's people, bots and external users", () => {
        const person = happyCloudTeamMemberRead({
            accountId: "acc_1",
            userId: "u_1",
            name: "Ann",
            via: ["design"],
        });
        const bot = happyCloudTeamMemberRead({ botId: "bot_1", userId: "u_b", name: "Scout" });
        const external = happyCloudTeamMemberRead({
            id: "ext_1",
            userId: "ext_1",
            name: "Lee",
            system: "slack",
        });
        expect(person).toEqual({
            kind: "person",
            accountId: "acc_1",
            userId: "u_1",
            name: "Ann",
            via: ["design"],
        });
        expect(bot).toEqual({ kind: "bot", botId: "bot_1", userId: "u_b", name: "Scout" });
        expect(external).toEqual({
            kind: "externalUser",
            id: "ext_1",
            userId: "ext_1",
            name: "Lee",
            system: "slack",
        });
        expect([person, bot, external].map((entry) => happyCloudTeamMemberId(entry!))).toEqual([
            "acc_1",
            "bot_1",
            "ext_1",
        ]);
        expect(happyCloudTeamMemberRead({ name: "Nobody" })).toBeUndefined();
        expect(happyCloudTeamMemberRead({ id: "ext_2" })).toMatchObject({
            kind: "externalUser",
            system: "",
            userId: null,
            name: null,
        });
    });
});

const opened: HappyCloudTeamsStore[] = [];

afterEach(() => {
    for (const store of opened.splice(0)) store[Symbol.dispose]();
});

function open() {
    const sent: string[] = [];
    const store = happyCloudTeamsStoreCreate({
        endpoint: ENDPOINT,
        request: (method, path) => {
            sent.push(`${method} ${path}`);
            if (path === "v0/teams")
                return Promise.resolve({ teams: [members, sharedBots, externalUsers] });
            if (path === "v0/permissions")
                return Promise.resolve({
                    owner: true,
                    granted: [],
                    permissions: [{ id: "compute.use", description: "" }],
                });
            if (path === "v0/members") return Promise.resolve({ members: [] });
            if (path === "v0/teams/shared_bots")
                return Promise.resolve({
                    team: sharedBots,
                    members: [
                        { botId: "bot_2", userId: "u_2", name: "Zed" },
                        { botId: "bot_1", userId: "u_1", name: "Scout" },
                    ],
                });
            return Promise.resolve({});
        },
    });
    opened.push(store);
    store.subscribe(() => undefined);
    return { store, sent };
}

describe("happyCloudTeamsStore with derived teams", () => {
    it("lists the derived teams and reads their bots", async () => {
        const { store } = open();
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().teams.map((team) => team.kind)).toEqual([
            "members",
            "shared_bots",
            "external_users",
        ]);
        store.teamOpen("shared_bots");
        await vi.waitFor(() => expect(store.get().open?.roster.kind).toBe("ready"));
        const roster = store.get().open?.roster;
        expect(roster?.kind === "ready" ? roster.members.map((entry) => entry.name) : []).toEqual([
            "Scout",
            "Zed",
        ]);
    });

    it("changes no permission and opens no picker on a derived team", async () => {
        const { store, sent } = open();
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.teamOpen("shared_bots");
        store.teamPermissionUpdate("compute.use", true);
        store.teamPeoplePickOpen();
        store.teamTeamsPickOpen();
        expect(store.get().open?.permissionsSaving).toBeUndefined();
        expect(store.get().open?.pick).toBeUndefined();
        store.teamDetailsOpen();
        store.teamDescriptionUpdate("Bots we share");
        store.teamColorUpdate("red");
        store.teamDetailsSave();
        store.teamImageRemove();
        expect(store.get().details?.edited).toBe(false);
        expect(sent.filter((line) => !line.startsWith("GET"))).toEqual([]);
    });
});
