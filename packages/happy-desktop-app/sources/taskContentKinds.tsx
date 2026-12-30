import { type ComponentProps, type ReactNode, use, useSyncExternalStore } from "react";
import {
    HAPPY_AGENT_TASK_UNNAMED,
    happyAgentEntityTile,
    happyAgentTaskContentRead,
    happyAgentTaskContentShown,
    type HappyAgentArtifactViewerStore,
    type HappyAgentTask,
    type HappyAgentTaskContent,
    type HappyAgentTaskContentKind,
    type HappyAgentTaskContentMadeKind,
    type HappyAgentTaskContents,
    type HappyAgentTaskContentsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import {
    type DocumentEditorUser,
    EntityEditContext,
    HappyAgentQuestCard as QuestCard,
    HappyAgentTaskContentPage,
    type IconName,
    type NewTabCreate,
} from "happy-desktop-ui";
import { type AgentFace, taskFace } from "./agentFaces";
import {
    HappyAgentDocumentSurface,
    HappyAgentTodoSurface,
} from "./views/HappyAgentCollaborativeEditors";
import { HappyAgentQuestTab, QuestWindowContext } from "./views/HappyAgentQuestMissionsSurface";

/**
 * The task's own page around its content, with the content's own `tools` in its
 * header, or `gone` in place of all the header says of a task the reader has lost.
 */
export type TaskContentPage = (content: ReactNode, tools?: ReactNode, gone?: string) => ReactNode;

/** What the view of a task's content is drawn with. */
interface TaskContentViewProps {
    readonly task: HappyAgentTask;
    readonly contents: HappyAgentTaskContents;
    readonly agentId: string;
    /** The reader may only look at it. */
    readonly readOnly: boolean;
    /** Whether it is the window's place to type. */
    readonly focusOnType: boolean;
    /** Who the reader is to the others writing in it. */
    readonly user: DocumentEditorUser;
    readonly onLinkOpen: (url: string) => void;
    /** Draws an artifact's viewer on `page`, with what the window around it supplies. */
    readonly artifact: (store: HappyAgentArtifactViewerStore, page: TaskContentPage) => ReactNode;
}

/** One kind of content a task can hold: everything this app needs to know to show it. */
export interface TaskContentKindEntry {
    /** Its mark, worn where the task has no picture of its own. */
    readonly icon: IconName;
    /** Its animated mark, in the sidebar where the task has no picture of its own, and on a New Tab. */
    readonly animation: NonNullable<NewTabCreate["animation"]>;
    readonly words: () => {
        readonly label: string;
        /** What stands in for a name until it has one. */
        readonly untitled: string;
    };
    /** What its conversation says before the first message; nothing a reader may not have done. */
    readonly chat: (writable: boolean) => {
        readonly text: string;
        readonly suggestions: readonly string[];
    };
    /** The content itself, over its own store, put on the task's `page`. */
    readonly view: (props: TaskContentViewProps, page: TaskContentPage) => ReactNode;
}

/** A kind a person makes on a New Tab. */
interface TaskContentMadeKindEntry extends TaskContentKindEntry {
    /** What it is for, said there. */
    readonly detail: () => string;
}

/**
 * Every kind this app shows, and the one place that says what each is. A task
 * of any other kind is a plain task here (`happyAgentTaskContentRead`).
 */
export const TASK_CONTENT_KINDS: Readonly<
    Record<HappyAgentTaskContentMadeKind, TaskContentMadeKindEntry> &
        Record<
            Exclude<HappyAgentTaskContentKind, HappyAgentTaskContentMadeKind>,
            TaskContentKindEntry
        >
> = {
    document: {
        icon: "doc",
        animation: "memo",
        words: () => {
            const words = t().documents;
            return {
                label: words.document,
                untitled: words.untitledDocument,
            };
        },
        detail: () => t().documents.newDocumentDetail,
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
        view: (props, page) =>
            page(
                <HappyAgentDocumentSurface
                    focusOnType={props.focusOnType}
                    onLinkOpen={props.onLinkOpen}
                    readOnly={props.readOnly}
                    store={props.contents.document(props.agentId)}
                    // The caret starts in a new one's title instead.
                    titled
                    user={props.user}
                />,
            ),
    },
    todo_list: {
        icon: "tasks",
        animation: "checkmark",
        words: () => {
            const words = t().documents;
            return {
                label: words.todoList,
                untitled: words.untitledTodoList,
            };
        },
        detail: () => t().documents.newTodoListDetail,
        chat: (writable) => {
            const words = t().documents.chat.todoList;
            return writable
                ? {
                      text: words.emptyWrite,
                      suggestions: [words.first, words.breakDown, words.group],
                  }
                : { text: words.emptyRead, suggestions: [words.first, words.left] };
        },
        view: (props, page) =>
            page(
                <HappyAgentTodoSurface
                    backdrop="wallpaper"
                    focusOnType={props.focusOnType}
                    readOnly={props.readOnly}
                    store={props.contents.todoList(props.agentId)}
                />,
            ),
    },
    // It has no content of its own to read: what it shows is its task's.
    quest: {
        icon: "folder",
        animation: "party",
        words: () => ({
            label: t().app.quests.quest,
            untitled: t().documents.untitledQuest,
        }),
        chat: (writable) => {
            const words = t().documents.chat.quest;
            return writable
                ? { text: words.emptyWrite, suggestions: [words.steps, words.status] }
                : { text: words.emptyRead, suggestions: [words.status] };
        },
        view: ({ task }, page) => {
            const { label, labelPlaceholder } = taskNameShown(task);
            const tile = task.avatar?.icon ? happyAgentEntityTile(task.avatar.icon) : undefined;
            const { owner } = task;
            return (
                <HappyAgentQuestCard
                    page={page}
                    questId={task.conversation.id}
                    namePlaceholder={labelPlaceholder === true}
                    quest={{
                        name: label,
                        ...(task.avatar ? { imageUrl: task.avatar.url } : {}),
                        ...(tile ? { imageTile: tile } : {}),
                        ...(owner?.userId === undefined || owner.name === undefined
                            ? {}
                            : { owner: { userId: owner.userId, name: owner.name } }),
                    }}
                />
            );
        },
    },
    artifact: {
        icon: "spark",
        animation: "sparkles",
        words: () => {
            const words = t().documents;
            return { label: words.artifact, untitled: words.untitledArtifact };
        },
        chat: (writable) => {
            const words = t().documents.chat.artifact;
            return writable
                ? {
                      text: words.emptyWrite,
                      suggestions: [words.explain, words.changes, words.improve],
                  }
                : { text: words.emptyRead, suggestions: [words.explain, words.changes] };
        },
        view: (props, page) => props.artifact(props.contents.artifact(props.agentId), page),
    },
};

/** A quest with all there is to it, or its name, picture and owner alone on a server without missions. */
function HappyAgentQuestCard(
    props: { readonly page: TaskContentPage; readonly questId: string } & ComponentProps<
        typeof QuestCard
    >,
) {
    const { page, questId, ...card } = props;
    const window = use(QuestWindowContext);
    return window ? (
        <HappyAgentQuestTab
            page={(content, gone) => page(content, undefined, gone)}
            questId={questId}
            window={window}
        />
    ) : (
        page(<QuestCard {...card} />)
    );
}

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

const PLAIN = new WeakMap<object, { readonly shown: string; readonly value: unknown }>();

/** One value as a server that shows only the `shown` kinds has it; the same one for the same value. */
function plainOf<Value extends object>(value: Value, shown: string, make: () => Value): Value {
    const kept = PLAIN.get(value);
    if (kept?.shown === shown) return kept.value as Value;
    const plain = make();
    PLAIN.set(value, { shown, value: plain });
    return plain;
}

/**
 * The tasks a server lists, as this window shows them: one of a kind the
 * server does not show, or this app cannot, is the plain task it also is.
 */
export function taskContentsShown<
    Listed extends {
        readonly tasks?: readonly HappyAgentTask[];
        readonly taskVisiting?: HappyAgentTask;
    },
>(
    listed: Listed,
    contents: Pick<HappyAgentTaskContentsSnapshot, "shown" | "loading" | "plain">,
): Listed {
    if (contents.loading) return listed;
    const shown = `${contents.shown.join()}|${[...contents.plain].join()}`;
    const hidden = (task: HappyAgentTask): boolean =>
        task.about !== undefined && happyAgentTaskContentShown(task.about, contents) === undefined;
    const taskShown = (task: HappyAgentTask): HappyAgentTask =>
        hidden(task)
            ? plainOf(task, shown, () => {
                  const { about: _about, ...plain } = task;
                  return plain;
              })
            : task;
    const { tasks, taskVisiting } = listed;
    if (!(taskVisiting && hidden(taskVisiting)) && !tasks?.some(hidden)) return listed;
    return plainOf(listed, shown, () => ({
        ...listed,
        ...(tasks ? { tasks: tasks.map(taskShown) } : {}),
        ...(taskVisiting ? { taskVisiting: taskShown(taskVisiting) } : {}),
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
    /** Draws an artifact's viewer on the page it is given. */
    readonly artifact: TaskContentViewProps["artifact"];
}) {
    const { content, contents, task, writable } = props;
    const { agentId } = content;
    const snapshot = useSyncExternalStore(contents.subscribe, contents.get, contents.get);
    const picture = use(EntityEditContext)({ kind: "task", id: task.id });
    const kind = TASK_CONTENT_KINDS[content.kind];
    const failure = snapshot.failures.get(agentId);
    const unsaved = snapshot.unsaved.get(agentId);
    const tile = task.avatar?.icon ? happyAgentEntityTile(task.avatar.icon) : undefined;
    const page: TaskContentPage = (shown, tools, gone) => (
        <HappyAgentTaskContentPage
            {...(gone === undefined ? {} : { gone })}
            actions={
                tools ? (
                    <>
                        {tools}
                        {props.actions}
                    </>
                ) : (
                    props.actions
                )
            }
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
            {shown}
        </HappyAgentTaskContentPage>
    );
    return kind.view(
        {
            task,
            contents,
            agentId,
            readOnly: !writable,
            focusOnType: props.focusOnType,
            user: props.user,
            onLinkOpen: props.onLinkOpen,
            artifact: props.artifact,
        },
        page,
    );
}
