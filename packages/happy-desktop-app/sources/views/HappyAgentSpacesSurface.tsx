import { useSyncExternalStore } from "react";
import type {
    HappyAgentSpaces,
    HappyAgentTeamRoster,
    HappyAgentChiefOfStaffRequest,
    HappyAgentSpaceViewerStore,
} from "happy-desktop-state";
import {
    HappyAgentSpaceFrame,
    HappyAgentSpacesPage,
    HappyAgentSpaceViewer,
} from "happy-desktop-ui";

interface SpacesProps {
    readonly spaces: HappyAgentSpaces;
    readonly spaceId?: string;
    readonly preview: boolean;
    readonly online: boolean;
    readonly time: (at: number) => string;
    readonly team: HappyAgentTeamRoster;
    readonly onSpaceOpen: (id: string, preview: boolean) => void;
    readonly onCatalogOpen: () => void;
    readonly onAsk: (request: HappyAgentChiefOfStaffRequest) => void;
}

export function HappyAgentSpacesSurface(props: SpacesProps) {
    if (!props.spaceId) return <SpaceCatalog {...props} />;
    return <SpaceViewer {...props} store={props.spaces.viewer(props.spaceId, props.preview)} />;
}

function SpaceCatalog(props: SpacesProps) {
    const store = props.spaces.catalog();
    const catalog = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentSpacesPage
            catalog={catalog}
            team={props.team}
            time={props.time}
            online={props.online}
            onQueryChange={store.queryUpdate}
            onFilterChange={store.filterUpdate}
            onOpen={props.onSpaceOpen}
            onMembershipChange={store.membershipUpdate}
            onLoadMore={store.spacesMore}
            onErrorDismiss={store.errorDismiss}
            onCreate={() => props.onAsk({ kind: "spaceCreate" })}
            onHelp={() =>
                props.onAsk({
                    kind: "spaceIssue",
                    message: catalog.error?.message ?? "Cannot open Spaces.",
                })
            }
        />
    );
}

function SpaceViewer(props: SpacesProps & { store: HappyAgentSpaceViewerStore }) {
    const { store } = props;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentSpaceViewer
            viewer={viewer}
            team={props.team}
            online={props.online}
            onOpen={props.onSpaceOpen}
            onCatalogOpen={props.onCatalogOpen}
            onMembershipChange={store.membershipUpdate}
            onDialogOpen={store.dialogOpen}
            onDialogClose={store.dialogClose}
            onDialogSubmit={() => {
                void store.dialogSubmit().then((target) => {
                    if (target === "catalog") props.onCatalogOpen();
                    else if (target) props.onSpaceOpen(target.spaceId, target.preview);
                });
            }}
            onSharingAudienceChange={store.sharingAudienceUpdate}
            onSharingQueryChange={store.sharingQueryUpdate}
            onSharingUserToggle={store.sharingUserToggle}
            onForkTitleChange={store.forkTitleUpdate}
            onMemoryPromptChange={store.memoryPromptUpdate}
            onMemoryAccessChange={store.memoryAccessUpdate}
            onErrorDismiss={store.errorDismiss}
            onHelp={() =>
                props.onAsk({
                    kind: "spaceIssue",
                    spaceId: props.spaceId,
                    message: viewer.error?.message ?? "Cannot open this Space.",
                })
            }
        >
            {viewer.page && (
                <HappyAgentSpaceFrame
                    key={`${props.spaceId}:${props.preview}:${viewer.page.number}`}
                    title={viewer.page.title}
                    files={viewer.page.files}
                    request={store.appRequest}
                />
            )}
        </HappyAgentSpaceViewer>
    );
}
