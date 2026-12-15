import { Sidebar, type SidebarItemLabelMark, type SidebarSection } from "../../src/Sidebar";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-030";

const noop = () => undefined;

/**
 * Who can see a Happy Cloud bot, as the app marks it after the name: a lock
 * for a private bot, people for a personal or shared one. A Happy Agent
 * daemon's bot wears no mark.
 */
const PRIVATE_BOT: SidebarItemLabelMark = { icon: "lock", label: "Only you can see this bot" };
const PERSONAL_BOT: SidebarItemLabelMark = {
    icon: "users",
    label: "Your team sees this bot; your conversation with it is private",
};
const SHARED_BOT: SidebarItemLabelMark = {
    icon: "users",
    label: "Shared with your team: everyone sees one conversation",
};

/**
 * Every fixed and typed row the app's sidebar draws, in the app's order:
 * Activity and Artifacts are the first group, then Bots — one of each kind,
 * and a daemon's without one — Tasks, and Projects with the home project.
 */
const SECTIONS: readonly SidebarSection[] = [
    {
        id: "top",
        items: [
            { icon: "feed", id: "feed", kind: "project", label: "Activity", tint: "red" },
            { icon: "doc", id: "artifacts", kind: "project", label: "Artifacts", tint: "purple" },
        ],
    },
    {
        id: "bots",
        label: "Bots",
        items: [
            {
                id: "chief",
                kind: "agent",
                label: "Chief of Staff",
                labelMark: PERSONAL_BOT,
                placeholderSeed: "chief",
            },
            {
                id: "journal",
                kind: "agent",
                label: "Journal",
                labelMark: PRIVATE_BOT,
                placeholderSeed: "journal",
            },
            {
                id: "release",
                kind: "agent",
                label: "Release coordinator with a long name",
                labelMark: SHARED_BOT,
                placeholderSeed: "release",
            },
            { id: "notes", kind: "agent", label: "Release notes", placeholderSeed: "notes" },
        ],
    },
    {
        id: "tasks",
        label: "Tasks",
        items: [
            {
                id: "task-docs",
                kind: "project",
                label: "Rewrite onboarding guide",
                placeholderSeed: "task-docs",
            },
        ],
    },
    {
        id: "projects",
        label: "Projects",
        items: [
            {
                icon: "home",
                id: "home",
                kind: "project",
                label: "Home",
                initials: "H",
                tint: "blue",
            },
            {
                id: "desktop",
                kind: "project",
                label: "happy-desktop",
                placeholderSeed: "desktop",
            },
            { depth: 1, id: "desktop-sidebar", kind: "workspace", label: "sidebar-icons" },
        ],
    },
];

const WINDOW = { width: 300, height: 760 };

/**
 * The sidebar's row marks, in both appearances, so a change to what any row
 * wears is reviewed against every other row at once.
 */
export function SidebarRowMarksPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Every fixed and typed sidebar row the app draws, light and dark. Each viewport is named for `pnpm blueprint:screens`."
            title="Sidebar row marks"
        >
            {(["light", "dark"] as const).map((appearance, index) => (
                <FullScreenSpecimen
                    key={appearance}
                    detail={`${String(WINDOW.width)} × ${String(WINDOW.height)} · ${appearance}`}
                    label={`Sidebar, ${appearance}`}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${appearance}-${String(WINDOW.width)}x${String(WINDOW.height)}`}
                    window={WINDOW}
                >
                    <ThemeScope mode={appearance}>
                        <div
                            style={{
                                background: "var(--groupped-background)",
                                display: "flex",
                                height: "100%",
                                width: "100%",
                            }}
                        >
                            <Sidebar
                                activeItemId="todo"
                                onItemSelect={noop}
                                sections={[...SECTIONS]}
                            />
                        </div>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
