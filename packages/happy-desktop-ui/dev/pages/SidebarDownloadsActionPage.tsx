import { useState } from "react";
import type { FileDownloadId, FileDownloadSnapshot } from "happy-desktop-state";
import { Sidebar } from "../../src/Sidebar";
import { SidebarDownloadsAction } from "../../src/SidebarDownloadsAction";
import { SidebarFooter } from "../../src/SidebarFooter";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-401";
const noop = () => undefined;
const id = (value: string) => value as FileDownloadId;
const MB = 1024 * 1024;

const downloads: readonly FileDownloadSnapshot[] = [
    {
        id: id("1"),
        name: "screen-recording-2026-12-14.mov",
        received: 148 * MB,
        status: "downloading",
        total: 412 * MB,
    },
    {
        id: id("2"),
        name: "build-artifacts.tar.gz",
        received: 23 * MB,
        status: "downloading",
    },
    {
        id: id("3"),
        message: "The computer went offline. Please try again.",
        name: "dataset.parquet",
        received: 61 * MB,
        status: "failed",
        total: 180 * MB,
    },
    {
        id: id("4"),
        name: "release-notes.pdf",
        received: 3 * MB,
        status: "saved",
        total: 3 * MB,
    },
];

function DownloadsSidebar(props: {
    defaultOpen?: boolean;
    downloads: readonly FileDownloadSnapshot[];
    onCancel?: (id: FileDownloadId) => void;
    onDismiss?: (id: FileDownloadId) => void;
    onFinishedClear?: () => void;
    title: string;
}) {
    return (
        <Sidebar
            title={props.title}
            activeItemId=""
            sections={[]}
            footer={
                <SidebarFooter
                    actions={
                        <SidebarDownloadsAction
                            defaultOpen={props.defaultOpen}
                            downloads={props.downloads}
                            onCancel={props.onCancel ?? noop}
                            onDismiss={props.onDismiss ?? noop}
                            onFinishedClear={props.onFinishedClear ?? noop}
                            onRetry={noop}
                        />
                    }
                    onSettingsOpen={noop}
                    theme={{ mode: "light", appearance: "light", onModeSelect: noop }}
                />
            }
            onItemSelect={noop}
            style={{ height: "100%", width: "100%" }}
        />
    );
}

function OpenFixture() {
    const [shown, setShown] = useState(downloads);
    return (
        <div style={{ display: "flex", flexDirection: "column", width: 288, height: 440 }}>
            <DownloadsSidebar
                defaultOpen
                downloads={shown}
                onCancel={(cancelled) =>
                    setShown((current) => current.filter((download) => download.id !== cancelled))
                }
                onDismiss={(dismissed) =>
                    setShown((current) => current.filter((download) => download.id !== dismissed))
                }
                onFinishedClear={() =>
                    setShown((current) =>
                        current.filter((download) => download.status === "downloading"),
                    )
                }
                title="Open"
            />
        </div>
    );
}

export function SidebarDownloadsActionPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Sidebar downloads action"
            summary="The footer mark for files being saved that took long enough to show. It carries the combined share while they arrive, a check once they are done, and turns red on a failure; opened, it lists each download with its progress, Cancel, and Try again for a failed one."
        >
            <Specimen
                label="Open"
                detail="One measured download, one of unknown size, one failed, one saved. Cancel and Remove take a row away; Clear puts every finished row away."
                number="01"
                stage="surface"
            >
                <OpenFixture />
            </Specimen>
            <Specimen
                label="Marks"
                detail="Downloading with a known share, downloading with an unknown size, failed, all saved, and nothing to show."
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                    {[
                        { name: "share", downloads: [downloads[0]!] },
                        { name: "unknown", downloads: [downloads[1]!] },
                        { name: "failed", downloads: [downloads[2]!, downloads[3]!] },
                        { name: "saved", downloads: [downloads[3]!] },
                        { name: "empty", downloads: [] },
                    ].map((fixture) => (
                        <div
                            key={fixture.name}
                            data-screen={`downloads-${fixture.name}`}
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                width: 288,
                                height: 120,
                            }}
                        >
                            <DownloadsSidebar downloads={fixture.downloads} title={fixture.name} />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
