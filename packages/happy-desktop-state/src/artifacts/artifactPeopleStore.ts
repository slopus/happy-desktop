import type { HappyAgentClient } from "@slopus/happy-agent-client";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import { USER_DELETED_NAME, userIdLookupable } from "../happyAgentConnection/userProfiles.js";
import type { HappyAgentArtifact, HappyAgentArtifactAuthor } from "./artifactTypes.js";

/** The daemon's bound on one user lookup. */
const BATCH_LIMIT = 100;

/**
 * The names of the people artifacts credit and transcripts mention, by user
 * id. One per connection, shared by every surface, so a person named by both
 * the catalog and a conversation is read once. A standalone installation names
 * no user ids at all, and this stays empty there.
 */
export interface HappyAgentArtifactPeopleStore {
    /** Names by user ID; `USER_DELETED_NAME` for one the server says nobody has. */
    get(): ReadonlyMap<string, string>;
    subscribe(listener: () => void): () => void;
    /** Reads one person's name if it is not known yet, such as one a message mentions. */
    userNameRequest(userId: string): void;
    /**
     * Who one teammate is, for a mention of them: their current name, photo,
     * and role, and whether they are the reader. Nothing for anyone the team
     * does not list, such as everyone in standalone mode.
     */
    person(userId: string): HappyAgentPerson | undefined;
}

/** Someone on the team, as a mention of them shows them. */
export interface HappyAgentPerson {
    readonly name: string;
    readonly imageUrl?: string;
    readonly role?: string;
    /** The reader themselves. */
    readonly self: boolean;
}

export interface HappyAgentArtifactPeople {
    readonly store: HappyAgentArtifactPeopleStore;
    /** Reads the names of the people these artifacts credit that are not known yet. */
    request(authors: readonly (HappyAgentArtifactAuthor | null)[]): void;
    [Symbol.dispose](): void;
}

/** Every author an artifact credits: its creation, its latest change, and its deletion. */
export function happyAgentArtifactAuthors(
    artifacts: readonly HappyAgentArtifact[],
): readonly (HappyAgentArtifactAuthor | null)[] {
    return artifacts.flatMap((artifact) => [
        artifact.createdBy,
        artifact.updatedBy,
        artifact.deletedBy,
    ]);
}

export function happyAgentArtifactPeopleCreate(
    client: Pick<HappyAgentClient, "getUsers">,
    /** The team the connection holds, current with every profile change it has read. */
    team?: () => HappyAgentTeamRoster,
): HappyAgentArtifactPeople {
    const listeners = new Set<() => void>();
    const controller = new AbortController();
    /** Ids answered or being read, so each is asked for once while its read stands. */
    const asked = new Set<string>();
    let names: ReadonlyMap<string, string> = new Map();
    const namesSet = (read: ReadonlyMap<string, string>): void => {
        if (controller.signal.aborted || read.size === 0) return;
        names = new Map([...names, ...read]);
        for (const listener of listeners) listener();
    };
    const namesRead = (userIds: readonly string[]): void => {
        if (controller.signal.aborted) return;
        const ids: string[] = [];
        // An ID the lookup refuses names nobody, and would fail its whole batch.
        const nobody = new Map<string, string>();
        for (const userId of userIds) {
            if (asked.has(userId)) continue;
            asked.add(userId);
            if (userIdLookupable(userId)) ids.push(userId);
            else nobody.set(userId, USER_DELETED_NAME);
        }
        namesSet(nobody);
        for (let start = 0; start < ids.length; start += BATCH_LIMIT) {
            const batch = ids.slice(start, start + BATCH_LIMIT);
            void client.getUsers(batch, { signal: controller.signal }).then(
                (response) => {
                    // The lookup names everyone it holds, members or not, so
                    // one it leaves out is nobody any more.
                    const read = new Map(batch.map((id) => [id, USER_DELETED_NAME]));
                    for (const user of response.users) read.set(user.id, user.name);
                    namesSet(read);
                },
                () => {
                    // A failed read says nothing about who they are: the next
                    // request for one of them asks again.
                    for (const id of batch) asked.delete(id);
                },
            );
        }
    };
    return {
        store: {
            get: () => names,
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            userNameRequest(userId) {
                // Asked while a transcript renders; the read starts after it.
                queueMicrotask(() => namesRead([userId]));
            },
            person(userId) {
                const current = team?.();
                const member = current?.members.find((candidate) => candidate.id === userId);
                if (member === undefined) return undefined;
                return {
                    name: member.name,
                    ...(member.imageUrl === undefined ? {} : { imageUrl: member.imageUrl }),
                    ...(member.role === undefined ? {} : { role: member.role }),
                    self: current?.viewerId === userId,
                };
            },
        },
        request(authors) {
            namesRead(
                authors.flatMap((author) =>
                    author?.kind === "user" && author.userId !== null ? [author.userId] : [],
                ),
            );
        },
        [Symbol.dispose]() {
            controller.abort();
            listeners.clear();
        },
    };
}
