import { SetupActivityContext } from "../SetupActivity";
import { use, useState, useSyncExternalStore, type ReactNode } from "react";
import type {
    HappyAgentGenUiActionResult,
    HappyAgentGenUiHandbookPreview,
    HappyAgentGenUiSource,
} from "happy-desktop-state";
import { WindowOverlay } from "../WindowOverlay";
import { HandbookComparison } from "../pages/handbook/HandbookComparison";
import { HappyAgentTeamComputersDialog } from "../pages/settings/HappyAgentTeamComputersDialog";
import {
    genUiRenderParseText,
    type GenUiAction,
    type GenUiActionType,
    type GenUiHandbookApproval,
    genUiWithoutHandbookApproval,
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
        /** The one installation the element names, whose setup opens. */
        installationId?: string,
    ): void;
}

/**
 * Sends the owner's answer on the card a pending `join_computer` showed: the
 * server reads from the recorded card whether the pressed element approves.
 */
export interface GenUiComputeApprovalHost {
    decide(source: HappyAgentGenUiSource, element: string): Promise<void>;
}

/**
 * What a `team_computers` button's explanation offers: asking the Chief of
 * Staff for a team computer. Without one it only explains.
 */
export interface GenUiTeamComputersHost {
    /** Writes the request into the Chief of Staff's draft and opens it; nothing is sent. */
    ask(): Promise<void>;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
}

/** Reads what a handbook review card from before edits took effect on their own proposed. */
export interface GenUiHandbookHost {
    preview(page: GenUiHandbookApproval): HappyAgentGenUiHandbookPreview;
}

/** The pages a card's handbook approval names, or none. */
function handbookApproval(
    node: GenUiRenderNode | undefined,
): readonly GenUiHandbookApproval[] | undefined {
    if (!node) return undefined;
    if ("action" in node && node.action?.type === "handbook_apply") return node.action.pages;
    if ("children" in node) {
        for (const child of node.children) {
            const pages = handbookApproval(child);
            if (pages) return pages;
        }
    }
    return undefined;
}

/** A page's live diff, read from the handbook; until it is, the card's own preview. */
function HandbookLivePreview(props: {
    readonly preview: HappyAgentGenUiHandbookPreview;
    readonly fallback: ReactNode;
}) {
    const comparison = useSyncExternalStore(
        props.preview.subscribe,
        props.preview.get,
        props.preview.get,
    );
    return comparison ? (
        <HandbookComparison
            comparison={{ kind: "ready", before: comparison.before, after: comparison.after }}
        />
    ) : (
        props.fallback
    );
}

/* An address that never loads: a picture the version does not hold shows the
   failed placeholder rather than asking the app's own origin for the path. */
const MISSING_FILE = "data:,";

/* What only the agent that wrote a version can be sent; without one they never run. */
const ORIGIN_BOUND: ReadonlySet<GenUiActionType> = new Set([
    "message",
    "secret",
    "cluster_secret",
    "compute_approval",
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
    readonly actionsViewOnly?: GenUiRenderViewProps["actionsViewOnly"];
    /** Opens and saves a Happy Agent's `secret` forms; without it they are not served. */
    readonly secrets?: GenUiSecretHost;
    /** Opens and saves `cluster_secret` forms; without it they are not served. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Opens a `plugin` element's page and submits its setup; without it the action goes to `onAction`. */
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    /** Asks the Chief of Staff for a team computer from what a `team_computers` button explains. */
    readonly teamComputers?: GenUiTeamComputersHost;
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
                    type !== "compute_approval",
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
 * card in a reply. It runs the secret forms, marks elements with their results,
 * and sends a plugin tap with its card.
 * `actionsSupported` is already what this card may run.
 */
export function GenUiCard(props: {
    readonly inlineKey?: string | undefined;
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
    readonly actionsViewOnly?: GenUiRenderViewProps["actionsViewOnly"];
    readonly secrets?: GenUiSecretHost;
    readonly clusterSecrets?: GenUiClusterSecretHost;
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    /** Sends a recorded join card's answer; only a card with an origin agent has one. */
    readonly computeApprovals?: GenUiComputeApprovalHost;
    readonly teamComputers?: GenUiTeamComputersHost;
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
}) {
    const document = props.document;
    const activity = use(SetupActivityContext);
    const [form, setForm] = useState<GenUiSecretFormOpen | null>(null);
    const [explaining, setExplaining] = useState(false);
    const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
    const { source, secrets, clusterSecrets, plugins, handbook, computeApprovals, teamComputers } =
        props;
    const pages = source?.origin && handbook ? handbookApproval(document.root) : undefined;
    // Each page's diff replaces the code element the server keyed by its item.
    const previews =
        pages &&
        handbook &&
        new Map(
            pages.map((page) => {
                const preview = handbook.preview(
                    page.legacy
                        ? { ...page, baseRevision: source?.reviewedBaseRevision ?? null }
                        : page,
                );
                return [
                    page.legacy ? "handbook_preview" : `handbook_preview_${page.itemId}`,
                    (fallback: ReactNode) => (
                        <HandbookLivePreview fallback={fallback} preview={preview} />
                    ),
                ] as const;
            }),
        );
    const results = source && props.results?.(source);
    const shown = genUiWithoutHandbookApproval(document);
    /* Holds the button pressed while its form is open: saved settles it for good, closed lets it go. */
    const formRun = (
        elementKey: string,
        show: (finish: (saved: boolean) => void, report: GenUiSecretFormOpen["report"]) => void,
    ): Promise<void> =>
        new Promise<void>((resolve, reject) => {
            const report = props.inlineKey ? activity?.secretStarted() : undefined;
            show((saved) => {
                report?.(saved ? "saved" : "closed");
                setForm(null);
                if (!saved) {
                    reject(new Error("The secret form was closed."));
                    return;
                }
                // Where the server answers with results, its message is the mark.
                if (!results) setSettled((current) => new Set([...current, elementKey]));
                resolve();
            }, report);
        });
    const act = (elementKey: string, action: GenUiAction) => {
        if (action.type === "compute_approval") {
            if (!source?.origin || !computeApprovals)
                return Promise.reject(new Error("This approval is unavailable."));
            return computeApprovals.decide(source, elementKey);
        }
        if (action.type === "team_computers") {
            setExplaining(true);
            return;
        }
        if (action.type === "secret") {
            if (!secrets || !source) return;
            const prefill = action.secret;
            return formRun(elementKey, (finish, report) => {
                secrets.formOpen(source, elementKey, prefill.id).then(
                    (opened) =>
                        setForm({
                            type: "secret",
                            prefill,
                            opened: { form: opened },
                            report,
                            finish,
                        }),
                    (reason: unknown) =>
                        setForm({
                            type: "secret",
                            prefill,
                            opened: { error: messageOf(reason) },
                            report,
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
            return formRun(elementKey, (finish, report) => {
                clusterSecrets.formOpen(source, elementKey, secretId).then(
                    (opened) =>
                        setForm({
                            type: "cluster_secret",
                            prefill,
                            opened: { form: opened },
                            report,
                            finish,
                        }),
                    (reason: unknown) =>
                        setForm({
                            type: "cluster_secret",
                            prefill,
                            opened: { error: messageOf(reason) },
                            report,
                            finish,
                        }),
                );
            });
        }
        if (action.type === "plugin" && plugins) {
            plugins.open(
                action.plugin.id,
                source?.origin === true ? { source, element: elementKey } : undefined,
                action.plugin.installationId,
            );
            return;
        }
        return props.onAction?.(elementKey, action);
    };
    return (
        <>
            <GenUiRenderView
                {...(props.actionsSupported ? { actionsSupported: props.actionsSupported } : {})}
                {...(props.actionsViewOnly ? { actionsViewOnly: props.actionsViewOnly } : {})}
                inlineKey={props.inlineKey}
                document={shown}
                fileUrl={props.fileUrl}
                {...(props.framed ? { framed: true } : {})}
                {...(props.form ? { form: props.form } : {})}
                onAction={act}
                {...(results ? { results } : {})}
                settled={settled}
                {...(previews ? { handbookPreviews: previews } : {})}
            />
            {form ? (
                <WindowOverlay>
                    <GenUiSecretFormView open={form} />
                </WindowOverlay>
            ) : null}
            {explaining ? (
                <HappyAgentTeamComputersDialog
                    {...(teamComputers ? { onAsk: teamComputers.ask } : {})}
                    {...(teamComputers?.chiefOfStaffName === undefined
                        ? {}
                        : { chiefOfStaffName: teamComputers.chiefOfStaffName })}
                    onClose={() => setExplaining(false)}
                />
            ) : null}
        </>
    );
}
