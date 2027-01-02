import type { HappyAgentPerpetual, HappyAgentPerpetualChange } from "happy-desktop-state";
import { formatCompactNumber, formatCurrency, formatNumber, t } from "happy-desktop-i18n";
import { useState, type CSSProperties } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { Icon, type IconName } from "./Icon";
import { localDayTime, type LocalTimeZone } from "./localTime";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { perpetualRest, perpetualRestText, perpetualSpanText } from "./perpetualText";
import { Select } from "./Select";
import { TextField } from "./TextField";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The intervals offered; one set elsewhere, by an agent or the API, stands among them. */
const INTERVALS: readonly number[] = [
    5 * MINUTE,
    15 * MINUTE,
    30 * MINUTE,
    HOUR,
    3 * HOUR,
    6 * HOUR,
    12 * HOUR,
    24 * HOUR,
];

/** The choice in which the thread says itself, at the end of each round, when the next comes. */
const CHOOSES = "thread";

/** What the server keeps of a job. */
const JOB_MOST = 2_000;

export type HappyAgentPerpetualBarProps = {
    perpetual: HappyAgentPerpetual;
    /** What its agent does right now: `idle` between its rounds. */
    activity: "running" | "awaitingInput" | "waiting" | "idle";
    now: number;
    /**
     * Sends one change; resolves with why it was refused, or nothing. Absent for a reader who may
     * not write to the thread, who is told how it stands and offered nothing.
     */
    onChange?: (change: HappyAgentPerpetualChange) => Promise<string | undefined>;
    /** Holds the controls, such as while the server is away. */
    disabled?: boolean;
    /** The reader's own clock by default. */
    zone?: LocalTimeZone;
    /** Opens its dialog at once, for a fixture. */
    defaultOpen?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-432 HappyAgentPerpetualBar — what an open perpetual thread does between its rounds, among the
 * controls in its header: when the next comes, or why none does, over a menu that runs one now,
 * pauses it, opens its job and interval, or makes it an ordinary thread again.
 *
 * It has no frame of its own; it stands in a `HeaderPill` beside the thread's other controls. It
 * owns only which of its own cards is open and what is typed in them.
 */
export function HappyAgentPerpetualBar(props: HappyAgentPerpetualBarProps) {
    const { perpetual, activity, now } = props;
    const words = t().shell.perpetual;
    const [open, setOpen] = useState(props.defaultOpen === true);
    const [stopping, setStopping] = useState(false);
    const [refusal, setRefusal] = useState<string>();
    const rest = perpetualRest(perpetual);
    const icon: IconName =
        activity === "awaitingInput"
            ? "question"
            : activity !== "idle"
              ? "repeat"
              : rest === "asleep"
                ? "moon"
                : rest === "paused"
                  ? "pause"
                  : "alert";
    const text =
        activity === "awaitingInput"
            ? t().conversation.activityPanel.threadStatus.awaitingInput
            : activity === "idle"
              ? perpetualRestText(perpetual, now)
              : words.round({ count: perpetual.rounds });
    const onChange = props.onChange;
    /** What is refused is said where the thread's facts are, which also say what it can do now. */
    const send = async (change: HappyAgentPerpetualChange): Promise<boolean> => {
        setRefusal(undefined);
        const refused = await onChange?.(change);
        if (refused === undefined) return true;
        setRefusal(refused);
        setOpen(true);
        return false;
    };
    const items = (): readonly MenuItem[] => {
        const edit: MenuItem = { kind: "item", id: "edit", label: words.edit, icon: "settings" };
        if (onChange === undefined) return [edit];
        return [
            {
                kind: "item",
                id: "run_now",
                label: words.runNow,
                icon: "play",
                disabled: activity !== "idle",
            },
            perpetual.state === "paused"
                ? { kind: "item", id: "resume", label: words.resume, icon: "repeat" }
                : { kind: "item", id: "pause", label: words.pause, icon: "pause" },
            edit,
            { kind: "separator" },
            { kind: "item", id: "stop", label: words.stop, icon: "stop" },
        ];
    };
    return (
        <div
            className={["happy-perpetual-bar", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="perpetual-bar"
            data-rest={activity === "idle" ? rest : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <MenuButton
                align="end"
                {...(props.disabled ? { disabled: true } : {})}
                icon={icon}
                items={items}
                label={words.title}
                menuLabel={
                    perpetual.nextAt === null || perpetual.state === "paused"
                        ? words.title
                        : words.nextAt({ time: localDayTime(perpetual.nextAt, now, props.zone) })
                }
                onSelect={(id) => {
                    if (id === "edit") setOpen(true);
                    else if (id === "stop") setStopping(true);
                    else if (id === "run_now" || id === "pause" || id === "resume")
                        void send({ action: id });
                }}
                size="small"
                text={text}
                variant="ghost"
            />
            {open ? (
                <ModalOverlay onDismiss={() => setOpen(false)}>
                    <PerpetualDialog
                        activity={activity}
                        {...(props.disabled ? { disabled: true } : {})}
                        now={now}
                        onClose={() => {
                            setRefusal(undefined);
                            setOpen(false);
                        }}
                        {...(onChange === undefined
                            ? {}
                            : {
                                  onSave: async (change: HappyAgentPerpetualChange) => {
                                      if (await send(change)) setOpen(false);
                                  },
                              })}
                        perpetual={perpetual}
                        {...(refusal === undefined ? {} : { refusal })}
                        {...(props.zone === undefined ? {} : { zone: props.zone })}
                    />
                </ModalOverlay>
            ) : null}
            {stopping ? (
                <ModalOverlay backdrop="clear" onDismiss={() => setStopping(false)}>
                    <ConfirmPopover
                        confirmLabel={words.stop}
                        message={words.stopBody}
                        onCancel={() => setStopping(false)}
                        onConfirm={() => {
                            setStopping(false);
                            void send({ action: "stop" });
                        }}
                        title={words.stopTitle}
                        tone="warning"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}

/** What it last did, as its own words for an outcome say it; one unknown here says nothing. */
function outcomeText(outcome: string | null): string | undefined {
    const words = t().shell.perpetual;
    return outcome === "quiet" ||
        outcome === "news" ||
        outcome === "failed" ||
        outcome === "stopped"
        ? words[outcome]
        : undefined;
}

/** A perpetual thread's facts, its job and its interval. */
function PerpetualDialog(props: {
    perpetual: HappyAgentPerpetual;
    activity: HappyAgentPerpetualBarProps["activity"];
    now: number;
    zone?: LocalTimeZone;
    refusal?: string;
    disabled?: boolean;
    onSave?: (change: HappyAgentPerpetualChange) => Promise<void>;
    onClose: () => void;
}) {
    const { perpetual, now, zone, onSave } = props;
    const words = t().shell.perpetual;
    const [job, setJob] = useState(perpetual.job);
    const [everyMs, setEveryMs] = useState(perpetual.everyMs);
    const [saving, setSaving] = useState(false);
    const written = job.trim();
    const jobChanged = written !== perpetual.job;
    const everyChanged = everyMs !== perpetual.everyMs;
    const fits = written.length > 0 && [...written].length <= JOB_MOST;
    const intervals = [
        ...new Set([...INTERVALS, ...(perpetual.everyMs === null ? [] : [perpetual.everyMs])]),
    ].sort((a, b) => a - b);
    const { costUsd, tokens } = perpetual.spent;
    const spentTokens = words.tokens({ count: formatCompactNumber(tokens) });
    const last = [
        perpetual.lastStartedAt === null
            ? words.notYet
            : localDayTime(perpetual.lastStartedAt, now, zone),
        outcomeText(perpetual.lastOutcome),
    ].filter((part) => part !== undefined);
    const facts: readonly (readonly [string, string])[] = [
        [
            words.upcoming,
            perpetual.nextAt === null
                ? props.activity === "idle"
                    ? perpetualRestText(perpetual, now)
                    : words.round({ count: perpetual.rounds })
                : localDayTime(perpetual.nextAt, now, zone),
        ],
        [words.last, last.join(" · ")],
        [words.rounds, formatNumber(perpetual.rounds)],
        [
            words.spent,
            costUsd === null ? spentTokens : `${formatCurrency(costUsd, "USD")} · ${spentTokens}`,
        ],
    ];
    return (
        <Modal
            {...(saving ? { busy: true } : {})}
            footer={
                onSave === undefined ? undefined : (
                    <Button
                        disabled={props.disabled || !fits || !(jobChanged || everyChanged)}
                        loading={saving}
                        onClick={() => {
                            setSaving(true);
                            void onSave({
                                action: "change",
                                ...(jobChanged ? { job: written } : {}),
                                ...(everyChanged ? { everyMs } : {}),
                            }).finally(() => setSaving(false));
                        }}
                        variant="primary"
                    >
                        {t().common.action.save}
                    </Button>
                )
            }
            frame="anchored"
            icon="repeat"
            onClose={props.onClose}
            size="medium"
            title={words.title}
        >
            <div className="happy-perpetual-dialog">
                {props.refusal === undefined ? null : (
                    <Banner title={words.refused} tone="warning">
                        {props.refusal}
                    </Banner>
                )}
                <dl
                    className="happy-perpetual-dialog__facts"
                    data-happy-desktop-ui="perpetual-facts"
                >
                    {facts.map(([name, value]) => (
                        <div className="happy-perpetual-dialog__fact" key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
                <TextField
                    disabled={onSave === undefined || props.disabled === true}
                    fullWidth
                    hint={words.jobHint}
                    label={words.job}
                    multiline
                    onValueChange={setJob}
                    rows={6}
                    value={job}
                />
                <Select
                    disabled={onSave === undefined || props.disabled === true}
                    fullWidth
                    label={words.every}
                    onValueChange={(value) => setEveryMs(value === CHOOSES ? null : Number(value))}
                    options={[
                        { value: CHOOSES, label: words.chooses },
                        ...intervals.map((ms) => ({
                            value: String(ms),
                            label: perpetualSpanText(ms),
                        })),
                    ]}
                    value={everyMs === null ? CHOOSES : String(everyMs)}
                />
            </div>
        </Modal>
    );
}
