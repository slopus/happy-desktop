import type { HappyIntegration } from "happy-desktop-client";
import { happyAgentMobileConnectorStoreNoop } from "../happyAgent/happyAgentMobileConnectorStore.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import {
    happyMobileDirectPaired,
    type HappyDesktopMobileStep,
    type HappyMobileOnboardingSnapshot,
    type HappyMobileOnboardingStore,
    type HappyMobileOnboardingStoreOptions,
} from "./happyMobileOnboardingStore.js";
import { t } from "happy-desktop-i18n";

/**
 * The guided phone setup: one code that gets the app and pairs it directly.
 * The phone reaches this computer through Happy Agent alone, so nothing is
 * installed on the computer for it. The Happy Agent's integration is read only
 * to learn whether this computer is already linked through the Happy server;
 * the desktop never starts a relay pairing.
 */
export function happyDesktopMobileOnboardingStoreCreate(
    options: HappyMobileOnboardingStoreOptions,
): HappyMobileOnboardingStore {
    const listeners = new Set<() => void>();
    const direct = options.mobileConnector ?? happyAgentMobileConnectorStoreNoop;
    let directOpen = false;
    let directUnobserve: (() => void) | undefined;
    /** The pairing seen under way on this step's code: only its completion is this step's. */
    let directPairingId: string | undefined;
    let snapshot: HappyMobileOnboardingSnapshot = options.initialSkipped
        ? { status: "skipped" }
        : { status: "desktop", step: { kind: "link" } };
    let skipped = options.initialSkipped === true;
    let continued = false;
    let disposed = false;
    let integration: HappyIntegration | undefined;
    let network: AbortController | undefined;
    let networkError: string | undefined;
    let transportOnline = false;

    const active = () => !disposed && !skipped && !continued && listeners.size > 0;
    const errorMessage = (error: unknown) => happyAgentUserError(error).message;
    const step = (): HappyDesktopMobileStep => {
        // A saved pairing is the finished state, whether it was made just now
        // or on an earlier run: there is nothing left to ask for.
        if (integration?.configured) {
            const online = integration.status === "connected" && transportOnline && !networkError;
            return {
                kind: "connected",
                online,
                ...(!online
                    ? {
                          message: networkError ?? t().desktop.mobileSetup.pairingSaved,
                      }
                    : {}),
            };
        }
        return { kind: "link" };
    };
    /**
     * A phone paired directly on this step's code: with `directPairedContinues`
     * the step is finished, as Continue would finish it. Only a pairing seen
     * under way here counts, however its end was learned: from its own event,
     * or from the first read after an outage. One the Happy Agent still holds
     * from before this step, or one that ended any other way, moves nothing.
     */
    const directRead = () => {
        if (!directOpen) return;
        const read = direct.get().connector;
        const pairing = read.kind === "ready" ? read.connector.pairing : null;
        if (!pairing) return;
        if (pairing.status === "waiting" || pairing.status === "verifying") {
            directPairingId = pairing.id;
            return;
        }
        if (pairing.id !== directPairingId) return;
        // Settled, one way or the other: it is not read twice.
        directPairingId = undefined;
        if (pairing.status !== "completed" || !options.directPairedContinues || !active()) return;
        continued = true;
        publish();
        stop();
    };
    /** The direct code is offered exactly while the link step is on screen. */
    const directSync = () => {
        const wanted = active() && snapshot.status === "desktop" && snapshot.step.kind === "link";
        if (wanted === directOpen) return;
        directOpen = wanted;
        if (wanted) {
            direct.pairingOpen();
            directUnobserve = direct.pairingObserve(directRead);
            // A code another window already shows is this step's too.
            directRead();
        } else {
            directUnobserve?.();
            directUnobserve = undefined;
            // The pairing seen under way is remembered: closing asks for it to
            // be cancelled, and one that finished all the same is still this
            // step's when it is shown again.
            direct.pairingClose();
        }
    };
    const publish = () => {
        if (disposed) return;
        snapshot = skipped
            ? { status: "skipped" }
            : continued
              ? { status: "configured" }
              : { status: "desktop", step: step() };
        directSync();
        for (const listener of listeners) listener();
    };
    const stop = () => {
        network?.abort();
        network = undefined;
        transportOnline = false;
    };
    function adopt(next: HappyIntegration, authoritative = false): void {
        if (!active()) return;
        if (!authoritative && integration && integration.version.localeCompare(next.version) > 0)
            return;
        integration = next;
        networkError = undefined;
        publish();
    }
    async function read(signal: AbortSignal): Promise<void> {
        const response = await options.client.getHappyIntegration({ signal });
        if (!signal.aborted) {
            transportOnline = true;
            adopt(response.integration);
        }
    }
    async function follow(abort: AbortController): Promise<void> {
        for await (const input of options.sync.follow({
            signal: abort.signal,
            events: ["happy.integration.updated"],
        })) {
            if (abort.signal.aborted) return;
            try {
                if (input.kind === "error") throw input.error;
                if (input.kind === "bootstrap") {
                    transportOnline = true;
                    // Without a relay integration nothing is linked through it.
                    if (!input.bootstrap.happyIntegration) continue;
                    // A fresh daemon bootstrap establishes a new version baseline.
                    adopt(input.bootstrap.happyIntegration, true);
                } else if (input.kind === "reconcile" && input.startup?.happyIntegration) {
                    transportOnline = true;
                    adopt(input.startup.happyIntegration);
                } else if (
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "connected")
                ) {
                    await read(abort.signal);
                } else if (
                    input.kind === "update" &&
                    (input.update.kind === "disconnected" || input.update.kind === "draining")
                ) {
                    transportOnline = false;
                    networkError = t().desktop.mobileSetup.localAgentUnreachable;
                    publish();
                } else if (
                    input.kind === "update" &&
                    input.update.kind === "event" &&
                    input.update.event.type === "happy.integration.updated"
                ) {
                    adopt(input.update.event.payload.integration);
                }
            } catch (error) {
                if (abort.signal.aborted) return;
                transportOnline = false;
                networkError = errorMessage(error);
                publish();
            }
        }
    }
    function start(): void {
        if (!active() || network) return;
        const abort = new AbortController();
        network = abort;
        void follow(abort)
            .catch((error: unknown) => {
                if (abort.signal.aborted) return;
                transportOnline = false;
                networkError = errorMessage(error);
                publish();
            })
            .finally(() => {
                if (network === abort) {
                    network = undefined;
                    transportOnline = false;
                    publish();
                }
            });
    }
    return {
        direct,
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            start();
            directSync();
            return () => {
                listeners.delete(listener);
                if (listeners.size) return;
                stop();
                publish();
            };
        },
        happyMobileConnect() {
            if (!active() || snapshot.status !== "desktop") return;
            // A phone paired directly: phone setup is done.
            const directPaired =
                snapshot.step.kind === "link" && directOpen && happyMobileDirectPaired(direct);
            // Until a phone is linked there is nothing to go on to.
            if (snapshot.step.kind !== "connected" && !directPaired) return;
            continued = true;
            publish();
            stop();
        },
        happyMobileSkip() {
            if (!active()) return;
            skipped = true;
            stop();
            publish();
            options.onOutput?.({ type: "happyMobileSkipped" });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            directUnobserve?.();
            directUnobserve = undefined;
            if (directOpen) direct.pairingClose();
            directOpen = false;
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}
