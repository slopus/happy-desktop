import { useState } from "react";
import { AppShell } from "../../src/AppShell";
import { Button } from "../../src/Button";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { SidebarAnnouncement } from "../../src/SidebarAnnouncement";
import { SidebarFooter } from "../../src/SidebarFooter";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";

export const componentNumber = "C-378";
const noop = () => undefined;

interface Fixture {
    readonly name: string;
    readonly title: string;
    readonly body: string;
    readonly actionLabel: string;
}

const fixtures: readonly Fixture[] = [
    {
        name: "waitlist",
        title: "You are off the waitlist!",
        body: "Go set up your Cloud instance now",
        actionLabel: "Set up @acme-research",
    },
    {
        name: "short",
        title: "New in Happy",
        body: "Pin tasks to the top of the sidebar.",
        actionLabel: "See how",
    },
    {
        name: "long",
        title: "You are off the waitlist!",
        body: "Go set up your Cloud instance now",
        actionLabel: "Set up @a-very-long-server-handle-for-a-team",
    },
];

const tasks: SidebarSection[] = [
    {
        id: "tasks",
        label: "Tasks",
        items: [
            { id: "release", kind: "agent", label: "Release notes", initials: "KS" },
            { id: "planning", kind: "agent", label: "Quarterly planning", initials: "SK" },
            { id: "onboarding", kind: "agent", label: "Onboarding checklist", initials: "KS" },
        ],
    },
];

function AnnouncementSidebar(props: {
    fixture?: Fixture;
    onAction?: () => void;
    onDismiss?: () => void;
    sections?: SidebarSection[];
    title: string;
}) {
    const fixture = props.fixture;
    return (
        <Sidebar
            title={props.title}
            activeItemId=""
            sections={props.sections ?? []}
            footer={
                <SidebarFooter
                    actions={
                        fixture ? (
                            <SidebarAnnouncement
                                actionLabel={fixture.actionLabel}
                                body={fixture.body}
                                onAction={props.onAction ?? noop}
                                onDismiss={props.onDismiss ?? noop}
                                title={fixture.title}
                            />
                        ) : null
                    }
                    onSettingsOpen={noop}
                    theme={{ mode: "light", appearance: "light", onModeSelect: noop }}
                />
            }
            onItemSelect={noop}
            style={{ height: "100%", width: "100%" }}
        />
    );
}

function DismissFixture() {
    const [shown, setShown] = useState(true);
    const [pressed, setPressed] = useState(0);
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Button onClick={() => setShown(true)} size="small">
                    Announce again
                </Button>
                <span>{`Pressed ${String(pressed)} times`}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", width: 288, height: 260 }}>
                <AnnouncementSidebar
                    {...(shown ? { fixture: fixtures[0] } : {})}
                    onAction={() => setPressed((count) => count + 1)}
                    onDismiss={() => setShown(false)}
                    title="Dismiss"
                />
            </div>
        </div>
    );
}

export function SidebarAnnouncementPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Sidebar announcement"
            summary="News for the reader, said once in a card on the sidebar footer's row, where updates are said: a title, a line or two, and an action. The whole card presses as the action; the dismiss control in its corner is a full 36px target."
        >
            <Specimen
                label="Press and dismiss"
                detail="Pressing the card counts; Dismiss puts it away; Announce again brings it back."
                number="01"
                stage="surface"
            >
                <DismissFixture />
            </Specimen>
            <Specimen
                label="Content"
                detail="The waitlist announcement, a short one, and a long handle that wraps."
                number="02"
                stage="surface"
            >
                {(["light", "dark"] as const).map((mode) => (
                    <ThemeScope key={mode} mode={mode}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                            {fixtures.map((fixture) => (
                                <div
                                    key={fixture.name}
                                    data-screen={`announcement-${mode}-${fixture.name}`}
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        width: 288,
                                        height: 260,
                                    }}
                                >
                                    <AnnouncementSidebar fixture={fixture} title={fixture.name} />
                                </div>
                            ))}
                        </div>
                    </ThemeScope>
                ))}
            </Specimen>
            <FullScreenSpecimen
                label="In the window · 1100 × 760"
                number="03"
                detail="The card stands on the footer row over the sidebar's last rows; the list itself does not move."
                screen="window-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <AppShell
                    sidebarDefaultWidth={288}
                    sidebar={
                        <AnnouncementSidebar
                            fixture={fixtures[0]}
                            sections={tasks}
                            title="This Mac"
                        />
                    }
                >
                    <div />
                </AppShell>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
