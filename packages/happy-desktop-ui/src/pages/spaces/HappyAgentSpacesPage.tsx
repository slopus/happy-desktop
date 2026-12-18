import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import type {
    HappyAgentSpace,
    HappyAgentTeamRoster,
    SpaceCatalogSnapshot,
    SpaceFilter,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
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
    /**
     * Opens the Share dialog for a Space the reader may share. Absent, no row
     * offers it.
     */
    readonly onShare?: (id: string, title: string) => void;
}

const ROW_HEIGHT = 60;

function visibility(space: HappyAgentSpace): string | undefined {
    const audience = space.sharing;
    if (!audience) return undefined;
    if (audience.kind === "server") return "Everyone";
    const count = audience.userIds.filter((id) => id !== space.ownerUserId).length;
    if (!count) return "Private";
    return `${count} ${count === 1 ? "person" : "people"}`;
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
    return (
        <div className="happy-agent-artifacts happy-spaces" data-happy-desktop-ui="spaces-page">
            <ArtifactHeader
                className="happy-agent-artifacts__header"
                title="Artifacts"
                collection={{ value: "spaces", onSwitch: props.onLibraryOpen }}
                subtitle={
                    catalog.loading
                        ? "Loading…"
                        : `${count}${catalog.hasMore ? "+" : ""} ${count === 1 && !catalog.hasMore ? "space" : "spaces"}`
                }
                trailing={
                    props.onCreate && (
                        <Button size="small" icon="plus" variant="ghost" onClick={props.onCreate}>
                            New Space
                        </Button>
                    )
                }
            />
            <div className="happy-agent-artifacts__filters happy-spaces__filters">
                <SegmentedControl
                    size="small"
                    aria-label="Spaces to show"
                    value={catalog.filter}
                    segments={[
                        { value: "all", label: "All" },
                        { value: "joined", label: "Joined" },
                        { value: "available", label: "Discover" },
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
                        placeholder="Search Spaces"
                        shortcutHint={false}
                    />
                </div>
            </div>
            {!props.online || error ? (
                <div className="happy-agent-artifacts__filters">
                    <Banner
                        title={!props.online ? "You’re offline" : "Couldn’t update Spaces"}
                        tone={props.online ? "danger" : "warning"}
                        onDismiss={catalog.actionError ? props.onErrorDismiss : undefined}
                    >
                        {props.online
                            ? error?.message
                            : "You can join or leave a Space when you reconnect."}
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
                                            ? "You"
                                            : members.get(space.ownerUserId);
                                    const preview = space.publishedVersion === null;
                                    const facts = [
                                        owner,
                                        visibility(space),
                                        props.time(space.updatedAt),
                                    ]
                                        .filter(Boolean)
                                        .join(" · ");
                                    return (
                                        <div
                                            key={space.id}
                                            className="happy-spaces__row"
                                            data-happy-desktop-ui="space-row"
                                            style={{ height: row.size }}
                                        >
                                            <button
                                                className="happy-agent-artifact-row"
                                                type="button"
                                                onClick={() => props.onOpen(space.id, preview)}
                                                aria-label={`${preview ? "Preview" : "Open"} ${space.title}`}
                                            >
                                                <Avatar
                                                    initials=""
                                                    icon="space"
                                                    size="md"
                                                    type="agent"
                                                    tint="indigo"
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
                                                                            ? "Draft"
                                                                            : "Draft available"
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
                                                    v{space.publishedVersion ?? space.draftVersion}
                                                </span>
                                            </button>
                                            {space.joined !== undefined && (
                                                <Button
                                                    size="small"
                                                    width={84}
                                                    icon={space.joined ? "check" : "plus"}
                                                    variant={space.joined ? "ghost" : "secondary"}
                                                    disabled={!props.online}
                                                    aria-label={`${space.joined ? "Leave" : "Join"} ${space.title}`}
                                                    title={
                                                        space.joined ? "Leave Space" : "Join Space"
                                                    }
                                                    loading={catalog.changing.has(space.id)}
                                                    onClick={() =>
                                                        props.onMembershipChange(
                                                            space.id,
                                                            !space.joined,
                                                        )
                                                    }
                                                >
                                                    {space.joined ? "Joined" : "Join"}
                                                </Button>
                                            )}
                                            {props.onShare && space.canShare === true && (
                                                <Button
                                                    size="small"
                                                    variant="ghost"
                                                    icon="users"
                                                    iconOnly
                                                    aria-label={`Share ${space.title}`}
                                                    title="Share…"
                                                    disabled={!props.online}
                                                    onClick={() =>
                                                        props.onShare?.(space.id, space.title)
                                                    }
                                                />
                                            )}
                                            <Button
                                                size="small"
                                                variant="ghost"
                                                icon="more"
                                                iconOnly
                                                aria-label={`Manage ${space.title}`}
                                                title="Space options"
                                                onClick={() => props.onManage(space.id, preview)}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : !catalog.loading ? (
                        <EmptyState
                            icon={error ? "alert" : "space"}
                            title={
                                error
                                    ? "Spaces unavailable"
                                    : found
                                      ? "No matching Spaces"
                                      : catalog.filter === "joined"
                                        ? "No joined Spaces"
                                        : catalog.filter === "available"
                                          ? "You’ve joined all available Spaces"
                                          : "No Spaces yet"
                            }
                            description={
                                error
                                    ? undefined
                                    : found
                                      ? "Try another title or filter."
                                      : catalog.filter === "all"
                                        ? "Ask an agent to build a shared app, game or dashboard."
                                        : undefined
                            }
                            action={
                                error
                                    ? props.onHelp && {
                                          label: "Ask Chief of Staff",
                                          onClick: props.onHelp,
                                      }
                                    : catalog.filter !== "all"
                                      ? {
                                            label: "Show all Spaces",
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
                            Show more
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
