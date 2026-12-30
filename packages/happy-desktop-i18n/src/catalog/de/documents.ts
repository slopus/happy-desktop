import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"de", typeof en>()({
    document: "Dokument",
    todoList: "To-do-Liste",
    artifact: "Artefakt",
    newDocumentDetail: "Gemeinsam schreiben",
    newTodoListDetail: "Gemeinsam abhaken",
    untitledDocument: "Unbenanntes Dokument",
    untitledTodoList: "Unbenannte Liste",
    untitledQuest: "Unbenannte Quest",
    untitledArtifact: "Unbenanntes Artefakt",
    artifactGone: "Es wurde vielleicht entfernt, oder du hast keinen Zugriff mehr darauf.",
    titleLabel: "Titel",
    changePicture: "Bild ändern",
    viewOnly: "Nur ansehen",
    unsaved: {
        message:
            "Deine letzten Änderungen wurden nicht gespeichert. Du kannst kopieren, was du geschrieben hast.",
        copy: "Meinen Text kopieren",
    },
    chat: {
        title: "Agent",
        suggestions: "Vorschläge",
        document: {
            emptyWrite: "Frag etwas zu diesem Dokument oder lass es für dich ändern.",
            emptyRead: "Frag alles zu diesem Dokument.",
            summarize: "Fasse dieses Dokument zusammen",
            proofread: "Korrigiere Rechtschreibung und Grammatik",
            outline: "Entwirf eine Gliederung für den Anfang",
            questions: "Liste die offenen Fragen darin auf",
            explain: "Erkläre die wichtigsten Punkte einfach",
        },
        todoList: {
            emptyWrite: "Frag etwas zu dieser Liste oder lass sie für dich ändern.",
            emptyRead: "Frag alles zu dieser Liste.",
            first: "Was sollte zuerst erledigt werden?",
            breakDown: "Zerlege das erste To-do in Schritte",
            group: "Ordne die To-dos unter Überschriften",
            left: "Fasse zusammen, was noch offen ist",
        },
        quest: {
            emptyWrite: "Frag etwas zu dieser Quest oder lass daran für dich arbeiten.",
            emptyRead: "Frag alles zu dieser Quest.",
            steps: "Zerlege diese Quest in Schritte",
            status: "Fasse zusammen, wie es um diese Quest steht",
        },
        artifact: {
            emptyWrite: "Frag etwas zu diesem Artefakt oder lass es für dich ändern.",
            emptyRead: "Frag alles zu diesem Artefakt.",
            explain: "Erkläre dieses Artefakt einfach",
            changes: "Was hat sich in der neuesten Version geändert?",
            improve: "Schlag vor, wie es besser wird",
        },
    },
});
