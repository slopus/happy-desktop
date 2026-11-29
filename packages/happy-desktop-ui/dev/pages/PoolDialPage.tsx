import { PoolDial } from "../../src/PoolDial";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-359";

const row = {
    display: "flex",
    alignItems: "flex-start",
    gap: "32px",
};

const cell = {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "8px",
    width: "148px",
    fontFamily: "var(--happy-font-ui)",
    fontSize: "12px",
    lineHeight: "16px",
    color: "var(--text-secondary)",
    textAlign: "center" as const,
};

const STATES = [
    {
        name: "Full, burning hard",
        capacity: 92,
        projected: 48,
        status: "normal",
        forecast: "48% in 5h",
    },
    {
        name: "Healthy, high burn",
        capacity: 46,
        projected: 28,
        status: "normal",
        forecast: "28% in 5h",
    },
    { name: "Resets win", capacity: 30, projected: 52, status: "normal", forecast: "52% in 5h" },
    { name: "Getting low", capacity: 34, projected: 12, status: "warn", forecast: "12% in 5h" },
    {
        name: "Runs dry first",
        capacity: 6,
        projected: 0,
        status: "bad",
        forecast: "empty in 2h 25m",
    },
] as const;

export function PoolDialPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="How much a pool of accounts could spend at once, with where its burn takes it. The neutral fill is what will still be there when the horizon ends; the line marks that point, and the pale stretch from it to what is left now is the burn. When resets give back more than the burn eats, the stretch past what is left is dotted instead. Line, burn and forecast share one colour: text while the pool holds, warning when it gets low, red when it runs dry before a reset."
            title="Pool dial"
        >
            <Specimen
                detail="132px box · 270° sweep · 8px butt-ended stroke · the 3px line overhangs the track by 6px on both sides inside a 7px halo"
                label="Across a pool"
                number="01"
                stage="surface"
            >
                <div style={row}>
                    {STATES.map((state) => (
                        <div key={state.name} style={cell}>
                            <PoolDial
                                capacity={state.capacity}
                                forecast={state.forecast}
                                projected={state.projected}
                                status={state.status}
                            />
                            <span>{state.name}</span>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Nothing read yet draws the bare track and a dash; an empty pool has no fill"
                label="Unread and empty"
                number="02"
                stage="surface"
            >
                <div style={row}>
                    <div style={cell}>
                        <PoolDial />
                        <span>Not read yet</span>
                    </div>
                    <div style={cell}>
                        <PoolDial capacity={0} forecast="empty now" projected={0} status="bad" />
                        <span>Empty</span>
                    </div>
                    <div style={cell}>
                        <PoolDial capacity={64} forecast="41% in 5h" projected={41} size={120} />
                        <span>120px</span>
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
