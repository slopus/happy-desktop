import type { UserSettingValue } from "@slopus/happy-agent-client";
import type { UserError } from "../types.js";
import type { HappyAgentSessionId } from "./happyAgentTypes.js";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsPersistence,
    type HappyAgentUserSettingsSource,
    type HappyAgentUserSettingsWrite,
    type HappyAgentUserSettingsWriteOutcome,
} from "./happyAgentUserSettings.js";

/*
 * The conversations a person put away from their list. Putting one away is a
 * preference of theirs and nothing more: the conversation keeps running, keeps
 * its history and its processes, and still takes messages — unlike closing it
 * (`conversationArchive`), which archives the agent itself and stops its run.
 *
 * Each conversation is one key of the person's own user settings on the daemon
 * that runs it, shared with their other Happy clients: it holds exactly
 * `{ "archived": true }` while the conversation is away and is cleared to bring
 * it back. A key per conversation keeps two devices putting different
 * conversations away at once from losing either change.
 */
const AGENT_KEY_PREFIX = "happy-desktop.agent.";
/** A daemon agent ID: a lowercase letter, then lowercase letters and digits, 2–96 in all. */
const AGENT_ID = /^[a-z][a-z0-9]{1,95}$/u;
const ARCHIVED: UserSettingValue = { archived: true };

/** What became of one conversation's change. */
export type HappyAgentArchivedAgentOutcome = HappyAgentUserSettingsWriteOutcome;
export interface HappyAgentArchivedAgentsConnection {
    /** The conversations put away on this connection, changes still being saved included. */
    readonly agents: ReadonlySet<HappyAgentSessionId>;
    /**
     * Whether `agents` is known: read from the daemon or kept from the last time
     * it was, or kept on this device for a daemon without user settings.
     */
    readonly ready: boolean;
    /** Whether a change is still waiting to go or waiting for its answer. */
    readonly saving: boolean;
    /** Why the last change here did not apply, until the person's next one. */
    readonly saveError?: UserError;
}
export interface HappyAgentArchivedAgentsSnapshot {
    readonly connections: ReadonlyMap<string, HappyAgentArchivedAgentsConnection>;
}
export interface HappyAgentArchivedAgentsStore {
    get(): HappyAgentArchivedAgentsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Puts conversations away from the person's list, or brings them back. Each
     * conversation is a change of its own, shown at once and sent at most once;
     * the answer says what became of every conversation asked about. One that
     * is not listed is `withdrawn` without a request.
     */
    agentsArchivedUpdate(
        connectionId: string,
        agentIds: readonly HappyAgentSessionId[],
        archived: boolean,
    ): Promise<ReadonlyMap<HappyAgentSessionId, HappyAgentArchivedAgentOutcome>>;
}
export type HappyAgentArchivedAgentsSource = HappyAgentUserSettingsSource;
export interface HappyAgentArchivedAgentsStoreOptions {
    /**
     * Whether a conversation is listed for the person on that connection now.
     * Only a listed conversation is put away or brought back, and a change still
     * waiting when its conversation is no longer listed is withdrawn, so no key
     * is written for a conversation nobody can see.
     */
    readonly agentListed: (connectionId: string, agentId: HappyAgentSessionId) => boolean;
    readonly persistence?: HappyAgentUserSettingsPersistence;
    readonly now?: () => number;
}

const NO_AGENTS: ReadonlySet<HappyAgentSessionId> = new Set();
const CONNECTION_DEFAULT: HappyAgentArchivedAgentsConnection = {
    agents: NO_AGENTS,
    ready: false,
    saving: false,
};
const EMPTY: HappyAgentArchivedAgentsSnapshot = { connections: new Map() };
const UNLISTED: HappyAgentArchivedAgentOutcome = { type: "withdrawn", reason: "notAdmitted" };

export function happyAgentArchivedAgentsConnection(
    snapshot: HappyAgentArchivedAgentsSnapshot,
    connectionId: string,
): HappyAgentArchivedAgentsConnection {
    return snapshot.connections.get(connectionId) ?? CONNECTION_DEFAULT;
}
function agentIdOf(key: string): HappyAgentSessionId | undefined {
    if (!key.startsWith(AGENT_KEY_PREFIX)) return undefined;
    const agentId = key.slice(AGENT_KEY_PREFIX.length);
    return AGENT_ID.test(agentId) ? (agentId as HappyAgentSessionId) : undefined;
}
function agentKey(agentId: HappyAgentSessionId): string {
    return `${AGENT_KEY_PREFIX}${agentId}`;
}
/** Away for exactly `{ "archived": true }`; any other value leaves the conversation listed. */
function archivedIs(value: UserSettingValue): boolean {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
    const fields = Object.keys(value);
    return fields.length === 1 && fields[0] === "archived" && value["archived"] === true;
}
function agentIdsParse(value: unknown): ReadonlySet<HappyAgentSessionId> {
    if (!Array.isArray(value)) return NO_AGENTS;
    const agents = new Set<HappyAgentSessionId>();
    for (const agentId of value)
        if (typeof agentId === "string" && AGENT_ID.test(agentId))
            agents.add(agentId as HappyAgentSessionId);
    return agents.size === 0 ? NO_AGENTS : agents;
}
function agentsEqual(
    left: ReadonlySet<HappyAgentSessionId>,
    right: ReadonlySet<HappyAgentSessionId>,
): boolean {
    if (left.size !== right.size) return false;
    for (const agentId of left) if (!right.has(agentId)) return false;
    return true;
}

/** Each daemon keeps the person's choices; the device copy serves a daemon without user settings. */
export function happyAgentArchivedAgentsStoreOwnedCreate(
    options: HappyAgentArchivedAgentsStoreOptions,
) {
    /** Who is waiting on each unsettled change, by mutation id. */
    const waiting = new Map<string, ((outcome: HappyAgentArchivedAgentOutcome) => void)[]>();
    /** Each key's change still unsettled, by connection and key, for a request that repeats it. */
    const unsettled = new Map<string, string>();
    /** Changes settled while `choicesUpdate` was still queueing them, before anyone could wait. */
    let settledEarly: Map<string, HappyAgentArchivedAgentOutcome> | undefined;
    const driver = happyAgentUserSettingsCreate<ReadonlySet<HappyAgentSessionId>>({
        empty: NO_AGENTS,
        equal: agentsEqual,
        keyAccept: (key) => agentIdOf(key) !== undefined,
        decode(values) {
            const agents = new Set<HappyAgentSessionId>();
            for (const [key, value] of values) {
                const agentId = agentIdOf(key);
                if (agentId !== undefined && archivedIs(value)) agents.add(agentId);
            }
            return agents.size === 0 ? NO_AGENTS : agents;
        },
        encode: (agents) =>
            new Map<string, UserSettingValue>(
                [...agents].map((agentId) => [agentKey(agentId), ARCHIVED]),
            ),
        deviceParse: agentIdsParse,
        deviceSerialize: (agents) => [...agents],
        persistence: options.persistence,
        now: options.now,
        // A change waits for the connection to say whose settings these are,
        // and a change made for someone else never reaches the person signed in.
        requireOwnerIdentity: true,
        writeOnce: {
            admit(connectionId, key) {
                const agentId = agentIdOf(key);
                return agentId !== undefined && options.agentListed(connectionId, agentId);
            },
            settled(connectionId, write, outcome) {
                const slot = `${connectionId}\n${write.key}`;
                if (unsettled.get(slot) === write.mutationId) unsettled.delete(slot);
                const resolvers = waiting.get(write.mutationId);
                waiting.delete(write.mutationId);
                if (resolvers) for (const resolve of resolvers) resolve(outcome);
                else settledEarly?.set(write.mutationId, outcome);
            },
        },
    });
    const outcomeOf = (mutationId: string): Promise<HappyAgentArchivedAgentOutcome> =>
        new Promise((resolve) => {
            const resolvers = waiting.get(mutationId);
            if (resolvers) resolvers.push(resolve);
            else waiting.set(mutationId, [resolve]);
        });
    let previous: ReturnType<typeof driver.get> | undefined;
    let snapshot = EMPTY;
    const store: HappyAgentArchivedAgentsStore = {
        get() {
            const current = driver.get();
            if (current !== previous) {
                previous = current;
                const connections = new Map<string, HappyAgentArchivedAgentsConnection>();
                for (const [id, entry] of current.connections) {
                    const prior = snapshot.connections.get(id);
                    const ready = entry.support !== "unknown";
                    connections.set(
                        id,
                        prior &&
                            prior.ready === ready &&
                            prior.saving === entry.saving &&
                            prior.saveError === entry.saveError &&
                            agentsEqual(prior.agents, entry.choices)
                            ? prior
                            : {
                                  agents: entry.choices,
                                  ready,
                                  saving: entry.saving,
                                  ...(entry.saveError ? { saveError: entry.saveError } : {}),
                              },
                    );
                }
                snapshot = { connections };
            }
            return snapshot;
        },
        subscribe: driver.subscribe,
        async agentsArchivedUpdate(connectionId, agentIds, archived) {
            const listed = new Set(
                agentIds.filter(
                    (agentId) =>
                        AGENT_ID.test(agentId) && options.agentListed(connectionId, agentId),
                ),
            );
            const chosen = new Set(driver.choicesRead(connectionId));
            for (const agentId of listed) {
                if (archived) chosen.add(agentId);
                else chosen.delete(agentId);
            }
            const early = new Map<string, HappyAgentArchivedAgentOutcome>();
            settledEarly = early;
            let queued: readonly HappyAgentUserSettingsWrite[];
            try {
                queued = driver.choicesUpdate(connectionId, chosen);
            } finally {
                settledEarly = undefined;
            }
            const outcomes = new Map<string, Promise<HappyAgentArchivedAgentOutcome>>();
            for (const write of queued) {
                const outcome = early.get(write.mutationId);
                if (outcome) outcomes.set(write.key, Promise.resolve(outcome));
                else {
                    unsettled.set(`${connectionId}\n${write.key}`, write.mutationId);
                    outcomes.set(write.key, outcomeOf(write.mutationId));
                }
            }
            const unsupported =
                driver.get().connections.get(connectionId)?.support === "unsupported";
            const answers = await Promise.all(
                agentIds.map(async (agentId) => {
                    if (!listed.has(agentId)) return [agentId, UNLISTED] as const;
                    const key = agentKey(agentId);
                    const repeated = unsettled.get(`${connectionId}\n${key}`);
                    // Nothing new to send: the change already asked for is still
                    // out, or what is held already says so.
                    const outcome =
                        outcomes.get(key) ??
                        (repeated !== undefined
                            ? outcomeOf(repeated)
                            : Promise.resolve<HappyAgentArchivedAgentOutcome>(
                                  unsupported ? { type: "savedOnDevice" } : { type: "saved" },
                              ));
                    return [agentId, await outcome] as const;
                }),
            );
            return new Map(answers);
        },
    };
    return {
        store,
        connectionFollow: driver.connectionFollow,
        connectionForget: driver.connectionForget,
    };
}

/**
 * For a host that keeps no such record: nothing is put away, and every
 * conversation asked about is `withdrawn` without a request.
 */
export const happyAgentArchivedAgentsStoreNoop: HappyAgentArchivedAgentsStore = {
    get: () => EMPTY,
    subscribe: () => () => undefined,
    agentsArchivedUpdate: (_connectionId, agentIds) =>
        Promise.resolve(new Map(agentIds.map((agentId) => [agentId, UNLISTED] as const))),
};
