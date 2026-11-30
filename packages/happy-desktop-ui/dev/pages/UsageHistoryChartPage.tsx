import {
    happyAgentCloudUsageFrame,
    type HappyAgentCloudSeries,
} from "../../src/pages/settings/HappyAgentCloudAccounts";
import { localDayAfter, localDayLabel, localWeekStart } from "../../src/localTime";
import {
    UsageHistoryChart,
    UsageHistoryLane,
    type UsageHistoryFrame,
    type UsageHistoryTone,
} from "../../src/UsageHistoryChart";
import { ComponentPage, Specimen } from "../kit";
import {
    claudeScenario,
    codexScenario,
    NOW,
    scenarioSimulate,
    ZONE,
    type Scenario,
} from "./cloudAccountUsageFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-360";

const DAY = 24 * 3_600_000;
const codex = scenarioSimulate(codexScenario);
const claude = scenarioSimulate(claudeScenario);

const { from, to } = happyAgentCloudUsageFrame(NOW, ZONE);
const monday = localWeekStart(NOW, ZONE);
const FRAME: UsageHistoryFrame = {
    from,
    to,
    now: NOW,
    weeks: [
        { at: monday, label: "This week" },
        { at: localDayAfter(monday, 7, ZONE), label: "Next week" },
    ],
};
const DAYS = Array.from({ length: 17 }, (_, index) => {
    const middle = localDayAfter(from, index, ZONE) + DAY / 2;
    return { at: middle, ...localDayLabel(middle, ZONE) };
});

function Chart(props: {
    readonly series: HappyAgentCloudSeries;
    readonly burn: number | null;
    readonly tone: UsageHistoryTone;
}) {
    return (
        <UsageHistoryChart
            {...(props.burn === null
                ? {}
                : {
                      burn: {
                          points: props.series.observed.flatMap((point) =>
                              point.burn === null ? [] : [{ at: point.at, value: point.burn }],
                          ),
                          value: props.burn,
                          spanMs: 7 * DAY,
                          label: `Burn rate ${String(Math.round(props.burn))}%`,
                          explanation: "The forecast's mean over the next 7 days.",
                      },
                  })}
            days={DAYS}
            forecast={props.series.forecast
                .filter((point) => point.at <= to)
                .map((point) => ({ at: point.at, value: point.utilization }))}
            frame={FRAME}
            label="Used share over three weeks"
            observed={props.series.observed.map((point) => ({
                at: point.at,
                value: point.utilization,
            }))}
            tone={props.tone}
        />
    );
}

function lane(scenario: Scenario, id: string) {
    return (scenario.history.accounts.get(id)?.resets ?? [])
        .filter((reset) => reset.windowId === "weekly")
        .map((reset) => ({
            id: String(reset.at),
            at: reset.at,
            predicted: reset.predicted,
            label: reset.predicted ? "Week resets" : "Week reset",
        }));
}

const laneRow = { display: "flex", gap: "8px", height: "28px" };

export function UsageHistoryChartPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Used share on one 0–100 axis over a frame of weeks: observed as a solid line over a light area, the forecast as the same line dashed after now. The burn rate runs beside it up to now in its tone, ending in a dot, and a flat bracket from the dot spans the next seven days so the forecast visibly averages to it. Weeks are ruled at Monday midnight and now once; the only guides are 75% and 90%. A lane is one row on the same frame with a tick at each reset, solid once it has happened, hollow while expected."
            title="Usage history chart"
        >
            <Specimen
                detail="120px plot (96px under 560px wide) · 1.5px used line · 2px burn line · guides at 75 and 90 · 40px scale"
                label="Easing: the burn rate drifts under what is used"
                number="01"
                stage="surface"
            >
                <div style={{ width: "760px" }}>
                    <Chart burn={codex.pool!.burn} series={codex.history.pool} tone="neutral" />
                </div>
            </Specimen>
            <Specimen
                detail="The same, amber: the burn rate has crossed 75%"
                label="Tightening"
                number="02"
                stage="surface"
            >
                <div style={{ width: "760px" }}>
                    <Chart burn={claude.pool!.burn} series={claude.history.pool} tone="warning" />
                </div>
            </Specimen>
            <Specimen
                detail="2×8px ticks, solid observed, hollow predicted, on the chart's frame · 520px wide: single-letter days"
                label="Narrow, with lanes"
                number="03"
                stage="surface"
            >
                <div
                    style={{ display: "flex", flexDirection: "column", gap: "4px", width: "520px" }}
                >
                    <Chart burn={codex.pool!.burn} series={codex.history.pool} tone="neutral" />
                    {["codex-maya", "codex-jon", "codex-research"].map((id) => (
                        <div key={id} style={laneRow}>
                            <UsageHistoryLane frame={FRAME} marks={lane(codex, id)} />
                            <span style={{ width: "40px", flex: "none" }} />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
