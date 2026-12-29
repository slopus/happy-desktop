import { cloudRetryable } from "../happyAgentConnection/cloudRequest.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { t } from "happy-desktop-i18n";
import { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import {
    HAPPY_AGENT_SIDEBAR_FOLDER_NAME_DEFAULT,
    HAPPY_AGENT_SIDEBAR_SPLIT_RATIO,
    happyAgentSidebarFolderIdOf,
    happyAgentSidebarFolderKey,
    happyAgentSidebarItemRenamed,
    happyAgentSidebarItemsPlaced,
    happyAgentSidebarLayoutRead,
    happyAgentSidebarLinkKey,
    happyAgentSidebarOpApply,
    happyAgentSidebarOpRequest,
    happyAgentSidebarSharesSeen,
    happyAgentSidebarSplitIdOf,
    happyAgentSidebarSplitKey,
    happyAgentSidebarSplitOf,
    type HappyAgentSidebarFolder,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarShared,
    type HappyAgentSidebarLayout,
    type HappyAgentSidebarLink,
    type HappyAgentSidebarOp,
    type HappyAgentSidebarSpace,
    type HappyAgentSidebarSplitSide,
    type HappyAgentSidebarVisitKey,
    type HappyAgentSidebarWidgetKind,
} from "./happyAgentSidebarLayout.js";
import { HAPPY_AGENT_NETWORK_FAILURE_CODES, happyAgentUserError } from "./happyAgentSupport.js";

export interface HappyAgentSidebarLayoutSnapshot {
    /** `loading` until the server's layout has been read; a default Home is drawn meanwhile. */
    readonly status: "loading" | "ready";
    /**
     * Every space, in the order they are swiped through, with the reader's own
     * changes not yet answered laid over the server's. Never empty.
     */
    readonly spaces: readonly HappyAgentSidebarSpace[];
    /** The space this window shows: its own choice, never kept anywhere. */
    readonly space: HappyAgentSidebarSpace;
    /**
     * What people shared with the reader, by item, with the ones the reader
     * opened here no longer new. Keeps its identity while nothing in it changes.
     */
    readonly shared: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>;
    /** Whether this server joins two items side by side; without it no split is offered. */
    readonly splitsOffered: boolean;
    /**
     * Every folder standing in one of the reader's spaces, by ID, with the
     * reader's own changes laid over. Keeps its identity while none changes.
     */
    readonly folders: ReadonlyMap<string, HappyAgentSidebarFolder>;
    /** Every link in the reader's sidebar, by ID. Keeps its identity while none changes. */
    readonly links: ReadonlyMap<string, HappyAgentSidebarLink>;
    /** Whether this server groups items into folders; without it no folder is offered. */
    readonly foldersOffered: boolean;
    /** Whether a folder can be shared with people; without it no folder offers Share. */
    readonly folderSharesOffered: boolean;
    /** Whether a folder takes a picture of its own; without it no folder offers one. */
    readonly folderAvatarsOffered: boolean;
    /** The last change the server refused or could not be reached for. */
    readonly failure?: UserError;
}

/**
 * One member's new sidebar on one server, as the server lays it out and
 * orders it (happy-cluster `docs/sidebar-layout.md`). Every action applies to
 * the shown space; it shows at once, is sent in order under one mutation ID
 * for all its attempts, and the server's answer settles it. Raising what the
 * person writes in is the server's: nothing here does it.
 */
export interface HappyAgentSidebarLayoutStore {
    get(): HappyAgentSidebarLayoutSnapshot;
    subscribe(listener: () => void): () => void;
    spaceActivate(spaceId: string): void;
    /** Shows the next space, or the previous one; a swipe past either end goes nowhere. */
    spaceStep(direction: 1 | -1): void;
    /** Adds a space and shows it. */
    spaceCreate(): void;
    spaceRename(spaceId: string, name: string): void;
    spaceMove(spaceId: string, afterSpaceId: string | null): void;
    spaceRemove(spaceId: string): void;
    widgetCreate(kind: HappyAgentSidebarWidgetKind): void;
    widgetRemove(widgetId: string): void;
    widgetMove(widgetId: string, afterWidgetId: string | null): void;
    /**
     * Pins an item at the end of the shown space's first widget of `kind`,
     * adding one after the last widget when it has none.
     */
    itemPin(key: HappyAgentSidebarItemKey, kind: HappyAgentSidebarWidgetKind): void;
    /** Pins an item in a widget of its own, added after another one or first for `null`. */
    itemPinApart(
        key: HappyAgentSidebarItemKey,
        kind: HappyAgentSidebarWidgetKind,
        afterWidgetId: string | null,
    ): void;
    /** To the top of the shown space's recents. */
    itemUnpin(key: HappyAgentSidebarItemKey): void;
    itemRemove(key: HappyAgentSidebarItemKey): void;
    /** Into a widget, or the recents for `null`, after another item or first for `null`. */
    itemMove(
        key: HappyAgentSidebarItemKey,
        widgetId: string | null,
        afterKey: HappyAgentSidebarItemKey | null,
    ): void;
    /**
     * The person opened something, from anywhere: the server is told every
     * time (`POST /v0/sidebar/entries/open`, no space), and in every space it
     * joins the top of the recents unless it already stands there; one
     * hidden there is shown again.
     */
    itemVisited(key: HappyAgentSidebarVisitKey): void;
    /**
     * An item is being made here, and the server places it as it makes it. It
     * stands on top of every space's recents at once, and stays until a layout
     * from after `made` says where it is, or leaves when `made` rejects. The
     * server knows nothing of it before then, so a visit to it is not sent and
     * other changes naming it wait.
     */
    itemCreating(key: `task:${string}`, made: Promise<unknown>): void;
    /**
     * Joins `key` onto `onto`: a split of the two stands where `onto` stood,
     * with `key` on `side`. Nothing on a server without splits.
     */
    splitCreate(
        key: HappyAgentSidebarItemKey,
        onto: HappyAgentSidebarItemKey,
        side: HappyAgentSidebarSplitSide,
    ): void;
    /** Gives a split's leading pane this share of the width, within the ratio's bounds. */
    splitResize(splitId: string, ratio: number): void;
    /** Swaps a split's two sides. */
    splitSwap(splitId: string): void;
    /** Separates a split: its leading item takes its place, the trailing one right after it. */
    splitSeparate(splitId: string): void;
    /**
     * Groups `items` of the shown space into a new folder called `name`,
     * standing where the first of them stood; with none, an empty folder on
     * top of the recents. Nothing on a server without folders.
     */
    folderCreate(items: readonly HappyAgentSidebarItemKey[], name: string): void;
    /**
     * A folder was opened from its link: it joins the top of the shown
     * space's recents unless it already stands there, and one hidden there
     * is shown again. Nothing on a server without folders.
     */
    folderOpen(folderId: string): void;
    /** Renames a folder, for everyone who has it. */
    folderRename(folderId: string, name: string): void;
    /**
     * Puts an item into a folder from where it stands in the shown space, or
     * moves one already in it: after another item, first for `null`, or last
     * for `undefined`. The order is everyone's.
     */
    folderItemMove(
        folderId: string,
        key: HappyAgentSidebarItemKey,
        afterKey?: HappyAgentSidebarItemKey | null,
    ): void;
    /** Takes an item out of a folder, for everyone; it stands right after the folder here. */
    folderItemRemove(folderId: string, key: HappyAgentSidebarItemKey): void;
    /** Ungroups a folder, for everyone: wherever it stands, its items take its place. */
    folderDelete(folderId: string): void;
    /** Deletes a link from everywhere it stands; `itemRemove` only takes it out of the shown space. */
    linkDelete(linkId: string): void;
    /**
     * Shares a folder with people (`POST /v0/shares`), under one mutation ID
     * for all its attempts: it stands on top of their recents, marked new.
     * Rejects with a displayable error where it was refused or never reached
     * the server, or the server has not named the folder yet.
     */
    folderShare(folderId: string, userIds: readonly string[]): Promise<void>;
    /**
     * A shared item is on screen: it stops being new at once, and the server
     * is told (`POST /v0/shares/seen`) unless it already knew. Nothing for an
     * item nobody shared, or one already seen.
     */
    itemSeen(key: HappyAgentSidebarItemKey): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

interface Queued {
    readonly op: HappyAgentSidebarOp;
    readonly mutationId: string;
}

const EVENTS = ["sidebar.updated"] as const;
/** How often a change the server answered with an error of its own is sent. */
const RETRIES = 3;
/** A request with no answer for this long never reached the server. */
const RESPONSE_MS = 30_000;
/** IDs given to a space, widget or split made here, until the server names it. */
const LOCAL_PREFIX = "local-";

/** Whether the server has named a folder: one just made here has no route of its own yet. */
export function happyAgentSidebarFolderSaved(folderId: string): boolean {
    return !folderId.startsWith(LOCAL_PREFIX);
}
const noop = () => undefined;

/** What is drawn before the server has answered: the Home every member starts with. */
const SHARED_NONE: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared> = new Map();

const FOLDERS_NONE: ReadonlyMap<string, HappyAgentSidebarFolder> = new Map();

const LINKS_NONE: ReadonlyMap<string, HappyAgentSidebarLink> = new Map();

const LAYOUT_LOADING: HappyAgentSidebarLayout = {
    revision: -1,
    shared: SHARED_NONE,
    folders: FOLDERS_NONE,
    links: LINKS_NONE,
    spaces: [
        {
            id: "home",
            name: "Home",
            widgets: [
                {
                    id: "home-pinned",
                    kind: "list",
                    items: ["nav:activity", "nav:artifacts", "nav:automations"],
                },
            ],
            recents: [],
            splits: [],
            hidden: [],
        },
    ],
};

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish(): void {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

/**
 * Whether the server was never reached, rather than having answered with an error: no answer at
 * all, or a gateway's word that it could not get through.
 */
function serverUnreached(error: unknown): boolean {
    if (!(error instanceof HappyCloudRequestRefusal)) return true;
    if (error.code !== undefined) return HAPPY_AGENT_NETWORK_FAILURE_CODES.has(error.code);
    return error.status === 502 || error.status === 503 || error.status === 504;
}

/**
 * An op with the IDs it names read through `idOf`, so one queued before a
 * creation was answered names what the server made.
 */
function opRenamed(op: HappyAgentSidebarOp, idOf: (id: string) => string): HappyAgentSidebarOp {
    switch (op.kind) {
        case "spaceCreate":
            return op;
        case "spaceMove":
            return {
                ...op,
                spaceId: idOf(op.spaceId),
                afterSpaceId: op.afterSpaceId === null ? null : idOf(op.afterSpaceId),
            };
        case "widgetMove":
            return {
                ...op,
                spaceId: idOf(op.spaceId),
                widgetId: idOf(op.widgetId),
                afterWidgetId: op.afterWidgetId === null ? null : idOf(op.afterWidgetId),
            };
        case "widgetCreate":
            return {
                ...op,
                spaceId: idOf(op.spaceId),
                afterWidgetId: op.afterWidgetId === null ? null : idOf(op.afterWidgetId),
            };
        case "widgetRemove":
            return { ...op, spaceId: idOf(op.spaceId), widgetId: idOf(op.widgetId) };
        case "itemMove":
            return {
                ...op,
                spaceId: idOf(op.spaceId),
                widgetId: op.widgetId === null ? null : idOf(op.widgetId),
                item: happyAgentSidebarItemRenamed(op.item, idOf),
                ...(op.afterItem
                    ? { afterItem: happyAgentSidebarItemRenamed(op.afterItem, idOf) }
                    : {}),
            };
        case "itemRemove":
        case "itemOpen":
            return {
                ...op,
                spaceId: idOf(op.spaceId),
                item: happyAgentSidebarItemRenamed(op.item, idOf),
            };
        case "itemVisit":
        case "linkDelete":
            return op;
        case "splitResize":
        case "splitArrange":
        case "splitRemove":
            return { ...op, spaceId: idOf(op.spaceId), splitId: idOf(op.splitId) };
        case "folderRename":
        case "folderDelete":
            return { ...op, folderId: idOf(op.folderId) };
        case "folderItemMove":
        case "folderItemRemove":
            return { ...op, spaceId: idOf(op.spaceId), folderId: idOf(op.folderId) };
        default:
            return { ...op, spaceId: idOf(op.spaceId) };
    }
}

/** Whether an op still names something made here that the server never named. */
function opUnnamed(op: HappyAgentSidebarOp): boolean {
    if (op.kind === "spaceCreate" || op.kind === "itemVisit" || op.kind === "linkDelete")
        return false;
    if (op.kind === "folderRename" || op.kind === "folderDelete")
        return op.folderId.startsWith(LOCAL_PREFIX);
    const madeOf = (key: HappyAgentSidebarItemKey) =>
        happyAgentSidebarSplitIdOf(key) ?? happyAgentSidebarFolderIdOf(key) ?? "";
    const ids = [
        op.spaceId,
        ...(op.kind === "widgetMove" || op.kind === "widgetRemove" ? [op.widgetId] : []),
        ...(op.kind === "widgetCreate" && op.afterWidgetId !== null ? [op.afterWidgetId] : []),
        ...(op.kind === "itemMove" && op.widgetId !== null ? [op.widgetId] : []),
        ...(op.kind === "itemMove" || op.kind === "itemRemove" || op.kind === "itemOpen"
            ? [madeOf(op.item)]
            : []),
        ...(op.kind === "itemMove" && op.afterItem ? [madeOf(op.afterItem)] : []),
        ...(op.kind === "folderItemMove" || op.kind === "folderItemRemove" ? [op.folderId] : []),
        ...(op.kind === "splitResize" || op.kind === "splitArrange" || op.kind === "splitRemove"
            ? [op.splitId]
            : []),
    ];
    return ids.some((id) => id.startsWith(LOCAL_PREFIX));
}

/**
 * What an op names that another op's outcome can depend on: items, and the
 * widgets, splits and folders they stand in, a split or folder by its bare ID.
 */
function opNames(op: HappyAgentSidebarOp): string[] {
    const {
        kind: _kind,
        spaceId: _space,
        name: _name,
        ...named
    } = { spaceId: "", name: "", ...op };
    return Object.values(named)
        .flat()
        .flatMap((value) =>
            typeof value === "string" ? [value.replace(/^(?:split|folder|link):/, "")] : [],
        );
}

/** Whether a layout says where an item is, in any space: standing somewhere, or taken out. */
const layoutHolds = (layout: HappyAgentSidebarLayout, item: HappyAgentSidebarItemKey): boolean =>
    layout.spaces.some(
        (space) =>
            space.hidden.includes(item) ||
            happyAgentSidebarItemsPlaced(space, layout.folders).includes(item),
    );

const spacesSame = (left: HappyAgentSidebarSpace, right: HappyAgentSidebarSpace): boolean =>
    JSON.stringify(left) === JSON.stringify(right);

const describedSame = <T>(left: ReadonlyMap<string, T>, right: ReadonlyMap<string, T>): boolean =>
    left.size === right.size &&
    [...left].every(
        ([id, value]) => JSON.stringify(value) === JSON.stringify(right.get(id) ?? null),
    );

const sharedSame = (
    left: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>,
    right: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>,
): boolean =>
    left.size === right.size &&
    [...left].every(([item, share]) => {
        const other = right.get(item);
        return (
            other !== undefined &&
            other.byUserId === share.byUserId &&
            other.at === share.at &&
            other.message === share.message &&
            other.new === share.new &&
            other.title === share.title
        );
    });

/**
 * The constructor opens nothing. The first subscriber follows
 * `sidebar.updated` and reads `GET /v0/sidebar`, again whenever an event names
 * a newer revision; every answer, a change's included, is kept only when its
 * revision is not older than what is held.
 */
export function happyAgentSidebarLayoutStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves folders' pictures from. */
    readonly endpoint: string;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    /** Whether the server joins items into splits (`capabilities.sidebarSplits`). */
    readonly splitsOffered: () => boolean;
    /** Whether the server groups items into folders (`capabilities.sidebarFolders`). */
    readonly foldersOffered: () => boolean;
    /** Whether the server shares folders with people (`capabilities.sidebarFolderShares`). */
    readonly folderSharesOffered: () => boolean;
    /** Whether the server keeps folders' pictures (`capabilities.sidebarFolderAvatars`). */
    readonly folderAvatarsOffered: () => boolean;
}): HappyAgentSidebarLayoutStore {
    const { request, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let confirmed: HappyAgentSidebarLayout | undefined;
    /** The newest revision the server announced; reads go on until they hold it. */
    let announced = -1;
    let refresh = false;
    let queue: Queued[] = [];
    let writing = false;
    let reading: AbortSignal | undefined;
    let following: AbortController | undefined;
    let spaceChosen: string | undefined;
    let failure: UserError | undefined;
    /** The space shown when each space made here was asked for, to go back to if it is refused. */
    const spaceBefore = new Map<string, string>();
    /** What the server named the things made here, by the ID they were shown under. */
    const named = new Map<string, string>();
    const idOf = (id: string): string => named.get(id) ?? id;
    /** The shares the reader opened here, by item and when each was made. */
    const seen = new Map<HappyAgentSidebarItemKey, number>();
    /** Items seen before the server's layout was first read, to settle once it is. */
    const seenEarly = new Set<HappyAgentSidebarItemKey>();
    /** Items made here that no layout held says the place of yet, and whether the server has made each. */
    const creating = new Map<`task:${string}`, "making" | "made">();

    /** The server's layout, the items being made on top of it, and the queued changes over both. */
    const layoutShown = (): HappyAgentSidebarLayout =>
        happyAgentSidebarSharesSeen(
            [
                ...[...creating.keys()].map((item) => ({ kind: "itemVisit" as const, item })),
                ...queue.map(({ op }) => op),
            ].reduce(
                (layout, op) => happyAgentSidebarOpApply(layout, op),
                confirmed ?? LAYOUT_LOADING,
            ),
            seen,
        );

    let snapshot: HappyAgentSidebarLayoutSnapshot = {
        status: "loading",
        spaces: LAYOUT_LOADING.spaces,
        space: LAYOUT_LOADING.spaces[0]!,
        shared: SHARED_NONE,
        splitsOffered: deps.splitsOffered(),
        folders: FOLDERS_NONE,
        links: LINKS_NONE,
        foldersOffered: deps.foldersOffered(),
        folderSharesOffered: deps.folderSharesOffered(),
        folderAvatarsOffered: deps.folderAvatarsOffered(),
    };

    /** Recomputes the snapshot; spaces that did not change keep their identity, so nothing showing them redraws. */
    const publish = (): void => {
        const before = new Map(snapshot.spaces.map((space) => [space.id, space]));
        const shown = layoutShown();
        const shared = sharedSame(snapshot.shared, shown.shared) ? snapshot.shared : shown.shared;
        const folders = describedSame(snapshot.folders, shown.folders)
            ? snapshot.folders
            : shown.folders;
        const links = describedSame(snapshot.links, shown.links) ? snapshot.links : shown.links;
        const kept = shown.spaces.map((space) => {
            const was = before.get(space.id);
            return was && spacesSame(was, space) ? was : space;
        });
        const spaces =
            kept.length === snapshot.spaces.length &&
            kept.every((space, index) => space === snapshot.spaces[index])
                ? snapshot.spaces
                : kept;
        const space = spaces.find((entry) => entry.id === spaceChosen) ?? spaces[0]!;
        const status = confirmed ? "ready" : "loading";
        const splitsOffered = deps.splitsOffered();
        const foldersOffered = deps.foldersOffered();
        const folderSharesOffered = deps.folderSharesOffered();
        const folderAvatarsOffered = deps.folderAvatarsOffered();
        if (
            spaces === snapshot.spaces &&
            space === snapshot.space &&
            shared === snapshot.shared &&
            folders === snapshot.folders &&
            links === snapshot.links &&
            status === snapshot.status &&
            splitsOffered === snapshot.splitsOffered &&
            foldersOffered === snapshot.foldersOffered &&
            folderSharesOffered === snapshot.folderSharesOffered &&
            folderAvatarsOffered === snapshot.folderAvatarsOffered &&
            failure === snapshot.failure
        )
            return;
        snapshot = {
            status,
            spaces,
            space,
            shared,
            splitsOffered,
            folders,
            links,
            foldersOffered,
            folderSharesOffered,
            folderAvatarsOffered,
            ...(failure ? { failure } : {}),
        };
        for (const listener of listeners) listener();
    };

    const adopt = (held: HappyAgentSidebarLayout): void => {
        if (confirmed !== undefined && held.revision < confirmed.revision) return;
        confirmed = held;
        for (const item of creating.keys()) if (layoutHolds(held, item)) creating.delete(item);
        // What was opened before the layout was known is seen now that it is.
        for (const item of seenEarly) {
            const share = held.shared.get(item);
            if (share?.new) {
                seen.set(item, share.at);
                void seenSend(item);
            }
        }
        seenEarly.clear();
    };

    /** Reads the layout once more, and on until it holds the newest revision announced. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (reading === signal) return;
        reading = signal;
        void (async () => {
            let wait = 1_000;
            try {
                do {
                    refresh = false;
                    const before = confirmed?.revision ?? -1;
                    const made = [...creating].filter(([, state]) => state === "made");
                    const held = await happyAgentSyncRead(
                        signal,
                        async () =>
                            happyAgentSidebarLayoutRead(
                                deps.endpoint,
                                await request("GET", "v0/sidebar", undefined, undefined, signal),
                            ),
                        noop,
                    );
                    if (signal.aborted) return;
                    if (held !== undefined) {
                        adopt(held);
                        // Read after these were made, it has the last word on them.
                        for (const [item] of made) creating.delete(item);
                    }
                    publish();
                    // A read from before the change announced: once more, a little later.
                    if (
                        (confirmed?.revision ?? -1) <= before &&
                        (confirmed?.revision ?? -1) < announced
                    ) {
                        await pause(wait, signal);
                        wait = Math.min(wait * 2, 30_000);
                    }
                } while (!signal.aborted && (refresh || (confirmed?.revision ?? -1) < announced));
            } finally {
                if (reading === signal) reading = undefined;
            }
        })().catch(noop);
    };

    /**
     * The first queued change that can go: not one naming an item still being
     * made, nor one after it naming anything it does.
     */
    const queueNext = (): Queued | undefined => {
        const waiting = new Set<string>(
            [...creating].flatMap(([item, state]) => (state === "making" ? [item] : [])),
        );
        return queue.find(({ op }) => {
            const names = opNames(op);
            if (!names.some((name) => waiting.has(name))) return true;
            for (const name of names) waiting.add(name);
            return false;
        });
    };

    /**
     * Sends one change, repeated with the same body until the server answers it. Losing the
     * connection is no refusal, so it is waited out; an error the server itself answers with is
     * tried again only a few times.
     */
    const send = async (method: string, path: string, body?: unknown): Promise<unknown> => {
        let answered = 0;
        for (let wait = 500; ; wait = Math.min(wait * 2, 5_000)) {
            try {
                return await request(
                    method,
                    path,
                    body,
                    undefined,
                    AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
                );
            } catch (caught) {
                life.signal.throwIfAborted();
                if (!serverUnreached(caught)) {
                    answered += 1;
                    if (!cloudRetryable(caught) || answered >= RETRIES) throw caught;
                }
                await pause(wait, life.signal);
                life.signal.throwIfAborted();
            }
        }
    };

    /** Sends the queued changes one at a time, in the order they were made. */
    const write = async (): Promise<void> => {
        if (writing) return;
        writing = true;
        try {
            while (!life.signal.aborted) {
                const head = queueNext();
                if (head === undefined) return;
                if (opUnnamed(head.op)) {
                    // It names a space, widget or split the server refused to make: nowhere to send it.
                    queue = queue.filter((entry) => entry !== head);
                    publish();
                    continue;
                }
                const sent = happyAgentSidebarOpRequest(head.op, head.mutationId, idOf);
                let answer: unknown;
                let error: unknown;
                try {
                    answer = await send(sent.method, sent.path, sent.body);
                } catch (caught) {
                    error = caught;
                }
                if (life.signal.aborted) return;
                const held = happyAgentSidebarLayoutRead(deps.endpoint, answer);
                if (held !== undefined) adopt(held);
                // A creation answers with what the server named it; later changes follow it.
                const answered = answer as {
                    spaceId?: unknown;
                    widgetId?: unknown;
                    splitId?: unknown;
                    folderId?: unknown;
                } | null;
                if (head.op.kind === "spaceCreate" && typeof answered?.spaceId === "string") {
                    named.set(head.op.spaceId, answered.spaceId);
                    if (spaceChosen === head.op.spaceId) spaceChosen = answered.spaceId;
                }
                if (head.op.kind === "spaceCreate") {
                    const id = head.op.spaceId;
                    const before = spaceBefore.get(id);
                    spaceBefore.delete(id);
                    if (!named.has(id) && before !== undefined) {
                        // Refused, it goes, and the reader is back where they were.
                        if (spaceChosen === id) spaceChosen = idOf(before);
                        for (const [made, from] of spaceBefore)
                            if (from === id) spaceBefore.set(made, before);
                    }
                }
                if (head.op.kind === "widgetCreate" && typeof answered?.widgetId === "string")
                    named.set(head.op.widgetId, answered.widgetId);
                if (head.op.kind === "splitCreate" && typeof answered?.splitId === "string")
                    named.set(head.op.splitId, answered.splitId);
                if (head.op.kind === "folderCreate" && typeof answered?.folderId === "string")
                    named.set(head.op.folderId, answered.folderId);
                queue = queue
                    .filter((entry) => entry !== head)
                    .map((entry) => ({ ...entry, op: opRenamed(entry.op, idOf) }));
                // A visit is the server's to place, and nothing the person asked to change.
                if (error !== undefined && head.op.kind !== "itemVisit") {
                    failure = happyAgentUserError(error);
                    // What the server holds after a change it refused or did not answer is read again.
                    if (following !== undefined) reread(following.signal);
                }
                publish();
            }
        } finally {
            writing = false;
        }
    };

    const enqueue = (op: HappyAgentSidebarOp): boolean => {
        if (life.signal.aborted) return false;
        // Nothing is changed before the server's layout is known. A visit is
        // always sent: the server places what this window cannot see.
        if (op.kind !== "itemVisit") {
            if (confirmed === undefined) return false;
            const shown = layoutShown();
            // A change that would change nothing is not sent.
            if (happyAgentSidebarOpApply(shown, op) === shown) return false;
        }
        queue = [...queue, { op, mutationId: deps.idCreate() }];
        failure = undefined;
        publish();
        void write();
        return true;
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                const initial = input.kind === "bootstrap" ? input.bootstrap : input.startup;
                const held = happyAgentSidebarLayoutRead(deps.endpoint, initial?.sidebar);
                if (held !== undefined) {
                    adopt(held);
                    publish();
                }
                if (!held || held.revision < announced || creating.size > 0) reread(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reread(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                if (event.type !== "sidebar.updated") continue;
                const revision = (event.payload as { revision?: unknown } | null)?.revision;
                if (typeof revision === "number") {
                    if (revision <= (confirmed?.revision ?? -1)) continue;
                    announced = Math.max(announced, revision);
                }
                reread(signal);
            }
        }
    };

    /** Tells the server a share was seen, under one mutation ID for all its attempts. */
    const seenSend = async (item: HappyAgentSidebarItemKey): Promise<void> => {
        await send("POST", "v0/shares/seen", { item, mutationId: deps.idCreate() }).catch(noop);
    };

    const shownSpace = (): HappyAgentSidebarSpace => snapshot.space;
    /**
     * Takes `item` out of where it stands with `op`, and the widget it leaves
     * with it when it was that widget's last item, as pinning into a kind of
     * widget the space lacks makes one.
     */
    const itemLeave = (item: HappyAgentSidebarItemKey, op: HappyAgentSidebarOp): void => {
        const left = shownSpace().widgets.find((widget) => widget.items.includes(item));
        if (!enqueue(op) || !left) return;
        const after = shownSpace().widgets.find((widget) => widget.id === left.id);
        if (after && after.items.length === 0)
            enqueue({ kind: "widgetRemove", spaceId: shownSpace().id, widgetId: left.id });
    };
    const activate = (id: string): void => {
        if (spaceChosen === id) return;
        spaceChosen = id;
        publish();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    following?.abort();
                    following = undefined;
                }
            };
        },
        spaceActivate(spaceId) {
            if (snapshot.spaces.some((space) => space.id === spaceId)) activate(spaceId);
        },
        spaceStep(direction) {
            const next = snapshot.spaces[snapshot.spaces.indexOf(snapshot.space) + direction];
            if (next) activate(next.id);
        },
        spaceCreate() {
            const spaceId = `${LOCAL_PREFIX}${deps.idCreate()}`;
            const name = `Space ${snapshot.spaces.length + 1}`;
            spaceBefore.set(spaceId, snapshot.space.id);
            if (enqueue({ kind: "spaceCreate", spaceId, name })) activate(spaceId);
            else spaceBefore.delete(spaceId);
        },
        spaceRename(spaceId, name) {
            const trimmed = name.trim().slice(0, 64);
            if (trimmed) enqueue({ kind: "spaceRename", spaceId, name: trimmed });
        },
        spaceMove: (spaceId, afterSpaceId) => {
            enqueue({ kind: "spaceMove", spaceId, afterSpaceId });
        },
        spaceRemove(spaceId) {
            const { spaces, space } = snapshot;
            if (spaces.length <= 1) return;
            // The window steps to a neighbour before its space goes.
            if (space.id === spaceId) {
                const index = spaces.indexOf(space);
                const neighbour = spaces[index + 1] ?? spaces[index - 1];
                if (neighbour) spaceChosen = neighbour.id;
            }
            enqueue({ kind: "spaceRemove", spaceId });
        },
        widgetCreate(widgetKind) {
            const space = shownSpace();
            enqueue({
                kind: "widgetCreate",
                spaceId: space.id,
                widgetId: `${LOCAL_PREFIX}${deps.idCreate()}`,
                widgetKind,
                afterWidgetId: space.widgets.at(-1)?.id ?? null,
            });
        },
        widgetRemove(widgetId) {
            enqueue({ kind: "widgetRemove", spaceId: shownSpace().id, widgetId });
        },
        widgetMove(widgetId, afterWidgetId) {
            enqueue({ kind: "widgetMove", spaceId: shownSpace().id, widgetId, afterWidgetId });
        },
        itemPin(item, kind) {
            const space = shownSpace();
            const widget = space.widgets.find((entry) => entry.kind === kind);
            let widgetId = widget?.id;
            if (widgetId === undefined) {
                widgetId = `${LOCAL_PREFIX}${deps.idCreate()}`;
                if (
                    !enqueue({
                        kind: "widgetCreate",
                        spaceId: space.id,
                        widgetId,
                        widgetKind: kind,
                        afterWidgetId: space.widgets.at(-1)?.id ?? null,
                    })
                )
                    return;
            }
            // After its last item, so it joins the end whatever the server would choose.
            const last = widget?.items.filter((entry) => entry !== item).at(-1);
            // Out of another widget, that one goes with it when it was its last.
            itemLeave(item, {
                kind: "itemMove",
                spaceId: space.id,
                item,
                widgetId,
                ...(last === undefined ? {} : { afterItem: last }),
            });
        },
        itemPinApart(item, kind, afterWidgetId) {
            const spaceId = shownSpace().id;
            const widgetId = `${LOCAL_PREFIX}${deps.idCreate()}`;
            if (
                enqueue({
                    kind: "widgetCreate",
                    spaceId,
                    widgetId,
                    widgetKind: kind,
                    afterWidgetId,
                })
            )
                itemLeave(item, { kind: "itemMove", spaceId, item, widgetId });
        },
        itemUnpin(item) {
            itemLeave(item, { kind: "itemMove", spaceId: shownSpace().id, item, widgetId: null });
        },
        itemRemove(item) {
            itemLeave(item, { kind: "itemRemove", spaceId: shownSpace().id, item });
        },
        itemMove(item, widgetId, afterItem) {
            const space = shownSpace();
            // Moved to just after the split it was in, which goes as the item
            // leaves it: it goes after the item that takes the split's place.
            const split = happyAgentSidebarSplitOf(space, item);
            const after =
                split && afterItem === happyAgentSidebarSplitKey(split.id)
                    ? split.items.find((entry) => entry !== item)!
                    : afterItem;
            itemLeave(item, {
                kind: "itemMove",
                spaceId: space.id,
                item,
                widgetId,
                afterItem: after,
            });
        },
        itemVisited(item) {
            // Its making places it; a visit before that is to nothing the server knows.
            if (creating.has(item as `task:${string}`)) return;
            // One opening seen from two places (its page and its viewer) is one visit.
            // Taken out of the sidebar since, it is opened anew.
            if (
                queue.some(({ op }) => op.kind === "itemVisit" && op.item === item) &&
                !snapshot.spaces.some((space) => space.hidden.includes(item))
            )
                return;
            enqueue({ kind: "itemVisit", item });
        },
        itemCreating(item, made) {
            if (life.signal.aborted || (confirmed && layoutHolds(confirmed, item))) return;
            creating.set(item, "making");
            publish();
            made.then(
                () => {
                    if (life.signal.aborted) return;
                    if (creating.has(item)) {
                        creating.set(item, "made");
                        if (following !== undefined) reread(following.signal);
                    }
                    void write();
                },
                () => {
                    if (life.signal.aborted) return;
                    creating.delete(item);
                    queue = queue.filter(({ op }) => !opNames(op).includes(item));
                    publish();
                    void write();
                },
            );
        },
        folderOpen(folderId) {
            if (!deps.foldersOffered()) return;
            enqueue({
                kind: "itemOpen",
                spaceId: shownSpace().id,
                item: happyAgentSidebarFolderKey(folderId),
            });
        },
        splitCreate(item, onto, side) {
            if (!deps.splitsOffered()) return;
            const space = shownSpace();
            // One the server lists on its own but has not placed yet is given
            // its place, on top of the recents, for the split to take.
            if (!happyAgentSidebarItemsPlaced(space, snapshot.folders).includes(onto))
                enqueue({ kind: "itemOpen", spaceId: space.id, item: onto });
            itemLeave(item, {
                kind: "splitCreate",
                spaceId: space.id,
                splitId: `${LOCAL_PREFIX}${deps.idCreate()}`,
                item,
                onto,
                side,
            });
        },
        splitResize(splitId, ratio) {
            const { minimum, maximum } = HAPPY_AGENT_SIDEBAR_SPLIT_RATIO;
            if (!Number.isFinite(ratio)) return;
            enqueue({
                kind: "splitResize",
                spaceId: shownSpace().id,
                splitId,
                // Kept to a tenth of a percent, so a divider put back where it was changes nothing.
                ratio: Math.round(Math.min(maximum, Math.max(minimum, ratio)) * 1_000) / 1_000,
            });
        },
        splitSwap(splitId) {
            const split = shownSpace().splits.find((entry) => entry.id === splitId);
            if (split)
                enqueue({
                    kind: "splitArrange",
                    spaceId: shownSpace().id,
                    splitId,
                    items: [split.items[1], split.items[0]],
                    // Each pane keeps its own width as it changes sides.
                    ratio: Math.round((1 - split.ratio) * 1_000) / 1_000,
                });
        },
        splitSeparate(splitId) {
            enqueue({ kind: "splitRemove", spaceId: shownSpace().id, splitId });
        },
        folderCreate(items, name) {
            if (!deps.foldersOffered()) return;
            const trimmed = name.trim().slice(0, 64);
            const folderId = `${LOCAL_PREFIX}${deps.idCreate()}`;
            const op: HappyAgentSidebarOp = {
                kind: "folderCreate",
                spaceId: shownSpace().id,
                folderId,
                name: trimmed || HAPPY_AGENT_SIDEBAR_FOLDER_NAME_DEFAULT,
                items,
            };
            const first = items[0];
            if (first === undefined) enqueue(op);
            else itemLeave(first, op);
        },
        folderRename(folderId, name) {
            const trimmed = name.trim().slice(0, 64);
            if (trimmed) enqueue({ kind: "folderRename", folderId, name: trimmed });
        },
        folderItemMove(folderId, item, afterItem) {
            itemLeave(item, {
                kind: "folderItemMove",
                spaceId: shownSpace().id,
                folderId,
                item,
                ...(afterItem === undefined ? {} : { afterItem }),
            });
        },
        folderItemRemove(folderId, item) {
            enqueue({ kind: "folderItemRemove", spaceId: shownSpace().id, folderId, item });
        },
        folderDelete(folderId) {
            enqueue({ kind: "folderDelete", folderId });
        },
        linkDelete(linkId) {
            itemLeave(happyAgentSidebarLinkKey(linkId), { kind: "linkDelete", linkId });
        },
        async folderShare(folderId, userIds) {
            const id = idOf(folderId);
            if (id.startsWith(LOCAL_PREFIX))
                throw new UserError(t().app.sidebar.folderNotSaved, "folder_unsaved");
            const body = {
                item: happyAgentSidebarFolderKey(id),
                userIds: [...userIds],
                mutationId: deps.idCreate(),
            };
            for (let attempt = 0; ; attempt += 1) {
                try {
                    await request("POST", "v0/shares", body);
                    return;
                } catch (caught) {
                    if (
                        caught instanceof HappyCloudRequestRefusal ||
                        attempt + 1 >= RETRIES ||
                        life.signal.aborted
                    )
                        throw happyAgentUserError(caught);
                    await pause(500 * 2 ** attempt, life.signal);
                }
            }
        },
        itemSeen(item) {
            if (life.signal.aborted) return;
            if (confirmed === undefined) {
                seenEarly.add(item);
                return;
            }
            const share = snapshot.shared.get(item);
            if (!share?.new) return;
            seen.set(item, share.at);
            publish();
            void seenSend(item);
        },
        failureDismiss() {
            if (failure === undefined) return;
            failure = undefined;
            publish();
        },
        [Symbol.dispose]() {
            if (life.signal.aborted) return;
            life.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}

/** The layout store of a server without the new sidebar: Home as it starts, which nothing changes. */
export const happyAgentSidebarLayoutStoreNone: HappyAgentSidebarLayoutStore = (() => {
    const snapshot: HappyAgentSidebarLayoutSnapshot = {
        status: "loading",
        spaces: LAYOUT_LOADING.spaces,
        space: LAYOUT_LOADING.spaces[0]!,
        shared: SHARED_NONE,
        splitsOffered: false,
        folders: FOLDERS_NONE,
        links: LINKS_NONE,
        foldersOffered: false,
        folderSharesOffered: false,
        folderAvatarsOffered: false,
    };
    return {
        get: () => snapshot,
        subscribe: () => noop,
        spaceActivate: noop,
        spaceStep: noop,
        spaceCreate: noop,
        spaceRename: noop,
        spaceMove: noop,
        spaceRemove: noop,
        widgetCreate: noop,
        widgetRemove: noop,
        widgetMove: noop,
        itemPin: noop,
        itemPinApart: noop,
        itemUnpin: noop,
        itemRemove: noop,
        itemMove: noop,
        itemVisited: noop,
        itemCreating: noop,
        splitCreate: noop,
        splitResize: noop,
        splitSwap: noop,
        splitSeparate: noop,
        folderCreate: noop,
        folderOpen: noop,
        folderRename: noop,
        folderItemMove: noop,
        folderItemRemove: noop,
        folderDelete: noop,
        linkDelete: noop,
        folderShare: () => Promise.reject(new UserError(t().app.sidebar.folderNotSaved)),
        itemSeen: noop,
        failureDismiss: noop,
        [Symbol.dispose]: noop,
    };
})();
