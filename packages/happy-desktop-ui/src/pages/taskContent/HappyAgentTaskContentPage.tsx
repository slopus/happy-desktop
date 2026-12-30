import { type CSSProperties, type KeyboardEvent, type ReactNode, useState } from "react";
import { Avatar } from "../../Avatar";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import type { EntityIconTile } from "../../EntityIconImage";
import type { IconName } from "../../Icon";
import { PanelHeader } from "../../PanelHeader";
import { t } from "happy-desktop-i18n";

/** The host's bound on a task's name, in characters. */
const TITLE_LIMIT = 256;

export interface HappyAgentTaskContentPageProps {
    /** The mark of the kind of content, worn without a picture of the task's own. */
    icon: IconName;
    /** The task's name; absent until someone or something has named it. */
    title?: string;
    /** What stands in for the name until then, such as "Untitled document". */
    titlePlaceholder: string;
    /** The task's picture, or its icon's rendition with `imageTile`; absent without one. */
    imageUrl?: string;
    /** The tile an icon is drawn on, for an `imageUrl` that is an entity icon. */
    imageTile?: EntityIconTile;
    /** The content itself: the editor, or the list. */
    children?: ReactNode;
    /** Said in place of its name once it is no longer the reader's, with its picture and controls gone too. */
    gone?: string;
    /** Renames it; absent for someone who may only view it, who the header says so to. */
    onTitleCommit?: (title: string) => void;
    /** Puts the caret in the title with all of it selected, as for one just made. */
    titleFocus?: boolean;
    /** The caret was put in the title. */
    onTitleFocused?: () => void;
    /** Opens the picker of its picture under its face; absent where it may not be changed. */
    onPictureEdit?: (at: { readonly x: number; readonly y: number }) => void;
    /** The task's own header controls: who else is here, sharing, its privacy. */
    actions?: ReactNode;
    /** Why the reader's last change was not made. */
    failure?: { readonly message: string; readonly onDismiss: () => void };
    /** What the reader wrote that the server would not take: copying it, or letting it go. */
    unsaved?: { readonly onCopy: () => void; readonly onDismiss: () => void };
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** Puts the caret where the content is written in: the document's text, or the list's add field. */
function contentFocus(field: HTMLElement): void {
    const page = field.closest(".happy-task-content");
    page?.querySelector<HTMLElement>(
        '.happy-task-content__body :is(.bn-editor[contenteditable="true"], .happy-agent-todo-surface__add input)',
    )?.focus();
}

/**
 * Its name, typed over in place: Enter or leaving it renames, Escape puts it
 * back. The field shows the task's own name for as long as nothing is typed,
 * so a name the server gives it meanwhile appears under the caret, and what
 * is typed is never taken away by one. Left empty, it names nothing.
 */
function TaskContentTitle(props: {
    title: string | undefined;
    placeholder: string;
    focus: boolean;
    onFocused?: () => void;
    onCommit: (title: string) => void;
    /** Enter was pressed: the reader goes on to write the content itself. */
    onNext: (field: HTMLElement) => void;
}) {
    // What is being typed; absent while the name shown is the task's own.
    const [draft, setDraft] = useState<string>();
    const commit = (): void => {
        const title = draft?.trim();
        setDraft(undefined);
        if (title && title !== props.title) props.onCommit(title);
    };
    const { focus, onFocused } = props;
    const attach = (field: HTMLInputElement | null): void => {
        if (field === null || !focus) return;
        field.focus();
        field.select();
        onFocused?.();
    };
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") {
            event.preventDefault();
            // Leaving the field is what renames.
            props.onNext(event.currentTarget);
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setDraft(undefined);
        }
    };
    return (
        <input
            aria-label={t().documents.titleLabel}
            className="happy-task-content__title-field"
            data-testid="happy-task-content-title"
            maxLength={TITLE_LIMIT}
            onBlur={commit}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={onKeyDown}
            placeholder={props.placeholder}
            ref={attach}
            spellCheck={false}
            type="text"
            value={draft ?? props.title ?? ""}
        />
    );
}

/**
 * HappyAgentTaskContentPage — what a task holds besides its conversation, as
 * the main content of that task's page: a header band, and the content under it.
 *
 * The header carries the task's face and name at the leading edge, where
 * someone who may edit it changes both in place, and the task's own controls
 * at the far edge. The far corner is left clear for the toggle of the side
 * pane, which the layout around the page draws there. Someone who may only
 * view it changes neither, and "View only" beside the name says why nothing
 * here can be changed.
 *
 * What goes wrong is said on a card laid over the top of the content, so the
 * page never moves for it.
 */
export function HappyAgentTaskContentPage(props: HappyAgentTaskContentPageProps) {
    const words = t().documents;
    const gone = props.gone !== undefined;
    const onPictureEdit = gone ? undefined : props.onPictureEdit;
    const face = (
        <Avatar
            aria-hidden="true"
            {...(props.imageUrl && !gone ? { imageUrl: props.imageUrl } : { icon: props.icon })}
            {...(props.imageTile && !gone ? { imageTile: props.imageTile } : {})}
            initials=""
            size="sm"
            type="agent"
        />
    );
    return (
        <div
            className={["happy-task-content", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-task-content"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader
                className="happy-task-content__header"
                title={
                    <div className="happy-task-content__lead">
                        {onPictureEdit ? (
                            <button
                                aria-label={words.changePicture}
                                className="happy-task-content__face"
                                data-testid="happy-task-content-picture"
                                onClick={(event) => {
                                    const box = event.currentTarget.getBoundingClientRect();
                                    onPictureEdit({ x: box.left, y: box.bottom + 4 });
                                }}
                                title={words.changePicture}
                                type="button"
                            >
                                {face}
                            </button>
                        ) : (
                            face
                        )}
                        {gone ? (
                            <h1 className="happy-task-content__title">{props.gone}</h1>
                        ) : props.onTitleCommit ? (
                            <TaskContentTitle
                                focus={props.titleFocus === true}
                                onCommit={props.onTitleCommit}
                                {...(props.onTitleFocused
                                    ? { onFocused: props.onTitleFocused }
                                    : {})}
                                onNext={(field) => {
                                    field.blur();
                                    contentFocus(field);
                                }}
                                placeholder={props.titlePlaceholder}
                                title={props.title}
                            />
                        ) : (
                            <>
                                <h1
                                    className="happy-task-content__title"
                                    data-placeholder={props.title === undefined ? "" : undefined}
                                >
                                    {props.title ?? props.titlePlaceholder}
                                </h1>
                                <Badge
                                    className="happy-task-content__view-only"
                                    label={words.viewOnly}
                                    variant="outline"
                                />
                            </>
                        )}
                    </div>
                }
                trailing={gone ? undefined : props.actions}
            />
            <div className="happy-task-content__body">
                {props.children}
                {props.failure || props.unsaved ? (
                    <div className="happy-task-content__notices">
                        {props.unsaved ? (
                            <Banner
                                action={{
                                    label: words.unsaved.copy,
                                    onClick: props.unsaved.onCopy,
                                }}
                                onDismiss={props.unsaved.onDismiss}
                                tone="warning"
                            >
                                {words.unsaved.message}
                            </Banner>
                        ) : null}
                        {props.failure ? (
                            <Banner onDismiss={props.failure.onDismiss} tone="danger">
                                {props.failure.message}
                            </Banner>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
