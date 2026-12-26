import { createStore } from "zustand/vanilla";
import { happyAgentSpaceIdValid, type HappyAgentSpaceLink } from "./spaceLink.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { SpaceResponse } from "./spaceApp.js";
import { spaceCatalogStoreCreate, type HappyAgentSpaceCatalogStore } from "./spaceCatalogStore.js";
import { spaceFollowCreate } from "./spaceFollow.js";
import { spacePath, spaceRead, type HappyAgentSpace } from "./spaceRead.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type { HappyAgentEntityIcon } from "../happyAgent/happyAgentTypes.js";
import {
    happyAgentEntityAvatarVersion,
    happyAgentEntityIconEqual,
    happyAgentEntityIconRead,
} from "../happyAgent/happyAgentEntityIcon.js";
import { spaceViewerStoreCreate, type HappyAgentSpaceViewerStore } from "./spaceViewerStore.js";

export interface SpaceTransport {
    readonly request: HappyCloudRequest;
    readonly response: SpaceResponse;
}
export interface SpaceNavigation {
    /** Only Spaces opened full-page on this connection. Membership is unrelated. */
    readonly opened: readonly HappyAgentSpaceLink[];
    /** What each opened Space, and each asked for with `detailsRequest`, is called. */
    readonly titles: ReadonlyMap<string, string>;
    /** Those that wear an icon of their own, as the address of its picture. */
    readonly avatars: ReadonlyMap<string, string>;
    /** Of those, the ones that wear an icon rather than a picture, as chosen. */
    readonly icons: ReadonlyMap<string, HappyAgentEntityIcon>;
    /** Those the reader may share (`canShare`), as last read. */
    readonly shareable: ReadonlySet<string>;
    /** Those whose server says the reader may not change them (`canEdit: false`). */
    readonly locked: ReadonlySet<string>;
}
/** The picture a Space wears, and which icon it is when it is one. */
export interface HappyAgentSpaceAvatar {
    readonly url: string;
    readonly icon?: HappyAgentEntityIcon;
}
export interface HappyAgentSpaces {
    get(): SpaceNavigation;
    subscribe(listener: () => void): () => void;
    /** Only an explicit navigation promotes the shortcut. History and data refreshes never do. */
    shortcutOpen(id: string, preview: boolean): void;
    shortcutRemove(id: string): void;
    /**
     * Owner input: Spaces drawn somewhere without being opened here, such as
     * those placed in the sidebar, whose title, icon and permissions are then
     * read and kept current. It never publishes in its own call, so a surface
     * may ask while it renders.
     */
    detailsRequest(ids: readonly string[]): void;
    /** The picture a Space wears, or `undefined` for none. */
    avatarOf(space: Pick<HappyAgentSpace, "id" | "avatar">): HappyAgentSpaceAvatar | undefined;
    /**
     * Renames a Space (`PATCH /v0/spaces/:id`, `capabilities.entityPictures`),
     * guarded by the version read just before, and read once more if it moved
     * meanwhile. Rejects with the server's refusal.
     */
    titleUpdate(id: string, title: string): Promise<void>;
    catalog(): HappyAgentSpaceCatalogStore;
    viewer(id: string, preview: boolean, management?: boolean): HappyAgentSpaceViewerStore;
    [Symbol.dispose](): void;
}

/** One connection’s catalog and its addressed viewers. Neither reads until shown. */
export function happyAgentSpacesCreate(
    transport: SpaceTransport,
    sync: HappyAgentSync,
    /** Where the server serves Space icons from. */
    endpoint: string,
): HappyAgentSpaces {
    let catalog: HappyAgentSpaceCatalogStore | undefined;
    const viewers = new Map<string, HappyAgentSpaceViewerStore>();
    const state = createStore<SpaceNavigation>()(() => ({
        opened: [],
        titles: new Map(),
        avatars: new Map(),
        icons: new Map(),
        shareable: new Set(),
        locked: new Set(),
    }));
    /** Spaces drawn without being opened here, whose details are kept as an opened one's are. */
    const wanted = new Set<string>();
    /** Reads of newly wanted Spaces, which live as long as this does. */
    const life = new AbortController();
    let listening = 0;
    const kept = (id: string): boolean =>
        wanted.has(id) || state.getState().opened.some((entry) => entry.spaceId === id);
    const avatarOf = (
        space: Pick<HappyAgentSpace, "id" | "avatar">,
    ): HappyAgentSpaceAvatar | undefined => {
        if (space.avatar == null) return undefined;
        const icon = happyAgentEntityIconRead(space.avatar);
        return {
            url: happyAgentImageUrl(
                endpoint,
                `/${spacePath(space.id)}/avatar`,
                happyAgentEntityAvatarVersion(space.avatar),
            ),
            ...(icon === undefined ? {} : { icon }),
        };
    };
    /** Keeps what a read said of a Space: its title, its icon, and what the reader may do. */
    const detailKeep = (id: string, space: HappyAgentSpace): void => {
        if (life.signal.aborted || !kept(id)) return;
        const { titles, avatars, icons, shareable, locked } = state.getState();
        const canShare = space.canShare === true;
        const isLocked = space.canEdit === false;
        const worn = avatarOf(space);
        const avatar = worn?.url;
        const icon = worn?.icon;
        const iconSame = happyAgentEntityIconEqual(icons.get(id), icon);
        if (
            titles.get(id) === space.title &&
            avatars.get(id) === avatar &&
            iconSame &&
            shareable.has(id) === canShare &&
            locked.has(id) === isLocked
        )
            return;
        const nextLocked = new Set(locked);
        if (isLocked) nextLocked.add(id);
        else nextLocked.delete(id);
        const nextShareable = new Set(shareable);
        if (canShare) nextShareable.add(id);
        else nextShareable.delete(id);
        const nextAvatars = new Map(avatars);
        if (avatar === undefined) nextAvatars.delete(id);
        else nextAvatars.set(id, avatar);
        let nextIcons = icons;
        if (!iconSame) {
            const changed = new Map(icons);
            if (icon === undefined) changed.delete(id);
            else changed.set(id, icon);
            nextIcons = changed;
        }
        state.setState({
            titles: new Map(titles).set(id, space.title),
            avatars: nextAvatars,
            icons: nextIcons,
            shareable: nextShareable,
            locked: nextLocked,
        });
    };
    /** Forgets what was read of a Space, and with `closed` its shortcut too. */
    const detailForget = (id: string, closed: boolean) => {
        const { opened, titles, avatars, icons, shareable, locked } = state.getState();
        if (!titles.has(id) && !opened.some((entry) => entry.spaceId === id)) return;
        const nextTitles = new Map(titles);
        nextTitles.delete(id);
        const nextAvatars = new Map(avatars);
        nextAvatars.delete(id);
        const nextIcons = new Map(icons);
        nextIcons.delete(id);
        const nextShareable = new Set(shareable);
        nextShareable.delete(id);
        const nextLocked = new Set(locked);
        nextLocked.delete(id);
        state.setState({
            titles: nextTitles,
            avatars: nextAvatars,
            icons: nextIcons,
            shareable: nextShareable,
            locked: nextLocked,
            ...(closed ? { opened: opened.filter((entry) => entry.spaceId !== id) } : {}),
        });
    };
    const shortcutRemove = (id: string) => {
        const { opened } = state.getState();
        if (!opened.some((entry) => entry.spaceId === id)) return;
        // One still drawn elsewhere keeps its name and icon there.
        if (wanted.has(id))
            state.setState({ opened: opened.filter((entry) => entry.spaceId !== id) });
        else detailForget(id, true);
    };
    /** Reads one Space's details; one the reader cannot see any more is forgotten. */
    const detailRead = async (id: string, signal: AbortSignal): Promise<void> => {
        try {
            const answer = await transport.request(
                "GET",
                spacePath(id),
                undefined,
                undefined,
                signal,
            );
            if (!signal.aborted) detailKeep(id, spaceRead(answer, id));
        } catch (error) {
            if (
                !signal.aborted &&
                error instanceof HappyCloudRequestRefusal &&
                [401, 403, 404, 410].includes(error.status)
            )
                detailForget(id, true);
        }
    };
    // The active viewer follows its own version. Other open rows only need metadata,
    // and never cause an app, SDK bundle or Memory grant to load in the background.
    const follow = spaceFollowCreate(
        sync,
        async (signal) => {
            const { opened } = state.getState();
            for (const item of opened) {
                if (signal.aborted) return;
                if (viewers.get(`false:${item.spaceId}:${item.preview}`)?.get().page) continue;
                if (!kept(item.spaceId)) continue;
                await detailRead(item.spaceId, signal);
            }
            for (const id of wanted) {
                if (signal.aborted) return;
                if (!opened.some((entry) => entry.spaceId === id)) await detailRead(id, signal);
            }
        },
        () => undefined,
    );
    return {
        get: state.getState,
        subscribe(listener) {
            const release = follow.subscribe(state.subscribe(listener));
            listening += 1;
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listening -= 1;
                release();
            };
        },
        shortcutOpen(id, preview) {
            if (!happyAgentSpaceIdValid(id)) return;
            const { opened } = state.getState();
            if (opened[0]?.spaceId === id && opened[0].preview === preview) return;
            state.setState({
                opened: [
                    { spaceId: id, preview },
                    ...opened.filter((entry) => entry.spaceId !== id),
                ],
            });
        },
        shortcutRemove,
        detailsRequest(ids) {
            for (const id of ids) {
                if (wanted.has(id) || !happyAgentSpaceIdValid(id)) continue;
                wanted.add(id);
                // Before anything listens, the follow's first read covers it.
                if (listening > 0 && !state.getState().titles.has(id))
                    void detailRead(id, life.signal);
            }
        },
        avatarOf,
        async titleUpdate(id, title) {
            const attempt = async (): Promise<void> => {
                const { version } = spaceRead(await transport.request("GET", spacePath(id)), id);
                const answer = await transport.request(
                    "PATCH",
                    spacePath(id),
                    { title },
                    {
                        "If-Match": version,
                    },
                );
                detailKeep(id, spaceRead(answer, id));
            };
            try {
                await attempt();
            } catch (error) {
                if (!(error instanceof HappyCloudRequestRefusal) || error.status !== 409)
                    throw error;
                await attempt();
            }
        },
        catalog: () => (catalog ??= spaceCatalogStoreCreate(transport.request, sync)),
        viewer(id, preview, management = false) {
            const key = `${management}:${id}:${preview}`;
            const held = viewers.get(key);
            if (held) return held;
            const store = spaceViewerStoreCreate(
                {
                    ...transport,
                    sync,
                    management,
                    detailRead(space) {
                        if (!management) detailKeep(id, space);
                    },
                    removed: () => detailForget(id, true),
                },
                id,
                preview,
            );
            viewers.set(key, store);
            return store;
        },
        [Symbol.dispose]() {
            life.abort();
            wanted.clear();
            follow[Symbol.dispose]();
            catalog?.[Symbol.dispose]();
            for (const store of viewers.values()) store[Symbol.dispose]();
            viewers.clear();
            state.setState({
                opened: [],
                titles: new Map(),
                avatars: new Map(),
                icons: new Map(),
                shareable: new Set(),
                locked: new Set(),
            });
        },
    };
}
