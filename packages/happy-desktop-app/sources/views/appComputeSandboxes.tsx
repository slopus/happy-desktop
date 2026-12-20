import { formatCurrency, formatNumber, t } from "happy-desktop-i18n";
import {
    happyAgentMoneyExponent,
    happyAgentSandboxActions,
    happyAgentSandboxesVisibility,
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
    const words = t().app.duration;
    const whole = Math.max(0, Math.floor(minutes));
    if (whole < 1) return words.lessThanMinute;
    if (whole < 60) return words.minutes({ count: whole });
    if (whole < 24 * 60) {
        const rest = whole % 60;
        const hours = Math.floor(whole / 60);
        return rest === 0
            ? words.hours({ count: hours })
            : words.hoursMinutes({ hours, minutes: rest });
    }
    return words.days({ count: Math.floor(whole / (24 * 60)) });
}

/**
 * An amount of the team's credits, which may be a fraction of the currency's
 * smallest unit, as the reader reads money: "$0.34", or "$0.004" for a price.
 */
export function sandboxMoneyText(minor: number, currency: string): string {
    const exponent = happyAgentMoneyExponent(currency);
    return formatCurrency(minor / 10 ** exponent, currency.toUpperCase(), {
        minimumFractionDigits: exponent,
        maximumFractionDigits: exponent + 3,
    });
}

/** Why a sandbox ended, by the reason the cluster names; one it doesn't know is shown as sent. */
function stoppedReasons(): Readonly<Record<string, string>> {
    const words = t().app.sandboxes;
    return {
        explicit: words.reasonExplicit,
        idle: words.reasonIdle,
        max_duration: words.reasonMaxDuration,
        out_of_credits: words.reasonOutOfCredits,
        source_stopped: words.reasonSourceStopped,
        removed: words.reasonRemoved,
        provision_failed: words.reasonProvisionFailed,
    };
}

/** A state followed by why it ended, when the cluster says why. */
function withReason(text: string, sandbox: HappyAgentSandbox): string {
    const reason = sandbox.stoppedReason;
    if (reason === null) return text;
    return t().app.sandboxes.withReason({
        text,
        reason: stoppedReasons()[reason] ?? `(${reason.replace(/_/gu, " ")})`,
    });
}

function stateText(sandbox: HappyAgentSandbox, now: number): string {
    const words = t().app.sandboxes;
    const since = sandboxDurationText((now - sandbox.stateAt) / MINUTE);
    switch (sandbox.state) {
        case "provisioning":
            return words.startingFor({ since });
        case "running":
            return words.runningFor({ since });
        case "suspended":
            return withReason(words.suspendedFor({ since }), sandbox);
        case "failed":
            return withReason(words.failedAgo({ since }), sandbox);
        case "stopped":
            return withReason(words.stoppedAgo({ since }), sandbox);
    }
}

function idleText(sandbox: HappyAgentSandbox, now: number): string | undefined {
    if (sandbox.state !== "running" || sandbox.idleAt === null) return undefined;
    const words = t().app.sandboxes;
    const left = (sandbox.idleAt - now) / MINUTE;
    if (left < 1) return sandbox.canSuspend ? words.suspendsSoon : words.shutsDownSoon;
    const duration = sandboxDurationText(left);
    return sandbox.canSuspend ? words.suspendsIn({ duration }) : words.shutsDownIn({ duration });
}

function runEndsText(sandbox: HappyAgentSandbox, now: number): string | undefined {
    if (sandbox.runEndsAt === null) return undefined;
    const left = (sandbox.runEndsAt - now) / MINUTE;
    if (left < 1) return t().app.sandboxes.runEndsSoon;
    return t().app.sandboxes.runEndsIn({ duration: sandboxDurationText(left) });
}

/** Running minutes, then suspended ones once there are any. */
function minutesText(sandbox: HappyAgentSandbox): string {
    const words = t().app.sandboxes;
    const running = sandboxDurationText(sandbox.billedMinutes);
    return sandbox.suspendedMinutes > 0
        ? words.runningSuspended({
              running,
              suspended: sandboxDurationText(sandbox.suspendedMinutes),
          })
        : words.running({ running });
}

/** The currency a sandbox's charge is counted in: its tier's, as `GET /v0/sandboxes/tiers` prices it. */
const DEFAULT_CURRENCY = "usd";

function sandboxRow(
    sandbox: HappyAgentSandbox,
    snapshot: HappyAgentSandboxesSnapshot,
    agentsOpen: boolean,
): HappyAgentComputeSandboxRow {
    const actions = snapshot.access.control
        ? happyAgentSandboxActions(sandbox, snapshot.available)
        : [];
    const pending = snapshot.pending.get(sandbox.id);
    const idle = idleText(sandbox, snapshot.now);
    const runEnds = runEndsText(sandbox, snapshot.now);
    const tier = happyAgentSandboxTierOf(sandbox, snapshot.tiers);
    const currency = tier?.currency ?? DEFAULT_CURRENCY;
    const agentId = sandbox.agentId;
    return {
        id: sandbox.id,
        name: sandbox.name,
        tier: tier?.name ?? sandbox.tier,
        detail: [
            stateText(sandbox, snapshot.now),
            minutesText(sandbox),
            sandboxMoneyText(sandbox.chargedMinor, currency),
        ].join(" · "),
        state: sandbox.state,
        ...(idle ? { idle } : {}),
        ...(runEnds ? { runEnds } : {}),
        ...(agentId !== null
            ? {
                  agent: {
                      id: agentId,
                      title: sandbox.agentTitle ?? t().app.sandboxes.agentNoAccess,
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
    const fraction = Number.isInteger(gigabytes) ? 0 : 1;
    return t().app.size.gigabytes({
        size: formatNumber(gigabytes, {
            minimumFractionDigits: fraction,
            maximumFractionDigits: fraction,
        }),
    });
}

function tierRow(tier: HappyAgentSandboxTier): HappyAgentComputeSandboxTierRow {
    const os = OS_NAMES[tier.os] ?? tier.os;
    const words = t().app.sandboxes;
    const machine = [
        `${os} ${tier.arch}`.trim(),
        words.vcpus({ count: tier.vcpus }),
        words.memory({ size: gigabytesText(tier.memoryMb) }),
        words.disk({ size: t().app.size.gigabytes({ size: formatNumber(tier.diskGb) }) }),
    ].join(" · ");
    const idle =
        tier.idle === "shutdown"
            ? words.idleShutdown
            : tier.suspendKeepsMemory
              ? words.idleSuspendMemory
              : words.idleSuspendDisk;
    const suspended = tier.suspendedPricePerMinuteMinor;
    return {
        id: tier.id,
        name: tier.name,
        machine,
        idle,
        ...(tier.maxRunMinutes !== null
            ? { maxRun: words.maxRun({ duration: sandboxDurationText(tier.maxRunMinutes) }) }
            : {}),
        perMinute: words.perMinute({
            price: sandboxMoneyText(tier.pricePerMinuteMinor, tier.currency),
        }),
        perHour: words.perHour({
            price: sandboxMoneyText(tier.pricePerMinuteMinor * 60, tier.currency),
        }),
        ...(suspended !== null && suspended > 0
            ? {
                  suspended: words.perMinuteSuspended({
                      price: sandboxMoneyText(suspended, tier.currency),
                  }),
              }
            : {}),
        os: tier.os,
    };
}

/**
 * The Sandboxes group of Settings › Compute on Happy Cloud, as its props, from
 * its store; absent while there is nothing to show (see
 * `happyAgentSandboxesVisibility`). Where sandboxes are no longer offered, the
 * tiers and idle limit are left out.
 */
export function appComputeSandboxesProps(
    snapshot: HappyAgentSandboxesSnapshot,
    store: HappyAgentSandboxesStore,
    links: {
        /** Opens the conversation of the agent a sandbox was made for; absent where none opens. */
        readonly onAgentOpen?: (agentId: string) => void;
        /** Opens Settings › Billing; absent where the reader can't open it. */
        readonly onBillingOpen?: () => void;
    },
): HappyAgentComputeSandboxesProps | undefined {
    const visibility = happyAgentSandboxesVisibility(snapshot);
    if (visibility === "hidden") return undefined;
    const offered = visibility === "offered";
    const failure = snapshot.actionFailure;
    const onAgentOpen = links.onAgentOpen;
    return {
        ...(snapshot.error ? { error: snapshot.error.message } : {}),
        ...(snapshot.actionNotice ? { actionNotice: snapshot.actionNotice } : {}),
        ...(failure
            ? {
                  actionFailure: {
                      title: t().app.sandboxes.actionFailed({
                          action: failure.action,
                          name: failure.name,
                      }),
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
        offered,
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
        tiers: offered ? snapshot.tiers.map(tierRow) : [],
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
