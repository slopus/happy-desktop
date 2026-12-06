import { useState, type ReactNode } from "react";
import { EmptyState } from "../../src/EmptyState";
import type { IconName } from "../../src/Icon";
import { TaskLayout, type TaskLayoutSplitSize } from "../../src/TaskLayout";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-377";

function Stand(props: { readonly icon: IconName; readonly title: string }) {
    return <EmptyState icon={props.icon} size="panel" title={props.title} />;
}

function Frame(props: { readonly children: ReactNode }) {
    return (
        <div
            style={{
                border: "1px solid var(--divider)",
                display: "flex",
                height: "320px",
                width: "880px",
            }}
        >
            {props.children}
        </div>
    );
}

/** A split whose divider is live: drag it, or focus it and use the arrow keys. */
function LiveSplit() {
    const [size, setSize] = useState<TaskLayoutSplitSize>({ kind: "snap", ratio: "3:1" });
    return (
        <>
            <Frame>
                <TaskLayout
                    main={<Stand icon="chat" title="Main" />}
                    onSizeChange={setSize}
                    paneMinWidth={160}
                    side={<Stand icon="doc" title="Side" />}
                    size={size}
                />
            </Frame>
            <DimensionRule
                label={
                    size.kind === "snap"
                        ? `snap ${size.ratio} · follows the frame`
                        : `fixed · ${size.pane} held at ${String(size.px)} px`
                }
            />
        </>
    );
}

export function TaskLayoutPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A task's panes: one main pane, optionally a side pane across a divider that snaps at 1:3, 1:2, 1:1, 2:1 and 3:1, optionally a chat floated over the bottom of main. It draws no header; what comes and goes over the panes moves nothing under it."
            title="Task layout"
            width={976}
        >
            <Specimen
                detail="main takes three parts of four unless told otherwise; the divider owns the one hairline between the panes"
                label="Split, live divider"
                number="L-01"
                stage="app"
            >
                <div style={{ padding: "24px" }}>
                    <LiveSplit />
                </div>
            </Specimen>
            <Specimen
                detail="held within 12px of a snap point, the divider stands on it and names the ratio"
                label="Divider held on a snap point"
                number="L-02"
                stage="app"
            >
                <div style={{ padding: "24px" }}>
                    <Frame>
                        <TaskLayout
                            dividerPreview={{ kind: "snap", ratio: "1:1" }}
                            main={<Stand icon="chat" title="Main" />}
                            paneMinWidth={160}
                            side={<Stand icon="doc" title="Side" />}
                        />
                    </Frame>
                    <DimensionRule label="guides top 8 · label 20 · tick 8 · divider 2px accent · readout 24 at mid-height" />
                </div>
            </Specimen>
            <Specimen
                detail="held anywhere else, it follows the pointer and names the width the narrower pane would keep"
                label="Divider held between snap points"
                number="L-03"
                stage="app"
            >
                <div style={{ padding: "24px" }}>
                    <Frame>
                        <TaskLayout
                            dividerPreview={{ kind: "fixed", pane: "side", px: 260 }}
                            main={<Stand icon="chat" title="Main" />}
                            paneMinWidth={160}
                            side={<Stand icon="doc" title="Side" />}
                        />
                    </Frame>
                    <DimensionRule label="fixed · side 260 px · main takes the rest" />
                </div>
            </Specimen>
            <Specimen
                detail="the trailing quarter that becomes the side pane, and the bottom lane a floated chat stands in; armed and over are a TransferZone's"
                label="Drop targets"
                number="L-04"
                stage="app"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        padding: "24px",
                    }}
                >
                    <Frame>
                        <TaskLayout
                            dropTargets={{
                                side: { id: "l04-side", label: "Open to the side", state: "armed" },
                                floating: {
                                    id: "l04-floating",
                                    label: "Float the chat here",
                                    state: "over",
                                },
                            }}
                            main={<Stand icon="doc" title="Main" />}
                        />
                    </Frame>
                    <DimensionRule label="side 25% below the 40 band · floating 128 high beside it · inset 8 · radius 10" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
