import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import type {
    HappyAgentSpace,
    HappyAgentTeamRoster,
    SpaceCatalogSnapshot,
    SpaceFilter,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ShareButton } from "../../shareMenu";
import { EmptyState } from "../../EmptyState";
import { EntityEditMenu } from "../../EntityEdit";
import type { EntityIconTile } from "../../EntityIconImage";
import { SegmentedControl } from "../../SegmentedControl";
import { SearchField } from "../../TitleBar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";

export interface HappyAgentSpacesPageProps {
    readonly onLibraryOpen: () => void;
    readonly onManage: (id: string, preview: boolean) => void;
    readonly catalog: SpaceCatalogSnapshot;
    readonly team: HappyAgentTeamRoster;
    readonly time: (value: number) => string;
    readonly online: boolean;
    readonly onQueryChange: (query: string) => void;
    readonly onFilterChange: (filter: SpaceFilter) => void;
    readonly onLoadMore: () => void;
    readonly onOpen: (id: string, preview: boolean) => void;
    readonly onMembershipChange: (id: string, joined: boolean) => void;
    readonly onErrorDismiss: () => void;
    readonly onCreate?: () => void;
    readonly onHelp?: () => void;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
    /**
     * Opens the Share sheet for a Space, saying whether the reader may also
     * share it into people's recents (`canShare`). Absent, no row offers it.
     */
    readonly onShare?: (id: string, title: string) => void;
    /** The picture or icon a Space wears; absent, or for one with none, it wears the Space glyph. */
    readonly faceOf?: (
        space: HappyAgentSpace,
    ) => { readonly imageUrl: string; readonly imageTile?: EntityIconTile } | undefined;
}

const ROW_HEIGHT = 60;

function visibility(space: HappyAgentSpace): string | undefined {
    const audience = space.sharing;
    if (!audience) return undefined;
    const words = t().content.spaces;
    if (audience.kind === "server") return words.everyone;
    const count = audience.userIds.filter((id) => id !== space.ownerUserId).length;
    if (!count) return words.private;
    return words.people({ count });
}

/** Published apps and private drafts use the same column and row rhythm as the Artifacts list. */
export function HappyAgentSpacesPage(props: HappyAgentSpacesPageProps) {
    const { catalog, team } = props;
    const members = new Map(team.members.map((member) => [member.id, member.name]));
    const viewport = useRef<HTMLDivElement | null>(null);
    // TanStack owns the mutable scroll range and measurements, as it does in VaultItemList.
    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: catalog.spaces.length,
        estimateSize: () => ROW_HEIGHT,
        getItemKey: (index) => catalog.spaces[index]!.id,
        getScrollElement: () => viewport.current,
        initialRect: { width: 0, height: 600 },
        overscan: 8,
        useFlushSync: false,
    });
    const rows = virtualizer.getVirtualItems();
    const count = catalog.spaces.length;
    const found = catalog.query.trim() !== "";
    const error = catalog.actionError ?? catalog.error;
    const words = t().content.spaces;
    return (
        <div className="happy-agent-artifacts happy-spaces" data-happy-desktop-ui="spaces-page">
            <ArtifactHeader
                className="happy-agent-artifacts__header"
                title={t().content.artifacts.title}
                collection={{ value: "spaces", onSwitch: props.onLibraryOpen }}
                subtitle={
                    catalog.loading
                        ? t().common.state.loading
                        : catalog.hasMore
                          ? words.countMore({ count })
                          : words.count({ count })
                }
                trailing={
                    props.onCreate && (
                        <Button size="small" icon="plus" variant="ghost" onClick={props.onCreate}>
                            {words.newSpace}
                        </Button>
                    )
                }
            />
            <div className="happy-agent-artifacts__filters happy-spaces__filters">
                <SegmentedControl
                    size="small"
                    aria-label={words.filter}
                    value={catalog.filter}
                    segments={[
                        { value: "all", label: words.all },
                        { value: "joined", label: words.joined },
                        { value: "available", label: words.discover },
                    ]}
                    onChange={(value) => {
                        if (value === "all" || value === "joined" || value === "available")
                            props.onFilterChange(value);
                    }}
                />
                <div className="happy-spaces__search">
                    <SearchField
                        value={catalog.query}
                        onChange={props.onQueryChange}
                        placeholder={words.search}
                        shortcutHint={false}
                    />
                </div>
            </div>
            {!props.online || error ? (
                <div className="happy-agent-artifacts__filters">
                    <Banner
                        title={!props.online ? words.offline : words.updateFailed}
                        tone={props.online ? "danger" : "warning"}
                        onDismiss={catalog.actionError ? props.onErrorDismiss : undefined}
                    >
                        {props.online ? error?.message : words.reconnect}
                    </Banner>
                </div>
            ) : null}
            <div
                ref={viewport}
                className="happy-spaces__scroll"
                data-happy-desktop-ui="spaces-scroll"
            >
                <div className="happy-agent-artifacts__content">
                    {count ? (
                        <div
                            className="happy-spaces__list"
                            style={{ height: virtualizer.getTotalSize() }}
                        >
                            <div
                                className="happy-spaces__range"
                                style={{ transform: `translateY(${rows[0]?.start ?? 0}px)` }}
                            >
                                {rows.map((row) => {
                                    const space = catalog.spaces[row.index]!;
                                    const owner =
                                        space.ownerUserId === team.viewerId
                                            ? words.you
                                            : members.get(space.ownerUserId);
                                    const preview = space.publishedVersion === null;
                                    const face = props.faceOf?.(space);
                                    const facts = [
                                        owner,
                                        visibility(space),
                                        props.time(space.updatedAt),
                                    ]
                                        .filter(Boolean)
                                        .join(" · ");
                                    return (
                                        <EntityEditMenu
                                            key={space.id}
                                            subject={{ kind: "space", space }}
                                        >
                                            {(onContextMenu) => (
                                                <div
                                                    className="happy-spaces__row"
                                                    data-happy-desktop-ui="space-row"
                                                    onContextMenu={onContextMenu}
                                                    style={{ height: row.size }}
                                                >
                                                    <button
                                                        className="happy-agent-artifact-row"
                                                        type="button"
                                                        onClick={() =>
                                                            props.onOpen(space.id, preview)
                                                        }
                                                        aria-label={
                                                            preview
                                                                ? words.previewNamed({
                                                                      title: space.title,
                                                                  })
                                                                : words.openNamed({
                                                                      title: space.title,
                                                                  })
                                                        }
                                                    >
                                                        <Avatar
                                                            initials=""
                                                            size="md"
                                                            type="agent"
                                                            {...(face ?? {
                                                                icon: "space",
                                                                tint: "indigo",
                                                            })}
                                                        />
                                                        <span className="happy-agent-artifact-row__text">
                                                            <span className="happy-agent-artifact-row__headline">
                                                                <span
                                                                    className="happy-agent-artifact-row__title"
                                                                    title={space.title}
                                                                >
                                                                    {space.title}
                                                                </span>
                                                                {space.draftVersion !== null &&
                                                                    space.sharing && (
                                                                        <Badge
                                                                            variant="neutral"
                                                                            label={
                                                                                preview
                                                                                    ? words.draft
                                                                                    : words.draftAvailable
                                                                            }
                                                                        />
                                                                    )}
                                                            </span>
                                                            <span className="happy-agent-artifact-row__meta">
                                                                <span
                                                                    className="happy-agent-artifact-row__meta-part"
                                                                    title={facts}
                                                                >
                                                                    {facts}
                                                                </span>
                                                            </span>
                                                        </span>
                                                        <span className="happy-agent-artifact-row__version">
                                                            {words.versionShort({
                                                                version: String(
                                                                    space.publishedVersion ??
                                                                        space.draftVersion ??
                                                                        "",
                                                                ),
                                                            })}
                                                        </span>
                                                    </button>
                                                    {space.joined !== undefined && (
                                                        <Button
                                                            size="small"
                                                            width={84}
                                                            icon={space.joined ? "check" : "plus"}
                                                            variant={
                                                                space.joined ? "ghost" : "secondary"
                                                            }
                                                            disabled={!props.online}
                                                            aria-label={
                                                                space.joined
                                                                    ? words.leaveNamed({
                                                                          title: space.title,
                                                                      })
                                                                    : words.joinNamed({
                                                                          title: space.title,
                                                                      })
                                                            }
                                                            title={
                                                                space.joined
                                                                    ? words.leaveSpace
                                                                    : words.joinSpace
                                                            }
                                                            loading={catalog.changing.has(space.id)}
                                                            onClick={() =>
                                                                props.onMembershipChange(
                                                                    space.id,
                                                                    !space.joined,
                                                                )
                                                            }
                                                        >
                                                            {space.joined
                                                                ? words.joined
                                                                : words.join}
                                                        </Button>
                                                    )}
                                                    {props.onShare && (
                                                        <ShareButton
                                                            onClick={() =>
                                                                props.onShare?.(
                                                                    space.id,
                                                                    space.title,
                                                                )
                                                            }
                                                        />
                                                    )}
                                                    <Button
                                                        size="small"
                                                        variant="ghost"
                                                        icon="more"
                                                        iconOnly
                                                        aria-label={words.manageNamed({
                                                            title: space.title,
                                                        })}
                                                        title={words.spaceOptions}
                                                        onClick={() =>
                                                            props.onManage(space.id, preview)
                                                        }
                                                    />
                                                </div>
                                            )}
                                        </EntityEditMenu>
                                    );
                                })}
                            </div>
                        </div>
                    ) : !catalog.loading ? (
                        <EmptyState
                            icon={error ? "alert" : "space"}
                            title={
                                error
                                    ? words.unavailable
                                    : found
                                      ? words.noMatching
                                      : catalog.filter === "joined"
                                        ? words.noJoined
                                        : catalog.filter === "available"
                                          ? words.allJoined
                                          : words.noneYet
                            }
                            description={
                                error
                                    ? undefined
                                    : found
                                      ? words.tryAnother
                                      : catalog.filter === "all"
                                        ? words.askAgent
                                        : undefined
                            }
                            action={
                                error
                                    ? props.onHelp && {
                                          label: words.askChiefOfStaff({
                                              chief:
                                                  props.chiefOfStaffName ?? t().common.chiefOfStaff,
                                          }),
                                          onClick: props.onHelp,
                                      }
                                    : catalog.filter !== "all"
                                      ? {
                                            label: words.showAll,
                                            onClick: () => props.onFilterChange("all"),
                                        }
                                      : undefined
                            }
                        />
                    ) : null}
                    {catalog.hasMore && (
                        <Button
                            size="small"
                            variant="ghost"
                            onClick={props.onLoadMore}
                            loading={catalog.loadingMore}
                            disabled={!props.online}
                        >
                            {t().common.action.showMore}
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
