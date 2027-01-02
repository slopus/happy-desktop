import { HappyAgentPerpetualBar } from "../../src/HappyAgentPerpetualBar";
import { HeaderPill } from "../../src/HeaderPill";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { PERPETUAL_NOW, perpetualFixture } from "./perpetualFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-432";

const states = ["asleep", "working", "awaitingInput", "retrying", "paused", "gaveUp"] as const;

export function HappyAgentPerpetualBarPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="What an open perpetual thread does between its rounds, in its header: when the next comes, or why none does, over a menu that runs one now, pauses it, changes its job and interval, or makes it an ordinary thread again."
            title="HappyAgentPerpetualBar"
        >
            {states.map((state, at) => (
                <Specimen
                    detail="in a header pill"
                    key={state}
                    label={state}
                    number={String(at).padStart(2, "0")}
                    stage="surface"
                >
                    <HeaderPill appearance="capsule" label="Thread" motionScope={state}>
                        <HappyAgentPerpetualBar
                            {...perpetualFixture(state)}
                            now={PERPETUAL_NOW}
                            onChange={() => Promise.resolve(undefined)}
                        />
                    </HeaderPill>
                </Specimen>
            ))}
            <FullScreenSpecimen
                detail="its facts, what it does each round and how often"
                label="Job and interval"
                number="06"
                screen="01-job-and-interval"
                window={{ width: 900, height: 720 }}
            >
                <HappyAgentPerpetualBar
                    {...perpetualFixture("asleep")}
                    defaultOpen
                    now={PERPETUAL_NOW}
                    onChange={() => Promise.resolve(undefined)}
                    zone={{ timeZone: "America/Los_Angeles" }}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
