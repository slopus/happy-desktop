import type * as Y from "yjs";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import {
    DocumentEditor,
    type DocumentEditorPresence,
    type DocumentEditorPresencePayload,
    type DocumentEditorUser,
} from "../../DocumentEditor";
import { EmptyState } from "../../EmptyState";
import { MenuButton } from "../../MenuButton";
import { ScrollArea } from "../../Scrollbar";
import { Switch } from "../../Switch";

/**
 * "Security document": the Auto reviewer follows the page.
 * A private page never is one, and only an owner (`policy.edit`) changes it.
 */
export interface HappyAgentHandbookSecurityControl {
    readonly value: boolean;
    /** Why the reader can't change it; absent when they can. */
    readonly locked?: "private" | "owner";
    readonly onChange: (value: boolean) => void;
}

/** Whether what was written here has reached the server. */
export type HappyAgentHandbookDraftSync = "saved" | "saving" | "offline";

/** What the editor shows under the item's header. */
export type HappyAgentHandbookEditorContent =
    | { readonly kind: "loading" }
    /** Gone: removed, or never on this server. */
    | { readonly kind: "missing" }
    /** The text everyone writes in at once. */
    | {
          readonly kind: "live";
          readonly ydoc: Y.Doc;
          readonly user: DocumentEditorUser;
          readonly presence: readonly DocumentEditorPresence[];
          readonly onPresence: (payload: DocumentEditorPresencePayload) => void;
          readonly onPointerPress?: (pressed: boolean) => void;
          readonly sync: HappyAgentHandbookDraftSync;
          /** Why the server refused what was written here, which stays in the text unsaved. */
          readonly failure?: string;
      };

export interface HappyAgentHandbookEditorProps {
    /** The item, for the editor's identity: a different item is a different document. */
    readonly itemId: string;
    readonly title: string;
    readonly description: string;
    readonly alwaysInContext: boolean;
    /**
     * Agents do not follow the latest text yet, and why when that is known.
     * Absent while they do, or are about to.
     */
    readonly notFollowed?: { readonly reason?: string };
    /** When the text last changed, as "Edited 2 min ago". */
    readonly editedLabel?: string;
    /** Why the last title, description or always-in-context change was refused. */
    readonly metadataError?: string;
    /** May write in the page, which takes effect on its own; without it everything reads only. */
    readonly canEdit: boolean;
    /** The page reads only because it is a security document, which the reader may not change. */
    readonly securityReadOnly?: boolean;
    /** May remove the page; without it Delete is absent. */
    readonly canRemove: boolean;
    /** On a server whose Auto reviewer follows security pages; absent elsewhere. */
    readonly security?: HappyAgentHandbookSecurityControl;
    readonly content: HappyAgentHandbookEditorContent;
    readonly historyOpen: boolean;
    readonly onDescriptionChange: (value: string) => void;
    readonly onAlwaysInContextChange: (value: boolean) => void;
    readonly onHistoryToggle: () => void;
    readonly onRemove: () => void;
    /** In the reader's private tree: only they and their agents read it. */
    readonly private?: boolean;
    /** Where the page is filed, from its category down; empty at the root. */
    readonly breadcrumb?: readonly string[];
    /** Back to the handbook's home, from the breadcrumb's first step. */
    readonly onHandbookOpen?: () => void;
    /** Opens "Move to…"; absent for someone who may not organize the page's folders. */
    readonly onMove?: () => void;
}

function securityDescription(locked: "private" | "owner" | undefined): string {
    const words = t().content.handbook;
    if (locked === "private") return words.securityPrivate;
    if (locked === "owner") return words.securityOwner;
    return words.securityOpen;
}

/**
 * HappyAgentHandbookEditor — one handbook item: its title and description,
 * typed in place; whether it is always in agents' context, and whether the
 * Auto reviewer follows it as a security document, above the body; then its
 * text, written by everyone at once with each person's caret. There is no
 * Save, and saving says nothing: the header says when it last changed, and a
 * pill only when what was written here cannot reach the server.
 *
 * What is written here takes effect on its own, so nothing says so. Only when
 * agents do not follow the latest text yet does a quiet note at the foot say
 * it, and why; it lies over the space every page keeps under its last line,
 * so the text never moves for it. Someone who may not write in the page reads
 * it, and the page says why.
 */
export function HappyAgentHandbookEditor(props: HappyAgentHandbookEditorProps) {
    const words = t().content.handbook;
    const content = props.content;
    return (
        <section
            className="happy-handbook-editor"
            data-happy-desktop-ui="handbook-editor"
            data-testid="happy-handbook-editor"
        >
            <ScrollArea
                className="happy-handbook-editor__scroll"
                viewportClassName="happy-handbook-editor__viewport"
            >
                <div className="happy-handbook-editor__column">
                    {/* The page's title is its first heading; the header above names it. */}
                    <header className="happy-handbook-editor__header">
                        {props.canEdit ? null : (
                            <Banner
                                tone="neutral"
                                icon={props.securityReadOnly === true ? "shield" : "lock"}
                            >
                                {props.securityReadOnly === true
                                    ? words.readOnlySecurity
                                    : words.readOnly}
                            </Banner>
                        )}
                        {props.metadataError === undefined ? null : (
                            <Banner tone="danger" title={t().common.state.notSaved}>
                                {props.metadataError}
                            </Banner>
                        )}
                        {content.kind === "live" && content.failure !== undefined ? (
                            <Banner tone="danger" title={t().common.state.notSaved}>
                                {content.failure}
                            </Banner>
                        ) : null}
                    </header>
                    {content.kind === "missing" ? null : (
                        <div className="happy-handbook-editor__settings">
                            <label
                                className="happy-handbook-editor__field-label"
                                htmlFor={`description-${props.itemId}`}
                            >
                                {t().common.word.description}
                            </label>
                            <input
                                className="happy-handbook-editor__description"
                                id={`description-${props.itemId}`}
                                data-testid="happy-handbook-description"
                                onChange={(event) =>
                                    props.onDescriptionChange(event.currentTarget.value)
                                }
                                placeholder={
                                    props.canEdit
                                        ? words.descriptionPlaceholder
                                        : words.noDescription
                                }
                                readOnly={!props.canEdit}
                                value={props.description}
                            />
                            <Switch
                                checked={props.alwaysInContext}
                                data-testid="happy-handbook-always"
                                description={words.alwaysDescription}
                                disabled={!props.canEdit}
                                label={words.alwaysInContext}
                                onChange={props.onAlwaysInContextChange}
                                size="small"
                            />
                            {props.security === undefined ? null : (
                                <Switch
                                    checked={props.security.value}
                                    data-testid="happy-handbook-security"
                                    description={securityDescription(
                                        // Read only, the banner above already says why.
                                        !props.canEdit && props.security.locked === "owner"
                                            ? undefined
                                            : props.security.locked,
                                    )}
                                    disabled={!props.canEdit || props.security.locked !== undefined}
                                    label={words.securityDocument}
                                    onChange={props.security.onChange}
                                    size="small"
                                />
                            )}
                        </div>
                    )}
                    {content.kind === "missing" ? (
                        <EmptyState
                            description={words.missingDescription}
                            icon="doc"
                            size="panel"
                            title={words.missingTitle}
                        />
                    ) : content.kind === "loading" ? (
                        <div className="happy-handbook-editor__reading" />
                    ) : (
                        <DocumentEditor
                            data-testid="happy-handbook-document"
                            editable={props.canEdit}
                            focusOnType={props.canEdit}
                            key={props.itemId}
                            {...(content.onPointerPress === undefined
                                ? {}
                                : { onPointerPress: content.onPointerPress })}
                            onPresence={content.onPresence}
                            presence={content.presence}
                            user={content.user}
                            ydoc={content.ydoc}
                        />
                    )}
                </div>
            </ScrollArea>
            {props.notFollowed === undefined || content.kind === "missing" ? null : (
                <p
                    className="happy-handbook-editor__note"
                    data-testid="happy-handbook-not-followed"
                    role="status"
                >
                    {props.notFollowed.reason === undefined
                        ? words.notFollowedUntilEdit
                        : `${words.notFollowed} ${props.notFollowed.reason}`}
                </p>
            )}
        </section>
    );
}

const HISTORY = "history";
const MOVE = "move";
const REMOVE = "remove";

/**
 * An open page's controls, for the trailing edge of the header that names it:
 * whether the text has reached the server and when it last changed; and `…`
 * with History, Move to…, and Delete.
 */
export function HappyAgentHandbookEditorActions(props: HappyAgentHandbookEditorProps) {
    const words = t().content.handbook;
    const menuItems = [
        {
            kind: "item" as const,
            id: HISTORY,
            label: words.history,
            icon: "history" as const,
            checked: props.historyOpen,
        },
        ...(props.onMove !== undefined
            ? [
                  {
                      kind: "item" as const,
                      id: MOVE,
                      label: words.moveTo,
                      icon: "folder-open" as const,
                  },
              ]
            : []),
        ...(props.canRemove
            ? [
                  {
                      kind: "item" as const,
                      id: REMOVE,
                      label: t().common.action.delete,
                      icon: "trash" as const,
                      danger: true,
                  },
              ]
            : []),
    ];
    return (
        <>
            {props.content.kind === "live" && props.content.sync === "offline" ? (
                <span
                    className="happy-handbook-editor__offline"
                    data-testid="happy-handbook-sync"
                    role="status"
                >
                    {words.offline}
                </span>
            ) : props.content.kind === "live" && props.editedLabel !== undefined ? (
                <span className="happy-handbook-editor__edited" data-testid="happy-handbook-sync">
                    {props.editedLabel}
                </span>
            ) : null}
            <MenuButton
                align="end"
                className="happy-handbook-editor__more"
                icon="more"
                items={menuItems}
                label={words.moreActions}
                selected={props.historyOpen}
                onSelect={(id) => {
                    if (id === HISTORY) props.onHistoryToggle();
                    else if (id === MOVE) props.onMove?.();
                    else if (id === REMOVE) props.onRemove();
                }}
                size="small"
                variant="ghost"
            />
        </>
    );
}
