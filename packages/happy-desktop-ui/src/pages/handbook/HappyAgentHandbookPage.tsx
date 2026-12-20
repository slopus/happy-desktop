import type { CSSProperties, ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import {
    handbookTreeOf,
    type HappyAgentHandbookFolderView,
    type HappyAgentHandbookListRow,
} from "./handbookTree";
import {
    HappyAgentHandbookFolderDialog,
    type HappyAgentHandbookFolderDialogProps,
} from "./HappyAgentHandbookFolderDialog";
import { HappyAgentHandbookHome } from "./HappyAgentHandbookHome";
import {
    HappyAgentHandbookMovePicker,
    type HappyAgentHandbookMovePickerProps,
} from "./HappyAgentHandbookMovePicker";
import {
    HappyAgentHandbookEditor,
    HappyAgentHandbookEditorActions,
    type HappyAgentHandbookEditorProps,
} from "./HappyAgentHandbookEditor";
import {
    HappyAgentHandbookHistoryPanel,
    type HappyAgentHandbookHistoryPanelProps,
} from "./HappyAgentHandbookHistoryPanel";
import {
    HappyAgentHandbookReviewSheet,
    type HappyAgentHandbookReviewSheetProps,
} from "./HappyAgentHandbookReviewSheet";

export type { HappyAgentHandbookFolderView, HappyAgentHandbookListRow } from "./handbookTree";

export interface HappyAgentHandbookPageProps {
    /**
     * The band over the page where it is a page of the window, such as
     * `HappyAgentHandbookHeader`; absent where a shell around it names it.
     */
    readonly header?: ReactNode;
    readonly status: "loading" | "ready";
    /** Why the list could not be read. */
    readonly error?: string;
    /** Why the last page or folder action did not happen, until dismissed. */
    readonly failure?: string;
    readonly onFailureDismiss?: () => void;
    readonly folders: readonly HappyAgentHandbookFolderView[];
    readonly items: readonly HappyAgentHandbookListRow[];
    /** The open page; the home shows while none is. */
    readonly selectedId?: string;
    readonly canEdit: boolean;
    readonly canApply: boolean;
    /** What the home's search box holds. */
    readonly search: string;
    readonly onSearchChange: (value: string) => void;
    /** The home lists only pages agents have unapplied edits in. */
    readonly agentDraftsOnly?: boolean;
    readonly onAgentDraftsOnlyChange?: (value: boolean) => void;
    /** Folders the home shows open when it first draws. */
    readonly defaultExpandedIds?: readonly string[];
    readonly onItemSelect: (itemId: string) => void;
    /** Back from a page to the home. */
    readonly onHome: () => void;
    /** Makes a page in a folder, or at the root for `null`. */
    readonly onItemCreate: (folderId: string | null) => void;
    /** Makes a folder in another, or a category for `null`. */
    readonly onFolderCreate: (parentId: string | null) => void;
    readonly onFolderEdit: (folderId: string) => void;
    readonly onFolderMove: (folderId: string) => void;
    readonly onFolderDelete: (folderId: string) => void;
    /** The open page. */
    readonly editor?: HappyAgentHandbookEditorProps;
    /** The open page's history, while it is open. */
    readonly history?: HappyAgentHandbookHistoryPanelProps;
    /** The apply review, while it is open. */
    readonly review?: HappyAgentHandbookReviewSheetProps;
    /** The dialog naming a folder, while it is open. */
    readonly folderDialog?: HappyAgentHandbookFolderDialogProps;
    /** "Move to…", while it is open; its tree is the page's own. */
    readonly move?: Omit<HappyAgentHandbookMovePickerProps, "tree">;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentHandbookPage — the team's handbook: how work is done here, filed
 * in folders by team. It is a page of the window, a tab like any other, with
 * `header` over it: `HappyAgentHandbookHeader`, which names it, leads back
 * from an open page through `Handbook › title`, and carries
 * `HappyAgentHandbookHeaderActions`.
 *
 * The home is a search over every page, then a section for the pages filed
 * nowhere and one for each category, each a list of its folders and pages. Opening a page shows it with where it is filed, beside
 * its history when that is open.
 *
 * People write in the drafts together and nothing reaches agents until
 * someone applies it.
 * Folders are organization: making, renaming and moving them, and moving
 * pages between them, take effect at once. Without `handbook.edit` the team's
 * pages read only; without `handbook.apply` nothing there can apply or
 * remove. The reader's private folder, first on the home, is theirs alone:
 * every tool works in it whatever their role, and nothing moves in or out.
 */
export function HappyAgentHandbookPage(props: HappyAgentHandbookPageProps) {
    const tree = handbookTreeOf(props.folders, props.items);
    const open = props.editor;
    return (
        <div
            className={["happy-handbook", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="handbook-page"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.header}
            {props.error === undefined && props.failure === undefined ? null : (
                <div className="happy-handbook__banner">
                    {props.error === undefined ? null : (
                        <Banner tone="danger" title={t().content.handbook.outOfDate}>
                            {props.error}
                        </Banner>
                    )}
                    {props.failure === undefined ? null : (
                        <Banner
                            tone="danger"
                            {...(props.onFailureDismiss
                                ? { onDismiss: props.onFailureDismiss }
                                : {})}
                        >
                            {props.failure}
                        </Banner>
                    )}
                </div>
            )}
            <div className="happy-handbook__body">
                {open !== undefined ? (
                    <HappyAgentHandbookEditor {...open} />
                ) : (
                    <ScrollArea
                        className="happy-handbook__home-scroll"
                        viewportClassName="happy-handbook__home-viewport"
                    >
                        {props.status === "loading" ? null : (
                            <HappyAgentHandbookHome
                                canEdit={props.canEdit}
                                {...(props.defaultExpandedIds === undefined
                                    ? {}
                                    : { defaultExpandedIds: props.defaultExpandedIds })}
                                onFolderCreate={props.onFolderCreate}
                                onFolderDelete={props.onFolderDelete}
                                onFolderEdit={props.onFolderEdit}
                                onFolderMove={props.onFolderMove}
                                onItemCreate={props.onItemCreate}
                                onItemSelect={props.onItemSelect}
                                onSearchChange={props.onSearchChange}
                                agentDraftsOnly={props.agentDraftsOnly ?? false}
                                onAgentDraftsOnlyChange={
                                    props.onAgentDraftsOnlyChange ?? (() => undefined)
                                }
                                search={props.search}
                                tree={tree}
                            />
                        )}
                    </ScrollArea>
                )}
                {open === undefined || props.history === undefined ? null : (
                    <HappyAgentHandbookHistoryPanel {...props.history} />
                )}
            </div>
            {props.review === undefined ? null : (
                <ModalOverlay>
                    <HappyAgentHandbookReviewSheet {...props.review} />
                </ModalOverlay>
            )}
            {props.folderDialog === undefined ? null : (
                <ModalOverlay>
                    <HappyAgentHandbookFolderDialog {...props.folderDialog} />
                </ModalOverlay>
            )}
            {props.move === undefined ? null : (
                <ModalOverlay>
                    <HappyAgentHandbookMovePicker {...props.move} tree={tree} />
                </ModalOverlay>
            )}
        </div>
    );
}

export interface HappyAgentHandbookHeaderActionsProps {
    readonly canEdit: boolean;
    /** The open page, whose own controls the header carries instead. */
    readonly editor?: HappyAgentHandbookEditorProps;
    readonly onFolderCreate: (parentId: string | null) => void;
    readonly onItemCreate: (folderId: string | null) => void;
}

/**
 * The handbook's controls, for the trailing edge of the header that names it:
 * on the home, New folder and New page for someone who may edit; with a page
 * open, that page's own. Applying every page at once is asked of Your Joy,
 * not offered here.
 */
export function HappyAgentHandbookHeaderActions(props: HappyAgentHandbookHeaderActionsProps) {
    if (props.editor) return <HappyAgentHandbookEditorActions {...props.editor} />;
    if (!props.canEdit) return null;
    return (
        <>
            <Button
                data-testid="happy-handbook-folder-create"
                icon="folder"
                onClick={() => props.onFolderCreate(null)}
                size="small"
                variant="secondary"
            >
                {t().content.handbook.newFolder}
            </Button>
            <Button
                data-testid="happy-handbook-create"
                icon="plus"
                onClick={() => props.onItemCreate(null)}
                size="small"
                variant="primary"
            >
                {t().content.handbook.newPage}
            </Button>
        </>
    );
}
