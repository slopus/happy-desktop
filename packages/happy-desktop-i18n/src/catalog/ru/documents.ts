import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"ru", typeof en>()({
    document: "Документ",
    todoList: "Список дел",
    newDocumentDetail: "Писать вместе",
    newTodoListDetail: "Отмечать вместе",
    untitledDocument: "Документ без названия",
    untitledTodoList: "Список без названия",
    untitledQuest: "Квест без названия",
    titleLabel: "Название",
    changePicture: "Изменить картинку",
    viewOnly: "Только просмотр",
    unsaved: {
        message: "Последние изменения не сохранились. Вы можете скопировать написанное.",
        copy: "Скопировать мой текст",
    },
    chat: {
        title: "Агент",
        suggestions: "Подсказки",
        document: {
            emptyWrite: "Спросите об этом документе или попросите его изменить.",
            emptyRead: "Спросите что угодно об этом документе.",
            summarize: "Кратко перескажи этот документ",
            proofread: "Исправь орфографию и грамматику",
            outline: "Набросай план для начала",
            questions: "Перечисли открытые вопросы в нём",
            explain: "Объясни главное простыми словами",
        },
        todoList: {
            emptyWrite: "Спросите об этом списке или попросите его изменить.",
            emptyRead: "Спросите что угодно об этом списке.",
            first: "Что сделать в первую очередь?",
            breakDown: "Разбей первое дело на шаги",
            group: "Сгруппируй дела под заголовками",
            left: "Подведи итог: что осталось",
        },
        quest: {
            emptyWrite: "Спросите об этом квесте или поручите работу над ним.",
            emptyRead: "Спросите что угодно об этом квесте.",
            steps: "Разбей этот квест на шаги",
            status: "Подведи итог: как продвигается этот квест",
        },
    },
});
