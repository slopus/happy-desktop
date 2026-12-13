import { useState, useSyncExternalStore } from "react";
import type {
    HappyAgentGenUiActionResult,
    HappyAgentGenUiHandbookPreview,
    HappyAgentGenUiSource,
} from "happy-desktop-state";
import { WindowOverlay } from "../WindowOverlay";
import { HandbookComparison } from "../pages/handbook/HandbookComparison";
import {
    genUiRenderParseText,
    type GenUiAction,
    type GenUiActionType,
    type GenUiHandbookApproval,
    type GenUiRenderDocument,
    type GenUiRenderNode,
} from "./genUiRender";
import {
    GenUiRenderView,
    type GenUiActionHandler,
    type GenUiRenderViewProps,
} from "./GenUiRenderView";
import {
    GenUiSecretFormView,
    type GenUiClusterSecretHost,
    type GenUiSecretFormOpen,
    type GenUiSecretHost,
} from "./GenUiSecretForms";

export type {
    GenUiClusterSecretForm,
    GenUiClusterSecretHost,
    GenUiSecretForm,
    GenUiSecretHost,
} from "./GenUiSecretForms";

/** Opens a `plugin` element's page; a tap from a version with an origin agent names its element. */
export interface GenUiPluginHost {
    open(
        pluginId: string,
        tap: { readonly source: HappyAgentGenUiSource; readonly element: string } | undefined,
    ): void;
}

export interface GenUiHandbookHost {
    preview(approval: GenUiHandbookApproval, base: number | null): HappyAgentGenUiHandbookPreview;
    apply(source: HappyAgentGenUiSource, element: string, title: string): Promise<void>;
}

function handbookApproval(node: GenUiRenderNode | undefined): GenUiHandbookApproval | undefined {
    if (!node) return undefined;
    if ("action" in node && node.action?.type === "handbook_apply") return node.action.handbook;
    if ("children" in node) {
        for (const child of node.children) {
            const approval = handbookApproval(child);
            if (approval) return approval;
        }
    }
    return undefined;
}

/* An address that never loads: a picture the version does not hold shows the
   failed placeholder rather than asking the app's own origin for the path. */
const MISSING_FILE = "data:,";
const NO_HANDBOOK_PREVIEW: HappyAgentGenUiHandbookPreview = {
    get: () => undefined,
    subscribe: () => () => undefined,
};

/* What only the agent that wrote a version can be sent; without one they never run. */
const ORIGIN_BOUND: ReadonlySet<GenUiActionType> = new Set([
    "message",
    "secret",
    "cluster_secret",
    "handbook_apply",
]);

function messageOf(reason: unknown): string {
    return reason instanceof Error ? reason.message : String(reason);
}

/**
 * A `gen_ui` artifact version: the render document the daemon compiled, drawn
 * against the other files of the same version, so a picture can never come
 * from another version than the document naming it.
 *
 * It runs the secret forms itself: a `secret` or `cluster_secret` button opens
 * the Settings secret form filled with what the agent suggested, every field
 * editable and every value typed by the person. Saving it is the button's
 * action finishing, and a saved form is never offered again.
 */
export function GenUiArtifact(props: {
    /** The text of the version's `.genui/render.json`. */
    readonly render: string;
    /** Every file of the version by path, at the address it is served from. */
    readonly files: ReadonlyMap<string, string>;
    /** The version the document was read from; without it nothing is sent to an agent. */
    readonly source?: HappyAgentGenUiSource;
    readonly onAction?: GenUiActionHandler;
    readonly actionsSupported?: GenUiRenderViewProps["actionsSupported"];
    /** Opens and saves a Happy Agent's `secret` forms; without it they are not served. */
    readonly secrets?: GenUiSecretHost;
    /** Opens and saves `cluster_secret` forms; without it they are not served. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Opens a `plugin` element's page and submits its setup; without it the action goes to `onAction`. */
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    /**
     * A version's element states by key, where the server answers actions with
     * results. Given, they are the only done mark, and a saved secret's form
     * reopens on that secret.
     */
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
}) {
    const { source, secrets, clusterSecrets, handbook, files, render, ...rest } = props;
    const supported =
        props.actionsSupported &&
        new Set(
            [...props.actionsSupported].filter(
                (type) =>
                    (source?.origin === true || !ORIGIN_BOUND.has(type)) &&
                    (type !== "secret" || secrets !== undefined) &&
                    (type !== "cluster_secret" || clusterSecrets !== undefined) &&
                    (type !== "handbook_apply" || handbook !== undefined),
            ),
        );
    return (
        <GenUiCard
            {...rest}
            {...(source ? { source } : {})}
            {...(secrets ? { secrets } : {})}
            {...(clusterSecrets ? { clusterSecrets } : {})}
            {...(handbook ? { handbook } : {})}
            {...(supported ? { actionsSupported: supported } : {})}
            document={genUiRenderParseText(render)}
            fileUrl={(path) => files.get(path) ?? MISSING_FILE}
        />
    );
}

/**
 * One card with the actions it was given: an artifact version's, or an inline
 * card in a reply. It runs the secret forms and the handbook approval, marks
 * elements with their results, and sends a plugin tap with its card.
 * `actionsSupported` is already what this card may run.
 */
export function GenUiCard(props: {
    readonly document: GenUiRenderDocument;
    readonly fileUrl: (path: string) => string;
    /** Draws the document in one card's frame, as a reply's inline card is. */
    readonly framed?: boolean;
    /** The document's form, where it is one a tool call showed. */
    readonly form?: GenUiRenderViewProps["form"];
    /** The card the document was read from; without it nothing is sent to an agent. */
    readonly source?: HappyAgentGenUiSource;
    readonly onAction?: GenUiActionHandler;
    readonly actionsSupported?: GenUiRenderViewProps["actionsSupported"];
    readonly secrets?: GenUiSecretHost;
    readonly clusterSecrets?: GenUiClusterSecretHost;
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
}) {
    const document = props.document;
    const [form, setForm] = useState<GenUiSecretFormOpen | null>(null);
    const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
    const { source, secrets, clusterSecrets, plugins, handbook } = props;
    const approval = source?.origin && handbook ? handbookApproval(document.root) : undefined;
    const base = source?.reviewedBaseRevision;
    const previewStore =
        (approval && base !== undefined ? handbook?.preview(approval, base) : undefined) ??
        NO_HANDBOOK_PREVIEW;
    const preview = useSyncExternalStore(
        previewStore.subscribe,
        previewStore.get,
        previewStore.get,
    );
    const results = source && props.results?.(source);
    const supported = props.actionsSupported;
    /* Holds the button pressed while its form is open: saved settles it for good, closed lets it go. */
    const formRun = (
        elementKey: string,
        show: (finish: (saved: boolean) => void) => void,
    ): Promise<void> =>
        new Promise<void>((resolve, reject) => {
            show((saved) => {
                setForm(null);
                if (!saved) {
                    reject(new Error("The secret form was closed."));
                    return;
                }
                // Where the server answers with results, its message is the mark.
                if (!results) setSettled((current) => new Set([...current, elementKey]));
                resolve();
            });
        });
    const act = (elementKey: string, action: GenUiAction) => {
        if (action.type === "handbook_apply") {
            if (!source?.origin || !handbook)
                return Promise.reject(new Error("This approval is unavailable."));
            return handbook.apply(source, elementKey, action.handbook.title);
        }
        if (action.type === "secret") {
            if (!secrets || !source) return;
            const prefill = action.secret;
            return formRun(elementKey, (finish) => {
                secrets.formOpen(source, elementKey, prefill.id).then(
                    (opened) =>
                        setForm({ type: "secret", prefill, opened: { form: opened }, finish }),
                    (reason: unknown) =>
                        setForm({
                            type: "secret",
                            prefill,
                            opened: { error: messageOf(reason) },
                            finish,
                        }),
                );
            });
        }
        if (action.type === "cluster_secret") {
            if (!clusterSecrets || !source) return;
            const prefill = action.secret;
            const saved = results?.get(elementKey)?.outcome;
            const secretId = (saved?.type === "success" && saved.secret?.id) || prefill.id;
            return formRun(elementKey, (finish) => {
                clusterSecrets.formOpen(source, elementKey, secretId).then(
                    (opened) =>
                        setForm({
                            type: "cluster_secret",
                            prefill,
                            opened: { form: opened },
                            finish,
                        }),
                    (reason: unknown) =>
                        setForm({
                            type: "cluster_secret",
                            prefill,
                            opened: { error: messageOf(reason) },
                            finish,
                        }),
                );
            });
        }
        if (action.type === "plugin" && plugins) {
            plugins.open(
                action.plugin.id,
                source?.origin === true ? { source, element: elementKey } : undefined,
            );
            return;
        }
        return props.onAction?.(elementKey, action);
    };
    return (
        <>
            <GenUiRenderView
                {...(supported ? { actionsSupported: supported } : {})}
                document={document}
                fileUrl={props.fileUrl}
                {...(props.framed ? { framed: true } : {})}
                {...(props.form ? { form: props.form } : {})}
                onAction={act}
                {...(results ? { results } : {})}
                settled={settled}
                handbookPreview={
                    preview ? (
                        <HandbookComparison
                            comparison={{
                                kind: "ready",
                                before: preview.before,
                                after: preview.after,
                            }}
                        />
                    ) : undefined
                }
            />
            {form ? (
                <WindowOverlay>
                    <GenUiSecretFormView open={form} />
                </WindowOverlay>
            ) : null}
        </>
    );
}
