import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"it", typeof en>()({
    document: "Documento",
    todoList: "Elenco di cose da fare",
    artifact: "Artefatto",
    newDocumentDetail: "Scrivere insieme",
    newTodoListDetail: "Completare insieme",
    untitledDocument: "Documento senza titolo",
    untitledTodoList: "Elenco senza titolo",
    untitledQuest: "Missione senza titolo",
    untitledArtifact: "Artefatto senza titolo",
    artifactGone: "Potrebbe essere stato rimosso o potresti non avervi più accesso.",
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
        quest: {
            emptyWrite: "Fai domande su questa missione o falla portare avanti per te.",
            emptyRead: "Chiedi qualsiasi cosa su questa missione.",
            steps: "Dividi questa missione in passaggi",
            status: "Riassumi a che punto è questa missione",
        },
        artifact: {
            emptyWrite: "Fai domande su questo artefatto o fallo modificare per te.",
            emptyRead: "Chiedi qualsiasi cosa su questo artefatto.",
            explain: "Spiega questo artefatto in modo semplice",
            changes: "Che cosa è cambiato nell’ultima versione?",
            improve: "Suggerisci come migliorarlo",
        },
    },
});
