import type { ReactNode } from "react";
import { HappyAgentActivitySections } from "../../src/HappyAgentActivitySections";
import { HappyAgentContextBrowser } from "../../src/HappyAgentContextBrowser";
import { TabbedPane } from "../../src/TabbedPane";
import { CONTEXT_NOW, ContextFixture } from "../contextFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-434";

const noop = () => undefined;

/** The side pane at the width its specimen gives it, on Activity's Context. */
function Pane(props: { children: ReactNode }) {
    return (
        <TabbedPane
            activeId="activity"
            barUnruled
            onSelect={noop}
            overflowFade
            size="medium"
            style={{ flex: "1 1 0%", minWidth: 0 }}
            tabSizing="content"
            tabs={[
                { closable: false, icon: "feed", id: "activity", label: "Activity", pinned: true },
            ]}
        >
            <HappyAgentActivitySections
                computeShown
                contextShown
                filesShown
                onSectionSelect={noop}
                section="context"
            >
                {props.children}
            </HappyAgentActivitySections>
        </TabbedPane>
    );
}

export function HappyAgentContextBrowserPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The files a task's agents share, browsed as a vault is: one folder at a time, with the vault's own rows, order and path bar. Agents write them, so nothing here uploads, renames or deletes."
            title="HappyAgentContextBrowser"
        >
            <FullScreenSpecimen
                detail="A press on a folder goes in, one on a file opens it; the arrow keys and Enter do the same."
                label="Top level"
                number="01"
                screen="01-top"
                window={{ width: 380, height: 640 }}
            >
                <Pane>
                    <ContextFixture />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The bar over the card leads out, one folder or several; the file open in the window is marked."
                label="Inside a folder"
                number="02"
                screen="02-folder"
                window={{ width: 380, height: 640 }}
            >
                <Pane>
                    <ContextFixture
                        folder="/context/address-form"
                        front="/context/address-form/design.md"
                    />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The smallest side pane: names, times and the path each end in an ellipsis."
                label="Narrow"
                number="03"
                screen="03-narrow"
                window={{ width: 250, height: 640 }}
            >
                <Pane>
                    <ContextFixture />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Two folders down in the smallest side pane."
                label="Narrow, inside a folder"
                number="04"
                screen="04-narrow-folder"
                window={{ width: 250, height: 640 }}
            >
                <Pane>
                    <ContextFixture folder="/context/address-form/screens" />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nothing has been put there yet."
                label="Empty"
                number="05"
                screen="05-empty"
                window={{ width: 380, height: 400 }}
            >
                <Pane>
                    <ContextFixture items={[]} />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A folder with nothing in it."
                label="Empty folder"
                number="06"
                screen="06-empty-folder"
                window={{ width: 380, height: 400 }}
            >
                <Pane>
                    <ContextFixture folder="/context/wallets" />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Before the first answer."
                label="Loading"
                number="07"
                screen="07-loading"
                window={{ width: 380, height: 400 }}
            >
                <Pane>
                    <HappyAgentContextBrowser
                        now={CONTEXT_NOW}
                        onFileOpen={noop}
                        onFolderOpen={noop}
                        onSelect={noop}
                        placeRead={noop}
                        placeWrite={noop}
                    />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The folder could not be read, and is tried again by itself."
                label="Failed"
                number="08"
                screen="08-failed"
                window={{ width: 380, height: 400 }}
            >
                <Pane>
                    <ContextFixture items={[]} snapshot={{ status: "failed" }} />
                </Pane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A later read failed: the rows stay as they last were, and the notice under them moves none."
                label="Out of date"
                number="09"
                screen="09-stale"
                window={{ width: 380, height: 640 }}
            >
                <Pane>
                    <ContextFixture snapshot={{ stale: true }} />
                </Pane>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
