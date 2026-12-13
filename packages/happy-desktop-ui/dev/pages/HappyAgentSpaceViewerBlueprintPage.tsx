import type { SpaceDialog } from "happy-desktop-state";
import {
    HappyAgentSpaceViewer,
    SpaceManagementDialog,
    type HappyAgentSpaceViewerProps,
} from "../../src/pages/spaces/HappyAgentSpaceViewer";
import { ComponentPage, Specimen } from "../kit";
import { spaceCatalog, team } from "./spaceFixtures";

export const componentNumber = "P-068";
const noop = () => undefined;
const space = spaceCatalog.spaces[3]!;
const props: HappyAgentSpaceViewerProps = {
    team,
    online: true,
    viewer: {
        space,
        preview: true,
        loading: false,
        page: { title: space.title, number: 4, files: new Map() },
        memory: {
            phase: "ready",
            grant: null,
            canWrite: false,
            requested: true,
            prompt: true,
            saving: false,
        },
    },
    onOpen: noop,
    onCatalogOpen: noop,
    onMembershipChange: noop,
    onDialogOpen: noop,
    onDialogClose: noop,
    onDialogSubmit: noop,
    onSharingAudienceChange: noop,
    onSharingUserToggle: noop,
    onSharingQueryChange: noop,
    onForkTitleChange: noop,
    onMemoryPromptChange: noop,
    onMemoryAccessChange: noop,
    onErrorDismiss: noop,
    onHelp: noop,
};
const dialogs: SpaceDialog[] = [
    { kind: "share", space, audience: "users", userIds: ["mina", "ella"], query: "" },
    { kind: "share", space, audience: "server", userIds: [], query: "" },
    { kind: "fork", space, title: "", version: 3 },
    { kind: "publish", space },
    { kind: "discard", space },
    { kind: "delete", space },
];
export function HappyAgentSpaceViewerBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Space viewer"
            summary="The running app occupies the whole lane. Permission prompts and management controls stay in Happy."
        >
            <Specimen
                number="01"
                label="Preview and memory consent"
                detail="820 × 320 px · draft v4"
                stage="surface"
            >
                <div style={{ display: "flex", width: 820, height: 320 }}>
                    <HappyAgentSpaceViewer {...props} />
                </div>
            </Specimen>
            <Specimen number="02" label="No longer published" detail="600 × 320 px" stage="surface">
                <div style={{ display: "flex", width: 600, height: 320 }}>
                    <HappyAgentSpaceViewer
                        {...props}
                        viewer={{
                            preview: false,
                            loading: false,
                            memory: { phase: "none" },
                            space: spaceCatalog.spaces[5],
                        }}
                    />
                </div>
            </Specimen>
            {dialogs.map((dialog, index) => (
                <Specimen
                    key={dialog.kind === "share" ? dialog.audience : dialog.kind}
                    number={String(index + 3).padStart(2, "0")}
                    label={dialog.kind}
                    detail="360 px confirmation · 480 px form"
                    stage="surface"
                >
                    <SpaceManagementDialog {...props} dialog={dialog} />
                </Specimen>
            ))}
        </ComponentPage>
    );
}
