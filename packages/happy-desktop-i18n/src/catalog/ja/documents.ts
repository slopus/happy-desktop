import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"ja", typeof en>()({
    document: "ドキュメント",
    todoList: "ToDo リスト",
    artifact: "アーティファクト",
    newDocumentDetail: "一緒に書く",
    newTodoListDetail: "一緒に完了する",
    untitledDocument: "無題のドキュメント",
    untitledTodoList: "無題のリスト",
    untitledQuest: "無題のクエスト",
    untitledArtifact: "無題のアーティファクト",
    artifactGone: "削除されたか、アクセスできなくなった可能性があります。",
    titleLabel: "タイトル",
    changePicture: "画像を変更",
    viewOnly: "閲覧のみ",
    unsaved: {
        message: "最後の変更は保存されませんでした。書いた内容はコピーできます。",
        copy: "自分のテキストをコピー",
    },
    chat: {
        title: "エージェント",
        suggestions: "提案",
        document: {
            emptyWrite: "このドキュメントについて質問したり、変更を頼んだりできます。",
            emptyRead: "このドキュメントについて何でも聞いてください。",
            summarize: "このドキュメントを要約して",
            proofread: "誤字と文法を直して",
            outline: "書き始めるための構成案を作って",
            questions: "未解決の質問を挙げて",
            explain: "要点をわかりやすく説明して",
        },
        todoList: {
            emptyWrite: "このリストについて質問したり、変更を頼んだりできます。",
            emptyRead: "このリストについて何でも聞いてください。",
            first: "最初に何をすべき？",
            breakDown: "最初の ToDo を手順に分けて",
            group: "ToDo を見出しごとにまとめて",
            left: "残っていることを要約して",
        },
        quest: {
            emptyWrite: "このクエストについて質問したり、作業を頼んだりできます。",
            emptyRead: "このクエストについて何でも聞いてください。",
            steps: "このクエストを手順に分けて",
            status: "このクエストの現状を要約して",
        },
        artifact: {
            emptyWrite: "このアーティファクトについて質問したり、変更を頼んだりできます。",
            emptyRead: "このアーティファクトについて何でも聞いてください。",
            explain: "このアーティファクトをわかりやすく説明して",
            changes: "最新バージョンで何が変わった？",
            improve: "改善点を提案して",
        },
    },
});
