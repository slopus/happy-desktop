import { translation } from "../../message.js";
import type en from "../en/documents.js";

export default translation<"pt", typeof en>()({
    document: "Documento",
    todoList: "Lista de tarefas",
    artifact: "Artefato",
    newDocumentDetail: "Escrever em conjunto",
    newTodoListDetail: "Concluir em conjunto",
    untitledDocument: "Documento sem título",
    untitledTodoList: "Lista sem título",
    untitledQuest: "Missão sem título",
    untitledArtifact: "Artefato sem título",
    artifactGone: "Ele pode ter sido removido ou você não tem mais acesso.",
    titleLabel: "Título",
    changePicture: "Mudar imagem",
    viewOnly: "Somente leitura",
    unsaved: {
        message: "Suas últimas alterações não foram salvas. Você pode copiar o que escreveu.",
        copy: "Copiar meu texto",
    },
    chat: {
        title: "Agente",
        suggestions: "Sugestões",
        document: {
            emptyWrite: "Pergunte sobre este documento ou peça para alterá-lo por você.",
            emptyRead: "Pergunte qualquer coisa sobre este documento.",
            summarize: "Resuma este documento",
            proofread: "Corrija a ortografia e a gramática",
            outline: "Escreva um esboço para começar",
            questions: "Liste as perguntas em aberto nele",
            explain: "Explique os pontos principais de forma simples",
        },
        todoList: {
            emptyWrite: "Pergunte sobre esta lista ou peça para alterá-la por você.",
            emptyRead: "Pergunte qualquer coisa sobre esta lista.",
            first: "O que deve ser feito primeiro?",
            breakDown: "Divida a primeira tarefa em etapas",
            group: "Agrupe as tarefas em títulos",
            left: "Resuma o que falta",
        },
        quest: {
            emptyWrite: "Pergunte sobre esta missão ou peça para trabalharem nela por você.",
            emptyRead: "Pergunte qualquer coisa sobre esta missão.",
            steps: "Divida esta missão em etapas",
            status: "Resuma como está esta missão",
        },
        artifact: {
            emptyWrite: "Pergunte sobre este artefato ou peça para alterá-lo por você.",
            emptyRead: "Pergunte qualquer coisa sobre este artefato.",
            explain: "Explique este artefato de forma simples",
            changes: "O que mudou na versão mais recente?",
            improve: "Sugira como melhorá-lo",
        },
    },
});
