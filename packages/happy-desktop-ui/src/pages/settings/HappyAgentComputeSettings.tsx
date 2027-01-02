import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ModalSections, type ModalSection } from "../../ModalSections";
import { Spinner } from "../../Spinner";
import { IconTile } from "../../IconTile";
import { TextField } from "../../TextField";
import {
    HappyAgentPolicyBadge,
    HappyAgentPolicySection,
    type HappyAgentPolicyNotice,
} from "./HappyAgentPolicyNotices";
import {
    HappyAgentComputeSandboxes,
    type HappyAgentComputeSandboxesProps,
} from "./HappyAgentComputeSandboxes";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Who a computer is for: the whole team, or one member's own agents. */
export type HappyAgentComputeAccessName = "shared" | "private";

export type HappyAgentComputeMachineRowStatus =
    | "online"
    /** Online, with as many agents on it as it takes at once. */
    | "full"
    | "offline"
    | "draining"
    | "enrolling";

/** One machine agents can join, as the list shows it. */
export interface HappyAgentComputeMachineRow {
    readonly id: string;
    readonly name: string;
    readonly status: HappyAgentComputeMachineRowStatus;
    readonly os: "macos" | "linux" | "windows" | "other";
    readonly access: HappyAgentComputeAccessName;
    /** Already worded, for example "build-01.acme.internal · Linux x86_64". */
    readonly detail: string;
    /** Already worded, for example "Supervisor 2026.12.1 · Boot 2026.11.2"; absent before it reports one. */
    readonly versions?: string;
    /** What agents read about it. */
    readonly description?: string;
    /** Whose private machine it is: the reader's, or a member's by name where they saved one. */
    readonly owner?:
        | { readonly kind: "reader" }
        | { readonly kind: "member"; readonly name: string | null };
    /** How many agents are on it now. */
    readonly agentCount: number;
    /** How many agents it takes at once; 0 means no limit. */
    readonly concurrency: number;
    /**
     * Present when it can't keep a restricted command inside its boundary, with
     * the machine's reason where it gave one. `unrestricted`: its Windows has
     * no sandbox, so commands in Auto run there with full access.
     */
    readonly boundary?: { readonly reason: string | null; readonly unrestricted?: true };
    /** Whether the reader may edit it and remove agents from it. */
    readonly manageable: boolean;
    /** What the policies covering it decided; absent where none covers it. */
    readonly policy?: HappyAgentPolicyNotice;
}

/** An agent asking to join one of the reader's private machines. */
export interface HappyAgentComputeJoinRequestRow {
    readonly key: string;
    /** The agent's title, already worded where the reader may not see it. */
    readonly agent: string;
    readonly machine: string;
    /** Already worded, for example "2 min ago". */
    readonly when: string;
    /** The answer sent and not yet settled. */
    readonly answering?: "approve" | "deny";
}

/** Which machines the reader may add: shared or private, only a private one of their own, or none. */
export type HappyAgentComputeAddAccess = "any" | "private" | "none";

export interface HappyAgentComputeSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    readonly add: HappyAgentComputeAddAccess;
    readonly machines: readonly HappyAgentComputeMachineRow[];
    readonly requests: readonly HappyAgentComputeJoinRequestRow[];
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    /** Why the last answer or removal did not go through. */
    readonly actionError?: string;
    onMachineAdd: () => void;
    /** Opens a machine's dialog; its whole row does. */
    onMachineOpen: (machineId: string) => void;
    onRequestAnswer: (key: string, approve: boolean) => void;
    /** The Sandboxes group under the installed computers; absent where the server rents none. */
    readonly sandboxes?: HappyAgentComputeSandboxesProps;
}

/**
 * How many agents a machine takes at once: no limit, or "Limit to [N] agents
 * at once", whose number can be typed only while the limit is chosen. A
 * ceiling the machine's operator set rules out no limit.
 */
function HappyAgentComputeConcurrency(props: {
    readonly limited: boolean;
    readonly concurrency: string;
    readonly maxConcurrency: number | null;
    readonly disabled: boolean;
    onLimitedChange: (limited: boolean) => void;
    onConcurrencyChange: (value: string) => void;
    onSubmit: () => void;
}) {
    const words = t().settingsAccess.compute;
    const ceiling = props.maxConcurrency;
    const typed = Number(props.concurrency.trim());
    return (
        <Box className="happy-agent-compute__concurrency">
            <span className="happy-agent-compute__field-label" id="happy-agent-compute-concurrency">
                {words.agentsAtOnceTitle}
            </span>
            <Box
                aria-labelledby="happy-agent-compute-concurrency"
                className="happy-agent-compute__options"
                role="radiogroup"
            >
                <button
                    aria-checked={!props.limited}
                    className="happy-agent-compute__option"
                    data-happy-desktop-ui="compute-concurrency-unlimited"
                    disabled={props.disabled || ceiling !== null}
                    onClick={() => props.onLimitedChange(false)}
                    role="radio"
                    type="button"
                >
                    <span aria-hidden="true" className="happy-agent-compute__radio" />
                    <span className="happy-agent-compute__option-text">
                        <span className="happy-agent-compute__option-label">{words.noLimit}</span>
                        <span className="happy-agent-compute__option-description">
                            {ceiling === null ? words.anyNumber : words.ceiling({ count: ceiling })}
                        </span>
                    </span>
                </button>
                <Box className="happy-agent-compute__limit">
                    <button
                        aria-checked={props.limited}
                        className="happy-agent-compute__option"
                        data-happy-desktop-ui="compute-concurrency-limited"
                        disabled={props.disabled}
                        onClick={() => props.onLimitedChange(true)}
                        role="radio"
                        type="button"
                    >
                        <span aria-hidden="true" className="happy-agent-compute__radio" />
                        <span className="happy-agent-compute__option-label">{words.limitTo}</span>
                    </button>
                    <TextField
                        aria-label={words.mostAgents}
                        className="happy-agent-compute__limit-field"
                        disabled={props.disabled || !props.limited}
                        inputMode="numeric"
                        onSubmit={props.onSubmit}
                        onValueChange={props.onConcurrencyChange}
                        size="small"
                        value={props.concurrency}
                    />
                    <span className="happy-agent-compute__limit-unit">
                        {words.agentsAtOnceUnit({
                            // Only exactly "1" reads as one; anything else typed, as many.
                            count:
                                props.concurrency.trim() === "1"
                                    ? 1
                                    : Number.isInteger(typed) && typed !== 1
                                      ? typed
                                      : 0,
                        })}
                    </span>
                </Box>
            </Box>
        </Box>
    );
}

/** Each access's name and the sentence that says what it means. */
function accessInfo(access: HappyAgentComputeAccessName): {
    readonly label: string;
    readonly description: string;
} {
    const words = t().settingsAccess.compute;
    return access === "shared"
        ? { label: words.shared, description: words.sharedDescription }
        : { label: words.private, description: words.privateDescription };
}

const ACCESS_ORDER: readonly HappyAgentComputeAccessName[] = ["shared", "private"];

const OS_GLYPH = {
    macos: "logo-apple",
    linux: "logo-tux",
    windows: "logo-windows",
    other: "server-outline",
} as const;

/** A machine's tile hue, by its operating system. */
const OS_TONE = {
    macos: "gray",
    linux: "orange",
    windows: "blue",
    other: "indigo",
} as const;

function ownerText(owner: NonNullable<HappyAgentComputeMachineRow["owner"]>): string {
    const words = t().settingsAccess.compute;
    if (owner.kind === "reader") return words.yours;
    return owner.name ? words.ownerNamed({ name: owner.name }) : words.ownerMember;
}

function agentsText(machine: HappyAgentComputeMachineRow): string {
    const words = t().settingsAccess.compute;
    if (machine.concurrency === 0) return words.agentsUnlimited({ count: machine.agentCount });
    return words.agentsOf({ agents: machine.agentCount, count: machine.concurrency });
}

/** What a machine's access means, said of its owner where it is someone else's. */
function accessText(machine: HappyAgentComputeMachineRow): string {
    if (machine.access === "shared" || machine.owner?.kind !== "member")
        return accessInfo(machine.access).description;
    const words = t().settingsAccess.compute;
    return machine.owner.name
        ? words.memberDescription({ name: machine.owner.name })
        : words.memberDescriptionUnnamed;
}

function boundaryText(boundary: NonNullable<HappyAgentComputeMachineRow["boundary"]>): string {
    const words = t().settingsAccess.compute;
    if (boundary.unrestricted)
        return [boundary.reason, words.noSandboxNote].filter(Boolean).join(" ");
    return boundary.reason
        ? words.boundaryReason({ reason: boundary.reason.replace(/\.$/, "") })
        : words.boundary;
}

function HappyAgentComputeTags(props: { readonly machine: HappyAgentComputeMachineRow }) {
    const machine = props.machine;
    return (
        <>
            <span className="happy-agent-compute__tag" data-access={machine.access}>
                {accessInfo(machine.access).label}
            </span>
            {machine.owner ? (
                <span className="happy-agent-compute__tag" data-owner={machine.owner.kind}>
                    {ownerText(machine.owner)}
                </span>
            ) : null}
            {machine.boundary?.unrestricted ? (
                <span className="happy-agent-compute__tag" data-sandbox="none">
                    {t().settingsAccess.compute.noSandbox}
                </span>
            ) : null}
            {machine.policy ? <HappyAgentPolicyBadge actions={machine.policy.actions} /> : null}
        </>
    );
}

function HappyAgentComputeMachineItem(props: {
    readonly machine: HappyAgentComputeMachineRow;
    onOpen: (machineId: string) => void;
}) {
    const words = t().settingsAccess.compute;
    const machine = props.machine;
    return (
        <button
            className="happy-agent-compute__row"
            data-happy-desktop-ui="compute-machine"
            onClick={() => props.onOpen(machine.id)}
            type="button"
        >
            <IconTile ionicon={OS_GLYPH[machine.os]} tone={OS_TONE[machine.os]} />
            <span className="happy-agent-compute__text">
                <span className="happy-agent-compute__title">
                    <span className="happy-agent-compute__name">{machine.name}</span>
                    <HappyAgentComputeTags machine={machine} />
                </span>
                <span className="happy-agent-compute__meta">
                    {[machine.detail, machine.versions, agentsText(machine)]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
                {machine.description ? (
                    <span className="happy-agent-compute__description" title={machine.description}>
                        {machine.description}
                    </span>
                ) : null}
                {machine.boundary ? (
                    <span
                        className="happy-agent-compute__warning"
                        title={boundaryText(machine.boundary)}
                    >
                        {machine.boundary.unrestricted
                            ? boundaryText(machine.boundary)
                            : machine.boundary.reason
                              ? words.fullAccessOnlyReason({ reason: machine.boundary.reason })
                              : words.fullAccessOnly}
                    </span>
                ) : null}
            </span>
            <span className="happy-agent-compute__status" data-status={machine.status}>
                <span className="happy-agent-compute__dot" />
                {words.status({ status: machine.status })}
            </span>
            <Icon name="chevron-right" size={14} />
        </button>
    );
}

/**
 * Settings › Compute on a Happy Cloud server: the requests to join the
 * reader's private machines, then every machine agents can join with who it is
 * for and how many agents are on it. A manager adds a shared or private
 * machine; a member adds a private machine of their own. Under them, where
 * the server rents them, the sandboxes agents rent by the minute.
 */
export function HappyAgentComputeSettings(props: HappyAgentComputeSettingsProps) {
    const words = t().settingsAccess.compute;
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
    if (props.machines.length === 0 && props.requests.length === 0 && !props.sandboxes)
        return (
            <Box className="happy-agent-compute__empty">
                <EmptyState
                    {...(props.add === "none"
                        ? {}
                        : {
                              action: {
                                  icon: "plus",
                                  label: words.addComputer,
                                  onClick: props.onMachineAdd,
                              },
                          })}
                    description={
                        props.add === "any"
                            ? words.emptyAny
                            : props.add === "private"
                              ? words.emptyPrivate
                              : words.emptyNone
                    }
                    icon="terminal"
                    title={words.empty}
                />
            </Box>
        );
    return (
        <>
            {props.actionError ? (
                <Banner tone="danger" title={t().common.state.failed}>
                    {props.actionError}
                </Banner>
            ) : props.actionNotice ? (
                <Banner tone="info">{props.actionNotice}</Banner>
            ) : null}
            {props.requests.length > 0 ? (
                <HappyAgentSettingsSection
                    description={words.requestsDescription}
                    title={words.requests}
                >
                    <Box
                        className="happy-agent-compute__list"
                        data-happy-desktop-ui="compute-join-requests"
                    >
                        {props.requests.map((request) => (
                            <Box
                                className="happy-agent-compute__row"
                                data-happy-desktop-ui="compute-join-request"
                                key={request.key}
                            >
                                <IconTile ionicon="hand-left-outline" tone="purple" />
                                <span className="happy-agent-compute__text">
                                    <span className="happy-agent-compute__name">
                                        {request.agent}
                                    </span>
                                    <span className="happy-agent-compute__meta" data-wrap="">
                                        {words.wantsToJoin({
                                            machine: request.machine,
                                            when: request.when,
                                        })}
                                    </span>
                                </span>
                                <span className="happy-agent-compute__row-actions">
                                    <Button
                                        disabled={request.answering === "approve"}
                                        loading={request.answering === "deny"}
                                        onClick={() => props.onRequestAnswer(request.key, false)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {words.deny}
                                    </Button>
                                    <Button
                                        disabled={request.answering === "deny"}
                                        loading={request.answering === "approve"}
                                        onClick={() => props.onRequestAnswer(request.key, true)}
                                        size="small"
                                    >
                                        {words.approve}
                                    </Button>
                                </span>
                            </Box>
                        ))}
                    </Box>
                </HappyAgentSettingsSection>
            ) : null}
            <HappyAgentSettingsSection
                description={
                    props.add === "any"
                        ? words.computersAny
                        : props.add === "private"
                          ? words.computersPrivate
                          : words.computersNone
                }
                title={words.computers}
            >
                <Box className="happy-agent-compute__list" data-happy-desktop-ui="compute-machines">
                    {props.machines.length === 0 ? (
                        <Box className="happy-agent-compute__none">{words.noComputers}</Box>
                    ) : (
                        props.machines.map((machine) => (
                            <HappyAgentComputeMachineItem
                                key={machine.id}
                                machine={machine}
                                onOpen={props.onMachineOpen}
                            />
                        ))
                    )}
                </Box>
                {props.add === "none" ? null : (
                    <Box className="happy-agent-compute__actions">
                        <Button
                            icon="plus"
                            onClick={props.onMachineAdd}
                            size="small"
                            variant="secondary"
                        >
                            {words.addComputer}
                        </Button>
                    </Box>
                )}
            </HappyAgentSettingsSection>
            {props.sandboxes ? <HappyAgentComputeSandboxes {...props.sandboxes} /> : null}
        </>
    );
}

/** An agent on a machine, as its dialog lists it. */
export interface HappyAgentComputeMachineAgentRow {
    readonly id: string;
    /** The agent's title, already worded where the reader may not see it. */
    readonly title: string;
    /** True while it is being taken off the machine. */
    readonly removing: boolean;
}

/** A machine's editable fields, as typed. */
export interface HappyAgentComputeMachineEditDraft {
    readonly name: string;
    readonly description: string;
    /** False for no limit. */
    readonly limited: boolean;
    /** The limit as typed, kept while no limit is chosen. */
    readonly concurrency: string;
}

/**
 * The sections of a machine's dialog; `monitoring` only where its telemetry
 * can be read, `policies` only where one covers it.
 */
export type HappyAgentComputeMachineSectionId = "general" | "agents" | "monitoring" | "policies";

export interface HappyAgentComputeMachineDialogProps {
    /** The section it opens on; `general` when absent. */
    readonly defaultSection?: HappyAgentComputeMachineSectionId;
    readonly machine: HappyAgentComputeMachineRow;
    readonly agents: readonly HappyAgentComputeMachineAgentRow[];
    /**
     * Its live telemetry, mounted only while Monitoring is the open section, so
     * nothing is read before then; absent where the server offers none.
     */
    readonly monitoring?: ReactNode;
    /** The most agents it may take at once; null when its operator set no ceiling. */
    readonly maxConcurrency: number | null;
    /** Shown only where `machine.manageable`. */
    readonly draft: HappyAgentComputeMachineEditDraft;
    readonly saving: boolean;
    /** Why the last save did not go through. */
    readonly error?: string;
    /** Why the last removal did not go through. */
    readonly actionError?: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onLimitedChange: (limited: boolean) => void;
    onConcurrencyChange: (value: string) => void;
    onSave: () => void;
    onAgentRemove: (agentId: string) => void;
    /** Asks to delete it; offered only where `machine.manageable`. */
    onDelete: () => void;
    onClose: () => void;
}

/**
 * One machine, in sections: what it is and who it is for, the agents on it,
 * its live telemetry, and the policies covering it. A reader who may manage it also changes its
 * name, description and how many agents it takes at once; Save stands under
 * every section and saves them all.
 */
export function HappyAgentComputeMachineDialog(props: HappyAgentComputeMachineDialogProps) {
    const words = t().settingsAccess.compute;
    const machine = props.machine;
    const sectionWords = t().settingsAccess.dialogSections;
    const [chosen, setChosen] = useState<HappyAgentComputeMachineSectionId>(
        props.defaultSection ?? "general",
    );
    const policies = machine.policy?.policies ?? [];
    const monitored = props.monitoring !== undefined;
    // What a section shows may stop being offered while it is open.
    const section =
        (chosen === "policies" && policies.length === 0) || (chosen === "monitoring" && !monitored)
            ? "general"
            : chosen;
    const sections: readonly (ModalSection & {
        readonly id: HappyAgentComputeMachineSectionId;
    })[] = [
        { id: "general", label: sectionWords.general, icon: "settings" },
        { id: "agents", label: sectionWords.agents, icon: "agents" },
        ...(monitored
            ? [
                  {
                      id: "monitoring" as const,
                      label: sectionWords.monitoring,
                      icon: "pulse" as const,
                  },
              ]
            : []),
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
    const close = (): void => {
        if (!props.saving) props.onClose();
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={props.saving}
                fill
                footer={
                    machine.manageable ? (
                        <Button loading={props.saving} onClick={props.onSave}>
                            {t().common.action.save}
                        </Button>
                    ) : undefined
                }
                icon="terminal"
                onClose={close}
                size="sections"
                title={machine.name}
            >
                <ModalSections
                    activeSectionId={section}
                    label={sectionWords.label}
                    onSectionSelect={(id) => {
                        const next = sections.find((candidate) => candidate.id === id);
                        if (next) setChosen(next.id);
                    }}
                    sections={sections}
                >
                    <Box
                        className="happy-agent-compute__form"
                        data-happy-desktop-ui="compute-machine-detail"
                        data-section={section}
                    >
                        {props.error ? (
                            <Banner tone="danger" title={words.notSaved}>
                                {props.error}
                            </Banner>
                        ) : props.actionError ? (
                            <Banner tone="danger" title={t().common.state.failed}>
                                {props.actionError}
                            </Banner>
                        ) : null}
                        {section === "general" ? (
                            <>
                                <Box className="happy-agent-compute__summary">
                                    <span className="happy-agent-compute__title">
                                        <HappyAgentComputeTags machine={machine} />
                                        <span
                                            className="happy-agent-compute__status"
                                            data-status={machine.status}
                                        >
                                            <span className="happy-agent-compute__dot" />
                                            {words.status({ status: machine.status })}
                                        </span>
                                    </span>
                                    <span className="happy-agent-compute__meta" data-wrap="">
                                        {accessText(machine)}
                                    </span>
                                    <span className="happy-agent-compute__meta" data-wrap="">
                                        {machine.detail}
                                    </span>
                                    {machine.versions ? (
                                        <span className="happy-agent-compute__meta" data-wrap="">
                                            {machine.versions}
                                        </span>
                                    ) : null}
                                </Box>
                                {machine.boundary ? (
                                    <Banner
                                        tone="warning"
                                        title={
                                            machine.boundary.unrestricted
                                                ? words.noSandbox
                                                : words.restricted
                                        }
                                    >
                                        {boundaryText(machine.boundary)}
                                    </Banner>
                                ) : null}
                                {machine.manageable ? (
                                    <>
                                        <TextField
                                            disabled={props.saving}
                                            fullWidth
                                            label={t().common.word.name}
                                            onSubmit={props.onSave}
                                            onValueChange={props.onNameChange}
                                            value={props.draft.name}
                                        />
                                        <TextField
                                            disabled={props.saving}
                                            fullWidth
                                            hint={words.descriptionHint}
                                            label={t().common.word.description}
                                            multiline
                                            onValueChange={props.onDescriptionChange}
                                            rows={3}
                                            value={props.draft.description}
                                        />
                                        <Box className="happy-agent-compute__danger">
                                            <span className="happy-agent-compute__text">
                                                <span className="happy-agent-compute__name">
                                                    {words.deleteTitle}
                                                </span>
                                                <span
                                                    className="happy-agent-compute__meta"
                                                    data-wrap=""
                                                >
                                                    {words.deleteHint}
                                                </span>
                                            </span>
                                            <Button
                                                disabled={props.saving}
                                                onClick={props.onDelete}
                                                size="small"
                                                variant="danger"
                                            >
                                                {words.deleteEllipsis}
                                            </Button>
                                        </Box>
                                    </>
                                ) : null}
                            </>
                        ) : section === "agents" ? (
                            <>
                                <Box className="happy-agent-compute__agents">
                                    <span className="happy-agent-compute__heading">
                                        {machine.concurrency === 0
                                            ? words.agentsHeadingUnlimited({
                                                  agents: String(machine.agentCount),
                                              })
                                            : words.agentsHeading({
                                                  agents: String(machine.agentCount),
                                                  limit: String(machine.concurrency),
                                              })}
                                    </span>
                                    <Box
                                        className="happy-agent-compute__list"
                                        data-happy-desktop-ui="compute-machine-agents"
                                    >
                                        {props.agents.length === 0 ? (
                                            <Box className="happy-agent-compute__none">
                                                {words.noAgents}
                                            </Box>
                                        ) : (
                                            props.agents.map((agent) => (
                                                <Box
                                                    className="happy-agent-compute__agent"
                                                    data-happy-desktop-ui="compute-machine-agent"
                                                    key={agent.id}
                                                >
                                                    <span className="happy-agent-compute__name">
                                                        {agent.title}
                                                    </span>
                                                    {machine.manageable ? (
                                                        <Button
                                                            loading={agent.removing}
                                                            onClick={() =>
                                                                props.onAgentRemove(agent.id)
                                                            }
                                                            size="small"
                                                            variant="ghost"
                                                        >
                                                            {t().common.action.remove}
                                                        </Button>
                                                    ) : null}
                                                </Box>
                                            ))
                                        )}
                                    </Box>
                                </Box>
                                {machine.manageable ? (
                                    <HappyAgentComputeConcurrency
                                        concurrency={props.draft.concurrency}
                                        disabled={props.saving}
                                        limited={props.draft.limited}
                                        maxConcurrency={props.maxConcurrency}
                                        onConcurrencyChange={props.onConcurrencyChange}
                                        onLimitedChange={props.onLimitedChange}
                                        onSubmit={props.onSave}
                                    />
                                ) : null}
                            </>
                        ) : section === "monitoring" ? (
                            props.monitoring
                        ) : (
                            <HappyAgentPolicySection policies={policies} />
                        )}
                    </Box>
                </ModalSections>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentComputeMachineDeleteDialogProps {
    /** The computer's name, as its dialog showed it. */
    readonly name: string;
    /** True while the deletion is under way. */
    readonly deleting: boolean;
    /** Why the last attempt did not go through. */
    readonly error?: string;
    onDelete: () => void;
    onClose: () => void;
}

/**
 * Confirms deleting a computer, and says what happens to the agents on it. It
 * stays up while the deletion runs, and says so inside itself when it fails.
 */
export function HappyAgentComputeMachineDeleteDialog(
    props: HappyAgentComputeMachineDeleteDialogProps,
) {
    const words = t().settingsAccess.compute;
    const close = props.deleting ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.deleting} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={props.deleting} onClick={props.onDelete} variant="danger">
                            {words.deleteComputer}
                        </Button>
                    </>
                }
                icon="trash"
                onClose={close}
                size="small"
                title={words.deleteConfirm({ name: props.name })}
                tone="danger"
            >
                <Box
                    className="happy-agent-compute__form"
                    data-happy-desktop-ui="compute-machine-delete"
                >
                    {props.error ? (
                        <Banner tone="danger" title={words.notDeleted}>
                            {props.error}
                        </Banner>
                    ) : null}
                    <p className="happy-agent-compute__note">{words.deleteBody}</p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** What a new machine will be, as the form holds it. */
export interface HappyAgentComputeMachineAddDraft {
    readonly access: HappyAgentComputeAccessName;
    /** False for no limit. */
    readonly limited: boolean;
    /** The limit as typed, kept while no limit is chosen. */
    readonly concurrency: string;
}

/** A system the server publishes an installer for. */
export type HappyAgentComputeSystemName = "linux" | "macos" | "windows";

/** The one-time install, as the dialog shows it. */
export interface HappyAgentComputeInstallView {
    readonly access: HappyAgentComputeAccessName;
    /** 0 means no limit. */
    readonly concurrency: number;
    /** Exactly as the server sent them; null where it publishes no installer. */
    readonly commands: { readonly unix: string; readonly windows: string } | null;
    /** The systems an installer is published for; empty when the server did not say. */
    readonly systems: readonly HappyAgentComputeSystemName[];
    /** What the server says is not available yet. */
    readonly notice?: string;
    readonly token: string;
    readonly clusterUrl: string;
    /** Already worded, for example "Expires in 1 hour". */
    readonly expires: string;
}

/** The dialog's two steps: the form, while it is being filled or sent, then the install. */
export type HappyAgentComputeMachineAddStage =
    | {
          readonly step: "form";
          readonly draft: HappyAgentComputeMachineAddDraft;
          readonly creating: boolean;
          readonly error?: string;
      }
    | { readonly step: "install"; readonly install: HappyAgentComputeInstallView };

export interface HappyAgentComputeMachineAddDialogProps {
    /** `private` offers only a private machine; a shared one needs admin permission. */
    readonly accesses: "any" | "private";
    readonly stage: HappyAgentComputeMachineAddStage;
    onAccessChange: (access: HappyAgentComputeAccessName) => void;
    onLimitedChange: (limited: boolean) => void;
    onConcurrencyChange: (value: string) => void;
    onCreate: () => void;
    onClose: () => void;
}

function HappyAgentComputeCommand(props: {
    readonly label: string;
    readonly text: string;
    readonly copyLabel: string;
}) {
    return (
        <Box className="happy-agent-compute__command" data-happy-desktop-ui="compute-command">
            <Box className="happy-agent-compute__command-head">
                <span>{props.label}</span>
                <CopyButton
                    caption={t().common.action.copy}
                    className="happy-agent-compute__copy"
                    copiedCaption={t().common.state.copied}
                    label={props.copyLabel}
                    text={props.text}
                />
            </Box>
            <code className="happy-agent-compute__command-text">{props.text}</code>
        </Box>
    );
}

/** The unix command's systems by name, as published; both when the server did not say. */
function unixSystemsText(systems: readonly HappyAgentComputeSystemName[]): string {
    const linux = systems.includes("linux");
    const macos = systems.includes("macos");
    if (linux && !macos) return "Linux";
    if (macos && !linux) return "macOS";
    return t().settingsAccess.compute.unixBoth;
}

function HappyAgentComputeInstall(props: { readonly install: HappyAgentComputeInstallView }) {
    const { install } = props;
    const commands = install.commands;
    const unix = unixSystemsText(install.systems);
    const windows = install.systems.length === 0 || install.systems.includes("windows");
    const words = t().settingsAccess.compute;
    const taking =
        install.concurrency === 0
            ? words.takingAny
            : words.takingUpTo({ count: install.concurrency });
    const expires = install.expires;
    // Without a published installer, the supervisor is set up by hand with the address and token.
    const what =
        commands === null
            ? install.access === "private"
                ? words.installManualPrivate({ taking, expires })
                : words.installManualShared({ taking, expires })
            : install.access === "shared"
              ? words.installShared({ taking, expires })
              : words.installPrivate({ taking, expires });
    return (
        <>
            <p className="happy-agent-compute__note">{what}</p>
            {install.notice ? (
                <Banner tone="info" title={words.notEverySystem}>
                    {install.notice}
                </Banner>
            ) : null}
            {commands === null ? (
                <>
                    <HappyAgentComputeCommand
                        copyLabel={words.copyServerAddress}
                        label={words.server}
                        text={install.clusterUrl}
                    />
                    <HappyAgentComputeCommand
                        copyLabel={words.copyJoinToken}
                        label={words.joinToken}
                        text={install.token}
                    />
                </>
            ) : (
                <>
                    <HappyAgentComputeCommand
                        copyLabel={words.copySystemCommand({ system: unix })}
                        label={unix}
                        text={commands.unix}
                    />
                    {windows ? (
                        <HappyAgentComputeCommand
                            copyLabel={t().settingsAccess.tunnels.copyWindowsCommand}
                            label={t().settingsAccess.tunnels.windows}
                            text={commands.windows}
                        />
                    ) : null}
                </>
            )}
        </>
    );
}

/** Adds a machine: who it is for and how many agents it takes, then the one-time command that installs it. */
export function HappyAgentComputeMachineAddDialog(props: HappyAgentComputeMachineAddDialogProps) {
    const words = t().settingsAccess.compute;
    const stage = props.stage;
    const busy = stage.step === "form" && stage.creating;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    stage.step === "install" ? (
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    ) : (
                        <>
                            <Button disabled={busy} onClick={props.onClose} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button loading={busy} onClick={props.onCreate}>
                                {words.createInstall}
                            </Button>
                        </>
                    )
                }
                icon="terminal"
                onClose={busy ? undefined : props.onClose}
                size="large"
                title={words.addTitle}
            >
                <Box
                    className="happy-agent-compute__form"
                    data-happy-desktop-ui="compute-machine-add"
                >
                    {stage.step === "install" ? (
                        <HappyAgentComputeInstall install={stage.install} />
                    ) : (
                        <>
                            {stage.error ? (
                                <Banner tone="danger" title={words.noInstall}>
                                    {stage.error}
                                </Banner>
                            ) : null}
                            <Box
                                aria-label={words.whoFor}
                                className="happy-agent-compute__options"
                                role="radiogroup"
                            >
                                {ACCESS_ORDER.map((access) => {
                                    const locked =
                                        props.accesses === "private" && access !== "private";
                                    return (
                                        <button
                                            aria-checked={stage.draft.access === access}
                                            className="happy-agent-compute__option"
                                            data-happy-desktop-ui="compute-access"
                                            disabled={busy || locked}
                                            key={access}
                                            onClick={() => props.onAccessChange(access)}
                                            role="radio"
                                            type="button"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="happy-agent-compute__radio"
                                            />
                                            <span className="happy-agent-compute__option-text">
                                                <span className="happy-agent-compute__option-line">
                                                    <span className="happy-agent-compute__option-label">
                                                        {accessInfo(access).label}
                                                    </span>
                                                    {locked ? (
                                                        <span className="happy-agent-compute__option-lock">
                                                            {words.needsAdmin}
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <span className="happy-agent-compute__option-description">
                                                    {accessInfo(access).description}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </Box>
                            <HappyAgentComputeConcurrency
                                concurrency={stage.draft.concurrency}
                                disabled={busy}
                                limited={stage.draft.limited}
                                maxConcurrency={null}
                                onConcurrencyChange={props.onConcurrencyChange}
                                onLimitedChange={props.onLimitedChange}
                                onSubmit={props.onCreate}
                            />
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
