import { useState } from "react";
import { ChatAttachmentsList } from "../../src/ChatAttachmentsList";
import type { ChatAttachmentRow } from "../../src/ChatAttachmentsPanel";
import { HappyAgentActivityPanel } from "../../src/HappyAgentActivityPanel";
import { TabbedPane } from "../../src/TabbedPane";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-394";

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

/** The side pane's strip as a channel draws it: Activity pinned first, then what was opened. */
const STRIP = [
    { closable: false, pinned: true, icon: "feed", id: "activity", label: "Activity" },
    { closable: true, icon: "package", id: "artifact", label: "Launch plan", preview: true },
    { closable: true, icon: "globe", id: "page", label: "github.com" },
] as const;

function ActivityFixture(props: {
    width: number;
    height: number;
    rows: readonly ChatAttachmentRow[];
}) {
    const [selected, setSelected] = useState<string | undefined>("artifact:notes");
    return (
        <TabbedPane
            activeId="activity"
            closePresentation="overlay"
            onClose={() => undefined}
            onSelect={() => undefined}
            overflowFade
            size="medium"
            style={{ height: `${String(props.height)}px`, width: `${String(props.width)}px` }}
            tabSizing="content"
            tabs={[...STRIP]}
        >
            <HappyAgentActivityPanel
                backgroundProcesses={[]}
                leading={
                    props.rows.length === 0 ? undefined : (
                        <ChatAttachmentsList
                            now={NOW}
                            onRowOpen={setSelected}
                            rows={props.rows}
                            {...(selected === undefined ? {} : { selectedId: selected })}
                            zone={ZONE}
                        />
                    )
                }
                now={NOW}
                placement="panel"
                subagents={[]}
                tasks={[]}
            />
        </TabbedPane>
    );
}

export function ChatAttachmentsListPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Everything a channel among people sent that opens again — artifacts and attached files and pictures — in one flat list, newest first, leading its side pane's pinned Activity tab. Agent chats and tasks keep their own Activity. A click on a Happy link in the channel opens the item in a tab of its own and marks its row here without bringing Activity to the front. Its rows are Activity's rows with a preview in their mark lane."
            title="ChatAttachmentsList"
        >
            <Specimen
                detail="a channel's 360 px side pane, Activity in front · click a row to select it; the selected row wears the listing's selected fill"
                label="In Activity"
                number="00"
                stage="surface"
            >
                <ActivityFixture height={520} rows={rows} width={360} />
            </Specimen>
            <Specimen
                detail="280 px, the narrowest side pane; titles end in an ellipsis"
                label="Narrow"
                number="01"
                stage="surface"
            >
                <ActivityFixture height={420} rows={rows} width={280} />
            </Specimen>
            <Specimen
                detail="nothing sent yet: the list draws nothing, and Activity says nothing has happened"
                label="Empty"
                number="02"
                stage="surface"
            >
                <ActivityFixture height={200} rows={[]} width={360} />
            </Specimen>
        </ComponentPage>
    );
}
