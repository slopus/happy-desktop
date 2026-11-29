import { PoolDial, type PoolDialStatus } from "../../src/PoolDial";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-359";

const row = {
    display: "flex",
    alignItems: "flex-end",
    gap: "32px",
};

const cell = {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "8px",
    width: "112px",
    fontFamily: "var(--happy-font-ui)",
    fontSize: "12px",
    lineHeight: "16px",
    color: "var(--text-secondary)",
    textAlign: "center" as const,
};

const STATES: readonly { name: string; value: number; status: PoolDialStatus }[] = [
    { name: "Quiet", value: 18, status: "normal" },
    { name: "Half, at the top", value: 50, status: "normal" },
    { name: "Just under 75", value: 72, status: "normal" },
    { name: "Tight", value: 81, status: "warn" },
    { name: "Running out", value: 94, status: "bad" },
];

export function PoolDialPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="How worried to be about a pool of accounts: its burn rate, the share it is expected to use on average over the next seven days. One value fills the open 270° gauge clockwise, 50% at the top. Two notches mark 75% and 90%, where the whole fill turns amber and then red. It stays open at every size, so it never reads as the closed ring that counts down what an account has left."
            title="Pool dial"
        >
            <Specimen
                detail="card · 96px box · 8px butt-ended stroke · 2px notches at 75 and 90 · 22px number over an 11px label"
                label="In Settings"
                number="01"
                stage="surface"
            >
                <div style={row}>
                    {STATES.map((state) => (
                        <div key={state.name} style={cell}>
                            <PoolDial
                                caption="Burn rate"
                                status={state.status}
                                value={state.value}
                            />
                            <span>{state.name}</span>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="summary · 40px box · 4px stroke · notches kept · 11px number inside"
                label="On Usage"
                number="02"
                stage="surface"
            >
                <div style={row}>
                    {STATES.map((state) => (
                        <div key={state.name} style={cell}>
                            <PoolDial size="summary" status={state.status} value={state.value} />
                            <span>{state.name}</span>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="inline · 14px box · 2px stroke · no notches, no number"
                label="In the model picker"
                number="03"
                stage="surface"
            >
                <div style={row}>
                    {STATES.map((state) => (
                        <div key={state.name} style={cell}>
                            <PoolDial size="inline" status={state.status} value={state.value} />
                            <span>{state.name}</span>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Nothing worked out yet: the bare track and a dash"
                label="Not worked out"
                number="04"
                stage="surface"
            >
                <div style={row}>
                    <div style={cell}>
                        <PoolDial caption="Burn rate" />
                        <span>card</span>
                    </div>
                    <div style={cell}>
                        <PoolDial size="summary" />
                        <span>summary</span>
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
