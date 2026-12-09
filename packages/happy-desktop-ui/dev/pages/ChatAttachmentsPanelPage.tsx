import { useState } from "react";
import {
    ChatAttachmentsBeside,
    ChatAttachmentsPanel,
    type ChatAttachmentRow,
} from "../../src/ChatAttachmentsPanel";
import { BrowserPanel } from "../../src/BrowserPanel";
import { EmptyState } from "../../src/EmptyState";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-393";

// Fixed "now" and zone keep every row's time deterministic for screenshots.
const NOW = Date.UTC(2026, 11, 8, 18, 0, 0);
const ZONE = { locale: "en-US", timeZone: "UTC" } as const;

const picture = (name: string) => new URL(`../assets/${name}`, import.meta.url).href;

const rows: readonly ChatAttachmentRow[] = [
    {
        id: "artifact:launch",
        title: "Launch plan",
        kind: "HTML",
        preview: { type: "picture", url: picture("feed-cover-launch.webp") },
        at: NOW - 2 * 60_000,
    },
    {
        id: "media:screenshot",
        title: "settings-dark.png",
        kind: "Image",
        preview: { type: "picture", url: picture("crop-landscape.webp") },
        at: NOW - 14 * 60_000,
        detail: "412 KB",
    },
    {
        id: "artifact:notes",
        title: "Migration notes for the attachments sidebar and its row grammar",
        kind: "Markdown",
        preview: { type: "icon", icon: "doc" },
        at: NOW - 50 * 60_000,
    },
    {
        id: "message:contract",
        title: "contract-2026.pdf",
        kind: "PDF",
        preview: { type: "icon", icon: "doc" },
        at: NOW - 3 * 3_600_000,
        detail: "1.2 MB",
    },
    {
        id: "artifact:revenue",
        title: "Revenue by month",
        kind: "Image",
        preview: { type: "picture", url: picture("feed-cover-revenue.webp") },
        at: NOW - 26 * 3_600_000,
    },
    {
        id: "media:demo",
        title: "demo-recording.webm",
        kind: "Video",
        preview: { type: "icon", icon: "play" },
        at: NOW - 3 * 86_400_000,
    },
    {
        id: "artifact:todo",
        title: "Release checklist",
        kind: "Todo list",
        preview: { type: "icon", icon: "tasks" },
    },
];

function SelectableFixture(props: { width: number; height: number }) {
    const [selected, setSelected] = useState("artifact:notes");
    return (
        <div style={{ display: "flex", width: props.width, height: props.height }}>
            <ChatAttachmentsPanel
                now={NOW}
                onClose={() => undefined}
                onRowOpen={setSelected}
                rows={rows}
                selectedId={selected}
                zone={ZONE}
            />
        </div>
    );
}

export function ChatAttachmentsPanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Everything a chat sent that opens again — artifacts, attached files and pictures, and what tool calls presented — in one flat list, newest first. Opened by a click on a Happy link in the chat, beside the side pane, with what was clicked selected. Its rows are the Activity tab's rows with a preview in their mark lane."
            title="ChatAttachmentsPanel"
        >
            <Specimen
                detail="280 px column (the width it takes beside a wide pane) · click a row to select it; the selected row wears the listing's selected fill"
                label="Populated"
                number="00"
                stage="surface"
            >
                <SelectableFixture height={460} width={280} />
            </Specimen>
            <Specimen
                detail="200 px, the narrowest it takes beside a pane; titles end in an ellipsis"
                label="Narrow"
                number="01"
                stage="surface"
            >
                <SelectableFixture height={360} width={200} />
            </Specimen>
            <Specimen detail="nothing sent yet" label="Empty" number="02" stage="surface">
                <div style={{ display: "flex", width: 280, height: 200 }}>
                    <ChatAttachmentsPanel
                        now={NOW}
                        onClose={() => undefined}
                        onRowOpen={() => undefined}
                        rows={[]}
                        zone={ZONE}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="beside a side pane: the pane keeps the rest of the width"
                label="Beside the side pane"
                number="03"
                stage="surface"
            >
                <div style={{ display: "flex", width: 760, height: 420 }}>
                    <ChatAttachmentsBeside
                        attachments={
                            <ChatAttachmentsPanel
                                now={NOW}
                                onClose={() => undefined}
                                onRowOpen={() => undefined}
                                rows={rows}
                                selectedId="artifact:launch"
                                zone={ZONE}
                            />
                        }
                    >
                        <EmptyState
                            description="The artifact opens here."
                            icon="package"
                            size="panel"
                            title="Launch plan"
                        />
                    </ChatAttachmentsBeside>
                </div>
            </Specimen>
            <Specimen
                detail="a 400 px side pane: the column still takes its own width, so a page under it is never covered"
                label="Beside a narrow pane"
                number="04"
                stage="surface"
            >
                <div style={{ display: "flex", width: 400, height: 360 }}>
                    <ChatAttachmentsBeside
                        attachments={
                            <ChatAttachmentsPanel
                                now={NOW}
                                onClose={() => undefined}
                                onRowOpen={() => undefined}
                                rows={rows}
                                selectedId="media:screenshot"
                                zone={ZONE}
                            />
                        }
                    >
                        <EmptyState
                            description="The artifact opens here."
                            icon="package"
                            size="panel"
                            title="Launch plan"
                        />
                    </ChatAttachmentsBeside>
                </div>
            </Specimen>
            <Specimen
                detail="beside a page a chat's link opened: the page takes the rest of the width, its bar tagged Local"
                label="Beside a page"
                number="05"
                stage="surface"
            >
                <div style={{ display: "flex", width: 900, height: 420 }}>
                    <ChatAttachmentsBeside
                        attachments={
                            <ChatAttachmentsPanel
                                now={NOW}
                                onClose={() => undefined}
                                onRowOpen={() => undefined}
                                rows={rows}
                                zone={ZONE}
                            />
                        }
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
                            renderContent={() => (
                                <EmptyState
                                    description="A real Chromium guest occupies this region in the desktop app."
                                    icon="globe"
                                    size="panel"
                                    title="github.com"
                                />
                            )}
                        />
                    </ChatAttachmentsBeside>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
