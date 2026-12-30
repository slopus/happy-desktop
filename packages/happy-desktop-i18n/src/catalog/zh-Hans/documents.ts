import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"zh-Hans", typeof en>()({
    document: "文档",
    todoList: "待办列表",
    artifact: "产物",
    newDocumentDetail: "一起撰写",
    newTodoListDetail: "一起完成",
    untitledDocument: "未命名文档",
    untitledTodoList: "未命名列表",
    untitledQuest: "未命名征程",
    untitledArtifact: "未命名产物",
    artifactGone: "它可能已被移除，或者你已无权访问。",
    titleLabel: "标题",
    changePicture: "更改图片",
    viewOnly: "仅可查看",
    unsaved: {
        message: "你最近的更改未能保存。你可以复制自己写的内容。",
        copy: "复制我的文字",
    },
    chat: {
        title: "智能体",
        suggestions: "建议",
        document: {
            emptyWrite: "询问有关此文档的问题，或让它替你修改。",
            emptyRead: "询问有关此文档的任何问题。",
            summarize: "总结这份文档",
            proofread: "修正拼写和语法",
            outline: "起草一份大纲作为开头",
            questions: "列出其中尚未解决的问题",
            explain: "简单解释要点",
        },
        todoList: {
            emptyWrite: "询问有关此列表的问题，或让它替你修改。",
            emptyRead: "询问有关此列表的任何问题。",
            first: "应该先做什么？",
            breakDown: "把第一个待办拆分成步骤",
            group: "把待办按标题分组",
            left: "总结还剩哪些事",
        },
        quest: {
            emptyWrite: "询问有关此征程的问题，或让它替你推进。",
            emptyRead: "询问有关此征程的任何问题。",
            steps: "把这个征程拆分成步骤",
            status: "总结这个征程的进展",
        },
        artifact: {
            emptyWrite: "询问有关此产物的问题，或让它替你修改。",
            emptyRead: "询问有关此产物的任何问题。",
            explain: "简单解释这个产物",
            changes: "最新版本有哪些变化？",
            improve: "建议如何改进",
        },
    },
});
