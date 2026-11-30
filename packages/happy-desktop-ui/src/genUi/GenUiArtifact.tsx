import { useState } from "react";
import type { HappyAgentGenUiActionResult, HappyAgentGenUiSource } from "happy-desktop-state";
import { WindowOverlay } from "../WindowOverlay";
import { HandbookComparison } from "../pages/handbook/HandbookComparison";
import {
    genUiRenderParseText,
    type GenUiAction,
    type GenUiActionType,
    type GenUiHandbookApproval,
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
    preview(
        approval: GenUiHandbookApproval,
        base: number | null,
    ): Promise<{ readonly before: string; readonly after: string }>;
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
    const document = genUiRenderParseText(props.render);
    const [form, setForm] = useState<GenUiSecretFormOpen | null>(null);
    const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
    const [preview, setPreview] = useState<{
        readonly key: string;
        readonly before: string;
        readonly after: string;
    }>();
    const { source, secrets, clusterSecrets, plugins, handbook } = props;
    const approval = source?.origin && handbook ? handbookApproval(document.root) : undefined;
    const base = source?.reviewedBaseRevision;
    const previewKey =
        approval && base !== undefined ? `${approval.itemId}:${approval.seq}:${base}` : undefined;
    const results = source && props.results?.(source);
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
            if (!source?.origin || !handbook) return;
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
                fileUrl={(path) => props.files.get(path) ?? MISSING_FILE}
                onAction={act}
                {...(results ? { results } : {})}
                settled={settled}
                handbookPreview={
                    preview && preview.key === previewKey ? (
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
            {approval &&
            handbook &&
            base !== undefined &&
            previewKey !== undefined &&
            preview?.key !== previewKey ? (
                <span
                    hidden
                    ref={(element) => {
                        if (!element) return;
                        let mounted = true;
                        void handbook.preview(approval, base).then(
                            (text) => {
                                if (mounted) setPreview({ key: previewKey, ...text });
                            },
                            () => {
                                /* Keep the server's fallback preview. */
                            },
                        );
                        return () => {
                            mounted = false;
                        };
                    }}
                />
            ) : null}
            {form ? (
                <WindowOverlay>
                    <GenUiSecretFormView open={form} />
                </WindowOverlay>
            ) : null}
        </>
    );
}
