import type * as Y from "yjs";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import {
    DocumentEditor,
    type DocumentEditorPresence,
    type DocumentEditorPresencePayload,
    type DocumentEditorUser,
} from "../../DocumentEditor";
import { EmptyState } from "../../EmptyState";
import { MenuButton } from "../../MenuButton";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import { Switch } from "../../Switch";
import { HandbookComparison } from "./HandbookComparison";
import {
    HandbookFaces,
    type HappyAgentHandbookComparisonView,
    type HappyAgentHandbookPerson,
} from "./handbookPresentation";

/**
 * "Security document": the Auto reviewer follows the page once it is applied.
 * A private page never is one, and only an owner (`policy.edit`) changes it.
 */
export interface HappyAgentHandbookSecurityControl {
    /** The draft's value, which the next apply publishes. */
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
    /** The draft everyone writes in at once. */
    | {
          readonly kind: "live";
          readonly ydoc: Y.Doc;
          readonly user: DocumentEditorUser;
          readonly presence: readonly DocumentEditorPresence[];
          readonly onPresence: (payload: DocumentEditorPresencePayload) => void;
          readonly onPointerPress?: (pressed: boolean) => void;
          readonly sync: HappyAgentHandbookDraftSync;
          /** Why the server refused what was written here, which stays in the draft unsaved. */
          readonly failure?: string;
      };

export interface HappyAgentHandbookEditorProps {
    /** The item, for the editor's identity: a different item is a different document. */
    readonly itemId: string;
    readonly title: string;
    readonly description: string;
    readonly alwaysInContext: boolean;
    /** The revision agents follow; `null` for an item never applied. */
    readonly revision: number | null;
    /** The draft or its metadata says something agents have not been given. */
    readonly pending: boolean;
    /** Whose edits are not applied yet. */
    readonly pendingPeople: readonly HappyAgentHandbookPerson[];
    /** When the draft last changed, as "Edited 2 min ago". */
    readonly editedLabel?: string;
    /** Why the last title, description or always-in-context change was refused. */
    readonly metadataError?: string;
    /** May create items and edit drafts (`handbook.edit`); without it everything reads only. */
    readonly canEdit: boolean;
    /** May apply and remove (`handbook.apply`); without it those controls are absent. */
    readonly canApply: boolean;
    /** On a server whose Auto reviewer follows security pages; absent elsewhere. */
    readonly security?: HappyAgentHandbookSecurityControl;
    /**
     * A security document the reader can't apply or remove, whatever `canApply`
     * says: only an owner can. Its draft stays theirs to edit.
     */
    readonly ownerApplies?: boolean;
    readonly content: HappyAgentHandbookEditorContent;
    readonly historyOpen: boolean;
    readonly onDescriptionChange: (value: string) => void;
    readonly onAlwaysInContextChange: (value: boolean) => void;
    readonly onHistoryToggle: () => void;
    readonly onApply: () => void;
    readonly onDiscard: () => void;
    readonly onRemove: () => void;
    /** In the reader's private tree: only they and their agents read it. */
    readonly private?: boolean;
    /** Where the page is filed, from its category down; empty at the root. */
    readonly breadcrumb?: readonly string[];
    /** Back to the handbook's home, from the breadcrumb's first step. */
    readonly onHandbookOpen?: () => void;
    /** Opens "Move to…"; offered with `canEdit`. */
    readonly onMove?: () => void;
    /**
     * How the body shows an unapplied draft: `diff`, the change from what
     * agents follow to the draft, inline; or `plain`, the draft alone, to
     * write in. Absent, the editor shows; the owner decides when the diff stands in.
     */
    readonly view?: HappyAgentHandbookEditorView;
    readonly onViewChange?: (view: HappyAgentHandbookEditorView) => void;
    /** What agents follow, and the draft, for the diff. */
    readonly comparison?: HappyAgentHandbookComparisonView;
}

export type HappyAgentHandbookEditorView = "diff" | "plain";

function securityDescription(locked: "private" | "owner" | undefined): string {
    const words = t().content.handbook;
    if (locked === "private") return words.securityPrivate;
    if (locked === "owner") return words.securityOwner;
    return words.securityOpen;
}

/**
 * HappyAgentHandbookEditor — one handbook item: its title and description,
 * typed in place; whether it is always in agents' context, and whether the
 * Auto reviewer follows it as a security document, above the body in both
 * Diff and Plain; then its draft, written by everyone at once with each
 * person's caret. There is no Save, and saving says nothing: the header says
 * when it last changed, and a pill only when what was written here cannot
 * reach the server.
 *
 * Nothing here changes what agents follow. The header says whether the draft
 * is applied, and Apply opens the review that publishes it. Without
 * `handbook.edit` every field reads only; without `handbook.apply` Apply and
 * Remove are absent. A security document is an owner's to apply or remove;
 * anyone else who may edit it writes its draft, and the page says an owner
 * applies it.
 */
export function HappyAgentHandbookEditor(props: HappyAgentHandbookEditorProps) {
    const words = t().content.handbook;
    const content = props.content;
    // The draft's diff stands in for the editor while it is asked for.
    const diff =
        props.pending && (props.view ?? "plain") === "diff" && props.comparison !== undefined
            ? props.comparison
            : undefined;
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
                        {props.canEdit && props.ownerApplies === true ? (
                            <Banner tone="neutral" icon="shield">
                                {props.security?.value === false
                                    ? words.ownerAppliesOrdinary
                                    : words.ownerAppliesSecurity}
                            </Banner>
                        ) : null}
                        {props.canEdit ? null : (
                            <Banner tone="neutral" icon="lock">
                                {words.readOnly}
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
                                    description={securityDescription(props.security.locked)}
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
                    ) : diff ? (
                        <div className="happy-handbook-editor__diff">
                            <HandbookComparison comparison={diff} />
                        </div>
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
        </section>
    );
}

const HISTORY = "history";
const DISCARD = "discard";
const MOVE = "move";
const REMOVE = "remove";

/**
 * An open page's controls, for the trailing edge of the header that names it:
 * who has unapplied edits and Apply while there are any; Diff or Plain for
 * how the draft is shown; whether the draft has reached the server and when
 * it last changed; and `…` with History, Move to…, Discard unapplied changes,
 * and Delete.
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
        ...(props.canEdit && props.onMove !== undefined
            ? [
                  {
                      kind: "item" as const,
                      id: MOVE,
                      label: words.moveTo,
                      icon: "folder-open" as const,
                  },
              ]
            : []),
        ...(props.canEdit && props.pending && props.revision !== null
            ? [
                  {
                      kind: "item" as const,
                      id: DISCARD,
                      label: words.discardPending,
                      icon: "repeat" as const,
                  },
              ]
            : []),
        ...(props.canApply && props.ownerApplies !== true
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
            {props.pending ? (
                <span className="happy-handbook-editor__pending">
                    <HandbookFaces people={props.pendingPeople} />
                    {props.canApply ? (
                        <Button
                            data-testid="happy-handbook-apply"
                            disabled={props.ownerApplies === true}
                            {...(props.ownerApplies === true
                                ? { title: words.ownerOnlyApply }
                                : {})}
                            onClick={props.onApply}
                            size="small"
                            variant="primary"
                        >
                            {words.apply}
                        </Button>
                    ) : null}
                </span>
            ) : null}
            {props.pending && props.comparison !== undefined ? (
                <SegmentedControl
                    aria-label={words.draftView}
                    onChange={(value) => props.onViewChange?.(value === "plain" ? "plain" : "diff")}
                    segments={[
                        { value: "diff", label: words.diff },
                        { value: "plain", label: words.plain },
                    ]}
                    size="small"
                    value={props.view ?? "plain"}
                />
            ) : null}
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
                    else if (id === DISCARD) props.onDiscard();
                    else if (id === REMOVE) props.onRemove();
                }}
                size="small"
                variant="ghost"
            />
        </>
    );
}
