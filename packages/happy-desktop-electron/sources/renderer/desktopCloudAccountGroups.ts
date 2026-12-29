import type { DesktopHappyCloud, DesktopHappyCloudProfile } from "../shared/desktopContract";
import type { HappyCloudServer } from "../shared/happyCloud";

export interface DesktopCloudAccountGroup {
    readonly owner: DesktopHappyCloudProfile;
    state: "loading" | "failed" | "expired" | "ready";
    servers: readonly HappyCloudServer[];
    waitlist: boolean;
    onboardingChat: boolean;
    pending: boolean;
    readonly images: Map<string, string>;
}

/** Independent, read-only directory requests. A session replacement or a new visit
 * replaces the group object, so even a delayed picture cannot cross visits. */
export function desktopCloudAccountGroupsCreate(cloud: DesktopHappyCloud, changed: () => void) {
    const groups = new Map<string, DesktopCloudAccountGroup>();
    const load = async (group: DesktopCloudAccountGroup) => {
        const { owner } = group;
        if (!owner.signedIn || group.pending || !cloud.serversRead) return;
        group.pending = true;
        const current = () => groups.get(owner.id) === group;
        const answer = await cloud.serversRead(owner.id).catch(() => undefined);
        if (!current()) return;
        group.pending = false;
        if (!answer?.ok) {
            group.state = answer?.code === "sign_in_required" ? "expired" : "failed";
            changed();
            return;
        }
        if (answer.value.revision !== owner.revision) {
            group.state = "failed";
            changed();
            return;
        }
        group.state = "ready";
        group.servers = answer.value.servers;
        group.waitlist = answer.value.serverWaitlist ?? owner.serverWaitlist === true;
        group.onboardingChat = answer.value.onboardingChat;
        changed();
        for (const server of group.servers) {
            if (!server.image || group.images.has(server.id)) continue;
            group.images.set(server.id, "");
            void cloud
                .imageRead?.(server.id, owner.id)
                .then((url) => {
                    if (!current() || !url) return;
                    group.images.set(server.id, url);
                    changed();
                })
                .catch(() => undefined);
        }
    };
    return {
        sync(profiles: readonly DesktopHappyCloudProfile[]) {
            for (const [id, group] of groups) {
                if (
                    !profiles.some(
                        (owner) =>
                            owner.id === id &&
                            owner.signedIn === group.owner.signedIn &&
                            owner.revision === group.owner.revision,
                    )
                )
                    groups.delete(id);
            }
            for (const owner of profiles) {
                if (groups.has(owner.id)) continue;
                const group: DesktopCloudAccountGroup = {
                    owner,
                    state: owner.signedIn ? "loading" : "expired",
                    servers: [],
                    waitlist: false,
                    onboardingChat: false,
                    pending: false,
                    images: new Map(),
                };
                groups.set(owner.id, group);
                void load(group);
            }
        },
        clear: () => groups.clear(),
        get: (id: string) => groups.get(id),
        refresh(id?: string) {
            for (const group of groups.values()) {
                if (id && id !== group.owner.id) continue;
                if (id && group.state === "failed") group.state = "loading";
                void load(group);
            }
        },
    };
}
