import { expect, it } from "vitest";
import type {
    HappyAgentAgentTitlesSnapshot,
    HappyAgentAgentTitlesStore,
    HappyAgentArtifactPeopleStore,
} from "happy-desktop-state";
import { messageReferencesPlainText } from "happy-desktop-ui";
import {
    artifactTitlesStoreNoop,
    messageReferenceEntities,
    messageReferencesCreate,
} from "../sources/messageReferences";

/**
 * What a mention of a person, and a link to an agent the reader's list does
 * not hold, read as in a message: a member by their current name whether or
 * not the team the reader holds lists them, someone the server no longer has
 * as deleted, and an agent that is there but not the reader's to see as a
 * private conversation, never as deleted.
 */

const STEVE = "nqdby4bwjb281zc9gaf4e1kz";
const ANN = "jxtzt0s827x0m5yye0g94337";
const GONE = "gonegonegonegonegonegone";

function referencesWith(options: {
    readonly names: ReadonlyMap<string, string>;
    readonly agents: HappyAgentAgentTitlesSnapshot;
}) {
    const requested: string[] = [];
    const people: HappyAgentArtifactPeopleStore = {
        get: () => options.names,
        subscribe: () => () => undefined,
        userNameRequest: (userId) => requested.push(userId),
        // The team the reader holds lists Steve alone.
        person: (userId) => (userId === STEVE ? { name: "Steve", self: false } : undefined),
    };
    const agentTitles: HappyAgentAgentTitlesStore = {
        get: () => options.agents,
        subscribe: () => () => undefined,
        request: () => undefined,
        [Symbol.dispose]: () => undefined,
    };
    const references = messageReferencesCreate({
        titles: new Map(),
        titlesStore: artifactTitlesStoreNoop,
        entities: messageReferenceEntities(undefined),
        people,
        agentTitles,
        onGroupOpen: () => undefined,
    });
    return { references, requested };
}

it("names a member the reader shares nothing with once read, and a deleted one as deleted", () => {
    const body = `Ask [](happy://users/${STEVE}), [](happy://users/${ANN}) and [](happy://users/${GONE}).`;
    const before = referencesWith({ names: new Map(), agents: new Map() });
    expect(messageReferencesPlainText(body, before.references)).toBe("Ask @Steve, @… and @….");
    expect(new Set(before.requested)).toEqual(new Set([ANN, GONE]));

    const read = referencesWith({
        names: new Map([
            [ANN, "Ann"],
            [GONE, "DELETED"],
        ]),
        agents: new Map(),
    });
    expect(messageReferencesPlainText(body, read.references)).toBe(
        "Ask @Steve, @Ann and @DELETED.",
    );
    expect(read.references.view({ kind: "user", id: STEVE })).toMatchObject({
        type: "person",
        label: "@Steve",
    });
});

it("says an agent the reader may not see is a private conversation", () => {
    const { references } = referencesWith({
        names: new Map(),
        agents: new Map([
            ["privateagent", { type: "private" }],
            [
                "theirs",
                {
                    type: "ready",
                    title: "Cutting Through the Hype",
                    archived: false,
                    workspaceId: "theirs",
                    updatedAt: 1,
                },
            ],
        ]),
    });
    expect(references.view({ kind: "agent", id: "privateagent" })).toEqual({
        type: "text",
        label: "Private conversation",
    });
    expect(
        messageReferencesPlainText(
            "See [](happy://agents/privateagent) and [](happy://agents/theirs).",
            references,
        ),
    ).toBe("See Private conversation and Cutting Through the Hype.");
});
