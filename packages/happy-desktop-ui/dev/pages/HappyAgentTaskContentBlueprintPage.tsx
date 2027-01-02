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
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { TaskWindow } from "./taskWindowFixture";
import { labels, launchViewer, viewerHandlers } from "./HappyAgentArtifactsBlueprintPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-073";

const noop = () => undefined;

/** A task's side strip with what it holds first, which never closes. */
const contentTabs = (label: string): TabItem[] => [
    { id: "content", label, closable: false, pinned: true },
    { id: "activity", label: "Activity", closable: false, pinned: true },
];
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
};

const LONG_NAME =
    "Move every customer still on the old billing plan to the new one before the end of the quarter";

/** Someone who may change it has Edit behind its `…`. */
const editable: Partial<HappyAgentTaskContentPageProps> = {
    edit: { disabled: false, onOpen: noop },
};

export function HappyAgentTaskContentBlueprintPage() {
    const chat = t().documents.chat;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What a task holds besides its conversation, a document, a todo list, a quest or an artifact, as the first tab of its side pane: the content alone, named by its tab, with what can be done with it behind one menu in the strip, and the task's conversation in main."
            title="HappyAgentTaskContentPage"
        >
            <FullScreenSpecimen
                detail="The task's conversation in main, and its document locked as the side pane's first tab, which names it. Edit, for its name and picture, is behind the one menu in the strip."
                label="Document"
                number="01"
                screen="01-document-1280x720"
                window={WIDE}
            >
                <TaskWindow
                    front="content"
                    main={
                        <HappyAgentTaskContentChatEmpty
                            onSuggestionChoose={noop}
                            suggestions={[chat.document.summarize, chat.document.outline]}
                            suggestionsLabel={chat.suggestions}
                            text={chat.document.emptyWrite}
                        />
                    }
                    tabs={contentTabs("Launch plan")}
                    viewLane
                >
                    <HappyAgentTaskContentPage {...editable} name="Launch plan">
                        {document(false)}
                    </HappyAgentTaskContentPage>
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A todo list, the same way."
                label="Todo list"
                number="02"
                screen="02-todo-list-1280x720"
                window={WIDE}
            >
                <TaskWindow
                    front="content"
                    main={
                        <HappyAgentTaskContentChatEmpty
                            onSuggestionChoose={noop}
                            suggestions={[chat.todoList.first, chat.todoList.breakDown]}
                            suggestionsLabel={chat.suggestions}
                            text={chat.todoList.emptyWrite}
                        />
                    }
                    tabs={contentTabs("Offsite")}
                    viewLane
                >
                    <HappyAgentTaskContentPage {...editable} name="Offsite">
                        {list(false)}
                    </HappyAgentTaskContentPage>
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone who may only view it: no field, checkbox, drag or delete, and the menu says so."
                label="View only"
                number="03"
                screen="03-view-only-1280x720"
                window={WIDE}
            >
                <TaskWindow
                    front="content"
                    main={
                        <HappyAgentTaskContentChatEmpty
                            onSuggestionChoose={noop}
                            suggestions={[chat.todoList.first, chat.todoList.left]}
                            suggestionsLabel={chat.suggestions}
                            text={chat.todoList.emptyRead}
                        />
                    }
                    tabs={contentTabs("Offsite")}
                    viewLane
                >
                    <HappyAgentTaskContentPage viewOnly name="Offsite">
                        {list(true)}
                    </HappyAgentTaskContentPage>
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="What the server refused is said over the content; what was written can be copied."
                label="Not saved"
                number="04"
                screen="04-not-saved-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage
                    name="Launch plan"
                    unsaved={{ onCopy: noop, onDismiss: noop }}
                >
                    {document(true)}
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
            <PersonOpenContext value={noop}>
                <FullScreenSpecimen
                    detail="A quest: its picture, name and owner in the centre, and its conversation beside it."
                    label="Quest"
                    number="05"
                    screen="05-quest-1280x720"
                    window={WIDE}
                >
                    <TaskWindow
                        front="content"
                        main={
                            <HappyAgentTaskContentChatEmpty
                                onSuggestionChoose={noop}
                                suggestions={[chat.quest.steps, chat.quest.status]}
                                suggestionsLabel={chat.suggestions}
                                text={chat.quest.emptyWrite}
                            />
                        }
                        tabs={contentTabs("Website relaunch")}
                        viewLane
                    >
                        <HappyAgentTaskContentPage {...editable} name="Website relaunch">
                            <HappyAgentQuestCard
                                quest={{
                                    name: "Website relaunch",
                                    imageTile: { emoji: "🚀" },
                                    owner: { userId: "user-maya", name: "Maya Okafor" },
                                }}
                            />
                        </HappyAgentTaskContentPage>
                    </TaskWindow>
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="Without a picture it wears the folder mark, a long name wraps, and nobody owns it."
                    label="Quest, no picture"
                    number="06"
                    screen="06-quest-plain-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentTaskContentPage name={LONG_NAME}>
                        <HappyAgentQuestCard quest={{ name: LONG_NAME }} />
                    </HappyAgentTaskContentPage>
                </FullScreenSpecimen>
            </PersonOpenContext>
            <FullScreenSpecimen
                detail="An artifact: the page alone, named by its tab, with one menu in the strip for its versions, changes and files. Nothing deletes or shares it by itself."
                label="Artifact"
                number="07"
                screen="07-artifact-1280x720"
                window={WIDE}
            >
                <TaskWindow
                    front="content"
                    main={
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
                    tabs={contentTabs("Launch post")}
                    viewLane
                >
                    <HappyAgentArtifactViewer
                        {...artifactHandlers}
                        ownerEdit={{ disabled: false, onOpen: noop }}
                        labels={artifactLabels}
                        page={(content) => (
                            <HappyAgentTaskContentPage name="Launch post">
                                {content}
                            </HappyAgentTaskContentPage>
                        )}
                        viewer={artifactViewer}
                    />
                </TaskWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Deleted, or no longer the reader's: a bar over it says so, and its controls are gone."
                label="Gone"
                number="08"
                screen="08-gone-1100x640"
                window={WINDOW}
            >
                <HappyAgentTaskContentPage
                    {...editable}
                    gone={t().quests.modal.goneTitle}
                    name="Website relaunch"
                >
                    <EmptyState icon="folder" title={t().quests.modal.goneDescription} />
                </HappyAgentTaskContentPage>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
