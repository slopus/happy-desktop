import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import type { HappyAgentPolicy } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { Icon } from "../../Icon";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ModalSections, type ModalSection } from "../../ModalSections";
import { SecretValueField } from "../../SecretValueField";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import type { HappyAgentClusterSecretOwner } from "./happyAgentClusterSecretDraft";
import { HappyAgentPolicySection } from "./HappyAgentPolicyNotices";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One HTTP service a tunnel exposes, as the list shows it. */
export interface HappyAgentTunnelRouteRow {
    /** The endpoint secret the route is. */
    readonly secretId: string;
    readonly name: string;
    /** The DNS name agents use. */
    readonly host: string;
    /** Already worded, for example "http://127.0.0.1:3000". */
    readonly upstream: string;
    /** Whether the proxy adds a header credential. */
    readonly credential: boolean;
    /** Whose it is; absent where the server doesn't say. */
    readonly owner?: HappyAgentClusterSecretOwner;
    /** Whether agents' commands may use it; absent, as `models` is, on a server from before models could. */
    readonly commands?: boolean;
    /** Whether custom model providers may go through it. */
    readonly models?: boolean;
    /** Whether the reader may change it, such as who uses it. */
    readonly manage?: boolean;
    /** Whether the reader may use it. */
    readonly use?: boolean;
}

/** One tunnel, as the list shows it. */
export interface HappyAgentTunnelRow {
    readonly id: string;
    readonly name: string;
    readonly status: "online" | "offline";
    /**
     * Already worded, for example "db-gw.acme.internal · Linux x86_64 ·
     * happy-tunnel 0.3.1"; absent before the tunnel machine first reports.
     */
    readonly detail?: string;
    /** Already worded, for example "Last seen 3 min ago"; absent while online. */
    readonly lastSeen?: string;
    /** What its machine calls itself; absent before it first reports. */
    readonly hostname?: string;
    /** Who added it; absent where the server doesn't name them. */
    readonly addedBy?: string;
    /** The tunnel machine's own allow rules, such as `10.0.0.0/8:443`. */
    readonly allow: readonly string[];
    readonly routes: readonly HappyAgentTunnelRouteRow[];
    /** Whether the reader may rename and revoke it, and add and remove its routes. */
    readonly manage: boolean;
    /** Whether the reader may reach its routes. */
    readonly use: boolean;
}

/** The sections of a tunnel's dialog. */
export type HappyAgentTunnelSectionId = "general" | "routes";

/** A tunnel's name as typed in its dialog, until it is saved. */
export interface HappyAgentTunnelRenameView {
    readonly tunnelId: string;
    readonly name: string;
    readonly saving: boolean;
    /** Why the last save did not go through. */
    readonly error?: string;
}

export interface HappyAgentTunnelsSettingsProps {
    /** The tunnel whose dialog is open on first render, for fixtures. */
    readonly initialOpen?: {
        readonly tunnelId: string;
        readonly section?: HappyAgentTunnelSectionId;
    };
    /**
     * A dialog about the open tunnel, such as adding a route, is up: it takes
     * the place of the tunnel's own, which comes back as it was.
     */
    readonly covered?: boolean;
    /** The name being typed; absent while none is. */
    readonly rename?: HappyAgentTunnelRenameView;
    readonly loading: boolean;
    readonly error?: string;
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    readonly tunnels: readonly HappyAgentTunnelRow[];
    /** Whether the reader may add a tunnel; each row says what they may do with it. */
    readonly add: boolean;
    /** Whether the reader may create a route's endpoint secret at all. */
    readonly routes: boolean;
    /** The policies about tunnels; absent where none is. */
    readonly policies?: readonly HappyAgentPolicy[];
    onTunnelAdd: () => void;
    onTunnelNameChange: (tunnelId: string, name: string) => void;
    /** Saves the name being typed. */
    onTunnelNameSave: () => void;
    /** Told when a tunnel's dialog closes, so a name not saved is let go. */
    onTunnelClose: () => void;
    onTunnelRemove: (tunnelId: string) => void;
    onRouteAdd: (tunnelId: string) => void;
    /** Opens a route's endpoint secret in Settings › Secrets. */
    onRouteOpen: (secretId: string) => void;
    onRouteRemove: (tunnelId: string, secretId: string) => void;
    /** The route whose use by models is being changed, or why that was refused. */
    readonly modelsChange?: { readonly secretId: string; readonly error?: string };
    /** Lets models use a route, or no longer. */
    onRouteModelsChange?: (tunnelId: string, secretId: string, models: boolean) => void;
}

/** Whether a tunnel is connected, a dot and its word. */
export function HappyAgentTunnelStatus(props: { readonly status: HappyAgentTunnelRow["status"] }) {
    return (
        <span className="happy-agent-tunnels__status" data-status={props.status}>
            <span className="happy-agent-tunnels__dot" />
            {t().settingsAccess.tunnels.status({ status: props.status })}
        </span>
    );
}

function HappyAgentTunnelRoute(props: {
    readonly tunnelId: string;
    readonly route: HappyAgentTunnelRouteRow;
    readonly removable: boolean;
    readonly modelsSaving: boolean;
    onOpen: (secretId: string) => void;
    onRemove: (tunnelId: string, secretId: string) => void;
    onModelsChange?: ((tunnelId: string, secretId: string, models: boolean) => void) | undefined;
}) {
    const words = t().settingsAccess.tunnels;
    const route = props.route;
    const credential = route.credential
        ? words.routeWithCredential({ name: route.name })
        : words.routeNoCredential({ name: route.name });
    const used =
        route.models === undefined
            ? undefined
            : route.models
              ? words.usedBy({ used: route.commands ? "both" : "models" })
              : words.usedBy({ used: "commands" });
    // A route only models use has no other use to fall back to: it is removed instead.
    const changeable =
        route.models !== undefined && route.manage === true && !(route.models && !route.commands);
    return (
        <Box className="happy-agent-tunnels__route" data-happy-desktop-ui="tunnel-route">
            <span className="happy-agent-tunnels__text">
                <span className="happy-agent-tunnels__route-line">
                    <code className="happy-agent-tunnels__host" title={route.host}>
                        {route.host}
                    </code>
                    <span
                        aria-label={words.routeTo}
                        className="happy-agent-tunnels__arrow"
                        role="img"
                    >
                        →
                    </span>
                    <code className="happy-agent-tunnels__upstream" title={route.upstream}>
                        {route.upstream}
                    </code>
                </span>
                <span className="happy-agent-tunnels__meta">{credential}</span>
                {/* Its own line, so allowing models never makes the row taller. */}
                {used === undefined ? null : (
                    <span className="happy-agent-tunnels__meta">{used}</span>
                )}
            </span>
            <span className="happy-agent-tunnels__row-actions">
                {changeable && props.onModelsChange ? (
                    <Button
                        loading={props.modelsSaving}
                        onClick={() =>
                            props.onModelsChange?.(props.tunnelId, route.secretId, !route.models)
                        }
                        size="small"
                        variant="ghost"
                    >
                        {route.models ? words.stopModels : words.allowModels}
                    </Button>
                ) : null}
                <Button onClick={() => props.onOpen(route.secretId)} size="small" variant="ghost">
                    {words.secret}
                </Button>
                {props.removable ? (
                    <Button
                        onClick={() => props.onRemove(props.tunnelId, route.secretId)}
                        size="small"
                        variant="ghost"
                    >
                        {t().common.action.remove}
                    </Button>
                ) : null}
            </span>
        </Box>
    );
}

/** One tunnel in the list; pressing it opens its dialog. */
function HappyAgentTunnelItem(props: {
    readonly tunnel: HappyAgentTunnelRow;
    onOpen: (tunnelId: string) => void;
}) {
    const words = t().settingsAccess.tunnels;
    const tunnel = props.tunnel;
    const meta = [
        tunnel.detail ?? words.notReported,
        tunnel.lastSeen,
        words.routeCount({ count: tunnel.routes.length }),
    ]
        .filter(Boolean)
        .join(" · ");
    return (
        <button
            className="happy-agent-tunnels__tunnel"
            data-happy-desktop-ui="tunnel"
            onClick={() => props.onOpen(tunnel.id)}
            type="button"
        >
            <IconTile ionicon="git-network-outline" tone="red" />
            <span className="happy-agent-tunnels__text">
                <span className="happy-agent-tunnels__name" title={tunnel.name}>
                    {tunnel.name}
                </span>
                <span className="happy-agent-tunnels__meta" title={meta}>
                    {meta}
                </span>
            </span>
            <HappyAgentTunnelStatus status={tunnel.status} />
            <Icon name="chevron-right" size={14} />
        </button>
    );
}

/**
 * One tunnel, in sections: its name, machine and allow rules with revoking it,
 * and the routes through it.
 */
function HappyAgentTunnelDialog(props: {
    readonly tunnel: HappyAgentTunnelRow;
    readonly section: HappyAgentTunnelSectionId;
    readonly settings: HappyAgentTunnelsSettingsProps;
    onSectionChange: (section: HappyAgentTunnelSectionId) => void;
    onClose: () => void;
}) {
    const sectionWords = t().settingsAccess.dialogSections;
    const { tunnel, settings, section } = props;
    const sections: readonly (ModalSection & { readonly id: HappyAgentTunnelSectionId })[] = [
        { id: "general", label: sectionWords.general, icon: "settings" },
        { id: "routes", label: sectionWords.routes, icon: "swap" },
    ];
    const rename = settings.rename?.tunnelId === tunnel.id ? settings.rename : undefined;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal fill icon="link" onClose={props.onClose} size="sections" title={tunnel.name}>
                <ModalSections
                    activeSectionId={section}
                    label={sectionWords.label}
                    onSectionSelect={(id) => {
                        const next = sections.find((candidate) => candidate.id === id);
                        if (next) props.onSectionChange(next.id);
                    }}
                    sections={sections}
                >
                    <Box
                        className="happy-agent-tunnels__section"
                        data-happy-desktop-ui="tunnel-detail"
                        data-section={section}
                    >
                        {settings.actionNotice ? (
                            <Banner tone="info">{settings.actionNotice}</Banner>
                        ) : null}
                        {section === "general" ? (
                            <HappyAgentTunnelGeneral
                                onNameChange={(name) =>
                                    settings.onTunnelNameChange(tunnel.id, name)
                                }
                                onNameSave={settings.onTunnelNameSave}
                                onRemove={() => settings.onTunnelRemove(tunnel.id)}
                                tunnel={tunnel}
                                {...(rename ? { rename } : {})}
                            />
                        ) : (
                            <HappyAgentTunnelRoutes
                                add={tunnel.manage && settings.routes}
                                onAdd={() => settings.onRouteAdd(tunnel.id)}
                                onOpen={settings.onRouteOpen}
                                onRemove={settings.onRouteRemove}
                                onModelsChange={settings.onRouteModelsChange}
                                modelsChange={settings.modelsChange}
                                tunnel={tunnel}
                            />
                        )}
                    </Box>
                </ModalSections>
            </Modal>
        </ModalOverlay>
    );
}

/** What the tunnel is: its name, its machine and what that allows, and revoking it. */
function HappyAgentTunnelGeneral(props: {
    readonly tunnel: HappyAgentTunnelRow;
    readonly rename?: HappyAgentTunnelRenameView;
    onNameChange: (name: string) => void;
    onNameSave: () => void;
    onRemove: () => void;
}) {
    const words = t().settingsAccess.tunnels;
    const { tunnel, rename } = props;
    const name = rename?.name ?? tunnel.name;
    const saving = rename?.saving === true;
    return (
        <>
            {rename?.error ? (
                <Banner tone="danger" title={words.notSaved}>
                    {rename.error}
                </Banner>
            ) : null}
            {tunnel.manage ? (
                <FormRow
                    control={
                        <Box className="happy-agent-tunnels__rename">
                            <TextField
                                aria-label={t().common.word.name}
                                disabled={saving}
                                fullWidth
                                onSubmit={props.onNameSave}
                                onValueChange={props.onNameChange}
                                value={name}
                            />
                            <Button
                                disabled={name.trim() === tunnel.name}
                                loading={saving}
                                onClick={props.onNameSave}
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
                control={<HappyAgentTunnelStatus status={tunnel.status} />}
                description={[tunnel.detail ?? words.notReported, tunnel.lastSeen]
                    .filter(Boolean)
                    .join(" · ")}
                label={words.machine}
            />
            <FormRow
                className="happy-agent-tunnels__allow-row"
                control={
                    <Box
                        className="happy-agent-tunnels__allow"
                        data-happy-desktop-ui="tunnel-allow"
                    >
                        {tunnel.allow.length === 0 ? (
                            <span className="happy-agent-tunnels__meta">{words.noAllowRules}</span>
                        ) : (
                            tunnel.allow.map((rule) => (
                                <code className="happy-agent-tunnels__rule" key={rule}>
                                    {rule}
                                </code>
                            ))
                        )}
                    </Box>
                }
                label={words.allows}
            />
            {tunnel.manage ? (
                <FormRow
                    control={
                        <Button
                            disabled={saving}
                            onClick={props.onRemove}
                            size="small"
                            variant="danger"
                        >
                            {words.revoke}
                        </Button>
                    }
                    description={words.revokeNote}
                    label={words.revokeTunnel}
                />
            ) : null}
        </>
    );
}

/** The routes through the tunnel, each an endpoint secret, and adding one. */
function HappyAgentTunnelRoutes(props: {
    readonly tunnel: HappyAgentTunnelRow;
    /** Whether the reader may add one. */
    readonly add: boolean;
    onAdd: () => void;
    onOpen: (secretId: string) => void;
    onRemove: (tunnelId: string, secretId: string) => void;
    readonly modelsChange: HappyAgentTunnelsSettingsProps["modelsChange"];
    onModelsChange: HappyAgentTunnelsSettingsProps["onRouteModelsChange"];
}) {
    const words = t().settingsAccess.tunnels;
    const tunnel = props.tunnel;
    const change = tunnel.routes.some((route) => route.secretId === props.modelsChange?.secretId)
        ? props.modelsChange
        : undefined;
    return (
        <>
            {change?.error ? (
                <Banner title={words.modelsNotChanged} tone="danger">
                    {change.error}
                </Banner>
            ) : null}
            {tunnel.use ? null : (
                <span className="happy-agent-tunnels__hint">{words.cannotUse}</span>
            )}
            <Box className="happy-agent-tunnels__routes" data-happy-desktop-ui="tunnel-routes">
                {tunnel.routes.length === 0 ? (
                    <span className="happy-agent-tunnels__none">{words.noRoutes}</span>
                ) : (
                    tunnel.routes.map((route) => (
                        <HappyAgentTunnelRoute
                            key={route.secretId}
                            modelsSaving={
                                change?.secretId === route.secretId && change.error === undefined
                            }
                            onModelsChange={props.onModelsChange}
                            onOpen={props.onOpen}
                            onRemove={props.onRemove}
                            removable={tunnel.manage}
                            route={route}
                            tunnelId={tunnel.id}
                        />
                    ))
                )}
            </Box>
            {props.add ? (
                <Box className="happy-agent-tunnels__actions">
                    <Button icon="plus" onClick={props.onAdd} size="small" variant="secondary">
                        {words.addRoute}
                    </Button>
                </Box>
            ) : null}
        </>
    );
}

/**
 * Settings › Tunnels on a Happy Cloud server: each `happy-tunnel` machine that
 * dials out to the server and whether it is connected. A tunnel opens in its
 * own dialog, with its allow rules and the routes through it, each an endpoint
 * secret agents use by host name.
 */
export function HappyAgentTunnelsSettings(props: HappyAgentTunnelsSettingsProps) {
    const words = t().settingsAccess.tunnels;
    const [open, setOpen] = useState<
        { readonly tunnelId: string; readonly section: HappyAgentTunnelSectionId } | undefined
    >(props.initialOpen && { section: "general", ...props.initialOpen });
    // A tunnel revoked here or elsewhere takes its dialog with it.
    const opened = open ? props.tunnels.find((tunnel) => tunnel.id === open.tunnelId) : undefined;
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
    if (props.tunnels.length === 0)
        return (
            <Box className="happy-agent-tunnels__empty">
                <EmptyState
                    {...(props.add
                        ? {
                              action: {
                                  icon: "plus",
                                  label: words.addTunnel,
                                  onClick: props.onTunnelAdd,
                              },
                          }
                        : {})}
                    description={props.add ? words.introduction : words.introductionReadOnly}
                    icon="link"
                    title={words.empty}
                />
            </Box>
        );
    return (
        <>
            {props.actionNotice ? <Banner tone="info">{props.actionNotice}</Banner> : null}
            <HappyAgentSettingsSection description={words.introduction}>
                {props.policies ? <HappyAgentPolicySection policies={props.policies} /> : null}
                <Box className="happy-agent-tunnels__list" data-happy-desktop-ui="tunnels-list">
                    {props.tunnels.map((tunnel) => (
                        <HappyAgentTunnelItem
                            key={tunnel.id}
                            onOpen={(tunnelId) => setOpen({ tunnelId, section: "general" })}
                            tunnel={tunnel}
                        />
                    ))}
                </Box>
                {props.add ? (
                    <Box className="happy-agent-tunnels__actions">
                        <Button
                            icon="plus"
                            onClick={props.onTunnelAdd}
                            size="small"
                            variant="secondary"
                        >
                            {words.addTunnel}
                        </Button>
                    </Box>
                ) : null}
            </HappyAgentSettingsSection>
            {open && opened && !props.covered ? (
                <HappyAgentTunnelDialog
                    key={opened.id}
                    onClose={() => {
                        setOpen(undefined);
                        props.onTunnelClose();
                    }}
                    onSectionChange={(section) => setOpen({ tunnelId: opened.id, section })}
                    section={open.section}
                    settings={props}
                    tunnel={opened}
                />
            ) : null}
        </>
    );
}

/** The add-tunnel dialog's two steps: naming it, then the one-time join command. */
export type HappyAgentTunnelAddStage =
    | {
          readonly step: "naming";
          readonly name: string;
          readonly creating: boolean;
          readonly error?: string;
      }
    | {
          readonly step: "command";
          readonly name: string;
          /** The full shell line to paste on a Linux or macOS tunnel machine. */
          readonly command: string;
          /** The PowerShell line for a Windows tunnel machine; null when there is none. */
          readonly windowsCommand: string | null;
          /** Already worded, for example "Expires in 1 hour". */
          readonly expires: string;
      };

/** A tunnel that connected while one is being added. */
export interface HappyAgentTunnelJoinedRow {
    readonly tunnelId: string;
    readonly name: string;
    /** The machine it runs on, once it says. */
    readonly hostname?: string;
}

/** What is known of the tunnel the join command makes. */
export type HappyAgentTunnelJoinView =
    | { readonly state: "waiting" | "hidden" | "unknown" | "expired" }
    | { readonly state: "online"; readonly tunnel: HappyAgentTunnelJoinedRow }
    /** The server can't say which is the new one, so the person does. */
    | { readonly state: "asking"; readonly tunnels: readonly HappyAgentTunnelJoinedRow[] };

/** Under the join command: waiting for its tunnel, or which one it is. */
export function HappyAgentTunnelJoinStatus(props: {
    readonly join: HappyAgentTunnelJoinView;
    onConfirm: (tunnelId: string) => void;
}) {
    const words = t().settingsAccess.tunnels;
    const endpointWords = t().settingsGeneral.tunnelEndpoint;
    const { join } = props;
    if (join.state === "asking")
        return (
            <Box
                className="happy-agent-tunnels__joining-ask"
                data-happy-desktop-ui="tunnel-joining"
                role="status"
            >
                <p className="happy-agent-tunnels__note">
                    {join.tunnels.length === 1 ? words.joinAskOne : words.joinAskMany}
                </p>
                {join.tunnels.map((tunnel) => (
                    <Box className="happy-agent-tunnels__joining" key={tunnel.tunnelId}>
                        <span className="happy-agent-tunnels__joining-name">
                            {tunnel.hostname && tunnel.hostname !== tunnel.name
                                ? `${tunnel.name} · ${tunnel.hostname}`
                                : tunnel.name}
                        </span>
                        <Button
                            onClick={() => props.onConfirm(tunnel.tunnelId)}
                            size="small"
                            variant="secondary"
                        >
                            {words.joinConfirm}
                        </Button>
                    </Box>
                ))}
            </Box>
        );
    return (
        <Box
            className="happy-agent-tunnels__joining"
            data-happy-desktop-ui="tunnel-joining"
            role="status"
        >
            {join.state === "online" ? (
                <HappyAgentTunnelStatus status="online" />
            ) : join.state === "waiting" ? (
                <Spinner size={16} />
            ) : null}
            <span>
                {join.state === "online"
                    ? join.tunnel.hostname && join.tunnel.hostname !== join.tunnel.name
                        ? words.joinedOn({
                              name: join.tunnel.name,
                              hostname: join.tunnel.hostname,
                          })
                        : endpointWords.joined({ name: join.tunnel.name })
                    : join.state === "waiting"
                      ? endpointWords.waiting
                      : join.state === "hidden"
                        ? words.joinHidden
                        : join.state === "expired"
                          ? words.joinExpired
                          : words.joinUnknown}
            </span>
        </Box>
    );
}

export interface HappyAgentTunnelAddDialogProps {
    readonly stage: HappyAgentTunnelAddStage;
    /** Present once the command is shown. */
    readonly join?: HappyAgentTunnelJoinView;
    onJoinedConfirm?: (tunnelId: string) => void;
    onNameChange: (value: string) => void;
    onCreate: () => void;
    onClose: () => void;
    /** Leaves for the server's policies; absent where the reader has no such page. */
    onPoliciesOpen?: () => void;
}

function HappyAgentTunnelCommand(props: {
    readonly label: string;
    readonly text: string;
    readonly copyLabel: string;
}) {
    return (
        <Box className="happy-agent-tunnels__command" data-happy-desktop-ui="tunnel-command">
            <Box className="happy-agent-tunnels__command-head">
                <span>{props.label}</span>
                <CopyButton
                    caption={t().common.action.copy}
                    className="happy-agent-tunnels__copy"
                    copiedCaption={t().common.state.copied}
                    label={props.copyLabel}
                    text={props.text}
                />
            </Box>
            <code className="happy-agent-tunnels__command-text">{props.text}</code>
        </Box>
    );
}

/** The add-tunnel steps' content, for its own dialog or a step of another. */
export function HappyAgentTunnelAddFields(props: {
    readonly stage: HappyAgentTunnelAddStage;
    /** Under the join command: what happens once it is run. */
    readonly after: ReactNode;
    onNameChange: (value: string) => void;
    onCreate: () => void;
    /** Absent where opening the policies would lose what is typed around these fields. */
    onPoliciesOpen?: (() => void) | undefined;
}) {
    const words = t().settingsAccess.tunnels;
    const stage = props.stage;
    const busy = stage.step === "naming" && stage.creating;
    return (
        <Box className="happy-agent-tunnels__form" data-happy-desktop-ui="tunnel-add">
            {stage.step === "command" ? (
                <>
                    <p className="happy-agent-tunnels__note">
                        {stage.name === ""
                            ? words.joinNoteUnnamed({ expires: stage.expires })
                            : words.joinNote({ name: stage.name, expires: stage.expires })}
                    </p>
                    <Banner tone="warning">{words.joinSecret}</Banner>
                    {stage.windowsCommand === null ? (
                        <HappyAgentTunnelCommand
                            copyLabel={words.copyJoinCommand}
                            label={words.command}
                            text={stage.command}
                        />
                    ) : (
                        <>
                            <HappyAgentTunnelCommand
                                copyLabel={words.copyUnixCommand}
                                label={words.unix}
                                text={stage.command}
                            />
                            <HappyAgentTunnelCommand
                                copyLabel={words.copyWindowsCommand}
                                label={words.windows}
                                text={stage.windowsCommand}
                            />
                        </>
                    )}
                    {props.after}
                </>
            ) : (
                <>
                    {stage.error ? (
                        <Banner tone="danger" title={words.noJoinCommand}>
                            {stage.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={busy}
                        fullWidth
                        hint={words.nameHint}
                        label={t().common.word.name}
                        onSubmit={props.onCreate}
                        onValueChange={props.onNameChange}
                        placeholder={words.namePlaceholder}
                        value={stage.name}
                    />
                    <Box
                        className="happy-agent-tunnels__access"
                        data-happy-desktop-ui="tunnel-access-default"
                    >
                        <p className="happy-agent-tunnels__note">{words.accessDefault}</p>
                        {props.onPoliciesOpen ? (
                            <Button
                                disabled={busy}
                                onClick={props.onPoliciesOpen}
                                size="small"
                                variant="secondary"
                            >
                                {words.openPolicies}
                            </Button>
                        ) : null}
                    </Box>
                </>
            )}
        </Box>
    );
}

/** Adds a tunnel: an optional name, then the command that installs and joins `happy-tunnel`. */
export function HappyAgentTunnelAddDialog(props: HappyAgentTunnelAddDialogProps) {
    const words = t().settingsAccess.tunnels;
    const stage = props.stage;
    const busy = stage.step === "naming" && stage.creating;
    const close = busy ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    stage.step === "command" && props.join?.state !== "expired" ? (
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    ) : (
                        <Button loading={busy} onClick={props.onCreate}>
                            {words.createJoinCommand}
                        </Button>
                    )
                }
                frame="anchored"
                icon="link"
                onClose={close}
                size="medium"
                title={words.addTitle}
            >
                <HappyAgentTunnelAddFields
                    after={
                        <>
                            <p className="happy-agent-tunnels__note">{words.afterJoin}</p>
                            {props.join ? (
                                <HappyAgentTunnelJoinStatus
                                    join={props.join}
                                    onConfirm={(tunnelId) => props.onJoinedConfirm?.(tunnelId)}
                                />
                            ) : null}
                        </>
                    }
                    onCreate={props.onCreate}
                    onNameChange={props.onNameChange}
                    onPoliciesOpen={props.onPoliciesOpen}
                    stage={stage}
                />
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentTunnelConfirmDialogProps {
    /** What is removed, as the list shows it. */
    readonly name: string;
    readonly removing: boolean;
    readonly error?: string;
    onConfirm: () => void;
    onClose: () => void;
}

function HappyAgentTunnelConfirm(
    props: HappyAgentTunnelConfirmDialogProps & {
        readonly title: string;
        readonly action: string;
        readonly note: string;
        readonly part: string;
    },
) {
    const close = props.removing ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.removing} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={props.removing} onClick={props.onConfirm} variant="danger">
                            {props.action}
                        </Button>
                    </>
                }
                icon="trash"
                onClose={close}
                size="small"
                title={props.title}
                tone="danger"
            >
                <Box className="happy-agent-tunnels__form" data-happy-desktop-ui={props.part}>
                    {props.error ? (
                        <Banner tone="danger" title={t().settingsAccess.tunnels.notRemoved}>
                            {props.error}
                        </Banner>
                    ) : null}
                    <p className="happy-agent-tunnels__note">{props.note}</p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** Confirms revoking a tunnel, and says what happens to its routes. */
export function HappyAgentTunnelRemoveDialog(props: HappyAgentTunnelConfirmDialogProps) {
    const words = t().settingsAccess.tunnels;
    return (
        <HappyAgentTunnelConfirm
            {...props}
            action={words.revokeTunnel}
            note={words.revokeNote}
            part="tunnel-remove"
            title={words.revokeConfirm({ name: props.name })}
        />
    );
}

/** Confirms removing a route, which deletes its endpoint secret. */
export function HappyAgentTunnelRouteRemoveDialog(props: HappyAgentTunnelConfirmDialogProps) {
    const words = t().settingsAccess.tunnels;
    return (
        <HappyAgentTunnelConfirm
            {...props}
            action={words.removeRoute}
            note={words.removeRouteNote}
            part="tunnel-route-remove"
            title={words.removeConfirm({ name: props.name })}
        />
    );
}

/** A new route as typed. */
export interface HappyAgentTunnelRouteDraftView {
    readonly name: string;
    readonly host: string;
    readonly upstream: string;
    readonly credential: boolean;
    readonly headerName: string;
    readonly headerPrefix: string;
    readonly headerValue: string;
    readonly owner: HappyAgentClusterSecretOwner;
}

export interface HappyAgentTunnelRouteAddDialogProps {
    /** The tunnel the route goes through. */
    readonly tunnel: string;
    readonly draft: HappyAgentTunnelRouteDraftView;
    /** The owners the reader may create the route's secret for. */
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    readonly creating: boolean;
    readonly error?: string;
    onNameChange: (value: string) => void;
    onHostChange: (value: string) => void;
    onUpstreamChange: (value: string) => void;
    onCredentialChange: (value: boolean) => void;
    onHeaderNameChange: (value: string) => void;
    onHeaderPrefixChange: (value: string) => void;
    onHeaderValueChange: (value: string) => void;
    onOwnerChange: (value: HappyAgentClusterSecretOwner) => void;
    onCreate: () => void;
    onClose: () => void;
}

/** Example values the route fields show while empty, the same in every language. */
const EXAMPLES = {
    name: "Grafana",
    host: "grafana.internal",
    upstream: "http://127.0.0.1:3000",
} as const;

/**
 * Adds a route to a tunnel: the name agents use, where the tunnel machine
 * sends the requests, an optional header credential the proxy adds, and who
 * may use it. The credential's fields hold their place while it is off.
 */
export function HappyAgentTunnelRouteAddDialog(props: HappyAgentTunnelRouteAddDialogProps) {
    const words = t().settingsAccess.tunnels;
    const { draft, creating } = props;
    const close = creating ? undefined : props.onClose;
    const header = !draft.credential || creating;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={creating}
                footer={
                    <Button loading={creating} onClick={props.onCreate}>
                        {words.addRoute}
                    </Button>
                }
                icon="link"
                onClose={close}
                size="medium"
                title={words.addRouteTitle({ tunnel: props.tunnel })}
            >
                <Box className="happy-agent-tunnels__form" data-happy-desktop-ui="tunnel-route-add">
                    {props.error ? (
                        <Banner tone="danger" title={words.notAdded}>
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={creating}
                        fullWidth
                        label={t().common.word.name}
                        onSubmit={props.onCreate}
                        onValueChange={props.onNameChange}
                        placeholder={EXAMPLES.name}
                        value={draft.name}
                    />
                    <TextField
                        disabled={creating}
                        fullWidth
                        hint={words.hostHint}
                        label={words.host}
                        onSubmit={props.onCreate}
                        onValueChange={props.onHostChange}
                        placeholder={EXAMPLES.host}
                        value={draft.host}
                    />
                    <TextField
                        disabled={creating}
                        fullWidth
                        hint={words.upstreamHint}
                        label={words.upstream}
                        onSubmit={props.onCreate}
                        onValueChange={props.onUpstreamChange}
                        placeholder={EXAMPLES.upstream}
                        value={draft.upstream}
                    />
                    <fieldset className="happy-agent-tunnels__group">
                        <legend>{words.credential}</legend>
                        <Checkbox
                            checked={draft.credential}
                            disabled={creating}
                            label={words.addHeader}
                            onChange={props.onCredentialChange}
                        />
                        <Box className="happy-agent-tunnels__header-fields">
                            <TextField
                                className="happy-agent-tunnels__header-name"
                                disabled={header}
                                label={t().settingsAccess.secretForm.header}
                                onSubmit={props.onCreate}
                                onValueChange={props.onHeaderNameChange}
                                value={draft.headerName}
                            />
                            <TextField
                                className="happy-agent-tunnels__header-prefix"
                                disabled={header}
                                label={t().settingsAccess.secretForm.prefix}
                                onSubmit={props.onCreate}
                                onValueChange={props.onHeaderPrefixChange}
                                placeholder={t().common.state.optional}
                                value={draft.headerPrefix}
                            />
                        </Box>
                        <SecretValueField
                            autoComplete="new-password"
                            disabled={header}
                            fullWidth
                            hint={words.valueHint}
                            label={t().settingsAccess.secretForm.value}
                            onSubmit={props.onCreate}
                            onValueChange={props.onHeaderValueChange}
                            value={draft.headerValue}
                        />
                    </fieldset>
                    <fieldset className="happy-agent-tunnels__group">
                        <legend>{words.who}</legend>
                        {props.owners.length > 1 ? (
                            <SegmentedControl
                                aria-label={words.who}
                                disabled={creating}
                                onChange={(value) =>
                                    props.onOwnerChange(value === "me" ? "me" : "team")
                                }
                                segments={props.owners.map((value) => ({
                                    value,
                                    label: value === "team" ? words.ownerTeam : words.ownerMe,
                                }))}
                                size="small"
                                value={draft.owner}
                            />
                        ) : null}
                        <span className="happy-agent-tunnels__hint">
                            {draft.owner === "team"
                                ? words.ownerTeamHint
                                : t().settingsAccess.secretForm.ownerHintMe}
                        </span>
                    </fieldset>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
