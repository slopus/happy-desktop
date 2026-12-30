import { source } from "../../message.js";

/** What a Happy Cloud task can hold: documents, todo lists, quests and artifacts, and the conversation beside one. */
export default source({
    document: "Document",
    todoList: "Todo list",
    artifact: "Artifact",
    newDocumentDetail: "Write together",
    newTodoListDetail: "Tick off together",
    untitledDocument: "Untitled document",
    untitledTodoList: "Untitled list",
    untitledQuest: "Untitled quest",
    untitledArtifact: "Untitled artifact",
    artifactGone: "It may have been removed, or you may no longer have access to it.",
    titleLabel: "Title",
    changePicture: "Change picture",
    viewOnly: "View only",
    unsaved: {
        message: "Your last changes weren’t saved. You can copy what you wrote.",
        copy: "Copy my text",
    },
    chat: {
        title: "Agent",
        suggestions: "Suggestions",
        document: {
            emptyWrite: "Ask about this document, or have it changed for you.",
            emptyRead: "Ask anything about this document.",
            summarize: "Summarize this document",
            proofread: "Fix the spelling and grammar",
            outline: "Draft an outline to start from",
            questions: "List the open questions in it",
            explain: "Explain the main points simply",
        },
        todoList: {
            emptyWrite: "Ask about this list, or have it changed for you.",
            emptyRead: "Ask anything about this list.",
            first: "What should be done first?",
            breakDown: "Break the first todo into steps",
            group: "Group the todos under headings",
            left: "Summarize what’s left",
        },
        quest: {
            emptyWrite: "Ask about this quest, or have work on it done for you.",
            emptyRead: "Ask anything about this quest.",
            steps: "Break this quest into steps",
            status: "Summarize where this quest stands",
        },
        artifact: {
            emptyWrite: "Ask about this artifact, or have it changed for you.",
            emptyRead: "Ask anything about this artifact.",
            explain: "Explain this artifact simply",
            changes: "What changed in the latest version?",
            improve: "Suggest how to improve it",
        },
    },
});
