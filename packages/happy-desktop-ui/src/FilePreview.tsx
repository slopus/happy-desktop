import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import type { FileLinkOpenHandler, FileOpenHandler } from "./fileReference";
import type { MessageReferences } from "./messageReferences";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "./Button";
import { CodeBlock } from "./CodeBlock";
import { FileTreeFamilyIcon, fileTreeFamily, type FileTreeNode } from "./FileTree";
import { FilePathLabel } from "./FilePathLabel";
import {
    FileHeaderActions,
    useFileActionRunner,
    useFileMenu,
    type FileMenuActions,
} from "./FileMenu";
import { useFileRevealMenu } from "./FileRevealMenu";
import { Icon, type IconName } from "./Icon";
import { ImageViewer } from "./ImageViewer";
import { MarkdownDocument } from "./MarkdownDocument";
import { ModelViewer } from "./ModelViewer";
import { MODEL_EXTENSIONS, modelFormat, type ModelFormat } from "./modelViewer/modelFormat";
import { ScrollArea } from "./Scrollbar";
import { SegmentedControl } from "./SegmentedControl";
import { Spinner } from "./Spinner";
import { VideoViewer } from "./VideoViewer";
import { Ionicon } from "./vectorIcons/VectorIcon";
/**
 * How a file is shown. `binary` is the honest answer for something this surface
 * cannot render — an executable, an archive, a format nobody wrote a viewer for
 * — and says so with the file's own facts rather than a wall of mojibake.
 */
export type FilePreviewKind =
    | "image"
    | "video"
    | "audio"
    | "markdown"
    | "html"
    | "text"
    | "pdf"
    | "model"
    | "binary";
/** What the preview is looking at, once the caller has resolved the bytes. */
export type FilePreviewContent =
    | { readonly type: "loading" }
    | { readonly type: "error"; readonly message: string }
    /** A URL the browser can render directly: an object URL or an app-served asset. */
    | { readonly type: "url"; readonly url: string }
    /** Decoded text, for the Markdown and source views. */
    | { readonly type: "text"; readonly text: string }
    /** Nothing to render, only the facts about the file; `download` offers to save it in their place. */
    | { readonly type: "unavailable"; readonly download?: true };
export type FilePreviewProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Full path or name. Its last segment titles the preview. */
    path: string;
    /**
     * Leaves the path out of the header, where the surface around the preview
     * already names the file, as a vault's breadcrumb does. The header keeps
     * only the file's facts and its controls.
     */
    pathHidden?: boolean;
    /** Overrides the kind derived from the path — use it when the bytes disagree. */
    kind?: FilePreviewKind;
    /** What the file is when its name does not say, worn in the header as a file tree row wears it. */
    type?: FileTreeNode["type"];
    /** Which parser reads a model, when its declared media type says what its name may not. */
    modelFormat?: ModelFormat;
    content: FilePreviewContent;
    /**
     * Stable identity for the authoritative text behind this preview. It is
     * forwarded to every Pierre renderer beneath the preview so remounting a
     * file can reuse worker-pool highlighting.
     */
    cacheKey?: string;
    /** Human-readable size, shown beside the name. */
    size?: string;
    /**
     * Intrinsic pixel size of an image or a recording's frames, shown beside its
     * size. Absent lets the file state its own once it decodes, which is the
     * only place that fact exists for a file the caller only holds an address
     * for.
     */
    dimensions?: string;
    /** Trailing header controls, e.g. Download or Open in editor. */
    actions?: ReactNode;
    /**
     * Shows this picture or recording in a window of the host's own. Present
     * only where such a window exists, so the control is absent rather than
     * inert in a browser.
     */
    onMediaWindowOpen?: () => void;
    /**
     * Saves this file to the reader's machine. Absent where there is nothing to
     * save yet, so the control is missing rather than inert. Return the pending
     * work so the control can show progress and failure; resolution means the
     * browser has been asked to save, not that its save has finished.
     */
    onDownload?: () => void | Promise<void>;
    /**
     * Puts this picture on the clipboard. Given for an image, a right-click on
     * the picture offers it beside Save as….
     */
    onImageCopy?: () => Promise<void>;
    /**
     * Opens a file a rendered Markdown document links to. Absent leaves those
     * links inert, which is the honest answer on a surface with no workspace
     * behind it.
     */
    onFileOpen?: FileOpenHandler;
    /** Opens a `happy://` or `happy-file://` file link a rendered Markdown document carries. Absent leaves it inert. */
    onFileLinkOpen?: FileLinkOpenHandler;
    /**
     * Reads and opens the `happy://` links to Happy entities a rendered
     * Markdown document carries. Absent, each reads as its written label.
     */
    entities?: MessageReferences;
    /**
     * The file as a page rather than as characters, supplied by the host: an
     * HTML document has a rendered face this surface cannot draw itself, since
     * running a page is the embedder's job. Absent leaves such a file readable
     * as source only, which is the honest state before its address is known.
     */
    rendered?: ReactNode;
    /**
     * The file's characters, editable, supplied by the host. Present where this
     * file can be written: reading it and writing it are one place, so the
     * source face is the editor rather than a second copy of the same lines
     * that refuses to take any.
     */
    editor?: ReactNode;
    onClose?: () => void;
    closeLabel?: string;
};

/** Which face of a Markdown file is showing: the document, or what it is written in. */
type MarkdownFace = "rendered" | "source";

function markdownFaces(): readonly { value: MarkdownFace; label: string }[] {
    return [
        { value: "rendered", label: t().shell.fileView.rendered },
        { value: "source", label: t().shell.fileView.source },
    ];
}
/** File extensions this surface can actually render, by how it renders them. */
const EXTENSION_KIND: Record<string, FilePreviewKind> = {
    ...Object.fromEntries(MODEL_EXTENSIONS.map((ext) => [ext, "model" as const])),
    avif: "image",
    bmp: "image",
    gif: "image",
    heic: "image",
    ico: "image",
    jpeg: "image",
    jpg: "image",
    png: "image",
    svg: "image",
    tiff: "image",
    webp: "image",
    m4v: "video",
    mkv: "video",
    mov: "video",
    mp4: "video",
    webm: "video",
    aac: "audio",
    flac: "audio",
    m4a: "audio",
    mp3: "audio",
    ogg: "audio",
    wav: "audio",
    markdown: "markdown",
    md: "markdown",
    mdx: "markdown",
    htm: "html",
    html: "html",
    pdf: "pdf",
};
/**
 * Kinds whose bytes are opaque and that have no viewer of their own here: a
 * preview asks the caller for a URL and hands that address straight to the
 * element which can render it. Pictures and recordings are also opaque, but they
 * are answered further up by the viewers built for them.
 */
const URL_KINDS = new Set<FilePreviewKind>(["audio", "pdf"]);
/**
 * Extensions whose bytes are opaque to every viewer here. Named explicitly
 * because being unrecognized is not evidence of being binary: a checkout is
 * full of `LICENSE`, `CHANGELOG`, `.nvmrc`, and one-off suffixes that are all
 * plain text, and refusing them left most of what a transcript points at
 * unopenable.
 */
const OPAQUE_EXTENSIONS = new Set([
    "a",
    "bin",
    "class",
    "db",
    "deb",
    "dll",
    "dmg",
    "dylib",
    "eot",
    "exe",
    "iso",
    "jar",
    "node",
    "o",
    "otf",
    "pkg",
    "pyc",
    "pyo",
    "rpm",
    "so",
    "sqlite",
    "sqlite3",
    "ttf",
    "war",
    "wasm",
    "whl",
    "woff",
    "woff2",
]);
/**
 * What the preview should do with a file, from its name.
 *
 * A name this surface has a viewer for is shown with it, an archive or a
 * compiled artefact is binary, and everything else is read as text: the reason
 * to open a file at all is to read it, and the far more common wrong answer was
 * calling a perfectly readable file binary because nobody had listed its
 * extension.
 */
export function filePreviewKind(path: string): FilePreviewKind {
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    const dot = name.lastIndexOf(".");
    const ext = dot > 0 ? name.slice(dot + 1) : "";
    const known = EXTENSION_KIND[ext];
    if (known) return known;
    if (OPAQUE_EXTENSIONS.has(ext)) return "binary";
    return fileTreeFamily({ kind: "file", name }) === "archive" ? "binary" : "text";
}
/** Header glyph for each kind — what sort of thing is being looked at. */
const KIND_ICON: Record<FilePreviewKind, IconName> = {
    audio: "mic",
    binary: "doc",
    html: "globe",
    image: "image",
    markdown: "doc",
    model: "model",
    pdf: "doc",
    text: "code",
    video: "play",
};
/**
 * C-169 FilePreview — one file, shown rather than downloaded.
 *
 * Clicking a JPEG shows the JPEG, a video plays, and a Markdown file renders as
 * prose. This is the single surface behind every "open this file" in the
 * product; where it appears — a main content tab, the side panel — is the
 * caller's decision, and the preview fills whatever region it is given.
 *
 * Props only. The caller resolves the bytes, decides whether they became a URL
 * or text, and owns the loading and failure states; the preview renders what it
 * is handed and never fetches.
 */
export function FilePreview(props: FilePreviewProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "path",
        "pathHidden",
        "kind",
        "type",
        "modelFormat",
        "content",
        "cacheKey",
        "size",
        "dimensions",
        "actions",
        "onDownload",
        "onImageCopy",
        "onFileOpen",
        "onFileLinkOpen",
        "entities",
        "onMediaWindowOpen",
        "rendered",
        "editor",
        "onClose",
        "closeLabel",
    ]);
    // Which face of a Markdown file is showing is a property of looking at it,
    // not of the file or the product, so it stays here and resets when the
    // preview is replaced by a different file.
    const [face, setFace] = useState<MarkdownFace>("rendered");
    // What the file turned out to be, keyed by the address it was measured
    // from, so neither a different file nor a new revision of this one ever
    // wears the previous one's dimensions.
    const [measured, setMeasured] = useState<{ source: string; dimensions: string }>();
    const kind = local.kind ?? filePreviewKind(local.path);
    const name = local.path.slice(local.path.lastIndexOf("/") + 1);
    const family = local.type?.family ?? fileTreeFamily({ kind: "file", name });
    const source = local.content.type === "url" ? local.content.url : local.path;
    const dimensions =
        local.dimensions ?? (measured?.source === source ? measured.dimensions : undefined);
    const meta = [dimensions, local.size].filter(Boolean).join(" · ");
    // Every file offers the same actions in its header and from a right-click:
    // a picture copies itself, a text file its text, and anything saves the
    // original bytes rather than what the screen shows.
    const save = local.onDownload;
    const content = local.content;
    const fileActions: FileMenuActions = {
        ...(kind === "image" && content.type === "url" && local.onImageCopy
            ? { imageCopy: local.onImageCopy }
            : {}),
        ...(content.type === "text"
            ? { textCopy: () => navigator.clipboard.writeText(content.text) }
            : {}),
        ...(save ? { save: async () => save() } : {}),
    };
    // The text of a text file keeps the browser's own menu, for its selection.
    const fileMenu = useFileMenu();
    const runner = useFileActionRunner(source);
    // Saving from the heading's menu is the header button's press, with its progress.
    const revealMenu = useFileRevealMenu(
        local.path,
        fileActions.save && (() => runner.run("save", fileActions.save)),
    );
    const bodyMenu =
        content.type === "url" || content.type === "unavailable"
            ? fileMenu.onContextMenu(fileActions)
            : undefined;
    return (
        <section
            className={["happy-file-preview", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="file-preview"
            data-kind={kind}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <header
                className="happy-file-preview__header"
                data-happy-desktop-ui="file-preview-header"
                data-path-hidden={local.pathHidden ? "" : undefined}
                onContextMenu={revealMenu.onContextMenu ?? fileMenu.onContextMenu(fileActions)}
            >
                {revealMenu.menu}
                {local.pathHidden ? null : (
                    <>
                        <span
                            className="happy-file-family-glyph happy-file-preview__glyph"
                            data-family={family}
                            data-happy-desktop-ui="file-preview-glyph"
                        >
                            {local.type ? (
                                <Ionicon name={local.type.glyph} size={16} />
                            ) : (
                                <FileTreeFamilyIcon family={family} size={16} />
                            )}
                        </span>
                        <FilePathLabel className="happy-file-preview__path" path={local.path} />
                    </>
                )}
                {meta ? (
                    <span
                        className="happy-file-preview__meta"
                        data-happy-desktop-ui="file-preview-meta"
                    >
                        {meta}
                    </span>
                ) : null}
                <span className="happy-file-preview__actions">
                    {(kind === "markdown" || local.rendered !== undefined) &&
                    local.content.type === "text" ? (
                        <SegmentedControl
                            data-testid="file-preview-face"
                            onChange={(value) => setFace(value as MarkdownFace)}
                            segments={[...markdownFaces()]}
                            size="compact"
                            value={face}
                        />
                    ) : null}
                    <FileHeaderActions
                        actions={fileActions}
                        runner={runner}
                        testIdPrefix="file-preview"
                    />
                    {local.actions}
                    {local.onClose ? (
                        <Button
                            aria-label={local.closeLabel ?? t().shell.fileView.closePreview}
                            icon="close"
                            iconOnly
                            onClick={() => local.onClose?.()}
                            size="small"
                            variant="ghost"
                        />
                    ) : null}
                </span>
            </header>
            <div
                className="happy-file-preview__body"
                data-happy-desktop-ui="file-preview-body"
                onContextMenu={bodyMenu}
            >
                {fileMenu.menu}
                <FilePreviewBody
                    content={local.content}
                    cacheKey={local.cacheKey}
                    face={face}
                    kind={kind}
                    {...(local.modelFormat ? { modelFormat: local.modelFormat } : {})}
                    name={name}
                    onFileOpen={local.onFileOpen}
                    onFileLinkOpen={local.onFileLinkOpen}
                    entities={local.entities}
                    onMediaMeasure={(size) =>
                        setMeasured({
                            source,
                            dimensions: `${String(size.width)} × ${String(size.height)}`,
                        })
                    }
                    onMediaWindowOpen={local.onMediaWindowOpen}
                    rendered={local.rendered}
                    editor={local.editor}
                    {...(content.type === "unavailable" && content.download && fileActions.save
                        ? {
                              download: {
                                  pending: runner.statusOf("save") === "pending",
                                  run: () => runner.run("save", fileActions.save),
                              },
                          }
                        : {})}
                />
            </div>
        </section>
    );
}
/**
 * The rendered file itself. Every branch that cannot show the content says why
 * in the same centered notice, so a failed image and an unviewable archive read
 * as the same kind of answer instead of two different broken states.
 */
function FilePreviewBody(props: {
    content: FilePreviewContent;
    cacheKey?: string;
    face: MarkdownFace;
    kind: FilePreviewKind;
    modelFormat?: ModelFormat;
    name: string;
    onFileOpen?: FileOpenHandler;
    onFileLinkOpen?: FileLinkOpenHandler;
    entities?: MessageReferences | undefined;
    onMediaMeasure: (size: { readonly width: number; readonly height: number }) => void;
    onMediaWindowOpen?: () => void;
    rendered?: ReactNode;
    editor?: ReactNode;
    /** Saves the file, offered under the notice that it cannot be shown. */
    download?: { readonly pending: boolean; readonly run: () => void };
}) {
    // A picture is handed to the shared viewer in every state, including the
    // ones that have no picture: its loading, failed, and unviewable notices are
    // the ones a reader already knows from every other place an image opens.
    if (props.kind === "image" && props.content.type !== "text")
        return (
            <ImageViewer
                actions={
                    props.onMediaWindowOpen ? (
                        <>
                            <Button
                                aria-label={t().shell.fileView.openInNewWindow}
                                iconOnly
                                onClick={props.onMediaWindowOpen}
                                size="small"
                                variant="ghost"
                            >
                                <Ionicon name="open-outline" size={14} />
                            </Button>
                            <span className="happy-image-viewer__divider" />
                        </>
                    ) : undefined
                }
                content={props.content}
                name={props.name}
                onNaturalSize={props.onMediaMeasure}
            />
        );
    // And a recording likewise, for the same reason: one video surface, whether
    // it is playing, still opening, or a format nothing here can decode.
    if (props.kind === "video" && props.content.type !== "text")
        return (
            <VideoViewer
                actions={
                    props.onMediaWindowOpen ? (
                        <Button
                            aria-label={t().shell.fileView.openInNewWindow}
                            iconOnly
                            onClick={props.onMediaWindowOpen}
                            size="small"
                            variant="ghost"
                        >
                            <Ionicon name="open-outline" size={14} />
                        </Button>
                    ) : undefined
                }
                content={props.content}
                name={props.name}
                onNaturalSize={props.onMediaMeasure}
            />
        );
    // A model is drawn by its own viewer in every state, as a picture is.
    if (props.kind === "model" && props.content.type !== "text")
        return (
            <ModelViewer
                content={props.content}
                format={props.modelFormat ?? modelFormat(props.name) ?? "glb"}
                name={props.name}
            />
        );
    if (props.content.type === "loading")
        return (
            <div
                className="happy-file-preview__notice"
                data-happy-desktop-ui="file-preview-loading"
            >
                <Spinner size={16} />
                <span className="happy-file-preview__notice-title">
                    {t().shell.fileView.opening({ name: props.name })}
                </span>
            </div>
        );
    if (props.content.type === "error")
        return (
            <div
                className="happy-file-preview__notice"
                data-happy-desktop-ui="file-preview-error"
                data-tone="danger"
            >
                <Icon name="close" size={20} />
                <span className="happy-file-preview__notice-title">
                    {t().shell.fileView.couldNotOpen({ name: props.name })}
                </span>
                <span className="happy-file-preview__notice-detail">{props.content.message}</span>
            </div>
        );
    if (props.content.type === "url" && URL_KINDS.has(props.kind)) {
        const url = props.content.url;
        if (props.kind === "audio")
            return (
                <div
                    className="happy-file-preview__stage"
                    data-happy-desktop-ui="file-preview-stage"
                >
                    {/* eslint-disable-next-line jsx-a11y/media-has-caption -- a workspace file has no caption track to offer */}
                    <audio
                        className="happy-file-preview__audio"
                        controls
                        data-happy-desktop-ui="file-preview-audio"
                        src={url}
                    />
                </div>
            );
        return (
            <iframe
                className="happy-file-preview__document"
                data-happy-desktop-ui="file-preview-document"
                src={url}
                title={props.name}
            />
        );
    }
    // A page the host renders wins over every text view of the same bytes: it is
    // what the reader asked for by opening the file at all.
    if (props.rendered !== undefined && props.face === "rendered") return props.rendered;
    if (props.content.type === "text" && props.kind === "markdown" && props.face === "rendered")
        return (
            <MarkdownDocument
                {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
                {...(props.entities ? { entities: props.entities } : {})}
                {...(props.cacheKey ? { cacheKey: props.cacheKey } : {})}
                text={props.content.text}
            />
        );
    // Where the file can be written, its characters are the editor. A second
    // read-only copy of the same lines beside an editable one is not a view of
    // the file, it is a place a typo cannot be fixed.
    if (props.editor !== undefined && props.content.type === "text") return props.editor;
    // Source is highlighted by the same engine as the working-tree diff, and
    // numbered, because a file read whole is a file whose lines get referred to.
    // The header above already names it, so the renderer's own header is off.
    if (props.content.type === "text")
        return (
            <ScrollArea
                axes="both"
                className="happy-file-preview__source"
                data-happy-desktop-ui="file-preview-code"
                viewportClassName="happy-file-preview__source-viewport"
            >
                <CodeBlock
                    className="happy-file-preview__source-renderer"
                    {...(props.cacheKey ? { cacheKey: props.cacheKey } : {})}
                    lineNumbers
                    name={props.name}
                    text={props.content.text}
                />
            </ScrollArea>
        );
    return (
        <div
            className="happy-file-preview__notice"
            data-happy-desktop-ui="file-preview-unavailable"
        >
            <Icon name={KIND_ICON[props.kind]} size={20} />
            <span className="happy-file-preview__notice-title">
                {t().shell.fileView.noPreview({ name: props.name })}
            </span>
            <span className="happy-file-preview__notice-detail">
                {t().shell.fileView.unsupportedFormat}
            </span>
            {props.download ? (
                <Button
                    data-testid="file-preview-notice-download"
                    icon="download"
                    loading={props.download.pending}
                    onClick={props.download.run}
                    size="small"
                    variant="secondary"
                >
                    {t().common.action.download}
                </Button>
            ) : null}
        </div>
    );
}
