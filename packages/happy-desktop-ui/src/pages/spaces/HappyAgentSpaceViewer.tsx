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
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";

export interface SpaceManagementProps {
    readonly viewer: SpaceViewerSnapshot;
    readonly team: HappyAgentTeamRoster;
    readonly online: boolean;
    readonly onClose: () => void;
    readonly onScopeChange: (preview: boolean) => void;
    readonly onOpen: (id: string, preview: boolean) => void;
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
    /**
     * Opens the Share dialog, which sends the Space to people's sidebars.
     * Absent where the reader may not share it or the server cannot.
     */
    readonly onShare?: () => void;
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
    share: { title: "Who can see it", action: "Save changes", icon: "lock" },
    publish: { title: "Publish draft?", action: "Publish", icon: "arrow-up" },
    discard: { title: "Discard draft?", action: "Discard draft", icon: "trash" },
    delete: { title: "Delete Space?", action: "Delete Space", icon: "trash" },
} as const;

/** A controlled, independently renderable dialog, also used in Blueprint without an overlay. */
export function SpaceManagementDialog(
    props: SpaceManagementProps & { readonly dialog: SpaceDialog },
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

/** Management lives in the catalog. A Space never renders inside its permission dialog. */
export function SpaceManagement(props: SpaceManagementProps) {
    const { viewer, onClose } = props;
    const { dialog, space, preview, memory, error, loading } = viewer;
    const busy = viewer.action !== undefined || (memory.phase === "ready" && memory.saving);
    const disabled = busy || !props.online;
    const close = busy ? undefined : dialog ? props.onDialogClose : onClose;
    const version = preview ? space?.draftVersion : space?.publishedVersion;
    return (
        <ModalOverlay onDismiss={close}>
            {dialog ? (
                <SpaceManagementDialog {...props} dialog={dialog} />
            ) : (
                <Modal
                    frame="anchored"
                    size="medium"
                    anchorHeight={480}
                    icon="space"
                    title={space?.title || "Space options"}
                    busy={busy}
                    onClose={onClose}
                    footer={
                        space && version ? (
                            <>
                                <CopyButton
                                    label={preview ? "Copy preview link" : "Copy Space link"}
                                    text={`happy://spaces/${space.id}${preview ? "?preview=true" : ""}`}
                                    glyph={(copied) => (
                                        <Icon name={copied ? "check" : "link"} size={16} />
                                    )}
                                />
                                <Button
                                    disabled={disabled}
                                    onClick={() => props.onOpen(space.id, preview)}
                                >
                                    {preview ? "Preview draft" : "Open Space"}
                                </Button>
                            </>
                        ) : undefined
                    }
                >
                    <div className="happy-space-dialog" data-happy-desktop-ui="space-options">
                        {loading && <Spinner label="Opening Space options" />}
                        {error && <Banner tone="danger">{error.message}</Banner>}
                        {viewer.actionError && (
                            <Banner tone="danger" onDismiss={props.onErrorDismiss}>
                                {viewer.actionError.message}
                            </Banner>
                        )}
                        {space && (
                            <>
                                {space.sharing &&
                                space.draftVersion !== null &&
                                space.publishedVersion !== null ? (
                                    <SegmentedControl
                                        aria-label="Version"
                                        fullWidth
                                        value={preview ? "preview" : "live"}
                                        disabled={busy}
                                        segments={[
                                            {
                                                value: "live",
                                                label: `Published · v${space.publishedVersion}`,
                                            },
                                            {
                                                value: "preview",
                                                label: `Draft · v${space.draftVersion}`,
                                            },
                                        ]}
                                        onChange={(value) =>
                                            props.onScopeChange(value === "preview")
                                        }
                                    />
                                ) : (
                                    <span>
                                        {preview ? "Draft preview" : "Published"}
                                        {version ? ` · v${version}` : ""}
                                    </span>
                                )}
                                {memory.phase === "ready" && (
                                    <div className="happy-space-dialog__memory">
                                        <div className="happy-space-dialog__line">
                                            <span>Memory</span>
                                            <Button
                                                variant="secondary"
                                                size="small"
                                                disabled={disabled || memory.prompt}
                                                loading={memory.saving}
                                                onClick={() =>
                                                    memory.grant?.access === "write"
                                                        ? props.onMemoryAccessChange(null)
                                                        : props.onMemoryPromptChange(true)
                                                }
                                            >
                                                {memory.grant?.access === "write"
                                                    ? "Revoke memory edits"
                                                    : "Allow memory edits…"}
                                            </Button>
                                        </div>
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
                                    </div>
                                )}
                                <div className="happy-space-dialog__tools">
                                    {props.onShare && (
                                        <Button
                                            size="small"
                                            icon="users"
                                            variant="secondary"
                                            disabled={disabled}
                                            onClick={props.onShare}
                                        >
                                            Share…
                                        </Button>
                                    )}
                                    {space.sharing && (
                                        <Button
                                            size="small"
                                            icon="lock"
                                            variant="secondary"
                                            disabled={disabled}
                                            onClick={() => props.onDialogOpen("share")}
                                        >
                                            Who can see it
                                        </Button>
                                    )}
                                    {version && (
                                        <Button
                                            size="small"
                                            icon="branch"
                                            variant="secondary"
                                            disabled={disabled}
                                            onClick={() => props.onDialogOpen("fork")}
                                        >
                                            Fork Space
                                        </Button>
                                    )}
                                    {space.sharing && space.draftVersion !== null && (
                                        <>
                                            <Button
                                                size="small"
                                                icon="arrow-up"
                                                variant="secondary"
                                                disabled={disabled}
                                                onClick={() => props.onDialogOpen("publish")}
                                            >
                                                Publish draft
                                            </Button>
                                            {space.publishedVersion !== null && (
                                                <Button
                                                    size="small"
                                                    variant="secondary"
                                                    disabled={disabled}
                                                    onClick={() => props.onDialogOpen("discard")}
                                                >
                                                    Discard draft
                                                </Button>
                                            )}
                                        </>
                                    )}
                                    {space.sharing && (
                                        <Button
                                            size="small"
                                            icon="trash"
                                            variant="ghost"
                                            disabled={disabled}
                                            onClick={() => props.onDialogOpen("delete")}
                                        >
                                            Delete Space
                                        </Button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </Modal>
            )}
        </ModalOverlay>
    );
}

export interface HappyAgentSpaceViewerProps {
    readonly viewer: SpaceViewerSnapshot;
    readonly children?: ReactNode;
    /** Controls at the header's trailing edge, such as who else is here and Share. */
    readonly trailing?: ReactNode;
}

/**
 * A running Space is a page like any other: the shell's sidebar and its toggle
 * stay, the header names the Space, and the app fills everything under it.
 */
export function HappyAgentSpaceViewer({ viewer, children, trailing }: HappyAgentSpaceViewerProps) {
    const version = viewer.page?.number;
    return (
        <div
            className="happy-agent-artifacts happy-space-window"
            data-happy-desktop-ui="space-viewer"
        >
            <ArtifactHeader
                className="happy-space-window__header"
                mark={<Icon name="space" size={16} />}
                title={viewer.space?.title || viewer.page?.title || "Space"}
                {...(viewer.preview
                    ? { subtitle: version ? `Draft preview · v${version}` : "Draft preview" }
                    : {})}
                {...(trailing ? { trailing } : {})}
            />
            {viewer.page ? (
                children
            ) : (
                <div className="happy-space-viewer__loading">
                    {viewer.loading ? (
                        <Spinner label="Opening Space" />
                    ) : (
                        <EmptyState
                            icon="space"
                            title={
                                viewer.error
                                    ? "Couldn’t open this Space"
                                    : viewer.preview
                                      ? "No draft to preview"
                                      : "Not published yet"
                            }
                            description={viewer.error?.message}
                        />
                    )}
                </div>
            )}
        </div>
    );
}
