import {
    happyAgentCloudUsageFrame,
    type HappyAgentCloudSeries,
} from "../../src/pages/settings/HappyAgentCloudAccounts";
import { localDayAfter, localDayLabel, localWeekStart } from "../../src/localTime";
import {
    UsageHistoryChart,
    UsageHistoryLegend,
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

export function UsageHistoryChartPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Used share on one 0–100 axis over a frame of weeks: observed as a solid line over a light area, the forecast as the same line dashed after now. The burn rate runs beside it up to now in its tone, ending in a dot, and is said in the right gutter. Weeks and now are named in a band above the plot; the only guides are 75% and 90%. Its legend names each line with a swatch drawn as the line is."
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
                detail="The same, amber: the burn rate has crossed 75%. Under it the legend: used, predicted, the burn rate in its tone, the guides"
                label="Tightening"
                number="02"
                stage="surface"
            >
                <div
                    style={{ display: "flex", flexDirection: "column", gap: "8px", width: "760px" }}
                >
                    <Chart burn={claude.pool!.burn} series={claude.history.pool} tone="warning" />
                    <UsageHistoryLegend
                        burnExplanation="How full the pool is on average over the next 7 days."
                        burnTone="warning"
                    />
                </div>
            </Specimen>
            <Specimen
                detail="520px wide: a 96px plot and single-letter days"
                label="Narrow"
                number="03"
                stage="surface"
            >
                <div style={{ width: "520px" }}>
                    <Chart burn={codex.pool!.burn} series={codex.history.pool} tone="neutral" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
