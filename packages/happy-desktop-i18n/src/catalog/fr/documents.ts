import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"fr", typeof en>()({
    document: "Document",
    todoList: "Liste de tâches",
    artifact: "Artefact",
    newDocumentDetail: "Écrire à plusieurs",
    newTodoListDetail: "Cocher à plusieurs",
    untitledDocument: "Document sans titre",
    untitledTodoList: "Liste sans titre",
    untitledQuest: "Quête sans titre",
    untitledArtifact: "Artefact sans titre",
    artifactGone: "Il a peut-être été supprimé, ou vous n’y avez plus accès.",
    titleLabel: "Titre",
    changePicture: "Changer l’image",
    viewOnly: "Lecture seule",
    unsaved: {
        message:
            "Vos dernières modifications n’ont pas été enregistrées. Vous pouvez copier ce que vous avez écrit.",
        copy: "Copier mon texte",
    },
    chat: {
        title: "Agent",
        suggestions: "Suggestions",
        document: {
            emptyWrite: "Posez une question sur ce document ou faites-le modifier pour vous.",
            emptyRead: "Posez n’importe quelle question sur ce document.",
            summarize: "Résume ce document",
            proofread: "Corrige l’orthographe et la grammaire",
            outline: "Propose un plan pour commencer",
            questions: "Liste les questions ouvertes qu’il contient",
            explain: "Explique simplement les points principaux",
        },
        todoList: {
            emptyWrite: "Posez une question sur cette liste ou faites-la modifier pour vous.",
            emptyRead: "Posez n’importe quelle question sur cette liste.",
            first: "Que faut-il faire en premier ?",
            breakDown: "Découpe la première tâche en étapes",
            group: "Regroupe les tâches sous des titres",
            left: "Résume ce qu’il reste à faire",
        },
        quest: {
            emptyWrite: "Posez une question sur cette quête ou faites-la avancer pour vous.",
            emptyRead: "Posez n’importe quelle question sur cette quête.",
            steps: "Découpe cette quête en étapes",
            status: "Résume où en est cette quête",
        },
        artifact: {
            emptyWrite: "Posez une question sur cet artefact ou faites-le modifier pour vous.",
            emptyRead: "Posez n’importe quelle question sur cet artefact.",
            explain: "Explique cet artefact simplement",
            changes: "Qu’est-ce qui a changé dans la dernière version ?",
            improve: "Propose des améliorations",
        },
    },
});
