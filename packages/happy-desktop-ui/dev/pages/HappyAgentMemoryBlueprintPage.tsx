import { useState } from "react";
import type { HappyAgentMemoryEntityId } from "happy-desktop-state";
import {
    HappyAgentMemoryPage,
    type HappyAgentMemoryPageProps,
} from "../../src/pages/memory/HappyAgentMemoryPage";
import {
    memoryEntityViewFixture,
    memoryGraphEmptyFixture,
    memoryGraphFixture,
    memoryGraphTruncatedFixture,
} from "../memoryFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-417";

const id = (value: string) => value as HappyAgentMemoryEntityId;

/**
 * The page with its selection held here, as the app holds it in the address:
 * every entity opened reads its fixture page at once.
 */
function MemoryPage(
    props: Omit<HappyAgentMemoryPageProps, "selectedId" | "entity" | "onEntitySelect"> & {
        readonly initialSelectedId?: HappyAgentMemoryEntityId;
    },
) {
    const [selectedId, selectedIdSet] = useState<HappyAgentMemoryEntityId | null>(
        props.initialSelectedId ?? null,
    );
    const view = selectedId === null ? null : memoryEntityViewFixture(selectedId);
    return (
        <HappyAgentMemoryPage
            {...props}
            entity={
                selectedId === null
                    ? null
                    : { phase: view ? "ready" : "missing", view, error: null }
            }
            onEntitySelect={selectedIdSet}
            selectedId={selectedId}
            still
        />
    );
}

const READY = {
    availability: "available",
    refusal: null,
    graph: memoryGraphFixture,
    loading: false,
    error: null,
} as const;

export function HappyAgentMemoryBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="What the team's agents remember, read-only. The Graph draws every entity as a ring in its class's hue with its links; the Table lists one class's records with its fields as columns. Class chips with counts narrow either view and serve as the graph's legend; search narrows both. Opening an entity puts its page beside the view: its card, links both ways and its history, each linked entity a chip that opens it."
            title="Memory"
            width={1400}
        >
            <FullScreenSpecimen
                detail="The graph of a team's memory: people, computers, repositories, customers, decisions and projects. Hover a node to name its links; drag to pan, ⌘-scroll to zoom; click to open."
                label="Graph"
                number="01"
                screen="01-memory-graph-1200x800"
                window={{ width: 1200, height: 800 }}
            >
                <MemoryPage {...READY} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A customer opened from the graph: the server's card of its fields, where it links and what links to it, with each link's role, and every value ever said, the retracted ones struck through."
                label="Graph with an entity open"
                number="02"
                screen="02-memory-graph-entity-1200x800"
                window={{ width: 1200, height: 800 }}
            >
                <MemoryPage {...READY} initialSelectedId={id("consumer:dana")} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="One class's records, its declared fields as columns. Links are chips that open what they name; the name column stays while the table scrolls sideways; headers sort."
                label="Table of a class"
                number="03"
                screen="03-memory-table-1200x720"
                window={{ width: 1200, height: 720 }}
            >
                <MemoryPage
                    {...READY}
                    initialClassId={id("class:consumer")}
                    initialSelectedId={id("company:acme")}
                    initialView="table"
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Every entity, with its classes, narrowed by a search."
                label="Table, searched"
                number="04"
                screen="04-memory-table-search-1000x560"
                window={{ width: 1000, height: 560 }}
            >
                <MemoryPage {...READY} initialQuery="acme" initialView="table" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Memory too large for one read: the most recently changed part, with a note."
                label="Truncated"
                number="05"
                screen="05-memory-truncated-1000x560"
                window={{ width: 1000, height: 560 }}
            >
                <MemoryPage {...READY} graph={memoryGraphTruncatedFixture} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nothing recorded yet."
                label="Empty"
                number="06"
                screen="06-memory-empty-800x420"
                window={{ width: 800, height: 420 }}
            >
                <MemoryPage {...READY} graph={memoryGraphEmptyFixture} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The first read on its way."
                label="Loading"
                number="07"
                screen="07-memory-loading-800x320"
                window={{ width: 800, height: 320 }}
            >
                <MemoryPage
                    availability="unknown"
                    error={null}
                    graph={null}
                    loading
                    refusal={null}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The first read failed; it is tried again on its own."
                label="Error"
                number="08"
                screen="08-memory-error-800x320"
                window={{ width: 800, height: 320 }}
            >
                <MemoryPage
                    availability="unknown"
                    error="Happy Cloud could not be reached."
                    graph={null}
                    loading={false}
                    refusal={null}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The person's account has not installed Memory, or the server has none."
                label="Unsupported"
                number="09"
                screen="09-memory-unsupported-800x420"
                window={{ width: 800, height: 420 }}
            >
                <MemoryPage
                    availability="unsupported"
                    error={null}
                    graph={null}
                    loading={false}
                    refusal={null}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A memory policy keeps memory from the reader, in its own words."
                label="Refused"
                number="10"
                screen="10-memory-refused-800x420"
                window={{ width: 800, height: 420 }}
            >
                <MemoryPage
                    availability="refused"
                    error={null}
                    graph={null}
                    loading={false}
                    refusal="Only the Leads team may read memory on this server."
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
