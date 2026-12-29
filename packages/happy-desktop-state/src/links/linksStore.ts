import type { DaemonConfig } from "happy-desktop-client";
import { t } from "happy-desktop-i18n";
import { createStore } from "zustand/vanilla";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import { computeProject } from "../happyAgentConnection/projection.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { HAPPY_AGENT_LINKS_FEATURE_FLAG, type HappyAgentComputerLink } from "./linkRead.js";

export interface HappyAgentLinksSnapshot {
    /** Whether the server has links (`links` among its `featureFlags`). Off, none is drawn or opened. */
    readonly offered: boolean;
    /**
     * The names of the computers the reader sees, by ID: a link to any other
     * cannot be opened. Absent until the server has said.
     */
    readonly computers?: ReadonlyMap<string, string>;
    /** The computer links the reader clicked since the app started, by `happyAgentComputerLinkKey`. */
    readonly opened: ReadonlySet<string>;
    /** The reader followed a page's link to `localhost` that names no computer, and is told so. */
    readonly blocked?: true;
}

/** Names a computer link: its computer and its address there. */
export function happyAgentComputerLinkKey(link: HappyAgentComputerLink): string {
    return `${link.computerId} ${link.url}`;
}

/** How an open page learns that its network no longer leads to its computer, until the signal ends. */
export interface HappyAgentNetworkWatch {
    readonly signal: AbortSignal;
    readonly moved: () => void;
}

/** What drawing and opening links needs of one Happy Cloud server. */
export interface HappyAgentLinksStore {
    get(): HappyAgentLinksSnapshot;
    subscribe(listener: () => void): () => void;
    /** The reader clicked a computer link, which is what lets its page load. */
    computerLinkOpen(link: HappyAgentComputerLink): void;
    linkBlocked(): void;
    linkBlockedDismiss(): void;
    /**
     * The network a computer's links open through now, asked for on every open
     * and never kept. `agentId` is the conversation the link was opened in.
     * Rejects with a displayable error that says why it cannot be opened.
     *
     * A network follows the agent the server chose to go through, so that agent
     * is watched, and `watch.moved` called once it is on another computer or none.
     */
    computerNetwork(
        computerId: string,
        watch: HappyAgentNetworkWatch,
        agentId?: string,
    ): Promise<string>;
    [Symbol.dispose](): void;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function computersRead(answer: unknown): ReadonlyMap<string, string> {
    const list = recordOf(answer)?.computers;
    const names = new Map<string, string>();
    for (const entry of Array.isArray(list) ? list : []) {
        const computer = recordOf(entry);
        if (typeof computer?.id !== "string") continue;
        const name = [computer.name, computer.hostname].find(
            (value) => typeof value === "string" && value !== "",
        );
        names.set(computer.id, (name as string | undefined) ?? computer.id.slice(0, 8));
    }
    return names;
}

/** Why the server would not say which network a computer is on, in plain words. */
function computerNetworkFailure(error: unknown): UserError {
    if (!(error instanceof HappyCloudRequestRefusal)) return happyAgentUserError(error);
    const words = t().app.links;
    if (error.status === 404) return new UserError(words.computerGone, error.code);
    switch (error.code) {
        case "compute_offline":
            return new UserError(words.computerOffline, error.code);
        case "no_agent_on_computer":
            return new UserError(words.noAgentOnComputer, error.code);
        case "not_joined":
        case "no_compute":
        case "runner_unavailable":
            return new UserError(words.computerChanged, error.code);
        default:
            // A policy's reason, or anything else, in the server's own words.
            return error;
    }
}

/**
 * The first subscriber follows the server's flags; while links are on, the
 * names of its computers are read, and again when it says they changed.
 */
export function happyAgentLinksStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly configFollow: (listener: (config: DaemonConfig) => void) => () => void;
}): HappyAgentLinksStore {
    const state = createStore<HappyAgentLinksSnapshot>()(() => ({
        offered: false,
        opened: new Set<string>(),
    }));
    let configStop: (() => void) | undefined;
    let following: AbortController | undefined;
    let subscribers = 0;

    const follow = async (signal: AbortSignal): Promise<void> => {
        let reading = false;
        let again = false;
        const read = async (): Promise<void> => {
            again = true;
            if (reading) return;
            reading = true;
            while (again && !signal.aborted) {
                again = false;
                try {
                    const computers = computersRead(
                        await deps.request("GET", "v0/computers", undefined, undefined, signal),
                    );
                    if (!signal.aborted && !deepEqual(state.getState().computers, computers))
                        state.setState({ computers });
                } catch (error) {
                    // One who may not use computers sees none; any other failure keeps what is known.
                    if (error instanceof HappyCloudRequestRefusal && error.status === 403)
                        state.setState({ computers: new Map() });
                }
            }
            reading = false;
        };
        for await (const input of deps.sync.follow({
            signal,
            events: ["runners.updated", "compute.nodes.updated"],
        }))
            if (input.kind !== "error") void read();
    };
    const networkRead = async (computerId: string, agentId?: string) => {
        const query = agentId === undefined ? "" : `?agentId=${encodeURIComponent(agentId)}`;
        const answer = recordOf(
            await deps.request(
                "GET",
                `v0/computers/${encodeURIComponent(computerId)}/proxy${query}`,
            ),
        );
        const networkId = answer?.networkId;
        if (typeof networkId !== "string" || networkId === "") return undefined;
        const agent = answer?.agentId;
        return { networkId, agentId: typeof agent === "string" ? agent : undefined };
    };

    /** Whether a network an open page uses is still the one that reaches its computer. */
    const networkStands = async (
        computerId: string,
        network: { readonly networkId: string; readonly agentId: string | undefined },
    ): Promise<boolean> => {
        try {
            return deepEqual(await networkRead(computerId, network.agentId), network);
        } catch (error) {
            // Only the server's word that it is gone ends a page; a dropped connection does not.
            return !(
                error instanceof HappyCloudRequestRefusal && [403, 404, 409].includes(error.status)
            );
        }
    };

    const networkWatch = async (
        computerId: string,
        network: { readonly networkId: string; readonly agentId: string | undefined },
        updates: AsyncIterator<HappyAgentSyncInput>,
        watch: HappyAgentNetworkWatch,
    ): Promise<void> => {
        for (;;) {
            const next = await updates.next();
            if (next.done || watch.signal.aborted) return;
            const input = next.value;
            let stands = true;
            if (input.kind === "update") {
                const { update } = input;
                if (update.kind !== "event" || update.event.type !== "agent.updated") continue;
                const { agentId, changes } = update.event.payload;
                if (agentId !== network.agentId || !changes.compute) continue;
                const compute = computeProject(changes.compute);
                stands = compute?.kind === "computer" && compute.computerId === computerId;
            } else if (input.kind !== "error")
                // Events may have been missed, so the server is asked where it leads.
                stands = await networkStands(computerId, network);
            if (stands || watch.signal.aborted) continue;
            void updates.return?.();
            watch.moved();
            return;
        }
    };
    const stop = (): void => {
        following?.abort();
        following = undefined;
    };

    return {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            if (++subscribers === 1)
                configStop = deps.configFollow((config) => {
                    const flags = (config as { readonly featureFlags?: unknown }).featureFlags;
                    const offered =
                        Array.isArray(flags) && flags.includes(HAPPY_AGENT_LINKS_FEATURE_FLAG);
                    if (offered && !following) {
                        following = new AbortController();
                        void follow(following.signal).catch(() => undefined);
                    }
                    if (!offered) stop();
                    if (offered !== state.getState().offered)
                        state.setState(offered ? { offered } : { offered, computers: undefined });
                });
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--subscribers > 0) return;
                configStop?.();
                stop();
            };
        },
        computerLinkOpen(link) {
            const { opened } = state.getState();
            const key = happyAgentComputerLinkKey(link);
            if (!opened.has(key)) state.setState({ opened: new Set(opened).add(key) });
        },
        linkBlocked() {
            if (state.getState().offered) state.setState({ blocked: true });
        },
        linkBlockedDismiss() {
            state.setState({ blocked: undefined });
        },
        async computerNetwork(computerId, watch, agentId) {
            // Followed from before the server answers, so no move after that is missed.
            const updates = deps.sync
                .follow({ signal: watch.signal, events: ["agent.updated"] })
                [Symbol.asyncIterator]();
            const first = updates.next();
            try {
                const network = await networkRead(computerId, agentId);
                if (!network) throw new UserError(t().app.links.computerChanged);
                if (network.agentId === undefined) void updates.return?.();
                else
                    void first
                        .then(() => networkWatch(computerId, network, updates, watch))
                        .catch(() => undefined);
                return network.networkId;
            } catch (error) {
                void updates.return?.();
                throw computerNetworkFailure(error);
            }
        },
        [Symbol.dispose]() {
            configStop?.();
            stop();
        },
    };
}

/** A server without links: none is drawn or opened. */
export const happyAgentLinksStoreNone: Pick<HappyAgentLinksStore, "get" | "subscribe"> = (() => {
    const snapshot: HappyAgentLinksSnapshot = { offered: false, opened: new Set() };
    return { get: () => snapshot, subscribe: () => () => undefined };
})();
