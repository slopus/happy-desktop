import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type { HappyAgentPluginImage } from "happy-desktop-state";
import { Avatar, type AvatarProps } from "../../Avatar";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { Icon } from "../../Icon";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ModalSections, type ModalSection } from "../../ModalSections";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { PluginMark } from "../plugins/pluginPresentation";
import {
    HappyAgentPolicyBadge,
    HappyAgentPolicySection,
    type HappyAgentPolicyNotice,
} from "./HappyAgentPolicyNotices";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One of the team's repositories, as the list shows it. */
export interface HappyAgentRepositoryRow {
    readonly id: string;
    readonly name: string;
    /** Host and path, for example `github.com/slopus/rig`. */
    readonly location: string;
    readonly defaultBranch?: string;
    /** What the last access check found. */
    readonly access: "reachable" | "failed" | "unchecked";
    /** The plugin that manages it, marked on the row. */
    readonly plugin?: Pick<HappyAgentRepositoryPlugin, "name" | "image" | "status">;
    /** What the policies covering it decided; absent where none covers it. */
    readonly policy?: HappyAgentPolicyNotice;
}

/** What the last access check found, already worded where it is text. */
export type HappyAgentRepositoryCheck =
    | { readonly state: "unchecked" }
    | { readonly state: "checking" }
    | {
          readonly state: "ok";
          /** For example "Default branch main · 12 branches · checked just now". */
          readonly summary: string;
      }
    /** An SSH repository: the credential applies, and the first checkout proves the rest. */
    | { readonly state: "partial"; readonly summary: string }
    | { readonly state: "failed"; readonly title: string; readonly message: string };

/** A team git credential from Settings › Secrets a repository may be pinned to. */
export interface HappyAgentRepositoryCredentialOption {
    readonly id: string;
    /** Its name and server, for example "Acme deploy token · github.com". */
    readonly label: string;
}

/** The plugin that added a repository and signs in for it. Its credential is never shown. */
export interface HappyAgentRepositoryPlugin {
    /** The plugin's name, for example "GitHub". */
    readonly name: string;
    readonly image: HappyAgentPluginImage | null;
    /** How it signs in and as whom, for example "GitHub App · acme". */
    readonly detail?: string;
    /**
     * `suspended` while the service suspended the plugin's installation, and
     * `missing` once its credential is gone: the plugin was removed or
     * disconnected. Git access fails in both.
     */
    readonly status: "active" | "suspended" | "missing";
    /** The account it signs in as, named when the installation is suspended. */
    readonly account?: string;
    /** Opens the plugin, where it is connected again. */
    onOpen?: () => void;
}

/** Reaches the repository without a credential, as a public one is. */
export const HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE = "none";

export interface HappyAgentRepositoriesSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    readonly repositories: readonly HappyAgentRepositoryRow[];
    /** Whether the reader may add, change and remove repositories. */
    readonly manage: boolean;
    onAdd: () => void;
    onOpen: (repositoryId: string) => void;
}

/**
 * Settings › Repositories on a Happy Cloud server: the team's code sources.
 * A task's agent attaches one itself and checks it out in its own sandbox.
 */
export function HappyAgentRepositoriesSettings(props: HappyAgentRepositoriesSettingsProps) {
    const words = t().settingsAccess.repositories;
    if (props.error)
        return (
            <Banner tone="danger" title={words.unavailable}>
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>{words.reading}</span>
            </Box>
        );
    if (props.repositories.length === 0)
        return (
            <Box className="happy-agent-repositories__empty">
                <EmptyState
                    description={props.manage ? words.emptyCanAdd : words.emptyReadOnly}
                    icon="repository"
                    title={words.empty}
                    {...(props.manage
                        ? {
                              action: {
                                  label: words.add,
                                  icon: "plus",
                                  onClick: props.onAdd,
                              },
                          }
                        : {})}
                />
            </Box>
        );
    return (
        <HappyAgentSettingsSection
            description={props.manage ? words.descriptionManage : words.descriptionReadOnly}
            title={words.title}
        >
            <Box
                className="happy-agent-repositories__list"
                data-happy-desktop-ui="happy-agent-repositories-list"
            >
                {props.repositories.map((repository) => (
                    <button
                        className="happy-agent-repositories__row"
                        data-happy-desktop-ui="happy-agent-repository"
                        key={repository.id}
                        onClick={() => props.onOpen(repository.id)}
                        type="button"
                    >
                        <IconTile icon="repository" tone="gray" />
                        <span className="happy-agent-repositories__text">
                            <span className="happy-agent-repositories__name">
                                {repository.name}
                            </span>
                            <span className="happy-agent-repositories__meta">
                                {repository.defaultBranch
                                    ? `${repository.location} · ${repository.defaultBranch}`
                                    : repository.location}
                            </span>
                        </span>
                        {repository.policy ? (
                            <HappyAgentPolicyBadge actions={repository.policy.actions} />
                        ) : null}
                        {repository.plugin ? (
                            <span
                                className="happy-agent-repositories__plugin-tag"
                                data-happy-desktop-ui="happy-agent-repository-plugin-tag"
                            >
                                <PluginMark image={repository.plugin.image} size="badge" />
                                {repository.plugin.name}
                            </span>
                        ) : null}
                        {/* A plugin whose credential is gone fails every access, whatever the last check found. */}
                        <span
                            className="happy-agent-repositories__access"
                            data-access={
                                repository.plugin && repository.plugin.status !== "active"
                                    ? "warning"
                                    : repository.access
                            }
                        >
                            {repository.plugin?.status === "missing"
                                ? words.credentialMissing
                                : repository.plugin?.status === "suspended"
                                  ? words.suspended
                                  : words.access({ access: repository.access })}
                        </span>
                        <Icon name="chevron-right" size={14} />
                    </button>
                ))}
            </Box>
            {props.manage ? (
                <Box className="happy-agent-repositories__actions">
                    <Button icon="plus" onClick={props.onAdd} size="small" variant="secondary">
                        {words.add}
                    </Button>
                </Box>
            ) : null}
        </HappyAgentSettingsSection>
    );
}

function HappyAgentRepositoryCheckView(props: { readonly check: HappyAgentRepositoryCheck }) {
    const check = props.check;
    if (check.state === "failed")
        return (
            <Banner tone="danger" title={check.title}>
                {check.message}
            </Banner>
        );
    if (check.state === "unchecked") return null;
    return (
        <Box
            className="happy-agent-repositories__check"
            data-happy-desktop-ui="happy-agent-repository-check"
            data-state={check.state}
        >
            {check.state === "checking" ? (
                <Spinner size={14} />
            ) : (
                <Icon name={check.state === "ok" ? "check-circle" : "alert"} size={14} />
            )}
            <span>
                {check.state === "checking"
                    ? t().settingsAccess.repositories.checking
                    : check.summary}
            </span>
        </Box>
    );
}

/** Picks the team git credential a repository is reached with, or none. */
function HappyAgentRepositoryCredentialPicker(props: {
    /** An SSH address is refused without a pinned SSH git credential. */
    readonly ssh: boolean;
    readonly credentialId: string;
    readonly credentials: readonly HappyAgentRepositoryCredentialOption[];
    readonly disabled: boolean;
    onCredentialChange: (credentialId: string) => void;
    onSecretsOpen?: () => void;
}) {
    const words = t().settingsAccess.repositories;
    const empty = props.credentials.length === 0;
    return (
        <Box className="happy-agent-repositories__credential">
            <Select
                disabled={props.disabled}
                fullWidth
                hint={
                    props.ssh
                        ? empty
                            ? words.sshNoCredential
                            : words.sshCredential
                        : empty
                          ? words.noCredentialCovers
                          : words.publicWithout
                }
                label={words.credential}
                onValueChange={props.onCredentialChange}
                options={[
                    { value: HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE, label: words.noCredential },
                    ...props.credentials.map((credential) => ({
                        value: credential.id,
                        label: credential.label,
                    })),
                ]}
                value={props.credentialId}
            />
            {empty && props.onSecretsOpen ? (
                <Box className="happy-agent-repositories__credential-action">
                    <Button
                        disabled={props.disabled}
                        icon="lock"
                        onClick={props.onSecretsOpen}
                        size="small"
                        variant="secondary"
                    >
                        {words.addCredential}
                    </Button>
                </Box>
            ) : null}
        </Box>
    );
}

export interface HappyAgentRepositoryAddDialogProps {
    readonly url: string;
    readonly name: string;
    /** The pinned team git credential, or `HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE`. */
    readonly credentialId: string;
    /** Whether the URL is an SSH address, which needs a pinned credential. */
    readonly ssh: boolean;
    readonly credentials: readonly HappyAgentRepositoryCredentialOption[];
    /** Opens Settings › Secrets, offered when no git credential covers the URL. */
    onSecretsOpen?: () => void;
    readonly check: HappyAgentRepositoryCheck;
    readonly submitting: boolean;
    /** Why the server refused to add it. */
    readonly error?: string;
    onUrlChange: (url: string) => void;
    onNameChange: (name: string) => void;
    onCredentialChange: (credentialId: string) => void;
    onCheck: () => void;
    onSubmit: () => void;
    onClose: () => void;
}

/** Example values the add form shows while empty, the same in every language. */
const EXAMPLES = { url: "https://github.com/acme/web.git", name: "web" } as const;

/** Adds a repository: its URL, how to reach it, a check that it can, and its name. */
export function HappyAgentRepositoryAddDialog(props: HappyAgentRepositoryAddDialogProps) {
    const words = t().settingsAccess.repositories;
    const busy = props.submitting || props.check.state === "checking";
    const ready = props.url.trim().length > 0 && !busy;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!props.submitting) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={props.submitting} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            disabled={!ready}
                            loading={props.submitting}
                            onClick={props.onSubmit}
                        >
                            {words.add}
                        </Button>
                    </>
                }
                icon="repository"
                onClose={props.submitting ? undefined : props.onClose}
                size="medium"
                title={words.addTitle}
            >
                <Box
                    className="happy-agent-repositories__form"
                    data-happy-desktop-ui="happy-agent-repository-add"
                >
                    {props.error ? (
                        <Banner tone="danger" title={words.notAdded}>
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={props.submitting}
                        fullWidth
                        hint={words.urlHint}
                        label={words.url}
                        onValueChange={props.onUrlChange}
                        placeholder={EXAMPLES.url}
                        value={props.url}
                    />
                    <HappyAgentRepositoryCredentialPicker
                        ssh={props.ssh}
                        credentialId={props.credentialId}
                        credentials={props.credentials}
                        disabled={props.submitting}
                        onCredentialChange={props.onCredentialChange}
                        {...(props.onSecretsOpen ? { onSecretsOpen: props.onSecretsOpen } : {})}
                    />
                    <Box className="happy-agent-repositories__check-row">
                        <Button
                            disabled={!ready}
                            loading={props.check.state === "checking"}
                            onClick={props.onCheck}
                            size="small"
                            variant="secondary"
                        >
                            {words.checkAccess}
                        </Button>
                        {props.check.state === "checking" ||
                        props.check.state === "failed" ? null : (
                            <HappyAgentRepositoryCheckView check={props.check} />
                        )}
                    </Box>
                    {props.check.state === "failed" ? (
                        <HappyAgentRepositoryCheckView check={props.check} />
                    ) : null}
                    <TextField
                        disabled={props.submitting}
                        fullWidth
                        hint={words.nameHint}
                        label={t().common.word.name}
                        onValueChange={props.onNameChange}
                        placeholder={EXAMPLES.name}
                        value={props.name}
                    />
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** The sections of a repository's dialog; `policies` only where one covers it. */
export type HappyAgentRepositorySectionId = "general" | "access" | "policies";

export interface HappyAgentRepositoryDialogProps {
    /** The section it opens on; `general` when absent. */
    readonly defaultSection?: HappyAgentRepositorySectionId;
    readonly name: string;
    readonly url: string;
    readonly defaultBranch?: string;
    /** The branches the last read found, for choosing the default. */
    readonly branches: readonly string[];
    /** The pinned team git credential, or `HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE`. */
    readonly credentialId: string;
    /** Whether the URL is an SSH address, which needs a pinned credential. */
    readonly ssh: boolean;
    readonly credentials: readonly HappyAgentRepositoryCredentialOption[];
    /** Opens Settings › Secrets, offered when no git credential covers the URL. */
    onSecretsOpen?: () => void;
    /** The plugin that manages it; replaces the credential picker, which then offers nothing. */
    readonly plugin?: HappyAgentRepositoryPlugin;
    readonly check: HappyAgentRepositoryCheck;
    /** Whether the reader may change and remove it. */
    readonly manage: boolean;
    /** Whether the reader may check access, which takes `content.write`. */
    readonly checkAllowed: boolean;
    readonly saving: boolean;
    /** Why the last change was refused. */
    readonly error?: string;
    /** The policies covering it, read in full under its own settings. */
    readonly policy?: HappyAgentPolicyNotice;
    onNameSave: (name: string) => void;
    onDefaultBranchChange: (branch: string) => void;
    onCredentialChange: (credentialId: string) => void;
    onCheck: () => void;
    /** Deletes it; rejects with the reason to show. */
    onDelete: () => Promise<void>;
    onClose: () => void;
    /**
     * What it wears, and Edit, which opens the picker of its icon where the
     * server gives repositories every kind (`capabilities.entityAvatarsEverywhere`).
     * Edit is greyed out for whoever may not manage it, never hidden.
     */
    readonly icon?: {
        readonly face: Pick<AvatarProps, "imageTile" | "imageUrl" | "placeholderSeed">;
        readonly onEdit: (at: { readonly x: number; readonly y: number }) => void;
        /** The server's `canEdit`; absent, whoever may manage it may. */
        readonly editable?: boolean;
    };
}

/**
 * One repository's settings, in sections: what it is and deleting it, how it
 * is reached and whether it can be, and the policies covering it.
 */
export function HappyAgentRepositoryDialog(props: HappyAgentRepositoryDialogProps) {
    const words = t().settingsAccess.repositories;
    // Held only once the reader types, so an untouched field follows the name
    // and Rename never puts back one someone else has since changed.
    const [draft, setDraft] = useState<string>();
    const name = draft ?? props.name;
    const [deleting, setDeleting] = useState(false);
    const [chosen, setChosen] = useState<HappyAgentRepositorySectionId>(
        props.defaultSection ?? "general",
    );
    if (deleting)
        return (
            <HappyAgentRepositoryDeleteDialog
                name={props.name}
                onClose={() => setDeleting(false)}
                onDelete={props.onDelete}
            />
        );
    const policies = props.policy?.policies ?? [];
    // The policies may stop covering it while their section is open.
    const section = chosen === "policies" && policies.length === 0 ? "general" : chosen;
    const plugin = props.plugin;
    const attention =
        plugin?.status === "missing"
            ? words.credentialMissing
            : plugin?.status === "suspended"
              ? words.suspended
              : props.check.state === "failed"
                ? props.check.title
                : undefined;
    const sections: readonly (ModalSection & { readonly id: HappyAgentRepositorySectionId })[] = [
        { id: "general", label: t().settingsAccess.dialogSections.general, icon: "settings" },
        {
            id: "access",
            label: t().settingsAccess.dialogSections.access,
            icon: "lock",
            ...(attention === undefined ? {} : { attention }),
        },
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
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                fill
                icon="repository"
                onClose={props.onClose}
                size="sections"
                title={props.name}
            >
                <ModalSections
                    activeSectionId={section}
                    label={t().settingsAccess.dialogSections.label}
                    onSectionSelect={(id) => {
                        const next = sections.find((candidate) => candidate.id === id);
                        if (next) setChosen(next.id);
                    }}
                    sections={sections}
                >
                    <Box
                        className="happy-agent-repositories__section"
                        data-happy-desktop-ui="happy-agent-repository-detail"
                        data-section={section}
                    >
                        {props.error ? (
                            <Banner tone="danger" title={words.nothingChanged}>
                                {props.error}
                            </Banner>
                        ) : null}
                        {section === "general" ? (
                            <HappyAgentRepositoryGeneral
                                dialog={props}
                                name={name}
                                onDelete={() => setDeleting(true)}
                                onNameChange={setDraft}
                            />
                        ) : section === "access" ? (
                            <HappyAgentRepositoryAccess dialog={props} />
                        ) : (
                            <HappyAgentPolicySection policies={policies} />
                        )}
                    </Box>
                </ModalSections>
            </Modal>
        </ModalOverlay>
    );
}

/** What the repository is: its icon or name, address and default branch, and deleting it. */
function HappyAgentRepositoryGeneral(props: {
    readonly dialog: HappyAgentRepositoryDialogProps;
    /** The name being edited. */
    readonly name: string;
    onNameChange: (name: string) => void;
    onDelete: () => void;
}) {
    const words = t().settingsAccess.repositories;
    const { dialog, name } = props;
    const icon = dialog.icon;
    return (
        <>
            {/* Where the picker edits its icon, it renames it too. */}
            {icon ? (
                <FormRow
                    control={
                        <Button
                            disabled={!(icon.editable ?? dialog.manage)}
                            icon="edit"
                            onClick={(event) => {
                                const box = event.currentTarget.getBoundingClientRect();
                                icon.onEdit({ x: box.left, y: box.bottom + 4 });
                            }}
                            size="small"
                            variant="secondary"
                        >
                            {t().app.menu.edit}
                        </Button>
                    }
                    description={dialog.name}
                    icon={
                        <Avatar
                            {...icon.face}
                            initials={dialog.name.slice(0, 1).toUpperCase()}
                            size="md"
                            type="agent"
                        />
                    }
                    label={t().common.word.name}
                />
            ) : dialog.manage ? (
                <FormRow
                    control={
                        <Box className="happy-agent-repositories__rename">
                            <TextField
                                aria-label={t().common.word.name}
                                disabled={dialog.saving}
                                fullWidth
                                onSubmit={() => dialog.onNameSave(name)}
                                onValueChange={props.onNameChange}
                                value={name}
                            />
                            <Button
                                disabled={dialog.saving || name.trim() === dialog.name}
                                onClick={() => dialog.onNameSave(name)}
                                variant="secondary"
                            >
                                {t().common.action.rename}
                            </Button>
                        </Box>
                    }
                    label={t().common.word.name}
                />
            ) : null}
            <FormRow
                className="happy-agent-repositories__address"
                control={
                    <Box className="happy-agent-repositories__url">
                        <code title={dialog.url}>{dialog.url}</code>
                        <CopyButton label={words.copyUrl} text={dialog.url} />
                    </Box>
                }
                label={words.address}
            />
            <FormRow
                control={
                    dialog.manage ? (
                        <Select
                            aria-label={words.defaultBranch}
                            disabled={dialog.saving || dialog.branches.length === 0}
                            onValueChange={dialog.onDefaultBranchChange}
                            options={dialog.branches.map((branch) => ({
                                value: branch,
                                label: branch,
                            }))}
                            width={240}
                            {...(dialog.defaultBranch
                                ? { value: dialog.defaultBranch }
                                : { placeholder: words.branchesPlaceholder })}
                        />
                    ) : (
                        <span className="happy-agent-repositories__fact">
                            {dialog.defaultBranch ?? words.notKnown}
                        </span>
                    )
                }
                label={words.defaultBranch}
            />
            {dialog.manage ? (
                <FormRow
                    control={
                        <Button
                            disabled={dialog.saving}
                            onClick={props.onDelete}
                            size="small"
                            variant="danger"
                        >
                            {words.deleteEllipsis}
                        </Button>
                    }
                    description={words.deleteHint}
                    label={words.deleteTitle}
                />
            ) : null}
        </>
    );
}

/** How the repository is reached, and whether the last check could. */
function HappyAgentRepositoryAccess(props: { readonly dialog: HappyAgentRepositoryDialogProps }) {
    const words = t().settingsAccess.repositories;
    const { dialog } = props;
    return (
        <Box className="happy-agent-repositories__access-form">
            {dialog.plugin ? (
                <HappyAgentRepositoryPluginView plugin={dialog.plugin} />
            ) : dialog.manage ? (
                <HappyAgentRepositoryCredentialPicker
                    ssh={dialog.ssh}
                    credentialId={dialog.credentialId}
                    credentials={dialog.credentials}
                    disabled={dialog.saving}
                    onCredentialChange={dialog.onCredentialChange}
                    {...(dialog.onSecretsOpen ? { onSecretsOpen: dialog.onSecretsOpen } : {})}
                />
            ) : (
                <FormRow
                    control={
                        <span className="happy-agent-repositories__fact">
                            {dialog.credentialId === HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE
                                ? words.noCredential
                                : (dialog.credentials.find(
                                      (credential) => credential.id === dialog.credentialId,
                                  )?.label ?? words.serverCredential)}
                        </span>
                    }
                    label={words.credential}
                />
            )}
            {dialog.checkAllowed ? (
                <Box className="happy-agent-repositories__check-row">
                    <Button
                        loading={dialog.check.state === "checking"}
                        onClick={dialog.onCheck}
                        size="small"
                        variant="secondary"
                    >
                        {words.checkAccess}
                    </Button>
                    {dialog.check.state === "checking" || dialog.check.state === "failed" ? null : (
                        <HappyAgentRepositoryCheckView check={dialog.check} />
                    )}
                </Box>
            ) : null}
            {/* The plugin's warning already says why access fails. */}
            {dialog.check.state === "failed" && (dialog.plugin?.status ?? "active") === "active" ? (
                <HappyAgentRepositoryCheckView check={dialog.check} />
            ) : null}
        </Box>
    );
}

/** Who signs in for a plugin's repository, in place of a credential that can be picked. */
function HappyAgentRepositoryPluginView(props: { readonly plugin: HappyAgentRepositoryPlugin }) {
    const words = t().settingsAccess.repositories;
    const plugin = props.plugin;
    return (
        <Box className="happy-agent-repositories__plugin-section">
            <Box
                className="happy-agent-repositories__plugin"
                data-happy-desktop-ui="happy-agent-repository-plugin"
                data-status={plugin.status}
            >
                <PluginMark image={plugin.image} size="row" />
                <Box className="happy-agent-repositories__text">
                    <span className="happy-agent-repositories__name">
                        {words.managedBy({ plugin: plugin.name })}
                    </span>
                    {plugin.detail ? (
                        <span className="happy-agent-repositories__meta">{plugin.detail}</span>
                    ) : null}
                </Box>
                {plugin.onOpen ? (
                    <Button onClick={plugin.onOpen} size="small" variant="secondary">
                        {words.openPlugin}
                    </Button>
                ) : null}
            </Box>
            <span className="happy-agent-repositories__note">
                {words.pluginNote({ plugin: plugin.name })}
            </span>
            {plugin.status === "missing" ? (
                <Banner tone="warning" title={words.credentialGone({ plugin: plugin.name })}>
                    {words.credentialGoneBody}
                </Banner>
            ) : plugin.status === "suspended" ? (
                <Banner tone="warning" title={words.suspendedTitle({ plugin: plugin.name })}>
                    {plugin.account
                        ? words.suspendedAccount({ plugin: plugin.name, account: plugin.account })
                        : words.suspendedBody({ plugin: plugin.name })}
                </Banner>
            ) : null}
        </Box>
    );
}

export interface HappyAgentRepositoryDeleteDialogProps {
    readonly name: string;
    onClose: () => void;
    /** Deletes it; rejects with the reason to show. */
    onDelete: () => Promise<void>;
}

/** Confirms deleting a repository, and says what happens to the tasks in it. */
export function HappyAgentRepositoryDeleteDialog(props: HappyAgentRepositoryDeleteDialogProps) {
    const words = t().settingsAccess.repositories;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const submit = (): void => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onDelete().then(
            () => props.onClose(),
            (reason: unknown) => {
                setBusy(false);
                setError(reason instanceof Error ? reason.message : String(reason));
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
                            {words.deleteRepository}
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={words.deleteConfirm({ name: props.name })}
                tone="danger"
            >
                <Box className="happy-agent-repositories__confirm">
                    <p>{words.deleteBody}</p>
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
