import { type ReactNode } from "react";
import { AppShell } from "../../src/AppShell";
import { Button } from "../../src/Button";
import { Sidebar } from "../../src/Sidebar";
import { TaskLayout } from "../../src/TaskLayout";
import { commandShortcut } from "../../src/keyboardShortcut";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-010";
const panelShortcut = commandShortcut("b", { alt: true });
/*
 * Slot placeholders: the shell composes a title bar, Sidebar, and content
 * built elsewhere, so the blueprint marks each region with a dashed slot and
 * its contract dimension instead of duplicating those components.
 */
function Slot(props: { height?: string; label: string; note?: string; width?: string }) {
    return (
        <div
            style={{
                alignItems: "center",
                borderRadius: "6px",
                boxSizing: "border-box",
                color: "var(--input-placeholder)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                height: props.height ?? "100%",
                justifyContent: "center",
                margin: "6px",
                outline: "1px dashed var(--surface-selected)",
                outlineOffset: "-6px",
                width: props.width ?? "auto",
            }}
        >
            <span
                style={{
                    color: "var(--text-secondary)",
                    font: "700 11px var(--happy-font-mono)",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                }}
            >
                {props.label}
            </span>
            {props.note ? (
                <span style={{ font: "500 10px var(--happy-font-mono)", letterSpacing: "0.04em" }}>
                    {props.note}
                </span>
            ) : null}
        </div>
    );
}
const titleBarSlot = () => (
    <div style={{ boxSizing: "border-box", height: "38px", display: "flex" }}>
        <Slot height="auto" label="titleBar" note="38px" width="100%" />
    </div>
);
const sidebarSlot = () => <Slot label="sidebar" note="288px" width="288px" />;
function window1024(children: ReactNode) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "1024px" }}>
            <div style={{ height: "704px", width: "1024px" }}>{children}</div>
            <DimensionRule label="1024px × 704px — a representative window" />
        </div>
    );
}

/* The narrowest window the shell admits: Happy's 720px desktop minimum. */
const LANE_MIN = 250;
const WORKSPACE_MIN = 140;
const WINDOW_MIN = 720;

function windowAtMinimum(children: ReactNode) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                width: `${String(WINDOW_MIN)}px`,
            }}
        >
            <div style={{ height: "640px", width: `${String(WINDOW_MIN)}px` }}>{children}</div>
            <DimensionRule
                label={`${String(WINDOW_MIN)}px × 640px — a ${String(LANE_MIN)}px sidebar and the workspace beside it`}
            />
        </div>
    );
}

function shortcutShell() {
    return window1024(
        <div style={{ display: "flex", height: "100%", width: "100%" }}>
            <AppShell
                sidebarShortcut
                sidebar={<Slot label="sidebar" note="resizable · 288px" />}
                sidebarCollapsible
                titleBar={titleBarSlot()}
            >
                <div
                    style={{
                        alignItems: "flex-start",
                        display: "flex",
                        height: "100%",
                        justifyContent: "flex-end",
                        padding: "14px 20px",
                    }}
                >
                    <Button
                        aria-label="Show panel"
                        icon="panel-expand"
                        iconOnly
                        shortcut={panelShortcut}
                        size="small"
                        variant="ghost"
                    />
                </div>
            </AppShell>
        </div>,
    );
}

export function AppShellPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Window composition: chrome base, 38px title bar row, then the main card with no top/left inset, an 8px right/bottom inset, a macOS-matched 8px radius, and a darker sidebar lane separated by an inset hairline."
            title="AppShell"
        >
            <Specimen
                detail="no top/left inset · radius 8px · darker sidebar + inset separator share the card with the workspace, which holds a TaskLayout: main and a side pane at 2:1"
                label="Full composition with a side pane"
                number="01"
                stage="chrome"
            >
                {window1024(
                    <AppShell sidebar={sidebarSlot()} titleBar={titleBarSlot()}>
                        <TaskLayout
                            main={<Slot label="main" note="TaskLayout main pane" />}
                            side={<Slot label="side" note="TaskLayout side pane · 2:1" />}
                        />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="no panel — sidebar and workspace share one card, flush to the title bar with 8px right/bottom clearance"
                label="Sidebar, no panel"
                number="02"
                stage="chrome"
            >
                {window1024(
                    <AppShell sidebar={sidebarSlot()} titleBar={titleBarSlot()}>
                        <Slot label="children" note="workspace beside the 288px sidebar" />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="sidebar omitted · a side pane held at 300px — it keeps that width, and main takes the rest"
                label="No sidebar, side pane held at a width"
                number="03"
                stage="chrome"
            >
                {window1024(
                    <AppShell titleBar={titleBarSlot()}>
                        <TaskLayout
                            defaultSize={{ kind: "fixed", side: 300 }}
                            main={<Slot label="main" note="takes the rest" />}
                            side={<Slot label="side" note="held at 300px" />}
                        />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="sidebarCollapsible: an 8px drag separator (role=separator) sits on the sidebar's inner edge, and the sidebar carries a collapse control. The workspace's TaskLayout divider snaps at 1:2, 1:1 and 2:1, and its side pane shows and hides from its own band."
                label="Resizable sidebar + side pane"
                number="04"
                stage="chrome"
            >
                {window1024(
                    <AppShell
                        sidebar={<Slot label="sidebar" note="resizable · 288px" />}
                        sidebarCollapsible
                        titleBar={titleBarSlot()}
                    >
                        <TaskLayout
                            main={<Slot label="main" note="TaskLayout main pane" />}
                            onSideCollapsedChange={() => {}}
                            side={<Slot label="side" note="resizable · snaps" />}
                        />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="collapsed sidebar: the sidebar DOM stays mounted but hidden, replaced by a 48px reveal lane whose button restores it"
                label="Sidebar collapsed"
                number="05"
                stage="chrome"
            >
                {window1024(
                    <AppShell
                        sidebar={<Slot label="sidebar" note="hidden while collapsed" />}
                        sidebarCollapsible
                        sidebarDefaultCollapsed
                        titleBar={titleBarSlot()}
                    >
                        <Slot label="children" note="workspace spans the freed space" />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="The collapse control keeps its header lane when Bots is first, leaving the section's create action clear. A leading Create row can share the compact fullscreen lane."
                label="Fullscreen sidebar actions"
                number="05b"
                stage="chrome"
            >
                {[false, true].map((compose) => (
                    <div key={String(compose)}>
                        {window1024(
                            <AppShell
                                connectionRail
                                sidebar={
                                    <Sidebar
                                        activeItemId=""
                                        onCompose={compose ? () => {} : undefined}
                                        onItemSelect={() => {}}
                                        onSectionAction={() => {}}
                                        sections={[
                                            {
                                                action: { icon: "plus", label: "Create bot" },
                                                id: "bots",
                                                label: "Bots",
                                                items: [
                                                    {
                                                        id: "chief-of-staff",
                                                        kind: "agent",
                                                        label: "Chief of Staff",
                                                        icon: "chat",
                                                    },
                                                ],
                                            },
                                        ]}
                                    />
                                }
                                sidebarCollapsible
                                windowControls
                                windowFullScreen
                            >
                                <Slot label="workspace" />
                            </AppShell>,
                        )}
                    </div>
                ))}
            </Specimen>

            <Specimen
                detail="Hover controls to see their shortcuts."
                label="Command shortcuts"
                number="07"
                stage="chrome"
            >
                {shortcutShell()}
            </Specimen>

            <Specimen
                detail="Happy's 720×640 desktop minimum. The sidebar shrinks to its 250px floor and the workspace keeps what remains. Drag the blueprint narrower and the shell stops here and the page scrolls instead, matching the native window contract."
                label="Every lane at its minimum"
                number="10"
                stage="chrome"
            >
                {windowAtMinimum(
                    <AppShell
                        sidebar={
                            <Slot
                                label="sidebar"
                                note={`shrunk to its ${String(LANE_MIN)}px floor`}
                            />
                        }
                        titleBar={titleBarSlot()}
                    >
                        <Slot
                            label="children"
                            note={`holding the remaining ${String(WINDOW_MIN - LANE_MIN)}px`}
                        />
                    </AppShell>,
                )}
            </Specimen>

            <Specimen
                detail="The sidebar resizable in the narrowest window, which is where its own cap stops being the whole answer. Drag its handle outward: it stops as soon as the workspace is down to its floor, because the sidebar is bounded by the room the window leaves it beside that floor."
                label="The sidebar may not take the workspace's floor"
                number="11"
                stage="chrome"
            >
                {windowAtMinimum(
                    <AppShell
                        sidebar={<Slot label="sidebar" note="resizable · capped by what is left" />}
                        sidebarCollapsible
                        titleBar={titleBarSlot()}
                    >
                        <Slot label="children" note={`never below ${String(WORKSPACE_MIN)}px`} />
                    </AppShell>,
                )}
            </Specimen>
        </ComponentPage>
    );
}
