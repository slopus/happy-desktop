import { afterEach, expect, it, vi } from "vitest";
import { userIdsSchema, type User } from "@slopus/happy-agent-client";
import { Value } from "@sinclair/typebox/value";
import { happyMessagingChannelTitle } from "../messaging/messagingTypes.js";
import type { HappyMessagingChannel } from "../messaging/messagingTypes.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { HappyAgentConnection } from "./types.js";

/**
 * Teammates keep their names on a Happy Cloud server whatever else the
 * connection reads about them. A task an external user owns is listed beside
 * members' tasks, so its `ext_…` owner is read in the same batch as theirs;
 * that batch once failed as a whole in the client, every member in it was
 * recorded as deleted, and a mention of them read "@DELETED", as did the
 * sidebar row of a direct message with them, which reads the same roster.
 */

const opened: HappyAgentConnection[] = [];
afterEach(() => {
    for (const connection of opened.splice(0)) connection.close();
});

const VIEWER = "kirillkirillkirillkirill";
const ANN = "jxtzt0s827x0m5yye0g94337";
const STEVE = "nqdby4bwjb281zc9gaf4e1kz";
const TOM = "ext_tg4815162342";

function user(id: string, name: string): User {
    return { id, name, photo: null, updatedAt: 1, version: "1", kind: "member" };
}

it("keeps every teammate's name when a task an external user owns is read with theirs", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const people = [user(VIEWER, "Kirill"), user(ANN, "Ann"), user(STEVE, "Steve")];
    for (const person of [...people, user(TOM, "Telegram Tom")]) daemon.userSeed(person);
    daemon.taskSeed({ id: "task_leads", name: "Tweet leads", ownerUserId: ANN });
    daemon.taskSeed({ id: "task_video", name: "Video series", ownerUserId: ANN });
    daemon.taskSeed({ id: "task_telegram", name: "From Telegram", ownerUserId: TOM });
    daemon.taskSeed({ id: "task_steve", name: "Steve's", ownerUserId: STEVE });
    const bootstrap = daemon.client.getDesktopBootstrap;
    daemon.client.getDesktopBootstrap = async (...args) => {
        const source = await bootstrap(...args);
        return {
            ...source,
            projects: [],
            workspaces: [],
            teammates: people,
            health: { ...source.health!, instanceId: "cloud-team" },
            profile: { ...source.profile, userId: VIEWER },
        };
    };
    // The lookup refuses what the client refuses, as the real client does.
    const lookup = daemon.client.getUsers;
    const asked: (readonly string[])[] = [];
    daemon.client.getUsers = async (ids, ...rest) => {
        asked.push(ids);
        if (!Value.Check(userIdsSchema, ids))
            throw new Error("Provide at most 100 valid Happy user IDs.");
        return lookup(ids, ...rest);
    };
    const connection = connectHappyAgent({
        endpoint: "http://cloud.test/",
        now: () => Date.now(),
        token: "fixture",
        client: daemon.client,
        happyCloud: true,
    });
    opened.push(connection);
    const groups = connection.connectGroups({ onChange: () => undefined });
    await vi.waitFor(() => expect(groups.state().connection).toBe("live"));
    // The owners of the tasks listed are read together, the external one among them.
    await vi.waitFor(() => expect(asked.some((ids) => ids.includes(TOM))).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    const names = new Map(connection.team().members.map((member) => [member.id, member.name]));
    expect(names).toEqual(
        new Map([
            [VIEWER, "Kirill"],
            [ANN, "Ann"],
            [STEVE, "Steve"],
        ]),
    );
    // A direct message with Ann is titled by the roster the messaging store reads.
    const team = connection.team();
    const roster = new Map(team.members.map((member) => [member.id, member]));
    const dm = {
        kind: "dm",
        name: null,
        dmUserIds: [VIEWER, ANN],
    } as unknown as HappyMessagingChannel;
    expect(happyMessagingChannelTitle(dm, roster, team.viewerId)).toBe("Ann");
});
