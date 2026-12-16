import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Where a sandbox is in its life, which colours its status. */
export type HappyAgentComputeSandboxState =
    | "provisioning"
    | "running"
    | "suspended"
    | "stopped"
    | "failed";

/** One of the team's sandboxes, as Compute lists it beside the installed computers. */
export interface HappyAgentComputeSandboxRow {
    readonly id: string;
    readonly name: string;
    /** The tier's name, shown as a tag beside the name. */
    readonly tier: string;
    /**
     * Already worded, for example "Running for 12 min · 34 min running, 2 h
     * suspended · $0.41".
     */
    readonly detail: string;
    readonly state: HappyAgentComputeSandboxState;
    /** Already worded, for example "Suspends in 48 min if idle"; absent unless running. */
    readonly idle?: string;
    /** Already worded, for example "Run ends in 23 h 48 min"; absent without an open, limited run. */
    readonly runEnds?: string;
    /** The agent it was made for; absent when the server names none. */
    readonly agent?: {
        readonly id: string;
        /** Already worded: its title, or what to call one the reader can't see. */
        readonly title: string;
        /** Whether its title links to its conversation. */
        readonly openable: boolean;
    };
    readonly suspend: boolean;
    readonly resume: boolean;
    readonly stop: boolean;
    /** The suspend or resume under way, if any. */
    readonly pending?: "suspend" | "resume";
}

/** One tier agents may make, as Compute's sandbox tiers list it. */
export interface HappyAgentComputeSandboxTierRow {
    readonly id: string;
    readonly name: string;
    /** Already worded, for example "Linux x86_64 · 8 vCPU · 16 GB memory · 64 GB disk". */
    readonly machine: string;
    /** Already worded, for example "Suspends when idle, disk only". */
    readonly idle: string;
    /** Already worded, for example "Maximum run 24 h"; absent without a limit. */
    readonly maxRun?: string;
    /** Already worded, for example "$0.0096 a minute". */
    readonly perMinute: string;
    /** Already worded, for example "$0.576 an hour". */
    readonly perHour: string;
    /** Already worded, for example "$0.0001 a minute while suspended"; absent when free. */
    readonly suspended?: string;
    /** `linux` or `macos`, which picks the tile. */
    readonly os: string;
}

/** The team's idle limit, as Compute shows it. */
export interface HappyAgentComputeSandboxIdleLimit {
    readonly minutes: number;
    /** Whether the reader may change it; otherwise it is shown disabled. */
    readonly editable: boolean;
    readonly saving: boolean;
    /** Why the last change was not saved. */
    readonly error?: string;
}

/** The Sandboxes group of Settings › Compute. */
export interface HappyAgentComputeSandboxesProps {
    readonly loading: boolean;
    /**
     * Whether the server still offers sandboxes. When not, only the ones left
     * are listed, with a note, and the tiers and idle limit are left out.
     */
    readonly offered: boolean;
    /** Why the sandboxes could not be read. */
    readonly error?: string;
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    /** A suspend or resume that was refused, already worded. */
    readonly actionFailure?: { readonly title: string; readonly message: string };
    readonly sandboxes: readonly HappyAgentComputeSandboxRow[];
    readonly tiers: readonly HappyAgentComputeSandboxTierRow[];
    readonly idleLimit: HappyAgentComputeSandboxIdleLimit;
    onSuspend: (sandboxId: string) => void;
    onResume: (sandboxId: string) => void;
    onStop: (sandboxId: string) => void;
    onAgentOpen: (agentId: string) => void;
    onActionFailureDismiss: () => void;
    onIdleMinutesChange: (minutes: number) => void;
    /** Opens Settings › Billing; absent where the reader can't open it. */
    onBillingOpen?: () => void;
}

const STATE_TEXT: Readonly<Record<HappyAgentComputeSandboxState, string>> = {
    provisioning: "Starting",
    running: "Running",
    suspended: "Suspended",
    stopped: "Stopped",
    failed: "Failed",
};

const HOUR = 60;

/** The idle limits offered; a value set some other way is listed beside them. */
const IDLE_PRESETS: readonly { readonly minutes: number; readonly label: string }[] = [
    { minutes: 5, label: "5 minutes" },
    { minutes: 15, label: "15 minutes" },
    { minutes: 30, label: "30 minutes" },
    { minutes: HOUR, label: "1 hour (default)" },
    { minutes: 2 * HOUR, label: "2 hours" },
    { minutes: 4 * HOUR, label: "4 hours" },
    { minutes: 8 * HOUR, label: "8 hours" },
    { minutes: 24 * HOUR, label: "24 hours" },
];

function plural(count: number, unit: string): string {
    return `${String(count)} ${unit}${count === 1 ? "" : "s"}`;
}

function idleOptions(minutes: number): { value: string; label: string }[] {
    const presets = IDLE_PRESETS.map((preset) => ({
        value: String(preset.minutes),
        label: preset.label,
    }));
    if (IDLE_PRESETS.some((preset) => preset.minutes === minutes)) return presets;
    const at = IDLE_PRESETS.findIndex((preset) => preset.minutes > minutes);
    const current = {
        value: String(minutes),
        label: minutes % HOUR === 0 ? plural(minutes / HOUR, "hour") : plural(minutes, "minute"),
    };
    return at === -1
        ? [...presets, current]
        : [...presets.slice(0, at), current, ...presets.slice(at)];
}

/** A sandbox as a Compute row: its name and tier, what it is doing and costing, and its actions. */
function HappyAgentComputeSandboxItem(props: {
    readonly sandbox: HappyAgentComputeSandboxRow;
    onSuspend: (sandboxId: string) => void;
    onResume: (sandboxId: string) => void;
    onStop: (sandboxId: string) => void;
    onAgentOpen: (agentId: string) => void;
}) {
    const sandbox = props.sandbox;
    const agent = sandbox.agent;
    const busy = sandbox.pending !== undefined;
    return (
        <Box
            className="happy-agent-compute__row"
            data-happy-desktop-ui="compute-sandbox"
            data-state={sandbox.state}
        >
            <IconTile ionicon="cube-outline" tone="indigo" />
            <span className="happy-agent-compute__text">
                <span className="happy-agent-compute__title">
                    <span className="happy-agent-compute__name">{sandbox.name}</span>
                    <span className="happy-agent-compute__tag">{sandbox.tier}</span>
                </span>
                <span className="happy-agent-compute__meta" title={sandbox.detail}>
                    {sandbox.detail}
                </span>
                {sandbox.idle || sandbox.runEnds || agent ? (
                    <span className="happy-agent-compute__description">
                        {[sandbox.idle, sandbox.runEnds].filter(Boolean).join(" · ")}
                        {(sandbox.idle || sandbox.runEnds) && agent ? " · " : null}
                        {agent ? (
                            <>
                                {"Made for "}
                                {agent.openable ? (
                                    <button
                                        className="happy-agent-compute__link"
                                        onClick={() => props.onAgentOpen(agent.id)}
                                        title={agent.title}
                                        type="button"
                                    >
                                        {agent.title}
                                    </button>
                                ) : (
                                    agent.title
                                )}
                            </>
                        ) : null}
                    </span>
                ) : null}
            </span>
            <span className="happy-agent-compute__row-actions">
                {sandbox.suspend ? (
                    <Button
                        disabled={busy}
                        loading={sandbox.pending === "suspend"}
                        onClick={() => props.onSuspend(sandbox.id)}
                        size="small"
                        variant="ghost"
                    >
                        Suspend
                    </Button>
                ) : null}
                {sandbox.resume ? (
                    <Button
                        disabled={busy}
                        loading={sandbox.pending === "resume"}
                        onClick={() => props.onResume(sandbox.id)}
                        size="small"
                        variant="ghost"
                    >
                        Resume
                    </Button>
                ) : null}
                {sandbox.stop ? (
                    <Button
                        disabled={busy}
                        onClick={() => props.onStop(sandbox.id)}
                        size="small"
                        variant="ghost"
                    >
                        Stop
                    </Button>
                ) : null}
            </span>
            <span className="happy-agent-compute__status" data-status={sandbox.state}>
                <span className="happy-agent-compute__dot" />
                {STATE_TEXT[sandbox.state]}
            </span>
        </Box>
    );
}

/**
 * The Sandboxes group of Settings › Compute: the computers agents rent by the
 * minute, what each is doing and has cost, and how long until idleness or the
 * end of its run suspends or shuts it down; then every tier on offer with its
 * machine, maximum run and prices in Happy credits, and the team's idle limit. Agents create
 * sandboxes, so the group offers no Create. Where sandboxes are no longer offered, only the
 * list of those left is shown, with a note.
 */
export function HappyAgentComputeSandboxes(props: HappyAgentComputeSandboxesProps) {
    const idle = props.idleLimit;
    const billing = props.onBillingOpen;
    return (
        <>
            {props.actionFailure ? (
                <Banner
                    onDismiss={props.onActionFailureDismiss}
                    title={props.actionFailure.title}
                    tone="danger"
                >
                    {props.actionFailure.message}
                </Banner>
            ) : props.actionNotice ? (
                <Banner tone="info">{props.actionNotice}</Banner>
            ) : null}
            <HappyAgentSettingsSection
                description={
                    props.offered
                        ? "Computers agents rent by the minute when they need a machine of their own, paid from this server's Happy credits. Agents create them; you can suspend, resume or stop any of them."
                        : "Sandboxes are no longer offered on this server, so agents can't create new ones. You can still suspend or stop the ones left."
                }
                title="Sandboxes"
            >
                <Box
                    className="happy-agent-compute__list"
                    data-happy-desktop-ui="compute-sandboxes"
                >
                    {props.error ? (
                        <Box className="happy-agent-compute__none">{props.error}</Box>
                    ) : props.loading ? (
                        <Box className="happy-agent-compute__none happy-agent-settings__pending">
                            <Spinner size={14} />
                            <span>Reading the sandboxes…</span>
                        </Box>
                    ) : props.sandboxes.length === 0 ? (
                        <Box className="happy-agent-compute__none">
                            No sandboxes yet. Agents create one when they need a computer of their
                            own.
                        </Box>
                    ) : (
                        props.sandboxes.map((sandbox) => (
                            <HappyAgentComputeSandboxItem
                                key={sandbox.id}
                                onAgentOpen={props.onAgentOpen}
                                onResume={props.onResume}
                                onStop={props.onStop}
                                onSuspend={props.onSuspend}
                                sandbox={sandbox}
                            />
                        ))
                    )}
                </Box>
                {billing ? (
                    <Box className="happy-agent-compute__actions">
                        <Button onClick={billing} size="small" variant="secondary">
                            Happy credits
                        </Button>
                    </Box>
                ) : null}
            </HappyAgentSettingsSection>
            {props.loading || props.error || !props.offered ? null : (
                <>
                    <HappyAgentSettingsSection
                        description="Billed per minute a sandbox is starting or running, and per minute while suspended where a tier has a suspended price."
                        title="Sandbox tiers and prices"
                    >
                        {props.tiers.length === 0 ? (
                            <Box className="happy-agent-compute__none">
                                No sandbox tiers are offered on this server.
                            </Box>
                        ) : (
                            props.tiers.map((tier) => (
                                <FormRow
                                    control={
                                        <span
                                            className="happy-agent-compute__price"
                                            data-happy-desktop-ui="compute-sandbox-price"
                                        >
                                            <span className="happy-agent-compute__price-main">
                                                {tier.perMinute}
                                            </span>
                                            <span className="happy-agent-compute__price-sub">
                                                {tier.perHour}
                                            </span>
                                            {tier.suspended ? (
                                                <span className="happy-agent-compute__price-sub">
                                                    {tier.suspended}
                                                </span>
                                            ) : null}
                                        </span>
                                    }
                                    description={[tier.machine, tier.idle, tier.maxRun]
                                        .filter(Boolean)
                                        .map((part) => `${part}.`)
                                        .join(" ")}
                                    icon={
                                        <IconTile
                                            ionicon={
                                                tier.os === "macos" ? "logo-apple" : "logo-tux"
                                            }
                                            tone={tier.os === "macos" ? "gray" : "indigo"}
                                        />
                                    }
                                    key={tier.id}
                                    label={tier.name}
                                />
                            ))
                        )}
                    </HappyAgentSettingsSection>
                    <HappyAgentSettingsSection title="Sandbox idle limit">
                        <FormRow
                            control={
                                <Box className="happy-agent-settings__pending">
                                    {idle.saving ? <Spinner size={14} /> : null}
                                    <Box width={220}>
                                        <Select
                                            aria-label="Suspend idle sandboxes after"
                                            disabled={!idle.editable}
                                            fullWidth
                                            id="happy-agent-settings-sandbox-idle"
                                            onValueChange={(value) =>
                                                props.onIdleMinutesChange(Number(value))
                                            }
                                            options={idleOptions(idle.minutes)}
                                            size="small"
                                            value={String(idle.minutes)}
                                        />
                                    </Box>
                                </Box>
                            }
                            description={
                                idle.editable
                                    ? "A sandbox no agent has run a command on for this long is suspended, or shut down where its tier can't suspend."
                                    : "A sandbox no agent has run a command on for this long is suspended, or shut down where its tier can't suspend. Only members who can manage computers can change it."
                            }
                            htmlFor="happy-agent-settings-sandbox-idle"
                            label="Suspend idle sandboxes after"
                        />
                    </HappyAgentSettingsSection>
                    {idle.error ? (
                        <Banner tone="danger" title="Idle limit not saved">
                            {idle.error}
                        </Banner>
                    ) : null}
                </>
            )}
        </>
    );
}

export interface HappyAgentComputeSandboxStopDialogProps {
    readonly name: string;
    readonly stopping: boolean;
    readonly error?: string;
    onConfirm: () => void;
    onClose: () => void;
}

/** Confirms stopping a sandbox, and says its machine and disk are deleted. */
export function HappyAgentComputeSandboxStopDialog(props: HappyAgentComputeSandboxStopDialogProps) {
    const close = props.stopping ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.stopping} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button loading={props.stopping} onClick={props.onConfirm} variant="danger">
                            Stop sandbox
                        </Button>
                    </>
                }
                icon="stop"
                onClose={close}
                size="small"
                title={`Stop ${props.name}?`}
                tone="danger"
            >
                <Box className="happy-agent-compute__form" data-happy-desktop-ui="sandbox-stop">
                    {props.error ? (
                        <Banner tone="danger" title="Not stopped">
                            {props.error}
                        </Banner>
                    ) : null}
                    <p className="happy-agent-compute__note">
                        {
                            "Its machine and its disk are deleted, with every file on it. This can't be undone. Agents using it lose it, and billing for it ends."
                        }
                    </p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
