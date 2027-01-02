import { type ReactNode, useState } from "react";
import { formatNumber, t } from "happy-desktop-i18n";
import {
    HAPPY_AGENT_AGENT_NETWORK_MODES,
    type HappyAgentAgentNetworkMode,
    type HappyAgentAgentSettingsOpen,
    type HappyAgentAgentSettingsSection,
    type HappyAgentAgentSettingsText,
} from "happy-desktop-state";
import { Avatar, type AvatarProps } from "./Avatar";
import { Banner } from "./Banner";
import { Box } from "./Box";
import { Button } from "./Button";
import { Checkbox } from "./Checkbox";
import type { EntityEditPoint } from "./EntityEdit";
import { FormRow } from "./FormRow";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { ModalSections, type ModalSection } from "./ModalSections";
import { PopoverButton } from "./PopoverButton";
import { Spinner } from "./Spinner";
import { Switch } from "./Switch";
import { TextField } from "./TextField";

export interface HappyAgentAgentSettingsDialogProps {
    /** Whose settings are open, with what is typed, as the store holds them. */
    readonly settings: HappyAgentAgentSettingsOpen;
    /** What it wears, and the picker of its icon where the server keeps icons. */
    readonly icon: {
        readonly face: Pick<
            AvatarProps,
            "grayscale" | "icon" | "imageTile" | "imageUrl" | "placeholderSeed" | "tint"
        >;
        /** Its face opens it; for whoever may not change it, the face takes no press. */
        readonly edit?: {
            readonly disabled: boolean;
            readonly onOpen: (at: EntityEditPoint) => void;
        };
    };
    /** Takes a task off the reader's own list. */
    onLeave?: () => void;
    /** Ends a task for everyone in it, or puts a bot away. */
    onArchive?: () => void;
    /** A bot's own news, kept by this window rather than by its server; absent for what has none. */
    readonly mute?: {
        readonly muted: boolean;
        readonly onChange: (muted: boolean) => void;
    };
    /** What its whole tree spent, drawn only while its section is open; absent where none is counted. */
    readonly usage?: ReactNode;
    /** Opens the handbook, which holds the server's security pages. */
    onHandbookOpen?: () => void;
    /** Why nothing can be saved right now, such as a server that is away. */
    readonly submitDisabledReason?: string;
    onSectionSelect: (section: HappyAgentAgentSettingsSection) => void;
    onNameChange: (name: string) => void;
    onInstructionsChange: (instructions: string) => void;
    onReviewGuidanceChange: (guidance: string) => void;
    onNetworkModeChange: (mode: HappyAgentAgentNetworkMode) => void;
    onNetworkHostsChange: (hosts: string) => void;
    onNetworkPackageManagersChange: (allowed: boolean) => void;
    onSubmit: () => void;
    onClose: () => void;
    readonly "data-testid"?: string;
}

/** Example hosts the empty field shows, the same in every language. */
const HOSTS_EXAMPLE = "example.com\n*.example.com";

function bytesLabel(bytes: number): string {
    const words = t().shell.units;
    return bytes < 1024
        ? words.bytes({ size: formatNumber(bytes, { useGrouping: false }) })
        : words.kilobytes({
              size: formatNumber(bytes / 1024, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                  useGrouping: false,
              }),
          });
}

/** The cog of a chat's header, which opens the settings of whose chat it is. */
export function HappyAgentAgentSettingsButton(props: { readonly onClick: () => void }) {
    const label = t().common.word.settings;
    return (
        <Button
            aria-label={label}
            data-testid="agent-settings-button"
            icon="settings"
            iconOnly
            onClick={props.onClick}
            size="small"
            title={label}
            variant="ghost"
        />
    );
}

/**
 * C-355 HappyAgentAgentSettingsDialog — everything a person sets on a task, a
 * bot or an automaton, in sections: what it is and is told, what its
 * permission reviewer is told, what it may reach on the internet, its news,
 * and what it and everything under it spent.
 *
 * The sections are one form with one Save under all of them, and a section
 * says when it holds something unsaved or refused. A server that keeps no
 * agent settings leaves Security, Network and Usage out. Whoever may only
 * read sees the same fields, read-only and without Save.
 */
export function HappyAgentAgentSettingsDialog(props: HappyAgentAgentSettingsDialogProps) {
    const words = t().shell.agentSettings;
    const open = props.settings;
    const known = open.settings !== "unsupported";
    const marks = (
        section: "general" | "security" | "network",
    ): Pick<ModalSection, "attention" | "changed"> => {
        const attention = open.errors.get(section);
        return {
            ...(attention === undefined ? {} : { attention }),
            ...(open.changed.has(section) ? { changed: words.unsaved } : {}),
        };
    };
    const sections: readonly (ModalSection & { readonly id: HappyAgentAgentSettingsSection })[] = [
        {
            id: "general",
            label: t().settingsAccess.dialogSections.general,
            icon: "settings",
            ...marks("general"),
        },
        ...(known
            ? ([
                  {
                      id: "security",
                      label: words.security,
                      icon: "shield",
                      ...marks("security"),
                  },
                  { id: "network", label: words.network, icon: "globe", ...marks("network") },
              ] as const)
            : []),
        ...(props.mute
            ? ([{ id: "notifications", label: words.notifications, icon: "bell" }] as const)
            : []),
        ...(props.usage === undefined
            ? []
            : ([{ id: "usage", label: words.usage, icon: "pulse" }] as const)),
    ];
    const section = sections.some((candidate) => candidate.id === open.section)
        ? open.section
        : "general";
    const typed = open.changed.size > 0;
    return (
        // What was typed is not lost to a stray press beside the dialog.
        <ModalOverlay onDismiss={typed || open.saving ? undefined : props.onClose}>
            <Modal
                busy={open.saving}
                data-testid={props["data-testid"]}
                fill
                footer={
                    open.editable ? (
                        <Button
                            className="happy-agent-settings-dialog__save"
                            data-testid="agent-settings-save"
                            disabled={!typed || props.submitDisabledReason !== undefined}
                            loading={open.saving}
                            onClick={props.onSubmit}
                            title={props.submitDisabledReason}
                            variant="primary"
                        >
                            {t().common.action.save}
                        </Button>
                    ) : undefined
                }
                icon="settings"
                onClose={props.onClose}
                size="sections"
                title={open.currentName}
            >
                <ModalSections
                    activeSectionId={section}
                    label={t().settingsAccess.dialogSections.label}
                    onSectionSelect={(id) => {
                        const next = sections.find((candidate) => candidate.id === id);
                        if (next) props.onSectionSelect(next.id);
                    }}
                    sections={sections}
                >
                    <Box
                        className="happy-agent-settings-dialog"
                        data-happy-desktop-ui="happy-agent-settings-dialog"
                        data-section={section}
                    >
                        {section === "general" ? (
                            <General {...props} />
                        ) : section === "security" ? (
                            <Security {...props} />
                        ) : section === "network" ? (
                            <Network {...props} />
                        ) : section === "notifications" ? (
                            <Notifications {...props} />
                        ) : (
                            props.usage
                        )}
                    </Box>
                </ModalSections>
            </Modal>
        </ModalOverlay>
    );
}

/** Why a section's last save was refused; what was typed stands under it. */
function Refusal(props: { readonly reason: string | undefined }) {
    return props.reason === undefined ? null : (
        <Banner tone="danger" title={t().common.state.notSaved}>
            {props.reason}
        </Banner>
    );
}

/** Says a section is for looking at, over fields that take no typing. */
function ReadOnly() {
    return (
        <p className="happy-agent-settings-dialog__note" data-happy-desktop-ui="read-only-note">
            <Icon name="lock" size={14} />
            <span>{t().shell.agentSettings.readOnly}</span>
        </p>
    );
}

/** A long text with how much of its room it takes. */
function LongText(props: {
    readonly label: string;
    readonly text: HappyAgentAgentSettingsText;
    readonly hint: string;
    readonly placeholder: string;
    readonly rows: number;
    readonly saving: boolean;
    readonly testId: string;
    onChange: (value: string) => void;
}) {
    const words = t().shell.agentSettings;
    const { text } = props;
    return (
        <TextField
            data-testid={props.testId}
            fullWidth
            hint={props.hint}
            label={props.label}
            labelAside={
                text.editable ? (
                    <span className="happy-agent-settings-dialog__bytes">
                        {words.bytesUsed({
                            used: bytesLabel(text.bytes),
                            maximum: bytesLabel(text.maximumBytes),
                        })}
                    </span>
                ) : undefined
            }
            multiline
            onValueChange={props.onChange}
            readOnly={!text.editable || props.saving}
            rows={props.rows}
            value={text.value}
            {...(text.editable ? { placeholder: props.placeholder } : {})}
            {...(text.bytes > text.maximumBytes ? { error: words.tooLong } : {})}
        />
    );
}

/** The settings are being read, or could not be; either way they come on their own. */
function Awaited(props: { readonly settings: HappyAgentAgentSettingsOpen }) {
    const words = t().shell.agentSettings;
    return props.settings.settings === "failed" ? (
        <Banner tone="danger" title={words.failed}>
            {props.settings.settingsError?.message ?? ""}
        </Banner>
    ) : (
        <Box className="happy-agent-settings-dialog__pending">
            <Spinner size={16} />
            <span>{words.reading}</span>
        </Box>
    );
}

/** What it is, what it is told, and the ways out of it, ending it last. */
function General(props: HappyAgentAgentSettingsDialogProps) {
    const words = t().shell.agentSettings;
    const open = props.settings;
    const kind = open.target.kind;
    const edit = props.icon.edit;
    const face = (
        <Avatar
            {...props.icon.face}
            initials={open.currentName.slice(0, 1).toUpperCase()}
            size="md"
            type="agent"
        />
    );
    const told = {
        task: { reach: words.taskReach, placeholder: words.taskPlaceholder },
        bot: { reach: words.botReach, placeholder: words.botPlaceholder },
        automaton: { reach: words.automatonReach, placeholder: words.automatonPlaceholder },
    }[kind];
    return (
        <>
            <Refusal reason={open.errors.get("general")} />
            {open.nameEditable ||
            open.instructions?.editable ||
            open.settings === "loading" ? null : (
                <ReadOnly />
            )}
            <Box className="happy-agent-settings-dialog__identity">
                {edit ? (
                    <button
                        aria-haspopup="dialog"
                        aria-label={words.changeIcon}
                        className="happy-agent-settings-dialog__icon"
                        data-testid="agent-settings-icon"
                        disabled={edit.disabled || open.saving}
                        onClick={(event) => {
                            // The picker hands the focus back to whatever had it, and
                            // not every engine focuses a clicked button.
                            event.currentTarget.focus();
                            const box = event.currentTarget.getBoundingClientRect();
                            edit.onOpen({ x: box.left, y: box.bottom + 4 });
                        }}
                        title={words.changeIcon}
                        type="button"
                    >
                        {face}
                        <span aria-hidden className="happy-agent-settings-dialog__icon-edit">
                            <Icon name="edit" size={16} />
                        </span>
                    </button>
                ) : (
                    face
                )}
                <TextField
                    className="happy-agent-settings-dialog__name"
                    data-testid="agent-settings-name"
                    fullWidth
                    label={t().common.word.name}
                    onValueChange={props.onNameChange}
                    readOnly={!open.nameEditable || open.saving}
                    value={open.name}
                />
            </Box>
            {open.instructions ? (
                <LongText
                    hint={told.reach}
                    label={words.instructions}
                    onChange={props.onInstructionsChange}
                    placeholder={told.placeholder}
                    rows={8}
                    saving={open.saving}
                    testId="agent-settings-instructions"
                    text={open.instructions}
                />
            ) : kind === "task" && open.settings !== "unsupported" ? (
                // Holds the field's place, so nothing under it moves as the text arrives.
                <TextField
                    disabled
                    fullWidth
                    hint={told.reach}
                    label={words.instructions}
                    multiline
                    placeholder={words.reading}
                    rows={8}
                    value=""
                    {...(open.settingsError ? { error: open.settingsError.message } : {})}
                />
            ) : null}
            {props.onLeave || props.onArchive ? (
                <Box className="happy-agent-settings-dialog__rows">
                    {props.onLeave ? (
                        <FormRow
                            control={
                                <Button
                                    data-testid="agent-settings-leave"
                                    disabled={props.submitDisabledReason !== undefined}
                                    onClick={props.onLeave}
                                    size="small"
                                    variant="secondary"
                                >
                                    {t().app.menu.leaveTask}
                                </Button>
                            }
                            description={words.leaveHint}
                            label={t().app.menu.leaveTask}
                        />
                    ) : null}
                    {props.onArchive ? (
                        <FormRow
                            control={
                                <Button
                                    data-testid="agent-settings-archive"
                                    disabled={props.submitDisabledReason !== undefined}
                                    onClick={props.onArchive}
                                    size="small"
                                    variant="danger"
                                >
                                    {kind === "bot"
                                        ? t().app.menu.archiveBot
                                        : t().app.menu.archiveTask}
                                </Button>
                            }
                            label={
                                kind === "bot" ? t().app.menu.archiveBot : t().app.menu.archiveTask
                            }
                            {...(kind === "task" ? { description: words.archiveHint } : {})}
                        />
                    ) : null}
                </Box>
            ) : null}
        </>
    );
}

/** What the permission reviewer is told about this agent, and what always outranks it. */
function Security(props: HappyAgentAgentSettingsDialogProps) {
    const words = t().shell.agentSettings;
    const open = props.settings;
    const guidance = open.reviewGuidance;
    if (!guidance) return <Awaited settings={open} />;
    return (
        <>
            <Refusal reason={open.errors.get("security")} />
            {guidance.editable ? null : <ReadOnly />}
            <p className="happy-agent-settings-dialog__text">{words.reviewer}</p>
            <LongText
                hint={words.guidanceReach}
                label={words.guidance}
                onChange={props.onReviewGuidanceChange}
                placeholder={words.guidancePlaceholder}
                rows={8}
                saving={open.saving}
                testId="agent-settings-guidance"
                text={guidance}
            />
            <Box className="happy-agent-settings-dialog__rows">
                <FormRow
                    control={
                        props.onHandbookOpen ? (
                            <Button
                                data-testid="agent-settings-handbook"
                                onClick={props.onHandbookOpen}
                                size="small"
                                variant="secondary"
                            >
                                {words.pagesOpen}
                            </Button>
                        ) : null
                    }
                    description={words.pagesHint}
                    label={words.pages}
                />
            </Box>
        </>
    );
}

/** What sandboxed commands may reach on the internet. */
function Network(props: HappyAgentAgentSettingsDialogProps) {
    const words = t().shell.agentSettings;
    const open = props.settings;
    const network = open.network;
    const [hostsShown, setHostsShown] = useState(false);
    if (!network) return <Awaited settings={open} />;
    const fixed = !network.editable || open.saving;
    const error = open.errors.get("network");
    return (
        <>
            {/* A mistake in the hosts is said at their field. */}
            <Refusal reason={error === network.hostsError ? undefined : error} />
            {network.editable ? null : <ReadOnly />}
            <Box className="happy-agent-settings-dialog__field">
                <span className="happy-agent-settings-dialog__label">{words.access}</span>
                <NetworkModeSelect
                    disabled={fixed}
                    label={words.access}
                    mode={network.mode}
                    onChange={props.onNetworkModeChange}
                />
                <span className="happy-agent-settings-dialog__hint">
                    {words.modeHint({ mode: network.mode })}
                </span>
            </Box>
            {network.mode === "limited" ? (
                <>
                    <TextField
                        data-testid="agent-settings-hosts"
                        fullWidth
                        hint={words.hostsHint}
                        label={words.hosts}
                        multiline
                        onValueChange={props.onNetworkHostsChange}
                        readOnly={fixed}
                        rows={6}
                        value={network.hostsText}
                        {...(network.editable ? { placeholder: HOSTS_EXAMPLE } : {})}
                        {...(network.hostsError === undefined ? {} : { error: network.hostsError })}
                    />
                    <Box className="happy-agent-settings-dialog__field">
                        <Box className="happy-agent-settings-dialog__packages">
                            <Checkbox
                                checked={network.packageManagers}
                                data-testid="agent-settings-packages"
                                disabled={fixed}
                                label={words.packageManagers}
                                onChange={props.onNetworkPackageManagersChange}
                            />
                            <Button
                                aria-expanded={hostsShown}
                                onClick={() => setHostsShown(!hostsShown)}
                                size="small"
                                variant="secondary"
                            >
                                {hostsShown ? words.packageHostsHide : words.packageHostsShow}
                            </Button>
                        </Box>
                        {hostsShown ? (
                            <ul className="happy-agent-settings-dialog__hosts">
                                {network.packageManagerHosts.map((host) => (
                                    <li key={host}>{host}</li>
                                ))}
                            </ul>
                        ) : null}
                    </Box>
                </>
            ) : null}
            <p className="happy-agent-settings-dialog__note">
                <Icon name="alert" size={14} />
                <span>{words.fullAccess}</span>
            </p>
        </>
    );
}

/** A select whose every choice says what it means. */
function NetworkModeSelect(props: {
    readonly label: string;
    readonly mode: HappyAgentAgentNetworkMode;
    readonly disabled: boolean;
    onChange: (mode: HappyAgentAgentNetworkMode) => void;
}) {
    const words = t().shell.agentSettings;
    return (
        <PopoverButton
            kind="menu"
            label={props.label}
            trigger={(trigger) => (
                <button
                    {...trigger}
                    aria-label={`${props.label}: ${words.mode({ mode: props.mode })}`}
                    className="happy-agent-settings-dialog__select"
                    data-testid="agent-settings-network-mode"
                    disabled={props.disabled}
                    type="button"
                >
                    <span>{words.mode({ mode: props.mode })}</span>
                    <Icon name="chevron-down" size={16} />
                </button>
            )}
            width={420}
        >
            {(close) => (
                <div
                    aria-label={props.label}
                    className="happy-agent-settings-dialog__modes"
                    role="menu"
                >
                    <Box className="happy-agent-settings-dialog__mode-list">
                        {HAPPY_AGENT_AGENT_NETWORK_MODES.map((mode) => (
                            <button
                                aria-checked={mode === props.mode}
                                className="happy-agent-settings-dialog__mode"
                                data-mode={mode}
                                data-popover-focus={mode === props.mode ? "" : undefined}
                                key={mode}
                                onClick={() => {
                                    props.onChange(mode);
                                    close();
                                }}
                                role="menuitemradio"
                                type="button"
                            >
                                <span className="happy-agent-settings-dialog__mode-check">
                                    {mode === props.mode ? <Icon name="check" size={16} /> : null}
                                </span>
                                <span className="happy-agent-settings-dialog__mode-text">
                                    <span className="happy-agent-settings-dialog__mode-name">
                                        {words.mode({ mode })}
                                    </span>
                                    <span className="happy-agent-settings-dialog__hint">
                                        {words.modeHint({ mode })}
                                    </span>
                                </span>
                            </button>
                        ))}
                    </Box>
                </div>
            )}
        </PopoverButton>
    );
}

/** Whether a bot's news counts outside its own row; no part of what Save sends. */
function Notifications(props: HappyAgentAgentSettingsDialogProps) {
    const mute = props.mute;
    if (!mute) return null;
    const label = t().app.menu.muteBot;
    return (
        <Box className="happy-agent-settings-dialog__rows" data-first="">
            <FormRow
                control={
                    <Switch
                        aria-label={label}
                        checked={mute.muted}
                        data-testid="agent-settings-mute"
                        onChange={mute.onChange}
                    />
                }
                description={t().shell.agentSettings.muteHint}
                label={label}
            />
        </Box>
    );
}
