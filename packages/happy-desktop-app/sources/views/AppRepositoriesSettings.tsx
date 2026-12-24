import { formatDate, t } from "happy-desktop-i18n";
import {
    happyAgentRepositoryUrlTransport,
    happyAgentEntityTile,
    type HappyAgentEntityAvatarsStore,
    type HappyAgentPictureCropStore,
    type HappyAgentPluginsSnapshot,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentRepositoriesSnapshot,
    type HappyAgentRepositoriesStore,
    type HappyAgentRepository,
    type HappyAgentRepositoryCredential,
    type HappyAgentRepositoryPluginMethod,
} from "happy-desktop-state";
import {
    HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE,
    HappyAgentRepositoriesSettings,
    HappyAgentRepositoryAddDialog,
    HappyAgentRepositoryDialog,
    type HappyAgentRepositoryCheck,
    type HappyAgentRepositoryCredentialOption,
    type HappyAgentRepositoryPlugin,
} from "happy-desktop-ui";
import { AppEntityIconPicker } from "./AppEntityIconPicker";
import { appPolicyNoticeField } from "./appPolicyNotice";

/** Settings › Repositories on Happy Cloud, composed from its store. */
export function AppRepositoriesSettings(props: {
    readonly snapshot: HappyAgentRepositoriesSnapshot;
    readonly store: HappyAgentRepositoriesStore;
    /** The team's plugins, which name the one managing a repository. */
    readonly plugins: HappyAgentPluginsSnapshot;
    /** The server's policies, for the ones covering each repository. */
    readonly policies: HappyAgentPoliciesSnapshot;
    onPluginOpen?: (pluginId: string) => void;
    /** Opens Settings › Secrets, where the team's git credentials are added. */
    onSecretsOpen?: () => void;
    /** The picker of entities' icons, where the server gives repositories every kind. */
    readonly icons?: HappyAgentEntityAvatarsStore;
    readonly pictureCrop?: HappyAgentPictureCropStore;
}) {
    const { snapshot, store, onSecretsOpen } = props;
    const add = snapshot.add;
    return (
        <>
            <HappyAgentRepositoriesSettings
                loading={snapshot.loading}
                {...(snapshot.error ? { error: snapshot.error.message } : {})}
                manage={snapshot.manage}
                onAdd={() => store.addOpen()}
                onOpen={(repositoryId) => store.repositoryOpen(repositoryId)}
                repositories={snapshot.repositories.map((repository) => {
                    const plugin = pluginOf(repository, props.plugins, undefined);
                    return {
                        id: repository.id,
                        name: repository.name,
                        location: `${repository.host}/${repository.path}`,
                        ...(repository.defaultBranch
                            ? { defaultBranch: repository.defaultBranch }
                            : {}),
                        ...appPolicyNoticeField(
                            props.policies,
                            "repository",
                            repository.id,
                            repository.policy,
                        ),
                        access:
                            repository.lastCheck === null
                                ? "unchecked"
                                : repository.lastCheck.ok === false
                                  ? "failed"
                                  : "reachable",
                        ...(plugin
                            ? {
                                  plugin: {
                                      name: plugin.name,
                                      image: plugin.image,
                                      status: plugin.status,
                                  },
                              }
                            : {}),
                    };
                })}
            />
            {add ? (
                <HappyAgentRepositoryAddDialog
                    check={
                        add.checking
                            ? { state: "checking" }
                            : add.check
                              ? checkView(add.check, undefined)
                              : { state: "unchecked" }
                    }
                    credentialId={add.credentialId ?? HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE}
                    credentials={add.credentials.map(credentialOption)}
                    {...(add.error ? { error: add.error.message } : {})}
                    name={add.name}
                    onCheck={() => store.addCheck()}
                    onClose={() => store.addClose()}
                    onCredentialChange={(credentialId) =>
                        store.addCredentialUpdate(credentialIdOf(credentialId))
                    }
                    {...(onSecretsOpen
                        ? {
                              onSecretsOpen: () => {
                                  store.addClose();
                                  onSecretsOpen();
                              },
                          }
                        : {})}
                    onNameChange={(name) => store.addNameUpdate(name)}
                    onSubmit={() => store.addSubmit()}
                    onUrlChange={(url) => store.addUrlUpdate(url)}
                    submitting={add.submitting}
                    ssh={happyAgentRepositoryUrlTransport(add.url) === "ssh"}
                    url={add.url}
                />
            ) : null}
            <AppRepositoryDialog
                {...(props.onPluginOpen ? { onPluginOpen: props.onPluginOpen } : {})}
                {...(onSecretsOpen ? { onSecretsOpen } : {})}
                plugins={props.plugins}
                policies={props.policies}
                snapshot={snapshot}
                store={store}
                {...(props.icons ? { icons: props.icons } : {})}
                {...(props.pictureCrop ? { pictureCrop: props.pictureCrop } : {})}
            />
        </>
    );
}

/**
 * A repository's own dialog, over whatever opened it: Settings › Repositories,
 * or a task's Activity, where the repository the agent checked out is listed.
 */
export function AppRepositoryDialog(props: {
    readonly snapshot: HappyAgentRepositoriesSnapshot;
    readonly store: HappyAgentRepositoriesStore;
    /** The team's plugins, which name the one managing a repository. */
    readonly plugins: HappyAgentPluginsSnapshot;
    /** The server's policies, for the ones covering the repository. */
    readonly policies: HappyAgentPoliciesSnapshot;
    onPluginOpen?: (pluginId: string) => void;
    /** Opens Settings › Secrets, where the team's git credentials are added. */
    onSecretsOpen?: () => void;
    /** The picker of entities' icons, where the server gives repositories every kind. */
    readonly icons?: HappyAgentEntityAvatarsStore;
    readonly pictureCrop?: HappyAgentPictureCropStore;
}) {
    const { snapshot, store, onSecretsOpen } = props;
    const icons = props.icons;
    const open = snapshot.open;
    const opened = open
        ? snapshot.repositories.find((repository) => repository.id === open.repositoryId)
        : undefined;
    const managedBy = opened ? pluginOf(opened, props.plugins, props.onPluginOpen) : undefined;
    const dialog =
        open && opened ? (
            <HappyAgentRepositoryDialog
                branches={branchesOf(snapshot, opened)}
                check={
                    open.checking
                        ? { state: "checking" }
                        : opened.lastCheck
                          ? checkView(opened.lastCheck, opened)
                          : { state: "unchecked" }
                }
                checkAllowed={snapshot.checkAllowed}
                credentialId={
                    opened.authentication.kind === "credential"
                        ? opened.authentication.credentialId
                        : HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE
                }
                credentials={open.credentials.map(credentialOption)}
                {...(opened.defaultBranch ? { defaultBranch: opened.defaultBranch } : {})}
                {...(open.error ? { error: open.error.message } : {})}
                key={opened.id}
                manage={snapshot.manage}
                name={opened.name}
                onCheck={() => store.repositoryCheck()}
                onClose={() => store.repositoryClose()}
                onCredentialChange={(credentialId) =>
                    store.repositoryCredentialUpdate(credentialIdOf(credentialId))
                }
                {...(onSecretsOpen
                    ? {
                          onSecretsOpen: () => {
                              store.repositoryClose();
                              onSecretsOpen();
                          },
                      }
                    : {})}
                onDefaultBranchChange={(branch) => store.repositoryDefaultBranchUpdate(branch)}
                onDelete={() => store.repositoryDelete()}
                onNameSave={(name) => store.repositoryNameSave(name)}
                {...appPolicyNoticeField(props.policies, "repository", opened.id, opened.policy)}
                {...(managedBy ? { plugin: managedBy } : {})}
                saving={open.saving}
                ssh={opened.transport === "ssh"}
                url={opened.url}
                {...(icons?.everywhereOffered()
                    ? {
                          icon: {
                              face: opened.avatar
                                  ? {
                                        imageUrl: opened.avatar.url,
                                        ...(opened.avatar.icon
                                            ? {
                                                  imageTile: happyAgentEntityTile(
                                                      opened.avatar.icon,
                                                  ),
                                              }
                                            : {}),
                                    }
                                  : { placeholderSeed: opened.id },
                              ...(opened.canEdit === undefined ? {} : { editable: opened.canEdit }),
                              onEdit: (at) =>
                                  icons.pickerOpen(
                                      {
                                          kind: "repository",
                                          repositoryId: opened.id,
                                          name: opened.name,
                                          avatar: opened.avatar,
                                      },
                                      at,
                                      opened.avatar?.icon ?? opened.avatar !== null,
                                  ),
                          },
                      }
                    : {})}
            />
        ) : null;
    return (
        <>
            {dialog}
            {icons ? (
                <AppEntityIconPicker
                    store={icons}
                    {...(props.pictureCrop ? { pictureCrop: props.pictureCrop } : {})}
                    {...(opened && snapshot.manage
                        ? { onRename: (name: string) => store.repositoryNameSave(name) }
                        : {})}
                />
            ) : null}
        </>
    );
}

/** The branches read for a repository, or its default one until they are. */
export function branchesOf(
    snapshot: HappyAgentRepositoriesSnapshot,
    repository: HappyAgentRepository,
): readonly string[] {
    const names = snapshot.branches.get(repository.id)?.names ?? [];
    if (names.length > 0) return names;
    return repository.defaultBranch ? [repository.defaultBranch] : [];
}

function pluginMethodLabel(method: HappyAgentRepositoryPluginMethod): string {
    const words = t().app.repositories;
    const labels: Record<HappyAgentRepositoryPluginMethod, string> = {
        github_app: "GitHub App",
        token: words.token,
        ssh_key: words.sshKey,
        password: words.password,
    };
    return labels[method];
}

/** The plugin that signs in for a repository, named from the team's plugins; nothing for any other. */
function pluginOf(
    repository: HappyAgentRepository,
    plugins: HappyAgentPluginsSnapshot,
    onPluginOpen: ((pluginId: string) => void) | undefined,
): HappyAgentRepositoryPlugin | undefined {
    const authentication = repository.authentication;
    if (authentication.kind !== "plugin") return undefined;
    const pluginId = authentication.plugin.id;
    const plugin = plugins.plugins.find((candidate) => candidate.id === pluginId);
    const installation = plugins.installations.find(
        (candidate) => candidate.id === authentication.plugin.installationId,
    );
    const detail = [
        authentication.method ? pluginMethodLabel(authentication.method) : undefined,
        authentication.account ?? undefined,
    ]
        .filter(Boolean)
        .join(" · ");
    return {
        name: plugin?.name ?? installation?.name ?? pluginId,
        image: installation?.image ?? plugin?.image ?? null,
        ...(detail ? { detail } : {}),
        status: authentication.status,
        ...(authentication.account ? { account: authentication.account } : {}),
        // Only a plugin this server still offers has a page to open.
        ...(plugin && onPluginOpen ? { onOpen: () => onPluginOpen(pluginId) } : {}),
    };
}

function credentialIdOf(value: string): string | null {
    return value === HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE ? null : value;
}

function credentialOption(
    credential: HappyAgentRepositoryCredential,
): HappyAgentRepositoryCredentialOption {
    return { id: credential.id, label: `${credential.name} · ${credential.server}` };
}

/** What a check found, in the words the dialogs show. */
function checkView(
    check: NonNullable<HappyAgentRepository["lastCheck"]>,
    repository: HappyAgentRepository | undefined,
): HappyAgentRepositoryCheck {
    if (check.ok === false)
        return {
            state: "failed",
            title: t().app.repositories.unreachableTitle,
            message: check.error?.message || t().app.repositories.unreachable,
        };
    const when = checkedWhen(check.checkedAt);
    if (check.ok === null)
        return {
            state: "partial",
            summary: t().app.repositories.sshChecked({ when }),
        };
    const branch = check.defaultBranch ?? repository?.defaultBranch;
    return {
        state: "ok",
        summary: [
            branch ? t().app.repositories.defaultBranch({ branch }) : undefined,
            check.branches === null
                ? undefined
                : t().app.repositories.branches({ count: check.branches }),
            when,
        ]
            .filter(Boolean)
            .join(" · "),
    };
}

function checkedWhen(at: number): string {
    const words = t().app.repositories;
    if (at <= 0) return words.checked;
    const minutes = Math.round((Date.now() - at) / 60_000);
    if (minutes < 1) return words.checkedJustNow;
    if (minutes < 60) return words.checkedMinutesAgo({ count: minutes });
    return words.checkedOn({ date: formatDate(at, { month: "short", day: "numeric" }) });
}
