import { type ReactNode, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { HappyAgentTeamRoster, SpaceDialog, SpaceViewerSnapshot } from "happy-desktop-state";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { ArtifactMemoryPrompt } from "../artifacts/HappyAgentArtifactViewer";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { IconTile } from "../../IconTile";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";

export interface HappyAgentSpaceViewerProps {
    readonly viewer: SpaceViewerSnapshot;
    readonly team: HappyAgentTeamRoster;
    readonly online: boolean;
    readonly children?: ReactNode;
    /** The conversation panel already has a tab strip. */
    readonly onFullPageOpen?: () => void;
    readonly onOpen: (id: string, preview: boolean) => void;
    readonly onCatalogOpen: () => void;
    readonly onMembershipChange: (joined: boolean) => void;
    readonly onDialogOpen: (kind: SpaceDialog["kind"]) => void;
    readonly onDialogClose: () => void;
    readonly onDialogSubmit: () => void;
    readonly onSharingAudienceChange: (audience: "users" | "server") => void;
    readonly onSharingUserToggle: (id: string) => void;
    readonly onSharingQueryChange: (query: string) => void;
    readonly onForkTitleChange: (title: string) => void;
    readonly onMemoryPromptChange: (open: boolean) => void;
    readonly onMemoryAccessChange: (access: "write" | null) => void;
    readonly onErrorDismiss: () => void;
    readonly onHelp: () => void;
}

function Actions(props: HappyAgentSpaceViewerProps) {
    const { space, page, preview, action, memory } = props.viewer;
    if (!space) return null;
    const busy = action !== undefined || !props.online;
    const menu: MenuItem[] = [];
    const alternate = preview
        ? space.publishedVersion !== null
        : space.draftVersion !== null && space.sharing !== undefined;
    if (props.onFullPageOpen)
        menu.push({ kind: "item", id: "full", icon: "width-expand", label: "Open in Artifacts" });
    if (alternate)
        menu.push({
            kind: "item",
            id: "switch",
            icon: "eye",
            label: preview ? "Open published version" : "Preview draft",
        });
    if (space.joined !== undefined)
        menu.push({
            kind: "item",
            id: "membership",
            icon: space.joined ? "check" : "plus",
            label: space.joined ? "Leave Space" : "Join Space",
            disabled: busy,
        });
    if (page)
        menu.push({
            kind: "item",
            id: "fork",
            icon: "branch",
            label: "Fork Space…",
            disabled: busy,
        });
    if (memory.phase === "ready")
        menu.push({
            kind: "item",
            id: "memory",
            icon: "spark",
            label: memory.grant?.access === "write" ? "Revoke memory edits" : "Allow memory edits…",
            disabled: busy || memory.saving,
        });
    if (space.sharing) {
        menu.push(
            { kind: "separator" },
            { kind: "item", id: "share", label: "Manage access…", icon: "users", disabled: busy },
        );
        if (space.draftVersion !== null) {
            menu.push({
                kind: "item",
                id: "publish",
                label: "Publish draft…",
                icon: "arrow-up",
                disabled: busy,
            });
            if (space.publishedVersion !== null)
                menu.push({
                    kind: "item",
                    id: "discard",
                    label: "Discard draft…",
                    icon: "trash",
                    danger: true,
                    disabled: busy,
                });
        }
        menu.push({
            kind: "item",
            id: "delete",
            label: "Delete Space…",
            icon: "trash",
            danger: true,
            disabled: busy,
        });
    }
    return (
        <>
            {preview && space.sharing && space.draftVersion !== null ? (
                <Button size="small" disabled={busy} onClick={() => props.onDialogOpen("publish")}>
                    Publish
                </Button>
            ) : alternate && !preview ? (
                <Button
                    variant="secondary"
                    size="small"
                    onClick={() => props.onOpen(space.id, true)}
                >
                    Preview draft
                </Button>
            ) : space.joined === false ? (
                <Button
                    size="small"
                    variant="secondary"
                    icon="plus"
                    disabled={busy}
                    loading={action === "membership"}
                    onClick={() => props.onMembershipChange(true)}
                >
                    Join
                </Button>
            ) : null}
            {space.sharing && (
                <Button
                    aria-label="Share Space"
                    title="Share Space"
                    icon="users"
                    iconOnly
                    size="small"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => props.onDialogOpen("share")}
                />
            )}
            <CopyButton
                label={preview ? "Copy preview link" : "Copy Space link"}
                text={`happy://spaces/${space.id}${preview ? "?preview=true" : ""}`}
                glyph={(copied) => <Icon name={copied ? "check" : "link"} size={16} />}
            />
            {!!menu.length && (
                <MenuButton
                    label="Space options"
                    size="small"
                    icon="more"
                    variant="ghost"
                    align="end"
                    items={menu}
                    onSelect={(id) => {
                        switch (id) {
                            case "full":
                                props.onFullPageOpen?.();
                                break;
                            case "switch":
                                props.onOpen(space.id, !preview);
                                break;
                            case "membership":
                                props.onMembershipChange(!space.joined);
                                break;
                            case "memory":
                                if (memory.phase === "ready" && memory.grant?.access === "write")
                                    props.onMemoryAccessChange(null);
                                else props.onMemoryPromptChange(true);
                                break;
                            case "fork":
                            case "share":
                            case "publish":
                            case "discard":
                            case "delete":
                                props.onDialogOpen(id);
                                break;
                        }
                    }}
                />
            )}
        </>
    );
}

function SharingPeople({
    people,
    dialog,
    busy,
    onToggle,
}: {
    readonly people: HappyAgentTeamRoster["members"];
    readonly dialog: Extract<SpaceDialog, { kind: "share" }>;
    readonly busy: boolean;
    readonly onToggle: (id: string) => void;
}) {
    const viewport = useRef<HTMLDivElement>(null);
    // The viewport is local to the people list. Searching starts at the first match.
    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: people.length,
        estimateSize: () => 36,
        getItemKey: (index) => people[index]!.id,
        getScrollElement: () => viewport.current,
        initialRect: { width: 0, height: 200 },
        overscan: 6,
        useFlushSync: false,
    });
    const rows = virtualizer.getVirtualItems();
    return (
        <div ref={viewport} className="happy-space-dialog__people">
            {people.length ? (
                <div className="happy-spaces__list" style={{ height: virtualizer.getTotalSize() }}>
                    <div
                        className="happy-spaces__range"
                        style={{ transform: `translateY(${rows[0]?.start ?? 0}px)` }}
                    >
                        {rows.map((row) => {
                            const person = people[row.index]!;
                            return (
                                <div
                                    key={person.id}
                                    className="happy-space-dialog__member"
                                    style={{ height: row.size }}
                                >
                                    <Avatar
                                        size="sm"
                                        initials=""
                                        placeholderSeed={person.id}
                                        imageUrl={person.imageUrl}
                                    />
                                    <Checkbox
                                        label={person.name}
                                        checked={dialog.userIds.includes(person.id)}
                                        disabled={busy}
                                        onChange={() => onToggle(person.id)}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <span>{dialog.query.trim() ? "No matching people" : "No other members yet"}</span>
            )}
        </div>
    );
}

const dialogs = {
    fork: { title: "Fork Space", action: "Create fork", icon: "branch" },
    share: { title: "Share Space", action: "Save changes", icon: "users" },
    publish: { title: "Publish draft?", action: "Publish", icon: "arrow-up" },
    discard: { title: "Discard draft?", action: "Discard draft", icon: "trash" },
    delete: { title: "Delete Space?", action: "Delete Space", icon: "trash" },
} as const;

/** A controlled, independently renderable dialog, also used in Blueprint without an overlay. */
export function SpaceManagementDialog(
    props: HappyAgentSpaceViewerProps & { readonly dialog: SpaceDialog },
) {
    const { dialog, viewer, team } = props;
    const { kind, space } = dialog;
    const form = kind === "share" || kind === "fork";
    const danger = kind === "delete" || kind === "discard";
    const busy = viewer.action !== undefined;
    const changed = kind !== "fork" && viewer.space?.version !== space.version;
    const disabled = changed || !props.online;
    const audience =
        space.sharing?.kind === "server"
            ? "everyone on this server"
            : space.sharing?.userIds.some((userId) => userId !== space.ownerUserId)
              ? "the people you’ve shared it with"
              : "only you";
    const content = () => {
        switch (dialog.kind) {
            case "delete":
                return <>Delete “{space.title}” for everyone? This can’t be undone.</>;
            case "discard":
                return (
                    <>
                        Discard draft v{space.draftVersion} of “{space.title}”? The published
                        version will stay available.
                    </>
                );
            case "publish":
                return (
                    <>
                        Publish v{space.draftVersion} of “{space.title}” for {audience}? Preview
                        data stays separate.
                    </>
                );
            case "fork":
                return (
                    <>
                        <TextField
                            autoFocus
                            disabled={busy}
                            label="Name"
                            placeholder={space.title}
                            value={dialog.title}
                            onValueChange={props.onForkTitleChange}
                            onSubmit={disabled ? undefined : props.onDialogSubmit}
                        />
                        <span>
                            Start a private draft from v{dialog.version} of “{space.title}”. The
                            original Space won’t change.
                        </span>
                    </>
                );
            case "share": {
                const query = dialog.query.trim().toLowerCase();
                const people = team.members.filter(
                    (person) =>
                        person.id !== space.ownerUserId &&
                        person.name.toLowerCase().includes(query),
                );
                return (
                    <>
                        <SegmentedControl
                            aria-label="Who can open this Space"
                            fullWidth
                            disabled={busy}
                            value={dialog.audience}
                            onChange={(value) =>
                                props.onSharingAudienceChange(
                                    value === "server" ? "server" : "users",
                                )
                            }
                            segments={[
                                { value: "users", label: "Selected people" },
                                { value: "server", label: "Everyone on server" },
                            ]}
                        />
                        <span>
                            {dialog.audience === "server"
                                ? "Everyone on this server can open the published Space."
                                : dialog.userIds.length
                                  ? `${dialog.userIds.length} selected. Only these people and the owner can open the published Space.`
                                  : "Only the owner can open this Space. Select people to share it with."}
                        </span>
                        {dialog.audience === "users" && (
                            <>
                                <SearchField
                                    value={dialog.query}
                                    placeholder="Find people"
                                    shortcutHint={false}
                                    onChange={props.onSharingQueryChange}
                                />
                                <SharingPeople
                                    key={query}
                                    people={people}
                                    dialog={dialog}
                                    busy={busy}
                                    onToggle={props.onSharingUserToggle}
                                />
                            </>
                        )}
                    </>
                );
            }
        }
    };
    return (
        <Modal
            frame="anchored"
            size={form ? "medium" : "small"}
            anchorHeight={kind === "share" ? 512 : 256}
            busy={busy}
            tone={danger ? "danger" : "default"}
            icon={dialogs[kind].icon}
            title={dialogs[kind].title}
            onClose={props.onDialogClose}
            footer={
                <>
                    {!form && (
                        <Button disabled={busy} variant="secondary" onClick={props.onDialogClose}>
                            Cancel
                        </Button>
                    )}
                    <Button
                        variant={danger ? "danger" : "primary"}
                        loading={busy}
                        disabled={disabled}
                        onClick={props.onDialogSubmit}
                    >
                        {dialogs[kind].action}
                    </Button>
                </>
            }
        >
            <div className="happy-space-dialog" data-happy-desktop-ui="space-dialog">
                {content()}
                {changed ? (
                    <Banner tone="warning">
                        This Space changed. Reopen the dialog to review the latest version.
                    </Banner>
                ) : (
                    viewer.actionError && (
                        <Banner tone="danger">{viewer.actionError.message}</Banner>
                    )
                )}
            </div>
        </Modal>
    );
}

/** Only the content slot belongs to the app. All actions and grants stay outside its frame. */
export function HappyAgentSpaceViewer(props: HappyAgentSpaceViewerProps) {
    const { viewer } = props;
    const { page, space, dialog, memory, preview, loading } = viewer;
    const failure = viewer.error ?? (!dialog && viewer.actionError);
    const alternate =
        space &&
        (preview ? space.publishedVersion !== null : space.draftVersion !== null && space.sharing);
    return (
        <div className="happy-agent-artifact-viewer" data-happy-desktop-ui="space-viewer">
            <ArtifactHeader
                className="happy-agent-artifact-viewer__header"
                compact={!!props.onFullPageOpen}
                mark={<IconTile icon="space" tone="indigo" size="small" />}
                title={page?.title ?? space?.title ?? "Space"}
                subtitle={page ? `${preview ? "Draft preview · " : ""}v${page.number}` : undefined}
                trailing={<Actions {...props} />}
            />
            {(!props.online || (failure && page)) && (
                <div className="happy-agent-artifact-viewer__note">
                    <Banner
                        tone={props.online ? "danger" : "warning"}
                        onDismiss={viewer.actionError ? props.onErrorDismiss : undefined}
                    >
                        {!props.online
                            ? "You’re offline. Changes will be available when you reconnect."
                            : failure && failure.message}
                    </Banner>
                </div>
            )}
            <div className="happy-agent-artifact-viewer__body">
                {page ? (
                    props.children
                ) : loading ? (
                    <div className="happy-space-viewer__loading">
                        <Spinner label="Opening Space" />
                    </div>
                ) : (
                    <EmptyState
                        icon="space"
                        title={
                            failure
                                ? "Couldn’t open this Space"
                                : preview
                                  ? "No draft to preview"
                                  : "Not published yet"
                        }
                        description={failure ? failure.message : undefined}
                        action={
                            alternate && space
                                ? {
                                      label: preview ? "Open published version" : "Preview draft",
                                      onClick: () => props.onOpen(space.id, !preview),
                                  }
                                : { label: "Browse Spaces", onClick: props.onCatalogOpen }
                        }
                        secondaryAction={
                            failure
                                ? { label: "Ask Chief of Staff", onClick: props.onHelp }
                                : undefined
                        }
                    />
                )}
                {memory.phase === "ready" && props.online && (
                    <ArtifactMemoryPrompt
                        access={memory}
                        title={
                            preview
                                ? "Let this preview edit Memory as you?"
                                : "Let this Space edit Memory as you?"
                        }
                        description={
                            preview
                                ? "Preview edits change your team’s real Memory in your name. This permission applies to all draft previews of this Space."
                                : "This Space can already read what you can see. Allow it to edit your team’s Memory in your name across published versions."
                        }
                        onAllow={() => props.onMemoryAccessChange("write")}
                        onDecline={() => props.onMemoryPromptChange(false)}
                        onErrorDismiss={props.onErrorDismiss}
                    />
                )}
            </div>
            {dialog && (
                <ModalOverlay onDismiss={props.onDialogClose}>
                    <SpaceManagementDialog {...props} dialog={dialog} />
                </ModalOverlay>
            )}
        </div>
    );
}
