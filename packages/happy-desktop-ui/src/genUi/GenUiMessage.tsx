import type {
    ConversationGenUiCard,
    ConversationGenUiDocument,
    ConversationGenUiImage,
    HappyAgentGenUiActionResult,
    HappyAgentGenUiSource,
} from "happy-desktop-state";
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
