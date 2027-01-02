import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { HappyAgentPrivateTaskBar } from "../../src/HappyAgentPrivateTaskBar";
import { HeaderPill } from "../../src/HeaderPill";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-409";

const noop = () => {};

/** A fixed moment, written in a fixed zone, so the page is the same on every machine. */
const DELETES_AT = Date.UTC(2026, 11, 21, 16, 0);

/** Where the app stands it: in the task's header pill, at the trailing end. */
function column(width: string, children: ReactNode) {
    return (
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "24px", width }}>
            <HeaderPill appearance="capsule" label="People and sharing">
                {children}
            </HeaderPill>
        </div>
    );
}

export function HappyAgentPrivateTaskBarBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What an open private task is, among its header controls: the lock and Private, the timer menu (its glyph alone until one is set, then when the task goes), and Delete, which asks once in place."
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
                    <HappyAgentPrivateTaskBar
                        onDelete={noop}
                        onSelfDestructChange={noop}
                        selfDestructAt={null}
                        selfDestruct="off"
                        timeZone="UTC"
                    />,
                )}
                <DimensionRule label="28px tall, a header pill's control · no frame of its own" />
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
            <Specimen
                detail="a private document its owner shared with people, whose tooltip says who reads it · without the timer and Delete for the people it is shared with"
                label="Shared with people"
                number="04"
                stage="app"
            >
                {column(
                    "720px",
                    <HappyAgentPrivateTaskBar
                        onDelete={noop}
                        onSelfDestructChange={noop}
                        selfDestruct="off"
                        readers={t().shell.privateTask.onlyYouAndShared}
                        selfDestructAt={null}
                        timeZone="UTC"
                    />,
                )}
                {column(
                    "720px",
                    <HappyAgentPrivateTaskBar
                        readers={t().shell.privateTask.onlyOwnerAndShared}
                        selfDestructAt={null}
                        timeZone="UTC"
                    />,
                )}
            </Specimen>
        </ComponentPage>
    );
}
