import type { HappyAgentSpaceLink } from "./spaceLink.js";
import { createStore } from "zustand/vanilla";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { entitiesSettle } from "../happyAgentConnection/projection.js";
import type { UserError } from "../types.js";
import { spaceFollowCreate } from "./spaceFollow.js";
import {
    spacePageRead,
    spacePath,
    spaceMembershipRead,
    type HappyAgentSpace,
} from "./spaceRead.js";

export type SpaceFilter = "all" | "joined" | "available";
export interface SpaceCatalogSnapshot {
    readonly management?: HappyAgentSpaceLink;
    readonly query: string;
    readonly filter: SpaceFilter;
    readonly spaces: readonly HappyAgentSpace[];
    readonly hasMore: boolean;
    readonly loading: boolean;
    readonly loadingMore: boolean;
    readonly changing: ReadonlySet<string>;
    readonly error?: UserError;
    readonly actionError?: UserError;
}

export interface HappyAgentSpaceCatalogStore {
    get(): SpaceCatalogSnapshot;
    subscribe(listener: () => void): () => void;
    managementOpen(spaceId: string, preview: boolean): void;
    managementClose(): void;
    queryUpdate(value: string): void;
    filterUpdate(filter: SpaceFilter): void;
    spacesMore(): void;
    membershipUpdate(id: string, joined: boolean): void;
    errorDismiss(): void;
    [Symbol.dispose](): void;
}

export async function spaceMembershipUpdate(
    request: HappyCloudRequest,
    id: string,
    joined: boolean,
): Promise<boolean> {
    return spaceMembershipRead(
        await request("POST", `${spacePath(id)}/${joined ? "join" : "leave"}`, {}),
        id,
    );
}

export function spaceCatalogStoreCreate(
    request: HappyCloudRequest,
    sync: HappyAgentSync,
): HappyAgentSpaceCatalogStore {
    const state = createStore<SpaceCatalogSnapshot>()(() => ({
        query: "",
        filter: "all",
        spaces: [],
        hasMore: false,
        loading: true,
        loadingMore: false,
        changing: new Set(),
    }));
    let disposed = false;
    let pages = 1;
    let cursor: string | null = null;
    const follow = spaceFollowCreate(
        sync,
        async (signal) => {
            const { query, filter, loadingMore, spaces, error } = state.getState();
            const next = new Map<string, HappyAgentSpace>();
            let after = loadingMore ? cursor : null;
            if (loadingMore) for (const item of spaces) next.set(item.id, item);
            // Read back the whole visible range on a hint. A membership or access change
            // can remove an item even from an older page, or move a page boundary.
            const requested = loadingMore ? 1 : pages;
            let unread = loadingMore ? error : undefined;
            for (let page = 0; page < requested; page++) {
                const params = new URLSearchParams({ limit: "50" });
                if (query.trim()) params.set("q", query.trim());
                if (filter !== "all") params.set("joined", String(filter === "joined"));
                if (after) params.set("pageCursor", after);
                const answer = spacePageRead(
                    await request("GET", `v0/spaces?${params}`, undefined, undefined, signal),
                );
                if (signal.aborted) return;
                for (const item of answer.spaces) next.set(item.id, item);
                unread ??= answer.unread;
                after = answer.nextPageCursor;
                if (!after) break;
            }
            if (loadingMore) pages++;
            cursor = after;
            state.setState({
                spaces: entitiesSettle(state.getState().spaces, [...next.values()]),
                loading: false,
                loadingMore: false,
                hasMore: !!cursor,
                // Spaces this app cannot read are left out, but never pass for having none.
                error: next.size === 0 ? unread : undefined,
            });
        },
        (error) => state.setState({ loading: false, loadingMore: false, error }),
    );
    const criteriaChange = (query: string, filter: SpaceFilter) => {
        const previous = state.getState();
        if (disposed || (previous.query === query && previous.filter === filter)) return;
        pages = 1;
        cursor = null;
        state.setState({
            query,
            filter,
            spaces: [],
            loading: true,
            loadingMore: false,
            hasMore: false,
            error: undefined,
        });
        follow.queryChanged(query !== previous.query && !!query.trim());
    };
    return {
        get: state.getState,
        subscribe: (listener) => follow.subscribe(state.subscribe(listener)),
        managementOpen(spaceId, preview) {
            if (!disposed) state.setState({ management: { spaceId, preview } });
        },
        managementClose() {
            state.setState({ management: undefined });
        },
        queryUpdate: (query) => criteriaChange(query, state.getState().filter),
        filterUpdate: (filter) => criteriaChange(state.getState().query, filter),
        spacesMore() {
            const current = state.getState();
            if (disposed || !cursor || current.loadingMore) return;
            follow.cancel();
            state.setState({ loadingMore: true });
            follow.load();
        },
        membershipUpdate(id, joined) {
            const current = state.getState();
            if (disposed || current.changing.has(id)) return;
            state.setState({ changing: new Set(current.changing).add(id), actionError: undefined });
            void spaceMembershipUpdate(request, id, joined)
                .then(
                    (confirmed) => {
                        if (disposed) return;
                        const { spaces, filter } = state.getState();
                        const shown = filter === "all" || confirmed === (filter === "joined");
                        state.setState({
                            spaces: shown
                                ? spaces.map((item) =>
                                      item.id === id ? { ...item, joined: confirmed } : item,
                                  )
                                : spaces.filter((item) => item.id !== id),
                        });
                        follow.load();
                    },
                    (error: unknown) => {
                        if (!disposed) state.setState({ actionError: happyAgentUserError(error) });
                    },
                )
                .finally(() => {
                    if (disposed) return;
                    const changing = new Set(state.getState().changing);
                    changing.delete(id);
                    state.setState({ changing });
                });
        },
        errorDismiss: () => state.setState({ actionError: undefined }),
        [Symbol.dispose]() {
            disposed = true;
            follow[Symbol.dispose]();
        },
    };
}
