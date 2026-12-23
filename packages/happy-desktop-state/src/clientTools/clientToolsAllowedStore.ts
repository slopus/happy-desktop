import {
    clientToolsCatalogFind,
    type HappyAgentClientToolName,
    type HappyAgentClientToolsCatalog,
} from "./clientToolsCatalog.js";

/**
 * The tools the person chose Always allow for, by connection. Kept on this
 * device: it says what an agent may do in this app, so no server holds it.
 */
export interface HappyAgentClientToolsAllowedDocument {
    readonly allowed: Readonly<Record<string, readonly string[]>>;
}

/**
 * Where that record is kept. Every window of the app shares it, so it is read
 * again before each decision and `subscribe` tells when another window wrote it.
 */
export interface HappyAgentClientToolsAllowedPersistence {
    read(): HappyAgentClientToolsAllowedDocument | undefined;
    write(document: HappyAgentClientToolsAllowedDocument): void;
    subscribe?(listener: () => void): () => void;
}

export interface HappyAgentClientToolsAllowedSnapshot {
    readonly allowed: ReadonlyMap<string, readonly HappyAgentClientToolName[]>;
}

export interface HappyAgentClientToolsAllowedStore {
    get(): HappyAgentClientToolsAllowedSnapshot;
    subscribe(listener: () => void): () => void;
    /** Whether the person chose Always allow, as every window last left it. */
    toolAllowed(happyAgentId: string, tool: HappyAgentClientToolName): boolean;
    toolAllow(happyAgentId: string, tool: HappyAgentClientToolName): void;
    toolRevoke(happyAgentId: string, tool: HappyAgentClientToolName): void;
    /** Drops everything allowed on one connection, when the person leaves it. */
    connectionForget(happyAgentId: string): void;
}

type Allowed = ReadonlyMap<string, readonly HappyAgentClientToolName[]>;

/** Reads a stored record, keeping only tools this version of the app has. */
function documentParse(value: unknown, catalog: HappyAgentClientToolsCatalog): Allowed {
    const allowed = new Map<string, readonly HappyAgentClientToolName[]>();
    if (typeof value !== "object" || value === null) return allowed;
    const stored = (value as { allowed?: unknown }).allowed;
    if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return allowed;
    for (const [happyAgentId, names] of Object.entries(stored)) {
        if (!Array.isArray(names)) continue;
        const tools = new Set<HappyAgentClientToolName>();
        for (const name of names) {
            const tool =
                typeof name === "string" ? clientToolsCatalogFind(catalog, name) : undefined;
            if (tool) tools.add(tool.name);
        }
        if (tools.size > 0) allowed.set(happyAgentId, [...tools]);
    }
    return allowed;
}

function allowedSame(one: Allowed, other: Allowed): boolean {
    return (
        one.size === other.size &&
        [...one].every(([id, tools]) => {
            const others = other.get(id);
            return (
                others !== undefined &&
                others.length === tools.length &&
                tools.every((tool, index) => tool === others[index])
            );
        })
    );
}

/**
 * The person's Always allow choices. With no persistence they last as long as
 * the window does.
 */
export function happyAgentClientToolsAllowedStoreCreate(
    catalog: HappyAgentClientToolsCatalog,
    persistence?: HappyAgentClientToolsAllowedPersistence,
): HappyAgentClientToolsAllowedStore {
    let snapshot: HappyAgentClientToolsAllowedSnapshot = { allowed: new Map() };
    const listeners = new Set<() => void>();
    let persistenceRelease: (() => void) | undefined;

    const publish = (allowed: Allowed): void => {
        if (allowedSame(snapshot.allowed, allowed)) return;
        snapshot = { allowed };
        for (const listener of listeners) listener();
    };
    /** Takes in what another window wrote. */
    const reload = (): void => {
        if (persistence) publish(documentParse(persistence.read(), catalog));
    };
    const update = (
        happyAgentId: string,
        change: (tools: ReadonlySet<HappyAgentClientToolName>) => Set<HappyAgentClientToolName>,
    ): void => {
        reload();
        const allowed = new Map(snapshot.allowed);
        const tools = change(new Set(allowed.get(happyAgentId)));
        if (tools.size > 0) allowed.set(happyAgentId, [...tools]);
        else allowed.delete(happyAgentId);
        if (allowedSame(snapshot.allowed, allowed)) return;
        persistence?.write({ allowed: Object.fromEntries(allowed) });
        publish(allowed);
    };

    reload();
    return {
        get: () => snapshot,
        subscribe(listener) {
            if (listeners.size === 0) {
                persistenceRelease = persistence?.subscribe?.(reload);
                reload();
            }
            listeners.add(listener);
            return () => {
                if (!listeners.delete(listener) || listeners.size > 0) return;
                persistenceRelease?.();
                persistenceRelease = undefined;
            };
        },
        toolAllowed(happyAgentId, tool) {
            reload();
            return snapshot.allowed.get(happyAgentId)?.includes(tool) === true;
        },
        toolAllow: (happyAgentId, tool) =>
            update(happyAgentId, (tools) => new Set(tools).add(tool)),
        toolRevoke: (happyAgentId, tool) =>
            update(
                happyAgentId,
                (tools) => new Set([...tools].filter((allowed) => allowed !== tool)),
            ),
        connectionForget: (happyAgentId) => update(happyAgentId, () => new Set()),
    };
}
