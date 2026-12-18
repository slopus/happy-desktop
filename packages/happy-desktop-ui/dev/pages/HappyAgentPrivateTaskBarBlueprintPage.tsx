import type { ReactNode } from "react";
import { HappyAgentPrivateTaskBar } from "../../src/HappyAgentPrivateTaskBar";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-409";

const noop = () => {};

/** A fixed moment, written in a fixed zone, so the page is the same on every machine. */
const DELETES_AT = Date.UTC(2026, 11, 21, 16, 0);

function column(width: string, children: ReactNode) {
    return <div style={{ padding: "24px", width }}>{children}</div>;
}

export function HappyAgentPrivateTaskBarBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What an open private task is, held above its transcript: the lock and Private, when it deletes itself with a menu of the timers, and Delete, which asks once in place."
            title="HappyAgentPrivateTaskBar"
        >
            <Specimen
                detail="no timer · the timer menu offers Off, 1 hour, 1 day, 7 days and 30 days"
                label="Without a timer"
                number="01"
                stage="app"
            >
                {column(
                    "720px",
                    <>
                        <HappyAgentPrivateTaskBar
                            onDelete={noop}
                            onSelfDestructChange={noop}
                            selfDestructAt={null}
                            selfDestruct="off"
                            timeZone="UTC"
                        />
                        <DimensionRule label="min-height 40 · 12px before the lock, 6px after Delete's frame" />
                    </>,
                )}
            </Specimen>
            <Specimen
                detail="the time it deletes itself, in the reader's zone · the chosen timer checked in its menu"
                label="With a timer"
                number="02"
                stage="app"
            >
                {column(
                    "720px",
                    <HappyAgentPrivateTaskBar
                        onDelete={noop}
                        onSelfDestructChange={noop}
                        selfDestruct="7d"
                        selfDestructAt={DELETES_AT}
                        timeZone="UTC"
                    />,
                )}
            </Specimen>
            <Specimen
                detail="its Happy Agent away: the timer is stated, both controls held"
                label="Disabled, narrow"
                number="03"
                stage="app"
            >
                {column(
                    "470px",
                    <HappyAgentPrivateTaskBar
                        disabled
                        onDelete={noop}
                        onSelfDestructChange={noop}
                        selfDestructAt={DELETES_AT}
                        timeZone="UTC"
                    />,
                )}
            </Specimen>
        </ComponentPage>
    );
}
