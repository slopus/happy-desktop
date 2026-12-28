import { type ReactNode, use, useSyncExternalStore } from "react";
import {
    HAPPY_AGENT_TASK_UNNAMED,
    happyAgentEntityTile,
    happyAgentTaskContentRead,
    type HappyAgentTask,
    type HappyAgentTaskContent,
    type HappyAgentTaskContentKind,
    type HappyAgentTaskContents,
    type HappyAgentTaskContentsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import {
    type DocumentEditorUser,
    EntityEditContext,
    HappyAgentTaskContentPage,
    type IconName,
    type NewTabCreate,
} from "happy-desktop-ui";
import { type AgentFace, taskFace } from "./agentFaces";
import {
    HappyAgentDocumentSurface,
    HappyAgentTodoSurface,
} from "./views/HappyAgentCollaborativeEditors";

/** What the view of a task's content is drawn with. */
interface TaskContentViewProps {
    readonly contents: HappyAgentTaskContents;
    readonly agentId: string;
    /** The reader may only look at it. */
    readonly readOnly: boolean;
    /** Whether it is the window's place to type. */
    readonly focusOnType: boolean;
    /** Who the reader is to the others writing in it. */
    readonly user: DocumentEditorUser;
    readonly onLinkOpen: (url: string) => void;
}

/** One kind of content a task can hold: everything this app needs to know to offer and show it. */
export interface TaskContentKindEntry {
    /** Its mark, worn where the task has no picture of its own. */
    readonly icon: IconName;
    /** Its picture on a New Tab, and its animated mark in the sidebar where the task has no picture of its own. */
    readonly animation: NonNullable<NewTabCreate["animation"]>;
    readonly words: () => {
        readonly label: string;
        /** What it is for, on a New Tab. */
        readonly detail: string;
        /** What stands in for a name until it has one. */
        readonly untitled: string;
    };
    /** What its conversation says before the first message; nothing a reader may not have done. */
    readonly chat: (writable: boolean) => {
        readonly text: string;
        readonly suggestions: readonly string[];
    };
    /** The content itself, over its own store. */
    readonly view: (props: TaskContentViewProps) => ReactNode;
}

/**
 * Every kind this app shows, and the one place that says what each is. A task
 * of any other kind is a plain task here (`happyAgentTaskContentRead`).
 */
export const TASK_CONTENT_KINDS: Readonly<Record<HappyAgentTaskContentKind, TaskContentKindEntry>> =
    {
        document: {
            icon: "doc",
            animation: "memo",
            words: () => {
                const words = t().documents;
                return {
                    label: words.document,
                    detail: words.newDocumentDetail,
                    untitled: words.untitledDocument,
                };
            },
            chat: (writable) => {
                const words = t().documents.chat.document;
                return writable
                    ? {
                          text: words.emptyWrite,
                          suggestions: [words.summarize, words.proofread, words.outline],
                      }
                    : {
                          text: words.emptyRead,
                          suggestions: [words.summarize, words.questions, words.explain],
                      };
            },
            view: (props) => (
                <HappyAgentDocumentSurface
                    focusOnType={props.focusOnType}
                    onLinkOpen={props.onLinkOpen}
                    readOnly={props.readOnly}
                    store={props.contents.document(props.agentId)}
                    // The caret starts in a new one's title instead.
                    titled
                    user={props.user}
                />
            ),
        },
        todo_list: {
            icon: "tasks",
            animation: "checkmark",
            words: () => {
                const words = t().documents;
                return {
                    label: words.todoList,
                    detail: words.newTodoListDetail,
                    untitled: words.untitledTodoList,
                };
            },
            chat: (writable) => {
                const words = t().documents.chat.todoList;
                return writable
                    ? {
                          text: words.emptyWrite,
                          suggestions: [words.first, words.breakDown, words.group],
                      }
                    : { text: words.emptyRead, suggestions: [words.first, words.left] };
            },
            view: (props) => (
                <HappyAgentTodoSurface
                    backdrop="wallpaper"
                    focusOnType={props.focusOnType}
                    readOnly={props.readOnly}
                    store={props.contents.todoList(props.agentId)}
                />
            ),
        },
    };

/** What a task holds, or undefined for a plain task and for one to be shown as one. */
export function taskContentKindOf(task: HappyAgentTask): TaskContentKindEntry | undefined {
    const content = happyAgentTaskContentRead(task.about);
    return content && TASK_CONTENT_KINDS[content.kind];
}

/**
 * A task's name, or the placeholder that stands in for it, never stored: a
 * draft is a New Tab nobody has sent from, and one that holds something is
 * untitled until a person or its server names it. The real name replaces it
 * in the same box.
 */
export function taskNameShown(task: HappyAgentTask): {
    readonly label: string;
    readonly labelPlaceholder?: true;
} {
    const content = taskContentKindOf(task);
    if (content)
        return task.name === HAPPY_AGENT_TASK_UNNAMED
            ? { label: content.words().untitled, labelPlaceholder: true }
            : { label: task.name };
    return task.draft === true
        ? { label: t().app.newTabFlow.title, labelPlaceholder: true }
        : { label: task.name };
}

/** A task's name in a sentence or a list of names; content nobody has named yet is untitled there too. */
export function taskNameSaid(task: HappyAgentTask): string {
    return taskContentKindOf(task) ? taskNameShown(task).label : task.name;
}

/** A task's face: `taskFace`, or the mark of what it holds where it has no picture of its own. */
export function taskContentFace(task: HappyAgentTask): AgentFace & { readonly icon?: IconName } {
    const content = task.avatar ? undefined : taskContentKindOf(task);
    return content ? { initials: "", icon: content.icon } : taskFace(task);
}

const PLAIN = new WeakMap<object, unknown>();

/** One value as a server that shows no content has it; the same one for the same value. */
function plainOf<Value extends object>(value: Value, make: () => Value): Value {
    let plain = PLAIN.get(value) as Value | undefined;
    if (plain === undefined) PLAIN.set(value, (plain = make()));
    return plain;
}

function taskPlain(task: HappyAgentTask): HappyAgentTask {
    if (task.about === undefined) return task;
    return plainOf(task, () => {
        const { about: _about, ...plain } = task;
        return plain;
    });
}

/**
 * The tasks a server lists, as this window shows them: where the server shows
 * no content, each is the plain task it is.
 */
export function taskContentsShown<
    Listed extends {
        readonly tasks?: readonly HappyAgentTask[];
        readonly taskVisiting?: HappyAgentTask;
    },
>(listed: Listed, contents: Pick<HappyAgentTaskContentsSnapshot, "enabled" | "loading">): Listed {
    if (contents.enabled || contents.loading) return listed;
    const { tasks, taskVisiting } = listed;
    if (
        taskVisiting?.about === undefined &&
        (tasks === undefined || tasks.every((task) => task.about === undefined))
    )
        return listed;
    return plainOf(listed, () => ({
        ...listed,
        ...(tasks ? { tasks: tasks.map(taskPlain) } : {}),
        ...(taskVisiting ? { taskVisiting: taskPlain(taskVisiting) } : {}),
    }));
}

/**
 * What a task holds, as the main content of that task's page: its editor or
 * list under a header with the task's own name, picture and controls. The
 * task's conversation stands in the side pane of the layout around it.
 */
export function HappyAgentTaskContentSurface(props: {
    readonly contents: HappyAgentTaskContents;
    readonly content: HappyAgentTaskContent;
    readonly task: HappyAgentTask;
    /** Whether the reader may change it, its name and its picture. */
    readonly writable: boolean;
    readonly focusOnType: boolean;
    readonly user: DocumentEditorUser;
    /** The task's own header controls: who else is here, sharing, its privacy. */
    readonly actions: ReactNode;
    readonly onRename: (name: string) => void;
    readonly onLinkOpen: (url: string) => void;
}) {
    const { content, contents, task, writable } = props;
    const { agentId } = content;
    const snapshot = useSyncExternalStore(contents.subscribe, contents.get, contents.get);
    const picture = use(EntityEditContext)({ kind: "task", id: task.id });
    const kind = TASK_CONTENT_KINDS[content.kind];
    const failure = snapshot.failures.get(agentId);
    const unsaved = snapshot.unsaved.get(agentId);
    const tile = task.avatar?.icon ? happyAgentEntityTile(task.avatar.icon) : undefined;
    return (
        <HappyAgentTaskContentPage
            actions={props.actions}
            {...(failure === undefined
                ? {}
                : {
                      failure: {
                          message: failure.message,
                          onDismiss: () => contents.failureDismiss(agentId),
                      },
                  })}
            icon={kind.icon}
            {...(task.avatar ? { imageUrl: task.avatar.url } : {})}
            {...(tile ? { imageTile: tile } : {})}
            {...(writable ? { onTitleCommit: props.onRename } : {})}
            {...(writable && picture && !picture.disabled ? { onPictureEdit: picture.open } : {})}
            onTitleFocused={contents.titleFocused}
            {...(task.name === HAPPY_AGENT_TASK_UNNAMED ? {} : { title: task.name })}
            titleFocus={snapshot.titleFocus === agentId}
            titlePlaceholder={kind.words().untitled}
            {...(unsaved === undefined
                ? {}
                : {
                      unsaved: {
                          onCopy: () => void navigator.clipboard?.writeText(unsaved),
                          onDismiss: () => contents.unsavedDismiss(agentId),
                      },
                  })}
        >
            {kind.view({
                contents,
                agentId,
                readOnly: !writable,
                focusOnType: props.focusOnType,
                user: props.user,
                onLinkOpen: props.onLinkOpen,
            })}
        </HappyAgentTaskContentPage>
    );
}
