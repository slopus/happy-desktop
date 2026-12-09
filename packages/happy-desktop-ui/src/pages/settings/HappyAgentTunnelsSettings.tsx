import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SecretValueField } from "../../SecretValueField";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import type { HappyAgentClusterSecretOwner } from "./happyAgentClusterSecretDraft";
import { HappyAgentPolicySection, type HappyAgentPolicyNotice } from "./HappyAgentPolicyNotices";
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
    /** The tunnel machine's own allow rules, such as `10.0.0.0/8:443`. */
    readonly allow: readonly string[];
    readonly routes: readonly HappyAgentTunnelRouteRow[];
    /** Whether the reader may rename and revoke it, and add and remove its routes. */
    readonly manage: boolean;
    /** Whether the reader may reach its routes. */
    readonly use: boolean;
    /** The policies naming this tunnel; absent where none does. */
    readonly policy?: HappyAgentPolicyNotice;
}

export interface HappyAgentTunnelsSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    readonly tunnels: readonly HappyAgentTunnelRow[];
    /** Whether the reader may add a tunnel; each row says what they may do with it. */
    readonly add: boolean;
    /** Whether the reader may create a route's endpoint secret at all. */
    readonly routes: boolean;
    /** The policies covering every tunnel; absent where none does. */
    readonly policy?: HappyAgentPolicyNotice;
    onTunnelAdd: () => void;
    onTunnelRename: (tunnelId: string) => void;
    onTunnelRemove: (tunnelId: string) => void;
    onRouteAdd: (tunnelId: string) => void;
    /** Opens a route's endpoint secret in Settings › Secrets. */
    onRouteOpen: (secretId: string) => void;
    onRouteRemove: (tunnelId: string, secretId: string) => void;
}

const STATUS_TEXT = { online: "Online", offline: "Offline" } as const;

const INTRODUCTION =
    "A tunnel is a small program, happy-tunnel, running inside another network that dials out to this server. Add as many routes to a tunnel as you need: each one lets agents reach an HTTP service in that network by its own name.";

function HappyAgentTunnelStatus(props: { readonly status: HappyAgentTunnelRow["status"] }) {
    return (
        <span className="happy-agent-tunnels__status" data-status={props.status}>
            <span className="happy-agent-tunnels__dot" />
            {STATUS_TEXT[props.status]}
        </span>
    );
}

function HappyAgentTunnelRoute(props: {
    readonly tunnelId: string;
    readonly route: HappyAgentTunnelRouteRow;
    readonly removable: boolean;
    onOpen: (secretId: string) => void;
    onRemove: (tunnelId: string, secretId: string) => void;
}) {
    const route = props.route;
    return (
        <Box className="happy-agent-tunnels__route" data-happy-desktop-ui="tunnel-route">
            <span className="happy-agent-tunnels__text">
                <span className="happy-agent-tunnels__route-line">
                    <code className="happy-agent-tunnels__host" title={route.host}>
                        {route.host}
                    </code>
                    <span aria-label="to" className="happy-agent-tunnels__arrow" role="img">
                        →
                    </span>
                    <code className="happy-agent-tunnels__upstream" title={route.upstream}>
                        {route.upstream}
                    </code>
                </span>
                <span className="happy-agent-tunnels__meta">
                    {`${route.name} · ${route.credential ? "Adds a header credential" : "No credential"}`}
                </span>
            </span>
            <span className="happy-agent-tunnels__row-actions">
                <Button onClick={() => props.onOpen(route.secretId)} size="small" variant="ghost">
                    Secret
                </Button>
                {props.removable ? (
                    <Button
                        onClick={() => props.onRemove(props.tunnelId, route.secretId)}
                        size="small"
                        variant="ghost"
                    >
                        Remove
                    </Button>
                ) : null}
            </span>
        </Box>
    );
}

function HappyAgentTunnelCard(props: {
    readonly tunnel: HappyAgentTunnelRow;
    readonly routes: boolean;
    onRename: (tunnelId: string) => void;
    onRemove: (tunnelId: string) => void;
    onRouteAdd: (tunnelId: string) => void;
    onRouteOpen: (secretId: string) => void;
    onRouteRemove: (tunnelId: string, secretId: string) => void;
}) {
    const tunnel = props.tunnel;
    const meta = [
        tunnel.detail ?? "Not reported yet",
        tunnel.lastSeen,
        tunnel.use ? undefined : "You can't use its routes",
    ]
        .filter(Boolean)
        .join(" · ");
    return (
        <Box className="happy-agent-tunnels__tunnel" data-happy-desktop-ui="tunnel">
            <Box className="happy-agent-tunnels__head">
                <IconTile ionicon="git-network-outline" tone="red" />
                <span className="happy-agent-tunnels__text">
                    <span className="happy-agent-tunnels__name" title={tunnel.name}>
                        {tunnel.name}
                    </span>
                    <span className="happy-agent-tunnels__meta" title={meta}>
                        {meta}
                    </span>
                </span>
                {tunnel.manage ? (
                    <span className="happy-agent-tunnels__row-actions">
                        <Button
                            onClick={() => props.onRename(tunnel.id)}
                            size="small"
                            variant="ghost"
                        >
                            Rename
                        </Button>
                        <Button
                            onClick={() => props.onRemove(tunnel.id)}
                            size="small"
                            variant="ghost"
                        >
                            Revoke
                        </Button>
                    </span>
                ) : null}
                <HappyAgentTunnelStatus status={tunnel.status} />
            </Box>
            <Box className="happy-agent-tunnels__allow" data-happy-desktop-ui="tunnel-allow">
                <span className="happy-agent-tunnels__label">Allows</span>
                {tunnel.allow.length === 0 ? (
                    <span className="happy-agent-tunnels__meta">No allow rules reported</span>
                ) : (
                    tunnel.allow.map((rule) => (
                        <code className="happy-agent-tunnels__rule" key={rule}>
                            {rule}
                        </code>
                    ))
                )}
            </Box>
            <Box className="happy-agent-tunnels__routes" data-happy-desktop-ui="tunnel-routes">
                {tunnel.routes.length === 0 ? (
                    <span className="happy-agent-tunnels__none">
                        No routes yet. Add one for each HTTP service agents should reach through
                        this tunnel.
                    </span>
                ) : (
                    tunnel.routes.map((route) => (
                        <HappyAgentTunnelRoute
                            key={route.secretId}
                            onOpen={props.onRouteOpen}
                            onRemove={props.onRouteRemove}
                            removable={tunnel.manage}
                            route={route}
                            tunnelId={tunnel.id}
                        />
                    ))
                )}
            </Box>
            {tunnel.policy ? (
                <HappyAgentPolicySection
                    names={tunnel.policy.names}
                    policies={tunnel.policy.policies}
                />
            ) : null}
            {tunnel.manage && props.routes ? (
                <Box className="happy-agent-tunnels__actions">
                    <Button
                        icon="plus"
                        onClick={() => props.onRouteAdd(tunnel.id)}
                        size="small"
                        variant="secondary"
                    >
                        Add route
                    </Button>
                </Box>
            ) : null}
        </Box>
    );
}

/**
 * Settings › Tunnels on a Happy Cloud server: each `happy-tunnel` machine that
 * dials out to the server, whether it is connected, what its own allow rules
 * permit, and the routes through it, each an endpoint secret agents use by
 * host name.
 */
export function HappyAgentTunnelsSettings(props: HappyAgentTunnelsSettingsProps) {
    if (props.error)
        return (
            <Banner tone="danger" title="Tunnels unavailable">
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>Reading the tunnels…</span>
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
                                  label: "Add tunnel",
                                  onClick: props.onTunnelAdd,
                              },
                          }
                        : {})}
                    description={
                        props.add ? INTRODUCTION : `${INTRODUCTION} Your role can't add one.`
                    }
                    icon="link"
                    title="No tunnels yet"
                />
            </Box>
        );
    return (
        <>
            {props.actionNotice ? <Banner tone="info">{props.actionNotice}</Banner> : null}
            <HappyAgentSettingsSection description={INTRODUCTION} rows="cards">
                {props.policy ? (
                    <HappyAgentPolicySection
                        names={props.policy.names}
                        policies={props.policy.policies}
                    />
                ) : null}
                {props.tunnels.map((tunnel) => (
                    <HappyAgentTunnelCard
                        key={tunnel.id}
                        onRemove={props.onTunnelRemove}
                        onRename={props.onTunnelRename}
                        onRouteAdd={props.onRouteAdd}
                        onRouteOpen={props.onRouteOpen}
                        onRouteRemove={props.onRouteRemove}
                        routes={props.routes}
                        tunnel={tunnel}
                    />
                ))}
                {props.add ? (
                    <Box className="happy-agent-tunnels__actions">
                        <Button
                            icon="plus"
                            onClick={props.onTunnelAdd}
                            size="small"
                            variant="secondary"
                        >
                            Add tunnel
                        </Button>
                    </Box>
                ) : null}
            </HappyAgentSettingsSection>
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

export interface HappyAgentTunnelAddDialogProps {
    readonly stage: HappyAgentTunnelAddStage;
    onNameChange: (value: string) => void;
    onCreate: () => void;
    onClose: () => void;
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
                    caption="Copy"
                    className="happy-agent-tunnels__copy"
                    copiedCaption="Copied"
                    label={props.copyLabel}
                    text={props.text}
                />
            </Box>
            <code className="happy-agent-tunnels__command-text">{props.text}</code>
        </Box>
    );
}

/** Adds a tunnel: an optional name, then the command that installs and joins `happy-tunnel`. */
export function HappyAgentTunnelAddDialog(props: HappyAgentTunnelAddDialogProps) {
    const stage = props.stage;
    const busy = stage.step === "naming" && stage.creating;
    const close = busy ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    stage.step === "command" ? (
                        <Button onClick={props.onClose}>Done</Button>
                    ) : (
                        <Button loading={busy} onClick={props.onCreate}>
                            Create join command
                        </Button>
                    )
                }
                frame="anchored"
                icon="link"
                onClose={close}
                size="medium"
                title="Add a tunnel"
            >
                <Box className="happy-agent-tunnels__form" data-happy-desktop-ui="tunnel-add">
                    {stage.step === "command" ? (
                        <>
                            <p className="happy-agent-tunnels__note">
                                {`Run this on a machine inside the network the tunnel reaches. It joins ${stage.name === "" ? "the tunnel" : stage.name} to this server and keeps it connected. The command works once. ${stage.expires}.`}
                            </p>
                            {stage.windowsCommand === null ? (
                                <HappyAgentTunnelCommand
                                    copyLabel="Copy join command"
                                    label="Command"
                                    text={stage.command}
                                />
                            ) : (
                                <>
                                    <HappyAgentTunnelCommand
                                        copyLabel="Copy Linux and macOS command"
                                        label="Linux and macOS"
                                        text={stage.command}
                                    />
                                    <HappyAgentTunnelCommand
                                        copyLabel="Copy Windows command"
                                        label="Windows (PowerShell)"
                                        text={stage.windowsCommand}
                                    />
                                </>
                            )}
                            <p className="happy-agent-tunnels__note">
                                The tunnel appears in Settings › Tunnels as soon as it joins. Add a
                                route there for each service agents should reach.
                            </p>
                        </>
                    ) : (
                        <>
                            {stage.error ? (
                                <Banner tone="danger" title="No join command">
                                    {stage.error}
                                </Banner>
                            ) : null}
                            <TextField
                                autoFocus
                                disabled={busy}
                                fullWidth
                                hint="Optional. Without one, the tunnel is named after its machine."
                                label="Name"
                                onSubmit={props.onCreate}
                                onValueChange={props.onNameChange}
                                placeholder="Office network"
                                value={stage.name}
                            />
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentTunnelRenameDialogProps {
    readonly name: string;
    readonly saving: boolean;
    readonly error?: string;
    onNameChange: (value: string) => void;
    onSave: () => void;
    onClose: () => void;
}

/** Renames a tunnel. */
export function HappyAgentTunnelRenameDialog(props: HappyAgentTunnelRenameDialogProps) {
    const close = props.saving ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={props.saving}
                footer={
                    <Button loading={props.saving} onClick={props.onSave}>
                        Save
                    </Button>
                }
                icon="link"
                onClose={close}
                size="small"
                title="Rename tunnel"
            >
                <Box className="happy-agent-tunnels__form" data-happy-desktop-ui="tunnel-rename">
                    {props.error ? (
                        <Banner tone="danger" title="Not saved">
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={props.saving}
                        fullWidth
                        label="Name"
                        onSubmit={props.onSave}
                        onValueChange={props.onNameChange}
                        value={props.name}
                    />
                </Box>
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
                            Cancel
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
                        <Banner tone="danger" title="Not removed">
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
    return (
        <HappyAgentTunnelConfirm
            {...props}
            action="Revoke tunnel"
            note="It is disconnected right away and can't join again; its routes stop working. To use that machine again, add a new tunnel with a new join command."
            part="tunnel-remove"
            title={`Revoke ${props.name}?`}
        />
    );
}

/** Confirms removing a route, which deletes its endpoint secret. */
export function HappyAgentTunnelRouteRemoveDialog(props: HappyAgentTunnelConfirmDialogProps) {
    return (
        <HappyAgentTunnelConfirm
            {...props}
            action="Remove route"
            note="Its endpoint secret is deleted, and agents can no longer reach this host through the tunnel."
            part="tunnel-route-remove"
            title={`Remove ${props.name}?`}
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

const OWNER_TEXT: Record<HappyAgentClusterSecretOwner, string> = { team: "Server", me: "Only me" };
const OWNER_HINT: Record<HappyAgentClusterSecretOwner, string> = {
    team: "Everyone on the server can see it. Agents use it only through a grant.",
    me: "Yours alone. Only runs you start can use it, and nobody else sees it.",
};

/**
 * Adds a route to a tunnel: the name agents use, where the tunnel machine
 * sends the requests, an optional header credential the proxy adds, and who
 * may use it. The credential's fields hold their place while it is off.
 */
export function HappyAgentTunnelRouteAddDialog(props: HappyAgentTunnelRouteAddDialogProps) {
    const { draft, creating } = props;
    const close = creating ? undefined : props.onClose;
    const header = !draft.credential || creating;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={creating}
                footer={
                    <Button loading={creating} onClick={props.onCreate}>
                        Add route
                    </Button>
                }
                icon="link"
                onClose={close}
                size="medium"
                title={`Add a route to ${props.tunnel}`}
            >
                <Box className="happy-agent-tunnels__form" data-happy-desktop-ui="tunnel-route-add">
                    {props.error ? (
                        <Banner tone="danger" title="Not added">
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={creating}
                        fullWidth
                        label="Name"
                        onSubmit={props.onCreate}
                        onValueChange={props.onNameChange}
                        placeholder="Grafana"
                        value={draft.name}
                    />
                    <TextField
                        disabled={creating}
                        fullWidth
                        hint="The exact DNS name agents' commands use for this service, such as grafana.internal. Each route on the tunnel has its own."
                        label="Host agents use"
                        onSubmit={props.onCreate}
                        onValueChange={props.onHostChange}
                        placeholder="grafana.internal"
                        value={draft.host}
                    />
                    <TextField
                        disabled={creating}
                        fullWidth
                        hint="Where the tunnel machine sends the requests. Its allow rules must permit it."
                        label="Upstream"
                        onSubmit={props.onCreate}
                        onValueChange={props.onUpstreamChange}
                        placeholder="http://127.0.0.1:3000"
                        value={draft.upstream}
                    />
                    <fieldset className="happy-agent-tunnels__group">
                        <legend>Credential</legend>
                        <Checkbox
                            checked={draft.credential}
                            disabled={creating}
                            label="Add a header to every request"
                            onChange={props.onCredentialChange}
                        />
                        <Box className="happy-agent-tunnels__header-fields">
                            <TextField
                                className="happy-agent-tunnels__header-name"
                                disabled={header}
                                label="Header"
                                onSubmit={props.onCreate}
                                onValueChange={props.onHeaderNameChange}
                                value={draft.headerName}
                            />
                            <TextField
                                className="happy-agent-tunnels__header-prefix"
                                disabled={header}
                                label="Prefix"
                                onSubmit={props.onCreate}
                                onValueChange={props.onHeaderPrefixChange}
                                placeholder="Optional"
                                value={draft.headerPrefix}
                            />
                        </Box>
                        <SecretValueField
                            autoComplete="new-password"
                            disabled={header}
                            fullWidth
                            hint="Sent once and never shown again. Agents use it without seeing it."
                            label="Value"
                            onSubmit={props.onCreate}
                            onValueChange={props.onHeaderValueChange}
                            value={draft.headerValue}
                        />
                    </fieldset>
                    <fieldset className="happy-agent-tunnels__group">
                        <legend>Who may use it</legend>
                        {props.owners.length > 1 ? (
                            <SegmentedControl
                                aria-label="Who may use it"
                                disabled={creating}
                                onChange={(value) =>
                                    props.onOwnerChange(value === "me" ? "me" : "team")
                                }
                                segments={props.owners.map((value) => ({
                                    value,
                                    label: OWNER_TEXT[value],
                                }))}
                                size="small"
                                value={draft.owner}
                            />
                        ) : null}
                        <span className="happy-agent-tunnels__hint">{OWNER_HINT[draft.owner]}</span>
                    </fieldset>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
