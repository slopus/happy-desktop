import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"zh-Hant", typeof en>()({
    document: "文件",
    todoList: "待辦清單",
    newDocumentDetail: "一起撰寫",
    newTodoListDetail: "一起完成",
    untitledDocument: "未命名文件",
    untitledTodoList: "未命名清單",
    untitledQuest: "未命名征程",
    titleLabel: "標題",
    changePicture: "更換圖片",
    viewOnly: "僅供檢視",
    unsaved: {
        message: "你最近的變更未能儲存。你可以複製自己寫的內容。",
        copy: "複製我的文字",
    },
    chat: {
        title: "代理程式",
        suggestions: "建議",
        document: {
            emptyWrite: "詢問這份文件的相關問題，或請它替你修改。",
            emptyRead: "詢問這份文件的任何問題。",
            summarize: "總結這份文件",
            proofread: "修正拼字和文法",
            outline: "草擬一份大綱作為開頭",
            questions: "列出其中尚未解決的問題",
            explain: "簡單說明重點",
        },
        todoList: {
            emptyWrite: "詢問這份清單的相關問題，或請它替你修改。",
            emptyRead: "詢問這份清單的任何問題。",
            first: "應該先做什麼？",
            breakDown: "把第一個待辦拆成步驟",
            group: "把待辦依標題分組",
            left: "總結還剩下哪些事",
        },
        quest: {
            emptyWrite: "詢問這個征程的相關問題，或請它替你推進。",
            emptyRead: "詢問這個征程的任何問題。",
            steps: "把這個征程拆成步驟",
            status: "總結這個征程的進展",
        },
    },
});
