import type { CloudOnboardingStep } from "../src/CloudOnboardingScreen";

/*
 * The setup bar as the app on main draws it (`AppCloudOnboarding`'s
 * `STEP_BAR`): creating the server and the profile are one segment, AI, tools
 * and computer another, the team its own, and the phone a last screen off the
 * bar. Specimens use these rather than a step list of their own.
 */
const SERVER = { id: "server-group", label: "Server" };
const SETUP = { id: "setup-group", label: "AI & tools" };

const OWNER: readonly Omit<CloudOnboardingStep, "done">[] = [
    { id: "server", label: "Create your server", group: SERVER },
    { id: "profile", label: "Profile", group: SERVER },
    { id: "computer", label: "Computer", group: SETUP },
    { id: "inference", label: "AI", group: SETUP },
    { id: "plugins", label: "Tools", group: SETUP },
    { id: "teammates", label: "Team" },
    { id: "mobileApp", label: "Phone", barHidden: true },
];

const MEMBER: readonly Omit<CloudOnboardingStep, "done">[] = [
    { id: "profile", label: "Profile", group: SERVER },
    { id: "computer", label: "Computer", group: SETUP },
    { id: "mobileApp", label: "Phone", barHidden: true },
];

/** The bar for someone on `current`, every step before it finished. */
export function cloudOnboardingStepsAt(
    current: string,
    reader: "owner" | "member" = "owner",
): readonly CloudOnboardingStep[] {
    const steps = reader === "owner" ? OWNER : MEMBER;
    const index = steps.findIndex((step) => step.id === current);
    return steps.map((step, position) => ({ ...step, done: position < index }));
}
