import { t } from "happy-desktop-i18n";
import { useRef, useState, type ReactNode } from "react";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { DotEnvDrop } from "../../DotEnvDrop";
import type { DotEnvVariable } from "../../dotEnv";
import { Icon } from "../../Icon";
import { MarkdownDiff } from "../../MarkdownDiff";
import { markdownDiffCompute } from "../../markdownDiffModel";
import { renderMessageMarkdown } from "../../MessageMarkdown";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ModalSections, type ModalSection } from "../../ModalSections";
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
    HAPPY_AGENT_CLUSTER_OIDC_AUDIENCES,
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
    type HappyAgentClusterOidcAlgorithm,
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
    HappyAgentClusterSecretAgentsPanel,
    type HappyAgentClusterSecretAgentsSource,
} from "./HappyAgentClusterSecretAgentsPanel";
import { HappyAgentClusterOidcTrustPanel } from "./HappyAgentClusterOidcTrustPanel";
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

function ownerText(owner: HappyAgentClusterSecretOwner): string {
    const words = t().settingsAccess.clusterSecrets;
    return owner === "team" ? words.team : words.personal;
}

function ownerHint(owner: HappyAgentClusterSecretOwner): string {
    const words = t().settingsAccess.secretForm;
    return owner === "team" ? words.ownerHintTeam : words.ownerHintMe;
}

/** Why the reader's role can't pick an owner, said beside the switch. */
function ownerRefused(owner: HappyAgentClusterSecretOwner): string {
    const words = t().settingsAccess.clusterSecrets;
    return owner === "team" ? words.moveNoTeam : words.moveNoPersonal;
}

/**
 * Example values the fields show while empty: host names, user names and keys,
 * the same in every language.
 */
const EXAMPLES = {
    host: "api.stripe.com",
    sshHosts: "bastion.acme.dev, *.prod.acme.dev",
    gitServer: "gitlab.com",
    tokenUsername: "oauth2",
    passwordUsername: "deploy",
    repos: "acme/infra/*",
    knownHosts: "git.acme.dev ssh-ed25519 AAAA…",
    header: "Authorization",
    privateKey: "-----BEGIN OPENSSH PRIVATE KEY-----",
    variable: "SENTRY_DSN",
    totpKey: "JBSW Y3DP EHPK 3PXP",
    audience: "sts.amazonaws.com",
    oidcVariable: "OIDC_TOKEN",
} as const;

function messageOf(reason: unknown): string {
    return reason instanceof Error ? reason.message : String(reason);
}

export interface HappyAgentClusterSecretCreateDialogProps {
    /** The server forces owner access and does not grant this secret to the origin agent. */
    readonly ownersOnly?: boolean;
    /** The owners the reader's role may create for; the first is chosen first. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    /** Offers the OIDC identity type, which only some servers keep. */
    readonly oidc?: boolean;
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
    const words = t().settingsAccess.secretForm;
    const disabled = submitting || props.unavailable !== undefined;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    draft === undefined ? (
                        <>
                            <Button onClick={props.onClose} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                disabled={props.unavailable !== undefined}
                                onClick={() =>
                                    change(happyAgentClusterSecretDraftCreate(type, ownerFor(type)))
                                }
                            >
                                {t().common.action.continue}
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
                                {t().common.action.back}
                            </Button>
                            <Button
                                disabled={props.unavailable !== undefined}
                                loading={submitting}
                                onClick={submit}
                            >
                                {t().settingsAccess.secretCreate.create}
                            </Button>
                        </>
                    )
                }
                icon={draft ? HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[draft.shape.type].icon : "lock"}
                onClose={submitting ? undefined : props.onClose}
                size="large"
                title={
                    draft
                        ? words.newTitle({ type: draft.shape.type })
                        : t().settingsAccess.secrets.newSecret
                }
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-create"
                >
                    <SecretInstructions instructions={props.instructions} />
                    {props.unavailable ? (
                        <Banner
                            tone="neutral"
                            title={t().settingsAccess.secretForm.cloudUnavailable}
                        >
                            {props.unavailable}
                        </Banner>
                    ) : null}
                    {draft === undefined ? (
                        <Box
                            aria-label={t().settingsAccess.secretField.type}
                            className="happy-agent-cluster-secret-types"
                            role="radiogroup"
                        >
                            {HAPPY_AGENT_CLUSTER_SECRET_TYPES.filter(
                                (candidate) => candidate !== "oidc" || props.oidc === true,
                            ).map((candidate) => (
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
                                <Banner tone="danger" title={words.notCreated}>
                                    {error}
                                </Banner>
                            ) : null}
                            {props.temporary ? (
                                <Banner
                                    icon="clock"
                                    tone="info"
                                    title={words.keptFor({
                                        duration: happyAgentClusterSecretLifetimeText(
                                            props.temporary.expiresIn,
                                        ),
                                    })}
                                >
                                    {words.temporaryBody}
                                </Banner>
                            ) : props.ownersOnly ? (
                                <span className="happy-agent-cluster-secret-form__hint">
                                    {words.ownersOnly}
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
                                label={t().common.word.name}
                                onSubmit={submit}
                                onValueChange={(name) => change({ ...draft, name })}
                                placeholder={words.namePlaceholder({ type: draft.shape.type })}
                                value={draft.name}
                            />
                            <TextField
                                disabled={disabled}
                                error={attempted ? errors.get("description") : undefined}
                                fullWidth
                                label={t().common.word.description}
                                onSubmit={submit}
                                onValueChange={(description) => change({ ...draft, description })}
                                placeholder={
                                    draft.shape.type === "totp"
                                        ? words.totpDescriptionPlaceholder
                                        : t().common.state.optional
                                }
                                value={draft.description}
                            />
                            {props.temporary ? null : (
                                <Select
                                    disabled={disabled}
                                    hint={
                                        draft.lifetime === "never"
                                            ? words.keptUntilDeleted
                                            : words.deletedWhenUp
                                    }
                                    label={words.expires}
                                    onValueChange={(value) =>
                                        change({ ...draft, lifetime: lifetimeOf(value) })
                                    }
                                    options={HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES.map(
                                        (lifetime) => ({
                                            value: lifetime.value,
                                            label:
                                                lifetime.milliseconds === undefined
                                                    ? words.never
                                                    : words.after({
                                                          duration:
                                                              happyAgentClusterSecretLifetimeText(
                                                                  lifetime.milliseconds / 1_000,
                                                              ),
                                                      }),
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
                                {draft.shape.type === "oidc"
                                    ? words.oidcNoValue
                                    : words.valuesHidden}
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
    const words = t().settingsAccess.secretForm;
    const refused = OWNER_CHOICES.find((owner) => !props.owners.includes(owner));
    return (
        <Box
            className="happy-agent-cluster-secret-form__field"
            data-happy-desktop-ui="happy-agent-cluster-secret-owner"
        >
            <span className="happy-agent-cluster-secret-form__label">{words.owner}</span>
            <SegmentedControl
                aria-label={words.owner}
                disabled={props.disabled}
                onChange={(value) =>
                    props.onChange({ ...draft, owner: value === "me" ? "me" : "team" })
                }
                segments={OWNER_CHOICES.map((value) => ({
                    value,
                    label: ownerText(value),
                    icon: value === "team" ? "users" : "lock",
                    ...(props.owners.includes(value)
                        ? {}
                        : { disabled: true, title: ownerRefused(value) }),
                }))}
                size="small"
                value={draft.owner}
            />
            <span className="happy-agent-cluster-secret-form__hint">{ownerHint(draft.owner)}</span>
            {refused ? (
                <span
                    className="happy-agent-cluster-secret-form__hint"
                    data-happy-desktop-ui="happy-agent-cluster-secret-owner-refused"
                >
                    {ownerRefused(refused)}
                </span>
            ) : null}
        </Box>
    );
}

const OWNER_CHOICES: readonly HappyAgentClusterSecretOwner[] = ["team", "me"];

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
    const words = t().settingsAccess.secretForm;
    const field = t().settingsAccess.secretField;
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
                            {field.targets}
                            {aside(field.targets)}
                        </legend>
                        <p>{words.targetsNote}</p>
                        {shape.targets.map((target) => (
                            <Box className="happy-agent-cluster-secret-form__row" key={target.id}>
                                <TextField
                                    autoComplete="off"
                                    disabled={fixedTargets}
                                    error={error(`target.${String(target.id)}.host`)}
                                    fullWidth
                                    label={words.host}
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
                                    placeholder={EXAMPLES.host}
                                    value={target.host}
                                />
                                <TextField
                                    autoComplete="off"
                                    disabled={fixedTargets}
                                    error={error(`target.${String(target.id)}.path`)}
                                    fullWidth
                                    label={words.path}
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
                                    placeholder={words.pathAny}
                                    value={target.path}
                                />
                                <RemoveButton
                                    disabled={fixedTargets || shape.targets.length === 1}
                                    label={words.remove({
                                        name: target.host || words.targetFallback,
                                    })}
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
                            label={words.addHost}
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
                        {diff(field.targets)}
                    </fieldset>
                    {valueFields === null ? null : (
                        <fieldset className="happy-agent-cluster-secret-form__group">
                            <legend>
                                {field.headers}
                                {aside(field.headers)}
                            </legend>
                            <p>{words.headersNote}</p>
                            {valueFields}
                            {diff(field.headers)}
                        </fieldset>
                    )}
                    <UsesField
                        change={props.change?.(field.usedBy)}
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
                        hint={words.hostsHint}
                        label={field.hosts}
                        labelAside={aside(field.hosts)}
                        onSubmit={props.onSubmit}
                        onValueChange={(hosts) =>
                            props.onChange({ ...draft, shape: { ...shape, hosts } })
                        }
                        placeholder={EXAMPLES.sshHosts}
                        value={shape.hosts}
                    />
                    {diff(field.hosts)}
                    {valueFields}
                    <KnownHostsField
                        change={props.change?.(field.knownHosts)}
                        disabled={disabled}
                        onChange={(knownHosts) =>
                            props.onChange({ ...draft, shape: { ...shape, knownHosts } })
                        }
                        value={shape.knownHosts}
                    />
                    {diff(field.knownHosts)}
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
                        hint={words.serverHint}
                        label={field.server}
                        labelAside={aside(field.server)}
                        onSubmit={props.onSubmit}
                        onValueChange={(server) =>
                            props.onChange({ ...draft, shape: { ...shape, server } })
                        }
                        placeholder={EXAMPLES.gitServer}
                        value={shape.server}
                    />
                    {diff(field.server)}
                    <Box className="happy-agent-cluster-secret-form__field">
                        <span className="happy-agent-cluster-secret-form__label">
                            {field.method}
                            {aside(field.method)}
                        </span>
                        <SegmentedControl
                            aria-label={field.method}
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
                                { value: "token", label: words.token },
                                { value: "password", label: words.password },
                                { value: "ssh_key", label: t().settingsAccess.secretType.sshKey },
                            ]}
                            size="small"
                            value={shape.method}
                        />
                    </Box>
                    {diff(field.method)}
                    {shape.method === "ssh_key" ? null : (
                        <TextField
                            autoComplete="off"
                            disabled={disabled}
                            error={error("username")}
                            fullWidth
                            hint={shape.method === "token" ? words.usernameTokenHint : undefined}
                            label={field.username}
                            labelAside={aside(field.username)}
                            onSubmit={props.onSubmit}
                            onValueChange={(username) =>
                                props.onChange({ ...draft, shape: { ...shape, username } })
                            }
                            placeholder={
                                shape.method === "token"
                                    ? EXAMPLES.tokenUsername
                                    : EXAMPLES.passwordUsername
                            }
                            value={shape.username}
                        />
                    )}
                    {diff(field.username)}
                    {valueFields}
                    {shape.method === "ssh_key" ? (
                        <KnownHostsField
                            change={props.change?.(field.knownHosts)}
                            disabled={disabled}
                            onChange={(knownHosts) =>
                                props.onChange({ ...draft, shape: { ...shape, knownHosts } })
                            }
                            value={shape.knownHosts}
                        />
                    ) : null}
                    {diff(field.knownHosts)}
                    <TextField
                        autoComplete="off"
                        disabled={disabled}
                        fullWidth
                        hint={words.reposHint}
                        label={field.repositories}
                        labelAside={aside(field.repositories)}
                        onSubmit={props.onSubmit}
                        onValueChange={(repos) =>
                            props.onChange({ ...draft, shape: { ...shape, repos } })
                        }
                        placeholder={EXAMPLES.repos}
                        value={shape.repos}
                    />
                    {diff(field.repositories)}
                    <fieldset className="happy-agent-cluster-secret-form__group">
                        <legend>
                            {field.operations}
                            {aside(field.operations)}
                        </legend>
                        <Box className="happy-agent-cluster-secret-form__checks">
                            {GIT_OPERATIONS.map((operation) => (
                                <Checkbox
                                    checked={shape.operations.includes(operation)}
                                    disabled={disabled}
                                    key={operation}
                                    label={operation === "read" ? words.read : words.write}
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
                        {diff(field.operations)}
                    </fieldset>
                </>
            );
        case "environment":
            return (
                <>
                    <fieldset className="happy-agent-cluster-secret-form__group">
                        <legend>
                            {field.variables}
                            {aside(field.variables)}
                        </legend>
                        <p>{words.variablesNote}</p>
                        {valueFields}
                        {diff(field.variables)}
                    </fieldset>
                    <UsesField
                        change={props.change?.(field.usedBy)}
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
                        <legend>{words.advanced}</legend>
                        <p>{linked ? words.advancedLinked : words.advancedNote}</p>
                        <Box className="happy-agent-cluster-secret-form__settings">
                            <Select
                                disabled={disabled || linked}
                                fullWidth
                                label={field.algorithm}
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
                                label={field.digits}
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
                                label={words.secondsPerCode}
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
                        {diff(field.algorithm)}
                        {diff(field.digits)}
                        {diff(field.period)}
                    </fieldset>
                </>
            );
        }
        case "oidc":
            return (
                <>
                    <Box className="happy-agent-cluster-secret-form__field happy-agent-cluster-secret-form__field--wide">
                        <TextField
                            autoComplete="off"
                            disabled={disabled}
                            error={error("audience")}
                            fullWidth
                            hint={words.audienceHint}
                            label={field.audience}
                            labelAside={aside(field.audience)}
                            onSubmit={props.onSubmit}
                            onValueChange={(audience) =>
                                props.onChange({ ...draft, shape: { ...shape, audience } })
                            }
                            placeholder={EXAMPLES.audience}
                            value={shape.audience}
                        />
                        <Box className="happy-agent-cluster-secret-form__checks">
                            {HAPPY_AGENT_CLUSTER_OIDC_AUDIENCES.map(({ name, audience }) => (
                                <Button
                                    aria-pressed={shape.audience.trim() === audience}
                                    disabled={disabled}
                                    key={name}
                                    onClick={() =>
                                        props.onChange({ ...draft, shape: { ...shape, audience } })
                                    }
                                    size="small"
                                    title={audience}
                                    variant="secondary"
                                >
                                    {name}
                                </Button>
                            ))}
                        </Box>
                    </Box>
                    {diff(field.audience)}
                    <TextField
                        autoComplete="off"
                        disabled={disabled}
                        error={error("variable")}
                        fullWidth
                        hint={words.oidcVariableHint}
                        label={field.variable}
                        labelAside={aside(field.variable)}
                        onSubmit={props.onSubmit}
                        onValueChange={(variable) =>
                            props.onChange({ ...draft, shape: { ...shape, variable } })
                        }
                        placeholder={EXAMPLES.oidcVariable}
                        value={shape.variable}
                    />
                    {diff(field.variable)}
                    <OidcAdvanced initialOpen={shape.algorithm !== ""}>
                        <Select
                            disabled={disabled}
                            hint={words.algorithmHint}
                            label={field.algorithm}
                            onValueChange={(next) =>
                                props.onChange({
                                    ...draft,
                                    shape: {
                                        ...shape,
                                        algorithm:
                                            OIDC_ALGORITHMS.find(
                                                (candidate) => candidate === next,
                                            ) ?? "",
                                    },
                                })
                            }
                            options={[
                                { value: "", label: words.algorithmAutomatic },
                                ...OIDC_ALGORITHMS.map((algorithm) => ({
                                    value: algorithm,
                                    label: algorithm,
                                })),
                            ]}
                            size="small"
                            value={shape.algorithm}
                        />
                        {diff(field.algorithm)}
                    </OidcAdvanced>
                </>
            );
    }
}

/** The settings few identities need, shut until asked for or already chosen. */
function OidcAdvanced(props: { readonly initialOpen: boolean; readonly children: ReactNode }) {
    const [open, setOpen] = useState(props.initialOpen);
    return (
        <Box
            className="happy-agent-cluster-secret-form__group"
            data-happy-desktop-ui="happy-agent-cluster-secret-oidc-advanced"
        >
            <button
                aria-expanded={open}
                className="happy-agent-cluster-secret-form__more"
                onClick={() => setOpen(!open)}
                type="button"
            >
                <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />
                {t().settingsAccess.secretForm.advanced}
            </button>
            {open ? props.children : null}
        </Box>
    );
}

const OIDC_ALGORITHMS: readonly HappyAgentClusterOidcAlgorithm[] = ["ES256", "RS256"];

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
            hint={t().settingsAccess.secretForm.knownHostsHint}
            label={t().settingsAccess.secretField.knownHosts}
            labelAside={<Modified change={props.change} />}
            multiline
            onValueChange={props.onChange}
            placeholder={EXAMPLES.knownHosts}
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
            <Badge label={t().settingsAccess.secretForm.modified} variant="warning" />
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
                {t().settingsAccess.secretField.usedBy}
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
    const words = t().settingsAccess.secretForm;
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
                                hint={
                                    header.prefix
                                        ? words.sentAfter({ prefix: header.prefix })
                                        : undefined
                                }
                                key={header.id}
                                label={words.headerValue({ name: header.name })}
                                onSubmit={props.onSubmit}
                                onValueChange={(next) => update({ value: next })}
                                placeholder={words.enterNewValue}
                                value={header.value}
                            />
                        ) : (
                            <Box className="happy-agent-cluster-secret-form__row" key={header.id}>
                                <TextField
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.name`)}
                                    fullWidth
                                    label={words.header}
                                    onSubmit={props.onSubmit}
                                    onValueChange={(name) => update({ name })}
                                    placeholder={EXAMPLES.header}
                                    value={header.name}
                                />
                                <TextField
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.prefix`)}
                                    fullWidth
                                    label={words.prefix}
                                    onSubmit={props.onSubmit}
                                    onValueChange={(prefix) => update({ prefix })}
                                    placeholder={t().common.state.none}
                                    value={header.prefix}
                                />
                                <SecretValueField
                                    initialShown={props.initialShown}
                                    autoComplete="new-password"
                                    disabled={disabled}
                                    error={error(`header.${String(header.id)}.value`)}
                                    fullWidth
                                    label={words.value}
                                    onSubmit={props.onSubmit}
                                    onValueChange={(next) => update({ value: next })}
                                    placeholder={t().settingsAccess.secretCreate.enterValue}
                                    value={header.value}
                                />
                                <RemoveButton
                                    disabled={disabled || value.headers.length === 1}
                                    label={words.remove({
                                        name: header.name || words.headerFallback,
                                    })}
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
                            label={words.addHeader}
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
                        label={words.privateKey}
                        multiline
                        onValueChange={(privateKey) => props.onChange({ ...value, privateKey })}
                        placeholder={EXAMPLES.privateKey}
                        rows={5}
                        value={value.privateKey}
                    />
                    <SecretValueField
                        initialShown={props.initialShown}
                        autoComplete="new-password"
                        disabled={disabled}
                        fullWidth
                        hint={words.passphraseHint}
                        label={words.passphrase}
                        onSubmit={props.onSubmit}
                        onValueChange={(passphrase) => props.onChange({ ...value, passphrase })}
                        placeholder={t().common.state.optional}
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
                    label={words.password}
                    onSubmit={props.onSubmit}
                    onValueChange={(password) => props.onChange({ ...value, password })}
                    placeholder={words.enterPassword}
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
                    label={words.token}
                    onSubmit={props.onSubmit}
                    onValueChange={(token) => props.onChange({ ...value, token })}
                    placeholder={words.enterToken}
                    value={value.token}
                />
            );
        case "variables":
            return (
                <DotEnvDrop
                    actions={
                        <AddButton
                            disabled={disabled || value.variables.length >= VARIABLES_MAX}
                            label={t().settingsAccess.secretCreate.addVariable}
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
                                    label={t().settingsAccess.secretCreate.variableName}
                                    onSubmit={props.onSubmit}
                                    onValueChange={(name) => update({ name })}
                                    placeholder={EXAMPLES.variable}
                                    value={variable.name}
                                />
                                <SecretValueField
                                    initialShown={props.initialShown}
                                    autoComplete="off"
                                    disabled={disabled}
                                    error={error(`variable.${String(variable.id)}.value`)}
                                    fullWidth
                                    file={variable.file === true}
                                    label={words.value}
                                    multiline
                                    onValueChange={(next) => update({ value: next })}
                                    placeholder={
                                        variable.file
                                            ? t().settingsAccess.secretCreate.dropFile
                                            : t().settingsAccess.secretCreate.enterValue
                                    }
                                    rows={1}
                                    value={variable.value}
                                />
                                <RemoveButton
                                    disabled={disabled || value.variables.length === 1}
                                    label={words.remove({
                                        name: variable.name || words.variableFallback,
                                    })}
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
                            ? words.totpLinkHint
                            : (props.keptHint ?? words.totpKeyHint)
                    }
                    label={words.totpKey}
                    onSubmit={props.onSubmit}
                    onValueChange={(key) => props.onChange({ ...value, key })}
                    placeholder={EXAMPLES.totpKey}
                    value={value.key}
                />
            );
        case "none":
            return null;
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

/** The sections of a secret's dialog; `policies` only where one covers it. */
export type HappyAgentClusterSecretSectionId = "general" | "configuration" | "access" | "policies";

export interface HappyAgentClusterSecretEditDialogProps {
    /** The section it opens on; `general` when absent. */
    readonly initialSection?: HappyAgentClusterSecretSectionId;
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
    /**
     * Gives the secret to agents and takes it back from the form; without it
     * the form only says who has it.
     */
    readonly agents?: HappyAgentClusterSecretAgentsSource;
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
    get team() {
        return t().settingsAccess.secretEdit.move({ owner: "team" });
    },
    get me() {
        return t().settingsAccess.secretEdit.move({ owner: "me" });
    },
};

/**
 * One secret, in sections: what it is, its configuration and value, who has
 * it, and the policies covering it. Save stands under every section and saves
 * them all; a section with changes is marked, and one with a mistake opens.
 *
 * What an agent proposed is reviewed on one page instead, so nothing it would
 * change waits unseen in another section.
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
    const [chosen, setChosen] = useState<HappyAgentClusterSecretSectionId>(
        props.initialSection ?? "general",
    );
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
    /*
     * Giving an identity to an agent moves its version too. It has no value, so
     * its metadata is all of it: when that is as the form opened on it, nothing
     * was changed that a save would undo.
     */
    if (
        !rebase &&
        base.version !== secret.version &&
        base.type === "oidc" &&
        secret.type === "oidc" &&
        base.name === secret.name &&
        base.description === secret.description &&
        base.owner === secret.owner &&
        happyAgentClusterSecretPublicSame(base, secret)
    )
        setBase(secret);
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
    const words = t().settingsAccess.secretEdit;
    const field = t().settingsAccess.secretField;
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
        if (errors.size > 0) {
            /* A mistake in another section is shown rather than left behind it. */
            const wrong = [...errors.keys()].map(sectionOfField);
            if (wrong[0] && !wrong.some((id) => id === chosen)) setChosen(wrong[0]);
            return;
        }
        if (props.unavailable !== undefined) return;
        const name = form.name.trim();
        const description = form.description.trim();
        const input: HappyAgentClusterSecretUpdateInput = {
            ...(name === base.name ? {} : { name }),
            ...(description === base.description ? {} : { description }),
            ...(publicChanged ? { public: next.public.public } : {}),
            ...(usesChanged ? { uses: next.uses } : {}),
            ...(next.typing && form.value.kind !== "none"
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
    const facts = secretFacts(secret, props.now, manage, props.agents !== undefined);
    const banners = (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title={t().settingsAccess.secretForm.cloudUnavailable}>
                    {props.unavailable}
                </Banner>
            ) : null}
            {error ? (
                <Banner tone="danger" title={words.notSaved}>
                    {error}
                </Banner>
            ) : changedMeanwhile && manage ? (
                <Banner tone="neutral" title={words.changedTitle}>
                    {words.changedBody}
                </Banner>
            ) : null}
        </>
    );
    const code =
        secret.type === "totp" && secret.access.use && props.code ? (
            <HappyAgentClusterSecretCodePanel digits={secret.public.digits} source={props.code} />
        ) : null;
    const trust =
        secret.type === "oidc" ? <HappyAgentClusterOidcTrustPanel trust={secret.oidc} /> : null;
    const agentWords = t().settingsAccess.secretAgents;
    const agents = props.agents ? (
        <HappyAgentClusterSecretAgentsPanel
            {...(secret.type === "oidc"
                ? {
                      note: `${agentWords.oidcNote} ${secret.owner === "me" ? agentWords.oidcMyRuns : agentWords.oidcTeamRuns}`,
                  }
                : {})}
            secret={secret}
            source={props.agents}
        />
    ) : null;
    const identity = manage ? (
        <>
            <TextField
                disabled={disabled}
                error={attempted ? errors.get("name") : undefined}
                fullWidth
                label={field.name}
                labelAside={<Modified change={changeOf(field.name)} />}
                onSubmit={save}
                onValueChange={(name) => edit({ ...form, name })}
                value={form.name}
            />
            <FieldChange change={changeOf(field.name)} />
            <TextField
                disabled={disabled}
                error={attempted ? errors.get("description") : undefined}
                fullWidth
                label={field.description}
                labelAside={<Modified change={changeOf(field.description)} />}
                onSubmit={save}
                onValueChange={(description) => edit({ ...form, description })}
                placeholder={t().common.state.optional}
                value={form.description}
            />
            <FieldChange change={changeOf(field.description)} />
        </>
    ) : null;
    const configuration = manage ? (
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
                                ? words.keepKeyHint
                                : words.changingNeedsKey({
                                      field: next.needsValue.toLowerCase(),
                                  })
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
                                            value: happyAgentClusterSecretValueDraftFor(stored),
                                        });
                                    }}
                                    size="small"
                                    variant="ghost"
                                >
                                    {words.keepValue}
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
                            {words.replaceValue}
                        </Button>
                        <span className="happy-agent-cluster-secret-form__hint">
                            {keptNames(next.public)}
                        </span>
                    </Box>
                )
            }
        />
    ) : null;
    const move =
        props.ownerMove && props.onOwnerMoveOpen ? (
            <Box
                className="happy-agent-cluster-secret-form__danger"
                data-happy-desktop-ui="happy-agent-cluster-secret-move"
            >
                <Box className="happy-agent-cluster-secret-form__danger-text">
                    <span className="happy-agent-cluster-secret-form__label">
                        {secret.owner === "me" ? words.personalSecret : words.teamSecret}
                    </span>
                    <span className="happy-agent-cluster-secret-form__hint">
                        {props.ownerMove.unavailable ??
                            (props.ownerMove.owner === "team"
                                ? secret.type === "oidc"
                                    ? words.moveToTeamOidcHint
                                    : words.moveToTeamHint
                                : secret.type === "oidc"
                                  ? words.moveToMeOidcHint
                                  : words.moveToMeHint)}
                    </span>
                </Box>
                <Button
                    disabled={disabled || props.ownerMove.unavailable !== undefined}
                    icon={props.ownerMove.owner === "team" ? "users" : "lock"}
                    onClick={() => props.onOwnerMoveOpen?.(base.version)}
                    size="small"
                    variant="secondary"
                >
                    {words.moveEllipsis({ owner: props.ownerMove.owner })}
                </Button>
            </Box>
        ) : null;
    const removal =
        props.onDeleteOpen && secret.access.delete ? (
            <Box className="happy-agent-cluster-secret-form__danger">
                <Box className="happy-agent-cluster-secret-form__danger-text">
                    <span className="happy-agent-cluster-secret-form__label">
                        {words.deleteTitle}
                    </span>
                    <span className="happy-agent-cluster-secret-form__hint">
                        {secret.scope === "agent" ? words.deleteAgentHint : words.deleteHint}
                    </span>
                </Box>
                <Button
                    disabled={disabled}
                    onClick={() => props.onDeleteOpen?.(base.version)}
                    size="small"
                    variant="danger"
                >
                    {words.deleteEllipsis}
                </Button>
            </Box>
        ) : null;
    const saveButton = (
        <Button disabled={props.unavailable !== undefined} loading={saving} onClick={save}>
            {t().common.action.save}
        </Button>
    );
    if (proposal !== undefined || props.instructions !== undefined)
        return (
            <ModalOverlay onDismiss={next.typing ? undefined : close}>
                <Modal
                    footer={
                        manage ? (
                            <>
                                <Button disabled={saving} onClick={props.onClose} variant="ghost">
                                    {t().common.action.cancel}
                                </Button>
                                {saveButton}
                            </>
                        ) : (
                            <Button onClick={props.onClose} variant="ghost">
                                {t().common.action.done}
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
                        {banners}
                        <SecretFacts facts={facts} />
                        {code}
                        {trust}
                        {agents}
                        {secret.policy ? (
                            <HappyAgentPolicySection policies={secret.policy.policies} />
                        ) : null}
                        {identity}
                        {configuration}
                        {move}
                        {removal}
                    </div>
                </Modal>
            </ModalOverlay>
        );
    const sectionWords = t().settingsAccess.dialogSections;
    const policies = secret.policy?.policies ?? [];
    /* The policies may stop covering it while their section is open. */
    const section = chosen === "policies" && policies.length === 0 ? "general" : chosen;
    const changedSections = new Set(
        shownChanges.map((change) =>
            change.label === field.name || change.label === field.description
                ? "general"
                : "configuration",
        ),
    );
    const marks = (id: "general" | "configuration") => {
        const wrong = attempted
            ? [...errors].find(([key]) => sectionOfField(key) === id)?.[1]
            : undefined;
        return {
            ...(wrong === undefined ? {} : { attention: wrong }),
            ...(changedSections.has(id) || (id === "configuration" && next.typing)
                ? { changed: t().settingsAccess.secretForm.modified }
                : {}),
        };
    };
    const sections: readonly (ModalSection & {
        readonly id: HappyAgentClusterSecretSectionId;
    })[] = [
        { id: "general", label: sectionWords.general, icon: "settings", ...marks("general") },
        {
            id: "configuration",
            label: sectionWords.configuration,
            icon: "braces",
            ...marks("configuration"),
        },
        { id: "access", label: sectionWords.access, icon: "users" },
        ...(policies.length === 0
            ? []
            : [
                  {
                      id: "policies" as const,
                      label: t().settingsAccess.policies.title,
                      icon: "shield" as const,
                  },
              ]),
    ];
    const sectionFacts = facts.filter(([label]) => sectionOfFact(label) === section);
    return (
        <ModalOverlay onDismiss={next.typing ? undefined : close}>
            <Modal
                busy={saving}
                fill
                footer={manage ? saveButton : undefined}
                icon={text.icon}
                onClose={props.onClose}
                size="sections"
                title={secret.name}
            >
                {/* Outside the keyed body, so changing section leaves a diff's timer running. */}
                <div
                    className="happy-agent-cluster-secret-sections"
                    data-happy-desktop-ui="happy-agent-cluster-secret-edit"
                    ref={formRef}
                >
                    <ModalSections
                        activeSectionId={section}
                        label={sectionWords.label}
                        onSectionSelect={(id) => {
                            const chosenNext = sections.find((candidate) => candidate.id === id);
                            if (chosenNext) setChosen(chosenNext.id);
                        }}
                        sections={sections}
                    >
                        <Box className="happy-agent-cluster-secret-form" data-section={section}>
                            {banners}
                            {sectionFacts.length > 0 ? <SecretFacts facts={sectionFacts} /> : null}
                            {section === "general" ? (
                                <>
                                    {code}
                                    {trust}
                                    {identity}
                                    {removal}
                                </>
                            ) : section === "configuration" ? (
                                configuration
                            ) : section === "access" ? (
                                <>
                                    {agents}
                                    {move}
                                </>
                            ) : (
                                <HappyAgentPolicySection policies={policies} />
                            )}
                        </Box>
                    </ModalSections>
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** The section a form field is in, by the key its mistake is kept under. */
function sectionOfField(key: string): "general" | "configuration" {
    return key === "name" || key === "description" ? "general" : "configuration";
}

/** The section a read-only fact is in, by its label. */
function sectionOfFact(label: string): HappyAgentClusterSecretSectionId {
    const words = t().settingsAccess.secretFacts;
    const field = t().settingsAccess.secretField;
    switch (label) {
        case words.owner:
        case words.visibleTo:
        case words.sharedWith:
        case words.agents:
        case words.notShown:
        case words.youCan:
            return "access";
        case field.type:
        case words.expires:
        case field.description:
        case field.issuer:
        case field.account:
            return "general";
        default:
            return "configuration";
    }
}

/** Read-only facts, each a label beside its text. */
function SecretFacts(props: { readonly facts: readonly (readonly [string, string])[] }) {
    return (
        <Box
            className="happy-agent-cluster-secret-facts"
            data-happy-desktop-ui="happy-agent-cluster-secret-facts"
        >
            {props.facts.map(([label, fact]) => (
                <Box className="happy-agent-cluster-secret-facts__row" key={label}>
                    <span className="happy-agent-cluster-secret-facts__label">{label}</span>
                    <span className="happy-agent-cluster-secret-facts__value">{fact}</span>
                </Box>
            ))}
        </Box>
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
function contextFacts(): ReadonlySet<string> {
    const words = t().settingsAccess.secretFacts;
    const field = t().settingsAccess.secretField;
    return new Set([
        field.type,
        words.owner,
        words.visibleTo,
        words.sharedWith,
        words.agents,
        words.notShown,
        words.expires,
        field.tunnel,
        words.fingerprint,
        field.issuer,
        field.account,
        words.youCan,
    ]);
}

function secretFacts(
    secret: HappyAgentClusterSecretRow,
    now: number | undefined,
    /** A manager edits the rest in the form below. */
    manage: boolean,
    /** The agents it is given to have a section of their own. */
    agentsShown: boolean,
): readonly (readonly [string, string])[] {
    const words = t().settingsAccess.secretFacts;
    const facts = allFacts(secret, now).filter(
        ([label]) => !agentsShown || (label !== words.agents && label !== words.notShown),
    );
    if (!manage) return facts;
    const context = contextFacts();
    const method = secret.type === "git_credential" ? secret.public.method : undefined;
    return [
        ...facts.filter(([label]) => context.has(label) && label !== words.youCan),
        ...(method?.kind === "ssh_key"
            ? [[words.fingerprint, method.fingerprint] as const satisfies readonly [string, string]]
            : []),
        ...facts.filter(([label]) => label === words.youCan),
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
    const words = t().settingsAccess.secretFacts;
    const field = t().settingsAccess.secretField;
    const facts: [string, string][] = [
        [field.type, HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[secret.type].label],
        [words.owner, happyAgentClusterSecretOwnerText(secret)],
        [words.visibleTo, visibleText(secret)],
        ...reachFacts(secret),
    ];
    if (secret.expiresAt !== undefined && now !== undefined)
        facts.push([words.expires, happyAgentClusterSecretExpiryText(secret.expiresAt, now)]);
    if (!secret.access.manage && secret.description)
        facts.push([field.description, secret.description]);
    switch (secret.type) {
        case "endpoint":
            facts.push(
                [
                    field.targets,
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
                    field.headers,
                    secret.public.algorithm.kind === "none"
                        ? words.headersNone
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
                    field.tunnel,
                    words.tunnelTo({
                        url: `${upstream.scheme}://${upstream.host}:${String(upstream.port)}`,
                    }),
                ]);
            }
            break;
        case "ssh_key":
            facts.push(
                [field.hosts, secret.public.hosts.join(", ")],
                [words.fingerprint, secret.public.fingerprint],
            );
            break;
        case "git_credential": {
            const method = secret.public.method;
            facts.push(
                [
                    field.server,
                    secret.public.port === undefined
                        ? secret.public.server
                        : `${secret.public.server}:${String(secret.public.port)}`,
                ],
                [
                    field.method,
                    method.kind === "ssh_key"
                        ? words.methodSshKey({ fingerprint: method.fingerprint })
                        : method.kind === "password"
                          ? words.methodPassword({ username: method.username })
                          : method.username
                            ? words.methodToken({ username: method.username })
                            : words.methodBearer,
                ],
                [
                    field.repositories,
                    secret.public.repos?.length
                        ? secret.public.repos.join(", ")
                        : t().settingsAccess.secretChange.everyRepository,
                ],
                [
                    field.operations,
                    secret.public.operations
                        .map((operation) =>
                            operation === "read"
                                ? t().settingsAccess.secretForm.read
                                : t().settingsAccess.secretForm.write,
                        )
                        .join(t().settingsAccess.list.separator),
                ],
            );
            break;
        }
        case "environment":
            facts.push([field.variables, secret.public.variables.join(", ")]);
            break;
        case "totp":
            if (secret.public.issuer) facts.push([field.issuer, secret.public.issuer]);
            if (secret.public.account) facts.push([field.account, secret.public.account]);
            facts.push([words.codes, happyAgentClusterTotpSettingsText(secret.public)]);
            break;
        case "oidc":
            facts.push(
                [field.variable, secret.public.variable],
                [field.algorithm, secret.oidc.algorithm],
            );
            break;
    }
    facts.push(
        [
            field.usedBy,
            secret.uses
                .map((use) => HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT[use])
                .join(t().settingsAccess.list.separator),
        ],
        [words.youCan, accessText(secret.access)],
    );
    return facts;
}

function visibleText(secret: HappyAgentClusterSecretRow): string {
    const words = t().settingsAccess.secretFacts;
    if (secret.scope === "agent") return words.visibleAgent;
    return secret.owner === "me" ? words.visibleMe : words.visibleEveryone;
}

/**
 * Everyone a secret is given to, in full: an agent secret's subagents, or a
 * global secret's agent grants.
 */
function reachFacts(secret: HappyAgentClusterSecretRow): [string, string][] {
    const words = t().settingsAccess.secretFacts;
    const separator = t().settingsAccess.list.separator;
    const { reach } = secret;
    const names = (via: "grant" | "share") =>
        reach.agents.filter((agent) => agent.via === via).map(agentName);
    if (secret.scope === "agent") {
        const shared = names("share");
        return [[words.sharedWith, shared.length > 0 ? shared.join(separator) : words.noSubagents]];
    }
    const granted = names("grant");
    return [
        [words.agents, granted.length > 0 ? granted.join(separator) : words.noneYet],
        ...(reach.hidden > 0
            ? [[words.notShown, words.hiddenGrants({ count: reach.hidden })] as [string, string]]
            : []),
    ];
}

export function accessText(access: HappyAgentClusterSecretRow["access"]): string {
    const words = t().settingsAccess.secretFacts;
    const can = [
        access.use ? words.canUse : undefined,
        access.manage ? words.canManage : access.delete ? words.canDelete : undefined,
        access.attach ? words.canAttach : undefined,
    ].filter((item) => item !== undefined);
    if (can.length === 0) return words.canSee;
    const text =
        can.length === 1
            ? can[0]!
            : t().settingsAccess.list.and({
                  first: can.slice(0, -1).join(t().settingsAccess.list.separator),
                  last: can.at(-1)!,
              });
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface HappyAgentClusterSecretDeleteDialogProps {
    readonly name: string;
    /** An agent's own secret, which only that agent and its subagents lose. */
    readonly agent?: boolean;
    /** An OIDC identity, whose last tokens outlive it by minutes. */
    readonly oidc?: boolean;
    onClose(): void;
    /** Deletes it; rejects with the reason to show. */
    onDelete(): Promise<void>;
}

/** Confirms deleting a secret and says who loses it. */
export function HappyAgentClusterSecretDeleteDialog(
    props: HappyAgentClusterSecretDeleteDialogProps,
) {
    const words = t().settingsAccess.secretEdit;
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
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            {words.deleteSecret}
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={words.deleteConfirm({ name: props.name })}
                tone="danger"
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-delete"
                >
                    <p className="happy-agent-cluster-secret-form__hint">
                        {props.agent ? words.deleteAgentBody : words.deleteBody}
                        {props.oidc ? ` ${words.deleteOidcNote}` : null}
                    </p>
                    {error ? (
                        <Banner tone="danger" title={words.notDeleted}>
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
    /** An OIDC identity, which has no values but which outside services trust. */
    readonly oidc?: boolean;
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
    const words = t().settingsAccess.secretEdit;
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
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={busy} onClick={submit}>
                            {HAPPY_AGENT_CLUSTER_SECRET_MOVE_TEXT[props.owner]}
                        </Button>
                    </>
                }
                icon={toTeam ? "users" : "lock"}
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={toTeam ? words.moveToTeamConfirm : words.makePersonalConfirm}
            >
                <Box
                    className="happy-agent-cluster-secret-form"
                    data-happy-desktop-ui="happy-agent-cluster-secret-move-confirm"
                >
                    {error ? (
                        <Banner tone="danger" title={words.notMoved}>
                            {error}
                        </Banner>
                    ) : null}
                    {props.intro ? (
                        <p className="happy-agent-cluster-secret-form__hint">{props.intro}</p>
                    ) : null}
                    <span className="happy-agent-cluster-secret-form__label">{props.name}</span>
                    <p className="happy-agent-cluster-secret-form__hint">
                        {props.oidc
                            ? toTeam
                                ? words.moveToTeamOidcBody
                                : words.makePersonalOidcBody
                            : toTeam
                              ? words.moveToTeamBody
                              : words.makePersonalBody}
                    </p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
