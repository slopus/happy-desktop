import { t } from "happy-desktop-i18n";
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
function readTimesPresets(): readonly { readonly days: number; readonly label: string }[] {
    const words = t().settingsGeneral.onboarding;
    return [
        { days: 0, label: words.dontKeep },
        { days: 7, label: words.days({ count: 7 }) },
        { days: 30, label: words.withDefault({ label: words.days({ count: 30 }) }) },
        { days: 90, label: words.days({ count: 90 }) },
        { days: 365, label: words.oneYear },
    ];
}

/** Up to how many members a conversation keeps read times. */
function smallGroupPresets(): readonly { readonly members: number; readonly label: string }[] {
    const words = t().settingsGeneral.onboarding;
    return [
        { members: 10, label: words.members({ count: 10 }) },
        { members: 25, label: words.members({ count: 25 }) },
        { members: 50, label: words.members({ count: 50 }) },
        { members: 100, label: words.withDefault({ label: words.members({ count: 100 }) }) },
        { members: 500, label: words.members({ count: 500 }) },
        { members: 1000, label: words.members({ count: 1000 }) },
    ];
}

function readTimesOptions(days: number) {
    const presets = readTimesPresets();
    const options = presets.map((preset) => ({
        value: String(preset.days),
        label: preset.label,
    }));
    return presets.some((preset) => preset.days === days)
        ? options
        : [
              ...options,
              { value: String(days), label: t().settingsGeneral.onboarding.days({ count: days }) },
          ];
}

function smallGroupOptions(members: number) {
    const presets = smallGroupPresets();
    const options = presets.map((preset) => ({
        value: String(preset.members),
        label: preset.label,
    }));
    return presets.some((preset) => preset.members === members)
        ? options
        : [
              ...options,
              {
                  value: String(members),
                  label: t().settingsGeneral.onboarding.members({ count: members }),
              },
          ];
}

function choiceLabels(): Readonly<Record<HappyAgentOnboardingRequirementChoice, string>> {
    const words = t().settingsGeneral.onboarding;
    return {
        off: words.off,
        optional: words.optional,
        required: words.required,
    };
}

function choices(): { value: HappyAgentOnboardingRequirementChoice; label: string }[] {
    const labels = choiceLabels();
    return [
        { value: "off", label: labels.off },
        { value: "optional", label: labels.optional },
        { value: "required", label: labels.required },
    ];
}

const HOUR = 60;
const DAY = 24 * HOUR;

/** The delays offered; a value set some other way is listed beside them. */
function archivePresets(): readonly { readonly minutes: number; readonly label: string }[] {
    const words = t().settingsGeneral.onboarding;
    return [
        { minutes: 0, label: words.immediately },
        { minutes: HOUR, label: words.hours({ count: 1 }) },
        { minutes: 6 * HOUR, label: words.hours({ count: 6 }) },
        { minutes: DAY, label: words.withDefault({ label: words.hours({ count: 24 }) }) },
        { minutes: 3 * DAY, label: words.days({ count: 3 }) },
        { minutes: 7 * DAY, label: words.days({ count: 7 }) },
        { minutes: 30 * DAY, label: words.days({ count: 30 }) },
    ];
}

/** A delay no preset names, in the largest unit that divides it. */
function archiveDelayLabel(minutes: number): string {
    const words = t().settingsGeneral.onboarding;
    if (minutes % DAY === 0) return words.days({ count: minutes / DAY });
    if (minutes % HOUR === 0) return words.hours({ count: minutes / HOUR });
    return words.minutes({ count: minutes });
}

function archiveOptions(minutes: number): { value: string; label: string }[] {
    const archive = archivePresets();
    const presets = archive.map((preset) => ({
        value: String(preset.minutes),
        label: preset.label,
    }));
    if (archive.some((preset) => preset.minutes === minutes)) return presets;
    const at = archive.findIndex((preset) => preset.minutes > minutes);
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
    const words = t().settingsGeneral.onboarding;
    if (props.loading)
        return (
            <HappyAgentSettingsSection rows="cards">
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>{words.reading}</span>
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
                        <Banner tone="danger" title={words.unavailable}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title={words.notSaved}>
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {readOnly && !props.error ? (
                        <Banner tone="neutral" title={words.ownersOnly}>
                            {words.ownersOnlyDescription}
                        </Banner>
                    ) : null}
                </Box>
            ) : null}
            {props.steps.length > 0 ? (
                <HappyAgentSettingsSection
                    description={words.newPeopleDescription}
                    title={words.newPeople}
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
                                            segments={choices()}
                                            size="small"
                                            value={step.requirement}
                                        />
                                    </Box>
                                ) : (
                                    <span className="happy-agent-onboarding-settings__value">
                                        {choiceLabels()[step.requirement]}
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
                <HappyAgentSettingsSection title={words.tasks}>
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                {props.taskAutoArchive.saving ? <Spinner size={14} /> : null}
                                <Box width={220}>
                                    <Select
                                        aria-label={words.archiveAfter}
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
                        description={words.archiveAfterDescription}
                        htmlFor="happy-agent-settings-task-auto-archive"
                        label={words.archiveAfter}
                    />
                </HappyAgentSettingsSection>
            ) : null}
            {props.receipts ? (
                <HappyAgentSettingsSection title={words.receipts}>
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                {props.receipts.saving ? <Spinner size={14} /> : null}
                                <Switch
                                    aria-label={words.receipts}
                                    checked={props.receipts.enabled}
                                    disabled={!props.receipts.editable}
                                    id="happy-agent-settings-receipts-enabled"
                                    onChange={(enabled) => props.onReceiptsEnabledChange?.(enabled)}
                                    size="small"
                                />
                            </Box>
                        }
                        description={words.receiptsDescription}
                        htmlFor="happy-agent-settings-receipts-enabled"
                        label={words.receipts}
                    />
                    <FormRow
                        control={
                            <Box width={220}>
                                <Select
                                    aria-label={words.keepReadTimes}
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
                        description={words.keepReadTimesDescription}
                        htmlFor="happy-agent-settings-receipts-read-times"
                        label={words.keepReadTimes}
                    />
                    <FormRow
                        control={
                            <Box width={220}>
                                <Select
                                    aria-label={words.smallGroup}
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
                        description={words.smallGroupDescription}
                        htmlFor="happy-agent-settings-receipts-small-group"
                        label={words.smallGroup}
                    />
                </HappyAgentSettingsSection>
            ) : null}
        </>
    );
}
