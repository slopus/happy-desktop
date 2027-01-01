import {
    useContext,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactNode,
} from "react";
import {
    happyAgentArtifactBackground,
    happyAgentArtifactCollaborative,
    happyAgentArtifactMarkdownDiffOffered,
    happyAgentArtifactReferenceResolve,
    type HappyAgentArtifact,
    type HappyAgentArtifactContent,
    type HappyAgentArtifactDeletion,
    type HappyAgentArtifactFileLink,
    type HappyAgentArtifactId,
    type HappyAgentArtifactLive,
    type HappyAgentArtifactMarkdownView,
    type HappyAgentArtifactMemoryAccess,
    type HappyAgentArtifactRename,
    type HappyAgentArtifactVersion,
    type HappyAgentArtifactViewerSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { PersonOpenButton } from "../../PersonOpen";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { GenUiArtifact } from "../../genUi/GenUiArtifact";
import { HtmlPreviewFrame } from "../../HtmlPreviewFrame";
import { Icon } from "../../Icon";
import type { HtmlPreviewRenderer } from "../../htmlPreview";
import type { PageCapture } from "../../pageCapture";
import { PageGuestOver, type PageGuestRetention } from "../../pageGuest";
import { PageCaptureButtons } from "../../PageCaptureButtons";
import { ImageViewer } from "../../ImageViewer";
import {
    FileHeaderActions,
    useFileActionRunner,
    useFileMenu,
    type FileMenuActions,
} from "../../FileMenu";
import { LinkCopyContext } from "../../LinkContextMenu";
import { ShareOpenContext } from "../../ShareOpenContext";
import { shareMenuItem } from "../../shareMenu";
import { Lightbox } from "../../Lightbox";
import { MarkdownDiff } from "../../MarkdownDiff";
import { markdownDiffCompute } from "../../markdownDiffModel";
import { MarkdownDocument, type MarkdownDocumentReferences } from "../../MarkdownDocument";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { PaneHeader, type PaneHeaderChrome, type PaneHeaderRename } from "../../PaneControls";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import { Tooltip } from "../../Tooltip";
import { VideoViewer } from "../../VideoViewer";
import { ModelViewer } from "../../ModelViewer";
import { modelFormatOf } from "../../modelViewer/modelFormat";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import {
    ArtifactTypeGlyph,
    artifactFileName,
    artifactMadeBy,
    artifactSizeText,
    type HappyAgentArtifactLabels,
} from "./artifactPresentation";
import { ArtifactHeader } from "./ArtifactHeader";
import { ArtifactLivePage, type ArtifactLiveRenderer } from "./ArtifactLivePage";
import { genUiArtifactHost, type GenUiInlineHost } from "./genUiInlineHost";
import { HappyAgentArtifactHtmlFrame } from "./HappyAgentArtifactHtmlFrame";
import type { MessageReferences } from "../../messageReferences";
import type { FileLinkOpenHandler } from "../../fileReference";
import { escapeLayerRegister } from "../../escapeLayers";

export interface HappyAgentArtifactViewerProps {
    /** The open artifact, its history, and the version on screen, as the viewer store holds them. */
    viewer: HappyAgentArtifactViewerSnapshot;
    labels: HappyAgentArtifactLabels;
    onVersionSelect: (number: number) => void;
    /** Shows a Markdown version as its diff against the version before it, or as the document. */
    onMarkdownViewSelect: (view: HappyAgentArtifactMarkdownView) => void;
    /** Reads the next page of older versions. */
    onVersionsLoadMore: () => void;
    /** Deleting the artifact; absent, none is offered, as for one that is its task's to delete. */
    deletion?: {
        readonly onRequest: () => void;
        readonly onCancel: () => void;
        readonly onConfirm: () => void;
    };
    /**
     * Saves one file of the version on screen. A link in the artifact to another
     * of its files lands here too: the file is the artifact's, and there is no
     * page here to navigate to.
     */
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
    /** Puts one of the version's pictures on the clipboard. Absent, pictures offer only saving. */
    onFileImageCopy?: (link: HappyAgentArtifactFileLink) => Promise<void>;
    /**
     * Leaves the viewer for wherever it was opened from. Absent where there is
     * nowhere to go back to, such as a tab, which its own close button ends.
     */
    onBack?: () => void;
    /**
     * Whether the versions column starts out shown. It starts hidden: the
     * artifact comes first, and the History button brings the column up.
     */
    defaultHistoryShown?: boolean;
    /**
     * Drawn as a tab's content — beside a chat in the side panel, or as a tab
     * of the main content — under a strip that is already the window's header
     * row, so the viewer's own header is a slim toolbar.
     */
    tab?: boolean;
    /**
     * Drawn as a tab of a pane that brings its own chrome: the viewer's header
     * is the pane's one row then, holding the pane's menu rows and close, and
     * the viewer's content starts directly under it.
     */
    pane?: PaneHeaderChrome;
    /**
     * Draws the artifact as what a page of its owner's holds, a task's: under
     * that page's header, which has the name, picture and sharing, and gets the
     * `tools` of the version on screen. The viewer then has no header and no
     * control over the artifact itself.
     */
    page?: (parts: { readonly tools: ReactNode; readonly content: ReactNode }) => ReactNode;
    /**
     * The host's isolated guest for an HTML version served as a site. Absent
     * where the host has none, in which case the viewer never holds a site.
     */
    renderPage?: HtmlPreviewRenderer;
    /**
     * The host's browser for a live artifact's page, bound to the network the
     * artifact was made on and a profile of the artifact's own. Absent where
     * the host has none, in which case the viewer names the page's address.
     */
    renderLive?: ArtifactLiveRenderer;
    /**
     * Opens the live page on screen as a browser tab bound to the artifact,
     * where it has the browser's own toolbar. Absent where there is no tab
     * to open it in.
     */
    onLiveOpen?: (live: HappyAgentArtifactLive) => void;
    /**
     * Reads and opens the `happy://` links to Happy entities a Markdown
     * version carries, as a message's do. Absent, each reads as its label.
     */
    entities?: MessageReferences;
    /**
     * Opens a `happy://` or `happy-file://` file link a Markdown version
     * carries: a file in an agent's or workspace's folder. Absent, each reads
     * as its label.
     */
    onFileLinkOpen?: FileLinkOpenHandler;
    /**
     * Runs what a Gen UI version's controls ask for. Absent, they report
     * nowhere: the viewer has no conversation of its own to send to.
     */
    genUi?: GenUiInlineHost;
    /**
     * The live editor of a document, todo list, or calendar, drawn as the
     * artifact's content under this header. Absent, the viewer says it opens
     * in its editor.
     */
    editor?: ReactNode;
    /** Who else is looking at the artifact, as a `ViewerStack`. */
    viewers?: ReactNode;
    /**
     * Where a screenshot or recording of a page or live page goes, such as
     * the draft of the conversation beside it. Absent, neither is offered.
     */
    capture?: {
        onCaptured(file: File): void;
        /** Where that is, said after "Take a screenshot", such as "for the chat". */
        readonly destination?: string;
    };
    /**
     * Renames a document, todo list, or calendar; how that stands is the
     * viewer snapshot's `rename`. Absent, none is offered.
     */
    rename?: {
        readonly onOpen: () => void;
        readonly onCancel: () => void;
        readonly onSubmit: (title: string) => void;
    };
    /**
     * Answers an app's ask to change the team's memory as the reader, and
     * takes the answer back; how it stands is the snapshot's `memoryAccess`.
     * Absent, nothing is asked or shown.
     */
    /**
     * Changes or takes away the artifact's own icon, offered in its `…` menu
     * where the server keeps them. `set` says it wears one now.
     */
    icon?: {
        readonly set: boolean;
        readonly onChange: () => void;
        readonly onRemove: () => void;
        /**
         * Opens the picker of its name and icon instead, as one Edit item, where the
         * server gives artifacts every kind (`capabilities.entityAvatarsEverywhere`).
         */
        readonly onEdit?: () => void;
        /** False where the server says the reader may not change it: Edit is greyed out. */
        readonly editable?: boolean;
    };
    memoryAccess?: {
        readonly onAllow: () => void;
        readonly onDecline: () => void;
        readonly onRevoke: () => void;
        readonly onErrorDismiss: () => void;
    };
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentArtifactViewer — one artifact: what it is, where it was made and by
 * whom, every version of it, and the version on screen shown the way its type
 * reads best.
 *
 * Every file it shows comes from one numbered version, so a page and the
 * pictures it names can never come from two different versions. The history
 * beside it picks which version that is; picking the newest follows the newest
 * again as the artifact changes. A Markdown version with one before it can be
 * read as a rendered diff against that version, or as the document alone.
 * Deleting asks first, and names the version it is deleting so a change made
 * meanwhile is not deleted unseen.
 *
 * A page that declares itself an app fills the slot edge to edge and never
 * scrolls as a page, and the header offers to show it full screen: the slot
 * alone takes the screen, Escape or the window's own control brings it back,
 * and a hint says so for a moment as it opens.
 */
export function HappyAgentArtifactViewer(props: HappyAgentArtifactViewerProps) {
    // Where the picker edits its name and icon, the name is changed there alone.
    const renameShown = props.icon?.onEdit ? undefined : props.rename;
    const words = t().content.artifactViewer;
    const untitled = t().content.untitled;
    const viewer = props.viewer;
    const [historyShown, setHistoryShown] = useState(props.defaultHistoryShown ?? false);
    const state = viewer.artifact;
    const artifact = state.type === "ready" ? state.value : undefined;
    const shown = artifact ? (viewer.versionSelected ?? artifact.latestVersion) : 0;
    // Which picture of a series is large: the header saves and copies that one,
    // and a new version starts again from the first.
    const [galleryAt, setGalleryAt] = useState<{ version: number; index: number }>();
    const galleryIndex = galleryAt?.version === shown ? galleryAt.index : 0;
    const fileActions =
        artifact?.status === "active"
            ? artifactFileActions(viewer.content, viewer.files, galleryIndex, pictureSave(props))
            : {};
    const fileRunner = useFileActionRunner(
        `${artifact?.id ?? ""}:${String(shown)}:${String(galleryIndex)}`,
    );
    // Edited live, together: its versions hold only a placeholder, so there is
    // no history to read and the editor is the content.
    const collaborative =
        artifact?.status === "active" && happyAgentArtifactCollaborative(artifact.type);
    const diffOffered =
        artifact?.status === "active" &&
        happyAgentArtifactMarkdownDiffOffered(artifact.type, shown);
    // Checked again where it becomes a style: a snapshot can be built by hand.
    const background = happyAgentArtifactBackground(viewer.version?.background);
    const app =
        artifact?.status === "active" &&
        viewer.content.type === "html" &&
        viewer.content.pageMode === "app";
    // The slot is what goes full screen, so the page keeps its guest, its
    // state, and its place; the window only reports when it went and came back.
    const stage = useRef<HTMLDivElement | null>(null);
    // A page in a view that can be moved is drawn in a box of its own over the
    // slot, and that box goes full screen in the slot's place.
    const guestFrame = useRef<HTMLElement | undefined>(undefined);
    const [guestFrameShown, setGuestFrameShown] = useState<HTMLElement | undefined>(undefined);
    const guestFrameReady: PageGuestRetention["frameReady"] = (frame, ended) => {
        if (ended && guestFrame.current !== ended) return;
        guestFrame.current = frame;
        setGuestFrameShown(frame);
    };
    const [fullScreen, setFullScreen] = useState(false);
    // The host's capture of the page on screen, while there is one.
    const [pageCapture, pageCaptureSet] = useState<PageCapture | undefined>(undefined);
    const captureOffered =
        props.capture !== undefined &&
        artifact?.status === "active" &&
        ((viewer.content.type === "html" && viewer.content.page.kind === "site") ||
            viewer.content.type === "live");
    const stageAttach = (node: HTMLDivElement | null) => {
        stage.current = node;
        if (!node) return;
        // While the slot is full screen it is the innermost thing up, so it
        // takes Escape from wherever focus is in the window. Escape typed into
        // the page reaches the page's engine (`escapePressed`); an engine that
        // already leaves full screen on Escape has left it by now.
        let escape: (() => void) | undefined;
        const changed = () => {
            const screen = guestFrame.current ?? node;
            const full = document.fullscreenElement === screen;
            setFullScreen(full);
            escape?.();
            escape = full
                ? escapeLayerRegister(screen, "menu", () => {
                      if (document.fullscreenElement === screen)
                          document.exitFullscreen().catch(() => undefined);
                  })
                : undefined;
        };
        document.addEventListener("fullscreenchange", changed);
        return () => {
            document.removeEventListener("fullscreenchange", changed);
            escape?.();
            stage.current = null;
        };
    };
    const fullScreenEnter = () => {
        const screen = guestFrame.current ?? stage.current;
        // The box over the slot takes the colour the version is shown on along.
        if (screen && screen === guestFrame.current)
            screen.style.backgroundColor = stage.current?.style.backgroundColor ?? "";
        screen?.requestFullscreen().catch(() => undefined);
    };
    const fullScreenShown = () =>
        document.fullscreenElement !== null &&
        document.fullscreenElement === (guestFrame.current ?? stage.current);
    const fullScreenExit = () => {
        if (fullScreenShown()) document.exitFullscreen().catch(() => undefined);
    };
    // An app's own exit, `window.happyApp.close()`: out of full screen if it
    // is there, otherwise back from the viewer, as the header's arrow goes.
    // A tab has no way back of its own; its close button is the tab's.
    const onBack = props.onBack;
    const appClose = () => {
        if (fullScreenShown()) fullScreenExit();
        else onBack?.();
    };
    const live =
        artifact?.status === "active" && viewer.content.type === "live"
            ? viewer.content.live
            : undefined;
    const onLiveOpen = props.onLiveOpen;
    const memoryActions = props.memoryAccess;
    const memoryAccess =
        artifact?.status === "active" &&
        memoryActions !== undefined &&
        viewer.memoryAccess.phase === "ready"
            ? viewer.memoryAccess
            : undefined;
    // The menu says what the app may do with memory wherever the page asks,
    // or the reader once let it, and is where they change their mind.
    const memoryToggle =
        memoryAccess &&
        memoryActions &&
        (memoryAccess.requested || memoryAccess.grant?.access === "write")
            ? {
                  allowed: memoryAccess.grant?.access === "write",
                  busy: memoryAccess.saving,
                  onToggle: () =>
                      memoryAccess.grant?.access === "write"
                          ? memoryActions.onRevoke()
                          : memoryActions.onAllow(),
              }
            : undefined;
    const artifactMark = artifact ? (
        <PersonOpenButton
            name={props.labels.author(artifact.createdBy)}
            userId={
                artifact.createdBy.kind === "user"
                    ? (artifact.createdBy.userId ?? undefined)
                    : undefined
            }
        >
            <Avatar
                {...props.labels.face(artifact.createdBy)}
                size="xs"
                title={props.labels.author(artifact.createdBy)}
            />
        </PersonOpenButton>
    ) : null;
    const artifactTools = artifact ? (
        <>
            {props.viewers}
            {captureOffered && props.capture ? (
                <PageCaptureButtons
                    {...(pageCapture ? { capture: pageCapture } : {})}
                    {...(props.capture.destination
                        ? { destination: props.capture.destination }
                        : {})}
                    onCaptured={props.capture.onCaptured}
                />
            ) : null}
            {/* The one control of the artifact's own kind,
                                    before the link and `…`, which every
                                    artifact has and which never move. */}
            {diffOffered ? (
                <SegmentedControl
                    aria-label={words.markdownView}
                    data-testid="happy-agent-artifact-markdown-view"
                    onChange={(value) =>
                        props.onMarkdownViewSelect(value === "diff" ? "diff" : "document")
                    }
                    segments={[
                        {
                            value: "diff",
                            label: words.diff,
                            title: words.changesSince({ number: String(shown - 1) }),
                        },
                        {
                            value: "document",
                            label:
                                shown === artifact.latestVersion
                                    ? words.latest
                                    : t().content.artifacts.version({ number: String(shown) }),
                        },
                    ]}
                    size="small"
                    value={viewer.markdownView}
                />
            ) : null}
            {app ? (
                <Button
                    data-testid="happy-agent-artifact-full-screen"
                    icon="full-screen"
                    onClick={fullScreenEnter}
                    size="small"
                    title={words.fullScreenTitle}
                    variant="ghost"
                >
                    {words.fullScreen}
                </Button>
            ) : null}
            <FileHeaderActions
                actions={fileActions}
                runner={fileRunner}
                testIdPrefix="happy-agent-artifact"
            />
        </>
    ) : null;
    const { page, deletion } = props;
    const drawn = (
        <div
            className={["happy-agent-artifact-viewer", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-artifact-viewer"
            // What it shows reads down the content column, and which column:
            // a header that lines its name up with the text reads it.
            data-column={
                viewer.content.type === "markdown" ||
                viewer.content.type === "collaborative" ||
                viewer.content.type === "gen_ui"
                    ? viewer.content.type
                    : undefined
            }
            data-pane={props.pane ? "" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {artifact ? (
                <>
                    {page ? null : props.pane ? (
                        artifact.status === "active" ? (
                            <ArtifactLinkAndMore
                                artifactId={artifact.id}
                                shareTitle={artifact.title}
                                deleting={viewer.deletion.phase !== "idle"}
                                history={
                                    collaborative
                                        ? undefined
                                        : {
                                              shown: historyShown,
                                              onToggle: () => setHistoryShown(!historyShown),
                                          }
                                }
                                {...(collaborative && renameShown
                                    ? {
                                          rename: {
                                              busy: viewer.rename.phase !== "closed",
                                              onOpen: renameShown.onOpen,
                                          },
                                      }
                                    : {})}
                                {...(live && onLiveOpen
                                    ? { onLiveOpen: () => onLiveOpen(live) }
                                    : {})}
                                {...(memoryToggle ? { memory: memoryToggle } : {})}
                                {...(props.icon ? { icon: props.icon } : {})}
                                {...(deletion ? { onDelete: deletion.onRequest } : {})}
                                pane={{
                                    chrome: props.pane,
                                    mark: artifactMark,
                                    title: artifact.title || untitled,
                                    before: artifactTools,
                                    ...(collaborative && renameShown
                                        ? {
                                              rename: {
                                                  editing: viewer.rename.phase !== "closed",
                                                  saving: viewer.rename.phase === "pending",
                                                  ...(viewer.rename.phase === "failed"
                                                      ? { error: viewer.rename.error.message }
                                                      : {}),
                                                  label: words.renameType({ type: artifact.type }),
                                                  onOpen: renameShown.onOpen,
                                                  onCancel: renameShown.onCancel,
                                                  onSubmit: renameShown.onSubmit,
                                              },
                                          }
                                        : {}),
                                }}
                            />
                        ) : (
                            <PaneHeader
                                chrome={props.pane}
                                label={artifact.title || untitled}
                                mark={artifactMark}
                                title={artifact.title || untitled}
                            />
                        )
                    ) : (
                        <ArtifactHeader
                            className="happy-agent-artifact-viewer__header"
                            {...(props.tab ? { compact: true } : {})}
                            mark={artifactMark}
                            subtitle={words.subtitle({
                                kind: app
                                    ? words.app
                                    : t().content.artifactType({ type: artifact.type }),
                                author: props.labels.author(artifact.createdBy),
                            })}
                            title={artifact.title || untitled}
                            trailing={
                                <>
                                    {artifactTools}
                                    {artifact.status === "active" ? (
                                        <ArtifactLinkAndMore
                                            artifactId={artifact.id}
                                            shareTitle={artifact.title}
                                            deleting={viewer.deletion.phase !== "idle"}
                                            history={
                                                collaborative
                                                    ? undefined
                                                    : {
                                                          shown: historyShown,
                                                          onToggle: () =>
                                                              setHistoryShown(!historyShown),
                                                      }
                                            }
                                            {...(collaborative && renameShown
                                                ? {
                                                      rename: {
                                                          busy: viewer.rename.phase !== "closed",
                                                          onOpen: renameShown.onOpen,
                                                      },
                                                  }
                                                : {})}
                                            {...(live && onLiveOpen
                                                ? { onLiveOpen: () => onLiveOpen(live) }
                                                : {})}
                                            {...(memoryToggle ? { memory: memoryToggle } : {})}
                                            {...(props.icon ? { icon: props.icon } : {})}
                                            {...(deletion ? { onDelete: deletion.onRequest } : {})}
                                        />
                                    ) : null}
                                </>
                            }
                        />
                    )}
                    {viewer.versionSelected !== undefined &&
                    artifact.status === "active" &&
                    !collaborative ? (
                        <ArtifactOlder
                            labels={props.labels}
                            onLatestShow={() => props.onVersionSelect(artifact.latestVersion)}
                            {...(viewer.version ? { version: viewer.version } : {})}
                            versionSelected={viewer.versionSelected}
                        />
                    ) : null}
                    <div
                        className="happy-agent-artifact-viewer__main"
                        data-happy-desktop-ui="happy-agent-artifact-viewer-main"
                    >
                        {/* The slot the version is shown in. It paints nothing of
                            its own, so the surface shows through, unless the
                            version names a colour to be shown on. */}
                        <div
                            className="happy-agent-artifact-viewer__body"
                            data-happy-desktop-ui="happy-agent-artifact-viewer-body"
                            data-page-mode={app ? "app" : undefined}
                            ref={stageAttach}
                            style={
                                background && artifact.status === "active"
                                    ? { backgroundColor: background }
                                    : undefined
                            }
                        >
                            {artifact.status === "deleted" ? (
                                <EmptyState
                                    description={deletedSentence(artifact, props.labels)}
                                    icon="trash"
                                    size="panel"
                                    title={words.deletedTitle}
                                />
                            ) : collaborative && props.editor !== undefined ? (
                                props.editor
                            ) : (
                                <ArtifactContent
                                    artifactId={artifact.id}
                                    content={viewer.content}
                                    diff={diffOffered && viewer.markdownView === "diff"}
                                    {...(props.entities ? { entities: props.entities } : {})}
                                    {...(props.onFileLinkOpen
                                        ? { onFileLinkOpen: props.onFileLinkOpen }
                                        : {})}
                                    files={viewer.files}
                                    key={viewer.version?.number ?? 0}
                                    onFileDownload={props.onFileDownload}
                                    {...(props.onFileImageCopy
                                        ? { onFileImageCopy: props.onFileImageCopy }
                                        : {})}
                                    gallerySelected={galleryIndex}
                                    onGallerySelect={(index) =>
                                        setGalleryAt({ version: shown, index })
                                    }
                                    {...(fullScreen ? { escapePressed: fullScreenExit } : {})}
                                    {...(app ? { closeRequested: appClose } : {})}
                                    {...(props.renderPage ? { renderPage: props.renderPage } : {})}
                                    {...(props.renderLive ? { renderLive: props.renderLive } : {})}
                                    guestFrameReady={guestFrameReady}
                                    {...(props.genUi ? { genUi: props.genUi } : {})}
                                    {...(props.capture ? { captureReady: pageCaptureSet } : {})}
                                    title={artifact.title}
                                />
                            )}
                            {memoryAccess && memoryActions ? (
                                <PageGuestOver frame={guestFrameShown}>
                                    <ArtifactMemoryPrompt
                                        access={memoryAccess}
                                        onAllow={memoryActions.onAllow}
                                        onDecline={memoryActions.onDecline}
                                        onErrorDismiss={memoryActions.onErrorDismiss}
                                    />
                                </PageGuestOver>
                            ) : null}
                            {fullScreen ? (
                                <PageGuestOver frame={guestFrameShown}>
                                    <div
                                        className="happy-agent-artifact-viewer__full-screen-hint"
                                        data-happy-desktop-ui="happy-agent-artifact-full-screen-hint"
                                        role="status"
                                    >
                                        {words.fullScreenHint}
                                    </div>
                                </PageGuestOver>
                            ) : null}
                        </div>
                        {artifact.status === "active" && !collaborative && historyShown ? (
                            <ArtifactHistory
                                artifact={artifact}
                                labels={props.labels}
                                onFileDownload={props.onFileDownload}
                                onVersionSelect={props.onVersionSelect}
                                onVersionsLoadMore={props.onVersionsLoadMore}
                                viewer={viewer}
                            />
                        ) : null}
                    </div>
                    {/* A pane's header renames the artifact where its name stands. */}
                    {viewer.rename.phase === "closed" || !renameShown || props.pane ? null : (
                        <ArtifactRenameDialog
                            rename={viewer.rename}
                            title={artifact.title}
                            type={artifact.type}
                            onCancel={renameShown.onCancel}
                            onSubmit={renameShown.onSubmit}
                        />
                    )}
                    {viewer.deletion.phase === "idle" || !deletion ? null : (
                        <ArtifactDeleteDialog
                            deletion={viewer.deletion}
                            onCancel={deletion.onCancel}
                            onConfirm={deletion.onConfirm}
                            title={artifact.title}
                        />
                    )}
                </>
            ) : (
                <>
                    {page ? null : props.pane ? (
                        <PaneHeader chrome={props.pane} label={words.artifact} />
                    ) : (
                        <ArtifactHeader
                            className="happy-agent-artifact-viewer__header"
                            {...(props.tab ? { compact: true } : {})}
                            title={words.artifact}
                        />
                    )}
                    {state.type === "missing" ? (
                        <EmptyState
                            description={
                                page ? t().documents.artifactGone : words.notFoundDescription
                            }
                            icon="package"
                            size="panel"
                            title={words.notFoundTitle}
                        />
                    ) : state.type === "error" ? (
                        <EmptyState
                            description={state.error.message}
                            icon="alert"
                            size="panel"
                            title={words.unreadableTitle}
                        />
                    ) : (
                        <EmptyState
                            description={words.loadingDescription}
                            icon="clock"
                            size="panel"
                            title={words.loadingTitle}
                        />
                    )}
                </>
            )}
        </div>
    );
    if (!page) return drawn;
    const tools =
        artifact?.status === "active" ? (
            <>
                {artifactTools}
                {memoryToggle ? (
                    <MenuButton
                        align="end"
                        data-testid="happy-agent-artifact-more"
                        icon="more"
                        items={[memoryMenuItem(memoryToggle)]}
                        label={words.moreActions}
                        onSelect={memoryToggle.onToggle}
                        overlay
                        placement="below"
                        size="small"
                        variant="ghost"
                    />
                ) : null}
                <Tooltip label={words.history} placement="bottom">
                    <Button
                        aria-label={words.history}
                        aria-pressed={historyShown}
                        data-testid="happy-agent-artifact-history-toggle"
                        icon="history"
                        iconOnly
                        onClick={() => setHistoryShown(!historyShown)}
                        size="small"
                        variant={historyShown ? "secondary" : "ghost"}
                    />
                </Tooltip>
            </>
        ) : null;
    return page({ tools, content: drawn });
}

/** The menu row that says, and changes, whether the app may change memory as the reader. */
function memoryMenuItem(memory: { readonly allowed: boolean; readonly busy: boolean }): MenuItem {
    return {
        kind: "item",
        id: MORE_MEMORY,
        label: t().content.artifactViewer.canChangeMemory,
        icon: "spark",
        toggle: true,
        checked: memory.allowed,
        ...(memory.busy ? { disabled: true } : {}),
    };
}

const MORE_LINK = "artifact-link";
const MORE_HISTORY = "artifact-history";
const MORE_RENAME = "artifact-rename";
const MORE_ICON_CHANGE = "artifact-icon-change";
const MORE_ICON_REMOVE = "artifact-icon-remove";
/** Opens the picker of the artifact's name and icon. */
const MORE_ICON_EDIT = "artifact-icon-edit";
const MORE_LIVE_OPEN = "artifact-live-open";
const MORE_MEMORY = "artifact-memory";
const MORE_DELETE = "artifact-delete";
const MORE_SHARE = "artifact-share";

/**
 * The header's last controls: the link icon, which copies the artifact's
 * link, and `…` with what is done to the artifact rather than with the version
 * on screen — copying its link again, showing its versions, renaming a
 * document, todo list, or calendar, opening a live page in a browser tab, and
 * deleting it, which asks first. `…` is the one control at the trailing edge, so it never
 * moves as the controls before it come and go.
 */
function ArtifactLinkAndMore(props: {
    readonly artifactId: HappyAgentArtifactId;
    /** What the artifact is called, for the Share sheet. */
    readonly shareTitle: string;
    /** Absent for an artifact edited live, which keeps no versions to read. */
    readonly history?: { readonly shown: boolean; readonly onToggle: () => void };
    /** A document, todo list, or calendar, renamed in a dialog. */
    readonly rename?: { readonly busy: boolean; readonly onOpen: () => void };
    /** A live page, opened as a browser tab bound to the artifact. */
    readonly onLiveOpen?: () => void;
    /** Whether the app may change memory as the reader, turned on and off here. */
    readonly memory?: {
        readonly allowed: boolean;
        readonly busy: boolean;
        readonly onToggle: () => void;
    };
    /** Changes or takes away the artifact's own icon. */
    readonly icon?: {
        readonly set: boolean;
        readonly onChange: () => void;
        readonly onRemove: () => void;
        readonly onEdit?: () => void;
        readonly editable?: boolean;
    };
    readonly deleting: boolean;
    /** Absent, deleting is not offered. */
    readonly onDelete?: () => void;
    /**
     * Draws the controls as the pane's one header row instead, `…` first and
     * holding the pane's rows too, after the artifact's mark and name.
     */
    readonly pane?: {
        readonly chrome: PaneHeaderChrome;
        readonly mark: ReactNode;
        readonly title: string;
        /** The artifact's other controls, before the link. */
        readonly before: ReactNode;
        /** Renames it where its name stands, rather than in a dialog. */
        readonly rename?: PaneHeaderRename;
    };
}) {
    const words = t().content.artifactViewer;
    const link = useArtifactLinkCopy(props.artifactId);
    const shareOpen = useContext(ShareOpenContext);
    const history = props.history;
    const rename = props.icon?.onEdit ? undefined : props.rename;
    const onLiveOpen = props.onLiveOpen;
    const memory = props.memory;
    const icon = props.icon;
    const items: MenuItem[] = [
        // Share holds the link where it is offered; elsewhere the link is copied alone.
        ...(shareOpen
            ? [shareMenuItem(MORE_SHARE)]
            : link
              ? [
                    {
                        kind: "item" as const,
                        id: MORE_LINK,
                        label: t().common.action.copyLink,
                        icon: "link" as const,
                    },
                ]
              : []),
        ...(history
            ? [
                  {
                      kind: "item" as const,
                      id: MORE_HISTORY,
                      label: words.history,
                      icon: "history" as const,
                      checked: history.shown,
                  },
              ]
            : []),
        ...(rename
            ? [
                  {
                      kind: "item" as const,
                      id: MORE_RENAME,
                      // In a pane the name turns into a field; elsewhere a dialog asks.
                      label: props.pane?.rename ? t().common.action.rename : words.renameEllipsis,
                      icon: "edit" as const,
                      ...(rename.busy ? { disabled: true } : {}),
                  },
              ]
            : []),
        ...(icon?.onEdit
            ? [
                  {
                      kind: "item" as const,
                      id: MORE_ICON_EDIT,
                      label: t().app.menu.edit,
                      icon: "edit" as const,
                      ...(icon.editable === false ? { disabled: true } : {}),
                  },
              ]
            : icon
              ? [
                    {
                        kind: "item" as const,
                        id: MORE_ICON_CHANGE,
                        label: t().app.menu.changeIcon,
                        icon: "image" as const,
                    },
                    ...(icon.set
                        ? [
                              {
                                  kind: "item" as const,
                                  id: MORE_ICON_REMOVE,
                                  label: t().app.menu.removeIcon,
                                  icon: "close" as const,
                              },
                          ]
                        : []),
                ]
              : []),
        ...(onLiveOpen
            ? [
                  {
                      kind: "item" as const,
                      id: MORE_LIVE_OPEN,
                      label: words.openInTab,
                      icon: "open-external" as const,
                  },
              ]
            : []),
        ...(memory ? [memoryMenuItem(memory)] : []),
        ...(props.onDelete &&
        (link || shareOpen || history || rename || icon || onLiveOpen || memory)
            ? [{ kind: "separator" as const }]
            : []),
        ...(props.onDelete
            ? [
                  {
                      kind: "item" as const,
                      id: MORE_DELETE,
                      label: words.deleteEllipsis,
                      icon: "trash" as const,
                      danger: true,
                      ...(props.deleting ? { disabled: true } : {}),
                  },
              ]
            : []),
    ];
    const select = (id: string) => {
        if (id === MORE_SHARE)
            shareOpen?.({
                kind: "artifact",
                title: props.shareTitle,
                url: `happy://artifacts/${props.artifactId}`,
            });
        else if (id === MORE_LINK) link?.copy();
        else if (id === MORE_HISTORY) history?.onToggle();
        else if (id === MORE_RENAME) rename?.onOpen();
        else if (id === MORE_ICON_CHANGE) icon?.onChange();
        else if (id === MORE_ICON_REMOVE) icon?.onRemove();
        else if (id === MORE_ICON_EDIT) icon?.onEdit?.();
        else if (id === MORE_LIVE_OPEN) onLiveOpen?.();
        else if (id === MORE_MEMORY) memory?.onToggle();
        else if (id === MORE_DELETE) props.onDelete?.();
    };
    const linkButton = link ? (
        <Tooltip
            label={link.copied ? t().common.state.copied : t().common.action.copyLink}
            placement="bottom"
        >
            <Button
                aria-label={t().common.action.copyLink}
                data-testid="happy-agent-artifact-link-copy"
                iconOnly
                onClick={link.copy}
                size="small"
                variant="ghost"
            >
                <Icon name={link.copied ? "check" : "link"} size={14} />
            </Button>
        </Tooltip>
    ) : null;
    if (props.pane)
        return (
            <PaneHeader
                chrome={props.pane.chrome}
                className="happy-agent-artifact-viewer__pane-header"
                label={props.pane.title}
                mark={props.pane.mark}
                menu={items}
                menuSelected={history?.shown === true}
                onMenuSelect={select}
                {...(props.pane.rename ? { rename: props.pane.rename } : {})}
                title={props.pane.title}
                tools={
                    <>
                        {props.pane.before}
                        {linkButton}
                    </>
                }
            />
        );
    return (
        <>
            {linkButton}
            <MenuButton
                align="end"
                className="happy-agent-artifact-header__more"
                data-testid="happy-agent-artifact-more"
                icon="more"
                items={items}
                label={words.moreActions}
                selected={history?.shown === true}
                onSelect={select}
                // In the window's overlay lane: a pane's container query
                // contains a fixed backdrop drawn in place, so a press
                // outside the pane would not reach it and close the menu.
                overlay
                placement="below"
                size="small"
                variant="ghost"
            />
        </>
    );
}

/**
 * Asks once, over the bottom of the running app, whether it may change the
 * team's memory as the reader. It floats rather than taking a row, so the page
 * never moves when it comes or goes, and the app keeps running meanwhile. A
 * refusal of the answer is said here too, in the server's words.
 */
export function ArtifactMemoryPrompt(props: {
    readonly title?: string;
    readonly description?: string;
    readonly access: Extract<HappyAgentArtifactMemoryAccess, { readonly phase: "ready" }>;
    readonly onAllow: () => void;
    readonly onDecline: () => void;
    readonly onErrorDismiss: () => void;
}) {
    const words = t().content.artifactViewer;
    const { access } = props;
    const error = access.error;
    const refusedTitle = error?.code === "forbidden" ? words.notAllowed : t().common.state.notSaved;
    if (!access.prompt)
        return error ? (
            <div
                className="happy-agent-artifact-viewer__memory"
                data-happy-desktop-ui="happy-agent-artifact-memory-error"
            >
                <Banner onDismiss={props.onErrorDismiss} title={refusedTitle} tone="danger">
                    {error.message}
                </Banner>
            </div>
        ) : null;
    return (
        <div
            aria-label={words.memoryAccess}
            className="happy-agent-artifact-viewer__memory"
            data-happy-desktop-ui="happy-agent-artifact-memory-prompt"
            role="region"
        >
            <div className="happy-agent-artifact-viewer__memory-card">
                <span className="happy-agent-artifact-viewer__memory-icon">
                    <Icon name="spark" size={16} />
                </span>
                <div className="happy-agent-artifact-viewer__memory-text">
                    <span className="happy-agent-artifact-viewer__memory-title">
                        {props.title ?? words.memoryTitle}
                    </span>
                    <span className="happy-agent-artifact-viewer__memory-message">
                        {props.description ?? words.memoryDescription}
                    </span>
                    {error ? (
                        <span className="happy-agent-artifact-viewer__memory-error" role="alert">
                            {words.memoryError({ title: refusedTitle, message: error.message })}
                        </span>
                    ) : null}
                </div>
                <div className="happy-agent-artifact-viewer__memory-actions">
                    <Button
                        disabled={access.saving}
                        onClick={props.onDecline}
                        size="small"
                        variant="ghost"
                    >
                        {words.dontAllow}
                    </Button>
                    <Button loading={access.saving} onClick={props.onAllow} size="small">
                        {words.allow}
                    </Button>
                </div>
            </div>
        </div>
    );
}

/** How long the copied check stays before the button offers the link again. */
const LINK_COPIED_MS = 1_600;

/**
 * Copies the artifact's link, in the form the window writes for a link that
 * leaves it: its share link. `copied` confirms the copy for a moment. A server
 * with no link that leaves the app offers nothing to copy.
 */
function useArtifactLinkCopy(
    artifactId: HappyAgentArtifactId,
): { readonly copied: boolean; readonly copy: () => void } | undefined {
    const link = useContext(LinkCopyContext)(`happy://artifacts/${artifactId}`);
    const [copied, setCopied] = useState(false);
    const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    if (link === undefined) return undefined;
    const copy = () => {
        navigator.clipboard.writeText(link).then(
            () => {
                setCopied(true);
                if (copiedTimer.current !== undefined) clearTimeout(copiedTimer.current);
                copiedTimer.current = setTimeout(() => {
                    copiedTimer.current = undefined;
                    setCopied(false);
                }, LINK_COPIED_MS);
            },
            // The browser owns clipboard permission; keep the action retryable.
            () => undefined,
        );
    };
    return { copied, copy };
}

function deletedSentence(artifact: HappyAgentArtifact, labels: HappyAgentArtifactLabels): string {
    const words = t().content.artifactViewer;
    const by = artifact.deletedBy ? labels.author(artifact.deletedBy) : words.someone;
    const who = artifactMadeBy(by, labels.source(artifact.deletedSource));
    return artifact.deletedAt === null
        ? words.deletedBy({ who })
        : words.deletedByOn({ who, time: labels.time(artifact.deletedAt) });
}

/**
 * Said only when the reader is looking back at an older version, with the way
 * back to the newest, since everything below then describes a version that is
 * no longer current.
 */
function ArtifactOlder(props: {
    labels: HappyAgentArtifactLabels;
    version?: HappyAgentArtifactVersion;
    versionSelected: number;
    onLatestShow: () => void;
}) {
    const words = t().content.artifactViewer;
    const labels = props.labels;
    const shown = props.versionSelected;
    return (
        <div
            className="happy-agent-artifact-viewer__older"
            data-happy-desktop-ui="happy-agent-artifact-viewer-older"
        >
            <Banner
                action={{ label: words.showLatest, onClick: props.onLatestShow }}
                tone="info"
                title={words.showingVersion({ number: String(shown) })}
            >
                {props.version && props.version.number === shown
                    ? words.olderMadeBy({
                          who: artifactMadeBy(
                              labels.author(props.version.createdBy),
                              labels.source(props.version.source),
                          ),
                          time: labels.time(props.version.createdAt),
                      })
                    : words.olderVersion}
            </Banner>
        </div>
    );
}

/** The version on screen, shown the way its type reads best. */
function ArtifactContent(props: {
    artifactId: HappyAgentArtifactId;
    content: HappyAgentArtifactContent;
    /** A Markdown version is read as its diff against the version before it. */
    diff: boolean;
    entities?: MessageReferences;
    files: readonly HappyAgentArtifactFileLink[];
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
    onFileImageCopy?: (link: HappyAgentArtifactFileLink) => Promise<void>;
    onFileLinkOpen?: FileLinkOpenHandler;
    /** Which picture of a series is shown large, and the way to show another. */
    gallerySelected: number;
    onGallerySelect: (index: number) => void;
    /** Escape was pressed inside a running page; heard only while it is full screen. */
    escapePressed?: () => void;
    /** A running app asked to close; offered only for a page that declared itself one. */
    closeRequested?: () => void;
    renderPage?: HtmlPreviewRenderer;
    renderLive?: ArtifactLiveRenderer;
    genUi?: GenUiInlineHost;
    /** Told of the box the page is drawn in over the layout; see `PageGuestRetention`. */
    guestFrameReady: PageGuestRetention["frameReady"];
    /** The host can take screenshots and recordings of the page shown; `undefined` once it cannot. */
    captureReady?: (capture: PageCapture | undefined) => void;
    title: string;
}): ReactNode {
    const words = t().content.artifactViewer;
    const content = props.content;
    switch (content.type) {
        case "loading":
            return (
                <EmptyState
                    description={words.versionLoadingDescription}
                    icon="clock"
                    size="panel"
                    title={t().common.state.loading}
                />
            );
        case "error":
            return (
                <div className="happy-agent-artifact-viewer__fallback">
                    <Banner tone="danger" title={words.versionErrorTitle}>
                        {content.error.message}
                    </Banner>
                    <ArtifactFileList files={props.files} onFileDownload={props.onFileDownload} />
                </div>
            );
        case "markdown": {
            const fileOf = (path: string) => props.files.find((link) => link.file.path === path);
            const before = content.before;
            const references: MarkdownDocumentReferences = {
                // A picture the diff shows removed may be gone from this
                // version; it is still the earlier version's.
                image: (src) => {
                    const target = happyAgentArtifactReferenceResolve(content.entryPath, src);
                    if (target.type !== "file") return undefined;
                    return (
                        content.files.get(target.path) ??
                        (props.diff ? before?.files.get(target.path) : undefined)
                    );
                },
                link: (href) => {
                    const target = happyAgentArtifactReferenceResolve(content.entryPath, href);
                    return target.type === "file" && content.files.has(target.path)
                        ? target.path
                        : undefined;
                },
            };
            const onFileOpen = (path: string) => {
                const link = fileOf(path);
                if (link) props.onFileDownload(link);
            };
            if (props.diff && before !== undefined && before.text !== content.text)
                return (
                    <MarkdownDiff
                        className="happy-agent-artifact-viewer__markdown"
                        data-testid="happy-agent-artifact-markdown-diff"
                        diff={markdownDiffCompute(before.text, content.text)}
                        {...(props.entities ? { entities: props.entities } : {})}
                        onFileOpen={onFileOpen}
                        {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
                        references={references}
                        // A long document is mostly unchanged, and the diff is
                        // read for the change; a little context stays beside it.
                        unchangedContext={2}
                    />
                );
            const document = (
                <MarkdownDocument
                    className="happy-agent-artifact-viewer__markdown"
                    {...(props.entities ? { entities: props.entities } : {})}
                    onFileOpen={onFileOpen}
                    {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
                    references={references}
                    text={content.text}
                />
            );
            if (!props.diff) return document;
            // Asked for a diff there is none of: say why above the document.
            return (
                <>
                    <div
                        className="happy-agent-artifact-viewer__note"
                        data-happy-desktop-ui="happy-agent-artifact-viewer-note"
                    >
                        <Banner tone="neutral" title={words.noDiffTitle}>
                            {before === undefined
                                ? words.noDiffMissing
                                : words.noDiffSame({ number: String(before.number) })}
                        </Banner>
                    </div>
                    {document}
                </>
            );
        }
        case "html":
            return content.page.kind === "site" ? (
                <HtmlPreviewFrame
                    canvas="none"
                    data-testid="happy-agent-artifact-page"
                    {...(props.escapePressed ? { escapePressed: props.escapePressed } : {})}
                    {...(props.closeRequested ? { closeRequested: props.closeRequested } : {})}
                    {...(props.captureReady ? { captureReady: props.captureReady } : {})}
                    guestFrameReady={props.guestFrameReady}
                    {...(props.renderPage ? { renderContent: props.renderPage } : {})}
                    source={content.page.url}
                />
            ) : (
                <HappyAgentArtifactHtmlFrame
                    assets={content.page.assets}
                    entryPath={content.entryPath}
                    omitted={content.page.omitted}
                    reason={content.page.reason}
                    text={content.page.text}
                    title={props.title || words.webPage}
                />
            );
        case "live":
            return (
                <ArtifactLivePage
                    artifactId={props.artifactId}
                    data-testid="happy-agent-artifact-live"
                    live={content.live}
                    {...(props.captureReady ? { captureReady: props.captureReady } : {})}
                    guestFrameReady={props.guestFrameReady}
                    {...(props.renderLive ? { renderContent: props.renderLive } : {})}
                />
            );
        case "image":
            return <ArtifactPicture image={content.image} save={pictureSave(props)} />;
        case "image_series":
            return (
                <ArtifactGallery
                    images={content.images}
                    onSelectedChange={props.onGallerySelect}
                    save={pictureSave(props)}
                    selected={props.gallerySelected}
                />
            );
        case "video":
            return (
                <VideoViewer
                    content={{ type: "url", url: content.video.url }}
                    name={artifactFileName(content.video.file.path)}
                    tone="immersive"
                />
            );
        case "model": {
            const file = content.model.file;
            const format = modelFormatOf({ mimeType: file.mimeType, name: file.path });
            return (
                <ModelViewer
                    companions={{ path: file.path, files: content.files }}
                    content={
                        format === undefined
                            ? { type: "unavailable" }
                            : { type: "url", url: content.model.url }
                    }
                    data-testid="happy-agent-artifact-model"
                    format={format ?? "glb"}
                    name={artifactFileName(file.path)}
                />
            );
        }
        case "document":
            return content.inlineUrl !== undefined ? (
                <iframe
                    className="happy-agent-artifact-viewer__document"
                    data-happy-desktop-ui="happy-agent-artifact-document"
                    src={content.inlineUrl}
                    title={artifactFileName(content.document.file.path)}
                />
            ) : (
                <div className="happy-agent-artifact-viewer__fallback">
                    <ArtifactFileCard
                        link={content.document}
                        onFileDownload={props.onFileDownload}
                    />
                </div>
            );
        case "gen_ui":
            return (
                <ScrollArea
                    className="happy-agent-artifact-viewer__gen-ui"
                    data-testid="happy-agent-artifact-gen-ui"
                    viewportClassName="happy-agent-artifact-viewer__gen-ui-viewport"
                >
                    <div className="happy-agent-artifact-viewer__gen-ui-column">
                        <GenUiArtifact
                            files={content.files}
                            render={content.render}
                            source={content.source}
                            {...(props.genUi ? genUiArtifactHost(props.genUi) : {})}
                        />
                    </div>
                </ScrollArea>
            );
        case "collaborative":
            // Its owner shows a document, todo list, or calendar in its own
            // live editor; only an owner without one lands here.
            return (
                <div className="happy-agent-artifact-viewer__fallback">
                    <Banner tone="neutral" title={words.editorTitle}>
                        {words.editorText({ kind: content.kind })}
                    </Banner>
                </div>
            );
        case "files":
            return (
                <div className="happy-agent-artifact-viewer__fallback">
                    <Banner tone="neutral" title={words.filesTitle}>
                        {words.filesText}
                    </Banner>
                    <ArtifactFileList files={props.files} onFileDownload={props.onFileDownload} />
                </div>
            );
    }
}

/**
 * The pictures of an image series in the order they were listed, one large
 * with the whole run below it. Which one is large is this surface's own
 * business, and a new version starts again from the first.
 *
 * The bar under the large picture steps through the run, and so do the left
 * and right arrow keys from anywhere in it once the large picture has nothing
 * left to pan; both wrap at either end. A click on the large picture opens the
 * run full screen at it, and stepping there moves the run here too.
 */
function ArtifactGallery(props: {
    images: readonly HappyAgentArtifactFileLink[];
    save: ArtifactPictureSave;
    selected: number;
    onSelectedChange: (index: number) => void;
}) {
    const words = t().content.artifactViewer;
    const selected = props.selected;
    const [fullScreen, setFullScreen] = useState(false);
    const fileMenu = useFileMenu();
    const root = useRef<HTMLDivElement | null>(null);
    const count = props.images.length;
    const index = Math.min(selected, count - 1);
    const shown = props.images[index];
    if (!shown) return <EmptyState icon="image" size="panel" title={words.noPictures} />;
    /** Shows another picture; the run below follows it into view. */
    const select = (next: number, focusThumb = false) => {
        props.onSelectedChange(next);
        const thumb = root.current?.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="happy-agent-artifact-gallery-thumb"]',
        )[next];
        if (thumb === undefined) return;
        if (focusThumb) thumb.focus();
        thumb.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const step = (direction: 1 | -1, focusThumb = false) =>
        select((index + direction + count) % count, focusThumb);
    const keyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        // The large picture keeps an arrow while it has somewhere to pan.
        if (event.defaultPrevented) return;
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        if (direction === 0 || count < 2) return;
        event.preventDefault();
        // A thumbnail that held the focus hands it to the one now shown.
        step(
            direction,
            event.target instanceof Element &&
                event.target.closest(
                    '[data-happy-desktop-ui="happy-agent-artifact-gallery-thumb"]',
                ) !== null,
        );
    };
    return (
        <div
            className="happy-agent-artifact-gallery"
            data-happy-desktop-ui="happy-agent-artifact-gallery"
            onKeyDown={keyDown}
            ref={root}
        >
            <div className="happy-agent-artifact-gallery__stage">
                <ImageViewer
                    {...(count > 1
                        ? {
                              actions: (
                                  <>
                                      <Button
                                          aria-label={words.previousPicture}
                                          iconOnly
                                          onClick={() => step(-1)}
                                          size="small"
                                          variant="ghost"
                                      >
                                          <Ionicon name="chevron-back-outline" size={14} />
                                      </Button>
                                      <span
                                          className="happy-agent-artifact-gallery__position"
                                          data-happy-desktop-ui="happy-agent-artifact-gallery-position"
                                      >
                                          {words.position({ index: index + 1, count })}
                                      </span>
                                      <Button
                                          aria-label={words.nextPicture}
                                          iconOnly
                                          onClick={() => step(1)}
                                          size="small"
                                          variant="ghost"
                                      >
                                          <Ionicon name="chevron-forward-outline" size={14} />
                                      </Button>
                                  </>
                              ),
                          }
                        : {})}
                    adjacentImages={{
                        previous: props.images[(index - 1 + count) % count]?.url,
                        next: props.images[(index + 1) % count]?.url,
                    }}
                    content={{ type: "url", url: shown.url }}
                    name={artifactFileName(shown.file.path)}
                    onContextMenu={fileMenu.onContextMenu(pictureMenu(props.save, shown))}
                    onPictureClick={() => setFullScreen(true)}
                    tone="immersive"
                />
                {fileMenu.menu}
            </div>
            <ScrollArea
                axes="horizontal"
                className="happy-agent-artifact-gallery__strip"
                data-happy-desktop-ui="happy-agent-artifact-gallery-strip"
                viewportClassName="happy-agent-artifact-gallery__strip-viewport"
            >
                <div
                    aria-label={words.seriesPictures}
                    className="happy-agent-artifact-gallery__thumbs"
                    role="group"
                >
                    {props.images.map((image, index) => (
                        <button
                            aria-label={artifactFileName(image.file.path)}
                            aria-pressed={image === shown}
                            className="happy-agent-artifact-gallery__thumb"
                            data-happy-desktop-ui="happy-agent-artifact-gallery-thumb"
                            key={image.file.path}
                            onClick={() => props.onSelectedChange(index)}
                            title={words.positionNamed({
                                index: index + 1,
                                count,
                                name: artifactFileName(image.file.path),
                            })}
                            type="button"
                        >
                            <img
                                alt=""
                                className="happy-agent-artifact-gallery__thumb-image"
                                draggable={false}
                                loading="lazy"
                                src={image.url}
                            />
                        </button>
                    ))}
                </div>
            </ScrollArea>
            {fullScreen ? (
                <ArtifactPicturesFullScreen
                    images={props.images}
                    index={index}
                    save={props.save}
                    onClose={() => setFullScreen(false)}
                    onIndexChange={(next) => select(next)}
                />
            ) : null}
        </div>
    );
}

/** An image artifact's one picture, which opens full screen on a click. */
function ArtifactPicture(props: { image: HappyAgentArtifactFileLink; save: ArtifactPictureSave }) {
    const [fullScreen, setFullScreen] = useState(false);
    const fileMenu = useFileMenu();
    return (
        <>
            <ImageViewer
                content={{ type: "url", url: props.image.url }}
                name={artifactFileName(props.image.file.path)}
                onContextMenu={fileMenu.onContextMenu(pictureMenu(props.save, props.image))}
                onPictureClick={() => setFullScreen(true)}
                tone="immersive"
            />
            {fileMenu.menu}
            {fullScreen ? (
                <ArtifactPicturesFullScreen
                    images={[props.image]}
                    index={0}
                    save={props.save}
                    onClose={() => setFullScreen(false)}
                    onIndexChange={() => undefined}
                />
            ) : null}
        </>
    );
}

/** How the viewer's pictures are saved and copied, from what its host supplied. */
interface ArtifactPictureSave {
    readonly download: (link: HappyAgentArtifactFileLink) => void;
    readonly imageCopy?: (link: HappyAgentArtifactFileLink) => Promise<void>;
}

function pictureSave(props: {
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
    onFileImageCopy?: (link: HappyAgentArtifactFileLink) => Promise<void>;
}): ArtifactPictureSave {
    return {
        download: props.onFileDownload,
        ...(props.onFileImageCopy ? { imageCopy: props.onFileImageCopy } : {}),
    };
}

/** A right-click on one of the viewer's pictures: copy it, or save the original. */
function pictureMenu(save: ArtifactPictureSave, link: HappyAgentArtifactFileLink): FileMenuActions {
    const copy = save.imageCopy;
    return {
        ...(copy ? { imageCopy: () => copy(link) } : {}),
        save: async () => save.download(link),
    };
}

/**
 * What the viewer's header offers for the version on screen: the picture
 * shown, copied or saved; a Markdown version's text copied or its file saved;
 * any other single file saved. An app, a live page, or a version of many files
 * lists its files instead, each with its own way to save.
 */
function artifactFileActions(
    content: HappyAgentArtifactContent,
    files: readonly HappyAgentArtifactFileLink[],
    galleryIndex: number,
    save: ArtifactPictureSave,
): FileMenuActions {
    const saving = (link: HappyAgentArtifactFileLink | undefined): FileMenuActions =>
        link ? { save: async () => save.download(link) } : {};
    const entry = (path: string) => files.find((link) => link.file.path === path);
    switch (content.type) {
        case "image":
            return pictureMenu(save, content.image);
        case "image_series": {
            const link = content.images[Math.min(galleryIndex, content.images.length - 1)];
            return link ? pictureMenu(save, link) : {};
        }
        case "video":
            return saving(content.video);
        case "model":
            return saving(content.model);
        case "document":
            return saving(content.document);
        case "markdown": {
            const text = content.text;
            return {
                textCopy: () => navigator.clipboard.writeText(text),
                ...saving(entry(content.entryPath)),
            };
        }
        case "html":
            return saving(entry(content.entryPath));
        default:
            return {};
    }
}

/** An artifact's pictures over the whole window, the way a picture in the chat opens. */
function ArtifactPicturesFullScreen(props: {
    images: readonly HappyAgentArtifactFileLink[];
    index: number;
    save: ArtifactPictureSave;
    onIndexChange: (index: number) => void;
    onClose: () => void;
}) {
    const count = props.images.length;
    const shown = props.images[props.index];
    if (!shown) return null;
    const step = (direction: 1 | -1) =>
        props.onIndexChange((props.index + direction + count) % count);
    const name = artifactFileName(shown.file.path);
    return (
        <ModalOverlay onDismiss={props.onClose} placement="fill">
            <Lightbox
                adjacentImages={{
                    previous: props.images[(props.index - 1 + count) % count]?.url,
                    next: props.images[(props.index + 1) % count]?.url,
                }}
                alt={name}
                caption={name}
                imageUrl={shown.url}
                onClose={props.onClose}
                {...(props.save.imageCopy
                    ? {
                          onCopy: (
                              (copy) => () =>
                                  copy(shown)
                          )(props.save.imageCopy),
                      }
                    : {})}
                onDownload={async () => props.save.download(shown)}
                {...(count > 1
                    ? {
                          onNext: () => step(1),
                          onPrevious: () => step(-1),
                          position: { index: props.index, total: count },
                      }
                    : {})}
            />
        </ModalOverlay>
    );
}

/** One file stated plainly — its name, its kind, its size — with the way to save it. */
function ArtifactFileCard(props: {
    link: HappyAgentArtifactFileLink;
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    const file = props.link.file;
    const fileMenu = useFileMenu();
    return (
        <div
            className="happy-agent-artifact-viewer__file-card"
            data-happy-desktop-ui="happy-agent-artifact-file-card"
            onContextMenu={fileMenu.onContextMenu({
                save: async () => props.onFileDownload(props.link),
            })}
        >
            {fileMenu.menu}
            <span aria-hidden="true" className="happy-agent-artifact-viewer__file-card-glyph">
                <ArtifactTypeGlyph size={20} type="document" />
            </span>
            <span className="happy-agent-artifact-viewer__file-card-text">
                <span className="happy-agent-artifact-viewer__file-card-name">
                    {artifactFileName(file.path)}
                </span>
                <span className="happy-agent-artifact-viewer__file-card-meta">
                    {t().content.artifactViewer.fileMeta({
                        type: file.mimeType,
                        size: artifactSizeText(file.size),
                    })}
                </span>
            </span>
            <Button onClick={() => props.onFileDownload(props.link)} size="small">
                {t().common.action.download}
            </Button>
        </div>
    );
}

/** Every file of the version on screen, each one savable. */
function ArtifactFileList(props: {
    files: readonly HappyAgentArtifactFileLink[];
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    const fileMenu = useFileMenu();
    return (
        <>
            <ul
                className="happy-agent-artifact-files"
                data-happy-desktop-ui="happy-agent-artifact-files"
            >
                {props.files.map((link) => (
                    <li
                        className="happy-agent-artifact-files__item"
                        key={link.file.path}
                        onContextMenu={fileMenu.onContextMenu({
                            save: async () => props.onFileDownload(link),
                        })}
                    >
                        <span className="happy-agent-artifact-files__text">
                            <span
                                className="happy-agent-artifact-files__name"
                                title={link.file.path}
                            >
                                {link.file.path}
                            </span>
                            <span className="happy-agent-artifact-files__meta">
                                {artifactSizeText(link.file.size)}
                            </span>
                        </span>
                        <Button
                            aria-label={t().content.artifactViewer.downloadNamed({
                                name: artifactFileName(link.file.path),
                            })}
                            icon="download"
                            iconOnly
                            onClick={() => props.onFileDownload(link)}
                            size="small"
                            title={t().common.action.download}
                            variant="ghost"
                        />
                    </li>
                ))}
            </ul>
            {fileMenu.menu}
        </>
    );
}

/**
 * The column beside the artifact: every version, newest first, each with who
 * made it, where, and when; then the files of the version on screen.
 */
function ArtifactHistory(props: {
    artifact: HappyAgentArtifact;
    viewer: HappyAgentArtifactViewerSnapshot;
    labels: HappyAgentArtifactLabels;
    onVersionSelect: (number: number) => void;
    onVersionsLoadMore: () => void;
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    const words = t().content.artifactViewer;
    const viewer = props.viewer;
    const shown = viewer.versionSelected ?? props.artifact.latestVersion;
    return (
        <aside
            aria-label={words.versionsAndFiles}
            className="happy-agent-artifact-history"
            data-happy-desktop-ui="happy-agent-artifact-history"
        >
            <ScrollArea
                className="happy-agent-artifact-history__scroll"
                viewportClassName="happy-agent-artifact-history__scroll-viewport"
            >
                <div className="happy-agent-artifact-history__content">
                    <h2 className="happy-agent-artifact-history__heading">{words.versions}</h2>
                    {viewer.versions.length === 0 ? (
                        <p className="happy-agent-artifact-history__note">
                            {viewer.versionsLoading ? words.readingHistory : words.noHistory}
                        </p>
                    ) : (
                        <ol
                            className="happy-agent-artifact-history__versions"
                            data-happy-desktop-ui="happy-agent-artifact-versions"
                        >
                            {viewer.versions.map((version) => (
                                <li key={version.number}>
                                    <button
                                        aria-current={version.number === shown ? "true" : undefined}
                                        className="happy-agent-artifact-history__version"
                                        data-happy-desktop-ui="happy-agent-artifact-version"
                                        data-version={version.number}
                                        onClick={() => props.onVersionSelect(version.number)}
                                        type="button"
                                    >
                                        <span className="happy-agent-artifact-history__version-line">
                                            <span className="happy-agent-artifact-history__version-number">
                                                {t().content.artifacts.version({
                                                    number: String(version.number),
                                                })}
                                            </span>
                                            {version.number === props.artifact.latestVersion ? (
                                                <Badge label={words.latest} variant="outline" />
                                            ) : null}
                                        </span>
                                        <span className="happy-agent-artifact-history__version-meta">
                                            {artifactMadeBy(
                                                props.labels.author(version.createdBy),
                                                props.labels.source(version.source),
                                            )}
                                        </span>
                                        <span className="happy-agent-artifact-history__version-meta">
                                            {props.labels.time(version.createdAt)}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                    )}
                    {viewer.versionsHasMore ? (
                        <Button
                            loading={viewer.versionsLoading}
                            onClick={props.onVersionsLoadMore}
                            size="small"
                            variant="ghost"
                        >
                            {words.showOlderVersions}
                        </Button>
                    ) : null}
                    {viewer.files.length > 0 ? (
                        <>
                            <h2 className="happy-agent-artifact-history__heading">
                                {words.filesInVersion({ number: String(shown) })}
                            </h2>
                            <ArtifactFileList
                                files={viewer.files}
                                onFileDownload={props.onFileDownload}
                            />
                        </>
                    ) : null}
                </div>
            </ScrollArea>
        </aside>
    );
}

/**
 * The confirmation before an artifact is deleted for everyone. It stays up
 * while the deletion is under way, and says so inside itself when the daemon
 * refuses — most often because the artifact changed while it was open.
 */
/** Names a document, todo list, or calendar again; the field starts on its name. */
function ArtifactRenameDialog(props: {
    rename: Exclude<HappyAgentArtifactRename, { readonly phase: "closed" }>;
    title: string;
    type: HappyAgentArtifact["type"];
    onCancel: () => void;
    onSubmit: (title: string) => void;
}) {
    const words = t().content.artifactViewer;
    const [name, setName] = useState(props.title);
    const pending = props.rename.phase === "pending";
    const ready = name.trim().length > 0 && !pending;
    const submit = () => {
        if (ready) props.onSubmit(name);
    };
    return (
        <ModalOverlay onDismiss={pending ? undefined : props.onCancel}>
            <Modal
                className="happy-agent-artifact-rename-dialog"
                footer={
                    <Box className="happy-agent-artifact-delete-dialog__actions">
                        <Button disabled={pending} onClick={props.onCancel} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            data-testid="happy-agent-artifact-rename-confirm"
                            disabled={!ready && !pending}
                            loading={pending}
                            onClick={submit}
                            variant="primary"
                        >
                            {pending ? words.renaming : t().common.action.rename}
                        </Button>
                    </Box>
                }
                icon="edit"
                onClose={pending ? undefined : props.onCancel}
                size="small"
                title={words.renameType({ type: props.type })}
            >
                <Box className="happy-agent-artifact-delete-dialog__body">
                    {props.rename.phase === "failed" ? (
                        <Banner tone="danger" title={words.notRenamed}>
                            {props.rename.error.message}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        data-testid="happy-agent-artifact-rename-name"
                        disabled={pending}
                        fullWidth
                        label={t().common.word.name}
                        onSubmit={submit}
                        onValueChange={setName}
                        value={name}
                    />
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

function ArtifactDeleteDialog(props: {
    deletion: Exclude<HappyAgentArtifactDeletion, { readonly phase: "idle" }>;
    title: string;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    const words = t().content.artifactViewer;
    const pending = props.deletion.phase === "pending";
    const title = props.title || t().content.untitled;
    return (
        <ModalOverlay onDismiss={pending ? undefined : props.onCancel}>
            <Modal
                className="happy-agent-artifact-delete-dialog"
                footer={
                    <Box className="happy-agent-artifact-delete-dialog__actions">
                        <Button disabled={pending} onClick={props.onCancel} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            data-testid="happy-agent-artifact-delete-confirm"
                            loading={pending}
                            onClick={props.onConfirm}
                            variant="danger"
                        >
                            {pending ? words.deleting : words.deleteArtifact}
                        </Button>
                    </Box>
                }
                icon="trash"
                onClose={pending ? undefined : props.onCancel}
                size="small"
                title={words.deleteTitle({ title })}
                tone="danger"
            >
                <Box className="happy-agent-artifact-delete-dialog__body">
                    {props.deletion.phase === "failed" ? (
                        <Banner tone="danger" title={words.notDeleted}>
                            {props.deletion.error.message}
                        </Banner>
                    ) : null}
                    <span className="happy-agent-artifact-delete-dialog__message">
                        {words.deleteMessage({ title })}
                    </span>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
