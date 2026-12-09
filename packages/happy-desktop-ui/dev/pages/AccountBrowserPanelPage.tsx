import { useState, useSyncExternalStore, type CSSProperties } from "react";
import {
    accountBrowserMockCreate,
    accountBrowserStoreCreate,
    type AccountBrowserMockOptions,
    type AccountBrowserMockScenario,
    type AccountBrowserState,
    type AccountBrowserStore,
    type AccountBrowserTabId,
    type AccountBrowserTransport,
} from "happy-desktop-state";
import { AccountBrowserPanel } from "../../src/AccountBrowserPanel";
import { Button } from "../../src/Button";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-392";

const wide: CSSProperties = { display: "flex", width: 720, height: 560 };
const narrow: CSSProperties = { display: "flex", width: 380, height: 560 };
const controls: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8, width: 720 };
const column: CSSProperties = { display: "flex", flexDirection: "column", gap: 12 };

/** A store over the mock daemon, as the app would hold one. */
function mockStore(options: AccountBrowserMockOptions = {}) {
    const mock = accountBrowserMockCreate(options);
    const store = accountBrowserStoreCreate({
        transport: mock.transport,
        name: "Mac",
        clipboardWrite: (text) => void navigator.clipboard?.writeText(text).catch(() => undefined),
        fileSave: () => undefined,
    });
    return { store, scenario: mock.scenario };
}

/** A daemon that says one thing and nothing else: a state, or that it is not there. */
function fixedStore(answer: Partial<AccountBrowserState> | "unsupported" | "disconnected") {
    const transport: AccountBrowserTransport = {
        open(_name, listener) {
            let closed = false;
            setTimeout(() => {
                if (closed) return;
                if (typeof answer === "string") {
                    listener.ended(answer);
                    return;
                }
                listener.opened();
                const tabId = "fixed-tab" as AccountBrowserTabId;
                listener.event({
                    type: "state",
                    state: {
                        runtime: { state: "running" },
                        application: { name: "Google Chrome", version: "158.0.7212.4" },
                        crash: null,
                        tabs: [
                            {
                                id: tabId,
                                url: "https://mail.example.com/inbox",
                                title: "Inbox (3)",
                                favicon: null,
                                loading: false,
                                canGoBack: true,
                                canGoForward: false,
                            },
                        ],
                        activeTabId: tabId,
                        viewers: [{ id: "self", name: "Mac", controlling: true, self: true }],
                        prompts: [],
                        downloads: [],
                        ...answer,
                    },
                });
            }, 0);
            return {
                send: () => undefined,
                close: () => {
                    closed = true;
                },
            };
        },
        downloadRead: async () => new Blob(),
    };
    return {
        store: accountBrowserStoreCreate({
            transport,
            name: "Mac",
            clipboardWrite: () => undefined,
            fileSave: () => undefined,
        }),
    };
}

function Panel(props: { readonly store: AccountBrowserStore }) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get);
    return (
        <AccountBrowserPanel
            actions={props.store}
            frames={props.store}
            onExternalOpen={() => undefined}
            snapshot={snapshot}
        />
    );
}

function Fixture(props: {
    readonly screen: string;
    readonly create: () => { readonly store: AccountBrowserStore };
    readonly frame?: CSSProperties;
}) {
    const [made] = useState(props.create);
    return (
        <div data-screen={props.screen} style={props.frame ?? wide}>
            <Panel store={made.store} />
        </div>
    );
}

/** The live specimen, with what a real session does on its own one click away. */
function Playground() {
    const [made] = useState(() => mockStore());
    const scenario: AccountBrowserMockScenario = made.scenario;
    return (
        <div style={column}>
            <div style={controls}>
                <Button
                    onClick={() => scenario.phoneControlTake()}
                    size="small"
                    variant="secondary"
                >
                    iPhone takes control
                </Button>
                <Button
                    onClick={() => scenario.promptAsk("confirm")}
                    size="small"
                    variant="secondary"
                >
                    Page asks confirm()
                </Button>
                <Button onClick={() => scenario.downloadStart()} size="small" variant="secondary">
                    Download
                </Button>
                <Button onClick={() => scenario.windowSet(true)} size="small" variant="secondary">
                    Open real window
                </Button>
                <Button onClick={() => scenario.crash(true)} size="small" variant="secondary">
                    Chrome crashes
                </Button>
                <Button onClick={() => scenario.crash(false)} size="small" variant="secondary">
                    Chrome crashes for good
                </Button>
                <Button onClick={() => scenario.disconnect(3_000)} size="small" variant="secondary">
                    Happy Agent drops for 3 s
                </Button>
                <Button
                    onClick={() => scenario.unavailableSet(true)}
                    size="small"
                    variant="secondary"
                >
                    Chrome uninstalled
                </Button>
            </div>
            <div data-screen="01-browsing" style={wide}>
                <Panel store={made.store} />
            </div>
        </div>
    );
}

export function AccountBrowserPanelPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="The person's own Chrome, run by their Happy Agent and drawn here from its frames, with Happy's own tabs, address and prompts."
            title="Account browser panel"
            width={760}
        >
            <Specimen
                detail="mock daemon · click, scroll, type in any language · ⌘L address · ⌘T new tab"
                label="Browsing"
                number="01"
                stage="app"
            >
                <Playground />
            </Specimen>
            <Specimen
                detail="a side pane's width · the page is laid out at this panel's size"
                label="Narrow"
                number="02"
                stage="app"
            >
                <Fixture screen="02-narrow" create={() => mockStore()} frame={narrow} />
            </Specimen>
            <Specimen
                detail="another device drove last · the page keeps its size and is fitted here"
                label="iPhone in control"
                number="03"
                stage="app"
            >
                <Fixture
                    screen="03-phone-in-control"
                    create={() => mockStore({ phoneControlling: true })}
                />
            </Specimen>
            <Specimen
                detail="window.alert() · covers the page only"
                label="Alert"
                number="04"
                stage="app"
            >
                <Fixture screen="04-alert" create={() => mockStore({ prompt: "alert" })} />
            </Specimen>
            <Specimen
                detail="window.prompt() with its suggested answer"
                label="Prompt"
                number="05"
                stage="app"
            >
                <Fixture screen="05-prompt" create={() => mockStore({ prompt: "prompt" })} />
            </Specimen>
            <Specimen
                detail="a <select> the page opened · groups and the current choice"
                label="Select"
                number="06"
                stage="app"
            >
                <Fixture screen="06-select" create={() => mockStore({ prompt: "select" })} />
            </Specimen>
            <Specimen
                detail="a file input · a file from this computer is uploaded to the page"
                label="File chooser"
                number="07"
                stage="app"
            >
                <Fixture
                    screen="07-file-chooser"
                    create={() => mockStore({ prompt: "fileChooser" })}
                />
            </Specimen>
            <Specimen
                detail="a finished download, saved to this computer on request"
                label="Download"
                number="08"
                stage="app"
            >
                <Fixture screen="08-download" create={() => mockStore({ download: true })} />
            </Specimen>
            <Specimen
                detail="Chrome is being found and started"
                label="Starting"
                number="09"
                stage="app"
            >
                <Fixture
                    screen="09-starting"
                    create={() =>
                        fixedStore({ runtime: { state: "starting" }, tabs: [], activeTabId: null })
                    }
                />
            </Specimen>
            <Specimen
                detail="no Chrome-family browser on this computer"
                label="Chrome missing"
                number="10"
                stage="app"
            >
                <Fixture
                    screen="10-chrome-missing"
                    create={() =>
                        fixedStore({
                            runtime: {
                                state: "unavailable",
                                message:
                                    "Google Chrome, Microsoft Edge or Brave is needed for this browser.",
                            },
                            application: null,
                            tabs: [],
                            activeTabId: null,
                        })
                    }
                />
            </Specimen>
            <Specimen
                detail="the same profile open as an ordinary Chrome window"
                label="Open in a window"
                number="11"
                stage="app"
            >
                <Fixture
                    screen="11-open-in-window"
                    create={() => fixedStore({ runtime: { state: "window" } })}
                />
            </Specimen>
            <Specimen
                detail="Chrome quit and the daemon is starting it again"
                label="Crashed, restarting"
                number="12"
                stage="app"
            >
                <Fixture
                    screen="12-crashed-restarting"
                    create={() =>
                        fixedStore({
                            runtime: { state: "starting" },
                            crash: {
                                message: "Chrome quit unexpectedly.",
                                at: 0,
                                restarting: true,
                            },
                        })
                    }
                />
            </Specimen>
            <Specimen
                detail="Chrome kept quitting, so the daemon stopped trying"
                label="Crashed"
                number="13"
                stage="app"
            >
                <Fixture
                    screen="13-crashed"
                    create={() =>
                        fixedStore({
                            runtime: { state: "stopped" },
                            crash: {
                                message: "Chrome quit unexpectedly.",
                                at: 0,
                                restarting: false,
                            },
                        })
                    }
                />
            </Specimen>
            <Specimen
                detail="the stream to Happy Agent broke; it is retried"
                label="Happy Agent disconnected"
                number="14"
                stage="app"
            >
                <Fixture screen="14-disconnected" create={() => fixedStore("disconnected")} />
            </Specimen>
            <Specimen
                detail="this Happy Agent has no browser routes"
                label="Not supported"
                number="15"
                stage="app"
            >
                <Fixture screen="15-not-supported" create={() => fixedStore("unsupported")} />
            </Specimen>
        </ComponentPage>
    );
}
