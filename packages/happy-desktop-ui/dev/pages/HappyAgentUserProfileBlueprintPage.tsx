import {
    HappyAgentUserProfilePage,
    type HappyAgentUserProfileView,
} from "../../src/pages/people/HappyAgentUserProfilePage";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-041";

const WINDOW = { width: 1100, height: 760 } as const;

const profile: HappyAgentUserProfileView = {
    name: "Maya Okafor",
    photo: {
        imageUrl: new URL("../assets/user-profile-photo.webp", import.meta.url).href,
        thumbhash: "lygKFwTqpkl5endwmLeHl3d4ilBHB4kB",
    },
    placeholderSeed: "user-maya",
    jobTitle: "Product designer",
    serverRole: "Owner",
    tasks: { total: 48, active: 5 },
    activeDays: 22,
    lastActive: "12m",
    tokens: { hour: 184_200, day: 2_418_000, week: 14_960_000, month: 61_300_000 },
    recentTasks: [
        { id: "task-1", name: "Redesign the onboarding sky", meta: "Working · 12m" },
        { id: "task-2", name: "Members search in Settings", meta: "3h" },
        { id: "task-3", name: "Audit avatar sizes across the sidebar", meta: "Sat" },
        { id: "task-4", name: "Fix the feed's unread count", meta: "Archived · 2/11" },
    ],
};

/** As a server that says who is online shows it: without the tasks' last activity. */
const { lastActive: _lastActive, ...profilePresent } = profile;

/** The reader's own, with coordinates; a teammate's has none. */
const environmentOwn = {
    localTime: "3:40 PM · Central European Time",
    languages: "German and English",
    device: "Phone · 12m",
    location: "Within 1.2 km (from device)",
    coordinates: "52.52 · 13.40",
};

const newcomer: HappyAgentUserProfileView = {
    name: "Theo Lindqvist",
    placeholderSeed: "user-theo",
    serverRole: "Member",
    tasks: { total: 0, active: 0 },
    activeDays: 0,
    lastActive: "Never",
    tokens: { hour: 0, day: 0, week: 0, month: 0 },
    recentTasks: [],
};

export function HappyAgentUserProfileBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One person on a Happy Cloud server: their face, name, job title and whether they are an owner centred at the top, their usage as tiles, and the tasks they last worked in, each of which opens the task. It stands alone as a page, or as a tab of a side pane with a Message button."
            title="HappyAgentUserProfilePage"
        >
            <FullScreenSpecimen
                detail="A member with a photo, a job title, usage in every window, and recent tasks."
                label="Profile"
                number="01"
                screen="01-profile-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onTaskOpen={() => undefined}
                    profile={profile}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Whether they are online and what they say they are up to: the emoji after the name, the words under it."
                label="Online, with a status"
                number="01b"
                screen="01b-presence-online-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onTaskOpen={() => undefined}
                    presence={{
                        emoji: "🌴",
                        state: { text: "online", active: true },
                        statusText: "On vacation until Monday",
                    }}
                    profile={profilePresent}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The reader's own profile on a server that keeps locations: their time, languages, last device and place, with coordinates."
                label="With where they are"
                number="01d"
                screen="01d-environment-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onTaskOpen={() => undefined}
                    profile={{ ...profilePresent, environment: environmentOwn }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A teammate who shows their location, in a side pane: the place alone, and only the rows that are known."
                label="A teammate's, in a side pane"
                number="01e"
                screen="01e-environment-420x760"
                window={{ width: 420, height: 760 }}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onTaskOpen={() => undefined}
                    placement="panel"
                    profile={{
                        ...profilePresent,
                        environment: {
                            localTime: environmentOwn.localTime,
                            device: environmentOwn.device,
                            location: "Berlin, Germany (estimated from network)",
                        },
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone away, in a side pane."
                label="Last seen"
                number="01c"
                screen="01c-presence-last-seen-420x760"
                window={{ width: 420, height: 760 }}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onMessage={() => undefined}
                    onTaskOpen={() => undefined}
                    placement="panel"
                    presence={{ state: { text: "last seen 5 minutes ago", active: false } }}
                    profile={profilePresent}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone who just joined: no photo, so their placeholder; nothing used yet."
                label="New member"
                number="02"
                screen="02-new-member-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onTaskOpen={() => undefined}
                    profile={newcomer}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="As a tab of a side pane, opened by clicking someone: no header, the pane's 16px gutter, and Message under the name, which opens or starts the direct message."
                label="In a side pane"
                number="02b"
                screen="02b-panel-420x760"
                window={{ width: 420, height: 760 }}
            >
                <HappyAgentUserProfilePage
                    loading={false}
                    onMessage={() => undefined}
                    onTaskOpen={() => undefined}
                    placement="panel"
                    profile={profile}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Before the first answer arrives."
                label="Loading"
                number="03"
                screen="03-loading-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage loading onTaskOpen={() => undefined} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Opened from someone's face in a side pane: their name, photo and job title from the team roster stand at once, and Message works, while the rest is read."
                label="Loading, with what the roster knows"
                number="03b"
                screen="03b-loading-identity-420x760"
                window={{ width: 420, height: 760 }}
            >
                <HappyAgentUserProfilePage
                    identity={{
                        name: "Maya Okafor",
                        imageUrl: profile.photo!.imageUrl,
                        jobTitle: "Product designer",
                        placeholderSeed: "user-maya",
                    }}
                    loading
                    onMessage={() => undefined}
                    onTaskOpen={() => undefined}
                    placement="panel"
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The server refused, such as for someone on another team."
                label="Unavailable"
                number="04"
                screen="04-error-1100x760"
                window={WINDOW}
            >
                <HappyAgentUserProfilePage
                    error="This person isn't on your team."
                    loading={false}
                    onTaskOpen={() => undefined}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
