import { appShareAct } from "../sharesContext";
import { t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import {
    happyAgentShareSpaceTarget,
    type HappyAgentSharesStore,
    type HappyAgentViewers,
    type HappyAgentSpaces,
    type HappyAgentTeamRoster,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentSpaceViewerStore,
    type SpaceNavigation,
} from "happy-desktop-state";
import {
    Button,
    CopyButton,
    Icon,
    HappyAgentSpaceFrame,
    type SidebarSection,
    HappyAgentSpacesPage,
    HappyAgentSpaceViewer,
    SpaceManagement,
    ShareMenuButton,
    type ShareAction,
} from "happy-desktop-ui";
import { HappyAgentViewersSlot } from "./HappyAgentViewersSlot";

export function spaceRowId(id: string): string {
    return `space:${id}`;
}

/** An empty list contributes neither a heading nor spacing to the sidebar. */
export function openedSpaceSections(navigation: SpaceNavigation): SidebarSection[] {
    if (!navigation.opened.length) return [];
    return [
        {
            id: "opened-spaces",
            label: t().app.spaces.spaces,
            acceptsDrops: false,
            items: navigation.opened.map(({ spaceId }) => {
                const label = navigation.titles.get(spaceId) || t().app.spaces.space;
                const imageUrl = navigation.avatars.get(spaceId);
                const imageIconColor = navigation.icons.get(spaceId)?.color;
                return {
                    id: spaceRowId(spaceId),
                    label,
                    kind: "project",
                    ...(imageUrl
                        ? { imageUrl, ...(imageIconColor ? { imageIconColor } : {}) }
                        : { icon: "space", tint: "indigo" }),
                    reorderable: false,
                    action: {
                        icon: "close",
                        label: t().app.spaces.remove({ name: label }),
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
    readonly onAsk: (request: HappyAgentChiefOfStaffRequest) => void;
    /** What the server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string | undefined;
    /** Sharing with people on the server, whose dialog the window draws; absent without `capabilities.shares`. */
    readonly shares?: HappyAgentSharesStore;
    /** Who else views what this window views; a Space on screen is one of those. */
    readonly viewers?: HappyAgentViewers;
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
                {...(props.chiefOfStaffName === undefined
                    ? {}
                    : { chiefOfStaffName: props.chiefOfStaffName })}
                {...(props.shares
                    ? {
                          onShare: (id: string, title: string, action: ShareAction) => {
                              if (props.shares)
                                  appShareAct(
                                      props.shares,
                                      happyAgentShareSpaceTarget(id, title),
                                      action,
                                  );
                          },
                      }
                    : {})}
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
            {...(props.shares && viewer.space
                ? {
                      onShare: (action: ShareAction) => {
                          const space = viewer.space;
                          if (!space || !props.shares) return;
                          // Send to… opens over the window, so the Space's dialog gives way.
                          if (action === "send") props.onClose();
                          appShareAct(
                              props.shares,
                              happyAgentShareSpaceTarget(space.id, space.title),
                              action,
                          );
                      },
                  }
                : {})}
        />
    );
}

function SpaceViewer(props: SpacesProps & { store: HappyAgentSpaceViewerStore }) {
    const { store } = props;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    const navigation = useSyncExternalStore(
        props.spaces.subscribe,
        props.spaces.get,
        props.spaces.get,
    );
    const space = viewer.space;
    const shares = props.shares;
    const link = space
        ? `happy://spaces/${space.id}${props.preview ? "?preview=true" : ""}`
        : undefined;
    return (
        <HappyAgentSpaceViewer
            imageUrl={space ? navigation.avatars.get(space.id) : undefined}
            imageIconColor={space ? navigation.icons.get(space.id)?.color : undefined}
            viewer={viewer}
            trailing={
                <>
                    {/* Being on screen is what says the reader views it, and marks a share of it seen. */}
                    {props.spaceId ? (
                        <HappyAgentViewersSlot
                            compact
                            target={{ type: "space", id: props.spaceId }}
                            viewers={props.viewers}
                        />
                    ) : null}
                    {link && !(shares && space) ? (
                        <CopyButton
                            glyph={(copied) => <Icon name={copied ? "check" : "link"} size={14} />}
                            label={t().app.spaces.copyLink}
                            text={link}
                        />
                    ) : null}
                    {shares && space ? (
                        <ShareMenuButton
                            onSelect={(action) =>
                                appShareAct(
                                    shares,
                                    happyAgentShareSpaceTarget(space.id, space.title),
                                    action,
                                )
                            }
                            text
                        />
                    ) : null}
                </>
            }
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
