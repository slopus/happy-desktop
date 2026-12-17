import { useRef, useState, type ReactNode } from "react";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { DotEnvDrop } from "../../DotEnvDrop";
import type { DotEnvVariable } from "../../dotEnv";
import { MarkdownDiff } from "../../MarkdownDiff";
import { markdownDiffCompute } from "../../markdownDiffModel";
import { renderMessageMarkdown } from "../../MessageMarkdown";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SecretValueField } from "../../SecretValueField";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { TextField } from "../../TextField";
import {
    HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES,
    happyAgentClusterSecretExpiryText,
    happyAgentClusterSecretLifetimeText,
    type HappyAgentClusterSecretLifetime,
} from "./happyAgentClusterSecretExpiry";
import {
    endpointHeaders,
    gitValueDraft,
    HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT,
    HAPPY_AGENT_CLUSTER_SECRET_TYPES,
    HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT,
    happyAgentClusterSecretCreateErrors,
    happyAgentClusterSecretCreateInput,
    happyAgentClusterSecretDraftCreate,
    happyAgentClusterSecretMaterial,
    happyAgentClusterSecretValueErrors,
    happyAgentClusterTotpIsLink,
    happyAgentClusterTotpLinkLabel,
    happyAgentClusterTotpSettingsText,
    type HappyAgentClusterGitMethod,
    type HappyAgentClusterGitOperation,
    type HappyAgentClusterSecretCreateDraft,
    type HappyAgentClusterSecretCreateInput,
    type HappyAgentClusterSecretErrors,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretType,
    type HappyAgentClusterSecretUpdateInput,
    type HappyAgentClusterSecretValueDraft,
    type HappyAgentClusterSecretVariableDraft,
    type HappyAgentClusterTotpAlgorithm,
    type HappyAgentClusterTotpDigits,
} from "./happyAgentClusterSecretDraft";
import {
    HappyAgentClusterSecretCodePanel,
    type HappyAgentClusterSecretCodeSource,
} from "./HappyAgentClusterSecretCodePanel";
import {
    agentName,
    happyAgentClusterSecretOwnerText,
    type HappyAgentClusterSecretRow,
} from "./HappyAgentClusterSecretSettings";
import { HappyAgentPolicySection } from "./HappyAgentPolicyNotices";
import {
    happyAgentClusterSecretChanges,
    happyAgentClusterSecretNeedsValue,
    happyAgentClusterSecretPublicFrom,
    happyAgentClusterSecretPublicOf,
    happyAgentClusterSecretPublicSame,
    happyAgentClusterSecretShapeDraftOf,
    happyAgentClusterSecretUsesFrom,
    happyAgentClusterSecretValueDraftFor,
    type HappyAgentClusterSecretFieldChange,
    type HappyAgentClusterSecretProposal,
    type HappyAgentClusterSecretPublicDraft,
} from "./happyAgentClusterSecretChange";

const OWNER_TEXT: Record<HappyAgentClusterSecretOwner, string> = { team: "Team", me: "Personal" };
const OWNER_HINT: Record<HappyAgentClusterSecretOwner, string> = {
    team: "The whole team can use it. Agents get it only through a grant.",
    me: "Yours alone. Only runs you start can use it, and nobody else sees it.",
};
/** Why the reader's role can't pick an owner, said beside the switch. */
const OWNER_REFUSED: Record<HappyAgentClusterSecretOwner, string> = {
    team: "Your role can’t add team secrets. Ask a server owner for “Manage secrets”.",
    me: "Your role can’t keep personal secrets.",
};
const VALUES_HIDDEN =
    "Values are sent once and can’t be read back, by you or anyone else. They never appear in this list.";

function messageOf(reason: unknown): string {
    return reason instanceof Error ? reason.message : String(reason);
}

export interface HappyAgentClusterSecretCreateDialogProps {
    /** The server forces owner access and does not grant this secret to the origin agent. */
    readonly ownersOnly?: boolean;
    /** The owners the reader's role may create for; the first is chosen first. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    /** Opens on a filled form instead of the type picker, for restored and fixture state. */
    readonly initialDraft?: HappyAgentClusterSecretCreateDraft;
    /** Opens with the values shown, for fixtures. */
    readonly initialValuesShown?: boolean;
    readonly initialAttempted?: boolean;
    readonly unavailable?: string;
    /**
     * Set when an agent asked for a temporary secret of its own, kept this
     * many seconds after saving: the form offers no owner or lifetime, since
     * the cluster stores it for that agent alone.
     */
    readonly temporary?: { readonly expiresIn: number };
    /** Markdown an agent wrote for the top of the form: how to get the value. */
    readonly instructions?: string;
    onClose(): void;
    /** Creates the secret; rejects with the reason to show. */
    onSubmit(input: HappyAgentClusterSecretCreateInput): Promise<void>;
}

/** A new secret: its type first, then the form for that type. */
export function HappyAgentClusterSecretCreateDialog(
    props: HappyAgentClusterSecretCreateDialogProps,
) {
    const owner = props.owners[0] ?? "team";
    /* A 2FA key is usually for the person's own account, so it starts personal where it may be. */
    const ownerFor = (candidate: HappyAgentClusterSecretType): HappyAgentClusterSecretOwner =>
        candidate === "totp" && props.owners.includes("me") ? "me" : owner;
    const [type, setType] = useState<HappyAgentClusterSecretType>("endpoint");
    const [draft, setDraft] = useState(props.initialDraft);
    const [attempted, setAttempted] = useState(props.initialAttempted ?? false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string>();
    const close = () => {
        if (!submitting) props.onClose();
    };
    const change = (next: HappyAgentClusterSecretCreateDraft) => {
        setDraft(next);
        setError(undefined);
    };
    const errors: HappyAgentClusterSecretErrors = draft
        ? happyAgentClusterSecretCreateErrors(draft)
        : new Map();
    const submit = () => {
        if (draft === undefined || submitting) return;
        setAttempted(true);
        if (errors.size > 0 || props.unavailable !== undefined) return;
        setSubmitting(true);
        setError(undefined);
        void Promise.resolve()
            .then(() => props.onSubmit(happyAgentClusterSecretCreateInput(draft)))
            .then(
                () => {
                    // The value leaves with the form.
                    setDraft(undefined);
                    props.onClose();
                },
                (reason: unknown) => {
                    setSubmitting(false);
                    setError(messageOf(reason));
                },
            );
    };
    const disabled = submitting || props.unavailable !== undefined;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    draft === undefined ? (
                        <>
                            <Button onClick={props.onClose} variant="ghost">
                                Cancel
                            </Button>
                            <Button
                                disabled={props.unavailable !== undefined}
                                onClick={() =>
                                    change(happyAgentClusterSecretDraftCreate(type, ownerFor(type)))
                                }
                            >
                                Continue
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                disabled={submitting}
                                onClick={() => {
                                    setDraft(undefined);
                                    setAttempted(false);
                                    setError(undefined);
                                }}
                                variant="ghost"
                            >
                                Back
                            </Button>
                            <Button
                                disabled={props.unavailable !== undefined}
                                loading={submitting}
                                onClick={submit}
                            >
                                Create secret
                            </Button>
                        </>
                    )
                }
                icon={draft ? HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[draft.shape.type].icon : "lock"}
                onClose={submitting ? undefined : props.onClose}
                size="large"
                title={draft ? NEW_TITLE[draft.shape.type] : "New secret"}
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-create"
                >
                    <SecretInstructions instructions={props.instructions} />
                    {props.unavailable ? (
                        <Banner tone="neutral" title="Happy Cloud unavailable">
                            {props.unavailable}
                        </Banner>
                    ) : null}
                    {draft === undefined ? (
                        <Box
                            aria-label="Type"
                            className="happy-agent-cluster-secret-types"
                            role="radiogroup"
                        >
                            {HAPPY_AGENT_CLUSTER_SECRET_TYPES.map((candidate) => (
                                <button
                                    aria-checked={type === candidate}
                                    className="happy-agent-cluster-secret-type"
                                    data-happy-desktop-ui="happy-agent-cluster-secret-type"
                                    key={candidate}
                                    onClick={() => setType(candidate)}
                                    onDoubleClick={() =>
                                        change(
                                            happyAgentClusterSecretDraftCreate(
                                                candidate,
                                                ownerFor(candidate),
                                            ),
                                        )
                                    }
                                    role="radio"
                                    type="button"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="happy-agent-cluster-secret-type__radio"
                                    />
                                    <span className="happy-agent-cluster-secret-type__text">
                                        <span className="happy-agent-cluster-secret-type__label">
                                            {HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[candidate].label}
                                        </span>
                                        <span className="happy-agent-cluster-secret-type__description">
                                            {
                                                HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[candidate]
                                                    .description
                                            }
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </Box>
                    ) : (
                        <>
                            {error ? (
                                <Banner tone="danger" title="Secret not created">
                                    {error}
                                </Banner>
                            ) : null}
                            {props.temporary ? (
                                <Banner
                                    icon="clock"
                                    tone="info"
                                    title={`Kept for ${happyAgentClusterSecretLifetimeText(props.temporary.expiresIn)}`}
                                >
                                    Only the agent that asked, and the subagents it shares it with,
                                    can use it. It’s deleted after that.
                                </Banner>
                            ) : props.ownersOnly ? (
                                <span className="happy-agent-cluster-secret-form__hint">
                                    Only server owners can manage it. It won’t be granted to this
                                    agent.
                                </span>
                            ) : (
                                <OwnerField
                                    disabled={disabled}
                                    draft={draft}
                                    onChange={change}
                                    owners={props.owners}
                                />
                            )}
                            <TextField
                                autoFocus
                                disabled={disabled}
                                error={attempted ? errors.get("name") : undefined}
                                fullWidth
                                label="Name"
                                onSubmit={submit}
                                onValueChange={(name) => change({ ...draft, name })}
                                placeholder={NAME_PLACEHOLDER[draft.shape.type]}
                                value={draft.name}
                            />
                            <TextField
                                disabled={disabled}
                                error={attempted ? errors.get("description") : undefined}
                                fullWidth
                                label="Description"
                                onSubmit={submit}
                                onValueChange={(description) => change({ ...draft, description })}
                                placeholder={
                                    draft.shape.type === "totp"
                                        ? "Which account, such as Work account"
                                        : "Optional"
                                }
                                value={draft.description}
                            />
                            {props.temporary ? null : (
                                <Select
                                    disabled={disabled}
                                    hint={
                                        draft.lifetime === "never"
                                            ? "Kept until someone deletes it."
                                            : "Deleted for everyone when the time is up."
                                    }
                                    label="Expires"
                                    onValueChange={(value) =>
                                        change({ ...draft, lifetime: lifetimeOf(value) })
                                    }
                                    options={HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES.map(
                                        (lifetime) => ({
                                            value: lifetime.value,
                                            label:
                                                lifetime.value === "never"
                                                    ? "Never"
                                                    : `After ${lifetime.label}`,
                                        }),
                                    )}
                                    size="small"
                                    value={draft.lifetime}
                                />
                            )}
                            <ShapeFields
                                {...(props.initialValuesShown ? { initialShown: true } : {})}
                                attempted={attempted}
                                disabled={disabled}
                                draft={draft}
                                errors={errors}
                                onChange={change}
                                onSubmit={submit}
                            />
                            <span className="happy-agent-cluster-secret-form__hint">
                                {VALUES_HIDDEN}
                            </span>
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

function lifetimeOf(value: string): HappyAgentClusterSecretLifetime {
    return (
        HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES.find((lifetime) => lifetime.value === value)?.value ??
        "never"
    );
}

/**
 * Team or Personal, one switch. An owner the reader's role can't create for
 * stays in view, turned off, with the reason beside it.
 */
function OwnerField(props: {
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    readonly disabled: boolean;
    readonly draft: HappyAgentClusterSecretCreateDraft;
    onChange(draft: HappyAgentClusterSecretCreateDraft): void;
}) {
    const { draft } = props;
    const refused = OWNER_CHOICES.find((owner) => !props.owners.includes(owner));
    return (
        <Box
            className="happy-agent-cluster-secret-form__field"
            data-happy-desktop-ui="happy-agent-cluster-secret-owner"
        >
            <span className="happy-agent-cluster-secret-form__label">Who it’s for</span>
            <SegmentedControl
                aria-label="Who it’s for"
                disabled={props.disabled}
                onChange={(value) =>
                    props.onChange({ ...draft, owner: value === "me" ? "me" : "team" })
                }
                segments={OWNER_CHOICES.map((value) => ({
                    value,
                    label: OWNER_TEXT[value],
                    icon: value === "team" ? "users" : "lock",
                    ...(props.owners.includes(value)
                        ? {}
                        : { disabled: true, title: OWNER_REFUSED[value] }),
                }))}
                size="small"
                value={draft.owner}
            />
            <span className="happy-agent-cluster-secret-form__hint">{OWNER_HINT[draft.owner]}</span>
            {refused ? (
                <span
                    className="happy-agent-cluster-secret-form__hint"
                    data-happy-desktop-ui="happy-agent-cluster-secret-owner-refused"
                >
                    {OWNER_REFUSED[refused]}
                </span>
            ) : null}
        </Box>
    );
}

const OWNER_CHOICES: readonly HappyAgentClusterSecretOwner[] = ["team", "me"];

const NEW_TITLE: Record<HappyAgentClusterSecretType, string> = {
    endpoint: "New endpoint",
    git_credential: "New git credential",
    ssh_key: "New SSH key",
    environment: "New environment",
    totp: "New 2FA code",
};

const NAME_PLACEHOLDER: Record<HappyAgentClusterSecretType, string> = {
    endpoint: "Stripe API",
    git_credential: "GitLab deploy token",
    ssh_key: "Bastion",
    environment: "Sentry",
    totp: "GitHub",
};

interface ShapeFieldsProps {
    readonly initialShown?: boolean;
    readonly attempted: boolean;
    readonly disabled: boolean;
    readonly draft: HappyAgentClusterSecretCreateDraft;
    readonly errors: HappyAgentClusterSecretErrors;
    onChange(draft: HappyAgentClusterSecretCreateDraft): void;
    onSubmit(): void;
    /** How saving would change a field, by its label; editing a secret marks each one. */
    readonly change?: (label: string) => HappyAgentClusterSecretFieldChange | undefined;
    /** Drawn in place of the value fields, such as a kept value's Replace button; null for none. */
    readonly valueSlot?: ReactNode;
    /** The targets belong to a tunnel and can't change here. */
    readonly fixedTargets?: boolean;
}

/** The metadata and value fields of one type's form, for adding a secret or changing one. */
function ShapeFields(props: ShapeFieldsProps) {
    const { draft, disabled } = props;
    const shape = draft.shape;
    const error = (key: string) => (props.attempted ? props.errors.get(key) : undefined);
    /* Only a form changing a secret marks fields; adding one has nothing to compare. */
    const aside = (label: string) =>
        props.change ? <Modified change={props.change(label)} /> : null;
    const diff = (label: string) => <FieldChange change={props.change?.(label)} />;
    const fixedTargets = disabled || props.fixedTargets === true;
    const value = (next: HappyAgentClusterSecretValueDraft, nextId = draft.nextId) => {
        /* A pasted 2FA link names its site and account; an empty name or description takes them. */
        const label = next.kind === "otp" ? happyAgentClusterTotpLinkLabel(next.key) : {};
        props.onChange({
            ...draft,
            ...(draft.name.trim() === "" && label.issuer ? { name: label.issuer } : {}),
            ...(draft.description.trim() === "" && label.account
                ? { description: label.account }
                : {}),
            value: next,
            nextId,
        });
    };
    const valueFields =
        props.valueSlot !== undefined ? (
            props.valueSlot
        ) : (
            <ValueFields
                {...(props.initialShown ? { initialShown: true } : {})}
                attempted={props.attempted}
                disabled={disabled}
                errors={props.errors}
                nextId={draft.nextId}
                onChange={value}
                onSubmit={props.onSubmit}
                value={draft.value}
            />
        );
    switch (shape.type) {
        case "endpoint":
            return (
                <>
                    <fieldset className="happy-agent-cluster-secret-form__group">
                        <legend>
                            Targets
                            {aside("Targets")}
                        </legend>
                        <p>
                            Requests to these hosts get the headers below. A path limits it further.
                        </p>
                        {shape.targets.map((target) => (
                            <Box className="happy-agent-cluster-secret-form__row" key={target.id}>
                                <TextField
                                    autoComplete="off"
                                    disabled={fixedTargets}
                                    error={error(`target.${String(target.id)}.host`)}
                                    fullWidth
                                    label="Host"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(host) =>
                                        props.onChange({
                                            ...draft,
                                            shape: {
                                                ...shape,
                                                targets: shape.targets.map((item) =>
                                                    item.id === target.id
                                                        ? { ...item, host }
                                                        : item,
                                                ),
                                            },
                                        })
                                    }
                                    placeholder="api.stripe.com"
                                    value={target.host}
                                />
                                <TextField
                                    autoComplete="off"
                                    disabled={fixedTargets}
                                    error={error(`target.${String(target.id)}.path`)}
                                    fullWidth
                                    label="Path"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(path) =>
                                        props.onChange({
                                            ...draft,
                                            shape: {
                                                ...shape,
                                                targets: shape.targets.map((item) =>
                                                    item.id === target.id
                                                        ? { ...item, path }
                                                        : item,
                                                ),
                                            },
                                        })
                                    }
                                    placeholder="Any"
                                    value={target.path}
                                />
                                <RemoveButton
                                    disabled={fixedTargets || shape.targets.length === 1}
                                    label={`Remove ${target.host || "target"}`}
                                    onRemove={() =>
                                        props.onChange({
                                            ...draft,
                                            shape: {
                                                ...shape,
                                                targets: shape.targets.filter(
                                                    (item) => item.id !== target.id,
                                                ),
                                            },
                                        })
                                    }
                                />
                            </Box>
                        ))}
                        <AddButton
                            disabled={fixedTargets || shape.targets.length >= 16}
                            label="Add host"
                            onAdd={() =>
                                props.onChange({
                                    ...draft,
                                    nextId: draft.nextId + 1,
                                    shape: {
                                        ...shape,
                                        targets: [
                                            ...shape.targets,
                                            { id: draft.nextId, host: "", path: "" },
                                        ],
                                    },
                                })
                            }
                        />
                        {diff("Targets")}
                    </fieldset>
                    {valueFields === null ? null : (
                        <fieldset className="happy-agent-cluster-secret-form__group">
                            <legend>
                                Headers
                                {aside("Headers")}
                            </legend>
                            <p>The proxy sets each header to its prefix followed by the value.</p>
                            {valueFields}
                            {diff("Headers")}
                        </fieldset>
                    )}
                    <UsesField
                        change={props.change?.("Used by")}
                        disabled={disabled}
                        fixed="egress"
                        mcp={shape.mcp}
                        onMcpChange={(mcp) =>
                            props.onChange({ ...draft, shape: { ...shape, mcp } })
                        }
                    />
                </>
            );
        case "ssh_key":
            return (
                <>
                    <TextField
                        autoComplete="off"
                        disabled={disabled}
                        error={error("hosts")}
                        fullWidth
                        hint="Separate hosts with commas. *.prod.acme.dev matches its subdomains."
                        label="Hosts"
                        labelAside={aside("Hosts")}
                        onSubmit={props.onSubmit}
                        onValueChange={(hosts) =>
                            props.onChange({ ...draft, shape: { ...shape, hosts } })
                        }
                        placeholder="bastion.acme.dev, *.prod.acme.dev"
                        value={shape.hosts}
                    />
                    {diff("Hosts")}
                    {valueFields}
                    <KnownHostsField
                        change={props.change?.("Known hosts")}
                        disabled={disabled}
                        onChange={(knownHosts) =>
                            props.onChange({ ...draft, shape: { ...shape, knownHosts } })
                        }
                        value={shape.knownHosts}
                    />
                    {diff("Known hosts")}
                </>
            );
        case "git_credential":
            return (
                <>
                    <TextField
                        autoComplete="off"
                        disabled={disabled}
                        error={error("server")}
                        fullWidth
                        hint="One server. The credential works nowhere else."
                        label="Server"
                        labelAside={aside("Server")}
                        onSubmit={props.onSubmit}
                        onValueChange={(server) =>
                            props.onChange({ ...draft, shape: { ...shape, server } })
                        }
                        placeholder="gitlab.com"
                        value={shape.server}
                    />
                    {diff("Server")}
                    <Box className="happy-agent-cluster-secret-form__field">
                        <span className="happy-agent-cluster-secret-form__label">
                            Method
                            {aside("Method")}
                        </span>
                        <SegmentedControl
                            aria-label="Method"
                            disabled={disabled}
                            onChange={(next) => {
                                const method = GIT_METHODS.find((candidate) => candidate === next);
                                if (method === undefined) return;
                                props.onChange({
                                    ...draft,
                                    shape: {
                                        ...shape,
                                        method,
                                    },
                                    value: gitValueDraft(method),
                                });
                            }}
                            segments={[
                                { value: "token", label: "Token" },
                                { value: "password", label: "Password" },
                                { value: "ssh_key", label: "SSH key" },
                            ]}
                            size="small"
                            value={shape.method}
                        />
                    </Box>
                    {diff("Method")}
                    {shape.method === "ssh_key" ? null : (
                        <TextField
                            autoComplete="off"
                            disabled={disabled}
                            error={error("username")}
                            fullWidth
                            hint={
                                shape.method === "token"
                                    ? "Optional. Without one, the token is sent as a bearer token."
                                    : undefined
                            }
                            label="Username"
                            labelAside={aside("Username")}
                            onSubmit={props.onSubmit}
                            onValueChange={(username) =>
                                props.onChange({ ...draft, shape: { ...shape, username } })
                            }
                            placeholder={shape.method === "token" ? "oauth2" : "deploy"}
                            value={shape.username}
                        />
                    )}
                    {diff("Username")}
                    {valueFields}
                    {shape.method === "ssh_key" ? (
                        <KnownHostsField
                            change={props.change?.("Known hosts")}
                            disabled={disabled}
                            onChange={(knownHosts) =>
                                props.onChange({ ...draft, shape: { ...shape, knownHosts } })
                            }
                            value={shape.knownHosts}
                        />
                    ) : null}
                    {diff("Known hosts")}
                    <TextField
                        autoComplete="off"
                        disabled={disabled}
                        fullWidth
                        hint="Separate with commas. Empty means every repository on the server."
                        label="Repositories"
                        labelAside={aside("Repositories")}
                        onSubmit={props.onSubmit}
                        onValueChange={(repos) =>
                            props.onChange({ ...draft, shape: { ...shape, repos } })
                        }
                        placeholder="acme/infra/*"
                        value={shape.repos}
                    />
                    {diff("Repositories")}
                    <fieldset className="happy-agent-cluster-secret-form__group">
                        <legend>
                            Operations
                            {aside("Operations")}
                        </legend>
                        <Box className="happy-agent-cluster-secret-form__checks">
                            {GIT_OPERATIONS.map((operation) => (
                                <Checkbox
                                    checked={shape.operations.includes(operation)}
                                    disabled={disabled}
                                    key={operation}
                                    label={GIT_OPERATION_TEXT[operation]}
                                    onChange={(checked) =>
                                        props.onChange({
                                            ...draft,
                                            shape: {
                                                ...shape,
                                                operations: GIT_OPERATIONS.filter((candidate) =>
                                                    candidate === operation
                                                        ? checked
                                                        : shape.operations.includes(candidate),
                                                ),
                                            },
                                        })
                                    }
                                />
                            ))}
                        </Box>
                        {error("operations") ? (
                            <span className="happy-agent-cluster-secret-form__error">
                                {error("operations")}
                            </span>
                        ) : null}
                        {diff("Operations")}
                    </fieldset>
                </>
            );
        case "environment":
            return (
                <>
                    <fieldset className="happy-agent-cluster-secret-form__group">
                        <legend>
                            Variables
                            {aside("Variables")}
                        </legend>
                        <p>The names agents and MCP servers receive, with their values.</p>
                        {valueFields}
                        {diff("Variables")}
                    </fieldset>
                    <UsesField
                        change={props.change?.("Used by")}
                        disabled={disabled}
                        fixed="environment"
                        mcp={shape.mcp}
                        onMcpChange={(mcp) =>
                            props.onChange({ ...draft, shape: { ...shape, mcp } })
                        }
                    />
                </>
            );
        case "totp": {
            /* A link carries its own settings, so they can't be set beside it. */
            const linked =
                draft.value.kind === "otp" && happyAgentClusterTotpIsLink(draft.value.key);
            return (
                <>
                    {valueFields}
                    <fieldset
                        className="happy-agent-cluster-secret-form__group"
                        data-happy-desktop-ui="happy-agent-cluster-secret-totp-advanced"
                    >
                        <legend>Advanced</legend>
                        <p>
                            {linked
                                ? "Read from the setup link."
                                : "Most sites use these. Change them only if the site says to."}
                        </p>
                        <Box className="happy-agent-cluster-secret-form__settings">
                            <Select
                                disabled={disabled || linked}
                                fullWidth
                                label="Algorithm"
                                onValueChange={(next) => {
                                    const algorithm = TOTP_ALGORITHMS.find(
                                        (candidate) => candidate === next,
                                    );
                                    if (algorithm)
                                        props.onChange({
                                            ...draft,
                                            shape: { ...shape, algorithm },
                                        });
                                }}
                                options={TOTP_ALGORITHMS.map((algorithm) => ({
                                    value: algorithm,
                                    label: algorithm,
                                }))}
                                size="small"
                                value={shape.algorithm}
                            />
                            <Select
                                disabled={disabled || linked}
                                fullWidth
                                label="Digits"
                                onValueChange={(next) => {
                                    const digits = TOTP_DIGITS.find(
                                        (candidate) => String(candidate) === next,
                                    );
                                    if (digits)
                                        props.onChange({ ...draft, shape: { ...shape, digits } });
                                }}
                                options={TOTP_DIGITS.map((digits) => ({
                                    value: String(digits),
                                    label: String(digits),
                                }))}
                                size="small"
                                value={String(shape.digits)}
                            />
                            <Select
                                disabled={disabled || linked}
                                error={error("period")}
                                fullWidth
                                label="Seconds per code"
                                onValueChange={(period) =>
                                    props.onChange({ ...draft, shape: { ...shape, period } })
                                }
                                options={totpPeriods(shape.period).map((period) => ({
                                    value: period,
                                    label: period,
                                }))}
                                size="small"
                                value={shape.period}
                            />
                        </Box>
                        {diff("Algorithm")}
                        {diff("Digits")}
                        {diff("Period")}
                    </fieldset>
                </>
            );
        }
    }
}

const TOTP_ALGORITHMS: readonly HappyAgentClusterTotpAlgorithm[] = ["SHA1", "SHA256", "SHA512"];
const TOTP_DIGITS: readonly HappyAgentClusterTotpDigits[] = [6, 7, 8];
/** The code lifetimes sites use; one a link or an agent set otherwise is offered too. */
const TOTP_PERIODS: readonly number[] = [15, 30, 60, 90, 120, 300];

function totpPeriods(current: string): readonly string[] {
    const typed = Number(current);
    return [...new Set([...TOTP_PERIODS, ...(Number.isInteger(typed) ? [typed] : [])])]
        .sort((a, b) => a - b)
        .map(String);
}

const GIT_METHODS: readonly HappyAgentClusterGitMethod[] = ["token", "password", "ssh_key"];
const GIT_OPERATIONS: readonly HappyAgentClusterGitOperation[] = ["read", "write"];
const GIT_OPERATION_TEXT: Record<HappyAgentClusterGitOperation, string> = {
    read: "Read",
    write: "Write",
};

/** Pinned host keys, one `known_hosts` line each. */
function KnownHostsField(props: {
    /** How saving would change the pinned keys, when it would. */
    readonly change?: HappyAgentClusterSecretFieldChange;
    readonly disabled: boolean;
    readonly value: string;
    onChange(value: string): void;
}) {
    return (
        <TextField
            autoComplete="off"
            disabled={props.disabled}
            fullWidth
            hint="One known_hosts line each. Empty uses the built-in keys of GitHub, GitLab and Bitbucket; any other server needs one."
            label="Known hosts"
            labelAside={<Modified change={props.change} />}
            multiline
            onValueChange={props.onChange}
            placeholder="git.acme.dev ssh-ed25519 AAAA…"
            rows={3}
            value={props.value}
        />
    );
}

/** Markdown an agent wrote at the top of a secret form; links only, never pictures or HTML. */
function SecretInstructions(props: { readonly instructions: string | undefined }) {
    if (props.instructions === undefined) return null;
    return (
        <div
            className="happy-agent-cluster-secret-form__instructions happy-message__body--markdown"
            data-happy-desktop-ui="happy-agent-cluster-secret-instructions"
        >
            {renderMessageMarkdown(props.instructions)}
        </div>
    );
}

/**
 * One changed field before and after, drawn under the field, as the Handbook
 * draws a draft. Absent for a field that is as stored.
 */
function FieldChange(props: { readonly change: HappyAgentClusterSecretFieldChange | undefined }) {
    if (props.change === undefined) return null;
    return (
        <Box
            className="happy-agent-cluster-secret-change"
            data-happy-desktop-ui="happy-agent-cluster-secret-change"
        >
            <MarkdownDiff
                diff={markdownDiffCompute(props.change.before, props.change.after)}
                flow="inline"
            />
        </Box>
    );
}

/**
 * Marks a field that saving would change. It holds its place while hidden, so
 * a label line is as tall with it as without and nothing moves when it comes
 * or goes.
 */
function Modified(props: { readonly change: HappyAgentClusterSecretFieldChange | undefined }) {
    const shown = props.change !== undefined;
    return (
        <span
            aria-hidden={shown ? undefined : true}
            className="happy-agent-cluster-secret-form__modified"
            data-shown={shown}
        >
            <Badge label="Modified" variant="warning" />
        </span>
    );
}

function UsesField(props: {
    /** How who uses it changes, when it does. */
    readonly change?: HappyAgentClusterSecretFieldChange;
    readonly disabled: boolean;
    readonly fixed: "egress" | "environment";
    readonly mcp: boolean;
    onMcpChange(mcp: boolean): void;
}) {
    return (
        <fieldset className="happy-agent-cluster-secret-form__group">
            <legend>
                Used by
                <Modified change={props.change} />
            </legend>
            <Box className="happy-agent-cluster-secret-form__checks">
                <Checkbox
                    checked
                    disabled
                    label={HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT[props.fixed]}
                />
                <Checkbox
                    checked={props.mcp}
                    disabled={props.disabled}
                    label={HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT.mcp}
                    onChange={props.onMcpChange}
                />
            </Box>
            <FieldChange change={props.change} />
        </fieldset>
    );
}

function RemoveButton(props: {
    readonly disabled: boolean;
    readonly label: string;
    onRemove(): void;
}) {
    return (
        <Box className="happy-agent-cluster-secret-form__remove">
            <Button
                aria-label={props.label}
                disabled={props.disabled}
                icon="trash"
                iconOnly
                onClick={props.onRemove}
                size="medium"
                variant="ghost"
            />
        </Box>
    );
}

function AddButton(props: { readonly disabled: boolean; readonly label: string; onAdd(): void }) {
    return (
        <Box className="happy-agent-cluster-secret-form__add">
            <Button
                disabled={props.disabled}
                icon="plus"
                onClick={props.onAdd}
                size="small"
                variant="ghost"
            >
                {props.label}
            </Button>
        </Box>
    );
}

interface ValueFieldsProps {
    readonly initialShown?: boolean;
    readonly attempted: boolean;
    readonly disabled: boolean;
    readonly errors: HappyAgentClusterSecretErrors;
    /** Present when header names come from the secret and cannot change. */
    readonly fixedHeaders?: boolean;
    readonly nextId: number;
    readonly value: HappyAgentClusterSecretValueDraft;
    /** Said under a 2FA key that may stay empty to keep the stored one. */
    readonly keptHint?: string;
    onChange(value: HappyAgentClusterSecretValueDraft, nextId?: number): void;
    onSubmit(): void;
}

/** The write-only value fields, by the shape the value takes. */
function ValueFields(props: ValueFieldsProps) {
    const { value, disabled } = props;
    const error = (key: string) => (props.attempted ? props.errors.get(key) : undefined);
    switch (value.kind) {
        case "headers":
            return (
                <>
                    {value.headers.map((header) => {
                        const update = (change: Partial<typeof header>) =>
                            props.onChange({
                                ...value,
                                headers: value.headers.map((item) =>
                                    item.id === header.id ? { ...item, ...change } : item,
                                ),
                            });
                        return props.fixedHeaders ? (
                            <SecretValueField
                                initialShown={props.initialShown}
                                autoComplete="new-password"
                                disabled={disabled}
                                error={error(`header.${String(header.id)}.value`)}
                                fullWidth
                                hint={header.prefix ? `Sent after “${header.prefix}”.` : undefined}
                                key={header.id}
                                label={`${header.name} value`}
                                onSubmit={props.onSubmit}
                                onValueChange={(next) => update({ value: next })}
                                placeholder="Enter the new value"
                                value={header.value}
                            />
                        ) : (
                            <Box className="happy-agent-cluster-secret-form__row" key={header.id}>
                                <TextField
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.name`)}
                                    fullWidth
                                    label="Header"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(name) => update({ name })}
                                    placeholder="Authorization"
                                    value={header.name}
                                />
                                <TextField
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.prefix`)}
                                    fullWidth
                                    label="Prefix"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(prefix) => update({ prefix })}
                                    placeholder="None"
                                    value={header.prefix}
                                />
                                <SecretValueField
                                    initialShown={props.initialShown}
                                    autoComplete="new-password"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.value`)}
                                    fullWidth
                                    label="Value"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(next) => update({ value: next })}
                                    placeholder="Enter value"
                                    value={header.value}
                                />
                                <RemoveButton
                                    disabled={disabled || value.headers.length === 1}
                                    label={`Remove ${header.name || "header"}`}
                                    onRemove={() =>
                                        props.onChange({
                                            ...value,
                                            headers: value.headers.filter(
                                                (item) => item.id !== header.id,
                                            ),
                                        })
                                    }
                                />
                            </Box>
                        );
                    })}
                    {props.fixedHeaders ? null : (
                        <AddButton
                            disabled={disabled || value.headers.length >= 8}
                            label="Add header"
                            onAdd={() =>
                                props.onChange(
                                    {
                                        ...value,
                                        headers: [
                                            ...value.headers,
                                            { id: props.nextId, name: "", prefix: "", value: "" },
                                        ],
                                    },
                                    props.nextId + 1,
                                )
                            }
                        />
                    )}
                </>
            );
        case "key":
            return (
                <>
                    <SecretValueField
                        initialShown={props.initialShown}
                        autoComplete="off"
                        disabled={disabled}
                        error={error("privateKey")}
                        fullWidth
                        label="Private key"
                        multiline
                        onValueChange={(privateKey) => props.onChange({ ...value, privateKey })}
                        placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                        rows={5}
                        value={value.privateKey}
                    />
                    <SecretValueField
                        initialShown={props.initialShown}
                        autoComplete="new-password"
                        disabled={disabled}
                        fullWidth
                        hint="Only if the key has one."
                        label="Passphrase"
                        onSubmit={props.onSubmit}
                        onValueChange={(passphrase) => props.onChange({ ...value, passphrase })}
                        placeholder="Optional"
                        value={value.passphrase}
                    />
                </>
            );
        case "password":
            return (
                <SecretValueField
                    initialShown={props.initialShown}
                    autoComplete="new-password"
                    disabled={disabled}
                    error={error("password")}
                    fullWidth
                    label="Password"
                    onSubmit={props.onSubmit}
                    onValueChange={(password) => props.onChange({ ...value, password })}
                    placeholder="Enter password"
                    value={value.password}
                />
            );
        case "token":
            return (
                <SecretValueField
                    initialShown={props.initialShown}
                    autoComplete="new-password"
                    disabled={disabled}
                    error={error("token")}
                    fullWidth
                    label="Token"
                    onSubmit={props.onSubmit}
                    onValueChange={(token) => props.onChange({ ...value, token })}
                    placeholder="Enter token"
                    value={value.token}
                />
            );
        case "variables":
            return (
                <DotEnvDrop
                    actions={
                        <AddButton
                            disabled={disabled || value.variables.length >= VARIABLES_MAX}
                            label="Add variable"
                            onAdd={() =>
                                props.onChange(
                                    {
                                        ...value,
                                        variables: [
                                            ...value.variables,
                                            { id: props.nextId, name: "", value: "" },
                                        ],
                                    },
                                    props.nextId + 1,
                                )
                            }
                        />
                    }
                    disabled={disabled}
                    onImport={(imported) => {
                        const next = variablesImport(value.variables, imported, props.nextId);
                        props.onChange({ ...value, variables: next.variables }, next.nextId);
                    }}
                >
                    {value.variables.map((variable) => {
                        const update = (change: Partial<typeof variable>) =>
                            props.onChange({
                                ...value,
                                variables: value.variables.map((item) =>
                                    item.id === variable.id ? { ...item, ...change } : item,
                                ),
                            });
                        return (
                            <Box className="happy-agent-cluster-secret-form__row" key={variable.id}>
                                <TextField
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`variable.${String(variable.id)}.name`)}
                                    fullWidth
                                    label="Variable name"
                                    onSubmit={props.onSubmit}
                                    onValueChange={(name) => update({ name })}
                                    placeholder="SENTRY_DSN"
                                    value={variable.name}
                                />
                                <SecretValueField
                                    initialShown={props.initialShown}
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`variable.${String(variable.id)}.value`)}
                                    fullWidth
                                    file={variable.file === true}
                                    label="Value"
                                    multiline
                                    onValueChange={(next) => update({ value: next })}
                                    placeholder={variable.file ? "Drop a file" : "Enter value"}
                                    rows={1}
                                    value={variable.value}
                                />
                                <RemoveButton
                                    disabled={disabled || value.variables.length === 1}
                                    label={`Remove ${variable.name || "variable"}`}
                                    onRemove={() =>
                                        props.onChange({
                                            ...value,
                                            variables: value.variables.filter(
                                                (item) => item.id !== variable.id,
                                            ),
                                        })
                                    }
                                />
                            </Box>
                        );
                    })}
                </DotEnvDrop>
            );
        case "otp":
            return (
                <SecretValueField
                    initialShown={props.initialShown}
                    autoComplete="off"
                    disabled={disabled}
                    error={error("key")}
                    fullWidth
                    hint={
                        happyAgentClusterTotpIsLink(value.key)
                            ? "A setup link. The site, account and code settings come from it."
                            : (props.keptHint ??
                              "The key the site shows when you can’t scan its QR code, or the otpauth:// link inside the code.")
                    }
                    label="Setup key or link"
                    onSubmit={props.onSubmit}
                    onValueChange={(key) => props.onChange({ ...value, key })}
                    placeholder="JBSW Y3DP EHPK 3PXP"
                    value={value.key}
                />
            );
    }
}

const VARIABLES_MAX = 256;

/**
 * The rows after a `.env` file fills them in: a variable already listed takes
 * the file's value, a new one is added, and a row left blank gives way.
 */
function variablesImport(
    variables: readonly HappyAgentClusterSecretVariableDraft[],
    imported: readonly DotEnvVariable[],
    nextId: number,
): { variables: HappyAgentClusterSecretVariableDraft[]; nextId: number } {
    const values = new Map(imported.map((variable) => [variable.name, variable.value]));
    const kept = variables
        .filter((variable) => variable.name !== "" || variable.value !== "")
        .map((variable) => {
            const value = values.get(variable.name);
            return value === undefined ? variable : { ...variable, value };
        });
    const listed = new Set(kept.map((variable) => variable.name));
    let id = nextId;
    const added = imported
        .filter((variable) => !listed.has(variable.name))
        .map((variable) => ({ id: id++, name: variable.name, value: variable.value }));
    return { variables: [...kept, ...added].slice(0, VARIABLES_MAX), nextId: id };
}

export interface HappyAgentClusterSecretEditDialogProps {
    readonly secret: HappyAgentClusterSecretRow;
    /** Opens with the value fields shown, for restored and fixture state. */
    readonly initialReplacing?: boolean;
    /** Opens on a suggested name or description instead of the secret's own, such as an agent's. */
    readonly initialName?: string;
    readonly initialDescription?: string;
    /**
     * What an agent proposed to change, laid over the stored secret: the form
     * opens on it and shows each change before and after.
     */
    readonly proposal?: HappyAgentClusterSecretProposal;
    /** Markdown an agent wrote for the top of the form: how to get the value. */
    readonly instructions?: string;
    readonly unavailable?: string;
    /** Now on the reader's clock, for an expiring secret's countdown. */
    readonly now?: number;
    /** Where a 2FA secret's codes come from; without it the form shows none. */
    readonly code?: HappyAgentClusterSecretCodeSource;
    onClose(): void;
    /** Saves what changed against `version`, the one the form stands on; rejects with the reason to show. */
    onSave(version: string, input: HappyAgentClusterSecretUpdateInput): Promise<void>;
    /** Asks to delete the secret at the version the form stands on; without it the form offers no delete. */
    onDeleteOpen?(version: string): void;
    /** Where the secret may move, and whether the reader may move it; absent offers no move. */
    readonly ownerMove?: HappyAgentClusterSecretOwnerMove;
    /** Asks to move the secret at the version the form stands on. */
    onOwnerMoveOpen?(version: string): void;
}

/** The owner a secret would move to, and why the reader can't move it when they can't. */
export interface HappyAgentClusterSecretOwnerMove {
    readonly owner: HappyAgentClusterSecretOwner;
    readonly unavailable?: string;
}

/** The button that moves a secret to `owner`. */
export const HAPPY_AGENT_CLUSTER_SECRET_MOVE_TEXT: Record<HappyAgentClusterSecretOwner, string> = {
    team: "Move to Team",
    me: "Move to Personal",
};

/**
 * One secret: what it is, what the reader may do with it, and, for a manager,
 * its name, description and a replacement value.
 */
export function HappyAgentClusterSecretEditDialog(props: HappyAgentClusterSecretEditDialogProps) {
    const secret = props.secret;
    const manage = secret.access.manage;
    const proposal = props.proposal;
    /* The metadata the form opened on: the agent's proposal, or the secret as stored. */
    const [opened] = useState(() => ({
        public: proposal?.public ?? happyAgentClusterSecretPublicOf(secret),
        uses: proposal?.uses ?? secret.uses,
    }));
    /* The form a secret is added in, opened on this one. */
    const [form, setForm] = useState<HappyAgentClusterSecretCreateDraft>(() => ({
        /* Who owns it and how long it lives are not changed here. */
        owner: secret.owner === "team" ? "team" : "me",
        lifetime: "never",
        name: proposal?.name ?? props.initialName ?? secret.name,
        description: proposal?.description ?? props.initialDescription ?? secret.description,
        shape: happyAgentClusterSecretShapeDraftOf(opened.public, opened.uses, 1),
        value: happyAgentClusterSecretValueDraftFor(opened.public),
        nextId: 1_000,
    }));
    /*
     * What the fields the form has no input for are laid over: the agent's
     * proposal, until the person keeps the stored value.
     */
    const [keptBase, setKeptBase] = useState(opened.public);
    /* The person chose to type the value again; a change that moves it asks for it anyway. */
    const [replacing, setReplacing] = useState(props.initialReplacing ?? false);
    const [attempted, setAttempted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    /*
     * The secret as the form was opened. Saving and deleting send its version,
     * so a change someone made meanwhile is refused instead of overwritten.
     * After a refusal the form stands on the secret as it is shown then.
     */
    const [base, setBase] = useState(secret);
    const [rebase, setRebase] = useState(false);
    if (rebase) {
        setRebase(false);
        setBase(secret);
    }
    const changedMeanwhile = !rebase && base.version !== secret.version;
    const stored = happyAgentClusterSecretPublicOf(base);
    /*
     * A 2FA secret's key field is always there: left empty it keeps the
     * stored seed, unless a change to how codes are made needs it again.
     */
    const totp = secret.type === "totp";
    /* What saving `draft` would leave, and whether its value is typed again. */
    const nextOf = (draft: HappyAgentClusterSecretCreateDraft) => {
        const keyTyped = draft.value.kind === "otp" && draft.value.key.trim() !== "";
        const kept = happyAgentClusterSecretPublicFrom(
            draft.shape,
            replacing || totp ? draft.value : undefined,
            keptBase,
        );
        const typing =
            (totp ? keyTyped : replacing) ||
            happyAgentClusterSecretNeedsValue(stored, kept) !== undefined;
        const next = typing
            ? happyAgentClusterSecretPublicFrom(draft.shape, draft.value, keptBase)
            : kept;
        return {
            typing,
            public: next,
            uses: happyAgentClusterSecretUsesFrom(opened.uses, draft.shape),
            needsValue: happyAgentClusterSecretNeedsValue(stored, next),
        };
    };
    const next = nextOf(form);
    const publicChanged = !happyAgentClusterSecretPublicSame(stored, next.public);
    const usesChanged = [...base.uses].sort().join() !== [...next.uses].sort().join();
    /*
     * The form as the diffs show it. It follows the fields once typing pauses,
     * as a search box does, so a diff is redrawn when the person is likely
     * done rather than on every key. A diff sits under its field, so only what
     * is below the field being typed in moves.
     */
    const [shown, setShown] = useState(form);
    const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
    const edit = (draft: HappyAgentClusterSecretCreateDraft) => {
        setForm(draft);
        setError(undefined);
        clearTimeout(settle.current);
        settle.current = setTimeout(() => setShown(draft), DIFF_SETTLE_MS);
    };
    const shownNext = nextOf(shown);
    const shownChanges = happyAgentClusterSecretChanges(
        { name: base.name, description: base.description, public: stored, uses: base.uses },
        {
            name: shown.name.trim(),
            description: shown.description.trim(),
            public: shownNext.public,
            uses: shownNext.uses,
        },
    );
    const changeOf = (label: string) => shownChanges.find((change) => change.label === label);
    /*
     * Opened on an agent's proposal, the form starts with its first change in
     * the middle of the view when it would be below the fold. Once, in the
     * first frame, after the modal has its size; the timers stop with the form.
     */
    const scrolled = useRef(false);
    const [formRef] = useState(() => (element: HTMLDivElement | null) => {
        if (element === null) return undefined;
        const frame = requestAnimationFrame(() => {
            if (scrolled.current) return;
            scrolled.current = true;
            firstChangeCenter(element);
        });
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(settle.current);
        };
    });
    const errors = new Map(happyAgentClusterSecretCreateErrors(form));
    /* A kept value is not typed, so it has nothing to fix. */
    if (!next.typing)
        for (const key of happyAgentClusterSecretValueErrors(form.value).keys()) errors.delete(key);
    const close = () => {
        if (!saving) props.onClose();
    };
    const save = () => {
        if (saving) return;
        setAttempted(true);
        if (errors.size > 0 || props.unavailable !== undefined) return;
        const name = form.name.trim();
        const description = form.description.trim();
        const input: HappyAgentClusterSecretUpdateInput = {
            ...(name === base.name ? {} : { name }),
            ...(description === base.description ? {} : { description }),
            ...(publicChanged ? { public: next.public.public } : {}),
            ...(usesChanged ? { uses: next.uses } : {}),
            ...(next.typing
                ? { material: happyAgentClusterSecretMaterial(form.value) }
                : totp && publicChanged
                  ? /* New settings over the stored seed. */
                    { material: { seed: null } }
                  : {}),
        };
        if (Object.keys(input).length === 0) {
            props.onClose();
            return;
        }
        setSaving(true);
        setError(undefined);
        void Promise.resolve()
            .then(() => props.onSave(base.version, input))
            .then(
                () => {
                    setReplacing(false);
                    props.onClose();
                },
                (reason: unknown) => {
                    setSaving(false);
                    setError(messageOf(reason));
                    setRebase(true);
                },
            );
    };
    const disabled = saving || props.unavailable !== undefined;
    /* A tunnel route's targets belong to its tunnel. */
    const routed = secret.type === "endpoint" && secret.public.via !== undefined;
    const text = HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[secret.type];
    return (
        <ModalOverlay onDismiss={next.typing ? undefined : close}>
            <Modal
                footer={
                    manage ? (
                        <>
                            <Button disabled={saving} onClick={props.onClose} variant="ghost">
                                Cancel
                            </Button>
                            <Button
                                disabled={props.unavailable !== undefined}
                                loading={saving}
                                onClick={save}
                            >
                                Save
                            </Button>
                        </>
                    ) : (
                        <Button onClick={props.onClose} variant="ghost">
                            Done
                        </Button>
                    )
                }
                icon={text.icon}
                onClose={saving ? undefined : props.onClose}
                size="large"
                title={secret.name}
            >
                <div
                    className="happy-box happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-edit"
                    ref={formRef}
                >
                    <SecretInstructions instructions={props.instructions} />
                    {props.unavailable ? (
                        <Banner tone="neutral" title="Happy Cloud unavailable">
                            {props.unavailable}
                        </Banner>
                    ) : null}
                    {error ? (
                        <Banner tone="danger" title="Not saved">
                            {error}
                        </Banner>
                    ) : changedMeanwhile && manage ? (
                        <Banner tone="neutral" title="Changed since you opened it">
                            Someone changed this secret. Saving shows you their change first.
                        </Banner>
                    ) : null}
                    <Box
                        className="happy-agent-cluster-secret-facts"
                        data-happy-desktop-ui="happy-agent-cluster-secret-facts"
                    >
                        {secretFacts(secret, props.now, manage).map(([label, fact]) => (
                            <Box className="happy-agent-cluster-secret-facts__row" key={label}>
                                <span className="happy-agent-cluster-secret-facts__label">
                                    {label}
                                </span>
                                <span className="happy-agent-cluster-secret-facts__value">
                                    {fact}
                                </span>
                            </Box>
                        ))}
                    </Box>
                    {secret.type === "totp" && secret.access.use && props.code ? (
                        <HappyAgentClusterSecretCodePanel
                            digits={secret.public.digits}
                            source={props.code}
                        />
                    ) : null}
                    {secret.policy ? (
                        <HappyAgentPolicySection
                            names={secret.policy.names}
                            policies={secret.policy.policies}
                        />
                    ) : null}
                    {manage ? (
                        <>
                            <TextField
                                disabled={disabled}
                                error={attempted ? errors.get("name") : undefined}
                                fullWidth
                                label="Name"
                                labelAside={<Modified change={changeOf("Name")} />}
                                onSubmit={save}
                                onValueChange={(name) => edit({ ...form, name })}
                                value={form.name}
                            />
                            <FieldChange change={changeOf("Name")} />
                            <TextField
                                disabled={disabled}
                                error={attempted ? errors.get("description") : undefined}
                                fullWidth
                                label="Description"
                                labelAside={<Modified change={changeOf("Description")} />}
                                onSubmit={save}
                                onValueChange={(description) => edit({ ...form, description })}
                                placeholder="Optional"
                                value={form.description}
                            />
                            <FieldChange change={changeOf("Description")} />
                            <ShapeFields
                                attempted={attempted}
                                change={changeOf}
                                disabled={disabled}
                                draft={form}
                                errors={errors}
                                fixedTargets={routed}
                                onChange={edit}
                                onSubmit={save}
                                valueSlot={
                                    /* An endpoint that adds no credential has no value. */
                                    stored.type === "endpoint" &&
                                    stored.public.algorithm.kind === "none" ? null : totp ? (
                                        <ValueFields
                                            attempted={attempted}
                                            disabled={disabled}
                                            errors={errors}
                                            keptHint={
                                                next.needsValue === undefined
                                                    ? "Leave it empty to keep the current key. The key is never shown again."
                                                    : `Changing ${next.needsValue.toLowerCase()} needs the key again.`
                                            }
                                            nextId={form.nextId}
                                            onChange={(value) => edit({ ...form, value })}
                                            onSubmit={save}
                                            value={form.value}
                                        />
                                    ) : next.typing ? (
                                        <>
                                            <ValueFields
                                                attempted={attempted}
                                                disabled={disabled}
                                                errors={errors}
                                                nextId={form.nextId}
                                                onChange={(value, nextId) =>
                                                    edit({
                                                        ...form,
                                                        value,
                                                        nextId: nextId ?? form.nextId,
                                                    })
                                                }
                                                onSubmit={save}
                                                value={form.value}
                                            />
                                            {/* A value going somewhere new can't be kept. */}
                                            {next.needsValue === undefined ? (
                                                <Box className="happy-agent-cluster-secret-form__add">
                                                    <Button
                                                        disabled={saving}
                                                        onClick={() => {
                                                            /* The stored value, as it is stored: nothing typed is kept. */
                                                            setKeptBase(stored);
                                                            setReplacing(false);
                                                            edit({
                                                                ...form,
                                                                value: happyAgentClusterSecretValueDraftFor(
                                                                    stored,
                                                                ),
                                                            });
                                                        }}
                                                        size="small"
                                                        variant="ghost"
                                                    >
                                                        Keep the current value
                                                    </Button>
                                                </Box>
                                            ) : null}
                                        </>
                                    ) : (
                                        <Box
                                            className="happy-agent-cluster-secret-form__value"
                                            data-happy-desktop-ui="happy-agent-cluster-secret-value-kept"
                                        >
                                            <Button
                                                disabled={disabled}
                                                onClick={() => setReplacing(true)}
                                                size="small"
                                                variant="secondary"
                                            >
                                                Replace value
                                            </Button>
                                            <span className="happy-agent-cluster-secret-form__hint">
                                                {keptNames(next.public)}
                                            </span>
                                        </Box>
                                    )
                                }
                            />
                        </>
                    ) : null}
                    {props.ownerMove && props.onOwnerMoveOpen ? (
                        <Box
                            className="happy-agent-cluster-secret-form__danger"
                            data-happy-desktop-ui="happy-agent-cluster-secret-move"
                        >
                            <Box className="happy-agent-cluster-secret-form__danger-text">
                                <span className="happy-agent-cluster-secret-form__label">
                                    {secret.owner === "me" ? "Personal secret" : "Team secret"}
                                </span>
                                <span className="happy-agent-cluster-secret-form__hint">
                                    {props.ownerMove.unavailable ??
                                        (props.ownerMove.owner === "team"
                                            ? "Share it with the whole team. Its values stay as they are; nothing is retyped."
                                            : "Make it yours alone. Its values stay; only your runs can use it.")}
                                </span>
                            </Box>
                            <Button
                                disabled={disabled || props.ownerMove.unavailable !== undefined}
                                icon={props.ownerMove.owner === "team" ? "users" : "lock"}
                                onClick={() => props.onOwnerMoveOpen?.(base.version)}
                                size="small"
                                variant="secondary"
                            >
                                {HAPPY_AGENT_CLUSTER_SECRET_MOVE_TEXT[props.ownerMove.owner]}…
                            </Button>
                        </Box>
                    ) : null}
                    {props.onDeleteOpen && secret.access.delete ? (
                        <Box className="happy-agent-cluster-secret-form__danger">
                            <Box className="happy-agent-cluster-secret-form__danger-text">
                                <span className="happy-agent-cluster-secret-form__label">
                                    Delete this secret
                                </span>
                                <span className="happy-agent-cluster-secret-form__hint">
                                    {secret.scope === "agent"
                                        ? "The agent and every subagent it shared it with lose it."
                                        : "Every agent it was given to loses it."}
                                </span>
                            </Box>
                            <Button
                                disabled={disabled}
                                onClick={() => props.onDeleteOpen?.(base.version)}
                                size="small"
                                variant="danger"
                            >
                                Delete…
                            </Button>
                        </Box>
                    ) : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** How long typing pauses before the diffs follow it, as a search box waits. */
const DIFF_SETTLE_MS = 300;

/** Scrolls the form's first change to the middle of its view, unless it is already in view. */
function firstChangeCenter(form: HTMLElement) {
    const change = form.querySelector(
        '[data-happy-desktop-ui="happy-agent-cluster-secret-change"]',
    );
    const view = form.closest("[data-scrollbar-viewport]");
    if (change === null || view === null) return;
    const box = change.getBoundingClientRect();
    const port = view.getBoundingClientRect();
    if (box.top >= port.top && box.bottom <= port.bottom) return;
    view.scrollTop += box.top + box.height / 2 - (port.top + port.height / 2);
}

/** The read-only facts of a secret, as label and text pairs. */
/** What a manager sees as facts rather than fields: who and what, never the form's fields. */
const CONTEXT_FACTS: ReadonlySet<string> = new Set([
    "Type",
    "Owner",
    "Visible to",
    "Shared with",
    "Agents",
    "Not shown",
    "Expires",
    "Tunnel",
    "Fingerprint",
    "Issuer",
    "Account",
    "You can",
]);

function secretFacts(
    secret: HappyAgentClusterSecretRow,
    now: number | undefined,
    /** A manager edits the rest in the form below. */
    manage: boolean,
): readonly (readonly [string, string])[] {
    const facts = allFacts(secret, now);
    if (!manage) return facts;
    const method = secret.type === "git_credential" ? secret.public.method : undefined;
    return [
        ...facts.filter(([label]) => CONTEXT_FACTS.has(label) && label !== "You can"),
        ...(method?.kind === "ssh_key"
            ? [["Fingerprint", method.fingerprint] as const satisfies readonly [string, string]]
            : []),
        ...facts.filter(([label]) => label === "You can"),
    ];
}

/** The names a kept value stands for, shown beside its Replace button. */
function keptNames(next: HappyAgentClusterSecretPublicDraft): string {
    if (next.type === "environment") return next.public.variables.join(", ");
    if (next.type === "endpoint")
        return endpointHeaders(next.public.algorithm)
            .map((header) => header.name)
            .join(", ");
    return "";
}

function allFacts(
    secret: HappyAgentClusterSecretRow,
    now: number | undefined,
): readonly (readonly [string, string])[] {
    const facts: [string, string][] = [
        ["Type", HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[secret.type].label],
        ["Owner", happyAgentClusterSecretOwnerText(secret)],
        ["Visible to", visibleText(secret)],
        ...reachFacts(secret),
    ];
    if (secret.expiresAt !== undefined && now !== undefined)
        facts.push(["Expires", happyAgentClusterSecretExpiryText(secret.expiresAt, now)]);
    if (!secret.access.manage && secret.description)
        facts.push(["Description", secret.description]);
    switch (secret.type) {
        case "endpoint":
            facts.push(
                [
                    "Targets",
                    secret.public.targets
                        .map((target) =>
                            [
                                target.host,
                                target.ports?.length ? `:${target.ports.join(", :")}` : "",
                                target.pathPrefixes?.length === 1
                                    ? target.pathPrefixes[0]
                                    : target.pathPrefixes?.length
                                      ? ` ${target.pathPrefixes.join(", ")}`
                                      : "",
                                target.methods?.length ? ` (${target.methods.join(", ")})` : "",
                            ].join(""),
                        )
                        .join("; "),
                ],
                [
                    "Headers",
                    secret.public.algorithm.kind === "none"
                        ? "None; requests are sent as they are"
                        : secret.public.algorithm.headers
                              .map((header) =>
                                  header.prefix
                                      ? `${header.name} (${header.prefix.trim()} …)`
                                      : header.name,
                              )
                              .join(", "),
                ],
            );
            if (secret.public.via) {
                const upstream = secret.public.via.tunnel.upstream;
                facts.push([
                    "Tunnel",
                    `To ${upstream.scheme}://${upstream.host}:${String(upstream.port)}, in Settings › Tunnels`,
                ]);
            }
            break;
        case "ssh_key":
            facts.push(
                ["Hosts", secret.public.hosts.join(", ")],
                ["Fingerprint", secret.public.fingerprint],
            );
            break;
        case "git_credential": {
            const method = secret.public.method;
            facts.push(
                [
                    "Server",
                    secret.public.port === undefined
                        ? secret.public.server
                        : `${secret.public.server}:${String(secret.public.port)}`,
                ],
                [
                    "Method",
                    method.kind === "ssh_key"
                        ? `SSH key ${method.fingerprint}`
                        : method.kind === "password"
                          ? `Password for ${method.username}`
                          : method.username
                            ? `Token for ${method.username}`
                            : "Bearer token",
                ],
                [
                    "Repositories",
                    secret.public.repos?.length
                        ? secret.public.repos.join(", ")
                        : "Every repository",
                ],
                [
                    "Operations",
                    secret.public.operations
                        .map((operation) => GIT_OPERATION_TEXT[operation])
                        .join(", "),
                ],
            );
            break;
        }
        case "environment":
            facts.push(["Variables", secret.public.variables.join(", ")]);
            break;
        case "totp":
            if (secret.public.issuer) facts.push(["Issuer", secret.public.issuer]);
            if (secret.public.account) facts.push(["Account", secret.public.account]);
            facts.push(["Codes", happyAgentClusterTotpSettingsText(secret.public)]);
            break;
    }
    facts.push(
        ["Used by", secret.uses.map((use) => HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT[use]).join(", ")],
        ["You can", accessText(secret.access)],
    );
    return facts;
}

function visibleText(secret: HappyAgentClusterSecretRow): string {
    if (secret.scope === "agent") return "The owning agent and the subagents it shares it with";
    return secret.owner === "me" ? "Only you" : "Everyone in the cluster, by each role’s rule";
}

/**
 * Everyone a secret is given to, in full: an agent secret's subagents, or a
 * global secret's agent grants.
 */
function reachFacts(secret: HappyAgentClusterSecretRow): [string, string][] {
    const { reach } = secret;
    const names = (via: "grant" | "share") =>
        reach.agents.filter((agent) => agent.via === via).map(agentName);
    if (secret.scope === "agent") {
        const shared = names("share");
        return [["Shared with", shared.length > 0 ? shared.join(", ") : "No subagents"]];
    }
    const granted = names("grant");
    return [
        ["Agents", granted.length > 0 ? granted.join(", ") : "None yet"],
        ...(reach.hidden > 0
            ? [
                  [
                      "Not shown",
                      `${String(reach.hidden)} ${reach.hidden === 1 ? "grant" : "grants"} in Surfaces you can’t see`,
                  ] as [string, string],
              ]
            : []),
    ];
}

export function accessText(access: HappyAgentClusterSecretRow["access"]): string {
    const can = [
        access.use ? "use it in your runs" : undefined,
        access.manage ? "change and delete it" : access.delete ? "delete it" : undefined,
        access.attach ? "give it to agents" : undefined,
    ].filter((item) => item !== undefined);
    if (can.length === 0) return "See it, but not use it";
    const text = can.length === 1 ? can[0]! : `${can.slice(0, -1).join(", ")} and ${can.at(-1)!}`;
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface HappyAgentClusterSecretDeleteDialogProps {
    readonly name: string;
    /** An agent's own secret, which only that agent and its subagents lose. */
    readonly agent?: boolean;
    onClose(): void;
    /** Deletes it; rejects with the reason to show. */
    onDelete(): Promise<void>;
}

/** Confirms deleting a secret and says who loses it. */
export function HappyAgentClusterSecretDeleteDialog(
    props: HappyAgentClusterSecretDeleteDialogProps,
) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const submit = () => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onDelete().then(
            () => props.onClose(),
            (reason: unknown) => {
                setBusy(false);
                setError(messageOf(reason));
            },
        );
    };
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={busy} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            Delete secret
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={`Delete ${props.name}?`}
                tone="danger"
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-delete"
                >
                    <p className="happy-agent-cluster-secret-form__hint">
                        {props.agent
                            ? "The agent and every subagent it shared it with lose it at once. This can’t be undone."
                            : "Every agent it was given to loses it at once. This can’t be undone."}
                    </p>
                    {error ? (
                        <Banner tone="danger" title="Not deleted">
                            {error}
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentClusterSecretMoveDialogProps {
    readonly name: string;
    /** The owner it moves to. */
    readonly owner: HappyAgentClusterSecretOwner;
    /** Said first, such as the agent that asked for the move. */
    readonly intro?: string;
    onClose(): void;
    /** Moves it; rejects with the server's reason to show. */
    onMove(): Promise<void>;
}

/** Confirms moving a secret to the team or making it personal; its values stay. */
export function HappyAgentClusterSecretMoveDialog(props: HappyAgentClusterSecretMoveDialogProps) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const submit = () => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void Promise.resolve()
            .then(() => props.onMove())
            .then(
                () => props.onClose(),
                (reason: unknown) => {
                    setBusy(false);
                    setError(messageOf(reason));
                },
            );
    };
    const toTeam = props.owner === "team";
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={busy} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button loading={busy} onClick={submit}>
                            {HAPPY_AGENT_CLUSTER_SECRET_MOVE_TEXT[props.owner]}
                        </Button>
                    </>
                }
                icon={toTeam ? "users" : "lock"}
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={toTeam ? "Move to Team?" : "Make it personal?"}
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-move-confirm"
                >
                    {error ? (
                        <Banner tone="danger" title="Not moved">
                            {error}
                        </Banner>
                    ) : null}
                    {props.intro ? (
                        <p className="happy-agent-cluster-secret-form__hint">{props.intro}</p>
                    ) : null}
                    <span className="happy-agent-cluster-secret-form__label">{props.name}</span>
                    <p className="happy-agent-cluster-secret-form__hint">
                        {toTeam
                            ? "Everyone on the team can use it, and every member’s runs get it. Its values stay as they are, and agents it was given to keep it."
                            : "Only you can see it, and only runs you start get it. Its values stay as they are, and agents it was given to keep it."}
                    </p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
