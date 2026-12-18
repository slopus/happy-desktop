import { expect, it } from "vitest";
import { HappyAgentClient } from "@slopus/happy-agent-client";
import { happyAgentArtifactPeopleCreate } from "../artifacts/artifactPeopleStore.js";
import { happyAgentAgentTitlesStoreCreate } from "../happyAgent/happyAgentAgentTitlesStore.js";
import { USER_DELETED_NAME, userProfilesCreate } from "./userProfiles.js";

/**
 * Who a person or an agent reads as is what the server says about them, read
 * through the real client: a member reads as their name whatever they share
 * with the reader, someone the server no longer has as deleted, and an agent
 * that is there but not the reader's to see as private, never as gone.
 */

const ANN = "jxtzt0s827x0m5yye0g94337";
const STEVE = "nqdby4bwjb281zc9gaf4e1kz";
const EXTERNAL = "ext_tg4815162342";
const GONE = "gonegonegonegonegonegone";

/** happy-cluster's user and agent reads, as far as these tests need them. */
function server(options: { down?: () => boolean } = {}) {
    const users = new Map([
        [ANN, "Ann"],
        [STEVE, "Steve"],
        [EXTERNAL, "Telegram Tom"],
    ]);
    const lookups: string[][] = [];
    const json = (status: number, body: unknown) =>
        new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" },
        });
    const fetch = async (input: string | URL | Request): Promise<Response> => {
        const url = new URL(input instanceof Request ? input.url : input.toString());
        if (options.down?.()) return json(503, { error: "Try again.", code: "unavailable" });
        if (url.pathname === "/v0/users") {
            const ids = (url.searchParams.get("ids") ?? "").split(",");
            lookups.push(ids);
            return json(200, {
                users: ids.flatMap((id) => {
                    const name = users.get(id);
                    return name === undefined
                        ? []
                        : [{ id, name, photo: null, updatedAt: 1, version: "1" }];
                }),
            });
        }
        const agent = /^\/v0\/agents\/([^/]+)$/.exec(url.pathname)?.[1];
        if (agent === "privateagent")
            return json(403, { error: "This is private to you.", code: "no_access" });
        if (agent !== undefined) return json(404, { error: "No such agent.", code: "not_found" });
        return json(404, { error: "Not found.", code: "not_found" });
    };
    const client = new HappyAgentClient({
        endpoint: "https://cluster.test/",
        token: "token",
        fetch: fetch as typeof globalThis.fetch,
    });
    return { client, lookups };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function profilesOf(client: HappyAgentClient) {
    const controller = new AbortController();
    const profiles = userProfilesCreate({
        client,
        endpoint: "https://cluster.test",
        signal: controller.signal,
        changed: () => undefined,
    });
    return { profiles, dispose: () => controller.abort() };
}

it("names a member read in one batch with an external user, and never calls either deleted", async () => {
    // A task an external user owns sits beside members' in the owners read
    // together; the client refusing `ext_…` failed the whole batch, and every
    // member in it read as DELETED.
    const { client, lookups } = server();
    const { profiles, dispose } = profilesOf(client);
    await profiles.ensure([ANN, EXTERNAL, STEVE]);
    expect(profiles.profiles.get(ANN)).toMatchObject({ name: "Ann", deleted: false });
    expect(profiles.profiles.get(STEVE)).toMatchObject({ name: "Steve", deleted: false });
    expect(profiles.profiles.get(EXTERNAL)).toMatchObject({
        name: "Telegram Tom",
        deleted: false,
    });
    expect(lookups).toEqual([[ANN, EXTERNAL, STEVE]]);
    dispose();
});

it("calls deleted only someone the server answered without", async () => {
    const { client } = server();
    const { profiles, dispose } = profilesOf(client);
    await profiles.ensure([ANN, GONE]);
    expect(profiles.profiles.get(ANN)).toMatchObject({ name: "Ann", deleted: false });
    expect(profiles.profiles.get(GONE)).toEqual({
        id: GONE,
        name: USER_DELETED_NAME,
        avatar: null,
        deleted: true,
    });
    dispose();
});

it("leaves someone unread, not deleted, while the lookup fails, and names them once it answers", async () => {
    let down = true;
    const { client } = server({ down: () => down });
    const { profiles, dispose } = profilesOf(client);
    await profiles.ensure([ANN]);
    expect(profiles.profiles.has(ANN)).toBe(false);
    down = false;
    await profiles.refresh([ANN]);
    expect(profiles.profiles.get(ANN)).toMatchObject({ name: "Ann", deleted: false });
    dispose();
});

it("names a mentioned member the reader shares nothing with, and a deleted one as deleted", async () => {
    // The team the reader holds lists only themselves: Ann is read by ID.
    const { client } = server();
    const people = happyAgentArtifactPeopleCreate(client, () => ({
        viewerId: STEVE,
        members: [{ id: STEVE, name: "Steve" }],
    }));
    expect(people.store.person(ANN)).toBeUndefined();
    people.store.userNameRequest(ANN);
    people.store.userNameRequest(GONE);
    people.store.userNameRequest(EXTERNAL);
    await settle();
    await settle();
    expect(people.store.get().get(ANN)).toBe("Ann");
    expect(people.store.get().get(EXTERNAL)).toBe("Telegram Tom");
    expect(people.store.get().get(GONE)).toBe(USER_DELETED_NAME);
    people[Symbol.dispose]();
});

it("asks again for a mentioned name whose read failed", async () => {
    let down = true;
    const { client, lookups } = server({ down: () => down });
    const people = happyAgentArtifactPeopleCreate(client);
    people.store.userNameRequest(ANN);
    await settle();
    await settle();
    expect(people.store.get().has(ANN)).toBe(false);
    down = false;
    people.store.userNameRequest(ANN);
    await settle();
    await settle();
    expect(people.store.get().get(ANN)).toBe("Ann");
    expect(lookups).toEqual([[ANN]]);
    people[Symbol.dispose]();
});

it("reads an agent the reader may not see as private, and one that is not there as missing", async () => {
    const { client } = server();
    const titles = happyAgentAgentTitlesStoreCreate({ client });
    titles.request(["privateagent", "neverwas"]);
    await settle();
    await settle();
    expect(titles.get().get("privateagent")).toEqual({ type: "private" });
    expect(titles.get().get("neverwas")).toEqual({ type: "missing" });
    titles[Symbol.dispose]();
});
