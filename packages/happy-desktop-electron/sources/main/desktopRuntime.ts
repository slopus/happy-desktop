import { join } from "node:path";
import type {
    DesktopBrowserNetwork,
    DesktopBrowserProfileRequest,
    DesktopBrowserProxyTarget,
    DesktopRuntimeSnapshot,
    DesktopStartRequest,
    DesktopTopology,
    DesktopTopologyTarget,
    DesktopUpdateSnapshot,
} from "../shared/desktopContract";
import {
    desktopSettingsActivate,
    desktopSettingsRead,
    desktopSettingsWrite,
    desktopTopologyIdCreate,
    type DesktopSettings,
} from "./desktopSettings";
import {
    desktopActiveTarget,
    desktopStartRequestValidate,
    desktopTopologyRequest,
    desktopTopologyTarget,
} from "./runtimeValidation";
import {
    HappyAgentStartTimeoutError,
    localHappyAgentConnectorCreate,
    type LocalHappyAgentConnection,
    type LocalHappyAgentConnector,
} from "./localHappyAgent";
import { HappyAgentDataNewerError } from "./happyAgentDataVersion";
import { HappyAgentApi, type OnboardingState, type ProjectListResponse } from "./happyAgentApi";
import type { LocalHappyAgentOnboardingState } from "./localOnboarding";
import {
    HappyAgentDaemonHttpError,
    happyAgentDaemonConnectionUnavailable,
    type HappyAgentDaemonClient,
    type HappyAgentDaemonInspectorResponse,
    type HappyAgentDaemonInspectorStopResponse,
} from "./happyAgentDaemonClient";
import type { HtmlPreviewProxyHandle } from "./htmlPreviewProxy";
import type { ArtifactSiteHandle } from "./artifactSite";
import type { DeviceBridgeHost } from "./deviceBridgeHost";
import { happyAgentRendererOrigin, type HappyAgentRendererProxy } from "./happyAgentRendererProxy";
import { happyAgentHttpProxyCreate, type HappyAgentHttpProxyHandle } from "./happyAgentHttpProxy";
import type { Duplex } from "node:stream";
import type { HappyCloudBrowser, HappyCloudWebPreview } from "./happyCloudBrowser";
import { happyCloudServerNameOf } from "../shared/happyCloud";

export type HappyAgentHttpProxyStart = (
    connection: LocalHappyAgentConnection,
    onConnectionError: (error: unknown) => void,
) => Promise<HappyAgentHttpProxyHandle>;

const idleUpdate: DesktopUpdateSnapshot = { status: "idle" };
/**
 * How long to wait before each fresh attempt at reaching the daemon.
 *
 * A daemon Happy just asked to start is not listening the instant the command
 * returns, and a socket refused half a second into a cold boot is not a broken
 * machine — it is a machine that is still waking up. Reporting the first refusal
 * as a failure puts a "could not reach Happy Agent" screen in front of someone whose Happy Agent
 * was about to answer, so the first few refusals are simply waited out. The
 * delays grow so a genuinely dead daemon still gives up quickly.
 */
const connectAttemptDelaysMs: readonly number[] = [0, 400, 1_200, 2_500];
const onboardingRequestTimeoutMs = 5_000;

export interface DesktopRuntimePaths {
    readonly root: string;
}

export interface DesktopRuntimeOptions {
    readonly rendererProxy?: HappyAgentRendererProxy;
    readonly localHappyAgentConnector?: LocalHappyAgentConnector;
    readonly happyAgentHttpProxyStart?: HappyAgentHttpProxyStart;
    /**
     * The exact hosted or development renderer origin. It is the only browser
     * origin the loopback Happy Agent proxy answers cross-origin.
     */
    readonly rendererOrigin?: string;
    /** The window's HTML preview proxy, so a Happy Agent's documents can be published. */
    readonly htmlPreview?: HtmlPreviewProxyHandle;
    /** The artifact partition's sites, so a Happy Agent's HTML artifacts can be served. */
    readonly artifactSite?: ArtifactSiteHandle;
    /** The app's bridges, which every daemon connection this runtime makes serves. */
    readonly deviceBridges?: DeviceBridgeHost;
    /** Happy Cloud servers' networks, reached without the host Happy Agent. */
    readonly happyCloudBrowser?: HappyCloudBrowser;
    readonly debug?: (message: string) => void;
}

/** Owns the active local-Happy Agent topology and one immutable renderer snapshot. */
export class DesktopRuntime implements AsyncDisposable {
    private activationGeneration = 0;
    /** Advances whenever the daemon backing the stable local proxy changes. */
    private connectionGeneration = 0;
    private activeTopology?: DesktopTopology;
    private closed = false;
    private closeTask?: Promise<void>;
    private readonly listeners = new Set<(snapshot: DesktopRuntimeSnapshot) => void>();
    private operation = Promise.resolve();
    private persistOnSuccess = false;
    private reconnectTask?: Promise<void>;
    private happyAgentConnection?: LocalHappyAgentConnection;
    private happyAgentClient?: {
        readonly generation: number;
        readonly client: HappyAgentApi;
    };
    private happyAgentProxy?: HappyAgentHttpProxyHandle;
    /**
     * Whether each network the local Happy Agent named is this computer's own,
     * as it said when asked. Local mode's Happy Agent runs on this computer,
     * so its own network is reached without it.
     */
    private readonly localNetworksDirect = new Map<string, boolean>();
    private readonly happyCloudBrowser: HappyCloudBrowser | undefined;
    private settings?: DesktopSettings;
    private snapshotValue: DesktopRuntimeSnapshot;
    private readonly connector: LocalHappyAgentConnector;
    private readonly proxyStart: HappyAgentHttpProxyStart;
    private readonly rendererHttpUrl: string | undefined;

    private constructor(
        private readonly paths: DesktopRuntimePaths,
        settings: DesktopSettings | undefined,
        options: DesktopRuntimeOptions,
    ) {
        this.settings = settings;
        this.happyCloudBrowser = options.happyCloudBrowser;
        this.rendererHttpUrl = options.rendererProxy ? happyAgentRendererOrigin : undefined;
        this.connector = options.localHappyAgentConnector ?? localHappyAgentConnectorCreate();
        this.proxyStart =
            options.happyAgentHttpProxyStart ??
            ((connection, onConnectionError) =>
                happyAgentHttpProxyCreate({
                    client: connection.client,
                    onConnectionError,
                    ...(options.rendererProxy ? { rendererProxy: options.rendererProxy } : {}),
                    ...(options.rendererOrigin ? { allowedOrigin: options.rendererOrigin } : {}),
                    ...(options.htmlPreview ? { htmlPreview: options.htmlPreview } : {}),
                    ...(options.artifactSite ? { artifactSite: options.artifactSite } : {}),
                    ...(options.deviceBridges ? { deviceBridges: options.deviceBridges } : {}),
                    ...(options.debug ? { debug: options.debug } : {}),
                }));
        // Only a computer someone asked to run a Happy Agent starts one. Until
        // then the runtime is off, and Happy Cloud works without it.
        if (!settings) {
            this.snapshotValue = {
                phase: "off",
                ...(this.rendererHttpUrl ? { directHttpUrl: this.rendererHttpUrl } : {}),
                targets: this.targets(),
                update: idleUpdate,
            };
            return;
        }
        const active =
            settings.topologies.find(({ id }) => id === settings.activeTopologyId) ??
            settings.topologies[0]!;
        this.activeTopology = active;
        this.snapshotValue = {
            phase: "starting",
            message: "Connecting to your local Happy Agent daemon…",
            request: desktopTopologyRequest(active),
            targets: this.targets(),
            update: idleUpdate,
        };
    }

    static async create(
        paths: DesktopRuntimePaths,
        options: DesktopRuntimeOptions = {},
    ): Promise<DesktopRuntime> {
        const settings = await desktopSettingsRead(join(paths.root, "desktop-settings.json"));
        const runtime = new DesktopRuntime(paths, settings, options);
        if (runtime.activeTopology)
            void runtime
                .serial(() =>
                    runtime.startValidated(runtime.activeTopology!, runtime.persistOnSuccess),
                )
                .catch(() => undefined);
        return runtime;
    }

    get(): DesktopRuntimeSnapshot {
        return this.snapshotValue;
    }

    subscribe(listener: (snapshot: DesktopRuntimeSnapshot) => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    localInspectorStart(expectedConnectionId: number): Promise<HappyAgentDaemonInspectorResponse> {
        return this.serial(async () => {
            const client = this.localConnectionRequire(expectedConnectionId).client;
            const result = await client.startInspector();
            this.localConnectionRequire(expectedConnectionId);
            return result;
        });
    }

    localInspectorStop(
        expectedConnectionId: number,
    ): Promise<HappyAgentDaemonInspectorStopResponse> {
        return this.serial(async () => {
            const client = this.localConnectionRequire(expectedConnectionId).client;
            const result = await client.stopInspector();
            this.localConnectionRequire(expectedConnectionId);
            return result;
        });
    }

    /** Resolves Happy Agent's complete ordered onboarding contract for this daemon. */
    localOnboardingResolve(expectedConnectionId: number): Promise<LocalHappyAgentOnboardingState> {
        return this.serial(() => this.localOnboardingResolveOnce(expectedConnectionId));
    }

    private async localOnboardingResolveOnce(
        expectedConnectionId: number,
    ): Promise<LocalHappyAgentOnboardingState> {
        const connection = this.localConnectionRequire(expectedConnectionId);
        const client = this.localHappyAgentClient();
        if (!client) throw new Error("The local Happy Agent daemon is unavailable.");
        const state = await connectedHappyAgentOnboardingResolve(client);
        if (
            this.snapshotValue.phase !== "ready" ||
            this.snapshotValue.connectionId !== expectedConnectionId ||
            this.happyAgentConnection !== connection
        )
            throw new Error("The local Happy Agent changed while Happy was examining it.");
        return state;
    }

    localOnboardingFreshness(expectedConnectionId: number): Promise<"fresh" | "used"> {
        return this.serial(async () => {
            this.localConnectionRequire(expectedConnectionId);
            const client = this.localHappyAgentClient();
            if (!client) throw new Error("The local Happy Agent daemon is unavailable.");
            const catalog = await client.json<ProjectListResponse>({
                method: "GET",
                path: "v0/projects",
            });
            this.localConnectionRequire(expectedConnectionId);
            return catalog.projects.length > 0 ? "used" : "fresh";
        });
    }

    localOnboardingProjectAdd(
        expectedConnectionId: number,
        path: string,
    ): Promise<{ readonly path: string }> {
        return this.serial(async () => {
            this.localConnectionRequire(expectedConnectionId);
            const client = this.localHappyAgentClient();
            if (!client) throw new Error("The local Happy Agent daemon is unavailable.");
            await client.json({ method: "POST", path: "v0/projects", json: { path } });
            return { path };
        });
    }

    private localConnectionRequire(expectedConnectionId: number): LocalHappyAgentConnection {
        if (
            this.snapshotValue.phase !== "ready" ||
            this.snapshotValue.mode !== "local" ||
            this.snapshotValue.connectionId !== expectedConnectionId ||
            !this.happyAgentConnection
        )
            throw new Error("The local Happy Agent changed before Happy could finish.");
        return this.happyAgentConnection;
    }

    /** The one shared Happy Agent HTTP client for this local activation. */
    private localHappyAgentClient(): HappyAgentApi | undefined {
        const endpoint = this.localHappyAgentEndpoint();
        if (!endpoint) return undefined;
        const generation = this.connectionGeneration;
        if (this.happyAgentClient?.generation !== generation) {
            this.happyAgentClient = {
                client: new HappyAgentApi({
                    endpoint,
                    token: "happy-local-capability",
                }),
                generation,
            };
        }
        return this.happyAgentClient.client;
    }

    /** The capability-scoped raw daemon endpoint for local mode. */
    private localHappyAgentEndpoint(): string | undefined {
        if (this.snapshotValue.phase !== "ready" || this.snapshotValue.mode !== "local")
            return undefined;
        const endpoint = this.happyAgentProxy?.url;
        return endpoint ? endpoint.replace(/\/$/u, "") : undefined;
    }

    /** Asks the agent's own connection which network its traffic leaves from. */
    async browserNetworkResolve(
        target: DesktopBrowserProxyTarget,
        signal?: AbortSignal,
    ): Promise<string> {
        if (this.browserNetworkCloud(target.connectionId))
            return await this.happyCloudBrowserRequire().networkResolve(target, signal);
        const host = this.browserHost();
        const client = target.connectionId === null ? host : host.connection(target.connectionId);
        const answer = await client.getWorkspaceAgentNetwork(
            target.workspaceId,
            target.agentId,
            signal,
        );
        if (target.connectionId === null)
            this.localNetworksDirect.set(answer.networkId, answer.kind === "host");
        return answer.networkId;
    }

    /**
     * Whether a profile loads its pages directly from this computer instead of
     * through its network's tunnel: only a workspace tab's, on the network the
     * local Happy Agent said is this computer's own. A network not asked about
     * in this run is asked about through the tab's agent; an answer naming
     * another network says nothing about this one, which then keeps its tunnel.
     */
    async browserNetworkDirect(
        request: DesktopBrowserProfileRequest,
        signal?: AbortSignal,
    ): Promise<boolean> {
        if (request.connectionId !== null || request.artifactId !== undefined) return false;
        const known = this.localNetworksDirect.get(request.networkId);
        if (known !== undefined || request.agent === undefined) return known === true;
        await this.browserNetworkResolve({ connectionId: null, ...request.agent }, signal);
        return this.localNetworksDirect.get(request.networkId) === true;
    }

    /**
     * Whether a connection is a Happy Cloud server, whose networks are reached
     * from here rather than through the host Happy Agent, and whose tunnels
     * are counted and limited.
     */
    browserNetworkCloud(connectionId: string | null): boolean {
        return connectionId !== null && happyCloudServerNameOf(connectionId) !== undefined;
    }

    /**
     * Has a profile's unused kept tunnels given back when an opening for the
     * same server waits for one; nothing to do for a network not on Happy Cloud.
     */
    browserTunnelsReclaimRegister(network: DesktopBrowserNetwork, reclaim: () => void): () => void {
        if (!this.browserNetworkCloud(network.connectionId) || !this.happyCloudBrowser)
            return () => undefined;
        return this.happyCloudBrowser.idleReclaimRegister(network.connectionId!, reclaim);
    }

    /**
     * Reads a web preview of a Happy Cloud server: the port its page is on.
     * Previews exist only on Happy Cloud.
     */
    async browserPreviewRead(
        connectionId: string,
        previewId: string,
        signal?: AbortSignal,
    ): Promise<HappyCloudWebPreview> {
        if (!this.browserNetworkCloud(connectionId))
            throw new Error("Only a Happy Cloud server keeps previews.");
        return await this.happyCloudBrowserRequire().previewRead(connectionId, previewId, signal);
    }

    /** Opens one raw stream to a web preview's port, which only its server names. */
    async browserPreviewTunnelOpen(
        connectionId: string,
        previewId: string,
        signal: AbortSignal,
    ): Promise<Duplex> {
        if (!this.browserNetworkCloud(connectionId))
            throw new Error("Only a Happy Cloud server keeps previews.");
        return await this.happyCloudBrowserRequire().previewTunnelOpen(
            connectionId,
            previewId,
            signal,
        );
    }

    /** Has a preview profile's unused kept tunnels given back when the server's limit is reached. */
    browserPreviewReclaimRegister(connectionId: string, reclaim: () => void): () => void {
        if (!this.browserNetworkCloud(connectionId) || !this.happyCloudBrowser)
            return () => undefined;
        return this.happyCloudBrowser.idleReclaimRegister(connectionId, reclaim);
    }

    private happyCloudBrowserRequire(): HappyCloudBrowser {
        if (!this.happyCloudBrowser) throw new Error("This desktop cannot open Happy Cloud pages.");
        return this.happyCloudBrowser;
    }

    /** Opens a browser tunnel into one network through its owning connection. */
    async openHttpProxy(network: DesktopBrowserNetwork, signal?: AbortSignal): Promise<Duplex> {
        if (this.browserNetworkCloud(network.connectionId)) {
            if (network.artifactId !== undefined)
                throw new Error("A live artifact's page cannot open from Happy Cloud yet.");
            return await this.happyCloudBrowserRequire().tunnelOpen(
                network.connectionId!,
                network.networkId,
                signal ?? AbortSignal.timeout(10_000),
            );
        }
        const host = this.browserHost();
        const client = network.connectionId === null ? host : host.connection(network.connectionId);
        try {
            // A live artifact's page reaches only what the daemon allows it, so
            // it never opens the network's own, unrestricted tunnel.
            return await (network.artifactId === undefined
                ? client.openNetworkHttpProxy(network.networkId, signal)
                : client.openArtifactHttpProxy(network.artifactId, signal));
        } catch (error) {
            // The browser proxy gives a tunnel a deadline; running out of it is
            // the daemon not answering, unlike the page or profile going away.
            const timedOut =
                signal?.reason instanceof DOMException && signal.reason.name === "TimeoutError";
            const refused = error instanceof HappyAgentDaemonHttpError && !signal?.aborted;
            if (!refused && !timedOut) throw error;
            // A failure reads better beside the versions that gave it. Through
            // a remote connection both the local daemon that forwards the tunnel
            // and the remote one that opens it can be at fault, so name both.
            const [local, remote] = await Promise.all([
                daemonVersion(host),
                client === host ? undefined : daemonVersion(client),
            ]);
            const detail =
                client === host
                    ? local && ` Happy Agent ${local}.`
                    : (local || remote) &&
                      ` Forwarding Happy Agent ${local ?? "unknown"}; target Happy Agent ${remote ?? "unknown"}.`;
            if (refused)
                throw detail
                    ? new HappyAgentDaemonHttpError(error.statusCode, `${error.message}${detail}`)
                    : error;
            throw new Error(`Happy Agent did not open the tunnel in time.${detail || ""}`, {
                cause: error,
            });
        }
    }

    /** Every team server's address in the host Happy Agent's roster, by connection. */
    serverRoster(): Promise<ReadonlyMap<string, string>> {
        return this.browserHost().serverRoster();
    }

    /**
     * Reads a team server's health through the host Happy Agent, with its
     * sign-in, so the roster learns which installation it reached.
     */
    async serverHealthRead(connectionId: string): Promise<void> {
        await this.browserHost().connection(connectionId).health();
    }

    private browserHost() {
        if (
            this.snapshotValue.phase !== "ready" ||
            this.snapshotValue.mode !== "local" ||
            !this.happyAgentConnection
        )
            throw new Error("The local Happy Agent daemon is unavailable.");
        return this.happyAgentConnection.client;
    }

    start(request: DesktopStartRequest): Promise<void> {
        return this.serial(async () => {
            desktopStartRequestValidate(request);
            const topology = this.activeTopology ?? {
                id: desktopTopologyIdCreate(),
                mode: "local" as const,
            };
            // Asking is what makes this computer run one, so the next launch
            // starts it again even when this attempt does not get that far.
            if (!this.settings?.topologies.some(({ id }) => id === topology.id)) {
                const settings = desktopSettingsActivate(this.settings, topology);
                await desktopSettingsWrite(
                    join(this.paths.root, "desktop-settings.json"),
                    settings,
                );
                this.settings = settings;
            }
            await this.startValidated(topology, true);
        });
    }

    retry(): Promise<void> {
        return this.serial(async () => {
            if (!this.activeTopology) throw new Error("There is no desktop topology to retry.");
            // A retry started from a failure keeps that failure on screen and
            // only marks itself as running, so the window can put the waiting on
            // the button the person pressed instead of replacing what they were
            // reading with a loading screen and then the same error again.
            const failure = this.snapshotValue.phase === "error" ? this.snapshotValue : undefined;
            if (failure) this.publish({ ...failure, retrying: true });
            await this.startValidated(this.activeTopology, this.persistOnSuccess, !!failure);
        });
    }

    /** Reconnects one failed normal-daemon transport and coalesces concurrent IPC failures. */
    reconnectLocal(error: unknown): Promise<void> {
        if (!happyAgentDaemonConnectionUnavailable(error)) return Promise.resolve();
        if (this.reconnectTask) return this.reconnectTask;
        const topology = this.activeTopology;
        const generation = this.activationGeneration;
        const failedConnection = this.happyAgentConnection;
        const proxy = this.happyAgentProxy;
        if (
            !topology ||
            topology.mode !== "local" ||
            this.closed ||
            this.snapshotValue.phase !== "ready" ||
            this.snapshotValue.mode !== "local" ||
            !failedConnection ||
            !proxy
        )
            return Promise.resolve();
        const task = this.serial(async () => {
            if (
                this.closed ||
                this.activationGeneration !== generation ||
                this.activeTopology?.id !== topology.id ||
                this.snapshotValue.phase !== "ready" ||
                this.happyAgentConnection !== failedConnection ||
                this.happyAgentProxy !== proxy
            )
                return;
            // Reconnect may attach to a replacement, but must respect a user who stopped the
            // daemon from its tray or CLI. Initial startup and explicit retry still start it.
            const replacement = await this.connector.connect({ startIfMissing: false });
            if (
                this.closed ||
                this.activationGeneration !== generation ||
                this.activeTopology?.id !== topology.id ||
                this.snapshotValue.phase !== "ready" ||
                this.happyAgentConnection !== failedConnection ||
                this.happyAgentProxy !== proxy
            ) {
                replacement.close();
                return;
            }
            try {
                await proxy.replace({
                    client: replacement.client,
                });
            } catch (replaceError) {
                replacement.close();
                throw replaceError;
            }
            this.happyAgentConnection = replacement;
            this.happyAgentClient = undefined;
            failedConnection.close();
            const snapshot = this.snapshotValue;
            if (snapshot.phase === "ready") {
                const connectionId = ++this.connectionGeneration;
                this.publish({
                    ...snapshot,
                    activeTarget: {
                        ...snapshot.activeTarget,
                        happyAgentVersion: replacement.version,
                    },
                    connectionId,
                });
            }
        });
        const tracked = task.finally(() => {
            if (this.reconnectTask === tracked) this.reconnectTask = undefined;
        });
        this.reconnectTask = tracked;
        return tracked;
    }

    reset(): Promise<void> {
        return this.serial(async () => {
            const topology = this.activeTopology ?? {
                id: desktopTopologyIdCreate(),
                mode: "local" as const,
            };
            await this.startValidated(topology, this.persistOnSuccess);
        });
    }

    topologySelect(topologyId: string): Promise<void> {
        return this.serial(async () => {
            if (
                this.snapshotValue.phase === "ready" &&
                this.snapshotValue.activeTargetId === topologyId
            )
                return;
            const topology = this.settings?.topologies.find(({ id }) => id === topologyId);
            if (!topology) throw new Error("The selected Happy topology does not exist.");
            await this.startValidated(topology, true);
        });
    }

    updateSet(update: DesktopUpdateSnapshot): void {
        this.publish({ ...this.snapshotValue, update } as DesktopRuntimeSnapshot);
    }

    close(): Promise<void> {
        this.closeTask ??= this.closeOnce();
        return this.closeTask;
    }

    async [Symbol.asyncDispose](): Promise<void> {
        await this.close();
    }

    private async closeOnce(): Promise<void> {
        this.closed = true;
        this.activationGeneration += 1;
        await this.serial(async () => this.localDispose());
    }

    /**
     * Reaches the daemon, waiting out the refusals that a starting daemon gives.
     *
     * Only a connection that failed for a reason another attempt could change is
     * retried: a missing agent and a daemon that refuses on its own terms
     * — no signed-in coding assistant, for instance — will answer exactly the
     * same way in two seconds, and waiting on them only makes the window feel
     * broken. Returns nothing when this activation was superseded while waiting.
     */
    private async connectAttempt(
        generation: number,
    ): Promise<LocalHappyAgentConnection | undefined> {
        let failure: unknown;
        for (const [index, delay] of connectAttemptDelaysMs.entries()) {
            if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
            if (generation !== this.activationGeneration) return undefined;
            try {
                return await this.connector.connect();
            } catch (error) {
                failure = error;
                if (index === connectAttemptDelaysMs.length - 1) break;
                if (!connectAttemptRetryable(error)) break;
            }
        }
        throw failure;
    }

    private async startValidated(
        topology: DesktopTopology,
        persist: boolean,
        inPlace = false,
    ): Promise<void> {
        if (this.closed) throw new Error("The desktop runtime is closed.");
        const generation = ++this.activationGeneration;
        this.localDispose();
        this.activeTopology = topology;
        this.persistOnSuccess = persist;
        const request = desktopTopologyRequest(topology);
        if (!inPlace)
            this.publish({
                phase: "starting",
                message: "Connecting to your local Happy Agent daemon…",
                request,
                targets: this.targets(),
                update: this.snapshotValue.update,
            });
        try {
            const connection = await this.connectAttempt(generation);
            if (connection === undefined) return;
            if (generation !== this.activationGeneration) {
                connection.close();
                return;
            }
            this.happyAgentConnection = connection;
            const connectionId = ++this.connectionGeneration;
            const proxy = await this.proxyStart(connection, (error) => {
                void this.reconnectLocal(error).catch(() => undefined);
            });
            if (generation !== this.activationGeneration) {
                proxy.close();
                connection.close();
                this.happyAgentConnection = undefined;
                return;
            }
            this.happyAgentProxy = proxy;
            const happyAgentVersion = connection.version;
            const happyAgentHttpUrl = this.rendererHttpUrl ?? proxy.url;
            if (this.persistOnSuccess) {
                const settings = desktopSettingsActivate(this.settings, topology);
                await desktopSettingsWrite(
                    join(this.paths.root, "desktop-settings.json"),
                    settings,
                );
                this.settings = settings;
                this.persistOnSuccess = false;
            }
            if (generation !== this.activationGeneration) return;
            const activeTarget = desktopActiveTarget(
                topology,
                happyAgentVersion,
                happyAgentHttpUrl,
            );
            this.publish({
                phase: "ready",
                activeTarget,
                activeTargetId: activeTarget.id,
                connectionId,
                mode: topology.mode,
                targets: this.targets(),
                update: this.snapshotValue.update,
            });
        } catch (error) {
            this.localDispose();
            if (generation !== this.activationGeneration) return;
            this.publish({
                phase: "error",
                message: displayError(error),
                ...(error instanceof HappyAgentStartTimeoutError
                    ? { code: "start_timeout" as const }
                    : error instanceof HappyAgentDataNewerError
                      ? { code: "data_newer" as const }
                      : {}),
                request,
                // Newer data refuses the same binary every time; an update is
                // the only thing that changes the answer.
                retryable: !(error instanceof HappyAgentDataNewerError),
                targets: this.targets(),
                update: this.snapshotValue.update,
            });
            throw error;
        }
    }

    private localDispose(): void {
        this.happyAgentClient = undefined;
        this.happyAgentProxy?.close();
        this.happyAgentProxy = undefined;
        this.happyAgentConnection?.close();
        this.happyAgentConnection = undefined;
    }

    private publish(snapshot: DesktopRuntimeSnapshot): void {
        this.snapshotValue = snapshot;
        for (const listener of this.listeners) listener(snapshot);
    }

    private serial<T>(work: () => Promise<T>): Promise<T> {
        const next = this.operation.then(work, work);
        this.operation = next.then(
            () => undefined,
            () => undefined,
        );
        return next;
    }

    private targets(): readonly DesktopTopologyTarget[] {
        const configured = this.settings?.topologies ?? [];
        const active =
            this.activeTopology && !configured.some(({ id }) => id === this.activeTopology?.id)
                ? [this.activeTopology]
                : [];
        return [...configured, ...active].map(desktopTopologyTarget);
    }
}

/**
 * Whether waiting and asking again could plausibly answer differently.
 *
 * Only the transport's own refusals qualify — a socket that is not there yet, a
 * connection dropped mid-handshake, an attempt that timed out. Anything the
 * daemon said deliberately, and anything about this machine's setup, is a fact
 * rather than a moment, and repeating the question just delays saying so.
 */
function connectAttemptRetryable(error: unknown): boolean {
    return happyAgentDaemonConnectionUnavailable(error);
}

function displayError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/**
 * Resolves onboarding from the daemon Happy has already authenticated.
 *
 * The shell owns native setup work, but it does not interpret the Happy Agent
 * protocol version. The hosted renderer can move independently of the packaged
 * shell, so compatibility belongs to the renderer connection that actually
 * consumes the protocol. Main asks only for daemon-owned onboarding state.
 */
async function connectedHappyAgentOnboardingResolve(
    client: HappyAgentApi,
): Promise<LocalHappyAgentOnboardingState> {
    try {
        const state = await client.json<OnboardingState>({
            method: "GET",
            path: "v0/onboarding",
            signal: AbortSignal.timeout(onboardingRequestTimeoutMs),
        });
        // A profile is not asked for here: a solo machine runs without one, and a
        // team deployment sets it up as part of joining the team.
        return { state: state.steps.providers.done ? "complete" : "provider_setup" };
    } catch (error) {
        return happyAgentUnreachableState(error);
    }
}

function happyAgentUnreachableState(error: unknown): LocalHappyAgentOnboardingState {
    return {
        message: displayError(error).slice(0, 2_048) || "Happy Agent could not be reached.",
        state: "happy_agent_unreachable",
    };
}

export { happyAgentDaemonConnectionUnavailable };

/** A daemon's version for an error message, or nothing when it does not answer quickly. */
function daemonVersion(client: HappyAgentDaemonClient): Promise<string | undefined> {
    return client
        .health(AbortSignal.timeout(2_000))
        .then(({ version }) => `${version.daemon}, protocol ${String(version.protocol)}`)
        .catch(() => undefined);
}
