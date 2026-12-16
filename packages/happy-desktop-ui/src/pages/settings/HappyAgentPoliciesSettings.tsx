import { useState } from "react";
import type {
    HappyAgentPolicy,
    HappyAgentPolicyFormat,
    HappyAgentPolicyKind,
    HappyAgentPolicyKindInfo,
    HappyAgentPolicyMemoryNames,
    HappyAgentPolicyObject,
    HappyAgentPolicySchema,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon, type IconName } from "../../Icon";
import { IconTile, type IconTileTone } from "../../IconTile";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import {
    HappyAgentPolicyDeleteDialog,
    HappyAgentPolicyEditorDialog,
} from "./HappyAgentPolicyDialogs";
import { HappyAgentPolicyTags } from "./HappyAgentPolicyNotices";
import {
    happyAgentPolicyDraftCreate,
    happyAgentPolicyDraftKindChange,
    happyAgentPolicyDraftOf,
    happyAgentPolicySummary,
    happyAgentPolicyKindLabel,
    happyAgentPolicyTargetsText,
    type HappyAgentPolicyDraft,
} from "./happyAgentPolicyDraft";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One policy as the list shows it, with its own words already localized. */
export interface HappyAgentPolicyRow {
    readonly policy: HappyAgentPolicy;
    /** Who changed it last and when, for example "Changed by Ann · 4 Dec". */
    readonly changed: string;
}

/** Which dialog is open; a fixture may open one on first render. */
export type HappyAgentPolicyDialog =
    | { readonly kind: "create"; readonly draft?: HappyAgentPolicyDraft }
    | { readonly kind: "edit"; readonly policyId: string; readonly draft?: HappyAgentPolicyDraft }
    | { readonly kind: "delete"; readonly policyId: string };

/** The kind the list is filtered to, or every kind. */
export type HappyAgentPolicyFilter = HappyAgentPolicyKind | "all";

export interface HappyAgentPoliciesSettingsProps {
    readonly loading?: boolean;
    readonly error?: string;
    readonly policies: readonly HappyAgentPolicyRow[];
    /**
     * Whether the reader may change some policy, as the server's `policy`
     * rules decide. A change those rules refuse is shown in the server's words.
     */
    readonly canChange: boolean;
    /** Every kind a policy may be on, as the server lists them, in its order. */
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    /** What each kind lets a policy say, for the kinds asked for. */
    readonly schemas: ReadonlyMap<HappyAgentPolicyKind, HappyAgentPolicySchema>;
    /** The objects of each kind asked for, for picking what a policy covers. */
    readonly objects: ReadonlyMap<HappyAgentPolicyKind, readonly HappyAgentPolicyObject[]>;
    /** The names of targeted objects, by ID. */
    readonly names: ReadonlyMap<string, string>;
    /** The class and predicate names memory shows the reader, once a memory policy is opened. */
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    readonly initialDialog?: HappyAgentPolicyDialog;
    /** A refusal to show on first render, as a fixture records the server's words. */
    readonly initialError?: string;
    readonly initialFilter?: HappyAgentPolicyFilter;
    /** Asks for one kind's schema and objects, before the editor shows them. */
    onKindLoad: (kind: HappyAgentPolicyKind) => void;
    /** Creates one policy; rejects with the server's own words. */
    onPolicyCreate: (draft: HappyAgentPolicyDraft) => Promise<void>;
    /** Replaces one policy at the version it was opened at; rejects with the server's words. */
    onPolicyUpdate: (
        policyId: string,
        version: string,
        draft: HappyAgentPolicyDraft,
    ) => Promise<void>;
    onPolicyEnabledChange: (policyId: string, version: string, enabled: boolean) => Promise<void>;
    onPolicyDelete: (policyId: string, version: string) => Promise<void>;
}

/**
 * Settings › Policies on a Happy Cloud server: who may do what with every
 * kind of object the server lists, and who may change the policies.
 * Whoever the `policy` rules let change them writes them (`canChange`);
 * everyone else reads them.
 */
export function HappyAgentPoliciesSettings(props: HappyAgentPoliciesSettingsProps) {
    const [filter, setFilter] = useState<HappyAgentPolicyFilter>(props.initialFilter ?? "all");
    const [dialog, setDialog] = useState(props.initialDialog);
    const [draft, setDraft] = useState<HappyAgentPolicyDraft | undefined>(
        props.initialDialog?.kind === "delete" ? undefined : props.initialDialog?.draft,
    );
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>(props.initialError);
    const opened =
        dialog && dialog.kind !== "create"
            ? props.policies.find((row) => row.policy.id === dialog.policyId)
            : undefined;
    const close = (): void => {
        setDialog(undefined);
        setDraft(undefined);
        setError(undefined);
        setSaving(false);
    };
    const createOpen = (): void => {
        const kind = filter === "all" ? props.kinds[0]?.kind : filter;
        if (kind === undefined) return;
        props.onKindLoad(kind);
        setError(undefined);
        const draft = happyAgentPolicyDraftCreate({ kind, format: "rules" });
        const info = props.kinds.find((candidate) => candidate.kind === kind);
        setDraft(info ? happyAgentPolicyDraftKindChange(draft, info) : draft);
        setDialog({ kind: "create" });
    };
    const policyOpen = (policy: HappyAgentPolicy): void => {
        props.onKindLoad(policy.targets.kind);
        setError(undefined);
        setDraft(happyAgentPolicyDraftOf(policy));
        setDialog({ kind: "edit", policyId: policy.id });
    };
    const draftChange = (part: Partial<HappyAgentPolicyDraft>): void => {
        setDraft((current) => {
            if (!current) return current;
            const next = { ...current, ...part };
            // A new kind says what its policies may name, so it is read now.
            if (part.kind !== undefined && part.kind !== current.kind) props.onKindLoad(part.kind);
            return next;
        });
    };
    const save = (): void => {
        if (!draft || saving) return;
        setSaving(true);
        setError(undefined);
        const done = (): void => {
            close();
        };
        const failed = (reason: unknown): void => {
            setSaving(false);
            setError(reason instanceof Error ? reason.message : String(reason));
        };
        if (dialog?.kind === "edit" && opened)
            void props
                .onPolicyUpdate(opened.policy.id, opened.policy.version, draft)
                .then(done, failed);
        else void props.onPolicyCreate(draft).then(done, failed);
    };
    const rows = props.policies.filter(
        (row) => filter === "all" || row.policy.targets.kind === filter,
    );
    // The kinds policies are on, in the server's order; one it does not list comes last.
    const listed = [...new Set(props.policies.map((row) => row.policy.targets.kind))];
    const order = (kind: HappyAgentPolicyKind): number => {
        const at = props.kinds.findIndex((info) => info.kind === kind);
        return at === -1 ? props.kinds.length : at;
    };
    const kinds = listed.sort((left, right) => order(left) - order(right));
    const createButton =
        props.canChange && props.kinds.length > 0 ? (
            <Button icon="plus" onClick={createOpen} size="small" variant="secondary">
                New policy
            </Button>
        ) : null;
    if (props.error)
        return (
            <Banner tone="danger" title="Policies unavailable">
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>Reading the policies…</span>
            </Box>
        );
    return (
        <>
            {props.policies.length === 0 ? (
                <Box className="happy-agent-policies__empty">
                    <EmptyState
                        description={
                            props.canChange
                                ? "Nothing is allowed without an allow policy, so nobody can use this server's computers, repositories, vaults, plugins, secrets, memory, tasks or bots. Add an allow policy, such as one for the team members on every object of a kind."
                                : "This server has no policies, so nothing is allowed. Ask an owner to add one."
                        }
                        icon="shield"
                        title="No policies yet"
                        {...(props.canChange
                            ? { action: { label: "New policy", icon: "plus", onClick: createOpen } }
                            : {})}
                    />
                </Box>
            ) : (
                <HappyAgentSettingsSection
                    description={
                        props.canChange
                            ? "Nothing is allowed unless an allow policy grants it, and a deny policy refuses whatever it covers. Every server starts with default allow policies for everyone. A rules policy is read while the server answers; a code policy decides when an object is used."
                            : "What this server allows and refuses. You can read them but not change them."
                    }
                    title="Policies"
                >
                    {kinds.length > 1 ? (
                        <Box className="happy-agent-policies__filter">
                            {/* A select rather than segments: the kinds do not fit a row. */}
                            <Select
                                aria-label="Which kind of policies are listed"
                                onValueChange={(value) =>
                                    setFilter(kinds.find((kind) => kind === value) ?? "all")
                                }
                                options={[
                                    { value: "all", label: "All kinds" },
                                    ...kinds.map((kind) => ({
                                        value: kind,
                                        label: happyAgentPolicyKindLabel(props.kinds, kind),
                                    })),
                                ]}
                                size="small"
                                value={filter}
                                width={240}
                            />
                        </Box>
                    ) : null}
                    <Box
                        className="happy-agent-policies__list"
                        data-happy-desktop-ui="happy-agent-policies-list"
                    >
                        {rows.map((row) => (
                            <PolicyRow
                                canChange={props.canChange}
                                key={row.policy.id}
                                kinds={props.kinds}
                                names={props.names}
                                onEnabledChange={(enabled) =>
                                    void props
                                        .onPolicyEnabledChange(
                                            row.policy.id,
                                            row.policy.version,
                                            enabled,
                                        )
                                        .catch((reason: unknown) =>
                                            setError(
                                                reason instanceof Error
                                                    ? reason.message
                                                    : String(reason),
                                            ),
                                        )
                                }
                                onOpen={() => policyOpen(row.policy)}
                                row={row}
                            />
                        ))}
                    </Box>
                    {error && dialog === undefined ? (
                        <Banner tone="danger" title="That didn't go through">
                            <span className="happy-agent-policies__refusal">{error}</span>
                        </Banner>
                    ) : null}
                    {createButton ? (
                        <Box className="happy-agent-policies__actions">{createButton}</Box>
                    ) : null}
                </HappyAgentSettingsSection>
            )}
            {dialog && dialog.kind !== "delete" && draft ? (
                <HappyAgentPolicyEditorDialog
                    canChange={props.canChange}
                    draft={draft}
                    {...(error ? { error } : {})}
                    key={dialog.kind === "edit" ? dialog.policyId : "create"}
                    kinds={props.kinds}
                    {...(props.memoryNames ? { memoryNames: props.memoryNames } : {})}
                    names={props.names}
                    objects={props.objects}
                    onClose={close}
                    {...(opened && props.canChange
                        ? {
                              onDelete: () =>
                                  setDialog({ kind: "delete", policyId: opened.policy.id }),
                          }
                        : {})}
                    onDraftChange={draftChange}
                    onSave={save}
                    {...(opened ? { policy: opened.policy } : {})}
                    saving={saving}
                    schemas={props.schemas}
                />
            ) : null}
            {dialog?.kind === "delete" && opened ? (
                <HappyAgentPolicyDeleteDialog
                    description={opened.policy.description}
                    onClose={() => setDialog({ kind: "edit", policyId: opened.policy.id })}
                    onDelete={() => props.onPolicyDelete(opened.policy.id, opened.policy.version)}
                />
            ) : null}
        </>
    );
}

/** The tile a kind of policy wears in the list. */
interface KindTile {
    readonly icon: IconName;
    readonly tone: IconTileTone;
}

/** The tiles of the kinds this client knows; any other kind wears `OTHER_TILE`. */
const KIND_TILE: Readonly<Partial<Record<HappyAgentPolicyKind, KindTile>>> = {
    compute: { icon: "terminal", tone: "blue" },
    repository: { icon: "repository", tone: "gray" },
    vault: { icon: "vault", tone: "purple" },
    plugin: { icon: "plugin", tone: "orange" },
    secret: { icon: "lock", tone: "green" },
    tunnel: { icon: "link", tone: "red" },
    memory: { icon: "spark", tone: "teal" },
    agent: { icon: "agents", tone: "indigo" },
    space: { icon: "space", tone: "purple" },
    oidc: { icon: "globe", tone: "green" },
    notification: { icon: "bell", tone: "red" },
    handbook: { icon: "book", tone: "orange" },
    channel: { icon: "hash", tone: "blue" },
    policy: { icon: "shield", tone: "gray" },
};

const OTHER_TILE: KindTile = { icon: "shield", tone: "gray" };

function PolicyRow(props: {
    readonly row: HappyAgentPolicyRow;
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    readonly names: ReadonlyMap<string, string>;
    readonly canChange: boolean;
    onOpen: () => void;
    onEnabledChange: (enabled: boolean) => void;
}) {
    const policy = props.row.policy;
    const tile = KIND_TILE[policy.targets.kind] ?? OTHER_TILE;
    const format: HappyAgentPolicyFormat = policy.body.format;
    return (
        <Box
            className="happy-agent-policies__row"
            data-happy-desktop-ui="happy-agent-policy"
            data-enabled={policy.enabled ? "" : undefined}
        >
            <IconTile icon={tile.icon} tone={tile.tone} />
            <button
                className="happy-agent-policies__open"
                onClick={props.onOpen}
                title={policy.description}
                type="button"
            >
                <span className="happy-agent-policies__text">
                    <span className="happy-agent-policies__description">{policy.description}</span>
                    <span className="happy-agent-policies__meta">
                        {[
                            happyAgentPolicyTargetsText(policy.targets, props.names, props.kinds),
                            happyAgentPolicySummary(policy),
                            props.row.changed,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                </span>
            </button>
            <HappyAgentPolicyTags policy={policy} />
            {props.canChange ? (
                <Switch
                    aria-label={`${policy.enabled ? "Turn off" : "Turn on"} this ${format} policy`}
                    checked={policy.enabled}
                    onChange={props.onEnabledChange}
                    size="small"
                />
            ) : (
                <span className="happy-agent-policies__state">{policy.enabled ? "On" : "Off"}</span>
            )}
            <Button onClick={props.onOpen} size="small" variant="ghost">
                {props.canChange ? "Edit" : "Details"}
            </Button>
            <Icon name="chevron-right" size={14} />
        </Box>
    );
}
