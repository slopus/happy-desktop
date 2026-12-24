import { useState, type ReactNode } from "react";
import {
    BrowserPanel,
    type BrowserContentProps,
    type BrowserContentRenderer,
    type BrowserContext,
    type BrowserFailure,
} from "../../src/BrowserPanel";
import { Button } from "../../src/Button";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { BrowserGuestFrame, BrowserGuestSlot } from "../../src/BrowserGuestFrame";
import { TASK_WINDOW, TaskWindow, taskTabs as taskWindowTabs } from "./taskWindowFixture";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-161";

function BrowserPreview(_props: BrowserContentProps) {
    return (
        <div style={preview}>
            <div style={previewMark}>H</div>
            <div style={previewTitle}>Happy Browser</div>
            <div style={previewCopy}>
                A real Chromium guest occupies this region in the Electron desktop app.
            </div>
        </div>
    );
}

/** A guest whose host can open developer tools for it. */
function InspectablePreview(props: BrowserContentProps) {
    return (
        <div
            ref={() =>
                props.browserControllerReady({
                    browserBack: () => undefined,
                    browserForward: () => undefined,
                    browserLoad: () => undefined,
                    browserReload: () => undefined,
                    browserStop: () => undefined,
                    browserDevToolsOpen: () => undefined,
                })
            }
            style={preview}
        >
            <div style={previewMark}>H</div>
            <div style={previewTitle}>Checkout dev server</div>
        </div>
    );
}

/**
 * A guest that fails its first load, the way Electron leaves the region blank
 * when a navigation never commits. The failure is reported once, from the ref
 * callback, so the specimen shows the panel's own error page.
 */
function browserFailurePreview(failure: BrowserFailure): BrowserContentRenderer {
    let reported = false;
    return function BrowserFailedPreview(props: BrowserContentProps) {
        return (
            <div
                ref={() => {
                    if (reported) return;
                    reported = true;
                    props.browserFailed(failure);
                }}
                style={preview}
            />
        );
    };
}

const unreachablePreview = browserFailurePreview({
    code: -105,
    description: "ERR_NAME_NOT_RESOLVED",
    url: "https://exmaple.invalid/dashboard",
});

const httpErrorPreview = browserFailurePreview({
    description: "Bad Request",
    status: 400,
    url: "http://localhost:3005/api/session",
});

export function BrowserPanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Desktop browser chrome hosting an isolated Chromium page renderer."
            title="Browser panel"
            width={TASK_WINDOW.width + 64}
        >
            <Specimen
                detail="active tab · secure address · host-supplied browser content · settings gear"
                label="Browsing"
                number="01"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="https://happy.engineering/"
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="a live artifact's page · developer tools for the page alone"
                label="Live artifact page"
                number="07"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="http://localhost:5173/"
                        inspectable
                        renderContent={InspectablePreview}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="opened on nothing · the address takes the caret · tools it can become, then this browser's recent pages"
                label="New tab"
                number="02"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="about:blank"
                        renderContent={BrowserPreview}
                        start={{
                            tools: [
                                {
                                    id: "terminal",
                                    icon: "terminal",
                                    label: "Terminal",
                                    onSelect: () => undefined,
                                },
                                {
                                    id: "document",
                                    icon: "doc",
                                    label: "Document",
                                    onSelect: () => undefined,
                                },
                            ],
                            recent: [
                                { url: "http://localhost:5173/", label: "localhost" },
                                { url: "https://happy.engineering/", label: "Happy" },
                            ],
                        }}
                    />
                </div>
            </Specimen>
            <FullScreenSpecimen
                detail="A task in the window as the app draws it: the page is a tab of the side card's strip, and its bar is the row under it, with a hairline, since the bar cannot hear the page scroll. Browsed from the task's computer. The task's chat keeps its pills."
                label="In a task"
                number="01a"
                screen="01a-in-a-task-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    tabs={taskWindowTabs({ id: "page", label: "localhost:5173", icon: "globe" })}
                >
                    <BrowserPanel
                        active
                        context={{
                            kind: "computer",
                            label: "build-01",
                            description: `Browsed through build-01, this agent's computer. The agent has a browser session of its own: its sign-ins aren't shared with other agents or your local pages, and its traffic goes out through that computer, so it reaches what runs there.`,
                        }}
                        initialUrl="http://localhost:5173/settings"
                        onExternalOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same task browsing in the reader's own profile, in a narrower side card: the address gives way first, and open in your browser and settings stand bare at the bar's end, as back, forward and reload do."
                label="In a task, browsed locally"
                number="01c"
                screen="01c-in-a-task-local-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    side={440}
                    tabs={taskWindowTabs({ id: "page", label: "github.com", icon: "globe" })}
                >
                    <BrowserPanel
                        active
                        context={{
                            kind: "local",
                            label: "Local",
                            description:
                                "Browsed on this device, in your own profile. Pages share sign-ins with each other, and can't reach what runs on your agents' computers.",
                        }}
                        initialUrl="https://github.com/slopus/happy"
                        onExternalOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
            <Specimen
                detail="a chat's side pane · the same tab and bar · browsed in the reader's own profile"
                label="In a chat"
                number="01b"
                stage="app"
            >
                <SidePane tabs={chatTabs}>
                    <BrowserPanel
                        active
                        context={{
                            kind: "local",
                            label: "Local",
                            description:
                                "Browsed on this device, in your own profile. Pages share sign-ins with each other, and can't reach what runs on your agents' computers.",
                        }}
                        initialUrl="https://github.com/slopus/happy"
                        onExternalOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </SidePane>
            </Specimen>
            <Specimen
                detail="+ opens a new tab · no bar until it is a web page · search the window or enter a URL · what the tab can become, then recent pages"
                label="New tab in a pane"
                number="01c"
                stage="app"
            >
                <SidePane tabs={newTabs}>
                    <BrowserPanel
                        active
                        context={{
                            kind: "computer",
                            label: "build-01",
                            description: `Browsed through build-01, this agent's computer. The agent has a browser session of its own: its sign-ins aren't shared with other agents or your local pages, and its traffic goes out through that computer, so it reaches what runs there.`,
                        }}
                        initialUrl="about:blank"
                        onExternalOpen={() => undefined}
                        onPageOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                        start={{
                            tools: [
                                {
                                    id: "document",
                                    icon: "doc",
                                    label: "Document",
                                    onSelect: () => undefined,
                                },
                                {
                                    id: "files",
                                    icon: "files",
                                    label: "Files",
                                    onSelect: () => undefined,
                                },
                            ],
                            recent: [
                                { url: "http://localhost:5173/", label: "localhost" },
                                { url: "https://happy.engineering/", label: "Happy" },
                            ],
                            onSearch: () => undefined,
                        }}
                    />
                </SidePane>
            </Specimen>
            <FullScreenSpecimen
                detail="A long computer name takes at most 40% of the bar."
                label="Long computer name"
                number="01d"
                screen="01d-long-computer-name-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    tabs={taskWindowTabs({ id: "page", label: "github.com", icon: "globe" })}
                >
                    <BrowserPanel
                        active
                        context={{
                            kind: "computer",
                            label: "kirills-build-server-eu-west-02",
                            description: `Browsed through kirills-build-server-eu-west-02, this agent's computer. The agent has a browser session of its own: its sign-ins aren't shared with other agents or your local pages, and its traffic goes out through that computer, so it reaches what runs there.`,
                        }}
                        initialUrl="http://localhost:5173/settings"
                        onExternalOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A 360 px side card · a long computer name gives way only once the address is down to 96 px."
                label="Narrow"
                number="01e"
                screen="01e-narrow-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    side={360}
                    tabs={taskWindowTabs({ id: "page", label: "github.com", icon: "globe" })}
                >
                    <BrowserPanel
                        active
                        context={{
                            kind: "computer",
                            label: "kirills-build-server-eu-west-02",
                            description: `Browsed through kirills-build-server-eu-west-02, this agent's computer. The agent has a browser session of its own: its sign-ins aren't shared with other agents or your local pages, and its traffic goes out through that computer, so it reaches what runs there.`,
                        }}
                        initialUrl="https://github.com/slopus/happy"
                        onExternalOpen={() => undefined}
                        onSettingsOpen={() => undefined}
                        renderContent={BrowserPreview}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Where the page is browsed from is a menu: this device, always there, and the computer the task's agent runs on. Only choosing one moves the page."
                label="Choose where to browse from"
                number="01f"
                screen="01f-places-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    tabs={taskWindowTabs({ id: "page", label: "x.com", icon: "globe" })}
                >
                    <PlacesPanel computer={onlinePlace} initial="local" />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The agent's computer went offline while a page was browsed from it: the page stays there, marked, until it is moved."
                label="Computer offline"
                number="01g"
                screen="01g-place-offline-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    side={440}
                    tabs={taskWindowTabs({ id: "page", label: "x.com", icon: "globe" })}
                >
                    <PlacesPanel computer={offlinePlace} initial="computer" />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No computer is attached: its row says so and cannot be chosen."
                label="No computer"
                number="01h"
                screen="01h-place-none-1280x792"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="page"
                    tabs={taskWindowTabs({ id: "page", label: "x.com", icon: "globe" })}
                >
                    <PlacesPanel computer={noPlace} initial="local" />
                </TaskWindow>
            </FullScreenSpecimen>
            <Specimen
                detail="network failure · named host · retry from the error page or the toolbar"
                label="Site unreachable"
                number="03"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="https://exmaple.invalid/dashboard"
                        renderContent={unreachablePreview}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="committed 4xx response with an empty body · raw status kept visible"
                label="HTTP error"
                number="04"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="http://localhost:3005/api/session"
                        renderContent={httpErrorPreview}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="known Happy Agent offline · retained guest stays mounted · navigation and retry are unavailable"
                label="Happy Agent offline"
                number="05"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        initialUrl="https://happy.engineering/"
                        renderContent={BrowserPreview}
                        unavailable="Happy Agent is offline. Showing the last loaded page."
                    />
                </div>
            </Specimen>
            <Specimen
                detail="the page's compute went away · no guest is drawn · it reopens on its own"
                label="Compute disconnected"
                number="06"
                stage="app"
            >
                <div style={frame}>
                    <BrowserPanel
                        active
                        closed={{
                            title: "Compute disconnected",
                            description:
                                "This agent’s compute was disconnected. The page will open again when it is back.",
                        }}
                        initialUrl="http://localhost:5173/settings"
                        renderContent={BrowserPreview}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="a native page stays in one frame while its display slot changes; hiding preserves its DOM"
                label="Retained guest placement"
                number="07"
                stage="app"
            >
                {/* The transform makes this specimen the fixed frame's containing
                    block, standing in for the desktop window's viewport. */}
                <div style={{ ...frame, transform: "translateZ(0)" }}>
                    <BrowserGuestSlot onSlot={() => undefined} />
                    <BrowserGuestFrame bounds={{ x: 0, y: 0, width: 760, height: 520 }}>
                        <div style={preview}>The native page keeps its document and history.</div>
                    </BrowserGuestFrame>
                    <BrowserGuestFrame>
                        <div>Another retained page, hidden until its tab is selected.</div>
                    </BrowserGuestFrame>
                </div>
            </Specimen>
        </ComponentPage>
    );
}

const localPlace: BrowserContext = {
    kind: "local",
    label: "Local",
    description: "Browsed on this device, in your own profile.",
};
const onlinePlace: BrowserContext = {
    kind: "computer",
    label: "build-01",
    description: "Browsed through build-01, this agent's computer.",
};
const offlinePlace: BrowserContext = {
    kind: "computer",
    label: "kirills-build-server-eu-west-02",
    description: "The computer this agent runs on is offline.",
    away: true,
    status: "Offline",
};
const noPlace: BrowserContext = {
    kind: "computer",
    label: "No computer attached",
    description: "This agent's compute was disconnected.",
    away: true,
    disabled: true,
};

/** A page whose place can be changed, held here as the app's store holds it. */
function PlacesPanel(props: { computer: BrowserContext; initial: BrowserContext["kind"] }) {
    const [kind, kindSet] = useState(props.initial);
    return (
        <BrowserPanel
            active
            context={kind === "local" ? localPlace : props.computer}
            initialUrl="https://x.com/"
            key={kind}
            onExternalOpen={() => undefined}
            onSettingsOpen={() => undefined}
            places={{ items: [localPlace, props.computer], onSelect: (next) => kindSet(next) }}
            renderContent={BrowserPreview}
        />
    );
}

/** A side pane's strip over the browser, as the app's panel draws it. */
function SidePane(props: { tabs: TabItem[]; width?: number; children: ReactNode }) {
    return (
        <div style={{ ...frame, width: `${String(props.width ?? 640)}px` }}>
            <TabbedPane
                actions={
                    <Button
                        aria-label="New tab"
                        icon="plus"
                        iconOnly
                        onClick={() => undefined}
                        size="small"
                        variant="ghost"
                    />
                }
                activeId={props.tabs.find((tab) => tab.closable)?.id ?? ""}
                closeLabel="Close tab"
                closePresentation="overlay"
                onClose={() => undefined}
                onSelect={() => undefined}
                size="medium"
                tabSizing="content"
                tabs={props.tabs}
            >
                {props.children}
            </TabbedPane>
        </div>
    );
}

const chatTabs: TabItem[] = [
    { id: "activity", label: "Activity", icon: "pulse", closable: false },
    { id: "page", label: "github.com", icon: "globe", closable: true },
];

const newTabs: TabItem[] = [
    { id: "activity", label: "Activity", closable: false },
    { id: "start", label: "New tab", closable: true },
];

const frame = {
    display: "flex",
    flexDirection: "column" as const,
    height: "520px",
    width: "760px",
};

const preview = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    flexDirection: "column" as const,
    gap: "12px",
    color: "var(--text)",
    background: "var(--groupped-background)",
};

const previewMark = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "52px",
    height: "52px",
    color: "var(--button-primary-tint)",
    fontSize: "24px",
    fontWeight: 700,
    background: "var(--button-primary-background)",
    borderRadius: "14px",
};

const previewTitle = {
    fontSize: "20px",
    fontWeight: 650,
};

const previewCopy = {
    maxWidth: "360px",
    color: "var(--text-secondary)",
    fontSize: "13px",
    lineHeight: "20px",
    textAlign: "center" as const,
};
