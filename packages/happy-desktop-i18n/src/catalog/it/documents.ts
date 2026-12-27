import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"it", typeof en>()({
    document: "Documento",
    todoList: "Elenco di cose da fare",
    newDocumentDetail: "Scrivere insieme",
    newTodoListDetail: "Completare insieme",
    untitledDocument: "Documento senza titolo",
    untitledTodoList: "Elenco senza titolo",
    titleLabel: "Titolo",
    changePicture: "Cambia immagine",
    viewOnly: "Sola lettura",
    unsaved: {
        message:
            "Le tue ultime modifiche non sono state salvate. Puoi copiare ciò che hai scritto.",
        copy: "Copia il mio testo",
    },
    chat: {
        title: "Agente",
        suggestions: "Suggerimenti",
        document: {
            emptyWrite: "Fai domande su questo documento o fallo modificare per te.",
            emptyRead: "Chiedi qualsiasi cosa su questo documento.",
            summarize: "Riassumi questo documento",
            proofread: "Correggi ortografia e grammatica",
            outline: "Scrivi una scaletta da cui partire",
            questions: "Elenca le domande aperte che contiene",
            explain: "Spiega i punti principali in modo semplice",
        },
        todoList: {
            emptyWrite: "Fai domande su questo elenco o fallo modificare per te.",
            emptyRead: "Chiedi qualsiasi cosa su questo elenco.",
            first: "Cosa va fatto per primo?",
            breakDown: "Dividi la prima attività in passaggi",
            group: "Raggruppa le attività sotto dei titoli",
            left: "Riassumi cosa resta da fare",
        },
    },
});
