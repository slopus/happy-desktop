import type {
    ClientToolFrame,
    HappyAgentClient,
    HappyAgentEvent,
    HappyAgentUpdate,
} from "happy-desktop-client";
import type { HappyAgentProfileSuggestedPhoto } from "../happyAgent/happyAgentProfileContract.js";

type DesktopBootstrap = Awaited<ReturnType<HappyAgentClient["getDesktopBootstrap"]>>;

/** Only the startup fields that a surface first mounted after the bootstrap can still use. */
interface Startup {
    readonly settings?: Pick<DesktopBootstrap, "userSettings" | "profile"> | undefined;
    readonly taskScope?: DesktopBootstrap["taskScope"];
    readonly onboarding?: DesktopBootstrap["onboarding"];
    readonly cloud?: DesktopBootstrap["cloud"];
    readonly happyIntegration?: DesktopBootstrap["happyIntegration"];
    readonly cursor?: DesktopBootstrap["cursor"];
    readonly sidebar?: DesktopBootstrap["sidebar"];
    readonly feedHighlightsUnread?: DesktopBootstrap["feedHighlightsUnread"];
    readonly permissions?: DesktopBootstrap["permissions"];
    readonly messagingChannels?: DesktopBootstrap["messagingChannels"];
    readonly conversationMentions?: DesktopBootstrap["conversationMentions"];
    readonly conversationMentionsComplete?: DesktopBootstrap["conversationMentionsComplete"];
}

/** What a daemon says about itself on `GET /v0/health`, and in a current daemon's bootstrap. */
export type HappyAgentHealth = Awaited<ReturnType<HappyAgentClient["getHealth"]>>;

/** The only authenticated state available before a team member has a profile. */
export interface HappyAgentOnboardingInput {
    readonly onboarding: Awaited<ReturnType<HappyAgentClient["getOnboarding"]>>;
    readonly profile: DesktopBootstrap["profile"];
    /** The photo the server offers from the sign-in, which only `GET /v0/profile` carries. */
    readonly suggestedPhoto: HappyAgentProfileSuggestedPhoto | null;
}

/** Private authoritative input to feature stores, never a product/UI snapshot. */
export type HappyAgentSyncInput =
    | { readonly kind: "bootstrap"; readonly bootstrap: DesktopBootstrap }
    | { readonly kind: "reconcile"; readonly startup?: Startup }
    | { readonly kind: "update"; readonly update: HappyAgentUpdate }
    | { readonly kind: "error"; readonly error: Error };

type QueuedSyncInput =
    | HappyAgentSyncInput
    | { readonly kind: "onboarding"; readonly input: HappyAgentOnboardingInput | undefined };

/**
 * Events only Happy Cloud sends, which the daemon's protocol package does not
 * name. Most carry no payload a follower reads; each is a hint to read again.
 * `features.updated` carries the person's whole feature availability list,
 * which its follower reads at its own boundary.
 */
export type HappyCloudEventType =
    | "features.updated"
    | "compute.nodes.updated"
    | "compute.approvals.updated"
    | "computers.inference_discovery.updated"
    | "tunnels.changed"
    | "sandbox.updated"
    | "plugins.changed"
    | "onboarding.updated"
    | "invite.created"
    | "member.updated"
    | "presence.updated"
    | "member.removed"
    | "team.created"
    | "team.updated"
    | "team.removed"
    | "payments.updated"
    | "checkout.updated"
    | "repository.updated"
    | "repository.deleted"
    | "checkout.deleted"
    | "pipeline.updated"
    | "pipeline.run.updated"
    | "pipeline.node.updated"
    | "pipeline.node.log"
    | "handbook.created"
    | "handbook.updated"
    | "handbook.applied"
    | "handbook.removed"
    | "handbook.folder.created"
    | "handbook.folder.updated"
    | "handbook.folder.deleted"
    | "spaces.changed"
    /** A Happy Cloud server's quests changed, or who may read them (`features.quests`). */
    | "quests.changed"
    /** A project's members or their main agents changed (feature flag `projects`). */
    | "project.updated"
    /** A project's Overview changed, and nothing of how (feature flag `projects`). */
    | "project.overview.updated"
    /** A project's log of decisions changed, and nothing of how (feature flag `projects`). */
    | "project.decisions.updated"
    /** A todo of a task's todo list was made or changed (`features.documents`). */
    | "todoList.todo.created"
    | "todoList.todo.updated"
    /** The artifact a task holds has a new version (feature flag `task_artifacts`). */
    | "taskArtifact.updated"
    | "sidebar.updated"
    | "widget.updated"
    | "stickers.updated"
    | "stickers.recents.updated"
    | "memory.changed"
    | "policies.changed"
    | "messaging.channel.updated"
    | "messaging.member.updated"
    | "messaging.message.created"
    | "messaging.message.updated"
    | "messaging.read.updated"
    | "messaging.reactions.updated"
    | "calls.call.updated"
    | "calls.call.deleted"
    | "calls.recording.updated"
    | "activity.created"
    | "activity.updated"
    | "activity.completed"
    | "activity.removed"
    | "previews.preview.updated"
    | "automaton.created"
    | "automaton.updated"
    | "automaton.archived"
    | "automaton.unarchived"
    | "automaton.status"
    | "automaton.shown"
    | "automaton.hidden"
    | "automaton.canvas"
    /** A root agent's settings changed (`capabilities.agentSettings`). */
    | "agent.settings.updated"
    | "bot.access.changed"
    | "conversation.read.updated"
    | "conversation.pins.updated"
    | "conversation.seen"
    | "messaging.seen.updated"
    | "conversation.typing"
    | "inbox.created"
    | "inbox.updated"
    | "receipts.updated"
    | "receipts.reset";

/**
 * Events the daemon sends that the published protocol package does not name
 * yet. Their payloads are read at the follower's own boundary; each leaves
 * this list when the client that names it is adopted.
 */
export type HappyAgentPendingEventType =
    | "provider_sign_in.updated"
    | "home_cards.updated"
    /** GenUI Forms (happy-cluster branch `genui-forms-api`), before the published protocol names them. */
    | "form.created"
    | "form.updated"
    | "form.resolved"
    /** A member's @happy agent started or stopped answering in a channel (happy-cluster branch `channel-agents`). */
    | "messaging.agent_working";

/** One connection's transport input. Following it never opens another request or SSE stream. */
export interface HappyAgentSync {
    follow(options: {
        readonly signal: AbortSignal;
        readonly events: readonly (
            | HappyAgentEvent["type"]
            | HappyCloudEventType
            | HappyAgentPendingEventType
        )[];
        /**
         * Opts into live document frames, which carry typing as it happens and
         * would otherwise crowd every other follower's queue.
         */
        readonly documents?: boolean;
        /** Opts into live `viewers.updated` frames, which only the viewers store reads. */
        readonly viewers?: boolean;
        /**
         * Opts into live `client_tool.*` frames, which only the window's client tools read, and
         * to the connection that names their stream. A frame is handed over in the turn it is
         * read, ahead of whatever waits in the queue, and must not throw.
         */
        readonly onClientTool?: (frame: ClientToolFrame) => void;
        /** Opts into narrow startup reads, without releasing protected surface reads. */
        readonly onOnboarding?: (input: HappyAgentOnboardingInput | undefined) => void;
    }): AsyncIterable<HappyAgentSyncInput>;
    /**
     * What the daemon this connection follows last said about its health, once
     * the connection has heard. The connection reads it again, or takes it from
     * the bootstrap, whenever a different process may be answering, so a
     * surface that only needs capabilities asks nothing of its own.
     */
    health(): HappyAgentHealth | undefined;
    /** Cloud permissions from this snapshot, only until access could have changed. */
    permissions?(): DesktopBootstrap["permissions"];
}

/**
 * The connection privately writes its bootstrap and ordered transport updates.
 * A late surface gets only startup fields for which nothing has changed. A
 * dropped connection or a lost journal invalidates them all. Every other
 * reconcile reads its own endpoint with the subscription already installed.
 * Before bootstrap, only the narrow onboarding input is replayed to opted-in
 * consumers. It is discarded on bootstrap or failed reachability; ordinary
 * surfaces remain parked until protected synchronization is initialized.
 */
export function happyAgentSyncCreate() {
    const listeners = new Set<(input: QueuedSyncInput) => void>();
    let initialized = false;
    let closed = false;
    let startup: Startup | undefined;
    // Keep only event kinds. A late follower that missed even one of its own
    // events must reconcile from its endpoint, with the subscription installed.
    const changed = new Set<string>();
    const startupForget = (): void => {
        // Keep the negotiated scope so a late follow can still ask only for mentions.
        startup = startup?.taskScope ? { taskScope: startup.taskScope } : undefined;
    };
    let connectionUpdate: HappyAgentUpdate | undefined;
    /** The latest connection, which names the stream documents subscribe on. */
    let connected: Extract<HappyAgentUpdate, { kind: "connected" }> | undefined;
    let onboarding: HappyAgentOnboardingInput | undefined;
    let health: HappyAgentHealth | undefined;
    const onboardingPublish = (input: HappyAgentOnboardingInput | undefined): void => {
        if (closed) return;
        onboarding = input;
        publish({ kind: "onboarding", input });
    };
    const publish = (input: QueuedSyncInput): void => {
        if (closed) return;
        for (const listener of listeners) listener(input);
    };
    const source: HappyAgentSync = {
        async *follow({ signal, events, documents, viewers, onClientTool, onOnboarding }) {
            if (closed || signal.aborted) return;
            // Every follower sees every event of the connection; most want few kinds.
            const wanted = new Set(events);
            const reconcile = (): HappyAgentSyncInput => {
                if (!startup) return { kind: "reconcile" };
                if (events.some((type) => changed.has(type)))
                    return startup.taskScope
                        ? { kind: "reconcile", startup: { taskScope: startup.taskScope } }
                        : { kind: "reconcile" };
                return { kind: "reconcile", startup };
            };
            const queue: QueuedSyncInput[] = [];
            let wake: (() => void) | undefined;
            const notify = (): void => {
                wake?.();
                wake = undefined;
            };
            const receive = (input: QueuedSyncInput): void => {
                if (input.kind === "onboarding" && !onOnboarding) return;
                if (
                    input.kind === "update" &&
                    input.update.kind === "event" &&
                    !wanted.has(input.update.event.type)
                )
                    return;
                if (input.kind === "update" && input.update.kind === "document" && !documents)
                    return;
                if (input.kind === "update" && input.update.kind === "viewers" && !viewers) return;
                if (input.kind === "update" && input.update.kind === "client_tool") {
                    if (!signal.aborted) onClientTool?.(input.update.frame);
                    return;
                }
                if (input.kind === "bootstrap") queue.length = 0;
                // A slow endpoint cannot accumulate an unbounded journal. The
                // authoritative narrow read repairs discarded delivery hints.
                if (queue.length >= 64) {
                    queue.length = 0;
                    // Before bootstrap there is no authorized reconciliation
                    // route for ordinary surfaces. Only replay narrow input.
                    if (initialized) {
                        queue.push(reconcile());
                        // The connection that names the stream may be among what was dropped.
                        if (onClientTool && connected)
                            queue.push({ kind: "update", update: connected });
                    } else if (onOnboarding) queue.push({ kind: "onboarding", input: onboarding });
                }
                queue.push(input);
                notify();
            };
            listeners.add(receive);
            signal.addEventListener("abort", notify, { once: true });
            try {
                if (onOnboarding && onboarding) receive({ kind: "onboarding", input: onboarding });
                if (initialized) {
                    receive(reconcile());
                    // A draining connection is still the stream documents are
                    // subscribed on and tools registered on, which only its
                    // connection named.
                    if (
                        (documents || onClientTool) &&
                        connectionUpdate?.kind === "draining" &&
                        connected
                    )
                        receive({ kind: "update", update: connected });
                    // The reconcile above already has everything else read once; a connection
                    // that came first would have it all read a second time.
                    if (
                        connectionUpdate &&
                        (connectionUpdate !== connected || documents || viewers)
                    )
                        receive({ kind: "update", update: connectionUpdate });
                }
                while (!closed && !signal.aborted) {
                    const next = queue.shift();
                    // Consumer callbacks run in their follower, never inside
                    // the connection loop, and retain ordering with errors.
                    if (next?.kind === "onboarding") onOnboarding?.(next.input);
                    else if (next) yield next;
                    else
                        await new Promise<void>((resolve) => {
                            wake = resolve;
                        });
                }
            } finally {
                listeners.delete(receive);
                signal.removeEventListener("abort", notify);
                queue.length = 0;
            }
        },
        health: () => health,
        permissions: () => startup?.permissions,
    };
    return {
        source,
        writer: {
            onboardingReceived(input: HappyAgentOnboardingInput): void {
                onboardingPublish(input);
            },
            onboardingUnavailable(): void {
                onboardingPublish(undefined);
            },
            /** Recorded before anything that follows from it is published. */
            healthReceived(next: HappyAgentHealth): void {
                health = next;
            },
            bootstrapReceived(bootstrap: DesktopBootstrap): void {
                onboarding = undefined;
                initialized = true;
                changed.clear();
                const { userSettings, profile } = bootstrap;
                const settings = userSettings === undefined ? undefined : { userSettings, profile };
                startup =
                    bootstrap.taskScope === "sidebar"
                        ? {
                              settings,
                              taskScope: bootstrap.taskScope,
                              cloud: bootstrap.cloud,
                              happyIntegration: bootstrap.happyIntegration,
                              onboarding: bootstrap.onboarding,
                              cursor: bootstrap.cursor,
                              sidebar: bootstrap.sidebar,
                              feedHighlightsUnread: bootstrap.feedHighlightsUnread,
                              permissions: bootstrap.permissions,
                              messagingChannels: bootstrap.messagingChannels,
                              conversationMentions: bootstrap.conversationMentions,
                              conversationMentionsComplete: bootstrap.conversationMentionsComplete,
                          }
                        : settings
                          ? { settings }
                          : undefined;
                publish({ kind: "bootstrap", bootstrap });
            },
            updateReceived(update: HappyAgentUpdate): void {
                if (
                    update.kind === "disconnected" ||
                    update.kind === "state_lost" ||
                    update.kind === "draining"
                )
                    startupForget();
                if (startup && update.kind === "event") {
                    const type: string = update.event.type;
                    changed.add(type);
                    if (
                        type === "policies.changed" ||
                        type === "member.updated" ||
                        type === "member.removed" ||
                        type === "team.created" ||
                        type === "team.updated" ||
                        type === "team.removed"
                    )
                        startupForget();
                }
                if (update.kind === "connected") connected = update;
                else if (update.kind === "disconnected") connected = undefined;
                if (
                    update.kind === "connected" ||
                    update.kind === "disconnected" ||
                    update.kind === "draining"
                )
                    connectionUpdate = update;
                publish({ kind: "update", update });
            },
            errorReceived(error: unknown): void {
                startupForget();
                onboardingPublish(undefined);
                publish({
                    kind: "error",
                    error: error instanceof Error ? error : new Error(String(error)),
                });
            },
            close(): void {
                closed = true;
                startup = undefined;
                // Wake parked iterators so their finally blocks release listeners.
                for (const listener of listeners) listener({ kind: "reconcile" });
                listeners.clear();
                onboarding = undefined;
            },
        },
    };
}
