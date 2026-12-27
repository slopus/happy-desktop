import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";

/** A picture the server keeps: its address, and the ThumbHash that stands in until it loads. */
export interface HappyAgentSurfaceImage {
    readonly url: string;
    readonly thumbhash: string;
}

/** A person something names, as far as this connection could learn about them. */
export interface HappyAgentSurfacePerson {
    /** `null` when the person never gave a name. */
    readonly name: string | null;
    readonly photo: HappyAgentSurfaceImage | null;
}

/** The daemon's bound on one user lookup. */
const USERS_BATCH_LIMIT = 100;

/** A name and photo as the daemon describes them, with the photo's address on `endpoint`. */
export function happyAgentSurfacePersonOf(
    endpoint: string,
    name: string | null,
    photo: { readonly thumbhash: string } | null,
    path: string,
): HappyAgentSurfacePerson {
    return {
        name,
        photo:
            photo === null
                ? null
                : {
                      url: happyAgentImageUrl(endpoint, path, photo.thumbhash),
                      thumbhash: photo.thumbhash,
                  },
    };
}

/** Reads what names someone, again until it answers; only a refusal ends it. */
export function happyAgentSurfaceNameRead<T>(
    signal: AbortSignal,
    read: () => Promise<T>,
): Promise<T> {
    return happyAgentSyncRead(signal, read, (error) => {
        if (error instanceof HappyAgentApiError && !requestRetriable(error.status)) throw error;
    });
}

/** Reads people by user ID, each once, in batches the daemon takes. */
export interface HappyAgentSurfacePeopleReader {
    /**
     * Reads everyone named who was not asked for before; `null` names nobody.
     * `again` is read even when it was, for a person whose profile changed.
     */
    request(userIds: Iterable<string | null>, again?: string): void;
}

export function happyAgentSurfacePeopleReaderCreate(deps: {
    readonly client: Pick<HappyAgentClient, "endpoint" | "getUsers">;
    /** Ends every read; aborted reads report nothing. */
    readonly signal: AbortSignal;
    /** Given the people each read found, by user ID. */
    readonly read: (people: ReadonlyMap<string, HappyAgentSurfacePerson>) => void;
}): HappyAgentSurfacePeopleReader {
    const asked = new Set<string>();
    return {
        request(userIds, again) {
            const ids: string[] = [];
            if (again !== undefined) {
                asked.add(again);
                ids.push(again);
            }
            for (const userId of userIds) {
                if (userId === null || asked.has(userId)) continue;
                asked.add(userId);
                ids.push(userId);
            }
            for (let start = 0; start < ids.length; start += USERS_BATCH_LIMIT) {
                const batch = ids.slice(start, start + USERS_BATCH_LIMIT);
                void happyAgentSurfaceNameRead(deps.signal, () =>
                    deps.client.getUsers(batch, { signal: deps.signal }),
                ).then(
                    (response) => {
                        if (deps.signal.aborted || response.users.length === 0) return;
                        const people = new Map<string, HappyAgentSurfacePerson>();
                        for (const user of response.users)
                            people.set(
                                user.id,
                                happyAgentSurfacePersonOf(
                                    deps.client.endpoint,
                                    user.name,
                                    user.photo,
                                    `/v0/users/${encodeURIComponent(user.id)}/photo`,
                                ),
                            );
                        deps.read(people);
                    },
                    () => {
                        // Someone the Happy Agent will not name stays unnamed;
                        // asking again on every update would not help.
                    },
                );
            }
        },
    };
}
