import {
    useContext,
    useRef,
    useState,
    type CSSProperties,
    type DragEvent,
    type ReactNode,
} from "react";
import {
    happyAgentVaultNameShown,
    type HappyAgentVaultDialog,
    type HappyAgentVaultFolderRole,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultRetention,
    type HappyAgentVaultSnapshot,
    type HappyAgentVaultUploadFile,
    formatHappyVaultFileUrl,
    happyAgentVaultUrl,
    type HappyAgentVaultLinkHost,
    type HappyAgentShareTarget,
} from "happy-desktop-state";
import { Banner } from "../../../Banner";
import { Button } from "../../../Button";
import { ContextMenu } from "../../../ContextMenu";
import { EmptyState } from "../../../EmptyState";
import { EntityEditButton } from "../../../EntityEdit";
import { fileMenuItems, fileMenuTextual } from "../../../FileMenu";
import type { HtmlPreviewRenderer } from "../../../htmlPreview";
import { Icon } from "../../../Icon";
import { ShareOpenContext } from "../../../ShareOpenContext";
import { SHARE_MENU_ID, shareMenuItem } from "../../../shareMenu";
import type { LocalTimeZone } from "../../../localTime";
import type { MenuItem } from "../../../Menu";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
} from "../HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "../surfacePresentation";
import type { GenUiInlineHost } from "../../artifacts/genUiInlineHost";
import { VaultMoveDialog, VaultNameDialog, VaultSettingsDialog } from "./VaultDialogs";
import { VaultItemList } from "./VaultItemList";
import { FilesVaultTile } from "../../files/FilesVaultTile";
import { VaultPreviewPane } from "./VaultPreviewPane";
import {
    VAULT_ENTRY_DRAG_TYPE,
    vaultSkillsNote,
    vaultDragKind,
    vaultDroppedFiles,
    type VaultNames,
} from "./vaultPresentation";
import { t } from "happy-desktop-i18n";

export interface HappyAgentVaultSurfacePageProps {
    /** Who else is looking at the Surface, for its header; see `HappyAgentSurfaceHeader`. */
    viewers?: ReactNode;
    surface: HappyAgentSurfaceView;
    /** On Happy Cloud, how the server's apps read a link to a vault; absent on a Happy Agent. */
    linkHost?: HappyAgentVaultLinkHost;
    /** The vault's Surface, whose name and picture the header's Edit changes; absent, it has none. */
    surfaceId?: string;
    /** The vault as its store holds it, with this window's own changes applied. */
    vault: HappyAgentVaultSnapshot;
    /** The Surface's shared chat, toggled from the header. */
    chat?: HappyAgentSurfaceChatToggle;
    /** Who is reading, so their own changes say "You". */
    viewer?: { readonly userId: string | null };
    /** Now, in epoch milliseconds, for "Today" and "Yesterday". */
    now: number;
    /** Whose clock times are told on; the viewer's own by default. */
    zone?: LocalTimeZone;
    /** The host's engine for an app whose scripts run. */
    renderPage?: HtmlPreviewRenderer;
    /** Runs a Gen UI app's controls. */
    genUi?: GenUiInlineHost;
    /** A picture's thumbnail for its tile. */
    thumbnailOf?: (entry: HappyAgentVaultItem) => string | undefined;
    /** Saves an entry, a folder or an artifact as a zip; `version` defaults to the newest. */
    onItemDownload: (itemId: HappyAgentVaultItemId, version?: number) => Promise<void>;
    /** Puts the picture at this address on the clipboard, for the open preview. */
    onImageCopy?: (url: string) => Promise<void>;
    /** Puts a picture's newest version on the clipboard. Absent, no picture offers it. */
    onItemImageCopy?: (itemId: HappyAgentVaultItemId) => Promise<void>;
    /** Puts a text file's newest version on the clipboard as text. */
    onItemTextCopy?: (itemId: HappyAgentVaultItemId) => Promise<void>;
    onFolderOpen: (folderId: HappyAgentVaultItemId | null) => void;
    onTrashShow: () => void;
    onItemSelect: (itemId: HappyAgentVaultItemId | undefined) => void;
    onItemOpen: (itemId: HappyAgentVaultItemId) => void;
    onPreviewClose: () => void;
    onPreviewPanelChange: (panel: "preview" | "history") => void;
    onPreviewVersionSelect: (number: number | undefined) => void;
    onHistoryMoreLoad: () => void;
    onVersionRestore: (number: number) => void;
    onVersionPinnedChange: (number: number, pinned: boolean) => void;
    onDialogOpen: (dialog: HappyAgentVaultDialog) => void;
    onDialogClose: () => void;
    /** Makes a folder in the folder shown; `skills` makes it a Skills folder. */
    onFolderCreate: (name: string, role?: HappyAgentVaultFolderRole) => void;
    /** Makes a folder a Skills folder, or an ordinary one again; offered where `vault.folderRoles`. */
    onFolderRoleChange: (
        itemId: HappyAgentVaultItemId,
        role: HappyAgentVaultFolderRole | null,
    ) => void;
    onItemRename: (itemId: HappyAgentVaultItemId, name: string) => void;
    onItemMove: (itemId: HappyAgentVaultItemId, folderId: HappyAgentVaultItemId | null) => void;
    onItemDelete: (itemId: HappyAgentVaultItemId) => void;
    onTrashRestore: (itemId: HappyAgentVaultItemId) => void;
    onFilesUpload: (
        folderId: HappyAgentVaultItemId | null,
        files: readonly HappyAgentVaultUploadFile[],
    ) => void;
    onUploadRetry: (uploadId: string) => void;
    onUploadDismiss: (uploadId: string) => void;
    onRetentionChange: (retention: HappyAgentVaultRetention) => void;
    onFailureDismiss: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** Where a drop lands: a folder, `null` being the root, and the element that shows it. */
interface DropTarget {
    readonly element: HTMLElement;
    readonly folderId: HappyAgentVaultItemId | null;
}

/** The nearest drop target under the pointer: a folder row, a crumb, or the listing's own space. */
const DROP_SELECTOR = "[data-vault-drop]";

/** Whether a folder is the entry itself or lies somewhere inside it. */
function folderWithin(
    vault: HappyAgentVaultSnapshot,
    folderId: HappyAgentVaultItemId | null,
    itemId: HappyAgentVaultItemId,
): boolean {
    for (let at = folderId; at !== null; at = vault.items.get(at)?.parentId ?? null)
        if (at === itemId) return true;
    return false;
}

/**
 * HappyAgentVaultSurfacePage — one shared vault, browsed as the phone browses
 * it: one inset grouped card of the folder's folders, then its files, on the
 * grouped background. A click on a folder goes into it, and a click on a file
 * opens it in the folder's place; a bar over the card says where you are and
 * goes back. The Trash holds what was deleted until it is restored or its
 * time runs out. Finding a file is the global search's job.
 *
 * Entries are carried by dragging them onto a folder: a row, a crumb, or the
 * listing's own space for the folder shown. Files dragged in from the computer are sent to wherever they are
 * dropped, a dropped folder with everything in it. A drop target is marked by
 * an outline drawn inside its own box, so nothing moves while something is
 * carried over it.
 *
 * Props only. Every change is the owner's to make through its callback; the
 * page holds only what is passing: where the drag is, which row's menu is
 * open, and what is typed into a dialog.
 */
export function HappyAgentVaultSurfacePage(props: HappyAgentVaultSurfacePageProps) {
    const vault = props.vault;
    const shareOpen = useContext(ShareOpenContext);
    const zone = props.zone ?? {};
    const [menu, setMenu] = useState<{ entry: HappyAgentVaultItem; x: number; y: number }>();
    const [downloadFailure, setDownloadFailure] = useState<string>();
    const fileInput = useRef<HTMLInputElement>(null);
    const dragged = useRef<HappyAgentVaultItemId | undefined>(undefined);
    const dropShown = useRef<HTMLElement | null>(null);
    const names: VaultNames = {
        viewerUserId: props.viewer?.userId ?? null,
        people: vault.people,
        agents: vault.agents,
    };
    const inTrash = vault.location.kind === "trash";
    const folderId = vault.location.kind === "folder" ? vault.location.folderId : null;
    const folder = folderId === null ? undefined : vault.items.get(folderId);
    const preview = vault.preview;
    const words = t().surfaces.vault.page;

    // One notice for a file that could not be handed over, saved or copied.
    const download = (request: Promise<void> | undefined) => {
        setDownloadFailure(undefined);
        request?.catch((error: unknown) => {
            setDownloadFailure(error instanceof Error ? error.message : words.downloadFailed);
        });
    };
    const open = (entry: HappyAgentVaultItem) => {
        // A folder in the Trash has no listing to show; picking it is all there is.
        if (inTrash && entry.kind === "folder") props.onItemSelect(entry.id);
        else props.onItemOpen(entry.id);
    };

    /** The drop outline is drawn on the target's own element, never by re-rendering the page. */
    const dropShow = (element: HTMLElement | null) => {
        if (dropShown.current === element) return;
        dropShown.current?.removeAttribute("data-vault-drop-over");
        dropShown.current = element;
        element?.setAttribute("data-vault-drop-over", "");
    };
    const dropTargetOf = (event: DragEvent<HTMLElement>): DropTarget | undefined => {
        const kind = vaultDragKind(event.dataTransfer);
        if (kind === undefined) return undefined;
        const element = (event.target as Element).closest<HTMLElement>(DROP_SELECTOR);
        if (!element || !event.currentTarget.contains(element)) return undefined;
        const raw = element.dataset.vaultDrop ?? element.dataset.path ?? "";
        const target = {
            element,
            folderId: raw === "" ? null : (raw as HappyAgentVaultItemId),
        };
        if (kind === "files") return target;
        const itemId = dragged.current;
        if (itemId === undefined) return undefined;
        const entry = vault.items.get(itemId);
        // Into the folder it is already in, or into itself, is not a move.
        if (!entry || entry.parentId === target.folderId) return undefined;
        if (folderWithin(vault, target.folderId, itemId)) return undefined;
        return target;
    };
    const dragEnd = () => {
        dragged.current = undefined;
        dropShow(null);
    };

    const menuItems = (entry: HappyAgentVaultItem): MenuItem[] =>
        inTrash
            ? [
                  ...(entry.kind === "folder"
                      ? []
                      : [
                            {
                                kind: "item" as const,
                                id: "open",
                                label: t().common.action.open,
                                icon: "eye" as const,
                            },
                        ]),
                  { kind: "item", id: "restore", label: words.restore, icon: "reply" },
              ]
            : [
                  { kind: "item", id: "open", label: t().common.action.open, icon: "eye" },
                  ...(shareOpen ? [shareMenuItem()] : []),
                  { kind: "item", id: "rename", label: words.renameMenu, icon: "edit" },
                  { kind: "item", id: "move", label: words.moveMenu, icon: "arrow-right" },
                  // The same rows, words and order as every other file's menu.
                  ...fileMenuItems({
                      ...(entry.kind === "file" &&
                      props.onItemImageCopy &&
                      entry.mediaType.startsWith("image/")
                          ? { imageCopy: () => Promise.resolve() }
                          : {}),
                      ...(entry.kind === "file" &&
                      props.onItemTextCopy &&
                      fileMenuTextual(entry.mediaType)
                          ? { textCopy: () => Promise.resolve() }
                          : {}),
                      save: () => Promise.resolve(),
                  }),
                  ...(entry.kind === "folder" && vault.folderRoles
                      ? [
                            {
                                kind: "item" as const,
                                id: "role",
                                label:
                                    entry.role === "skills" ? words.makeOrdinary : words.makeSkills,
                                icon: "spark" as const,
                            },
                        ]
                      : []),
                  ...(entry.kind === "folder"
                      ? []
                      : [
                            {
                                kind: "item" as const,
                                id: "history",
                                label: words.history,
                                icon: "history" as const,
                            },
                        ]),
                  { kind: "separator" },
                  {
                      kind: "item",
                      id: "delete",
                      label: words.moveToTrash,
                      icon: "trash",
                      danger: true,
                  },
              ];
    const menuSelect = (id: string) => {
        const entry = menu?.entry;
        setMenu(undefined);
        if (!entry) return;
        if (id === SHARE_MENU_ID) {
            shareOpen?.(vaultItemShareTarget(vault, entry, props.linkHost));
            return;
        }
        switch (id) {
            case "open":
                props.onItemOpen(entry.id);
                return;
            case "rename":
                props.onDialogOpen({
                    kind: "rename",
                    itemId: entry.id,
                    name: happyAgentVaultNameShown(entry.name, vault.artifactsPlain),
                });
                return;
            case "move":
                props.onDialogOpen({ kind: "move", itemId: entry.id });
                return;
            case "save":
                download(props.onItemDownload(entry.id));
                return;
            case "imageCopy":
                download(props.onItemImageCopy?.(entry.id));
                return;
            case "textCopy":
                download(props.onItemTextCopy?.(entry.id));
                return;
            case "role":
                if (entry.kind === "folder")
                    props.onFolderRoleChange(entry.id, entry.role === "skills" ? null : "skills");
                return;
            case "history":
                props.onItemOpen(entry.id);
                props.onPreviewPanelChange("history");
                return;
            case "delete":
                props.onItemDelete(entry.id);
                return;
            case "restore":
                props.onTrashRestore(entry.id);
                return;
        }
    };

    const trashDays =
        vault.settings.status === "ready" ? vault.settings.retention.trashDays : undefined;
    const trashNote =
        trashDays === undefined
            ? undefined
            : trashDays === null
              ? words.trashKeeps
              : words.trashRemoves({ count: trashDays });

    const notices =
        vault.failure || vault.error || downloadFailure ? (
            <div className="happy-vault__notices">
                {vault.failure ? (
                    <Banner
                        data-testid="happy-vault-failure"
                        icon="alert"
                        onDismiss={props.onFailureDismiss}
                        tone="warning"
                    >
                        {vault.failure.message}
                    </Banner>
                ) : null}
                {downloadFailure ? (
                    <Banner
                        icon="alert"
                        onDismiss={() => setDownloadFailure(undefined)}
                        tone="warning"
                    >
                        {downloadFailure}
                    </Banner>
                ) : null}
                {vault.error ? (
                    <Banner icon="clock" tone="neutral">
                        {words.unreadable({ error: vault.error.message })}
                    </Banner>
                ) : null}
            </div>
        ) : null;

    const listing = () => {
        if (vault.status === "loading")
            return (
                <EmptyState
                    description={words.openingDescription}
                    icon="vault"
                    size="panel"
                    title={words.opening}
                />
            );
        if (inTrash) {
            const trash = vault.trash;
            if (trash.status === "loading")
                return <EmptyState icon="trash" size="panel" title={words.trashOpening} />;
            if (trash.status === "failed")
                return (
                    <EmptyState
                        description={trash.error.message}
                        icon="alert"
                        size="panel"
                        title={words.trashUnreadable}
                    />
                );
            return (
                <VaultItemList
                    artifactsPlain={vault.artifactsPlain}
                    empty={
                        <EmptyState
                            {...(trashNote === undefined ? {} : { description: trashNote })}
                            icon="trash"
                            size="panel"
                            title={words.trashEmpty}
                        />
                    }
                    rows={trash.items.map((held) => ({
                        kind: "item" as const,
                        id: held.item.id,
                        item: held.item,
                    }))}
                    label={words.trash}
                    lead={
                        <>
                            {notices}
                            {trashNote !== undefined && trash.items.length > 0 ? (
                                <p className="happy-vault__trash-note">{trashNote}</p>
                            ) : null}
                        </>
                    }
                    mode={{
                        kind: "trash",
                        paths: new Map(trash.items.map((held) => [held.item.id, held.path])),
                    }}
                    now={props.now}
                    onDelete={() => undefined}
                    onMenu={(entry, x, y) => setMenu({ entry, x, y })}
                    onOpen={open}
                    onRestore={props.onTrashRestore}
                    onSelect={props.onItemSelect}
                    {...(vault.selectedId === undefined ? {} : { selectedId: vault.selectedId })}
                    zone={zone}
                />
            );
        }
        return (
            <VaultItemList
                artifactsPlain={vault.artifactsPlain}
                dropFolderId={folderId}
                empty={
                    <EmptyState
                        description={words.emptyDescription}
                        icon="vault"
                        size="panel"
                        title={folderId === null ? words.vaultEmpty : words.folderEmpty}
                    />
                }
                rows={vault.rows}
                label={vault.crumbs.at(-1)?.name ?? props.surface.name}
                lead={
                    folder?.kind === "folder" && folder.role === "skills" ? (
                        <>
                            {notices}
                            <p className="happy-vault__folder-note">{vaultSkillsNote()}</p>
                        </>
                    ) : (
                        notices
                    )
                }
                mode={{ kind: "folder" }}
                now={props.now}
                onDelete={props.onItemDelete}
                onMenu={(entry, x, y) => setMenu({ entry, x, y })}
                onOpen={open}
                onRestore={props.onTrashRestore}
                onSelect={props.onItemSelect}
                {...(vault.selectedId === undefined ? {} : { selectedId: vault.selectedId })}
                {...(props.thumbnailOf ? { thumbnailOf: props.thumbnailOf } : {})}
                onUploadDismiss={props.onUploadDismiss}
                onUploadRetry={props.onUploadRetry}
                zone={zone}
            />
        );
    };

    const crumbName = (crumb: HappyAgentVaultSnapshot["crumbs"][number]) =>
        crumb.id === null
            ? props.surface.name
            : happyAgentVaultNameShown(crumb.name, vault.artifactsPlain);
    const parent = vault.crumbs.at(-2);
    /** Where the bar's back goes: out of the file, out of the Trash, or up a folder. */
    const back: { label: string; go: () => void } | undefined =
        preview !== undefined
            ? {
                  label: inTrash ? words.backToTrash : words.backToFolder,
                  go: props.onPreviewClose,
              }
            : inTrash
              ? { label: words.leaveTrash, go: () => props.onFolderOpen(null) }
              : folderId !== null
                ? {
                      label: words.backTo({
                          name: parent ? crumbName(parent) : props.surface.name,
                      }),
                      go: () => props.onFolderOpen(parent?.id ?? null),
                  }
                : undefined;

    const dialog = vault.dialog;
    const renamed = dialog?.kind === "rename" ? vault.items.get(dialog.itemId) : undefined;
    const moved = dialog?.kind === "move" ? vault.items.get(dialog.itemId) : undefined;

    return (
        <div
            className={["happy-vault", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-vault-surface"
            data-tab={props.linkHost ? "" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                viewers={props.viewers}
                actions={
                    vault.status === "missing" ? undefined : (
                        <>
                            <Button
                                aria-label={words.newFolder}
                                className="happy-vault__action"
                                disabled={inTrash}
                                icon="plus"
                                onClick={() =>
                                    props.onDialogOpen({ kind: "folderCreate", role: null })
                                }
                                size="small"
                                title={props.linkHost ? words.newFolder : undefined}
                                variant="ghost"
                            >
                                {words.newFolder}
                            </Button>
                            {vault.folderRoles ? (
                                <Button
                                    aria-label={words.newSkillsFolder}
                                    className="happy-vault__action"
                                    disabled={inTrash}
                                    icon="spark"
                                    onClick={() =>
                                        props.onDialogOpen({ kind: "folderCreate", role: "skills" })
                                    }
                                    size="small"
                                    title={props.linkHost ? words.newSkillsFolder : undefined}
                                    variant="ghost"
                                >
                                    {words.newSkillsFolder}
                                </Button>
                            ) : null}
                            <Button
                                aria-label={words.upload}
                                className="happy-vault__action"
                                disabled={inTrash}
                                icon="arrow-up"
                                onClick={() => fileInput.current?.click()}
                                size="small"
                                title={props.linkHost ? words.upload : undefined}
                                variant="ghost"
                            >
                                {words.upload}
                            </Button>
                            <Button
                                aria-label={words.trash}
                                aria-pressed={inTrash}
                                className="happy-vault__toggle"
                                icon="trash"
                                iconOnly
                                onClick={() =>
                                    inTrash ? props.onFolderOpen(null) : props.onTrashShow()
                                }
                                size="small"
                                title={inTrash ? words.leaveTrash : words.showTrash}
                                variant="ghost"
                            />
                            {props.surfaceId === undefined ? null : (
                                <EntityEditButton
                                    subject={{ kind: "vault", id: props.surfaceId }}
                                />
                            )}
                            <Button
                                aria-label={words.settings}
                                icon="settings"
                                iconOnly
                                onClick={() => props.onDialogOpen({ kind: "settings" })}
                                size="small"
                                title={words.settings}
                                variant="ghost"
                            />
                            <input
                                className="happy-vault__file-input"
                                data-testid="happy-vault-upload-input"
                                hidden
                                multiple
                                onChange={(event) => {
                                    const files = [...(event.currentTarget.files ?? [])];
                                    event.currentTarget.value = "";
                                    if (files.length > 0)
                                        props.onFilesUpload(
                                            folderId,
                                            files.map((file) => ({ file })),
                                        );
                                }}
                                ref={fileInput}
                                type="file"
                            />
                        </>
                    )
                }
                {...(props.chat ? { chat: props.chat } : {})}
                {...(props.linkHost
                    ? {
                          mark: (
                              <FilesVaultTile
                                  {...(props.surface.image ? { image: props.surface.image } : {})}
                                  size="header"
                              />
                          ),
                      }
                    : {})}
                {...(vault.settings.status === "ready" && vault.settings.defaultVault
                    ? { marker: words.defaultMarker }
                    : {})}
                surface={props.surface}
            />
            {vault.status === "missing" ? (
                <EmptyState
                    description={words.missingDescription}
                    icon="vault"
                    size="panel"
                    title={words.missingTitle}
                />
            ) : (
                <div
                    className="happy-vault__body"
                    onDragEnd={dragEnd}
                    onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                            dropShow(null);
                    }}
                    onDragOver={(event) => {
                        const target = dropTargetOf(event);
                        dropShow(target?.element ?? null);
                        if (!target) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect =
                            vaultDragKind(event.dataTransfer) === "entry" ? "move" : "copy";
                    }}
                    onDragStart={(event) => {
                        const row = (event.target as Element).closest<HTMLElement>(
                            "[data-vault-entry]",
                        );
                        const id = row?.dataset.vaultEntry as HappyAgentVaultItemId | undefined;
                        if (id === undefined) return;
                        dragged.current = id;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData(VAULT_ENTRY_DRAG_TYPE, id);
                    }}
                    onDrop={(event) => {
                        const target = dropTargetOf(event);
                        const kind = vaultDragKind(event.dataTransfer);
                        dragEnd();
                        if (!target) return;
                        event.preventDefault();
                        if (kind === "entry") {
                            const id = event.dataTransfer.getData(VAULT_ENTRY_DRAG_TYPE);
                            if (id) props.onItemMove(id as HappyAgentVaultItemId, target.folderId);
                            return;
                        }
                        void vaultDroppedFiles(event.dataTransfer).then((files) => {
                            if (files.length > 0) props.onFilesUpload(target.folderId, files);
                        });
                    }}
                >
                    {back === undefined ? null : (
                        <nav aria-label={words.whereYouAre} className="happy-vault__bar">
                            <Button
                                aria-label={back.label}
                                className="happy-vault__back"
                                icon="chevron-left"
                                iconOnly
                                onClick={back.go}
                                size="small"
                                title={back.label}
                                variant="ghost"
                            />
                            <span className="happy-vault__crumbs">
                                {vault.crumbs.map((crumb, index) => {
                                    const current =
                                        index === vault.crumbs.length - 1 &&
                                        !inTrash &&
                                        preview === undefined;
                                    return (
                                        <span
                                            className="happy-vault__crumb-step"
                                            key={crumb.id ?? ""}
                                        >
                                            {index === 0 ? null : <CrumbSeparator />}
                                            <button
                                                aria-current={current ? "location" : undefined}
                                                className="happy-vault__crumb"
                                                data-vault-drop={crumb.id ?? ""}
                                                onClick={() => props.onFolderOpen(crumb.id)}
                                                title={crumbName(crumb)}
                                                type="button"
                                            >
                                                {crumbName(crumb)}
                                            </button>
                                        </span>
                                    );
                                })}
                                {inTrash || preview !== undefined ? (
                                    <span className="happy-vault__crumb-step">
                                        <CrumbSeparator />
                                        <span
                                            aria-current="location"
                                            className="happy-vault__crumb"
                                            data-static=""
                                        >
                                            {preview !== undefined
                                                ? happyAgentVaultNameShown(
                                                      preview.file?.name ??
                                                          preview.path.slice(
                                                              preview.path.lastIndexOf("/") + 1,
                                                          ),
                                                      vault.artifactsPlain,
                                                  )
                                                : words.trash}
                                        </span>
                                    </span>
                                ) : null}
                            </span>
                        </nav>
                    )}
                    {preview ? (
                        <div className="happy-vault__preview">
                            {notices}
                            <VaultPreviewPane
                                artifactsPlain={vault.artifactsPlain}
                                items={vault.items}
                                names={names}
                                now={props.now}
                                onDownload={props.onItemDownload}
                                {...(props.onImageCopy ? { onImageCopy: props.onImageCopy } : {})}
                                onHistoryMoreLoad={props.onHistoryMoreLoad}
                                onPanelChange={props.onPreviewPanelChange}
                                onTrashRestore={props.onTrashRestore}
                                onVersionPinnedChange={props.onVersionPinnedChange}
                                onVersionRestore={props.onVersionRestore}
                                onVersionSelect={props.onPreviewVersionSelect}
                                preview={preview}
                                {...(props.renderPage ? { renderPage: props.renderPage } : {})}
                                {...(props.genUi ? { genUi: props.genUi } : {})}
                                rootName={props.surface.name}
                                zone={zone}
                            />
                        </div>
                    ) : (
                        listing()
                    )}
                </div>
            )}
            {menu ? (
                <ContextMenu
                    items={menuItems(menu.entry)}
                    onClose={() => setMenu(undefined)}
                    onSelect={menuSelect}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
            {dialog?.kind === "folderCreate" ? (
                <VaultNameDialog
                    action={t().common.action.create}
                    initialName=""
                    kind="folder"
                    onClose={props.onDialogClose}
                    onSubmit={(name) =>
                        dialog.role === null
                            ? props.onFolderCreate(name)
                            : props.onFolderCreate(name, dialog.role)
                    }
                    title={dialog.role === "skills" ? words.newSkillsFolder : words.newFolder}
                    {...(dialog.role === "skills" ? { note: vaultSkillsNote() } : {})}
                />
            ) : dialog?.kind === "rename" ? (
                <VaultNameDialog
                    action={t().common.action.rename}
                    initialName={dialog.name}
                    key={dialog.itemId}
                    kind={renamed?.kind ?? "file"}
                    onClose={props.onDialogClose}
                    onSubmit={(name) => props.onItemRename(dialog.itemId, name)}
                    title={
                        renamed?.kind === "folder"
                            ? words.renameFolder
                            : renamed?.kind === "artifact" && !vault.artifactsPlain
                              ? words.renameApp
                              : words.renameFile
                    }
                />
            ) : dialog?.kind === "move" && moved !== undefined ? (
                <VaultMoveDialog
                    artifactsPlain={vault.artifactsPlain}
                    folders={vault.children}
                    item={moved}
                    key={dialog.itemId}
                    onClose={props.onDialogClose}
                    onSubmit={(folderId) => props.onItemMove(dialog.itemId, folderId)}
                    rootName={props.surface.name}
                />
            ) : dialog?.kind === "settings" ? (
                <VaultSettingsDialog
                    onClose={props.onDialogClose}
                    onSave={(retention) => {
                        props.onRetentionChange(retention);
                        props.onDialogClose();
                    }}
                    settings={vault.settings}
                />
            ) : null}
        </div>
    );
}

function CrumbSeparator() {
    return (
        <span aria-hidden="true" className="happy-vault__crumb-separator">
            <Icon name="chevron-right" size={12} />
        </span>
    );
}

/**
 * What the Share sheet shares for an item in a vault: a file's link by its
 * path from the vault's root, which opens it there, or a folder's, which
 * opens the vault.
 */
function vaultItemShareTarget(
    vault: HappyAgentVaultSnapshot,
    entry: HappyAgentVaultItem,
    linkHost: HappyAgentVaultLinkHost | undefined,
): HappyAgentShareTarget {
    const names: string[] = [];
    for (
        let at: HappyAgentVaultItem | undefined = entry;
        at !== undefined && names.length < 128;
        at = at.parentId === null ? undefined : vault.items.get(at.parentId)
    )
        names.unshift(at.name);
    const title = happyAgentVaultNameShown(entry.name, vault.artifactsPlain);
    if (entry.kind !== "folder")
        try {
            return {
                kind: "file",
                title,
                url: formatHappyVaultFileUrl({
                    vaultId: vault.surfaceId,
                    path: names.join("/"),
                    host: linkHost ?? "surfaces",
                }),
            };
        } catch {
            // A name the link grammar cannot write shares its vault instead.
        }
    return linkHost === undefined
        ? { kind: "surface", title, url: `happy://surfaces/${vault.surfaceId}` }
        : { kind: "vault", title, url: happyAgentVaultUrl(vault.surfaceId, linkHost) };
}
