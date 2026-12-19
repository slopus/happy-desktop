import type { BrowserContentProps } from "../../src/BrowserPanel";
import {
    ComputerPreviewGroup,
    ComputerPreviewHeaderButton,
    type ComputerPreviewItem,
} from "../../src/ComputerPreviews";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { ScreenPreviewPanel, type ScreenPreviewStats } from "../../src/ScreenPreviewPanel";
import { WebPreviewPanel } from "../../src/WebPreviewPanel";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-411";

const CHROME: PaneHeaderChrome = { layout: "strip" };

const WEB: ComputerPreviewItem = {
    id: "p1",
    kind: "web",
    title: "Checkout dev server",
    detail: "localhost:5173/",
    host: "localhost:5173",
};
const SCREEN: ComputerPreviewItem = {
    id: "p2",
    kind: "screen",
    title: "Unreal editor",
    detail: "1920 × 1080",
};
const STARTING: ComputerPreviewItem = {
    id: "p3",
    kind: "screen",
    title: "Lyra sample game",
    detail: "Display :99",
    starting: true,
};

const STATS: ScreenPreviewStats = {
    layer: 0,
    width: 1920,
    height: 1080,
    fps: 59.8,
    kbps: 17_800,
    decodeMs: 2.1,
    rttMs: 24,
    g2gMs: 38,
    skippedGroups: 0,
    host: { captureMs: 1.2, encodeMs: 3.9, publishMs: 6.1, viewers: 2 },
};

const frame = { width: 640, height: 400, display: "flex" } as const;

function PagePlaceholder(_props: BrowserContentProps) {
    return (
        <div
            style={{
                display: "flex",
                flex: "1 1 0%",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--page-canvas)",
                color: "var(--text-secondary)",
            }}
        >
            The agent&rsquo;s page is drawn here.
        </div>
    );
}

const noop = () => undefined;

function screen(overrides: Partial<Parameters<typeof ScreenPreviewPanel>[0]>) {
    return (
        <div style={frame}>
            <ScreenPreviewPanel
                audioMuted={false}
                chrome={CHROME}
                controlAllowed
                controlEnabled
                height={1080}
                onAudioMutedToggle={noop}
                onControlToggle={noop}
                onStatsToggle={noop}
                phase="live"
                pointerCaptured={false}
                pointerLocked={false}
                stats={null}
                statsShown={false}
                title="Unreal editor"
                width={1920}
                {...overrides}
            />
        </div>
    );
}

export function ComputerPreviewsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="What an agent opened on its computer for people to see: the previews in its Activity, the header control that opens them, a streamed screen with its control bar and latency overlay, and a web page whose host and port are fixed."
            title="Computer previews"
        >
            <Specimen
                detail="Two open previews and one still starting; Open shows under the pointer."
                label="Activity group"
                number={componentNumber}
                stage="surface"
            >
                <div style={{ width: 340 }}>
                    <ComputerPreviewGroup onOpen={noop} previews={[WEB, SCREEN, STARTING]} />
                </div>
            </Specimen>
            <Specimen
                detail="One preview opens at once; several are offered in a menu."
                label="Header control"
                number={componentNumber}
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 16 }}>
                    <ComputerPreviewHeaderButton onOpen={noop} previews={[WEB]} />
                    <ComputerPreviewHeaderButton onOpen={noop} previews={[WEB, SCREEN]} />
                </div>
            </Specimen>
            <Specimen
                detail="Live, controlled, with the latency overlay; the picture is the host's to draw."
                label="Screen, live"
                number={componentNumber}
                stage="surface"
            >
                {screen({ statsShown: true, stats: STATS, pointerCaptured: true })}
            </Specimen>
            <Specimen
                detail="Connecting, before the first frame."
                label="Screen, connecting"
                number={componentNumber}
                stage="surface"
            >
                {screen({ phase: "connecting" })}
            </Specimen>
            <Specimen
                detail="A viewer that could not start, and one whose preview closed."
                label="Screen, failed and closed"
                number={componentNumber}
                stage="surface"
            >
                <div style={{ display: "flex", gap: 16 }}>
                    {screen({
                        phase: "failed",
                        message: "The relay refused the stream.",
                        onRetry: noop,
                    })}
                    {screen({
                        phase: "closed",
                        closedDescription: "Its computer was left.",
                    })}
                </div>
            </Specimen>
            <Specimen
                detail="The host and port are fixed; only the path and query can change."
                label="Web preview"
                number={componentNumber}
                stage="surface"
            >
                <div style={frame}>
                    <WebPreviewPanel
                        chrome={CHROME}
                        initialPath="/checkout?step=2"
                        origin="http://localhost:5173"
                        renderContent={(props) => <PagePlaceholder {...props} />}
                        title="Checkout dev server"
                    />
                </div>
            </Specimen>
            <Specimen
                detail="A web preview whose agent closed it."
                label="Web preview, closed"
                number={componentNumber}
                stage="surface"
            >
                <div style={frame}>
                    <WebPreviewPanel
                        chrome={CHROME}
                        closed={{
                            title: "This preview is closed",
                            description: "Its agent closed this preview.",
                        }}
                        initialPath="/"
                        origin="http://localhost:5173"
                        title="Checkout dev server"
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
