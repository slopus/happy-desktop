import { useState } from "react";
import {
    HappyAgentFilesListPage,
    HappyAgentFilesPage,
    type HappyAgentFilesPageMain,
    type HappyAgentFilesVaultView,
} from "../../src/pages/files/HappyAgentFilesPage";
import type { HappyAgentSurfaceView } from "../../src/pages/surfaces/surfacePresentation";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { VaultBlueprintLive } from "./HappyAgentVaultBlueprintPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-071";

const MEMBERS = [
    { key: "u1", name: "Steve Korshakov" },
    { key: "u2", name: "Ada Park" },
    { key: "u3", name: "Grace Lin" },
];

/** A vault's picture drawn inline, with a ThumbHash of a warm sky, so nothing is fetched. */
function picture(sky: string, hill: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="${sky}"/><path d="M0 44 Q16 30 32 40 T64 36 V64 H0 Z" fill="${hill}"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Every vault the reader can see, by name, as the store lists them. */
const VAULTS: readonly HappyAgentFilesVaultView[] = [
    {
        id: "brand",
        name: "Brand assets",
        image: {
            url: picture("#f4b8a0", "#7a4f8c"),
            thumbhash: "HAgGXxBVauaQSKZWmNmKFmhmhjAoCYMC",
        },
        contents: { status: "ready", files: 214, folders: 18, size: 1_830_000_000 },
        defaultVault: false,
    },
    {
        id: "files",
        name: "Files",
        contents: { status: "ready", files: 12, folders: 3, size: 4_210_000 },
        defaultVault: true,
    },
    {
        id: "launch",
        name: "Launch week — press kit, recordings and every draft",
        contents: { status: "ready", files: 0, folders: 0, size: 0 },
        defaultVault: false,
    },
    {
        id: "research",
        name: "Research",
        contents: { status: "loading" },
        defaultVault: false,
    },
    {
        id: "studio",
        name: "Studio",
        contents: { status: "ready", files: 86, folders: 9, size: 312_400_000 },
        defaultVault: false,
    },
];

function surfaceOf(vault: HappyAgentFilesVaultView): HappyAgentSurfaceView {
    return {
        name: vault.name,
        ...(vault.image ? { image: vault.image } : {}),
        type: { kind: "vault" },
        creator: { name: "Steve Korshakov" },
        members: MEMBERS,
    };
}

/** The page in a frame that holds its dialogs' fixed overlay, so each specimen keeps its own. */
const FRAME = {
    display: "flex",
    height: "100%",
    position: "relative",
    transform: "translateZ(0)",
    width: "100%",
} as const;

/** Files with its column live: picking a vault shows it, and its folders open in place. */
function LiveFiles() {
    const [selectedId, setSelectedId] = useState("studio");
    const vault = VAULTS.find((entry) => entry.id === selectedId) ?? VAULTS[0]!;
    return (
        <div style={FRAME}>
            <HappyAgentFilesPage
                main={{
                    kind: "vault",
                    page: (
                        <VaultBlueprintLive
                            contents={
                                vault.contents.status === "loading"
                                    ? "loading"
                                    : vault.id === "launch"
                                      ? "empty"
                                      : "studio"
                            }
                            key={vault.id}
                            surface={surfaceOf(vault)}
                        />
                    ),
                }}
                onVaultSelect={setSelectedId}
                selectedId={selectedId}
                vaults={VAULTS}
            />
        </div>
    );
}

/** Files in one state, the column as given and the main lane saying where things stand. */
function StillFiles(props: {
    vaults: readonly HappyAgentFilesVaultView[];
    main: HappyAgentFilesPageMain;
    selectedId?: string;
    stale?: boolean;
}) {
    return (
        <div style={FRAME}>
            <HappyAgentFilesPage
                main={props.main}
                onVaultSelect={() => undefined}
                {...(props.selectedId === undefined ? {} : { selectedId: props.selectedId })}
                {...(props.stale ? { stale: true } : {})}
                vaults={props.vaults}
            />
        </div>
    );
}

const WINDOW = { width: 1100, height: 760 };
const NARROW = { width: 640, height: 600 };

export function HappyAgentFilesBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Files: every vault the reader can see in a column, each with how many files it holds and how much they weigh, beside the chosen vault's own page, where its folders and files are browsed, previewed, and sent in."
            title="HappyAgentFiles"
        >
            <FullScreenSpecimen
                detail="Five vaults by name: one with its own picture, the default one, an empty one, one still being read, and Studio, chosen. Picking a vault and going into its folders is live here."
                label="Vaults"
                number="01"
                screen="01-files-1100x760"
                window={WINDOW}
            >
                <LiveFiles />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The catalog has not answered yet: the column holds its header and nothing else, and the lane says Files is opening."
                label="Loading"
                number="02"
                screen="02-loading-1100x760"
                window={WINDOW}
            >
                <StillFiles main={{ kind: "loading" }} vaults={[]} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The reader can see no vault yet."
                label="No vaults"
                number="03"
                screen="03-none-1100x760"
                window={WINDOW}
            >
                <StillFiles main={{ kind: "none" }} vaults={[]} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="An older Happy Agent keeps no vaults at all."
                label="Unsupported"
                number="04"
                screen="04-unsupported-1100x760"
                window={WINDOW}
            >
                <StillFiles main={{ kind: "unsupported" }} vaults={[]} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The address names a vault the reader can no longer see, and the list's last read failed: what it held stays listed under a quiet note."
                label="Missing and out of date"
                number="05"
                screen="05-missing-1100x760"
                window={WINDOW}
            >
                <StillFiles main={{ kind: "missing" }} stale vaults={VAULTS} />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A page too narrow for both folds the column to the vaults' tiles; each row's name is its tooltip."
                label="Narrow"
                number="06"
                screen="06-narrow-640x600"
                window={NARROW}
            >
                <StillFiles
                    main={{
                        kind: "vault",
                        page: <VaultBlueprintLive surface={surfaceOf(VAULTS[4]!)} />,
                    }}
                    selectedId="studio"
                    vaults={VAULTS}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="On Happy Cloud each vault is a tab of its own: Files is the list alone, on the reading column, and none is open in it."
                label="The list alone"
                number="07"
                screen="07-list-1100x760"
                window={WINDOW}
            >
                <div style={FRAME}>
                    <HappyAgentFilesListPage
                        empty="none"
                        onVaultSelect={() => undefined}
                        vaults={VAULTS}
                    />
                </div>
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The list alone in a narrow page keeps its names, and says when its last read failed."
                label="The list alone, narrow and out of date"
                number="08"
                screen="08-list-narrow-640x600"
                window={NARROW}
            >
                <div style={FRAME}>
                    <HappyAgentFilesListPage
                        empty="none"
                        onVaultSelect={() => undefined}
                        stale
                        vaults={VAULTS}
                    />
                </div>
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="The list alone for a reader who can see no vault yet."
                label="The list alone, no vaults"
                number="09"
                screen="09-list-none-1100x760"
                window={WINDOW}
            >
                <div style={FRAME}>
                    <HappyAgentFilesListPage
                        empty="none"
                        onVaultSelect={() => undefined}
                        vaults={[]}
                    />
                </div>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
