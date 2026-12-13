import {
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    happyAgentGenUiFormCurrent,
    type ConversationGenUiCard,
    type ConversationGenUiDocument,
    type ConversationGenUiForm,
    type ConversationGenUiImage,
    type HappyAgentGenUiActionResult,
    type HappyAgentGenUiFormAnswers,
    type HappyAgentGenUiFormDraft,
    type HappyAgentGenUiFormLocal,
    type HappyAgentGenUiSource,
    type HappyAgentGenUiToolCall,
} from "happy-desktop-state";
import type { GenUiFormHost } from "./genUiFormContext";
import type { InlinePageFit } from "../inlinePageFit";
import { GenUiCard, type GenUiClusterSecretHost, type GenUiPluginHost } from "./GenUiArtifact";
import type { GenUiActionType } from "./genUiRender";
import { genUiMessageDocumentParse, genUiMessageLinkSafe } from "./genUiMessageDocument";
import type { GenUiActionHandler } from "./GenUiRenderView";

/**
 * Direct-message actions need no artifact authority; a `plugin` only opens its
 * page, and `billing` only opens Billing settings. A card the server recorded
 * with its call also saves its `cluster_secret` form, and reports its plugin's
 * setup, through that call.
 */
export interface GenUiMessageHost {
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    readonly onAction: GenUiActionHandler;
    /** Opens and saves recorded cards' secret forms, where the server takes them. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Opens a `plugin` element's page; on a recorded card, also submits its setup. */
    readonly plugins?: GenUiPluginHost;
    /** A recorded card's element states, where the server answers actions with results. */
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
    /** Forms' local answers and their submission, where the server takes forms. */
    readonly forms?: GenUiMessageForms;
}

/** The forms of a conversation's cards, each named by the call that showed it. */
export interface GenUiMessageForms {
    /** Whether answers can be sent from this conversation, as a message can. */
    readonly writable: boolean;
    local(call: HappyAgentGenUiToolCall): HappyAgentGenUiFormLocal;
    draftUpdate(call: HappyAgentGenUiToolCall, name: string, draft: HappyAgentGenUiFormDraft): void;
    errorsUpdate(call: HappyAgentGenUiToolCall, errors: ReadonlyMap<string, string>): void;
    submit(
        call: HappyAgentGenUiToolCall,
        element: string,
        answers: HappyAgentGenUiFormAnswers,
    ): Promise<void>;
}

/* What an open form says where it cannot be answered from this window. */
const FORMS_UNSERVED = "This server can’t take answers from Happy yet.";
const NO_OP = () => undefined;

/** A card's form as the renderer takes it: the call's state, joined with this window's. */
function formHostOf(
    form: ConversationGenUiForm,
    forms: GenUiMessageForms | undefined,
): GenUiFormHost {
    const call = form.toolCall;
    const local = forms?.local(call) ?? HAPPY_AGENT_GEN_UI_FORM_EMPTY;
    const current = happyAgentGenUiFormCurrent(form, local.answered);
    return {
        state: current.state,
        writable: forms?.writable === true,
        submission: current.submission,
        local,
        draftUpdate: forms ? (name, draft) => forms.draftUpdate(call, name, draft) : NO_OP,
        errorsUpdate: forms ? (errors) => forms.errorsUpdate(call, errors) : NO_OP,
        submit: forms
            ? (element, answers) => forms.submit(call, element, answers)
            : () => Promise.reject(new Error(FORMS_UNSERVED)),
        ...(forms ? {} : { unavailable: FORMS_UNSERVED }),
    };
}

const ACTIONS: ReadonlySet<GenUiActionType> = new Set([
    "message",
    "open",
    "copy",
    "plugin",
    "billing",
]);
const CARD_ACTIONS: ReadonlySet<GenUiActionType> = new Set([...ACTIONS, "cluster_secret"]);
const NO_ACTIONS: ReadonlySet<GenUiActionType> = new Set();
/* An address that never loads: a picture the call did not show keeps its placeholder. */
const MISSING_FILE = "data:,";

/**
 * The compiled document is the message content, not a reference to an artifact:
 * one card in the reply, drawn as it is, with nothing that opens it elsewhere.
 * Its pictures are the call's own media.
 */
export function GenUiMessage(props: {
    readonly document: ConversationGenUiDocument;
    readonly images?: readonly ConversationGenUiImage[];
    /** Set when the server recorded the card with its call, whose route saves its forms. */
    readonly card?: ConversationGenUiCard;
    /** Set when the card is a form, with the state its call carries. */
    readonly form?: ConversationGenUiForm;
    readonly host?: GenUiMessageHost;
    readonly fit: InlinePageFit;
}) {
    const document = genUiMessageDocumentParse(props.document);
    const host = props.host;
    const files = new Map((props.images ?? []).map((image) => [image.file, image.url]));
    // A recorded card's actions go to the agent that made the call.
    const card = host?.clusterSecrets ? props.card : undefined;
    const source: HappyAgentGenUiSource | undefined = card && {
        toolCall: card.toolCall,
        terms: card.terms,
        ...(card.instructions === undefined ? {} : { instructions: card.instructions }),
        origin: true,
        originAgentId: card.toolCall.agentId,
    };
    const allowed = source ? CARD_ACTIONS : ACTIONS;
    const supported = host
        ? new Set([...host.actionsSupported].filter((type) => allowed.has(type)))
        : NO_ACTIONS;
    const measure = (node: HTMLDivElement | null) => {
        if (!node) return;
        const observer = new ResizeObserver(() =>
            props.fit.heightChanged(node.getBoundingClientRect().height),
        );
        observer.observe(node);
        return () => observer.disconnect();
    };
    return (
        <div className="gen-ui-message" data-happy-desktop-ui="gen-ui-message">
            <div className="gen-ui-message__measure" ref={measure}>
                <GenUiCard
                    actionsSupported={supported}
                    document={document}
                    fileUrl={(path) => files.get(path) ?? MISSING_FILE}
                    framed
                    {...(props.form ? { form: formHostOf(props.form, host?.forms) } : {})}
                    {...(source ? { source } : {})}
                    {...(source && host?.clusterSecrets
                        ? { clusterSecrets: host.clusterSecrets }
                        : {})}
                    {...(source && host?.results ? { results: host.results } : {})}
                    {...(host?.plugins ? { plugins: host.plugins } : {})}
                    onAction={(key, action) => {
                        if (!supported.has(action.type)) return;
                        if (action.type === "open" && !genUiMessageLinkSafe(action.url)) return;
                        return host?.onAction(key, action);
                    }}
                />
            </div>
        </div>
    );
}
