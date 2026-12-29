import { t } from "happy-desktop-i18n";
import { Avatar, type AvatarProps } from "../../Avatar";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import type { HappyAgentSettingId } from "../../happyAgentSettingIds";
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
    /** The step as an individual setting; absent on one this build does not know. */
    readonly setting?: HappyAgentSettingId | undefined;
}

/** How long a task everyone has left waits before it is archived, as Administration shows it. */
export interface HappyAgentTaskAutoArchiveRow {
    /** Minutes; 0 archives it as soon as the last person leaves. */
    readonly minutes: number;
    /** Whether the reader may change it; otherwise it is shown disabled. */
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
    /**
     * The server's own name and icon, with Edit, which opens the icon picker
     * (`capabilities.entityAvatarsEverywhere`); greyed out, never hidden, for
     * whoever lacks `config.manage`.
     */
    readonly server?: {
        readonly name: string;
        readonly face: Pick<AvatarProps, "imageTile" | "imageUrl" | "placeholderSeed">;
        readonly editable: boolean;
        onEdit(at: { readonly x: number; readonly y: number }): void;
    };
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
            {props.server ? (
                <HappyAgentSettingsSection>
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                <Avatar
                                    {...props.server.face}
                                    initials={props.server.name.slice(0, 1).toUpperCase()}
                                    size="sm"
                                    type="agent"
                                />
                                <Button
                                    disabled={!props.server.editable}
                                    icon="edit"
                                    onClick={(event) => {
                                        const box = event.currentTarget.getBoundingClientRect();
                                        props.server?.onEdit({ x: box.left, y: box.bottom + 4 });
                                    }}
                                    size="small"
                                    variant="secondary"
                                >
                                    {t().app.menu.edit}
                                </Button>
                            </Box>
                        }
                        description={props.server.name}
                        label={t().app.iconPicker.title}
                        setting="server-icon"
                    />
                </HappyAgentSettingsSection>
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
                            setting={step.setting}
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
                        setting="task-auto-archive"
                    />
                </HappyAgentSettingsSection>
            ) : null}
        </>
    );
}
