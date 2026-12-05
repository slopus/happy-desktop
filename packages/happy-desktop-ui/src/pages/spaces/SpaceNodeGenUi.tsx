import type { HappyAgentSpaceGenUi } from "happy-desktop-state";
import { genUiMessageDocumentParse, genUiMessageLinkSafe } from "../../genUi/genUiMessageDocument";
import { genUiRenderParse, type GenUiAction, type GenUiActionType } from "../../genUi/genUiRender";
import { GenUiRenderView } from "../../genUi/GenUiRenderView";

/** The actions a Space node may offer at all; tool, secret and handbook actions never run here. */
const ACTIONS: ReadonlySet<GenUiActionType> = new Set(["message", "open", "copy", "plugin"]);

/**
 * A raw node has no file namespace either: a picture is drawn only from an
 * address that is already its bytes or a public HTTPS one.
 */
function rawFileUrl(path: string): string {
    if (/^data:image\//iu.test(path)) return path;
    return genUiMessageLinkSafe(path) ? path : "data:,";
}
const noFile = () => "data:,";

/**
 * SpaceNodeGenUi — a node's Gen UI, drawn by the shared renderer. A `safe`
 * node is held to the same contract as a Gen UI card in a message; a `raw`
 * node is drawn as written, with its pictures and the renderer's whole
 * vocabulary. Either way the host decides what an action does, and only
 * links that are safe to open are offered.
 */
export function SpaceNodeGenUi(props: {
    readonly genUi: HappyAgentSpaceGenUi;
    /** The actions the host runs here; `message` only where someone can receive it. */
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    readonly onAction: (action: GenUiAction) => void | Promise<void>;
}) {
    const raw = props.genUi.mode === "raw";
    const document = raw
        ? genUiRenderParse(props.genUi.document)
        : genUiMessageDocumentParse(props.genUi.document);
    const supported = new Set([...props.actionsSupported].filter((type) => ACTIONS.has(type)));
    return (
        <div
            className="happy-space-node-gen-ui"
            data-happy-desktop-ui="space-node-gen-ui"
            data-mode={props.genUi.mode}
        >
            <GenUiRenderView
                actionsSupported={supported}
                document={document}
                fileUrl={raw ? rawFileUrl : noFile}
                onAction={(_key, action) => {
                    if (!supported.has(action.type)) return;
                    if (action.type === "open" && !genUiMessageLinkSafe(action.url)) return;
                    return props.onAction(action);
                }}
            />
        </div>
    );
}
