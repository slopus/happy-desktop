import { useState } from "react";
import { AppShell } from "../../src/AppShell";
import { Composer } from "../../src/Composer";
import { Sidebar, type SidebarSplitSide } from "../../src/Sidebar";
import { SplitPanes, type SplitPaneName } from "../../src/SplitPanes";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-418";

/** A chat as either pane shows it: lines of a transcript over a composer of its own. */
function ChatPane(props: { readonly name: string; readonly lines: readonly string[] }) {
    const [draft, setDraft] = useState("");
    return (
        <div style={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0 }}>
            <div
                style={{
                    display: "flex",
                    flex: 1,
                    flexDirection: "column",
                    gap: 12,
                    minHeight: 0,
                    overflow: "hidden",
                    padding: 24,
                    font: "400 14px/20px var(--happy-font-ui)",
                }}
            >
                {props.lines.map((line) => (
                    <p key={line} style={{ margin: 0 }}>
                        {line}
                    </p>
                ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", padding: 12 }}>
                <Composer
                    onSend={() => setDraft("")}
                    onValueChange={setDraft}
                    placeholder={`Message ${props.name}`}
                    value={draft}
                />
            </div>
        </div>
    );
}

function SplitWindow(props: { readonly split: boolean }) {
    const [split, setSplit] = useState(props.split);
    const [side, setSide] = useState<SidebarSplitSide>("leading");
    const [ratio, setRatio] = useState(0.5);
    const [focused, setFocused] = useState<SplitPaneName>("own");
    return (
        <AppShell
            sidebar={
                <Sidebar
                    activeItemId={split ? "pair" : "release"}
                    itemMenuItems={(item) =>
                        item.kind === "split" || split
                            ? [
                                  {
                                      kind: "item",
                                      id: "separate",
                                      label: "Separate tabs",
                                      icon: "unlink",
                                  },
                                  { kind: "item", id: "swap", label: "Swap sides", icon: "swap" },
                              ]
                            : []
                    }
                    onItemMenuSelect={(_item, action) => {
                        if (action === "separate") {
                            setSplit(false);
                            return;
                        }
                        setSide(side === "leading" ? "trailing" : "leading");
                        setRatio(1 - ratio);
                    }}
                    onItemSelect={(id) => {
                        setSplit(true);
                        setFocused(id === "anna" ? "beside" : "own");
                    }}
                    rowSize="roomy"
                    sections={[
                        {
                            id: "recents",
                            items: split
                                ? [
                                      {
                                          id: "pair",
                                          kind: "split",
                                          label: "Release checklist, Anna",
                                          focusedHalfId: focused === "own" ? "release" : "anna",
                                          halves:
                                              side === "leading"
                                                  ? [releaseItem, annaItem]
                                                  : [annaItem, releaseItem],
                                      },
                                  ]
                                : [releaseItem, annaItem],
                        },
                    ]}
                />
            }
            style={{ height: "100%", width: "100%" }}
        >
            <SplitPanes
                {...(split
                    ? {
                          split: {
                              beside: (
                                  <ChatPane
                                      lines={["Did the notes go out?", "They are in review."]}
                                      name="Anna"
                                  />
                              ),
                              focused,
                              labels: { own: "Release checklist", beside: "Anna" },
                              onFocusChange: setFocused,
                              onRatioChange: setRatio,
                              ratio,
                              side,
                          },
                      }
                    : {})}
            >
                <ChatPane
                    lines={[
                        "Three checks are left before the release.",
                        "The changelog is written and the build is green.",
                    ]}
                    name="Release checklist"
                />
            </SplitPanes>
        </AppShell>
    );
}

const releaseItem = {
    id: "release",
    kind: "project",
    label: "Release checklist",
    placeholderSeed: "tp",
} as const;
const annaItem = { id: "anna", kind: "project", label: "Anna", initials: "A" } as const;

export function SplitPanesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Split panes"
            summary="The window's content, alone or beside a second pane that is just as live. Each pane of a split is its content as it stands alone, from the very top, with nothing drawn over it; a faint ring says which one the keyboard is in, and the row's menu takes the two apart."
        >
            <Specimen
                label="Split"
                detail="Press in either pane to move the focus. Drag the gap to resize, double-click it for halves; it settles on the middle when let go near it, and stops at a fifth of the width."
                number="01"
                stage="surface"
            >
                <div
                    data-screen="split-panes"
                    style={{ display: "flex", width: "100%", height: 660 }}
                >
                    <SplitWindow split />
                </div>
            </Specimen>
            <Specimen
                label="Alone"
                detail="Without a second pane nothing is drawn around the content: it is the window's one card."
                number="02"
                stage="surface"
            >
                <div
                    data-screen="split-panes-alone"
                    style={{ display: "flex", width: "100%", height: 660 }}
                >
                    <SplitWindow split={false} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
