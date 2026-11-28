import { useMemo, useState, type ReactNode } from "react";
import {
    HappyAgentMemorySettings,
    HappyAgentSettingsShell,
    type HappyAgentMemorySettingsSelection,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    HAPPY_AGENT_MEMORY_TIMELINE,
    happyAgentMemoryFixtureAt,
    happyAgentMemoryFixtureLarge,
    type HappyAgentMemoryFixture,
} from "./happyAgentMemoryFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-062";

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
    { group: "Agents", icon: "shield", id: "permissions", label: "Permissions", tone: "red" },
    { group: "Server", icon: "users", id: "members", label: "Members", tone: "orange" },
    {
        group: "Server",
        icon: "repository",
        id: "repositories",
        label: "Repositories",
        tone: "gray",
    },
    { group: "Server", icon: "spark", id: "memory", label: "Memory", tone: "teal" },
];

const noop = () => undefined;

const START = happyAgentMemoryFixtureAt(0);
const END = happyAgentMemoryFixtureAt(HAPPY_AGENT_MEMORY_TIMELINE.length);
const LARGE = happyAgentMemoryFixtureLarge(300);

function selectionOf(
    fixture: HappyAgentMemoryFixture,
    entityId: string,
): HappyAgentMemorySettingsSelection {
    const detail = fixture.detail(entityId);
    return { entityId, loading: false, ...(detail ? { detail } : {}) };
}

export function HappyAgentMemoryBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Memory on a Happy Cloud server: the team's memory graph on a live canvas. Sessions, people, computers and repositories are reflected into it and agents add entities, fields and links of their own. Every entity is a node and every link an edge; opening a node shows its fields in the server's own Gen UI document, then each assertion with who recorded it, when, and on what evidence. The layout absorbs changes without restarting: nodes keep their places, an arrival starts beside what it links to, a disabled entity dims in place."
            title="Happy Cloud memory graph"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="the whole graph" number="01" screen="01-overview">
                <Graph fixture={START} />
            </Screen>
            <Screen
                detail="an assignment an agent made, with its evidence"
                number="02"
                screen="02-entity-assignment"
            >
                <Graph fixture={START} selected={START.ids.atAcme} />
            </Screen>
            <Screen
                detail="an organization: fields in Gen UI, links in and out"
                number="03"
                screen="03-entity-organization"
            >
                <Graph fixture={START} selected={START.ids.acme} />
            </Screen>
            <Screen detail="a reflected session" number="04" screen="04-entity-session">
                <Graph fixture={START} selected={START.ids.memoryCanvas} />
            </Screen>
            <Screen
                detail="after every change of the timeline; disabled entities stay, dimmed"
                number="05"
                screen="05-after-changes"
            >
                <Graph fixture={END} />
            </Screen>
            <Screen
                detail="a retracted field keeps its history"
                number="06"
                screen="06-entity-history"
            >
                <Graph fixture={END} selected={END.ids.acme} />
            </Screen>
            <Screen
                detail="an entity whose own read is still out"
                number="07"
                screen="07-entity-loading"
            >
                <HappyAgentMemorySettings
                    {...START.graph}
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    selection={{ entityId: START.ids.alice ?? "", loading: true }}
                    still
                />
            </Screen>
            <Screen detail="before the server first answers" number="08" screen="08-loading">
                <HappyAgentMemorySettings
                    assertions={[]}
                    entities={[]}
                    loading
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    predicates={[]}
                />
            </Screen>
            <Screen detail="nothing remembered yet" number="09" screen="09-empty">
                <HappyAgentMemorySettings
                    assertions={[]}
                    entities={[]}
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    predicates={[]}
                />
            </Screen>
            <Screen detail="a server without the memory routes" number="10" screen="10-unserved">
                <HappyAgentMemorySettings
                    assertions={[]}
                    entities={[]}
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    predicates={[]}
                    unserved
                />
            </Screen>
            <Screen
                detail="the server stopped answering; the last graph stays"
                number="11"
                screen="11-reconnecting"
            >
                <HappyAgentMemorySettings
                    {...START.graph}
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    still
                    unavailable="Happy Cloud did not answer. Trying again."
                />
            </Screen>
            <Screen detail="three hundred entities" number="12" screen="12-large">
                <HappyAgentMemorySettings
                    {...LARGE}
                    onEntitySelect={noop}
                    onEntitySelectionClear={noop}
                    still
                />
            </Screen>
            <LiveScreen />
        </ComponentPage>
    );
}

function Graph(props: { readonly fixture: HappyAgentMemoryFixture; readonly selected?: string }) {
    const { fixture, selected } = props;
    return (
        <HappyAgentMemorySettings
            {...fixture.graph}
            onEntitySelect={noop}
            onEntitySelectionClear={noop}
            {...(selected === undefined ? {} : { selection: selectionOf(fixture, selected) })}
            still
        />
    );
}

/**
 * The canvas running: each press of Next applies one more change of the
 * timeline, as a `memory.changed` followed by a fresh read would. Nothing
 * moves until a button is pressed, so the page stays still for a screenshot.
 */
function LiveScreen() {
    const [step, setStep] = useState(0);
    const [selectedId, setSelectedId] = useState<string>();
    // One fixture per step: the page must see the same arrays until the step changes.
    const fixture = useMemo(() => happyAgentMemoryFixtureAt(step), [step]);
    const last = HAPPY_AGENT_MEMORY_TIMELINE.length;
    const happened =
        step === 0 ? "The graph as first read" : HAPPY_AGENT_MEMORY_TIMELINE[step - 1]?.title;
    return (
        <FullScreenSpecimen
            detail="press Next to apply the timeline's changes one at a time"
            label={`Settings — Memory, live, ${String(WINDOWS[0].width)} × ${String(WINDOWS[0].height)}`}
            number="13"
            screen="13-live"
            window={WINDOWS[0]}
        >
            <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <div
                    data-live-controls=""
                    style={{
                        alignItems: "center",
                        display: "flex",
                        flex: "none",
                        gap: 12,
                        padding: 8,
                    }}
                >
                    <button
                        data-live-next=""
                        disabled={step >= last}
                        onClick={() => setStep(Math.min(last, step + 1))}
                        type="button"
                    >
                        Next change
                    </button>
                    <button data-live-reset="" onClick={() => setStep(0)} type="button">
                        Reset
                    </button>
                    <span data-live-title="" style={{ font: "13px/20px var(--happy-font-ui)" }}>
                        {`${String(step)} of ${String(last)} · ${happened ?? ""}`}
                    </span>
                </div>
                <div style={{ display: "flex", flex: "1 1 0%", minHeight: 0 }}>
                    <Shell>
                        <HappyAgentMemorySettings
                            {...fixture.graph}
                            onEntitySelect={setSelectedId}
                            onEntitySelectionClear={() => setSelectedId(undefined)}
                            {...(selectedId === undefined
                                ? {}
                                : { selection: selectionOf(fixture, selectedId) })}
                        />
                    </Shell>
                </div>
            </div>
        </FullScreenSpecimen>
    );
}

function Shell(props: { readonly children: ReactNode }) {
    return (
        <HappyAgentSettingsShell
            activeCategoryId="memory"
            body="fill"
            categories={categories}
            description="What this team's agents know, and how it connects"
            onCategorySelect={noop}
            onClose={noop}
            title="Memory"
        >
            {props.children}
        </HappyAgentSettingsShell>
    );
}

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1280, height: 792 },
    { width: 760, height: 670 },
] as const;

/** One screen of the settings window on Memory, at both review window sizes. */
function Screen(props: {
    readonly number: string;
    readonly screen: string;
    readonly detail: string;
    readonly children: ReactNode;
}) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Memory, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            <div style={{ display: "flex", height: "100%" }}>
                <Shell>{props.children}</Shell>
            </div>
        </FullScreenSpecimen>
    ));
}
