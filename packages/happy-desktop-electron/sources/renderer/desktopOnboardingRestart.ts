import type { HappyDesktopBridge } from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";
import type { DesktopCloudWaitlistStore } from "./desktopCloudWaitlistStore";

/** A setup owns exactly one connection. The rail's selection may be behind a sheet. */
export async function desktopCloudSetupDisconnect(
    connectionId: string,
    bridge: HappyDesktopBridge,
    directory: Pick<HappyAgentDirectoryStore, "happyAgentCloudForget">,
    waitlist?: DesktopCloudWaitlistStore,
): Promise<void> {
    const name = happyCloudServerNameOf(connectionId);
    if (!bridge.happyCloud || name === undefined) return;
    if (bridge.happyCloud.accounts) await bridge.happyCloud.serverRemove(name, connectionId);
    else await bridge.happyCloud.serverRemove(name);
    directory.happyAgentCloudForget?.(connectionId);
    waitlist?.announcementDismiss(connectionId);
}

/** Replay unfinished Local setup without touching a Cloud session or another agent's storage. */
export async function desktopLocalSetupRestart(bridge: HappyDesktopBridge): Promise<void> {
    const local = await bridge.onboardingGet().catch(() => undefined);
    if (local?.stage === "project" || local?.stage === "sandbox")
        await bridge.onboardingStepBack("subscriptions").catch(() => undefined);
    try {
        localStorage.removeItem("happy.onboarding.mobile.v1");
        localStorage.removeItem("happy.onboarding.state.v1:local");
    } catch {
        // A storage-denied window kept nothing of setup to drop.
    }
}
