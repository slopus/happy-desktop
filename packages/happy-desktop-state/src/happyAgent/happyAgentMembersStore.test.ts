import { afterEach, describe, expect, it, vi } from "vitest";
import {
    happyAgentExternalUsersRead,
    happyAgentMemberBotsRead,
    happyAgentMembersStoreCreate,
    type HappyAgentMembersStore,
} from "./happyAgentMembersStore.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

const ENDPOINT = "http://cloud.test/";

const scout = {
    botId: "bot_scout",
    userId: "u_scout",
    name: "Scout",
    username: "scout",
    avatar: { url: "/v0/users/u_scout/photo", digest: "d1" },
    createdBy: "u_steve",
    createdAt: 1_765_000_000_000,
};

const ann = {
    id: "ext_ann",
    userId: "ext_ann",
    name: "Ann Lee",
    handle: "ann",
    system: "slack",
    pluginId: "slack",
    installationId: "inst_1",
    profileUrl: "https://acme.slack.com/team/U1",
    avatar: { url: "/v0/external-users/ext_ann/avatar", digest: "d2" },
    disabled: false,
    createdAt: 1,
    updatedAt: 2,
};

describe("v0/members bots and external users", () => {
    it("reads shared bots, with avatars at their own addresses", () => {
        expect(happyAgentMemberBotsRead(ENDPOINT, { members: [], bots: [scout] })).toEqual([
            {
                botId: "bot_scout",
                userId: "u_scout",
                name: "Scout",
                username: "scout",
                avatar: { url: "http://cloud.test/v0/users/u_scout/photo?v=d1" },
                createdBy: "u_steve",
                createdAt: 1_765_000_000_000,
            },
        ]);
    });

    it("reads external users, with every optional field", () => {
        expect(happyAgentExternalUsersRead(ENDPOINT, { externalUsers: [ann] })).toEqual([
            {
                id: "ext_ann",
                userId: "ext_ann",
                name: "Ann Lee",
                handle: "ann",
                system: "slack",
                pluginId: "slack",
                installationId: "inst_1",
                profileUrl: "https://acme.slack.com/team/U1",
                avatar: { url: "http://cloud.test/v0/external-users/ext_ann/avatar?v=d2" },
                disabled: false,
                createdAt: 1,
                updatedAt: 2,
            },
        ]);
    });

    it("reads nothing from a server that doesn't list them", () => {
        expect(happyAgentMemberBotsRead(ENDPOINT, { members: [] })).toEqual([]);
        expect(happyAgentExternalUsersRead(ENDPOINT, { members: [] })).toEqual([]);
        expect(happyAgentMemberBotsRead(ENDPOINT, { bots: null })).toEqual([]);
    });

    it("tolerates missing fields and skips entries without an ID", () => {
        expect(
            happyAgentMemberBotsRead(ENDPOINT, {
                bots: [{ botId: "bot_x", userId: "u_x" }, { name: "No ID" }, "junk"],
            }),
        ).toEqual([
            {
                botId: "bot_x",
                userId: "u_x",
                name: "bot_x",
                username: null,
                avatar: null,
                createdBy: null,
                createdAt: 0,
            },
        ]);
        expect(
            happyAgentExternalUsersRead(ENDPOINT, {
                externalUsers: [{ id: "ext_y", disabled: true, avatar: { url: "/a" } }, {}],
            }),
        ).toEqual([
            {
                id: "ext_y",
                userId: "ext_y",
                name: "ext_y",
                handle: null,
                system: "",
                pluginId: null,
                installationId: null,
                profileUrl: null,
                avatar: null,
                disabled: true,
                createdAt: 0,
                updatedAt: 0,
            },
        ]);
    });
});

const opened: HappyAgentMembersStore[] = [];

afterEach(() => {
    for (const store of opened.splice(0)) store[Symbol.dispose]();
});

/** A members store over a server answering each route from `answers`. */
function open(
    answers: Record<string, () => unknown>,
    granted: readonly string[] = ["members.manage"],
) {
    const sent: string[] = [];
    const store = happyAgentMembersStoreCreate({
        serverName: "acme",
        endpoint: ENDPOINT,
        selfUserId: () => Promise.resolve("u_steve"),
        serverForget: () => Promise.resolve(),
        request: (method, path) => {
            sent.push(`${method} ${path}`);
            const answer = answers[`${method} ${path}`];
            if (answer) return Promise.resolve().then(answer);
            if (path === "v0/permissions") return Promise.resolve({ owner: false, granted });
            if (path === "v0/teams") return Promise.resolve({ teams: [] });
            if (path === "v0/invites") return Promise.resolve({ invites: [] });
            if (path.startsWith("v0/users")) return Promise.resolve({ users: [] });
            return Promise.reject(new Error(`unexpected ${method} ${path}`));
        },
    });
    opened.push(store);
    store.subscribe(() => undefined);
    return { store, sent };
}

describe("happyAgentMembersStore", () => {
    it("lists shared bots and external users beside the people", async () => {
        const { store } = open({
            "GET v0/members": () => ({ members: [], bots: [scout], externalUsers: [ann] }),
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().bots.map((bot) => bot.botId)).toEqual(["bot_scout"]);
        expect(store.get().externalUsers).toMatchObject([{ id: "ext_ann", saving: false }]);
    });

    it("shows none for an older server", async () => {
        const { store } = open({ "GET v0/members": () => ({ members: [] }) });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().bots).toEqual([]);
        expect(store.get().externalUsers).toEqual([]);
    });

    it("removes an external user and reads the list again", async () => {
        let listed: unknown[] = [ann];
        let answer: () => void = () => undefined;
        const { store, sent } = open({
            "GET v0/members": () => ({ members: [], externalUsers: listed }),
            "DELETE v0/external-users/ext_ann": () =>
                new Promise<void>((resolve) => {
                    answer = resolve;
                }),
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.externalUserRemove("ext_ann");
        expect(store.get().externalUsers[0]?.saving).toBe(true);
        await vi.waitFor(() => expect(sent).toContain("DELETE v0/external-users/ext_ann"));
        listed = [];
        answer();
        await vi.waitFor(() => expect(store.get().externalUsers).toEqual([]));
    });

    it("shows why a removal was refused on the external user", async () => {
        const { store } = open({
            "GET v0/members": () => ({ members: [], externalUsers: [ann] }),
            "DELETE v0/external-users/ext_ann": () => {
                throw new HappyCloudRequestRefusal("Not allowed", "forbidden", 403, {});
            },
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.externalUserRemove("ext_ann");
        await vi.waitFor(() => expect(store.get().externalUsers[0]?.refusal).toBeDefined());
        expect(store.get().externalUsers[0]?.saving).toBe(false);
    });

    it("sends no removal without members.manage", async () => {
        const { store, sent } = open(
            { "GET v0/members": () => ({ members: [], externalUsers: [ann] }) },
            [],
        );
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.externalUserRemove("ext_ann");
        expect(sent.filter((line) => line.startsWith("DELETE"))).toEqual([]);
        expect(store.get().externalUsers[0]?.saving).toBe(false);
    });
});
