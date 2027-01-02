import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import { useState, type CSSProperties } from "react";
import { FileTree, type FileTreeNode, type FileTreeProps } from "./FileTree";
import { compactCount, changeCountLabel } from "./countText";
import { Icon } from "./Icon";
import { commandShortcut, commandShortcutMatches, windowShortcutBlocked } from "./keyboardShortcut";
import { SearchField } from "./TitleBar";
import { PaneHeader, type PaneHeaderChrome } from "./PaneControls";
import { SegmentedControl } from "./SegmentedControl";
import { useSplitPaneFocused } from "./splitPaneFocus";
/** Which files the listing is about: only what changed, or the whole checkout. */
export type FileBrowserScope = "changed" | "all";
/** Whether the listing nests into directories or reads as one flat run of files. */
export type FileBrowserLayout = "flat" | "tree";
export type FileBrowserProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    scope: FileBrowserScope;
    /**
     * What a listing of one place is called. It has no scopes to choose
     * between, so the control row is not drawn.
     */
    label?: string;
    onScopeChange?: (scope: FileBrowserScope) => void;
    /** Per-scope refusal; a cached scope remains available while an uncached one can be disabled. */
    scopeUnavailable?: Partial<Readonly<Record<FileBrowserScope, string>>>;
    layout: FileBrowserLayout;
    onLayoutChange?: (layout: FileBrowserLayout) => void;
    /**
     * Opens every change as one stream. Without it the listing offers no such
     * control, because there would be nobody to open it.
     */
    onReviewOpen?: () => void;
    /** Rows to list. Passed straight through to FileTree. */
    nodes: readonly FileTreeNode[];
    selectedId?: FileTreeProps["selectedId"];
    onSelect?: FileTreeProps["onSelect"];
    onOpen?: FileTreeProps["onOpen"];
    onToggle?: FileTreeProps["onToggle"];
    onDirectoryPrefetch?: FileTreeProps["onDirectoryPrefetch"];
    onFilePrefetch?: FileTreeProps["onFilePrefetch"];
    onLoadMore?: FileTreeProps["onLoadMore"];
    onReveal?: FileTreeProps["onReveal"];
    onDownload?: FileTreeProps["onDownload"];
    loading?: boolean;
    loadingLabel?: string;
    emptyLabel?: string;
    /** Rows the listing holds, stated beside the controls rather than over them. */
    count: number | undefined;
    /** Total lines the listed files gained and lost, when the scope has a diff. */
    addedLines?: number;
    deletedLines?: number;
    /** Optional truthfulness note under the controls (e.g. a truncated listing). */
    note?: string;
    /**
     * What the reader is looking for. The field is shown only while asked for:
     * Command-F (Control-F off macOS) in the pane the keyboard acts on, while
     * this listing is on screen there; its close or Escape clears and hides it.
     */
    searchQuery?: string;
    /**
     * Receives what they type. Without it there is nobody to hand the query to,
     * so the field is not offered at all rather than offered and silently inert.
     */
    onSearchQueryChange?: (query: string) => void;
    searchPlaceholder?: string;
    /**
     * Drawn as a tab of a pane that brings its own chrome: the scope switch
     * and the listing's controls are the pane's one header row then, with the
     * pane's menu and close.
     */
    pane?: PaneHeaderChrome;
    /** True while an answer for the current query is still outstanding. */
    searching?: boolean;
    /** Why file rows cannot open or select remote content; directory disclosure stays local. */
    fileActionsUnavailable?: string;
};
function scopes(): { value: FileBrowserScope; label: string }[] {
    return [
        { value: "all", label: t().shell.fileBrowser.allFilesScope },
        { value: "changed", label: t().shell.fileBrowser.changes },
    ];
}
/**
 * C-168 FileBrowser — the file listing of a workspace panel.
 *
 * One 32px control row and a scrolling `FileTree` beneath it. The row carries
 * the one-layer All Files / Changes choice. Changes adds diff totals and the
 * flat List / Tree choice; All Files is always a lazy tree.
 *
 * Every exclusive control in the row is one layer: no enclosing track, and
 * only the selected option carries the shared selection fill and outline. No
 * rule separates the row from the files. A panel this narrow is read as one
 * column, and each hairline drawn across it cuts that column into pieces that
 * have to be reassembled by eye.
 *
 * Props only — the caller supplies the nodes and every handler; the browser
 * never fetches.
 */
const FIND_SHORTCUT = commandShortcut("f");

export function FileBrowser(props: FileBrowserProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "scope",
        "label",
        "onScopeChange",
        "scopeUnavailable",
        "layout",
        "onLayoutChange",
        "onReviewOpen",
        "nodes",
        "selectedId",
        "onSelect",
        "onOpen",
        "onToggle",
        "onDirectoryPrefetch",
        "onFilePrefetch",
        "onLoadMore",
        "onReveal",
        "onDownload",
        "loading",
        "loadingLabel",
        "emptyLabel",
        "count",
        "addedLines",
        "deletedLines",
        "note",
        "fileActionsUnavailable",
        "searchQuery",
        "onSearchQueryChange",
        "searchPlaceholder",
        "pane",
        "searching",
    ]);
    // How many times the search was asked for since it was last closed; each
    // ask draws the field anew so it takes the focus.
    const [searchAsked, setSearchAsked] = useState(0);
    const splitPaneFocused = useSplitPaneFocused();
    const searchShown = searchAsked > 0 || (local.searchQuery ?? "") !== "";
    const searchClose = () => {
        setSearchAsked(0);
        if ((local.searchQuery ?? "") !== "") local.onSearchQueryChange?.("");
    };
    // Command-F asks for the search while this listing is what the pane the
    // keyboard acts on shows: `TaskLayout` says which pane that is, and a
    // listing out of sight is not drawn. Heard before the window's own find,
    // which then leaves the key alone.
    const findListen = (node: HTMLElement | null) => {
        if (node === null || !local.onSearchQueryChange || !splitPaneFocused) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (!commandShortcutMatches(event, FIND_SHORTCUT) || windowShortcutBlocked()) return;
            if (!node.checkVisibility()) return;
            const pane = node.closest<HTMLElement>("[data-task-layout-pane]");
            const layout = pane?.closest<HTMLElement>('[data-happy-desktop-ui="task-layout"]');
            const focused =
                pane && layout
                    ? layout.dataset.focusedPane === pane.dataset.taskLayoutPane
                    : node.contains(document.activeElement);
            if (!focused) return;
            event.preventDefault();
            setSearchAsked((asked) => asked + 1);
        };
        window.addEventListener("keydown", onKeyDown, true);
        return () => window.removeEventListener("keydown", onKeyDown, true);
    };
    const added = local.addedLines !== undefined && local.addedLines > 0;
    const deleted = local.deletedLines !== undefined && local.deletedLines > 0;
    return (
        <section
            aria-label={
                local.label ??
                (local.scope === "all"
                    ? t().shell.fileBrowser.allFiles
                    : t().shell.fileBrowser.changedFiles)
            }
            data-controls={local.label !== undefined && !local.pane ? "none" : undefined}
            className={["happy-file-browser", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="file-browser"
            data-pane={local.pane ? "" : undefined}
            ref={findListen}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {local.pane ? (
                <PaneHeader
                    chrome={local.pane}
                    className="happy-file-browser__pane-header"
                    label={
                        local.scope === "all"
                            ? t().shell.fileBrowser.allFiles
                            : t().shell.fileBrowser.changedFiles
                    }
                    lead={
                        <>
                            <SegmentedControl
                                aria-label={t().shell.fileBrowser.filesShown}
                                className="happy-file-browser__scopes"
                                onChange={(scope) =>
                                    local.onScopeChange?.(scope as FileBrowserScope)
                                }
                                segments={scopes().map((scope) => ({
                                    ...scope,
                                    ...(local.scopeUnavailable?.[scope.value] === undefined
                                        ? {}
                                        : {
                                              disabled: true,
                                              title: local.scopeUnavailable[scope.value],
                                          }),
                                }))}
                                size="compact"
                                value={local.scope}
                            />
                            {local.scope === "changed" ? (
                                <span
                                    className="happy-file-browser__summary happy-pane-header__note"
                                    data-happy-desktop-ui="file-browser-summary"
                                >
                                    <span className="happy-file-browser__count">
                                        {local.count === undefined
                                            ? undefined
                                            : `${compactCount(local.count)} ${local.count === 1 ? "file" : "files"}`}
                                    </span>
                                    {added || deleted ? (
                                        <span className="happy-file-browser__lines">
                                            {added ? (
                                                <span
                                                    aria-hidden="true"
                                                    className="happy-file-browser__added"
                                                >{`+${compactCount(local.addedLines ?? 0)}`}</span>
                                            ) : null}
                                            {deleted ? (
                                                <span
                                                    aria-hidden="true"
                                                    className="happy-file-browser__deleted"
                                                >{`−${compactCount(local.deletedLines ?? 0)}`}</span>
                                            ) : null}
                                            {/* Out of flow, so the pair keeps the row's spacing. */}
                                            <span className="happy-visually-hidden">
                                                {changeCountLabel(
                                                    local.addedLines ?? 0,
                                                    local.deletedLines ?? 0,
                                                )}
                                            </span>
                                        </span>
                                    ) : null}
                                </span>
                            ) : null}
                        </>
                    }
                    tools={
                        local.scope === "changed" ? (
                            <>
                                <div className="happy-file-browser__layouts" role="group">
                                    <button
                                        aria-label={t().shell.fileBrowser.listFiles}
                                        aria-pressed={local.layout === "flat"}
                                        className="happy-file-browser__layout"
                                        data-active={local.layout === "flat" ? "" : undefined}
                                        data-happy-desktop-ui="file-browser-layout"
                                        onClick={() => local.onLayoutChange?.("flat")}
                                        type="button"
                                    >
                                        <Icon name="files" size={14} />
                                    </button>
                                    <button
                                        aria-label={t().shell.fileBrowser.nestFiles}
                                        aria-pressed={local.layout === "tree"}
                                        className="happy-file-browser__layout"
                                        data-active={local.layout === "tree" ? "" : undefined}
                                        data-happy-desktop-ui="file-browser-layout"
                                        onClick={() => local.onLayoutChange?.("tree")}
                                        type="button"
                                    >
                                        <Icon name="branch" size={14} />
                                    </button>
                                </div>
                                {/* Reading the change as a whole, rather than a file at
                            a time. It sits with the listing it is about; where
                            nothing has changed there is nothing to read, so the
                            control is not offered. */}
                                {local.onReviewOpen && (local.count ?? 0) > 0 ? (
                                    <button
                                        aria-label={t().shell.fileBrowser.readEveryChange}
                                        className="happy-file-browser__review"
                                        data-happy-desktop-ui="file-browser-review"
                                        data-testid="file-browser-review"
                                        onClick={() => local.onReviewOpen?.()}
                                        type="button"
                                    >
                                        <Icon name="file-diff" size={14} />
                                    </button>
                                ) : null}
                            </>
                        ) : undefined
                    }
                />
            ) : local.label !== undefined ? null : (
                <div
                    className="happy-file-browser__controls"
                    data-happy-desktop-ui="file-browser-controls"
                >
                    <SegmentedControl
                        aria-label={t().shell.fileBrowser.filesShown}
                        className="happy-file-browser__scopes"
                        onChange={(scope) => local.onScopeChange?.(scope as FileBrowserScope)}
                        segments={scopes().map((scope) => ({
                            ...scope,
                            ...(local.scopeUnavailable?.[scope.value] === undefined
                                ? {}
                                : {
                                      disabled: true,
                                      title: local.scopeUnavailable[scope.value],
                                  }),
                        }))}
                        size="compact"
                        value={local.scope}
                    />
                    {local.scope === "changed" ? (
                        <>
                            <span
                                className="happy-file-browser__summary"
                                data-happy-desktop-ui="file-browser-summary"
                            >
                                <span className="happy-file-browser__count">
                                    {local.count === undefined
                                        ? undefined
                                        : `${compactCount(local.count)} ${local.count === 1 ? "file" : "files"}`}
                                </span>
                                {added || deleted ? (
                                    <span className="happy-file-browser__lines">
                                        {added ? (
                                            <span
                                                aria-hidden="true"
                                                className="happy-file-browser__added"
                                            >{`+${compactCount(local.addedLines ?? 0)}`}</span>
                                        ) : null}
                                        {deleted ? (
                                            <span
                                                aria-hidden="true"
                                                className="happy-file-browser__deleted"
                                            >{`−${compactCount(local.deletedLines ?? 0)}`}</span>
                                        ) : null}
                                        {/* Out of flow, so the pair keeps the row's spacing. */}
                                        <span className="happy-visually-hidden">
                                            {changeCountLabel(
                                                local.addedLines ?? 0,
                                                local.deletedLines ?? 0,
                                            )}
                                        </span>
                                    </span>
                                ) : null}
                            </span>
                            <div className="happy-file-browser__layouts" role="group">
                                <button
                                    aria-label={t().shell.fileBrowser.listFiles}
                                    aria-pressed={local.layout === "flat"}
                                    className="happy-file-browser__layout"
                                    data-active={local.layout === "flat" ? "" : undefined}
                                    data-happy-desktop-ui="file-browser-layout"
                                    onClick={() => local.onLayoutChange?.("flat")}
                                    type="button"
                                >
                                    <Icon name="files" size={14} />
                                </button>
                                <button
                                    aria-label={t().shell.fileBrowser.nestFiles}
                                    aria-pressed={local.layout === "tree"}
                                    className="happy-file-browser__layout"
                                    data-active={local.layout === "tree" ? "" : undefined}
                                    data-happy-desktop-ui="file-browser-layout"
                                    onClick={() => local.onLayoutChange?.("tree")}
                                    type="button"
                                >
                                    <Icon name="branch" size={14} />
                                </button>
                            </div>
                            {/* Reading the change as a whole, rather than a file at
                            a time. It sits with the listing it is about; where
                            nothing has changed there is nothing to read, so the
                            control is not offered. */}
                            {local.onReviewOpen && (local.count ?? 0) > 0 ? (
                                <button
                                    aria-label={t().shell.fileBrowser.readEveryChange}
                                    className="happy-file-browser__review"
                                    data-happy-desktop-ui="file-browser-review"
                                    data-testid="file-browser-review"
                                    onClick={() => local.onReviewOpen?.()}
                                    type="button"
                                >
                                    <Icon name="file-diff" size={14} />
                                </button>
                            ) : null}
                        </>
                    ) : null}
                </div>
            )}
            {/* Directly above the rows it narrows, so the thing being typed
                into and the thing changing under it read as one. The scope
                choice stays at the top, because it says what this listing is
                rather than which part of it is showing. */}
            {local.onSearchQueryChange && searchShown ? (
                <div
                    className="happy-file-browser__search"
                    data-busy={local.searching ? "" : undefined}
                    data-happy-desktop-ui="file-browser-search"
                >
                    <SearchField
                        autoFocus={searchAsked > 0}
                        key={searchAsked}
                        onChange={(query) => local.onSearchQueryChange?.(query)}
                        onClose={searchClose}
                        placeholder={
                            local.searchPlaceholder ??
                            (local.scope === "all"
                                ? t().shell.fileBrowser.searchAllFiles
                                : t().shell.fileBrowser.searchChanges)
                        }
                        shortcutHint={false}
                        value={local.searchQuery ?? ""}
                    />
                </div>
            ) : null}
            {local.note ? (
                <div className="happy-file-browser__note" data-happy-desktop-ui="file-browser-note">
                    {local.note}
                </div>
            ) : null}
            {/* The tree does its own scrolling here, because a checkout listing
                draws only the rows on screen and nothing outside it can know
                how tall the rest would have been. */}
            <div className="happy-file-browser__body" data-happy-desktop-ui="file-browser-body">
                <FileTree
                    emptyLabel={local.emptyLabel}
                    label={
                        local.label ??
                        (local.scope === "all"
                            ? t().shell.fileBrowser.allFiles
                            : t().shell.fileBrowser.changedFiles)
                    }
                    loading={local.loading}
                    loadingLabel={local.loadingLabel}
                    nodes={local.nodes}
                    filesUnavailable={local.fileActionsUnavailable}
                    onDirectoryPrefetch={local.onDirectoryPrefetch}
                    onFilePrefetch={local.onFilePrefetch}
                    onLoadMore={local.onLoadMore}
                    onOpen={local.onOpen}
                    onReveal={local.onReveal}
                    onDownload={local.onDownload}
                    onSelect={local.onSelect}
                    onToggle={local.onToggle}
                    selectedId={local.selectedId}
                    virtualize
                />
            </div>
        </section>
    );
}
