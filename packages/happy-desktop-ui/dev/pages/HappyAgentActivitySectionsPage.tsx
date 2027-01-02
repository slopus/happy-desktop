import { useState } from "react";
import type { HappyAgentActivitySection } from "happy-desktop-state";
import { FileBrowser } from "../../src/FileBrowser";
import { HappyAgentActivitySections } from "../../src/HappyAgentActivitySections";
import { HappyAgentComputePanel } from "../../src/HappyAgentComputePanel";
import { HappyAgentThreadsPanel } from "../../src/HappyAgentThreadsPanel";
import { TabbedPane } from "../../src/TabbedPane";
import { ComponentPage, Specimen } from "../kit";
import { threadRows } from "./HappyAgentThreadsPanelPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-428";

function SidePane(props: {
    initial: HappyAgentActivitySection;
    width: number;
    files?: boolean;
    front?: string;
}) {
    const [section, setSection] = useState(props.initial);
    const [front, setFront] = useState(props.front ?? "activity");
    return (
        <TabbedPane
            activeId={front}
            closePresentation="overlay"
            onClose={() => undefined}
            onSelect={setFront}
            overflowFade
            size="medium"
            style={{ height: "440px", width: props.width }}
            tabSizing="content"
            tabs={[
                { closable: false, icon: "feed", id: "activity", label: "Activity", pinned: true },
                { id: "doc", label: "Release notes" },
                { id: "busy", label: "index.ts", dirty: true },
            ]}
        >
            <HappyAgentActivitySections
                computeShown
                contextShown
                filesShown={props.files !== false}
                fileChanges={{ added: 57, deleted: 7 }}
                onSectionSelect={setSection}
                section={section}
            >
                {section === "threads" ? (
                    <HappyAgentThreadsPanel onThreadSelect={() => undefined} threads={threadRows} />
                ) : section === "context" ? (
                    <FileBrowser
                        count={undefined}
                        label="Context"
                        layout="tree"
                        nodes={[
                            {
                                id: "/context/research",
                                kind: "directory",
                                name: "research",
                                expanded: true,
                                children: [
                                    {
                                        id: "/context/research/notes.md",
                                        kind: "file",
                                        name: "notes.md",
                                    },
                                ],
                            },
                            { id: "/context/report.pdf", kind: "file", name: "report.pdf" },
                            { id: "/context/threads.png", kind: "file", name: "threads.png" },
                        ]}
                        scope="all"
                    />
                ) : section === "files" ? (
                    <FileBrowser
                        count={3}
                        layout="tree"
                        nodes={[
                            { id: "src", kind: "directory", name: "src", expanded: false },
                            { id: "README.md", kind: "file", name: "README.md" },
                            { id: "package.json", kind: "file", name: "package.json" },
                        ]}
                        scope="all"
                    />
                ) : (
                    <HappyAgentComputePanel
                        compute={{ kind: "computer", label: "core", online: true }}
                        repositories={[
                            {
                                id: "happy-cluster",
                                name: "happy-cluster",
                                branch: "happy/ymwlmtmr",
                                checkout: "ready",
                                changes: { files: 4, added: 57, deleted: 7 },
                            },
                        ]}
                    />
                )}
            </HappyAgentActivitySections>
        </TabbedPane>
    );
}

export function HappyAgentActivitySectionsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The second level of tabs under a side pane's Activity tab: threads, files, context and compute. Files tells the lines changed and is there only while a computer is joined; Context is the folder a task's agents share."
            title="HappyAgentActivitySections"
        >
            <Specimen detail="380 px pane" label="Threads" number="00" stage="surface">
                <SidePane initial="threads" width={380} />
            </Specimen>
            <Specimen
                detail="every file, as it always opens"
                label="Files"
                number="01"
                stage="surface"
            >
                <SidePane initial="files" width={380} />
            </Specimen>
            <Specimen detail="380 px pane" label="Compute" number="02" stage="surface">
                <SidePane initial="compute" width={380} />
            </Specimen>
            <Specimen
                detail="the folder the task's agents share"
                label="Context"
                number="03"
                stage="surface"
            >
                <SidePane initial="context" width={380} />
            </Specimen>
            <Specimen
                detail="250 px pane, with no computer joined: no files"
                label="Narrow, without a computer"
                number="04"
                stage="surface"
            >
                <SidePane files={false} initial="context" width={250} />
            </Specimen>
        </ComponentPage>
    );
}
