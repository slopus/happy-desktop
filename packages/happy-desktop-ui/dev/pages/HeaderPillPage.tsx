import { Button } from "../../src/Button";
import { CopyButton } from "../../src/CopyButton";
import type { HappyAgentActivityCondition } from "../../src/HappyAgentActivityCard";
import { HappyAgentActivityHeaderStatus } from "../../src/HappyAgentActivityHeaderStatus";
import { HeaderPill, type HeaderPillAppearance } from "../../src/HeaderPill";
import { Icon } from "../../src/Icon";
import { ViewerStack, type ViewerStackPerson } from "../../src/ViewerStack";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { ANNA, GRACE, KIRILL, LEE, MAX, VIEWERS_NOW, VIEWERS_ZONE } from "./viewerStackFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-392";

const APPEARANCES: readonly HeaderPillAppearance[] = ["capsule", "halo"];

const row: Record<string, string> = { display: "flex", alignItems: "flex-end", gap: "32px" };
const cell: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
};

const PROSE =
    "I went through the release handoff line by line and checked every step against what actually shipped last week, so the notes below reflect the real state of the build rather than the plan. Two things still need a person: the Windows installer has to be smoke-tested on a clean machine, and the release notes need one more pass for tone.";

function sidebar(appearance: HeaderPillAppearance) {
    return (
        <HeaderPill appearance={appearance} label="Sidebar">
            <Button
                aria-label="Show sidebar"
                icon="sidebar-expand"
                iconOnly
                size="small"
                variant="ghost"
            />
            <Button aria-label="New thread" icon="compose" iconOnly size="small" variant="ghost" />
        </HeaderPill>
    );
}

/** Open activities a task's header leads its people pill with. */
const ONGOING: HappyAgentActivityCondition = { state: "ongoing", outcome: null, status: null };
const BLOCKED: HappyAgentActivityCondition = {
    state: "blocked",
    outcome: null,
    status: { label: "Needs Steve", icon: "user" },
};

function people(
    appearance: HeaderPillAppearance,
    viewers: readonly ViewerStackPerson[],
    activities: readonly HappyAgentActivityCondition[] = [],
) {
    return (
        <HeaderPill appearance={appearance} label="People and sharing">
            <HappyAgentActivityHeaderStatus activities={activities} onOpen={() => undefined} />
            <ViewerStack compact now={VIEWERS_NOW} viewers={viewers} zone={VIEWERS_ZONE} />
            <CopyButton
                glyph={(copied) => <Icon name={copied ? "check" : "link"} size={14} />}
                label="Copy link to task"
                text="happy://agents/example"
            />
        </HeaderPill>
    );
}

function side(appearance: HeaderPillAppearance) {
    return (
        <HeaderPill appearance={appearance} label="Side pane">
            <Button
                aria-label="Show side pane"
                icon="panel-expand"
                iconOnly
                size="small"
                variant="ghost"
            />
        </HeaderPill>
    );
}

export function HeaderPillPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A few header controls floating over content that scrolls under the window's top band: a filled capsule a step off the surface, or the surface itself feathered out around the controls. 32px high, 4px ends, 2px between controls, nothing around it moves when a control comes or goes."
            title="HeaderPill"
            width={1040}
        >
            {APPEARANCES.map((appearance, index) => (
                <Specimen
                    detail="32 × n · 28px circular controls · the people pill grows toward its leading edge"
                    key={appearance}
                    label={appearance === "capsule" ? "Capsule" : "Halo"}
                    number={`0${String(index + 1)}`}
                    stage="surface"
                >
                    <div style={row}>
                        <div style={cell}>
                            {sidebar(appearance)}
                            <DimensionRule label="Sidebar" />
                        </div>
                        {(
                            [
                                ["Nobody else", []],
                                ["One", [KIRILL]],
                                ["Two", [KIRILL, GRACE]],
                                ["Mixed", [KIRILL, { ...ANNA, tier: "here" as const }, MAX]],
                                ["Overflow", [KIRILL, GRACE, LEE, ANNA, MAX]],
                            ] as const
                        ).map(([label, viewers]) => (
                            <div key={label} style={{ ...cell, alignItems: "flex-end" }}>
                                {people(appearance, viewers)}
                                <DimensionRule label={label} />
                            </div>
                        ))}
                        {(
                            [
                                ["Ongoing", [ONGOING]],
                                ["Blocked of 3", [ONGOING, BLOCKED, ONGOING]],
                            ] as const
                        ).map(([label, activities]) => (
                            <div key={label} style={{ ...cell, alignItems: "flex-end" }}>
                                {people(appearance, [KIRILL], activities)}
                                <DimensionRule label={label} />
                            </div>
                        ))}
                        <div style={cell}>
                            {side(appearance)}
                            <DimensionRule label="Side pane" />
                        </div>
                    </div>
                </Specimen>
            ))}
            <Specimen
                detail="Over text scrolled under the band: the people pill ends on the column's edge, the side pane's toggle on the pane's"
                label="Over a chat"
                number="03"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {APPEARANCES.map((appearance) => (
                        <div
                            key={appearance}
                            style={{
                                position: "relative",
                                display: "flex",
                                width: "880px",
                                height: "96px",
                                overflow: "hidden",
                                background: "var(--surface)",
                                border: "1px solid var(--divider)",
                            }}
                        >
                            <p
                                style={{
                                    margin: "-8px 120px 0 120px",
                                    color: "var(--text)",
                                    fontSize: "15px",
                                    lineHeight: "24px",
                                }}
                            >
                                {PROSE}
                            </p>
                            {/* Laid over the prose, as the pills stand over a chat. */}
                            <div style={{ position: "absolute", top: "4px", left: "8px" }}>
                                {sidebar(appearance)}
                            </div>
                            <div style={{ position: "absolute", top: "4px", right: "100px" }}>
                                {people(appearance, [KIRILL, GRACE], [ONGOING, BLOCKED])}
                            </div>
                            <div style={{ position: "absolute", top: "4px", right: "8px" }}>
                                {side(appearance)}
                            </div>
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
