import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"es", typeof en>()({
    document: "Documento",
    todoList: "Lista de tareas",
    newDocumentDetail: "Escribid juntos",
    newTodoListDetail: "Completadla juntos",
    untitledDocument: "Documento sin título",
    untitledTodoList: "Lista sin título",
    untitledQuest: "Misión sin título",
    titleLabel: "Título",
    changePicture: "Cambiar imagen",
    viewOnly: "Solo lectura",
    unsaved: {
        message: "Tus últimos cambios no se guardaron. Puedes copiar lo que escribiste.",
        copy: "Copiar mi texto",
    },
    chat: {
        title: "Agente",
        suggestions: "Sugerencias",
        document: {
            emptyWrite: "Pregunta sobre este documento o pide que lo cambien por ti.",
            emptyRead: "Pregunta lo que quieras sobre este documento.",
            summarize: "Resume este documento",
            proofread: "Corrige la ortografía y la gramática",
            outline: "Redacta un esquema para empezar",
            questions: "Enumera las preguntas abiertas que contiene",
            explain: "Explica los puntos principales de forma sencilla",
        },
        todoList: {
            emptyWrite: "Pregunta sobre esta lista o pide que la cambien por ti.",
            emptyRead: "Pregunta lo que quieras sobre esta lista.",
            first: "¿Qué habría que hacer primero?",
            breakDown: "Divide la primera tarea en pasos",
            group: "Agrupa las tareas bajo encabezados",
            left: "Resume lo que queda",
        },
        quest: {
            emptyWrite: "Pregunta sobre esta misión o pide que trabajen en ella por ti.",
            emptyRead: "Pregunta lo que quieras sobre esta misión.",
            steps: "Divide esta misión en pasos",
            status: "Resume cómo va esta misión",
        },
    },
});
