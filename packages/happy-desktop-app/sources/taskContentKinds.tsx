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
    type HappyAgentTaskContentPageProps,
    type IconName,
    type NewTabCreate,
} from "happy-desktop-ui";
import { type AgentFace, taskFace } from "./agentFaces";
import {
    HappyAgentDocumentSurface,
    HappyAgentTodoSurface,
} from "./views/HappyAgentCollaborativeEditors";
import { TEAM_PROJECT_FACE } from "./teamProjects";
import { HappyAgentQuestTab, QuestWindowContext } from "./views/HappyAgentQuestMissionsSurface";

/**
 * The task's own page around its content, or with what is said, `gone`, over
 * one the reader has lost.
 */
export type TaskContentPage = (content: ReactNode, gone?: string) => ReactNode;

/** What the view of a task's content is drawn with. */
interface TaskContentViewProps {
    readonly task: HappyAgentTask;
    readonly contents: HappyAgentTaskContents;
    readonly agentId: string;
    /** The reader may only look at it. */
    readonly readOnly: boolean;
    /** Who the reader is to the others writing in it. */
    readonly user: DocumentEditorUser;
    readonly onLinkOpen: (url: string) => void;
    /** Draws an artifact's viewer on `page`, with what the window around it supplies. */
    readonly artifact: (store: HappyAgentArtifactViewerStore, page: TaskContentPage) => ReactNode;
    /** It was just made here, so the caret goes where it is written in. */
    readonly made: boolean;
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
    // What it holds is its people's agents, over main: it has no page of its own.
    project: {
        icon: TEAM_PROJECT_FACE.icon,
        animation: "alien-monster",
        words: () => {
            const words = t().shell.teamProject;
            return { label: words.label, untitled: words.untitled };
        },
        detail: () => t().shell.teamProject.detail,
        // Its conversation says nothing before the first message.
        chat: () => ({ text: "", suggestions: [] }),
        view: () => null,
    },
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
                    // The conversation's composer is the place to type.
                    focusOnType={false}
                    onLinkOpen={props.onLinkOpen}
                    readOnly={props.readOnly}
                    store={props.contents.document(props.agentId)}
                    made={props.made}
                    // Its page says what the server refused.
                    paged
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
                    made={props.made}
                    focusOnType={false}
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
        <HappyAgentQuestTab page={page} questId={questId} window={window} />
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
 * What a task holds, as the first tab of that task's side pane: its editor or
 * list alone, named by its tab. The task's conversation stands in main, as any
 * task's does.
 */
export function HappyAgentTaskContentSurface(props: {
    readonly contents: HappyAgentTaskContents;
    readonly content: HappyAgentTaskContent;
    readonly task: HappyAgentTask;
    /** Whether the reader may change it, its name and its picture. */
    readonly writable: boolean;
    readonly user: DocumentEditorUser;
    readonly onRename: (name: string) => void;
    readonly onLinkOpen: (url: string) => void;
    /** Draws an artifact's viewer on the page it is given. */
    readonly artifact: (
        store: HappyAgentArtifactViewerStore,
        page: TaskContentPage,
        edit: HappyAgentTaskContentPageProps["edit"],
    ) => ReactNode;
}) {
    const { content, contents, task, writable } = props;
    const { agentId } = content;
    const snapshot = useSyncExternalStore(contents.subscribe, contents.get, contents.get);
    const picture = use(EntityEditContext)({ kind: "task", id: task.id });
    const failure = snapshot.failures.get(agentId);
    const unsaved = snapshot.unsaved.get(agentId);
    const edit = picture
        ? {
              disabled: picture.disabled,
              // Hung from the pane's top right, where its `…` stands.
              onOpen: () => picture.open({ x: window.innerWidth - 320, y: 48 }),
          }
        : undefined;
    const made = snapshot.contentFocus === agentId;
    const page: TaskContentPage = (shown, gone) => (
        <HappyAgentTaskContentPage
            {...(gone === undefined ? {} : { gone })}
            name={taskNameShown(task).label}
            // An artifact's viewer has the one `…` of its tab.
            {...(content.kind === "artifact"
                ? {}
                : { ...(edit ? { edit } : {}), viewOnly: !writable })}
            {...(made ? { onContentFocused: contents.contentFocused } : {})}
            {...(failure === undefined
                ? {}
                : {
                      failure: {
                          message: failure.message,
                          onDismiss: () => contents.failureDismiss(agentId),
                      },
                  })}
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
    return TASK_CONTENT_KINDS[content.kind].view(
        {
            task,
            contents,
            agentId,
            readOnly: !writable,
            user: props.user,
            made,
            onLinkOpen: props.onLinkOpen,
            artifact: (store, shown) => props.artifact(store, shown, edit),
        },
        page,
    );
}
