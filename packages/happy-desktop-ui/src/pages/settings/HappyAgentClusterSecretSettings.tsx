import { t } from "happy-desktop-i18n";
import { useRef, useState, useSyncExternalStore } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { IconTile } from "../../IconTile";
import { Spinner } from "../../Spinner";
import {
    HappyAgentClusterSecretCreateDialog,
    HappyAgentClusterSecretDeleteDialog,
    HappyAgentClusterSecretEditDialog,
    HappyAgentClusterSecretMoveDialog,
    type HappyAgentClusterSecretOwnerMove,
    type HappyAgentClusterSecretSectionId,
} from "./HappyAgentClusterSecretDialogs";
import type { HappyAgentClusterSecretAgentChoice } from "./HappyAgentClusterSecretAgentsPanel";
import type { HappyAgentClusterSecretCode } from "./HappyAgentClusterSecretCodePanel";
import {
    happyAgentClusterSecretExpirySoon,
    happyAgentClusterSecretExpiryText,
    type HappyAgentClusterSecretClock,
} from "./happyAgentClusterSecretExpiry";
import {
    HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT,
    happyAgentClusterSecretSummary,
    type HappyAgentClusterSecretCreateDraft,
    type HappyAgentClusterSecretCreateInput,
    type HappyAgentClusterSecretDetails,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretScope,
    type HappyAgentClusterSecretUpdateInput,
    type HappyAgentClusterSecretUse,
} from "./happyAgentClusterSecretDraft";
import { HappyAgentPolicyBadge, type HappyAgentPolicyNotice } from "./HappyAgentPolicyNotices";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** An agent a secret names, by its title where the reader may see it. */
export interface HappyAgentClusterSecretAgent {
    readonly id: string;
    readonly name?: string;
}

/** Which agents a secret is given to, as the reader may see them. */
export interface HappyAgentClusterSecretReach {
    /**
     * An agent secret's owner first, then the subagents it shares it with; a
     * global secret's agent grants.
     */
    readonly agents: readonly (HappyAgentClusterSecretAgent & {
        readonly via: "grant" | "owner" | "share";
    })[];
    /** Grants in Surfaces the reader may not see: counted, never named. */
    readonly hidden: number;
}

/** One catalog secret as the list shows it. Its value is never part of it. */
export type HappyAgentClusterSecretRow = HappyAgentClusterSecretDetails & {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly scope: HappyAgentClusterSecretScope;
    /** `agent` exactly when the scope is `agent`. */
    readonly owner: HappyAgentClusterSecretOwner | "agent";
    readonly reach: HappyAgentClusterSecretReach;
    /** When the cluster deletes it, in epoch milliseconds on the reader's clock. */
    readonly expiresAt?: number;
    readonly access: {
        readonly use: boolean;
        readonly manage: boolean;
        readonly attach: boolean;
        /** All a person may do with an agent's secret is delete it. */
        readonly delete: boolean;
    };
    readonly uses: readonly HappyAgentClusterSecretUse[];
    /** What the policies covering it decided; absent where none covers it. */
    readonly policy?: HappyAgentPolicyNotice;
    /** Every change is made against this version, the one its form was opened at. */
    readonly version: string;
    /** Already localized by the application boundary. */
    readonly updatedAt: string;
};

/** Which dialog is open; a fixture may open one on first render. */
export type HappyAgentClusterSecretDialog =
    | {
          readonly kind: "create";
          readonly draft?: HappyAgentClusterSecretCreateDraft;
          readonly attempted?: boolean;
          readonly valuesShown?: boolean;
      }
    | {
          readonly kind: "edit";
          readonly secretId: string;
          readonly replacing?: boolean;
          readonly section?: HappyAgentClusterSecretSectionId;
      }
    | { readonly kind: "delete"; readonly secretId: string; readonly version: string }
    | { readonly kind: "move"; readonly secretId: string; readonly version: string };

export interface HappyAgentClusterSecretSettingsProps {
    readonly loading?: boolean;
    readonly error?: string;
    readonly unavailable?: string;
    readonly secrets: readonly HappyAgentClusterSecretRow[];
    /** The owners the reader's role may create a secret for; empty hides creating. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    /** Whether the server keeps OIDC identities; the type is not offered without it. */
    readonly oidc?: boolean;
    /** What expiry countdowns read; one clock ticks every row, and only while one expires. */
    readonly clock: HappyAgentClusterSecretClock;
    readonly initialDialog?: HappyAgentClusterSecretDialog;
    /** Told when a dialog closes, so a page that opened one by its address can leave it. */
    onDialogClose?(): void;
    /** Creates it, and gives its ID when known: an identity's details open on it, for its trust rule. */
    onSecretCreate(input: HappyAgentClusterSecretCreateInput): Promise<string | undefined | void>;
    onSecretUpdate(
        secretId: string,
        version: string,
        input: HappyAgentClusterSecretUpdateInput,
    ): Promise<void>;
    onSecretDelete(secretId: string, version: string): Promise<void>;
    /** Moves a secret to the team or makes it the reader's own; rejects with the server's reason. */
    onSecretOwnerChange?(
        secretId: string,
        version: string,
        owner: HappyAgentClusterSecretOwner,
    ): Promise<void>;
    /**
     * Gives a secret to an agent and takes it back; each rejects with the
     * server's reason. Without them, nothing offers it.
     */
    readonly agents?: {
        /** The bots and tasks the reader may see. */
        choicesRead(): Promise<readonly HappyAgentClusterSecretAgentChoice[]>;
        attach(secretId: string, agentId: string): Promise<void>;
        detach(secretId: string, agentId: string): Promise<void>;
    };
    /** A 2FA secret's current code, on the reader's clock; without it no code is offered. */
    onSecretCodeRead?(secretId: string): Promise<HappyAgentClusterSecretCode>;
}

/**
 * Settings › Secrets on Happy Cloud: the organization's typed catalog of
 * endpoints, git credentials, SSH keys, environment bundles and 2FA keys, grouped by
 * who may see each, the whole cluster or one agent, with the agents each is
 * given to.
 */
export function HappyAgentClusterSecretSettings(props: HappyAgentClusterSecretSettingsProps) {
    const [dialog, setDialog] = useState(props.initialDialog);
    const expiring = props.secrets.some((secret) => secret.expiresAt !== undefined);
    // One subscription for the whole list, and none while nothing expires.
    const now = useSyncExternalStore(
        expiring ? props.clock.subscribe : clockStill,
        props.clock.get,
        props.clock.get,
    );
    const groups = scopeGroups()
        .map((group) => ({
            ...group,
            secrets: props.secrets.filter((secret) => secret.scope === group.scope),
        }))
        .filter((group) => group.secrets.length > 0);
    /* The identity just created, whose details take the form's place. */
    const created = useRef<string>(undefined);
    const close = () => {
        const secretId = created.current;
        created.current = undefined;
        if (secretId !== undefined) {
            setDialog({ kind: "edit", secretId });
            return;
        }
        setDialog(undefined);
        props.onDialogClose?.();
    };
    const open = dialog?.kind === "create" ? undefined : dialog;
    const opened = open ? props.secrets.find((secret) => secret.id === open.secretId) : undefined;
    const canCreate = props.owners.length > 0;
    const move = opened ? happyAgentClusterSecretOwnerMove(opened, props.owners) : undefined;
    const words = t().settingsAccess.clusterSecrets;
    const createButton = (
        <Button
            disabled={props.unavailable !== undefined}
            icon="plus"
            onClick={() => setDialog({ kind: "create" })}
            size="small"
            title={props.unavailable}
            variant="secondary"
        >
            {t().settingsAccess.secrets.newSecret}
        </Button>
    );
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title={words.reconnecting}>
                    {props.unavailable}
                </Banner>
            ) : null}
            {props.error ? (
                <Banner tone="danger" title={t().settingsAccess.secrets.unavailable}>
                    {props.error}
                </Banner>
            ) : props.loading ? (
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>{t().settingsAccess.secrets.reading}</span>
                </Box>
            ) : props.secrets.length === 0 ? (
                <Box className="happy-agent-cluster-secrets__empty">
                    <EmptyState
                        description={canCreate ? words.emptyCanCreate : words.emptyCannotCreate}
                        icon="lock"
                        title={t().settingsAccess.secrets.empty}
                        {...(canCreate
                            ? {
                                  action: {
                                      label: t().settingsAccess.secrets.newSecret,
                                      icon: "plus",
                                      onClick: () => setDialog({ kind: "create" }),
                                  },
                              }
                            : {})}
                    />
                </Box>
            ) : (
                groups.map((group, index) => (
                    <HappyAgentSettingsSection
                        description={group.description}
                        key={group.scope}
                        title={group.title}
                    >
                        <Box
                            className="happy-agent-cluster-secrets__list"
                            data-happy-desktop-ui="happy-agent-cluster-secrets-list"
                            data-scope={group.scope}
                        >
                            {group.secrets.map((secret) => (
                                <SecretRow
                                    key={secret.id}
                                    now={now}
                                    onOpen={() => setDialog({ kind: "edit", secretId: secret.id })}
                                    secret={secret}
                                />
                            ))}
                        </Box>
                        {canCreate && index === groups.length - 1 ? (
                            <Box className="happy-agent-cluster-secrets__actions">
                                {createButton}
                            </Box>
                        ) : null}
                    </HappyAgentSettingsSection>
                ))
            )}
            {dialog?.kind === "create" ? (
                <HappyAgentClusterSecretCreateDialog
                    {...(dialog.draft ? { initialDraft: dialog.draft } : {})}
                    {...(dialog.attempted ? { initialAttempted: true } : {})}
                    {...(dialog.valuesShown ? { initialValuesShown: true } : {})}
                    onClose={close}
                    onSubmit={async (input) => {
                        const secretId = await props.onSecretCreate(input);
                        if (input.type === "oidc" && secretId) created.current = secretId;
                    }}
                    {...(props.oidc ? { oidc: true } : {})}
                    owners={props.owners}
                    {...(props.unavailable ? { unavailable: props.unavailable } : {})}
                />
            ) : null}
            {open?.kind === "edit" && opened ? (
                <HappyAgentClusterSecretEditDialog
                    {...(open.replacing ? { initialReplacing: true } : {})}
                    {...(open.section ? { initialSection: open.section } : {})}
                    key={opened.id}
                    now={now}
                    onClose={close}
                    onDeleteOpen={(version) =>
                        setDialog({ kind: "delete", secretId: opened.id, version })
                    }
                    onSave={(version, input) => props.onSecretUpdate(opened.id, version, input)}
                    secret={opened}
                    {...(props.onSecretCodeRead
                        ? {
                              code: {
                                  clock: props.clock,
                                  read: () =>
                                      props.onSecretCodeRead?.(opened.id) ??
                                      Promise.reject(new Error(words.noCodes)),
                              },
                          }
                        : {})}
                    {
                        /* Only identities are given to agents by hand for now; the panel takes any type. */
                        ...(props.agents && opened.type === "oidc" && opened.scope === "global"
                            ? {
                                  agents: {
                                      choicesRead: props.agents.choicesRead,
                                      attach: (agentId: string) =>
                                          props.agents?.attach(opened.id, agentId) ??
                                          Promise.resolve(),
                                      detach: (agentId: string) =>
                                          props.agents?.detach(opened.id, agentId) ??
                                          Promise.resolve(),
                                  },
                              }
                            : {})
                    }
                    {...(props.onSecretOwnerChange && move
                        ? {
                              ownerMove: move,
                              onOwnerMoveOpen: (version: string) =>
                                  setDialog({ kind: "move", secretId: opened.id, version }),
                          }
                        : {})}
                    {...(props.unavailable ? { unavailable: props.unavailable } : {})}
                />
            ) : null}
            {open?.kind === "delete" && opened ? (
                <HappyAgentClusterSecretDeleteDialog
                    agent={opened.scope === "agent"}
                    name={opened.name}
                    {...(opened.type === "oidc" ? { oidc: true } : {})}
                    onClose={() => setDialog({ kind: "edit", secretId: opened.id })}
                    onDelete={() => props.onSecretDelete(opened.id, open.version)}
                />
            ) : null}
            {open?.kind === "move" && opened && move && props.onSecretOwnerChange ? (
                <HappyAgentClusterSecretMoveDialog
                    name={opened.name}
                    {...(opened.type === "oidc" ? { oidc: true } : {})}
                    onClose={() =>
                        setDialog({ kind: "edit", secretId: opened.id, section: "access" })
                    }
                    onMove={() =>
                        props.onSecretOwnerChange?.(opened.id, open.version, move.owner) ??
                        Promise.resolve()
                    }
                    owner={move.owner}
                />
            ) : null}
        </>
    );
}

const clockStill = () => () => undefined;

/** The list's groups, in the order they are shown; an empty group is left out. */
function scopeGroups(): readonly {
    readonly scope: HappyAgentClusterSecretScope;
    readonly title: string;
    readonly description: string;
}[] {
    const words = t().settingsAccess.clusterSecrets;
    return [
        {
            scope: "global",
            title: words.everyoneTitle,
            description: words.everyoneDescription,
        },
        {
            scope: "agent",
            title: words.agentsTitle,
            description: words.agentsDescription,
        },
    ];
}

/** Whose a secret is; the group it is listed in says who may see it. */
export function happyAgentClusterSecretOwnerText(secret: HappyAgentClusterSecretRow): string {
    const words = t().settingsAccess.clusterSecrets;
    if (secret.owner === "agent") {
        const owner = secret.reach.agents.find((agent) => agent.via === "owner");
        return owner ? agentName(owner) : words.anAgent;
    }
    return secret.owner === "me" ? words.personal : words.team;
}

/**
 * Where a secret may move: a personal one to the team, a team one to the
 * reader's own. The server decides; this says up front what it would refuse.
 */
export function happyAgentClusterSecretOwnerMove(
    secret: HappyAgentClusterSecretRow,
    owners: readonly HappyAgentClusterSecretOwner[],
): HappyAgentClusterSecretOwnerMove | undefined {
    const words = t().settingsAccess.clusterSecrets;
    if (secret.scope === "agent" || secret.owner === "agent") return undefined;
    if (secret.owner === "me")
        return owners.includes("team")
            ? { owner: "team" }
            : {
                  owner: "team",
                  unavailable: words.moveNoTeam,
              };
    if (!secret.access.manage || !owners.includes("team"))
        return {
            owner: "me",
            unavailable: words.moveNoManage,
        };
    if (!owners.includes("me")) return { owner: "me", unavailable: words.moveNoPersonal };
    return { owner: "me" };
}

export function agentName(agent: HappyAgentClusterSecretAgent): string {
    return agent.name ?? t().settingsAccess.clusterSecrets.agentId({ id: agent.id.slice(0, 8) });
}

/** How many names a row shows before it counts the rest. */
const REACH_NAMES_SHOWN = 3;

/**
 * Who has a secret, on one line: a global secret's agents, an
 * agent secret's subagents. A grant in a Surface the reader can't see is
 * counted with the rest, never named.
 */
export function happyAgentClusterSecretReachText(secret: HappyAgentClusterSecretRow): string {
    const { reach } = secret;
    const agents = reach.agents.filter((agent) =>
        secret.scope === "agent" ? agent.via === "share" : agent.via === "grant",
    );
    const shown = agents.slice(0, REACH_NAMES_SHOWN).map(agentName);
    const more = agents.length - shown.length + reach.hidden;
    const words = t().settingsAccess.clusterSecrets;
    const names = [
        shown.join(t().settingsAccess.list.separator),
        more > 0 ? `+${String(more)}` : "",
    ]
        .filter(Boolean)
        .join(" ");
    if (secret.scope === "agent") return names ? words.sharedWith({ names }) : words.notShared;
    return names ? words.givenTo({ names }) : words.notGiven;
}

function SecretRow(props: {
    readonly secret: HappyAgentClusterSecretRow;
    readonly now: number;
    onOpen(): void;
}) {
    const { secret, now } = props;
    const words = t().settingsAccess.clusterSecrets;
    const expired = secret.expiresAt !== undefined && secret.expiresAt <= now;
    return (
        <button
            className="happy-agent-cluster-secrets__row"
            data-expired={expired ? "" : undefined}
            data-happy-desktop-ui="happy-agent-cluster-secret"
            onClick={props.onOpen}
            type="button"
        >
            <IconTile
                icon={HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[secret.type].icon}
                tone={TYPE_TONE[secret.type]}
            />
            <span className="happy-agent-cluster-secrets__text">
                <span className="happy-agent-cluster-secrets__name">{secret.name}</span>
                <span className="happy-agent-cluster-secrets__meta">
                    {[
                        HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT[secret.type].label,
                        happyAgentClusterSecretSummary(secret),
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
                <span
                    className="happy-agent-cluster-secrets__reach"
                    data-happy-desktop-ui="happy-agent-cluster-secret-reach"
                >
                    {happyAgentClusterSecretReachText(secret)}
                </span>
            </span>
            {secret.policy ? <HappyAgentPolicyBadge actions={secret.policy.actions} /> : null}
            <span className="happy-agent-cluster-secrets__access">
                <span className="happy-agent-cluster-secrets__owner">
                    {happyAgentClusterSecretOwnerText(secret)}
                </span>
                {secret.expiresAt === undefined ? (
                    <span className="happy-agent-cluster-secrets__can">
                        {secret.access.manage
                            ? words.youManage
                            : secret.access.use
                              ? words.youCanUse
                              : secret.access.delete
                                ? words.youCanDelete
                                : words.viewOnly}
                    </span>
                ) : (
                    <span
                        className="happy-agent-cluster-secrets__expiry"
                        data-happy-desktop-ui="happy-agent-cluster-secret-expiry"
                        data-soon={
                            happyAgentClusterSecretExpirySoon(secret.expiresAt, now)
                                ? ""
                                : undefined
                        }
                    >
                        {happyAgentClusterSecretExpiryText(secret.expiresAt, now)}
                    </span>
                )}
            </span>
            <Icon name="chevron-right" size={14} />
        </button>
    );
}

const TYPE_TONE = {
    endpoint: "blue",
    git_credential: "orange",
    ssh_key: "gray",
    environment: "green",
    totp: "indigo",
    oidc: "teal",
} as const;
