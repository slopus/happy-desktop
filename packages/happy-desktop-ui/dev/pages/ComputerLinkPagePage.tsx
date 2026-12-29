import { BrowserPanel } from "../../src/BrowserPanel";
import { ComputerNamesContext } from "../../src/computerNames";
import { ComputerLinkPage } from "../../src/pages/links/ComputerLinkPage";
import { SpaceLinkPrompt } from "../../src/pages/spaces/SpaceLinkPrompt";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { WindowOverlayHostContext } from "../../src/WindowOverlay";
import { useState, type ReactNode } from "react";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-074";

const WINDOW = { width: 1100, height: 640 } as const;
const PROMPT = { width: 640, height: 400 } as const;
const PANE = { width: 308, height: 400 } as const;
const COMPUTER = "0199aaaa-0000-7000-8000-000000000001";
const ADDRESS = "http://localhost:3000/";
const NAMES: ReadonlyMap<string, string> = new Map([[COMPUTER, "Studio PC"]]);
const noop = () => undefined;

/** Contains the prompt's overlay inside its window-sized viewport. */
function Frame(props: { children: ReactNode }) {
    const [host, hostSet] = useState<HTMLDivElement | null>(null);
    return (
        <div
            ref={hostSet}
            style={{ height: "100%", position: "relative", transform: "translateZ(0)" }}
        >
            <WindowOverlayHostContext value={host}>
                {host && props.children}
            </WindowOverlayHostContext>
        </div>
    );
}

function page() {
    return (
        <BrowserPanel
            active
            capture={{ onCaptured: noop }}
            context={{
                kind: "computer",
                label: "Studio PC",
                description: "On Studio PC",
                link: true,
            }}
            initialUrl={ADDRESS}
            onSettingsOpen={noop}
            renderContent={() => <div style={{ padding: 24 }}>Sales dashboard</div>}
        />
    );
}

export function ComputerLinkPagePage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A page on one of the server's computers, opened from a link. Everything that opens one names the computer and the address there: the page's header, its bar in a narrow pane, and the prompt a Space's link shows before anything opens."
            title="ComputerLinkPage"
        >
            <FullScreenSpecimen
                detail="The link was clicked: the computer's page under its header."
                label="Opened"
                number="01"
                screen="01-opened-1100x640"
                window={WINDOW}
            >
                <ComputerLinkPage address={ADDRESS} computerName="Studio PC" onOpen={noop}>
                    {page()}
                </ComputerLinkPage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Restored with the window, without a click: it asks, and has loaded nothing."
                label="Asks first"
                number="02"
                screen="02-asks-1100x640"
                window={WINDOW}
            >
                <ComputerLinkPage address={ADDRESS} computerName="Studio PC" onOpen={noop} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A computer the reader does not see, in plain words, with no way to open it."
                label="Not openable"
                number="03"
                screen="03-refused-1100x640"
                window={WINDOW}
            >
                <ComputerLinkPage
                    address={ADDRESS}
                    onOpen={noop}
                    refusal="This computer is gone, or it isn't yours to use."
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Beside a chat in a narrow pane: the capture buttons go before the computer's name does."
                label="Narrow pane"
                number="04"
                screen="04-narrow-308x400"
                window={PANE}
            >
                {page()}
            </FullScreenSpecimen>
            <ComputerNamesContext value={NAMES}>
                <FullScreenSpecimen
                    detail="A link in a Space: which computer and which address, before anything opens."
                    label="Space prompt"
                    number="05"
                    screen="05-space-prompt-640x400"
                    window={PROMPT}
                >
                    <Frame>
                        <SpaceLinkPrompt
                            asked={{ url: ADDRESS, computerId: COMPUTER }}
                            onClose={noop}
                            onOpen={noop}
                        />
                    </Frame>
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="A link to localhost that names no computer opens nothing, and says why."
                    label="Blocked"
                    number="06"
                    screen="06-blocked-640x400"
                    window={PROMPT}
                >
                    <Frame>
                        <SpaceLinkPrompt
                            asked={{ url: ADDRESS, computerId: null }}
                            onClose={noop}
                            onOpen={noop}
                        />
                    </Frame>
                </FullScreenSpecimen>
            </ComputerNamesContext>
        </ComponentPage>
    );
}
