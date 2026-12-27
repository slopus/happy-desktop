import { useSyncExternalStore, type ReactNode } from "react";
import { SplashCover } from "happy-desktop-ui";
import type { DesktopRuntimeSnapshot, LocalOnboardingSnapshot } from "../shared/desktopContract";
import type { LocalOnboardingStore } from "./localOnboardingStore";
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";

/**
 * Whether this window has ever finished starting up.
 *
 * A window-lifetime fact rather than component state: the cover belongs in front
 * of the very first mount and never again, so losing a Happy Agent an hour later
 * degrades the surfaces that Happy Agent owns instead of replacing the app with a
 * loader. Module scope is what makes that hold however the tree below remounts —
 * a flag inside a component could be reset by a remount, which is exactly the
 * case it exists to rule out.
 */
let booted = false;

/**
 * Forgets that this window ever started, so the next mount boots as a cold one.
 *
 * The single caller is the agent restart, which discards the entire app and
 * builds it again from nothing. That is a real cold start — new stores, no
 * carried state, every Happy Agent connected from scratch — so the cover belongs in front
 * of it exactly as it belongs in front of the first one. This is not a way to
 * bring the cover back for a disconnect; a disconnect never calls it.
 */
export function desktopBootForget(): void {
    booted = false;
    cloudCoverSpent = false;
}

/**
 * Marks this window as started without the cover ever having been shown.
 *
 * The single caller is the first-launch welcome, which opens the window on a
 * whole screen of its own before anything has booted. Setup follows it, and
 * setup answers for itself screen by screen, so the cover must not come back
 * in front of it.
 */
export function desktopBootSkip(): void {
    booted = true;
}

/** How long a window showing a Happy Cloud server may stay on the mark alone. */
const CLOUD_COVER_MS = 5_000;
let cloudCoverSpent = false;

/**
 * Whether the mark has stood long enough. A clock rather than component state for the reason
 * `booted` is one, and it runs only while a cover that is still up watches it.
 */
function cloudCoverSubscribe(listener: () => void): () => void {
    if (cloudCoverSpent || booted) return () => undefined;
    const timer = setTimeout(() => {
        cloudCoverSpent = true;
        listener();
    }, CLOUD_COVER_MS);
    return () => clearTimeout(timer);
}

/** A Happy Agent that has said something conclusive about what it holds. */
function happyAgentSettled(happyAgent: HappyAgentDirectoryEntry): boolean {
    // Only a Happy Agent that is up owes an answer about its projects. One that is
    // unreachable has already given its answer, and waiting for a catalog it
    // cannot send would hold the cover for as long as that machine stays down.
    if (happyAgent.status !== "connected") return happyAgent.status !== "connecting";
    return happyAgent.projectsStatus !== "loading";
}

/**
 * Whether the window has something whole to show.
 *
 * Every screen before the workspace answers for itself: a machine that has to be
 * set up, a choice to make, a failure to read. Those are the window's real
 * content and the cover must get out of their way, so only the run-up to a
 * mounted workspace is covered.
 */
function bootReady(
    runtime: DesktopRuntimeSnapshot | undefined,
    happyAgents: readonly HappyAgentDirectoryEntry[],
    setup: LocalOnboardingSnapshot | undefined,
): boolean {
    // Nothing published yet: the main process has not even read its settings.
    if (!runtime) return false;
    // A screen someone is meant to read and act on is not a boot step.
    if (runtime.phase !== "starting" && runtime.phase !== "ready") return true;
    if (runtime.phase === "starting") return false;
    // Whether this machine still owes any setup is the main process's answer,
    // and it arrives on its own channel. Uncovering before it lands is a race
    // the machine can lose either way: quick, and the workspace mounts against a
    // machine that turns out to need setting up; slow, and setup's own first
    // screen appears after the cover has already gone.
    if (!setup) return false;
    // Resumed setup may need input before a workspace connection can exist.
    // Waiting for that connection would hide the very screen that can unblock
    // it. Transient probes still belong behind the cover on an ordinary boot.
    switch (setup.stage) {
        case "checking":
        case "connecting":
        case "examining":
            return false;
        case "inactive":
        case "complete":
            break;
        case "nodeMissing":
        case "daemonDownload":
        case "daemonStarting":
        case "connectFailed":
        case "providersMissing":
        case "assistantsFound":
        case "sandbox":
        case "project":
            return true;
    }
    // Connected, so the workspace is what comes next: wait for it to be worth
    // looking at rather than mounting an app around an empty sidebar.
    if (happyAgents.length === 0) return false;
    return happyAgents.every(happyAgentSettled);
}

/**
 * Holds the window on the muted Happy mark for the whole run-up to a mounted
 * workspace, then dissolves into it.
 *
 * The mark is all it says: no "Starting Happy Agent". A bare surface looked like
 * a window that had failed to render while a slow Happy Agent held the boot, so
 * the mark continues the one index.html paints before the bundle loads, in the
 * same place, and the window shows Happy from its first frame to the workspace.
 *
 * It sits above every desktop screen rather than inside the router, because the
 * boot crosses several of them — reading settings, connecting, first-run setup,
 * then the workspace — and a cover mounted inside any one of them is unmounted
 * and remounted as the window moves between them. That is visible: the cover
 * leaves and a new one arrives a frame later, which is the flicker this replaces.
 * One cover, mounted once, spans all of it.
 *
 * It is deliberately the one full-app loader the multiple-happy-agents plan allows, and only
 * that one. `booted` latches on the first complete boot, so no later disconnect,
 * reconnect, or navigation can bring it back.
 *
 * A Happy Agent on this computer needs no timeout here: one that cannot be reached
 * resolves to `disconnected` or `error` on its own and counts as settled. Happy Cloud
 * is reached over a network that may answer late or not at all, so with a Cloud server
 * on screen the mark gives way after `CLOUD_COVER_MS` to the app, which says that
 * it is connecting and lets the person switch servers or open Settings meanwhile.
 */
export function DesktopBootGate(props: {
    children: ReactNode;
    onboarding: LocalOnboardingStore;
    happyAgents: HappyAgentDirectoryStore;
    runtime: DesktopRuntimeStore;
}) {
    const runtime = useSyncExternalStore(
        props.runtime.subscribe,
        props.runtime.get,
        props.runtime.get,
    );
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const setup = useSyncExternalStore(
        props.onboarding.subscribe,
        props.onboarding.get,
        props.onboarding.get,
    );
    // One element whether or not the window has booted, so latching the boot
    // never remounts the app below it.
    const uncovered = booted;
    const local = directory.happyAgents.filter((entry) => entry.id === "local");
    const coverSpent = useSyncExternalStore(
        cloudCoverSubscribe,
        () => cloudCoverSpent,
        () => cloudCoverSpent,
    );
    const ready =
        booted ||
        bootReady(runtime, local, setup.onboarding) ||
        (coverSpent &&
            directory.happyAgents.find((entry) => entry.id === directory.activeHappyAgentId)
                ?.happyCloud === true);
    if (ready) booted = true;
    return (
        <SplashCover ready={ready} uncovered={uncovered}>
            {props.children}
        </SplashCover>
    );
}
