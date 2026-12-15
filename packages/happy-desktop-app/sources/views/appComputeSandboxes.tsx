import {
    happyAgentMoneyExponent,
    happyAgentSandboxActions,
    happyAgentSandboxTierOf,
    type HappyAgentSandbox,
    type HappyAgentSandboxesSnapshot,
    type HappyAgentSandboxesStore,
    type HappyAgentSandboxTier,
} from "happy-desktop-state";
import {
    HappyAgentComputeSandboxStopDialog,
    type HappyAgentComputeSandboxesProps,
    type HappyAgentComputeSandboxRow,
    type HappyAgentComputeSandboxTierRow,
} from "happy-desktop-ui";

const MINUTE = 60_000;

const OS_NAMES: Readonly<Record<string, string>> = { linux: "Linux", macos: "macOS" };

/** A span of minutes as people say it, for example "12 min", "2 h 5 min" or "3 days". */
export function sandboxDurationText(minutes: number): string {
    const whole = Math.max(0, Math.floor(minutes));
    if (whole < 1) return "less than a minute";
    if (whole < 60) return `${String(whole)} min`;
    if (whole < 24 * 60) {
        const rest = whole % 60;
        return `${String(Math.floor(whole / 60))} h${rest === 0 ? "" : ` ${String(rest)} min`}`;
    }
    const days = Math.floor(whole / (24 * 60));
    return `${String(days)} ${days === 1 ? "day" : "days"}`;
}

/**
 * An amount of the team's credits, which may be a fraction of the currency's
 * smallest unit, as the reader reads money: "$0.34", or "$0.004" for a price.
 */
export function sandboxMoneyText(minor: number, currency: string): string {
    const exponent = happyAgentMoneyExponent(currency);
    return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currency.toUpperCase(),
        minimumFractionDigits: exponent,
        maximumFractionDigits: exponent + 3,
    }).format(minor / 10 ** exponent);
}

/** Why a sandbox ended, by the reason the cluster names; one it doesn't know is shown as sent. */
const STOPPED_REASONS: Readonly<Record<string, string>> = {
    explicit: "on request",
    idle: "after it was idle",
    out_of_credits: "when the credits ran out",
    source_stopped: "at its source's run limit",
    removed: "when its source was removed",
    provision_failed: "while it was being made",
};

function reasonText(sandbox: HappyAgentSandbox): string {
    const reason = sandbox.stoppedReason;
    if (reason === null) return "";
    return ` ${STOPPED_REASONS[reason] ?? `(${reason.replace(/_/gu, " ")})`}`;
}

function stateText(sandbox: HappyAgentSandbox, now: number): string {
    const since = sandboxDurationText((now - sandbox.stateAt) / MINUTE);
    switch (sandbox.state) {
        case "provisioning":
            return `Starting for ${since}`;
        case "running":
            return `Running for ${since}`;
        case "suspended":
            return `Suspended for ${since}`;
        case "failed":
            return `Failed to start ${since} ago${reasonText(sandbox)}`;
        case "stopped":
            return `Stopped ${since} ago${reasonText(sandbox)}`;
    }
}

function idleText(sandbox: HappyAgentSandbox, now: number): string | undefined {
    if (sandbox.state !== "running" || sandbox.idleAt === null) return undefined;
    const verb = sandbox.canSuspend ? "Suspends" : "Shuts down";
    const left = (sandbox.idleAt - now) / MINUTE;
    if (left < 1) return `${verb} within a minute if idle`;
    return `${verb} in ${sandboxDurationText(left)} if idle`;
}

/** The currency a sandbox's charge is counted in: its tier's, as `GET /v0/sandboxes/tiers` prices it. */
const DEFAULT_CURRENCY = "usd";

function sandboxRow(
    sandbox: HappyAgentSandbox,
    snapshot: HappyAgentSandboxesSnapshot,
    agentsOpen: boolean,
): HappyAgentComputeSandboxRow {
    const actions = snapshot.access.control ? happyAgentSandboxActions(sandbox) : [];
    const pending = snapshot.pending.get(sandbox.id);
    const idle = idleText(sandbox, snapshot.now);
    const tier = happyAgentSandboxTierOf(sandbox, snapshot.tiers);
    const currency = tier?.currency ?? DEFAULT_CURRENCY;
    const agentId = sandbox.agentId;
    return {
        id: sandbox.id,
        name: sandbox.name,
        tier: tier?.name ?? sandbox.tier,
        detail: [
            sandbox.pluginName,
            stateText(sandbox, snapshot.now),
            `${sandboxDurationText(sandbox.billedMinutes)} used, ${sandboxMoneyText(sandbox.chargedMinor, currency)}`,
        ].join(" · "),
        state: sandbox.state,
        ...(idle ? { idle } : {}),
        ...(agentId !== null
            ? {
                  agent: {
                      id: agentId,
                      title: sandbox.agentTitle ?? "an agent you can't open",
                      openable: agentsOpen && sandbox.agentTitle !== null,
                  },
              }
            : {}),
        suspend: actions.includes("suspend"),
        resume: actions.includes("resume"),
        stop: actions.includes("stop"),
        ...(pending === "suspend" || pending === "resume" ? { pending } : {}),
    };
}

/** Whole gigabytes where they divide evenly, else one decimal. */
function gigabytesText(megabytes: number): string {
    const gigabytes = megabytes / 1_024;
    return `${Number.isInteger(gigabytes) ? String(gigabytes) : gigabytes.toFixed(1)} GB`;
}

function tierRow(
    tier: HappyAgentSandboxTier,
    pluginNames: ReadonlyMap<string, string>,
): HappyAgentComputeSandboxTierRow {
    const os = OS_NAMES[tier.os] ?? tier.os;
    const machine = [
        pluginNames.get(tier.plugin) ?? tier.plugin,
        `${os} ${tier.arch}`.trim(),
        `${String(tier.vcpus)} vCPU`,
        `${gigabytesText(tier.memoryMb)} memory`,
        `${String(tier.diskGb)} GB disk`,
    ].join(" · ");
    const idle =
        tier.idle === "suspend"
            ? "Suspends when idle and keeps its disk"
            : "Shuts down when idle and deletes its disk";
    const limit =
        tier.maxRunMinutes === null
            ? ""
            : `. Runs at most ${sandboxDurationText(tier.maxRunMinutes)} at a time`;
    return {
        id: `${tier.plugin}/${tier.id}`,
        name: tier.name,
        machine,
        idle: `${idle}${limit}`,
        perMinute: `${sandboxMoneyText(tier.pricePerMinuteMinor, tier.currency)} a minute`,
        perHour: `${sandboxMoneyText(tier.pricePerMinuteMinor * 60, tier.currency)} an hour`,
        os: tier.os,
    };
}

const ACTION_VERBS = { suspend: "suspend", resume: "resume", stop: "stop" } as const;

/** The Sandboxes group of Settings › Compute on Happy Cloud, as its props, from its store. */
export function appComputeSandboxesProps(
    snapshot: HappyAgentSandboxesSnapshot,
    store: HappyAgentSandboxesStore,
    links: {
        /** Opens the conversation of the agent a sandbox was made for; absent where none opens. */
        readonly onAgentOpen?: (agentId: string) => void;
        /** Opens Settings › Billing; absent where the reader can't open it. */
        readonly onBillingOpen?: () => void;
    },
): HappyAgentComputeSandboxesProps {
    const failure = snapshot.actionFailure;
    const onAgentOpen = links.onAgentOpen;
    return {
        ...(snapshot.error ? { error: snapshot.error.message } : {}),
        ...(snapshot.actionNotice ? { actionNotice: snapshot.actionNotice } : {}),
        ...(failure
            ? {
                  actionFailure: {
                      title: `Couldn't ${ACTION_VERBS[failure.action]} ${failure.name}`,
                      message: failure.error.message,
                  },
              }
            : {}),
        idleLimit: {
            minutes: snapshot.idleMinutes,
            editable: snapshot.access.settings,
            saving: snapshot.idleSaving,
            ...(snapshot.idleSaveError ? { error: snapshot.idleSaveError.message } : {}),
        },
        loading: snapshot.loading,
        onActionFailureDismiss: () => store.actionFailureDismiss(),
        onAgentOpen: (agentId) => onAgentOpen?.(agentId),
        ...(links.onBillingOpen ? { onBillingOpen: links.onBillingOpen } : {}),
        onIdleMinutesChange: (minutes) => store.idleMinutesUpdate(minutes),
        onResume: (sandboxId) => store.sandboxResume(sandboxId),
        onStop: (sandboxId) => store.sandboxStopOpen(sandboxId),
        onSuspend: (sandboxId) => store.sandboxSuspend(sandboxId),
        sandboxes: snapshot.sandboxes.map((sandbox) =>
            sandboxRow(sandbox, snapshot, onAgentOpen !== undefined),
        ),
        // Tiers carry no plugin name; a sandbox of the same plugin lends its own.
        tiers: snapshot.tiers.map((tier) =>
            tierRow(
                tier,
                new Map(snapshot.sandboxes.map((sandbox) => [sandbox.plugin, sandbox.pluginName])),
            ),
        ),
    };
}

/** The confirmation that stops a sandbox, while one is asked about. */
export function AppComputeSandboxStopDialog(props: {
    readonly snapshot: HappyAgentSandboxesSnapshot;
    readonly store: HappyAgentSandboxesStore;
}) {
    const stop = props.snapshot.stop;
    if (!stop) return null;
    return (
        <HappyAgentComputeSandboxStopDialog
            {...(stop.step === "failed" ? { error: stop.error.message } : {})}
            name={stop.name}
            onClose={() => props.store.sandboxStopClose()}
            onConfirm={() => props.store.sandboxStop()}
            stopping={stop.step === "stopping"}
        />
    );
}
