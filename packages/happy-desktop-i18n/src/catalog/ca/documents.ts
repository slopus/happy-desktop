import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"ca", typeof en>()({
    document: "Document",
    todoList: "Llista de tasques",
    newDocumentDetail: "Escriviu plegats",
    newTodoListDetail: "Completeu-la plegats",
    untitledDocument: "Document sense títol",
    untitledTodoList: "Llista sense títol",
    untitledQuest: "Missió sense títol",
    titleLabel: "Títol",
    changePicture: "Canvia la imatge",
    viewOnly: "Només lectura",
    unsaved: {
        message: "Els teus últims canvis no s'han desat. Pots copiar el que has escrit.",
        copy: "Copia el meu text",
    },
    chat: {
        title: "Agent",
        suggestions: "Suggeriments",
        document: {
            emptyWrite: "Pregunta sobre aquest document o demana que el canviïn per tu.",
            emptyRead: "Pregunta el que vulguis sobre aquest document.",
            summarize: "Resumeix aquest document",
            proofread: "Corregeix l'ortografia i la gramàtica",
            outline: "Redacta un esquema per començar",
            questions: "Enumera les preguntes obertes que conté",
            explain: "Explica els punts principals de manera senzilla",
        },
        todoList: {
            emptyWrite: "Pregunta sobre aquesta llista o demana que la canviïn per tu.",
            emptyRead: "Pregunta el que vulguis sobre aquesta llista.",
            first: "Què s'hauria de fer primer?",
            breakDown: "Divideix la primera tasca en passos",
            group: "Agrupa les tasques sota encapçalaments",
            left: "Resumeix què queda",
        },
        quest: {
            emptyWrite: "Pregunta sobre aquesta missió o demana que hi treballin per tu.",
            emptyRead: "Pregunta el que vulguis sobre aquesta missió.",
            steps: "Divideix aquesta missió en passos",
            status: "Resumeix com va aquesta missió",
        },
    },
});
