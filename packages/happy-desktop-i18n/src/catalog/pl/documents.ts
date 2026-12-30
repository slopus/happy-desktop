import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"pl", typeof en>()({
    document: "Dokument",
    todoList: "Lista zadań",
    newDocumentDetail: "Piszcie razem",
    newTodoListDetail: "Odhaczajcie razem",
    untitledDocument: "Dokument bez tytułu",
    untitledTodoList: "Lista bez tytułu",
    untitledQuest: "Misja bez tytułu",
    titleLabel: "Tytuł",
    changePicture: "Zmień obraz",
    viewOnly: "Tylko podgląd",
    unsaved: {
        message:
            "Twoje ostatnie zmiany nie zostały zapisane. Możesz skopiować to, co masz napisane.",
        copy: "Kopiuj mój tekst",
    },
    chat: {
        title: "Agent",
        suggestions: "Sugestie",
        document: {
            emptyWrite: "Zapytaj o ten dokument albo poproś o zmiany w nim.",
            emptyRead: "Zapytaj o cokolwiek w tym dokumencie.",
            summarize: "Podsumuj ten dokument",
            proofread: "Popraw pisownię i gramatykę",
            outline: "Przygotuj konspekt na początek",
            questions: "Wypisz otwarte pytania z tego dokumentu",
            explain: "Wyjaśnij prosto najważniejsze punkty",
        },
        todoList: {
            emptyWrite: "Zapytaj o tę listę albo poproś o zmiany w niej.",
            emptyRead: "Zapytaj o cokolwiek na tej liście.",
            first: "Co należy zrobić najpierw?",
            breakDown: "Podziel pierwsze zadanie na kroki",
            group: "Pogrupuj zadania pod nagłówkami",
            left: "Podsumuj, co zostało",
        },
        quest: {
            emptyWrite: "Zapytaj o tę misję albo zleć pracę nad nią.",
            emptyRead: "Zapytaj o cokolwiek na temat tej misji.",
            steps: "Podziel tę misję na kroki",
            status: "Podsumuj, na jakim etapie jest ta misja",
        },
    },
});
