import type { FeedbackContext } from "happy-desktop-state";
import { useState } from "react";
import { Button } from "../../src/Button";
import { HeaderPill } from "../../src/HeaderPill";
import { Sidebar } from "../../src/Sidebar";
import { SidebarFooter } from "../../src/SidebarFooter";
import { ThemeScope } from "../../src/ThemeScope";
import { ViewerStack } from "../../src/ViewerStack";
import { ShareButton } from "../../src/shareMenu";
import {
    FEEDBACK_FROM_CHAT,
    FEEDBACK_FROM_NOWHERE,
    FEEDBACK_FROM_PAGE,
    FeedbackCardFixture,
    FeedbackFixture,
    type FeedbackFixtureState,
} from "../feedbackFixtures";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { GRACE, KIRILL, VIEWERS_NOW, VIEWERS_ZONE } from "./viewerStackFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-341";

const MODES = ["light", "dark"] as const;
type Mode = (typeof MODES)[number];

const STATES: readonly {
    readonly label: string;
    readonly state: FeedbackFixtureState;
    readonly context: FeedbackContext;
}[] = [
    { label: "empty", state: "empty", context: FEEDBACK_FROM_CHAT },
    { label: "empty-nothing-open", state: "empty", context: FEEDBACK_FROM_NOWHERE },
    { label: "empty-page-open", state: "empty", context: FEEDBACK_FROM_PAGE },
    { label: "written", state: "written", context: FEEDBACK_FROM_CHAT },
    { label: "sending", state: "sending", context: FEEDBACK_FROM_CHAT },
    { label: "sent", state: "sent", context: FEEDBACK_FROM_CHAT },
    { label: "failed", state: "failed", context: FEEDBACK_FROM_CHAT },
    { label: "failed-offline", state: "offline", context: FEEDBACK_FROM_CHAT },
    { label: "failed-busy", state: "busy", context: FEEDBACK_FROM_CHAT },
    { label: "too-long", state: "long", context: FEEDBACK_FROM_CHAT },
];

function StateCell(props: {
    readonly label: string;
    readonly mode: Mode;
    readonly state: FeedbackFixtureState;
    readonly context: FeedbackContext;
}) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <ThemeScope mode={props.mode}>
                <div
                    data-screen={`${props.label}-${props.mode}`}
                    style={{ background: "var(--surface)", padding: "12px" }}
                >
                    <FeedbackCardFixture context={props.context} state={props.state} />
                </div>
            </ThemeScope>
            <DimensionRule label={props.label} />
        </div>
    );
}

function SidebarCell(props: { readonly mode: Mode }) {
    return (
        <ThemeScope mode={props.mode}>
            <div
                data-screen={`sidebar-${props.mode}`}
                style={{
                    background: "var(--surface)",
                    border: "1px solid var(--divider)",
                    display: "flex",
                    height: "560px",
                    width: "480px",
                }}
            >
                <Sidebar
                    activeItemId=""
                    footer={
                        <SidebarFooter
                            feedback={<FeedbackFixture />}
                            onSettingsOpen={() => {}}
                            theme={{
                                appearance: props.mode,
                                mode: props.mode,
                                onModeSelect: () => {},
                            }}
                        />
                    }
                    onItemSelect={() => {}}
                    sections={[]}
                    style={{ width: "280px" }}
                    title="Happy"
                />
            </div>
        </ThemeScope>
    );
}

/** Neighbours come and go; the megaphone glides once to its new place, and nothing jumps. */
function GlideCell() {
    const [viewers, setViewers] = useState(1);
    const [shared, setShared] = useState(true);
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "360px" }}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <HeaderPill appearance="capsule" label="People and sharing">
                    <FeedbackFixture align="end" />
                    {shared ? <ShareButton onClick={() => undefined} /> : null}
                    <ViewerStack
                        compact
                        now={VIEWERS_NOW}
                        viewers={[KIRILL, GRACE].slice(0, viewers)}
                        zone={VIEWERS_ZONE}
                    />
                </HeaderPill>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
                <Button
                    onClick={() => setViewers((viewers + 1) % 3)}
                    size="small"
                    variant="secondary"
                >
                    Viewers
                </Button>
                <Button onClick={() => setShared(!shared)} size="small" variant="secondary">
                    Share
                </Button>
            </div>
        </div>
    );
}

export function FeedbackButtonPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The megaphone in the sidebar's status bar and at the leading end of a chat's header, and the one card both open beside it: a few words straight to the Happy team, what goes along with them, Send, and where to talk in public. The card is one size in every state."
            title="Feedback button"
            width={1260}
        >
            {MODES.map((mode, index) => (
                <Specimen
                    detail="360px card · 16px inset · 5-line input, focused on open · the line beside Send holds two lines · Cmd or Ctrl+Enter sends"
                    key={mode}
                    label={`Card, ${mode}`}
                    number={`0${String(index + 1)}`}
                    stage="app"
                >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
                        {STATES.map((state) => (
                            <StateCell key={state.label} mode={mode} {...state} />
                        ))}
                    </div>
                </Specimen>
            ))}
            <Specimen
                detail="Press the megaphone: the card opens over the status bar, from the button's leading edge"
                label="From the sidebar"
                number="03"
                stage="app"
            >
                <div style={{ display: "flex", gap: "16px" }}>
                    {MODES.map((mode) => (
                        <SidebarCell key={mode} mode={mode} />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Press the megaphone for the card under it · 180ms glide, held by the trailing edge · a new neighbour fades in"
                label="Neighbours coming and going"
                number="04"
                stage="surface"
            >
                <div data-screen="neighbours">
                    <GlideCell />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
