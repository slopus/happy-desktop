import {
    HappyAgentComputePanel,
    type HappyAgentActivityCompute,
    type HappyAgentActivityRepository,
} from "../../src/HappyAgentComputePanel";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-427";

const repositories: readonly HappyAgentActivityRepository[] = [
    {
        id: "happy-cluster",
        name: "happy-cluster",
        branch: "happy/ymwlmtmr",
        checkout: "ready",
        changes: { files: 4, added: 128, deleted: 37 },
    },
    {
        id: "design-system",
        name: "design-system",
        branch: "main",
        checkout: "ready",
        readOnly: true,
    },
    { id: "happy", name: "happy", branch: "happy/ymwlmtmr", checkout: "pending" },
];

const computes: readonly { label: string; compute: HappyAgentActivityCompute }[] = [
    { label: "no computer yet", compute: { kind: "none" } },
    { label: "online", compute: { kind: "computer", label: "build-01", online: true } },
    { label: "offline", compute: { kind: "computer", label: "a100-box", online: false } },
    {
        label: "a long name, status not yet known",
        compute: { kind: "computer", label: "steve-macbook-pro-with-the-ios-simulators" },
    },
];

export function HappyAgentComputePanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Where a cloud chat's work happens, as Activity's Compute section: the computer its tools run on, then one row per checkout."
            title="HappyAgentComputePanel"
        >
            <Specimen
                detail="none yet · online · offline · unknown, then each checkout with its branch, whether it is still checking out, read-only access, and the lines changed"
                label="Compute and repositories"
                number="00"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", width: "1000px" }}>
                    {computes.map((entry, index) => (
                        <div
                            key={entry.label}
                            style={{ display: "flex", height: "280px", width: "320px" }}
                        >
                            <HappyAgentComputePanel
                                compute={entry.compute}
                                onComputeOpen={() => undefined}
                                repositories={index === 0 ? [] : repositories}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
