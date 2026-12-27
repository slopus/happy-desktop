import { Fragment, useState, type ReactNode } from "react";
import {
    happyAgentVaultNameShown,
    happyAgentVaultNameProblem,
    happyAgentVaultRetentionEqual,
    happyAgentVaultRetentionPreset,
    happyAgentVaultRetentionPresetApply,
    happyAgentVaultRetentionProblem,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultRetention,
    type HappyAgentVaultRetentionPreset,
    type HappyAgentVaultSettings,
} from "happy-desktop-state";
import { Banner } from "../../../Banner";
import { Button } from "../../../Button";
import { Ionicon } from "../../../vectorIcons/VectorIcon";
import { Modal } from "../../../Modal";
import { ModalOverlay } from "../../../ModalOverlay";
import { Select } from "../../../Select";
import { Switch } from "../../../Switch";
import { TextField } from "../../../TextField";
import { t } from "happy-desktop-i18n";

/**
 * A name asked for once: a new folder's, or an entry's new one. The vault's
 * name rules are checked as it is typed, so an artifact keeps its
 * `.artifact` and nothing else takes it.
 */
export function VaultNameDialog(props: {
    title: string;
    action: string;
    initialName: string;
    kind: HappyAgentVaultItem["kind"];
    /** One line under the field about what is being made. */
    note?: string;
    onSubmit: (name: string) => void;
    onClose: () => void;
}) {
    const [name, setName] = useState(props.initialName);
    const clean = name.trim();
    const problem = clean === "" ? undefined : happyAgentVaultNameProblem(clean, props.kind);
    const ready = clean.length > 0 && clean !== props.initialName && problem === undefined;
    const submit = () => {
        if (ready) props.onSubmit(name.trim());
    };
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                data-testid="happy-vault-name-dialog"
                footer={
                    <>
                        <Button onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button disabled={!ready} onClick={submit} variant="primary">
                            {props.action}
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="small"
                title={props.title}
            >
                <div className="happy-vault-dialog">
                    <TextField
                        autoFocus
                        fullWidth
                        label={t().common.word.name}
                        {...(problem === undefined ? {} : { error: problem })}
                        onSubmit={submit}
                        onValueChange={setName}
                        value={name}
                    />
                    {props.note ? <p className="happy-vault-dialog__note">{props.note}</p> : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** One folder the picker offers, at its depth under the root. */
interface MoveTarget {
    readonly id: HappyAgentVaultItemId | null;
    readonly name: string;
    readonly depth: number;
}

/**
 * Every folder an item could move into, in the order the vault shows them:
 * the root, then each folder above its own folders. The item itself and,
 * for a folder, everything inside it are left out, since nothing goes inside
 * itself.
 */
function moveTargets(
    rootName: string,
    item: HappyAgentVaultItem,
    children: ReadonlyMap<HappyAgentVaultItemId | null, readonly HappyAgentVaultItem[]>,
): MoveTarget[] {
    const targets: MoveTarget[] = [{ id: null, name: rootName, depth: 0 }];
    const visit = (parentId: HappyAgentVaultItemId | null, depth: number): void => {
        for (const child of children.get(parentId) ?? []) {
            if (child.kind !== "folder" || child.id === item.id) continue;
            targets.push({
                id: child.id,
                name: happyAgentVaultNameShown(child.name, false),
                depth,
            });
            visit(child.id, depth + 1);
        }
    };
    visit(null, 1);
    return targets;
}

/**
 * Where an item goes, picked from the vault's folders, so moving never
 * depends on dragging. The folder it is in now is shown but cannot be picked.
 */
export function VaultMoveDialog(props: {
    item: HappyAgentVaultItem;
    /** A `.artifact` shows its whole name; see the vault snapshot's `artifactsPlain`. */
    artifactsPlain?: boolean | undefined;
    rootName: string;
    /** The vault's live items by the folder holding them, each folder's in the order it lists them. */
    folders: ReadonlyMap<HappyAgentVaultItemId | null, readonly HappyAgentVaultItem[]>;
    onSubmit: (folderId: HappyAgentVaultItemId | null) => void;
    onClose: () => void;
}) {
    const [picked, setPicked] = useState<{ readonly id: HappyAgentVaultItemId | null }>();
    const targets = moveTargets(props.rootName, props.item, props.folders);
    const ready = picked !== undefined && picked.id !== props.item.parentId;
    const submit = () => {
        if (ready) props.onSubmit(picked.id);
    };
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                data-testid="happy-vault-move-dialog"
                footer={
                    <>
                        <Button onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button disabled={!ready} onClick={submit} variant="primary">
                            {t().surfaces.vault.dialog.move}
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="small"
                title={t().surfaces.vault.dialog.moveTitle({
                    name: happyAgentVaultNameShown(props.item.name, props.artifactsPlain),
                })}
            >
                <div
                    aria-label={t().surfaces.vault.dialog.folders}
                    className="happy-vault-move"
                    role="listbox"
                >
                    {targets.map((target) => {
                        const here = target.id === props.item.parentId;
                        const selected = picked !== undefined && picked.id === target.id;
                        return (
                            <button
                                aria-disabled={here}
                                aria-selected={selected}
                                className="happy-vault-move__row"
                                data-selected={selected ? "" : undefined}
                                key={target.id ?? ""}
                                onClick={() => {
                                    if (!here) setPicked({ id: target.id });
                                }}
                                onDoubleClick={() => {
                                    if (!here) props.onSubmit(target.id);
                                }}
                                role="option"
                                style={{ paddingLeft: `${String(10 + target.depth * 18)}px` }}
                                type="button"
                            >
                                <Ionicon
                                    className="happy-vault-move__glyph"
                                    name={target.id === null ? "file-tray-stacked" : "folder-sharp"}
                                    size={16}
                                />
                                <span className="happy-vault-move__name">{target.name}</span>
                                {here ? (
                                    <span className="happy-vault-move__note">
                                        {t().surfaces.vault.dialog.currentFolder}
                                    </span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

function presets(): readonly {
    readonly value: HappyAgentVaultRetentionPreset;
    readonly label: string;
    readonly description: string;
    readonly default?: true;
}[] {
    const words = t().surfaces.vault.settings.preset;
    return [
        {
            value: "timeMachine",
            label: words.timeMachine,
            description: words.timeMachineDescription,
            default: true,
        },
        {
            value: "everything",
            label: words.everything,
            description: words.everythingDescription,
        },
        { value: "lastTen", label: words.lastTen, description: words.lastTenDescription },
        { value: "custom", label: words.custom, description: words.customDescription },
    ];
}

const TRASH_DAYS = [7, 14, 30, 60, 90, 180, 365];

/** A whole number typed into a field, or `NaN` while it is empty or not a number. */
function numberRead(value: string): number {
    return value.trim() === "" ? Number.NaN : Number(value);
}

function numberText(value: number): string {
    return Number.isNaN(value) ? "" : String(value);
}

/**
 * A sentence with controls set into it, in the order its language puts them:
 * `text` is the message read with each control's name as `\ue000name\ue000`,
 * and each run of words between them is its own span.
 */
function sentence(text: string, controls: Readonly<Record<string, ReactNode>>): ReactNode[] {
    return text.split(/\ue000(\w+)\ue000/u).flatMap((part, index) => {
        if (index % 2 === 1) return [<Fragment key={`control-${part}`}>{controls[part]}</Fragment>];
        const words = part.trim();
        return words === "" ? [] : [<span key={`text-${String(index)}`}>{words}</span>];
    });
}

/** A control's place in a message read for `sentence`. */
const slot = (name: string) => `\ue000${name}\ue000`;

/** A small number field set into a sentence. */
function DaysField(props: { label: string; value: number; onChange: (value: number) => void }) {
    return (
        <TextField
            aria-label={props.label}
            className="happy-vault-settings__number"
            onValueChange={(value) => props.onChange(numberRead(value))}
            size="small"
            value={numberText(props.value)}
        />
    );
}

/**
 * The vault's settings: which earlier versions it keeps, and how long the
 * Trash holds what is deleted. A named policy is one choice; Custom opens the
 * rules themselves. What is typed is the dialog's own until it is saved.
 */
export function VaultSettingsDialog(props: {
    settings: HappyAgentVaultSettings;
    onSave: (retention: HappyAgentVaultRetention) => void;
    onClose: () => void;
}) {
    const settings = props.settings;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            {settings.status === "ready" ? (
                <VaultSettingsForm
                    onClose={props.onClose}
                    onSave={props.onSave}
                    retention={settings.retention}
                />
            ) : (
                <Modal
                    data-testid="happy-vault-settings"
                    footer={
                        <Button onClick={props.onClose} variant="ghost">
                            {t().common.action.close}
                        </Button>
                    }
                    icon="settings"
                    onClose={props.onClose}
                    size="medium"
                    title={t().surfaces.vault.page.settings}
                >
                    <div className="happy-vault-dialog">
                        {settings.status === "loading" ? (
                            <p className="happy-vault-settings__note">
                                {t().surfaces.vault.settings.loading}
                            </p>
                        ) : (
                            <Banner
                                icon="alert"
                                title={t().surfaces.vault.settings.unreadable}
                                tone="warning"
                            >
                                {settings.error.message}
                            </Banner>
                        )}
                    </div>
                </Modal>
            )}
        </ModalOverlay>
    );
}

function VaultSettingsForm(props: {
    retention: HappyAgentVaultRetention;
    onSave: (retention: HappyAgentVaultRetention) => void;
    onClose: () => void;
}) {
    const [draft, setDraft] = useState(props.retention);
    const [custom, setCustom] = useState(
        () => happyAgentVaultRetentionPreset(props.retention) === "custom",
    );
    const preset = custom ? "custom" : happyAgentVaultRetentionPreset(draft);
    const problem = happyAgentVaultRetentionProblem(draft);
    const changed = !happyAgentVaultRetentionEqual(draft, props.retention);
    const update = (change: Partial<HappyAgentVaultRetention>) => setDraft({ ...draft, ...change });
    const words = t().surfaces.vault.settings;
    const trashOptions = [
        ...TRASH_DAYS.map((days) => ({ value: String(days), label: words.days({ count: days }) })),
        ...(draft.trashDays !== null && !TRASH_DAYS.includes(draft.trashDays)
            ? [{ value: String(draft.trashDays), label: words.days({ count: draft.trashDays }) }]
            : []),
        { value: "forever", label: words.forever },
    ];
    return (
        <Modal
            data-testid="happy-vault-settings"
            footer={
                <>
                    <Button onClick={props.onClose} variant="ghost">
                        {t().common.action.cancel}
                    </Button>
                    <Button
                        disabled={!changed || problem !== undefined}
                        onClick={() => props.onSave(draft)}
                        variant="primary"
                    >
                        {t().common.action.save}
                    </Button>
                </>
            }
            icon="settings"
            onClose={props.onClose}
            size="medium"
            title={t().surfaces.vault.page.settings}
        >
            <div className="happy-vault-dialog happy-vault-settings">
                <section className="happy-vault-settings__section">
                    <h3 className="happy-vault-settings__heading">{words.earlierVersions}</h3>
                    <div
                        aria-label={words.presetsLabel}
                        className="happy-vault-settings__presets"
                        role="radiogroup"
                    >
                        {presets().map((option) => (
                            <button
                                aria-checked={preset === option.value}
                                className="happy-vault-settings__preset"
                                data-happy-desktop-ui="vault-settings-preset"
                                key={option.value}
                                onClick={() => {
                                    if (option.value === "custom") {
                                        setCustom(true);
                                        return;
                                    }
                                    setCustom(false);
                                    setDraft(
                                        happyAgentVaultRetentionPresetApply(draft, option.value),
                                    );
                                }}
                                role="radio"
                                type="button"
                            >
                                <span aria-hidden="true" className="happy-vault-settings__radio" />
                                <span className="happy-vault-settings__preset-text">
                                    <span className="happy-vault-settings__preset-line">
                                        <span className="happy-vault-settings__preset-label">
                                            {option.label}
                                        </span>
                                        {option.default ? (
                                            <span className="happy-vault-tag">
                                                {t().surfaces.vault.page.defaultMarker}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className="happy-vault-settings__preset-description">
                                        {option.description}
                                    </span>
                                </span>
                            </button>
                        ))}
                    </div>
                    <p className="happy-vault-settings__note">{words.pinnedKept}</p>
                    {custom ? (
                        <div
                            className="happy-vault-settings__custom"
                            data-happy-desktop-ui="vault-settings-custom"
                        >
                            <div className="happy-vault-settings__sentence">
                                {sentence(words.keepAll({ days: slot("days") }), {
                                    days: (
                                        <DaysField
                                            label={words.keepAllLabel}
                                            onChange={(keepAllDays) => update({ keepAllDays })}
                                            value={draft.keepAllDays}
                                        />
                                    ),
                                })}
                            </div>
                            {draft.thinning.map((tier, index) => (
                                <div
                                    className="happy-vault-settings__sentence"
                                    // A step has no identity but its place in the list.
                                    key={index}
                                >
                                    {sentence(
                                        words.step({ after: slot("after"), every: slot("every") }),
                                        {
                                            after: (
                                                <DaysField
                                                    label={words.stepAfterLabel({
                                                        step: String(index + 1),
                                                    })}
                                                    onChange={(afterDays) =>
                                                        update({
                                                            thinning: draft.thinning.map(
                                                                (item, at) =>
                                                                    at === index
                                                                        ? { ...item, afterDays }
                                                                        : item,
                                                            ),
                                                        })
                                                    }
                                                    value={tier.afterDays}
                                                />
                                            ),
                                            every: (
                                                <DaysField
                                                    label={words.stepEveryLabel({
                                                        step: String(index + 1),
                                                    })}
                                                    onChange={(everyDays) =>
                                                        update({
                                                            thinning: draft.thinning.map(
                                                                (item, at) =>
                                                                    at === index
                                                                        ? { ...item, everyDays }
                                                                        : item,
                                                            ),
                                                        })
                                                    }
                                                    value={tier.everyDays}
                                                />
                                            ),
                                        },
                                    )}
                                    <Button
                                        aria-label={words.removeStep({ step: String(index + 1) })}
                                        icon="close"
                                        iconOnly
                                        onClick={() =>
                                            update({
                                                thinning: draft.thinning.filter(
                                                    (_, at) => at !== index,
                                                ),
                                            })
                                        }
                                        size="small"
                                        variant="ghost"
                                    />
                                </div>
                            ))}
                            {draft.thinning.length < 8 ? (
                                <div className="happy-vault-settings__sentence">
                                    <Button
                                        icon="plus"
                                        onClick={() => {
                                            const last = draft.thinning.at(-1);
                                            const after = Math.max(
                                                draft.keepAllDays,
                                                (last?.afterDays ?? 0) + 1,
                                            );
                                            update({
                                                thinning: [
                                                    ...draft.thinning,
                                                    {
                                                        afterDays: Number.isNaN(after) ? 7 : after,
                                                        everyDays: 7,
                                                    },
                                                ],
                                            });
                                        }}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {words.addStep}
                                    </Button>
                                </div>
                            ) : null}
                            <div className="happy-vault-settings__sentence">
                                <Switch
                                    checked={draft.maxVersions !== null}
                                    label={words.keepAtMost}
                                    onChange={(on) => update({ maxVersions: on ? 100 : null })}
                                    size="small"
                                />
                                {draft.maxVersions === null ? null : (
                                    <>
                                        <DaysField
                                            label={words.keepAtMostLabel}
                                            onChange={(maxVersions) => update({ maxVersions })}
                                            value={draft.maxVersions}
                                        />
                                        <span>{words.versionsOfEachFile}</span>
                                    </>
                                )}
                            </div>
                            <div className="happy-vault-settings__sentence">
                                <Switch
                                    checked={draft.maxAgeDays !== null}
                                    label={words.dropOlder}
                                    onChange={(on) => update({ maxAgeDays: on ? 365 : null })}
                                    size="small"
                                />
                                {draft.maxAgeDays === null ? null : (
                                    <>
                                        <DaysField
                                            label={words.dropOlderLabel}
                                            onChange={(maxAgeDays) => update({ maxAgeDays })}
                                            value={draft.maxAgeDays}
                                        />
                                        <span>{words.daysUnit}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    ) : null}
                </section>
                <section className="happy-vault-settings__section">
                    <h3 className="happy-vault-settings__heading">
                        {t().surfaces.vault.page.trash}
                    </h3>
                    <div className="happy-vault-settings__sentence">
                        {sentence(words.keepDeleted({ duration: slot("duration") }), {
                            duration: (
                                <Select
                                    aria-label={words.keepDeletedLabel}
                                    onValueChange={(value) =>
                                        update({
                                            trashDays: value === "forever" ? null : Number(value),
                                        })
                                    }
                                    options={trashOptions}
                                    size="small"
                                    value={
                                        draft.trashDays === null
                                            ? "forever"
                                            : String(draft.trashDays)
                                    }
                                    width={128}
                                />
                            ),
                        })}
                    </div>
                </section>
                {problem === undefined ? null : (
                    <p className="happy-vault-settings__problem" role="alert">
                        {problem}
                    </p>
                )}
            </div>
        </Modal>
    );
}
