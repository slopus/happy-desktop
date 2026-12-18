import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { FormRow } from "../../FormRow";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export type HappyAgentOnboardingRequirementChoice = "off" | "optional" | "required";

/** One step each joining person is asked for, as Settings › Administration lists it. */
export interface HappyAgentOnboardingStepRow {
    readonly id: string;
    readonly label: string;
    readonly description: string;
    readonly requirement: HappyAgentOnboardingRequirementChoice;
    /** Whether the reader may change it; otherwise it is shown, never offered. */
    readonly editable: boolean;
    readonly saving: boolean;
}

/** How long a task everyone has left waits before it is archived, as Administration shows it. */
export interface HappyAgentTaskAutoArchiveRow {
    /** Minutes; 0 archives it as soon as the last person leaves. */
    readonly minutes: number;
    /** Whether the reader may change it; otherwise it is shown disabled. */
    readonly editable: boolean;
    readonly saving: boolean;
}

/** The server's read receipts, as Administration shows them. */
export interface HappyAgentReceiptsServerRow {
    readonly enabled: boolean;
    /** Days read times are kept; 0 keeps none. */
    readonly readTimesDays: number;
    /** A conversation with more members keeps no read times. */
    readonly smallGroupMaxMembers: number;
    /** Whether the reader may change them; otherwise they are shown disabled. */
    readonly editable: boolean;
    readonly saving: boolean;
}

export interface HappyAgentOnboardingSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    readonly saveError?: string;
    readonly steps: readonly HappyAgentOnboardingStepRow[];
    /** Absent where the server has no task auto-archive setting. */
    readonly taskAutoArchive?: HappyAgentTaskAutoArchiveRow;
    onStepRequirementChange(
        stepId: string,
        requirement: HappyAgentOnboardingRequirementChoice,
    ): void;
    onTaskAutoArchiveChange?(minutes: number): void;
    /** Absent where the server has no read receipt settings. */
    readonly receipts?: HappyAgentReceiptsServerRow;
    onReceiptsEnabledChange?(enabled: boolean): void;
    onReceiptsReadTimesDaysChange?(days: number): void;
    onReceiptsSmallGroupChange?(members: number): void;
}

/** How long read times are kept; a value set some other way is listed beside them. */
const READ_TIMES_PRESETS: readonly { readonly days: number; readonly label: string }[] = [
    { days: 0, label: "Don't keep" },
    { days: 7, label: "7 days" },
    { days: 30, label: "30 days (default)" },
    { days: 90, label: "90 days" },
    { days: 365, label: "1 year" },
];

/** Up to how many members a conversation keeps read times. */
const SMALL_GROUP_PRESETS: readonly { readonly members: number; readonly label: string }[] = [
    { members: 10, label: "10 members" },
    { members: 25, label: "25 members" },
    { members: 50, label: "50 members" },
    { members: 100, label: "100 members (default)" },
    { members: 500, label: "500 members" },
    { members: 1000, label: "1,000 members" },
];

function readTimesOptions(days: number) {
    const options = READ_TIMES_PRESETS.map((preset) => ({
        value: String(preset.days),
        label: preset.label,
    }));
    return READ_TIMES_PRESETS.some((preset) => preset.days === days)
        ? options
        : [...options, { value: String(days), label: plural(days, "day") }];
}

function smallGroupOptions(members: number) {
    const options = SMALL_GROUP_PRESETS.map((preset) => ({
        value: String(preset.members),
        label: preset.label,
    }));
    return SMALL_GROUP_PRESETS.some((preset) => preset.members === members)
        ? options
        : [...options, { value: String(members), label: plural(members, "member") }];
}

const CHOICES = [
    { value: "off", label: "Off" },
    { value: "optional", label: "Optional" },
    { value: "required", label: "Required" },
] satisfies { value: HappyAgentOnboardingRequirementChoice; label: string }[];

const CHOICE_LABEL: Readonly<Record<HappyAgentOnboardingRequirementChoice, string>> = {
    off: "Off",
    optional: "Optional",
    required: "Required",
};

const HOUR = 60;
const DAY = 24 * HOUR;

/** The delays offered; a value set some other way is listed beside them. */
const ARCHIVE_PRESETS: readonly { readonly minutes: number; readonly label: string }[] = [
    { minutes: 0, label: "Immediately" },
    { minutes: HOUR, label: "1 hour" },
    { minutes: 6 * HOUR, label: "6 hours" },
    { minutes: DAY, label: "24 hours (default)" },
    { minutes: 3 * DAY, label: "3 days" },
    { minutes: 7 * DAY, label: "7 days" },
    { minutes: 30 * DAY, label: "30 days" },
];

function plural(count: number, unit: string): string {
    return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** A delay no preset names, in the largest unit that divides it. */
function archiveDelayLabel(minutes: number): string {
    if (minutes % DAY === 0) return plural(minutes / DAY, "day");
    if (minutes % HOUR === 0) return plural(minutes / HOUR, "hour");
    return plural(minutes, "minute");
}

function archiveOptions(minutes: number): { value: string; label: string }[] {
    const presets = ARCHIVE_PRESETS.map((preset) => ({
        value: String(preset.minutes),
        label: preset.label,
    }));
    if (ARCHIVE_PRESETS.some((preset) => preset.minutes === minutes)) return presets;
    const at = ARCHIVE_PRESETS.findIndex((preset) => preset.minutes > minutes);
    const current = { value: String(minutes), label: archiveDelayLabel(minutes) };
    return at === -1
        ? [...presets, current]
        : [...presets.slice(0, at), current, ...presets.slice(at)];
}

/**
 * C-347 HappyAgentOnboardingSettings — what a Happy Cloud server asks of each
 * person who joins it: each step off, optional or required. Organization
 * onboarding is the operator's and is not listed here. Below it, how long a
 * task everyone has left waits before the server archives it.
 */
export function HappyAgentOnboardingSettings(props: HappyAgentOnboardingSettingsProps) {
    if (props.loading)
        return (
            <HappyAgentSettingsSection rows="cards">
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>Reading settings…</span>
                </Box>
            </HappyAgentSettingsSection>
        );
    // Someone who may change nothing the team sets is told who can.
    const readOnly = props.steps.length > 0 && !props.steps.some((step) => step.editable);
    return (
        <>
            {props.error || props.saveError || readOnly ? (
                <Box className="happy-agent-settings__notices">
                    {props.error ? (
                        <Banner tone="danger" title="Onboarding settings unavailable">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title="Change not saved">
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {readOnly && !props.error ? (
                        <Banner tone="neutral" title="Only owners change onboarding">
                            You can see what new people are asked for here.
                        </Banner>
                    ) : null}
                </Box>
            ) : null}
            {props.steps.length > 0 ? (
                <HappyAgentSettingsSection
                    description="What each person is asked when they first join. Optional can be skipped. Required holds their work here until it is done. Anyone who already finished setup, you included, is not asked again."
                    title="New people"
                >
                    {props.steps.map((step) => (
                        <FormRow
                            control={
                                step.editable ? (
                                    <Box className="happy-agent-settings__pending">
                                        {step.saving ? <Spinner size={14} /> : null}
                                        <SegmentedControl
                                            aria-label={step.label}
                                            onChange={(value) =>
                                                props.onStepRequirementChange(
                                                    step.id,
                                                    value as HappyAgentOnboardingRequirementChoice,
                                                )
                                            }
                                            segments={CHOICES}
                                            size="small"
                                            value={step.requirement}
                                        />
                                    </Box>
                                ) : (
                                    <span className="happy-agent-onboarding-settings__value">
                                        {CHOICE_LABEL[step.requirement]}
                                    </span>
                                )
                            }
                            description={step.description}
                            key={step.id}
                            label={step.label}
                        />
                    ))}
                </HappyAgentSettingsSection>
            ) : null}
            {props.taskAutoArchive ? (
                <HappyAgentSettingsSection title="Tasks">
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                {props.taskAutoArchive.saving ? <Spinner size={14} /> : null}
                                <Box width={220}>
                                    <Select
                                        aria-label="Archive left tasks after"
                                        disabled={!props.taskAutoArchive.editable}
                                        fullWidth
                                        id="happy-agent-settings-task-auto-archive"
                                        onValueChange={(value) =>
                                            props.onTaskAutoArchiveChange?.(Number(value))
                                        }
                                        options={archiveOptions(props.taskAutoArchive.minutes)}
                                        size="small"
                                        value={String(props.taskAutoArchive.minutes)}
                                    />
                                </Box>
                            </Box>
                        }
                        description="Tasks everyone has left are archived after this long without activity."
                        htmlFor="happy-agent-settings-task-auto-archive"
                        label="Archive left tasks after"
                    />
                </HappyAgentSettingsSection>
            ) : null}
            {props.receipts ? (
                <HappyAgentSettingsSection title="Read receipts">
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                {props.receipts.saving ? <Spinner size={14} /> : null}
                                <Switch
                                    aria-label="Read receipts"
                                    checked={props.receipts.enabled}
                                    disabled={!props.receipts.editable}
                                    id="happy-agent-settings-receipts-enabled"
                                    onChange={(enabled) => props.onReceiptsEnabledChange?.(enabled)}
                                    size="small"
                                />
                            </Box>
                        }
                        description="Show people when their messages were read, by the agent or by others. Off, every message shows one tick."
                        htmlFor="happy-agent-settings-receipts-enabled"
                        label="Read receipts"
                    />
                    <FormRow
                        control={
                            <Box width={220}>
                                <Select
                                    aria-label="Keep read times"
                                    disabled={!props.receipts.editable || !props.receipts.enabled}
                                    fullWidth
                                    id="happy-agent-settings-receipts-read-times"
                                    onValueChange={(value) =>
                                        props.onReceiptsReadTimesDaysChange?.(Number(value))
                                    }
                                    options={readTimesOptions(props.receipts.readTimesDays)}
                                    size="small"
                                    value={String(props.receipts.readTimesDays)}
                                />
                            </Box>
                        }
                        description="How long the time someone read a message is kept. Older reads still count; only their time goes."
                        htmlFor="happy-agent-settings-receipts-read-times"
                        label="Keep read times"
                    />
                    <FormRow
                        control={
                            <Box width={220}>
                                <Select
                                    aria-label="Read times in conversations up to"
                                    disabled={!props.receipts.editable || !props.receipts.enabled}
                                    fullWidth
                                    id="happy-agent-settings-receipts-small-group"
                                    onValueChange={(value) =>
                                        props.onReceiptsSmallGroupChange?.(Number(value))
                                    }
                                    options={smallGroupOptions(props.receipts.smallGroupMaxMembers)}
                                    size="small"
                                    value={String(props.receipts.smallGroupMaxMembers)}
                                />
                            </Box>
                        }
                        description="Larger conversations show who read a message, but not when."
                        htmlFor="happy-agent-settings-receipts-small-group"
                        label="Read times in conversations up to"
                    />
                </HappyAgentSettingsSection>
            ) : null}
        </>
    );
}
