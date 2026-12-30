import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"ca", typeof en>()({
    document: "Document",
    todoList: "Llista de tasques",
    artifact: "Artefacte",
    newDocumentDetail: "Escriviu plegats",
    newTodoListDetail: "Completeu-la plegats",
    untitledDocument: "Document sense títol",
    untitledTodoList: "Llista sense títol",
    untitledQuest: "Missió sense títol",
    untitledArtifact: "Artefacte sense títol",
    artifactGone: "Potser s’ha eliminat o ja no hi tens accés.",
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
        artifact: {
            emptyWrite: "Pregunta sobre aquest artefacte o demana que el canviïn per tu.",
            emptyRead: "Pregunta el que vulguis sobre aquest artefacte.",
            explain: "Explica aquest artefacte amb senzillesa",
            changes: "Què ha canviat en l’última versió?",
            improve: "Suggereix com millorar-lo",
        },
    },
});
