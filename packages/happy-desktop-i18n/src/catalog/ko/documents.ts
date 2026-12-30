import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"ko", typeof en>()({
    document: "문서",
    todoList: "할 일 목록",
    artifact: "아티팩트",
    newDocumentDetail: "함께 작성하기",
    newTodoListDetail: "함께 완료하기",
    untitledDocument: "제목 없는 문서",
    untitledTodoList: "제목 없는 목록",
    untitledQuest: "제목 없는 퀘스트",
    untitledArtifact: "제목 없는 아티팩트",
    artifactGone: "삭제되었거나 더 이상 접근 권한이 없을 수 있어요.",
    titleLabel: "제목",
    changePicture: "사진 변경",
    viewOnly: "보기 전용",
    unsaved: {
        message: "마지막 변경 사항이 저장되지 않았어요. 작성한 내용을 복사할 수 있어요.",
        copy: "내 텍스트 복사",
    },
    chat: {
        title: "에이전트",
        suggestions: "제안",
        document: {
            emptyWrite: "이 문서에 대해 묻거나 바꿔 달라고 해보세요.",
            emptyRead: "이 문서에 대해 무엇이든 물어보세요.",
            summarize: "이 문서를 요약해 줘",
            proofread: "맞춤법과 문법을 고쳐 줘",
            outline: "시작할 개요를 작성해 줘",
            questions: "문서에 남아 있는 질문을 정리해 줘",
            explain: "핵심 내용을 쉽게 설명해 줘",
        },
        todoList: {
            emptyWrite: "이 목록에 대해 묻거나 바꿔 달라고 해보세요.",
            emptyRead: "이 목록에 대해 무엇이든 물어보세요.",
            first: "무엇을 먼저 해야 할까?",
            breakDown: "첫 번째 할 일을 단계로 나눠 줘",
            group: "할 일을 제목별로 묶어 줘",
            left: "남은 일을 요약해 줘",
        },
        quest: {
            emptyWrite: "이 퀘스트에 대해 묻거나 작업을 맡겨 보세요.",
            emptyRead: "이 퀘스트에 대해 무엇이든 물어보세요.",
            steps: "이 퀘스트를 단계로 나눠 줘",
            status: "이 퀘스트의 진행 상황을 요약해 줘",
        },
        artifact: {
            emptyWrite: "이 아티팩트에 대해 묻거나 대신 수정해 달라고 해 보세요.",
            emptyRead: "이 아티팩트에 대해 무엇이든 물어보세요.",
            explain: "이 아티팩트를 쉽게 설명해 줘",
            changes: "최신 버전에서 무엇이 바뀌었어?",
            improve: "개선할 점을 제안해 줘",
        },
    },
});
