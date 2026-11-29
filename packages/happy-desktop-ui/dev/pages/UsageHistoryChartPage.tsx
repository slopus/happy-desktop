import { UsageHistoryChart, type UsageHistoryTone } from "../../src/UsageHistoryChart";
import { ComponentPage, Specimen } from "../kit";
import { codexAccounts, HORIZON_MS, NOW, scenarioSimulate } from "./cloudAccountUsageFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-360";

const HOUR = 3_600_000;
const codex = scenarioSimulate(codexAccounts);
const FROM = codex.history.from;
const TO = NOW + HORIZON_MS;

const TONES: Record<"normal" | "warn" | "bad", UsageHistoryTone> = {
    normal: "neutral",
    warn: "warning",
    bad: "critical",
};

/** Fixed labels every six hours, so the page does not depend on the viewer's zone. */
const TICKS = [6, 12, 18].map((hours) => ({
    at: FROM + hours * HOUR,
    label: `−${String(24 - hours)}h`,
}));

const frame = { width: "720px" };

export function UsageHistoryChartPage() {
    const ci = codex.history.accounts.get("codex-ci") ?? [];
    return (
        <ComponentPage
            number={componentNumber}
            summary="Shares over time on one 0–100 axis. A reading is a filled area, or held steps with a dot per sample; a derived signal is dashed; a line can turn colour point by point. Samples too far apart are left unjoined. With now before the end, the span past it is shaded as a forecast. The legend appears only with more than one series."
            title="Usage history chart"
        >
            <Specimen
                detail="144px plot · area, toned line and dashed burn · resets as 6% baseline ticks · now ruled, the five hours after it shaded"
                label="A pool and its forecast"
                number="01"
                stage="surface"
            >
                <div style={frame}>
                    <UsageHistoryChart
                        from={FROM}
                        label="A pool over the last day, and its forecast"
                        markers={codex.history.resets
                            .filter((reset) => reset.gained >= 5)
                            .map((reset) => ({
                                id: `${reset.accountId}:${String(reset.at)}`,
                                at: reset.at,
                                kind: "tick" as const,
                            }))}
                        now={NOW}
                        series={[
                            {
                                id: "capacity",
                                label: "Left",
                                kind: "area",
                                tone: "muted",
                                points: codex.history.pool.map((point) => ({
                                    at: point.at,
                                    value: point.capacity,
                                })),
                            },
                            {
                                id: "projected",
                                label: "Forecast",
                                kind: "line",
                                tone: "neutral",
                                points: codex.history.pool.map((point) => ({
                                    at: point.at + HORIZON_MS,
                                    value: point.projected,
                                    tone: TONES[point.status],
                                })),
                            },
                            {
                                id: "burn",
                                label: "Burn over 5h",
                                kind: "dashed",
                                tone: "muted",
                                current: "5.8%/h",
                                points: codex.history.pool.map((point) => ({
                                    at: point.at,
                                    value: point.burnPerHour * 5,
                                })),
                            },
                        ]}
                        ticks={TICKS}
                        to={TO}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="96px plot · held steps with a dot per reading · broken where nothing was read for over 40 minutes · labelled resets, and the next one dashed"
                label="One account's readings"
                number="02"
                stage="surface"
            >
                <div style={frame}>
                    <UsageHistoryChart
                        from={FROM}
                        height={96}
                        label="What one account had left over the last day"
                        markers={[
                            ...codex.history.resets
                                .filter((reset) => reset.accountId === "codex-ci")
                                .filter((reset) => reset.gained >= 5)
                                .map((reset) => ({
                                    id: String(reset.at),
                                    at: reset.at,
                                    kind: "rule" as const,
                                    label: "Reset",
                                })),
                            {
                                id: "next",
                                at: NOW + 80 * 60_000,
                                kind: "predicted",
                                label: "Resets",
                            },
                        ]}
                        now={NOW}
                        series={[
                            {
                                id: "remaining",
                                label: "Left",
                                kind: "step",
                                filled: true,
                                dots: true,
                                tone: "critical",
                                points: ci.map((sample) => ({
                                    at: sample.at,
                                    value: sample.remaining,
                                })),
                            },
                        ]}
                        ticks={TICKS}
                        to={TO}
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
