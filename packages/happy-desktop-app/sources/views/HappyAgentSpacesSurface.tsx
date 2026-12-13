import { useSyncExternalStore } from "react";
import type {
    HappyAgentSpaces,
    HappyAgentTeamRoster,
    HappyAgentChiefOfStaffRequest,
    HappyAgentSpaceViewerStore,
    SpaceNavigation,
} from "happy-desktop-state";
import {
    HappyAgentSpaceFrame,
    type SidebarSection,
    HappyAgentSpacesPage,
    HappyAgentSpaceViewer,
    SpaceManagement,
} from "happy-desktop-ui";

export function spaceRowId(id: string): string {
    return `space:${id}`;
}

/** An empty list contributes neither a heading nor spacing to the sidebar. */
export function openedSpaceSections(navigation: SpaceNavigation): SidebarSection[] {
    if (!navigation.opened.length) return [];
    return [
        {
            id: "opened-spaces",
            label: "Spaces",
            acceptsDrops: false,
            items: navigation.opened.map(({ spaceId }) => {
                const label = navigation.titles.get(spaceId) || "Space";
                return {
                    id: spaceRowId(spaceId),
                    label,
                    kind: "project",
                    icon: "space",
                    tint: "indigo",
                    reorderable: false,
                    action: {
                        icon: "close",
                        label: `Remove ${label} from sidebar`,
                        reveal: "hover",
                    },
                };
            }),
        },
    ];
}

export interface SpacesProps {
    readonly spaces: HappyAgentSpaces;
    /** The server's public address on Desktop. Cloud web serves the viewer on its own origin. */
    readonly serverUrl?: string;
    readonly spaceId?: string;
    readonly preview: boolean;
    readonly online: boolean;
    readonly time: (at: number) => string;
    readonly team: HappyAgentTeamRoster;
    readonly onSpaceOpen: (id: string, preview: boolean) => void;
    readonly onCatalogOpen: () => void;
    readonly onLibraryOpen: () => void;
    readonly onBack: () => void;
    readonly desktop?: boolean;
    readonly trafficLights?: boolean;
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
        <>
            <HappyAgentSpacesPage
                catalog={catalog}
                onManage={store.managementOpen}
                onLibraryOpen={props.onLibraryOpen}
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
            {catalog.management && (
                <Management
                    {...props}
                    {...catalog.management}
                    store={props.spaces.viewer(
                        catalog.management.spaceId,
                        catalog.management.preview,
                        true,
                    )}
                    onClose={store.managementClose}
                    onScopeChange={(preview) =>
                        store.managementOpen(catalog.management!.spaceId, preview)
                    }
                />
            )}
        </>
    );
}

function Management(
    props: SpacesProps & {
        store: HappyAgentSpaceViewerStore;
        onClose: () => void;
        onScopeChange: (preview: boolean) => void;
    },
) {
    const { store } = props;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <SpaceManagement
            viewer={viewer}
            team={props.team}
            online={props.online}
            onClose={props.onClose}
            onScopeChange={props.onScopeChange}
            onOpen={(id, preview) => {
                props.onClose();
                props.onSpaceOpen(id, preview);
            }}
            onDialogOpen={store.dialogOpen}
            onDialogClose={store.dialogClose}
            onDialogSubmit={() => {
                void store.dialogSubmit().then((target) => {
                    if (!target) return;
                    props.onClose();
                    if (target !== "catalog") props.onSpaceOpen(target.spaceId, target.preview);
                });
            }}
            onSharingAudienceChange={store.sharingAudienceUpdate}
            onSharingQueryChange={store.sharingQueryUpdate}
            onSharingUserToggle={store.sharingUserToggle}
            onForkTitleChange={store.forkTitleUpdate}
            onMemoryPromptChange={store.memoryPromptUpdate}
            onMemoryAccessChange={store.memoryAccessUpdate}
            onErrorDismiss={store.errorDismiss}
        />
    );
}

function SpaceViewer(props: SpacesProps & { store: HappyAgentSpaceViewerStore }) {
    const { store } = props;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentSpaceViewer
            viewer={viewer}
            desktop={props.desktop}
            trafficLights={props.trafficLights}
            onBack={props.onBack}
        >
            {viewer.page && (
                <HappyAgentSpaceFrame
                    key={`${props.serverUrl}:${props.spaceId}:${props.preview}:${viewer.page.number}`}
                    serverUrl={props.serverUrl}
                    title={viewer.page.title}
                    files={viewer.page.files}
                    request={store.appRequest}
                />
            )}
        </HappyAgentSpaceViewer>
    );
}
