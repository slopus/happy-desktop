import type { EntityIconTile } from "../../EntityIconImage";
import { type ReactNode, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { HappyAgentTeamRoster, SpaceDialog, SpaceViewerSnapshot } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { ArtifactMemoryPrompt } from "../artifacts/HappyAgentArtifactViewer";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EntityEditButton } from "../../EntityEdit";
import { ShareButton } from "../../shareMenu";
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
                <span>
                    {dialog.query.trim()
                        ? t().content.spaces.noMatchingPeople
                        : t().content.spaces.noOtherMembers}
                </span>
            )}
        </div>
    );
}

function dialogs() {
    const words = t().content.spaces;
    return {
        fork: { title: words.forkTitle, action: words.forkAction, icon: "branch" },
        share: { title: words.shareTitle, action: words.shareAction, icon: "lock" },
        publish: { title: words.publishTitle, action: words.publishAction, icon: "arrow-up" },
        discard: { title: words.discardTitle, action: words.discardAction, icon: "trash" },
        delete: { title: words.deleteTitle, action: words.deleteAction, icon: "trash" },
    } as const;
}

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
    const words = t().content.spaces;
    const shown = dialogs()[kind];
    const audience =
        space.sharing?.kind === "server"
            ? "server"
            : space.sharing?.userIds.some((userId) => userId !== space.ownerUserId)
              ? "shared"
              : "private";
    const content = () => {
        switch (dialog.kind) {
            case "delete":
                return <>{words.deleteText({ title: space.title })}</>;
            case "discard":
                return (
                    <>
                        {words.discardText({
                            version: String(space.draftVersion),
                            title: space.title,
                        })}
                    </>
                );
            case "publish":
                return (
                    <>
                        {words.publishText({
                            audience,
                            version: String(space.draftVersion),
                            title: space.title,
                        })}
                    </>
                );
            case "fork":
                return (
                    <>
                        <TextField
                            autoFocus
                            disabled={busy}
                            label={t().common.word.name}
                            placeholder={space.title}
                            value={dialog.title}
                            onValueChange={props.onForkTitleChange}
                            onSubmit={disabled ? undefined : props.onDialogSubmit}
                        />
                        <span>
                            {words.forkText({
                                version: String(dialog.version),
                                title: space.title,
                            })}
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
                            aria-label={words.whoCanOpen}
                            fullWidth
                            disabled={busy}
                            value={dialog.audience}
                            onChange={(value) =>
                                props.onSharingAudienceChange(
                                    value === "server" ? "server" : "users",
                                )
                            }
                            segments={[
                                { value: "users", label: words.selectedPeople },
                                { value: "server", label: words.everyoneOnServer },
                            ]}
                        />
                        <span>
                            {dialog.audience === "server"
                                ? words.serverCanOpen
                                : dialog.userIds.length
                                  ? words.selectedCanOpen({ count: dialog.userIds.length })
                                  : words.ownerOnly}
                        </span>
                        {dialog.audience === "users" && (
                            <>
                                <SearchField
                                    value={dialog.query}
                                    placeholder={words.findPeople}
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
            icon={shown.icon}
            title={shown.title}
            onClose={props.onDialogClose}
            footer={
                <>
                    {!form && (
                        <Button disabled={busy} variant="secondary" onClick={props.onDialogClose}>
                            {t().common.action.cancel}
                        </Button>
                    )}
                    <Button
                        variant={danger ? "danger" : "primary"}
                        loading={busy}
                        disabled={disabled}
                        onClick={props.onDialogSubmit}
                    >
                        {shown.action}
                    </Button>
                </>
            }
        >
            <div className="happy-space-dialog" data-happy-desktop-ui="space-dialog">
                {content()}
                {changed ? (
                    <Banner tone="warning">{words.changed}</Banner>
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
    const words = t().content.spaces;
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
                    title={space?.title || words.spaceOptions}
                    busy={busy}
                    onClose={onClose}
                    footer={
                        space && version ? (
                            <>
                                <CopyButton
                                    label={preview ? words.copyPreviewLink : words.copySpaceLink}
                                    text={`happy://spaces/${space.id}${preview ? "?preview=true" : ""}`}
                                    glyph={(copied) => (
                                        <Icon name={copied ? "check" : "link"} size={16} />
                                    )}
                                />
                                <Button
                                    disabled={disabled}
                                    onClick={() => props.onOpen(space.id, preview)}
                                >
                                    {preview ? words.previewDraft : words.openSpace}
                                </Button>
                            </>
                        ) : undefined
                    }
                >
                    <div className="happy-space-dialog" data-happy-desktop-ui="space-options">
                        {loading && <Spinner label={words.openingOptions} />}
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
                                        aria-label={words.version}
                                        fullWidth
                                        value={preview ? "preview" : "live"}
                                        disabled={busy}
                                        segments={[
                                            {
                                                value: "live",
                                                label: words.publishedVersion({
                                                    version: String(space.publishedVersion),
                                                }),
                                            },
                                            {
                                                value: "preview",
                                                label: words.draftVersion({
                                                    version: String(space.draftVersion),
                                                }),
                                            },
                                        ]}
                                        onChange={(value) =>
                                            props.onScopeChange(value === "preview")
                                        }
                                    />
                                ) : (
                                    <span>
                                        {version
                                            ? preview
                                                ? words.draftPreviewVersion({
                                                      version: String(version),
                                                  })
                                                : words.publishedVersion({
                                                      version: String(version),
                                                  })
                                            : preview
                                              ? words.draftPreview
                                              : words.published}
                                    </span>
                                )}
                                {memory.phase === "ready" && (
                                    <div className="happy-space-dialog__memory">
                                        <div className="happy-space-dialog__line">
                                            <span>{words.memory}</span>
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
                                                    ? words.revokeMemory
                                                    : words.allowMemory}
                                            </Button>
                                        </div>
                                        <ArtifactMemoryPrompt
                                            access={memory}
                                            title={
                                                preview
                                                    ? words.previewMemoryTitle
                                                    : words.spaceMemoryTitle
                                            }
                                            description={
                                                preview
                                                    ? words.previewMemoryDescription
                                                    : words.spaceMemoryDescription
                                            }
                                            onAllow={() => props.onMemoryAccessChange("write")}
                                            onDecline={() => props.onMemoryPromptChange(false)}
                                            onErrorDismiss={props.onErrorDismiss}
                                        />
                                    </div>
                                )}
                                <div className="happy-space-dialog__tools">
                                    {/* The picker opens over the window, so the dialog gives way. */}
                                    <EntityEditButton
                                        onOpen={onClose}
                                        subject={{ kind: "space", space }}
                                        text
                                    />
                                    {props.onShare && <ShareButton onClick={props.onShare} text />}
                                    {space.sharing && (
                                        <Button
                                            size="small"
                                            icon="lock"
                                            variant="secondary"
                                            disabled={disabled}
                                            onClick={() => props.onDialogOpen("share")}
                                        >
                                            {words.shareTitle}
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
                                            {words.forkTitle}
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
                                                {words.publishDraft}
                                            </Button>
                                            {space.publishedVersion !== null && (
                                                <Button
                                                    size="small"
                                                    variant="secondary"
                                                    disabled={disabled}
                                                    onClick={() => props.onDialogOpen("discard")}
                                                >
                                                    {words.discardAction}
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
                                            {words.deleteAction}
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
    /** The Space's own icon, which its header wears in place of the Spaces glyph. */
    readonly imageUrl?: string | undefined;
    /** Says `imageUrl` is an entity icon, drawn on its tinted (icon) or neutral (art, emoji) tile. */
    readonly imageTile?: EntityIconTile | undefined;
}

/**
 * A running Space is a page like any other: the shell's sidebar and its toggle
 * stay, the header names the Space, and the app fills everything under it.
 */
export function HappyAgentSpaceViewer({
    viewer,
    children,
    trailing,
    imageUrl,
    imageTile,
}: HappyAgentSpaceViewerProps) {
    const version = viewer.page?.number;
    const words = t().content.spaces;
    return (
        <div
            className="happy-agent-artifacts happy-space-window"
            data-happy-desktop-ui="space-viewer"
        >
            <ArtifactHeader
                className="happy-space-window__header"
                mark={
                    imageUrl ? (
                        <Avatar
                            imageTile={imageTile}
                            imageUrl={imageUrl}
                            initials=""
                            size="xs"
                            type="agent"
                        />
                    ) : (
                        <Icon name="space" size={16} />
                    )
                }
                title={viewer.space?.title || viewer.page?.title || words.space}
                {...(viewer.preview
                    ? {
                          subtitle: version
                              ? words.draftPreviewVersion({ version: String(version) })
                              : words.draftPreview,
                      }
                    : {})}
                {...(trailing ? { trailing } : {})}
            />
            {viewer.page ? (
                children
            ) : (
                <div className="happy-space-viewer__loading">
                    {viewer.loading ? (
                        <Spinner label={words.opening} />
                    ) : (
                        <EmptyState
                            icon="space"
                            title={
                                viewer.error
                                    ? words.couldNotOpen
                                    : viewer.preview
                                      ? words.noDraft
                                      : words.notPublished
                            }
                            description={viewer.error?.message}
                        />
                    )}
                </div>
            )}
        </div>
    );
}
