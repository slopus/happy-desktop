import * as Y from "yjs";
import type { HappyAgentSurfaceTodoId, HappyAgentTodoListSnapshot } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { HappyAgentTaskContentChatEmpty } from "../../src/pages/taskContent/HappyAgentTaskContentChatEmpty";
import { EmptyState } from "../../src/EmptyState";
import {
    HappyAgentTaskContentPage,
    type HappyAgentTaskContentPageProps,
} from "../../src/pages/taskContent/HappyAgentTaskContentPage";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { HappyAgentTodoSurfacePage } from "../../src/pages/surfaces/HappyAgentTodoSurfacePage";
import { PersonOpenContext } from "../../src/PersonOpen";
import { HappyAgentQuestCard } from "../../src/pages/quests/HappyAgentQuestCard";
import { HappyAgentArtifactViewer } from "../../src/pages/artifacts/HappyAgentArtifactViewer";
import { TaskLayout } from "../../src/TaskLayout";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { labels, launchViewer, viewerHandlers } from "./HappyAgentArtifactsBlueprintPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-073";

const noop = () => undefined;
const WINDOW = { width: 1100, height: 640 } as const;
const WIDE = { width: 1280, height: 720 } as const;

/** An empty shared document; the specimen draws the frame around it. */
const ydoc = new Y.Doc();

const document = (readOnly: boolean) => (
    <HappyAgentDocumentSurfacePage
        content={{
            kind: "live",
            ydoc,
            user: { name: "Maya Okafor", tone: "violet" },
            presence: [],
            onPresence: noop,
            sync: "saved",
        }}
        focusOnType={false}
        readOnly={readOnly}
    />
);

const todo = (id: string, text: string) => ({
    id: id as HappyAgentSurfaceTodoId,
    text,
    authorUserId: null,
});
const LIST = {
    surfaceId: "list",
    status: "ready",
    active: [
        { ...todo("1", "Book the venue"), status: "active" },
        { ...todo("2", "Send the invitations"), status: "active" },
        { ...todo("3", "Order the badges"), status: "active" },
    ],
    completed: [{ ...todo("4", "Agree on a date"), status: "completed" }],
    completedShown: true,
    draft: "",
    authors: new Map(),
} as unknown as HappyAgentTodoListSnapshot;

const list = (readOnly: boolean) => (
    <HappyAgentTodoSurfacePage
        backdrop="wallpaper"
        list={LIST}
        onCompletedShownChange={noop}
        onDraftChange={noop}
        onDraftSubmit={noop}
        onTodoCompletedChange={noop}
        onTodoDelete={noop}
        onTodoEditCancel={noop}
        onTodoEditCommit={noop}
        onTodoEditStart={noop}
        onTodoEditTextChange={noop}
        onTodoMove={noop}
        readOnly={readOnly}
    />
);

/** An artifact a task holds is not deleted or left by itself. */
const { deletion: _deletion, onBack: _onBack, ...artifactHandlers } = viewerHandlers;

/**
 * Of a task's artifact the server says which agent wrote a version, and not
 * where: one of another task cannot be named here.
 */
const artifactLabels = { ...labels, source: () => undefined };
const artifactAuthor = { kind: "agent", agentId: "agent-elsewhere", botId: null } as const;
const artifactVersions = launchViewer.versions.map((version) => ({
    ...version,
    source: null,
    createdBy: version.number === 2 ? artifactAuthor : version.createdBy,
}));
const artifactViewer = {
    ...launchViewer,
    versions: artifactVersions,
    versionSelected: 2,
    version: artifactVersions.find((version) => version.number === 2)!,
};

const LONG_NAME =
    "Move every customer still on the old billing plan to the new one before the end of the quarter";

const editable: Partial<HappyAgentTaskContentPageProps> = {
    onTitleCommit: noop,
    onPictureEdit: noop,
};
const KINDS = {
    document: { icon: "doc", titlePlaceholder: "Untitled document" },
    todoList: { icon: "tasks", titlePlaceholder: "Untitled list" },
    quest: { icon: "folder", titlePlaceholder: "Untitled quest" },
    artifact: { icon: "spark", titlePlaceholder: "Untitled artifact" },
} as const;

export function HappyAgentTaskContentBlueprintPage() {
    const chat = t().documents.chat;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What a task holds besides its conversation, a document, a todo list, a quest or an artifact, as the main content of its page: its face and name, changed in place by whoever may edit it, the task's conversation beside it, and the view-only reading of it."
            title="HappyAgentTaskContentPage"
        >
            <FullScreenSpecimen
                detail="A document with a picture of its own."
                label="Document"
                number="01"
                screen="01-document-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage
                    {...editable}
                    {...KINDS.document}
                    imageTile={{ emoji: "🚀" }}
                    title="Launch plan"
                >
                    {document(false)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A todo list without a picture of its own wears its kind's mark."
                label="Todo list"
                number="02"
                screen="02-todo-list-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage {...editable} {...KINDS.todoList} title="Offsite">
                    {list(false)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Not named yet: a placeholder stands in until someone types a name or the server gives it one."
                label="No name yet"
                number="03"
                screen="03-unnamed-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage {...editable} {...KINDS.document}>
                    {document(false)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone who may only view it: no field, checkbox, drag or delete, and nothing to rename."
                label="View only"
                number="04"
                screen="04-view-only-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage {...KINDS.todoList} title="Offsite">
                    {list(true)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The task's conversation beside it, before its first message."
                label="Conversation beside it"
                number="05"
                screen="05-conversation-1280x720"
                window={WIDE}
            >
                <TaskLayout
                    defaultSize={{ kind: "ratio", main: 2, side: 1 }}
                    main={
                        <HappyAgentTaskContentPage
                            {...editable}
                            {...KINDS.todoList}
                            title="Offsite"
                        >
                            {list(false)}
                        </HappyAgentTaskContentPage>
                    }
                    onSideCollapsedChange={noop}
                    side={
                        <HappyAgentTaskContentChatEmpty
                            onSuggestionChoose={noop}
                            suggestions={[chat.todoList.first, chat.todoList.breakDown]}
                            suggestionsLabel={chat.suggestions}
                            text={chat.todoList.emptyWrite}
                        />
                    }
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="What the server refused is said over the content; what was written can be copied."
                label="Not saved"
                number="06"
                screen="06-not-saved-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage
                    {...KINDS.document}
                    title="Launch plan"
                    unsaved={{ onCopy: noop, onDismiss: noop }}
                >
                    {document(true)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <PersonOpenContext value={noop}>
                <FullScreenSpecimen
                    detail="A quest: its picture, name and owner in the centre, and its conversation beside it."
                    label="Quest"
                    number="07"
                    screen="07-quest-1280x720"
                    window={WIDE}
                >
                    <TaskLayout
                        defaultSize={{ kind: "ratio", main: 2, side: 1 }}
                        main={
                            <HappyAgentTaskContentPage
                                {...editable}
                                {...KINDS.quest}
                                imageTile={{ emoji: "🚀" }}
                                title="Website relaunch"
                            >
                                <HappyAgentQuestCard
                                    quest={{
                                        name: "Website relaunch",
                                        imageTile: { emoji: "🚀" },
                                        owner: { userId: "user-maya", name: "Maya Okafor" },
                                    }}
                                />
                            </HappyAgentTaskContentPage>
                        }
                        onSideCollapsedChange={noop}
                        side={
                            <HappyAgentTaskContentChatEmpty
                                onSuggestionChoose={noop}
                                suggestions={[chat.quest.steps, chat.quest.status]}
                                suggestionsLabel={chat.suggestions}
                                text={chat.quest.emptyWrite}
                            />
                        }
                    />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="Without a picture it wears the folder mark, a long name wraps, and nobody owns it."
                    label="Quest, no picture"
                    number="08"
                    screen="08-quest-plain-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentTaskContentPage {...KINDS.quest} title={LONG_NAME}>
                        <HappyAgentQuestCard quest={{ name: LONG_NAME }} />
                    </HappyAgentTaskContentPage>
                </FullScreenSpecimen>
            </PersonOpenContext>
            <FullScreenSpecimen
                detail="An artifact: its version history and file actions join the task's own header, and nothing deletes or shares it by itself. Version 2 was written by an agent this reader cannot see."
                label="Artifact"
                number="09"
                screen="09-artifact-1280x720"
                window={WIDE}
            >
                <TaskLayout
                    defaultSize={{ kind: "ratio", main: 2, side: 1 }}
                    main={
                        <HappyAgentArtifactViewer
                            {...artifactHandlers}
                            defaultHistoryShown
                            labels={artifactLabels}
                            page={({ tools, content }) => (
                                <HappyAgentTaskContentPage
                                    {...editable}
                                    {...KINDS.artifact}
                                    actions={tools}
                                    title="Launch post"
                                >
                                    {content}
                                </HappyAgentTaskContentPage>
                            )}
                            viewer={artifactViewer}
                        />
                    }
                    onSideCollapsedChange={noop}
                    side={
                        <HappyAgentTaskContentChatEmpty
                            onSuggestionChoose={noop}
                            suggestions={[
                                chat.artifact.explain,
                                chat.artifact.changes,
                                chat.artifact.improve,
                            ]}
                            suggestionsLabel={chat.suggestions}
                            text={chat.artifact.emptyWrite}
                        />
                    }
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Deleted, or no longer the reader's: its name, picture and controls are gone from the header too."
                label="Gone"
                number="10"
                screen="10-gone-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage
                    {...editable}
                    {...KINDS.quest}
                    gone={t().quests.modal.goneTitle}
                    title="Website relaunch"
                >
                    <EmptyState
                        description={t().quests.modal.goneDescription}
                        icon="folder"
                        title={t().quests.modal.goneTitle}
                    />
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
