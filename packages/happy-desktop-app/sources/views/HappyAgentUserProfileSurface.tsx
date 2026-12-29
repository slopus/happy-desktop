import { t } from "happy-desktop-i18n";
import { use, useSyncExternalStore } from "react";
import { AppSharesContext } from "../sharesContext";
import { userEnvironmentText } from "../userEnvironmentText";
import { usePresenceText } from "./HappyPersonTitleSlot";
import type {
    HappyAgentClockStore,
    HappyAgentUserProfile,
    HappyAgentUserProfileStore,
    HappyAgentUserProfileTask,
    HappyUserPresenceSnapshot,
    HappyUserPresenceStore,
} from "happy-desktop-state";
import {
    HappyAgentUserProfilePage,
    localAgoTime,
    type HappyAgentUserProfileIdentity,
    type HappyAgentUserProfileView,
} from "happy-desktop-ui";

/**
 * Who a profile is about as the team roster already has them, to show at
 * once while the profile is read; nothing for someone the roster lacks.
 */
export function userProfileIdentityOf(
    userId: string,
    known:
        | { readonly name: string; readonly imageUrl?: string; readonly role?: string }
        | undefined,
): { identity?: HappyAgentUserProfileIdentity } {
    if (known === undefined) return {};
    return {
        identity: {
            name: known.name,
            placeholderSeed: userId,
            ...(known.imageUrl === undefined ? {} : { imageUrl: known.imageUrl }),
            ...(known.role === undefined ? {} : { jobTitle: known.role }),
        },
    };
}

/** "Working · 12m", "Archived · Tue", or the time alone. */
function taskMeta(task: HappyAgentUserProfileTask, now: number): string {
    const words = t().app.profile;
    const ago = localAgoTime(task.lastActivityAt, now);
    if (task.archived) return words.archivedAgo({ ago });
    if (task.working) return words.workingAgo({ ago });
    return ago;
}

function profileView(
    profile: HappyAgentUserProfile,
    now: number,
    presenceOffered: boolean,
): HappyAgentUserProfileView {
    const environment = profile.environment && userEnvironmentText(profile.environment, now);
    return {
        name: profile.name,
        ...(profile.avatar
            ? { photo: { imageUrl: profile.avatar.url, thumbhash: profile.avatar.thumbhash } }
            : {}),
        placeholderSeed: profile.id,
        ...(profile.jobTitle === null ? {} : { jobTitle: profile.jobTitle }),
        ...(profile.owner === null
            ? {}
            : { serverRole: profile.owner ? t().app.teams.owner : t().app.teams.member }),
        tasks: profile.tasks,
        activeDays: profile.activeDays,
        // Their tasks' last activity, which would contradict when they were last online.
        ...(presenceOffered
            ? {}
            : {
                  lastActive:
                      profile.lastActivityAt === null
                          ? t().app.profile.never
                          : localAgoTime(profile.lastActivityAt, now),
              }),
        ...(profile.tokens === null ? {} : { tokens: profile.tokens }),
        recentTasks: profile.recentTasks.map((task) => ({
            id: task.id,
            name: task.name,
            meta: taskMeta(task, now),
        })),
        ...(environment ? { environment } : {}),
    };
}

const PRESENCE_NONE: HappyUserPresenceSnapshot = {
    presenceOffered: false,
    presence: null,
    status: null,
};
const presenceNone = () => PRESENCE_NONE;
const subscribeNone = () => () => undefined;

/** One member's profile on Happy Cloud, read live while it is on screen. */
export function HappyAgentUserProfileSurface(props: {
    /** Whose profile it is, for the link the Share sheet shares. */
    readonly userId: string;
    readonly store: HappyAgentUserProfileStore;
    readonly clock: HappyAgentClockStore;
    /** Whether they are online and what they say they are up to, where the server says. */
    readonly presence: HappyUserPresenceStore | undefined;
    readonly onTaskOpen: (task: HappyAgentUserProfileTask) => void;
    /** Their name and face from the team roster, shown until the profile arrives. */
    readonly identity?: HappyAgentUserProfileIdentity;
    /** As a tab of a side pane rather than a page of its own. */
    readonly placement?: "page" | "panel";
    /** Opens or starts a direct message with them; absent, the profile offers none. */
    readonly onMessage?: () => void;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const { presenceOffered, presence, status } = useSyncExternalStore(
        props.presence?.subscribe ?? subscribeNone,
        props.presence?.get ?? presenceNone,
        props.presence?.get ?? presenceNone,
    );
    const presenceSaid = usePresenceText(presence, props.clock);
    const profile = snapshot.profile;
    const shares = use(AppSharesContext);
    return (
        <HappyAgentUserProfilePage
            loading={snapshot.loading}
            {...(profile ? { profile: profileView(profile, now, presenceOffered) } : {})}
            {...(props.presence
                ? {
                      presence: {
                          ...(status?.emoji ? { emoji: status.emoji } : {}),
                          ...(status?.text ? { statusText: status.text } : {}),
                          ...(presenceSaid === undefined
                              ? {}
                              : {
                                    state: {
                                        text: presenceSaid,
                                        active: presence?.online === true,
                                    },
                                }),
                      },
                  }
                : {})}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            {...(props.placement ? { placement: props.placement } : {})}
            {...(props.identity ? { identity: props.identity } : {})}
            {...(props.onMessage ? { onMessage: props.onMessage } : {})}
            {...(shares
                ? {
                      onShare: () =>
                          shares.shareOpen({
                              kind: "user",
                              title: profile?.name ?? props.identity?.name ?? "",
                              url: `happy://users/${props.userId}`,
                          }),
                  }
                : {})}
            onTaskOpen={(taskId) => {
                const task = profile?.recentTasks.find((entry) => entry.id === taskId);
                if (task) props.onTaskOpen(task);
            }}
        />
    );
}
