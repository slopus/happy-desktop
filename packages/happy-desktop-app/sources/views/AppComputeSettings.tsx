import { formatDate, t } from "happy-desktop-i18n";
import {
    happyAgentComputeOsName,
    type HappyAgentComputeApproval,
    type HappyAgentComputeMachine,
    type HappyAgentComputeMachineAdd,
    type HappyAgentComputeSnapshot,
    type HappyAgentComputeStore,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentSandboxesSnapshot,
    type HappyAgentSandboxesStore,
    type HappyAgentSystemMonitorStore,
} from "happy-desktop-state";
import {
    HappyAgentComputeMachineAddDialog,
    HappyAgentComputeMachineDeleteDialog,
    HappyAgentComputeMachineDialog,
    HappyAgentComputeSettings,
    type HappyAgentComputeJoinRequestRow,
    type HappyAgentComputeMachineAddStage,
    type HappyAgentComputeMachineRow,
} from "happy-desktop-ui";
import { appPolicyNoticeField } from "./appPolicyNotice";
import { AppSystemMonitorSettings } from "./AppSystemMonitorSettings";
import { AppComputeSandboxStopDialog, appComputeSandboxesProps } from "./appComputeSandboxes";

/** Settings › Compute on Happy Cloud, composed from its store. */
export function AppComputeSettings(props: {
    readonly snapshot: HappyAgentComputeSnapshot;
    readonly store: HappyAgentComputeStore;
    /** The server's policies, for the ones covering each computer. */
    readonly policies: HappyAgentPoliciesSnapshot;
    /** A computer's live telemetry, for its dialog's Monitoring section. */
    readonly machineMonitor?: (machineId: string) => HappyAgentSystemMonitorStore | undefined;
    /**
     * The sandboxes agents rent, listed under the installed computers where the
     * server offers them or still has some; absent where there are none.
     */
    readonly sandboxes?: {
        readonly snapshot: HappyAgentSandboxesSnapshot;
        readonly store: HappyAgentSandboxesStore;
        /** Opens the conversation of the agent a sandbox was made for. */
        readonly onAgentOpen?: (agentId: string) => void;
        /** Opens Settings › Billing, where the team's Happy credits are. */
        readonly onBillingOpen?: () => void;
    };
}) {
    const { snapshot, store } = props;
    const add = snapshot.machineAdd;
    const sandboxes = props.sandboxes;
    const sandboxesProps = sandboxes
        ? appComputeSandboxesProps(sandboxes.snapshot, sandboxes.store, {
              ...(sandboxes.onAgentOpen ? { onAgentOpen: sandboxes.onAgentOpen } : {}),
              ...(sandboxes.onBillingOpen ? { onBillingOpen: sandboxes.onBillingOpen } : {}),
          })
        : undefined;
    return (
        <>
            <HappyAgentComputeSettings
                {...(snapshot.error ? { error: snapshot.error.message } : {})}
                {...(snapshot.actionError ? { actionError: snapshot.actionError.message } : {})}
                {...(snapshot.actionNotice ? { actionNotice: snapshot.actionNotice } : {})}
                add={
                    snapshot.access === "manage"
                        ? "any"
                        : snapshot.access === "use"
                          ? "private"
                          : "none"
                }
                loading={snapshot.loading}
                machines={snapshot.machines.map((machine) => machineRow(machine, props.policies))}
                onMachineAdd={() => store.machineAddOpen()}
                onMachineOpen={(machineId) => store.machineDetailOpen(machineId)}
                onRequestAnswer={(key, approve) =>
                    store.approvalAnswer(key, approve ? "approve" : "deny")
                }
                requests={snapshot.approvals.map((approval) => requestRow(approval, snapshot))}
                {...(sandboxesProps ? { sandboxes: sandboxesProps } : {})}
            />
            {sandboxes ? (
                <AppComputeSandboxStopDialog
                    snapshot={sandboxes.snapshot}
                    store={sandboxes.store}
                />
            ) : null}
            {add ? (
                <HappyAgentComputeMachineAddDialog
                    accesses={snapshot.access === "manage" ? "any" : "private"}
                    onAccessChange={(access) => store.machineAddAccessUpdate(access)}
                    onClose={() => store.machineAddClose()}
                    onConcurrencyChange={(value) => store.machineAddConcurrencyUpdate(value)}
                    onCreate={() => store.machineAddCreate()}
                    onLimitedChange={(limited) => store.machineAddLimitedUpdate(limited)}
                    stage={addStage(add)}
                />
            ) : null}
            <AppComputeMachineDialogs
                {...(props.machineMonitor ? { machineMonitor: props.machineMonitor } : {})}
                policies={props.policies}
                snapshot={snapshot}
                store={store}
            />
        </>
    );
}

/**
 * A computer's own dialog, and the confirmation that takes its place while
 * it is up, over whatever opened it: Settings › Compute, or a task's Activity,
 * where the computer the agent runs on is listed.
 */
export function AppComputeMachineDialogs(props: {
    readonly snapshot: HappyAgentComputeSnapshot;
    readonly store: HappyAgentComputeStore;
    /** The server's policies, for the ones covering the computer. */
    readonly policies: HappyAgentPoliciesSnapshot;
    /** A computer's live telemetry, one store for each; absent where the server has none. */
    readonly machineMonitor?: (machineId: string) => HappyAgentSystemMonitorStore | undefined;
}) {
    const { snapshot, store } = props;
    const detail = snapshot.machineDetail;
    const deletion = snapshot.machineDeletion;
    const opened = detail
        ? snapshot.machines.find((machine) => machine.id === detail.machineId)
        : undefined;
    const monitor = opened ? props.machineMonitor?.(opened.id) : undefined;
    return deletion ? (
        <HappyAgentComputeMachineDeleteDialog
            {...(deletion.step === "failed" ? { error: deletion.error.message } : {})}
            deleting={deletion.step === "deleting"}
            name={deletion.name}
            onClose={() => store.machineDeleteClose()}
            onDelete={() => store.machineDelete(deletion.machineId)}
        />
    ) : detail && opened ? (
        <HappyAgentComputeMachineDialog
            {...(detail.step === "failed" ? { error: detail.error.message } : {})}
            {...(snapshot.actionError ? { actionError: snapshot.actionError.message } : {})}
            agents={opened.agents.map((agent) => ({
                id: agent.agentId,
                title: agent.title ?? t().app.compute.agentNoAccess,
                removing: snapshot.agentRemovals.has(`${opened.id}/${agent.agentId}`),
            }))}
            draft={detail.draft}
            machine={machineRow(opened, props.policies)}
            maxConcurrency={opened.maxConcurrency}
            {...(monitor
                ? {
                      monitoring: (
                          <AppSystemMonitorSettings embedded store={monitor} subject="computer" />
                      ),
                  }
                : {})}
            onAgentRemove={(agentId) => store.machineAgentRemove(opened.id, agentId)}
            onClose={() => store.machineDetailClose()}
            onDelete={() => store.machineDeleteOpen(opened.id)}
            onConcurrencyChange={(value) => store.machineConcurrencyUpdate(value)}
            onDescriptionChange={(value) => store.machineDescriptionUpdate(value)}
            onLimitedChange={(limited) => store.machineLimitedUpdate(limited)}
            onNameChange={(value) => store.machineNameUpdate(value)}
            onSave={() => store.machineSave()}
            saving={detail.step === "saving"}
        />
    ) : null;
}

function addStage(add: HappyAgentComputeMachineAdd): HappyAgentComputeMachineAddStage {
    switch (add.step) {
        case "shown": {
            const { expiresAt: _expiresAt, notice, ...install } = add.install;
            return {
                step: "install",
                install: {
                    ...install,
                    ...(notice === null ? {} : { notice }),
                    expires: expiresText(add.install.expiresAt),
                },
            };
        }
        case "failed":
            return { step: "form", draft: add.draft, creating: false, error: add.error.message };
        case "choosing":
        case "creating":
            return { step: "form", draft: add.draft, creating: add.step === "creating" };
    }
}

function machineRow(
    machine: HappyAgentComputeMachine,
    policies: HappyAgentPoliciesSnapshot,
): HappyAgentComputeMachineRow {
    const platform = [happyAgentComputeOsName(machine.os), machine.arch].filter(Boolean).join(" ");
    const detail = [
        machine.hostname !== machine.name ? machine.hostname : undefined,
        platform || undefined,
        machine.status === "online" ? undefined : sinceText(machine.since),
    ]
        .filter(Boolean)
        .join(" · ");
    const versions = [
        machine.supervisorVersion
            ? t().app.compute.supervisor({ version: machine.supervisorVersion })
            : undefined,
        machine.bootVersion ? t().app.compute.boot({ version: machine.bootVersion }) : undefined,
    ]
        .filter(Boolean)
        .join(" · ");
    const owner = machine.access.kind === "private" ? machine.access.owner : null;
    const full = machine.concurrency > 0 && machine.agents.length >= machine.concurrency;
    return {
        id: machine.id,
        name: machine.name,
        status: full && machine.status === "online" ? "full" : machine.status,
        os:
            machine.os === "macos" || machine.os === "linux" || machine.os === "windows"
                ? machine.os
                : "other",
        access: machine.access.kind,
        detail: detail || t().app.compute.noDetails,
        ...(versions ? { versions } : {}),
        ...(machine.description ? { description: machine.description } : {}),
        ...(owner
            ? {
                  owner:
                      owner.kind === "reader"
                          ? { kind: "reader" }
                          : { kind: "member", name: owner.name },
              }
            : {}),
        agentCount: machine.agents.length,
        concurrency: machine.concurrency,
        ...(machine.boundary.available
            ? {}
            : {
                  boundary: {
                      reason: machine.boundary.reason,
                      ...(machine.unrestricted ? { unrestricted: true as const } : {}),
                  },
              }),
        manageable: machine.manageable,
        ...appPolicyNoticeField(policies, machine.policy),
    };
}

function requestRow(
    approval: HappyAgentComputeApproval,
    snapshot: HappyAgentComputeSnapshot,
): HappyAgentComputeJoinRequestRow {
    const answering = snapshot.approvalAnswers.get(approval.key);
    return {
        key: approval.key,
        agent: approval.agentTitle ?? t().app.compute.anAgent,
        machine: approval.computerName ?? t().app.compute.yourComputer,
        when: sinceText(approval.createdAt) ?? t().app.time.justNow,
        ...(answering ? { answering } : {}),
    };
}

function sinceText(at: number): string | undefined {
    if (at <= 0) return undefined;
    const minutes = Math.round((Date.now() - at) / 60_000);
    const words = t().app.time;
    if (minutes < 1) return words.justNow;
    if (minutes < 60) return words.minutesAgo({ count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return words.hoursAgo({ count: hours });
    return formatDate(at, { month: "short", day: "numeric" });
}

function expiresText(at: number): string {
    const minutes = Math.round((at - Date.now()) / 60_000);
    const words = t().app.time;
    if (minutes <= 0) return words.expired;
    if (minutes < 60) return words.expiresInMinutes({ count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 48) return words.expiresInHours({ count: hours });
    return words.expiresOn({ date: formatDate(at, { month: "short", day: "numeric" }) });
}
