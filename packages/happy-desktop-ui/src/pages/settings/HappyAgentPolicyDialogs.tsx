import { useState } from "react";
import {
    HAPPY_AGENT_POLICY_AGENT_OWNERS,
    HAPPY_AGENT_POLICY_AGENT_TYPES,
    HAPPY_AGENT_POLICY_CHANNEL_ROLES,
    happyAgentPolicyKindAllowOnly,
    happyAgentPolicyKindListable,
    happyAgentPolicyKindRulesOnly,
    type HappyAgentPolicy,
    type HappyAgentPolicyAgentOwner,
    type HappyAgentPolicyAgentType,
    type HappyAgentPolicyChannelRole,
    type HappyAgentPolicyClause,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyKindInfo,
    type HappyAgentPolicyMemoryNames,
    type HappyAgentPolicyObject,
    type HappyAgentPolicySchema,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { CodeBlock } from "../../CodeBlock";
import { CodeEditor } from "../../CodeEditor";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { HappyAgentPolicyTags } from "./HappyAgentPolicyNotices";
import {
    happyAgentPolicyClauseEmpty,
    happyAgentPolicyDraftKindChange,
    happyAgentPolicyDraftRefusal,
    happyAgentPolicyKindLabel,
    happyAgentPolicyPatterns,
    happyAgentPolicyRuleEmpty,
    happyAgentPolicyRulesJson,
    happyAgentPolicyRulesParse,
    happyAgentPolicyTargetsText,
    HAPPY_AGENT_POLICY_FORMAT_TEXT,
    HAPPY_AGENT_POLICY_MODE_TEXT,
    type HappyAgentPolicyDraft,
    type HappyAgentPolicyDraftRule,
} from "./happyAgentPolicyDraft";

/** The conditions a rule may carry, in the words their fields wear. */
function conditionText(
    condition: string,
): { readonly label: string; readonly hint: string } | undefined {
    const text = t().settingsAccess.policyConditions;
    switch (condition) {
        case "repos":
            return { label: text.repos, hint: text.reposHint };
        case "branches":
            return { label: text.branches, hint: text.branchesHint };
        case "plugins":
            return { label: text.plugins, hint: text.pluginsHint };
        case "tools":
            return { label: text.tools, hint: text.toolsHint };
        case "toolClasses":
            return { label: text.toolClasses, hint: text.toolClassesHint };
        case "paths":
            return { label: text.paths, hint: text.pathsHint };
        case "classes":
            return { label: text.classes, hint: text.classesHint };
        case "entities":
            return { label: text.entities, hint: text.entitiesHint };
        case "predicates":
            return { label: text.predicates, hint: text.predicatesHint };
        default:
            return undefined;
    }
}

function agentTypeText(type: HappyAgentPolicyAgentType): string {
    return t().settingsAccess.policyConditions.agentType({ type });
}

function agentOwnerText(owner: HappyAgentPolicyAgentOwner): string {
    return t().settingsAccess.policyConditions.agentOwner({ owner });
}

function channelRoleText(role: HappyAgentPolicyChannelRole): string {
    return t().settingsAccess.policyConditions.channelRole({ role });
}

/** A condition whose values are fixed words, offered as chips. */
interface ConditionWords {
    readonly label: string;
    readonly hint: string;
    readonly words: readonly { readonly value: string; readonly label: string }[];
}

/**
 * The conditions whose values are fixed words rather than patterns: an
 * agent's types and whose it is, whoever acts's role in a channel, and the
 * kinds of policies a rule about changing policies covers. Any other
 * condition is a list of patterns.
 */
function conditionWords(
    condition: string,
    kinds: readonly HappyAgentPolicyKindInfo[],
): ConditionWords | undefined {
    const text = t().settingsAccess.policyConditions;
    switch (condition) {
        case "types":
            return {
                label: text.types,
                hint: text.typesHint,
                words: HAPPY_AGENT_POLICY_AGENT_TYPES.map((type) => ({
                    value: type,
                    label: agentTypeText(type),
                })),
            };
        case "owner":
            return {
                label: text.owner,
                hint: text.ownerHint,
                words: HAPPY_AGENT_POLICY_AGENT_OWNERS.map((owner) => ({
                    value: owner,
                    label: agentOwnerText(owner),
                })),
            };
        case "roles":
            return {
                label: text.roles,
                hint: text.rolesHint,
                words: HAPPY_AGENT_POLICY_CHANNEL_ROLES.map((role) => ({
                    value: role,
                    label: channelRoleText(role),
                })),
            };
        case "kinds":
            return {
                label: text.kinds,
                hint: text.kindsHint,
                words: kinds.map((kind) => ({ value: kind.kind, label: kind.label })),
            };
        default:
            return undefined;
    }
}

/** The conditions whose names the reader may pick from memory, and what the picker says. */
function memoryPicker(
    condition: string,
): { readonly add: string; readonly none: string } | undefined {
    const text = t().settingsAccess.policyConditions;
    switch (condition) {
        case "classes":
            return { add: text.addClass, none: text.noClasses };
        case "predicates":
            return { add: text.addPredicate, none: text.noPredicates };
        default:
            return undefined;
    }
}

/** One value that is either chosen or not: an action, a team. */
function Chip(props: {
    readonly label: string;
    readonly selected: boolean;
    readonly disabled?: boolean;
    onToggle: () => void;
}) {
    return (
        <button
            className="happy-agent-policies__chip"
            data-happy-desktop-ui="happy-agent-policy-chip"
            data-selected={props.selected ? "" : undefined}
            disabled={props.disabled}
            onClick={props.onToggle}
            type="button"
        >
            {props.label}
        </button>
    );
}

function toggled(values: readonly string[], value: string): readonly string[] {
    return values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value];
}

/** Whom and where a rule, or one of its exceptions, is about: its actors, teams, people and conditions. */
function ClauseFields(props: {
    readonly clause: HappyAgentPolicyClause;
    /** The conditions the kind's schema names, in its order. */
    readonly conditions: readonly string[];
    /** The teams a rule may name. */
    readonly teams: readonly string[];
    /** Every kind, for a condition naming kinds of policies. */
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    /** The names memory shows the reader, for a memory policy's pickers. */
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    readonly disabled: boolean;
    /** Says the fields are an exception's, in their hints. */
    readonly exception: boolean;
    onChange: (part: Partial<HappyAgentPolicyClause>) => void;
}) {
    const text = t().settingsAccess.policyEditor;
    const { clause } = props;
    const change = props.onChange;
    const conditionValue = (condition: string): readonly string[] =>
        clause.conditions.get(condition) ?? [];
    const conditionChange = (condition: string, values: readonly string[]): void => {
        const conditions = new Map(clause.conditions);
        if (values.length === 0) conditions.delete(condition);
        else conditions.set(condition, values);
        change({ conditions });
    };
    // A condition the clause fills that the schema does not name, or does not
    // yet, stays shown so it can be read and changed.
    const conditions = [
        ...props.conditions,
        ...[...clause.conditions.keys()].filter((name) => !props.conditions.includes(name)),
    ];
    const memoryNames = props.memoryNames;
    /** The names memory offers for one condition, those already named left out. */
    const pickable = (condition: string): readonly string[] => {
        if (memoryNames?.phase !== "ready") return [];
        const named = conditionValue(condition);
        const names = condition === "classes" ? memoryNames.classes : memoryNames.predicates;
        return names.filter((name) => !named.includes(name));
    };
    /**
     * What a picker says while it has nothing to offer. It is there from the
     * first frame, so names arriving later move nothing.
     */
    const pickerPlaceholder = (
        picker: { readonly add: string; readonly none: string },
        names: readonly string[],
    ): string => {
        switch (memoryNames?.phase) {
            case "ready":
                return names.length === 0 ? picker.none : picker.add;
            case "refused":
                return text.memoryRefused;
            case "unavailable":
                return text.memoryUnavailable;
            default:
                return text.memoryReading;
        }
    };
    return (
        <>
            <SegmentedControl
                aria-label={props.exception ? text.whoException : text.whoRule}
                disabled={props.disabled}
                onChange={(value) =>
                    change({
                        actors:
                            value === "people" || value === "agents" || value === "chief_of_staff"
                                ? value
                                : "any",
                    })
                }
                segments={[
                    { value: "any", label: text.anyone },
                    { value: "people", label: text.people },
                    { value: "agents", label: text.agents },
                    { value: "chief_of_staff", label: text.chiefOfStaff },
                ]}
                size="small"
                value={clause.actors}
            />
            {props.teams.length > 0 ? (
                <Box className="happy-agent-policies__field">
                    <span className="happy-agent-policies__label">{text.teams}</span>
                    <Box className="happy-agent-policies__chips">
                        {props.teams.map((team) => (
                            <Chip
                                disabled={props.disabled}
                                key={team}
                                label={team}
                                onToggle={() => change({ teams: toggled(clause.teams, team) })}
                                selected={clause.teams.includes(team)}
                            />
                        ))}
                    </Box>
                </Box>
            ) : null}
            <TextField
                disabled={props.disabled}
                fullWidth
                hint={props.exception ? text.usersExceptionHint : text.usersHint}
                label={text.people}
                onValueChange={(value) => change({ users: happyAgentPolicyPatterns(value) })}
                value={clause.users.join(", ")}
            />
            {conditions.map((condition) => {
                const words = conditionWords(condition, props.kinds);
                if (words !== undefined) {
                    const chosen = conditionValue(condition);
                    // A word this client does not know stays shown, picked, so
                    // saving keeps it.
                    const unknown = chosen.filter(
                        (value) => !words.words.some((word) => word.value === value),
                    );
                    return (
                        <Box className="happy-agent-policies__field" key={condition}>
                            <span className="happy-agent-policies__label">{words.label}</span>
                            <Box className="happy-agent-policies__chips">
                                {[
                                    ...words.words,
                                    ...unknown.map((value) => ({ value, label: value })),
                                ].map((word) => (
                                    <Chip
                                        disabled={props.disabled}
                                        key={word.value}
                                        label={word.label}
                                        onToggle={() =>
                                            conditionChange(condition, toggled(chosen, word.value))
                                        }
                                        selected={chosen.includes(word.value)}
                                    />
                                ))}
                            </Box>
                            <span className="happy-agent-policies__meta">{words.hint}</span>
                        </Box>
                    );
                }
                const picker = memoryNames ? memoryPicker(condition) : undefined;
                const names = pickable(condition);
                const field = (
                    <TextField
                        disabled={props.disabled}
                        fullWidth
                        hint={conditionText(condition)?.hint ?? text.patternsHint}
                        key={condition}
                        label={conditionText(condition)?.label ?? condition}
                        onValueChange={(value) =>
                            conditionChange(condition, happyAgentPolicyPatterns(value))
                        }
                        value={conditionValue(condition).join(", ")}
                    />
                );
                if (picker === undefined) return field;
                return (
                    <Box className="happy-agent-policies__field" key={condition}>
                        {field}
                        <Select
                            aria-label={picker.add}
                            data-testid={`happy-agent-policy-pick-${condition}`}
                            disabled={props.disabled || names.length === 0}
                            onValueChange={(value) => {
                                if (value !== "")
                                    conditionChange(condition, [
                                        ...conditionValue(condition),
                                        value,
                                    ]);
                            }}
                            // Always there, so a refusal arriving later takes
                            // the hint's place rather than adding a row.
                            hint={
                                memoryNames?.phase === "refused"
                                    ? memoryNames.message
                                    : text.memoryPickHint
                            }
                            options={names.map((name) => ({ value: name, label: name }))}
                            placeholder={pickerPlaceholder(picker, names)}
                            size="small"
                            value=""
                        />
                    </Box>
                );
            })}
        </>
    );
}

/** One rule of a rules policy, as the structured editor shows it. */
function RuleEditor(props: {
    readonly rule: HappyAgentPolicyDraftRule;
    readonly index: number;
    readonly deny: boolean;
    /** What the kind's schema says a rule may name; absent while it is not read. */
    readonly info?: HappyAgentPolicyKindInfo;
    readonly teams: readonly string[];
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    readonly disabled: boolean;
    onChange: (rule: HappyAgentPolicyDraftRule) => void;
    onRemove?: () => void;
}) {
    const text = t().settingsAccess.policyEditor;
    const { rule } = props;
    const schemaActions = props.info?.actions ?? [];
    const conditions = props.info?.conditions ?? [];
    const change = (part: Partial<HappyAgentPolicyDraftRule>): void =>
        props.onChange({ ...rule, ...part });
    // `*` is every action of the kind, those added later too; the schema
    // names the kind's own actions, and the default policies name `*`. An
    // action the rule names that the schema does not stays shown, picked.
    const named = ["*", ...schemaActions.filter((action) => action !== "*")];
    const actions =
        schemaActions.length === 0
            ? []
            : [...named, ...rule.actions.filter((action) => !named.includes(action))];
    const clauseChange = (key: string, part: Partial<HappyAgentPolicyClause>): void =>
        change({
            not: rule.not.map((clause) => (clause.key === key ? { ...clause, ...part } : clause)),
        });
    return (
        <Box className="happy-agent-policies__rule" data-happy-desktop-ui="happy-agent-policy-rule">
            <Box className="happy-agent-policies__rule-head">
                <span className="happy-agent-policies__heading">
                    {text.rule({ number: String(props.index + 1) })}
                </span>
                {props.onRemove ? (
                    <Button
                        disabled={props.disabled}
                        onClick={props.onRemove}
                        size="small"
                        variant="ghost"
                    >
                        {t().common.action.remove}
                    </Button>
                ) : null}
            </Box>
            <Box className="happy-agent-policies__field">
                <span className="happy-agent-policies__label">{text.actions}</span>
                <Box className="happy-agent-policies__chips">
                    {actions.map((action) => (
                        <Chip
                            disabled={props.disabled}
                            key={action}
                            label={action === "*" ? text.everything : action}
                            onToggle={() => change({ actions: toggled(rule.actions, action) })}
                            selected={rule.actions.includes(action)}
                        />
                    ))}
                    {schemaActions.length === 0 ? (
                        <TextField
                            disabled={props.disabled}
                            fullWidth
                            hint={text.actionsHint}
                            onValueChange={(value) =>
                                change({ actions: happyAgentPolicyPatterns(value) })
                            }
                            value={rule.actions.join(", ")}
                        />
                    ) : null}
                </Box>
            </Box>
            <ClauseFields
                clause={rule}
                disabled={props.disabled}
                exception={false}
                onChange={change}
                conditions={conditions}
                kinds={props.kinds}
                teams={props.teams}
                {...(props.memoryNames ? { memoryNames: props.memoryNames } : {})}
            />
            {rule.not.map((clause, at) => (
                <Box
                    className="happy-agent-policies__clause"
                    data-happy-desktop-ui="happy-agent-policy-clause"
                    key={clause.key}
                >
                    <Box className="happy-agent-policies__rule-head">
                        <span className="happy-agent-policies__label">
                            {rule.not.length === 1
                                ? text.exceptWhen
                                : text.exceptWhenNumber({ number: String(at + 1) })}
                        </span>
                        <Button
                            disabled={props.disabled}
                            onClick={() =>
                                change({
                                    not: rule.not.filter((entry) => entry.key !== clause.key),
                                })
                            }
                            size="small"
                            variant="ghost"
                        >
                            {t().common.action.remove}
                        </Button>
                    </Box>
                    <ClauseFields
                        clause={clause}
                        disabled={props.disabled}
                        exception
                        onChange={(part) => clauseChange(clause.key, part)}
                        conditions={conditions}
                        kinds={props.kinds}
                        teams={props.teams}
                        {...(props.memoryNames ? { memoryNames: props.memoryNames } : {})}
                    />
                </Box>
            ))}
            <Box className="happy-agent-policies__actions">
                <Button
                    disabled={props.disabled || rule.not.length >= 16}
                    icon="plus"
                    onClick={() => change({ not: [...rule.not, happyAgentPolicyClauseEmpty()] })}
                    size="small"
                    variant="ghost"
                >
                    {text.addException}
                </Button>
            </Box>
            {props.deny ? (
                <TextField
                    disabled={props.disabled}
                    fullWidth
                    hint={text.messageHint}
                    label={text.message}
                    onValueChange={(value) => change({ message: value === "" ? null : value })}
                    value={rule.message ?? ""}
                />
            ) : null}
        </Box>
    );
}

/** The objects a policy covers: every one of its kind, or the ones ticked. */
function TargetsField(props: {
    readonly draft: HappyAgentPolicyDraft;
    /** What the server says of the draft's kind; absent for a kind it does not list. */
    readonly info?: HappyAgentPolicyKindInfo;
    readonly objects: readonly HappyAgentPolicyObject[];
    readonly names: ReadonlyMap<string, string>;
    readonly disabled: boolean;
    onChange: (part: Partial<HappyAgentPolicyDraft>) => void;
}) {
    const text = t().settingsAccess.policyEditor;
    const { draft } = props;
    const label = props.info?.label ?? draft.kind;
    const many = label.toLowerCase();
    // A kind of one object, such as memory: a policy covers all of it, and
    // its rules say what inside it they are about.
    if (props.info !== undefined && props.info.onlyId !== null)
        return (
            <Box className="happy-agent-policies__field">
                <span className="happy-agent-policies__label">{text.covers}</span>
                <span className="happy-agent-policies__meta">
                    {draft.kind === "policy"
                        ? text.coversPolicies
                        : draft.kind === "memory"
                          ? text.coversMemory
                          : text.coversAllOf({ kind: many })}
                </span>
            </Box>
        );
    const all = (
        <Switch
            checked={draft.allTargets}
            description={text.allDescription({ kind: many })}
            disabled={props.disabled}
            label={t().settingsAccess.policyDraft.targetsAll({ kind: many })}
            onChange={(allTargets) => props.onChange({ allTargets })}
        />
    );
    // A kind whose objects this page cannot list takes their IDs.
    if (!happyAgentPolicyKindListable(draft.kind))
        return (
            <Box className="happy-agent-policies__field">
                <span className="happy-agent-policies__label">{text.covers}</span>
                {all}
                {draft.allTargets ? null : (
                    <TextField
                        disabled={props.disabled}
                        fullWidth
                        hint={text.idsHint({ kind: many })}
                        label={text.ids}
                        onValueChange={(value) =>
                            props.onChange({ targetIds: happyAgentPolicyPatterns(value) })
                        }
                        value={draft.targetIds.join(", ")}
                    />
                )}
            </Box>
        );
    // An object the policy already covers that this reader cannot list stays ticked.
    const listed = props.objects.map((object) => object.id);
    const extra = draft.targetIds.filter((id) => !listed.includes(id));
    return (
        <Box className="happy-agent-policies__field">
            <span className="happy-agent-policies__label">{text.covers}</span>
            {all}
            {draft.allTargets ? null : (
                <Box className="happy-agent-policies__targets">
                    {[
                        ...props.objects,
                        ...extra.map((id) => ({ id, name: props.names.get(id) ?? id })),
                    ].map((object) => (
                        <Checkbox
                            checked={draft.targetIds.includes(object.id)}
                            disabled={props.disabled}
                            key={object.id}
                            label={object.name}
                            onChange={() =>
                                props.onChange({
                                    targetIds: toggled(draft.targetIds, object.id),
                                })
                            }
                        />
                    ))}
                    {props.objects.length === 0 && extra.length === 0 ? (
                        <span className="happy-agent-policies__meta">
                            {text.noObjects({ kind: many })}
                        </span>
                    ) : null}
                </Box>
            )}
        </Box>
    );
}

export interface HappyAgentPolicyEditorDialogProps {
    /** The policy being changed; absent while one is being created. */
    readonly policy?: HappyAgentPolicy;
    readonly draft: HappyAgentPolicyDraft;
    /** Every kind a policy may be on, as the server lists them, in its order. */
    readonly kinds: readonly HappyAgentPolicyKindInfo[];
    readonly schemas: ReadonlyMap<HappyAgentPolicyKind, HappyAgentPolicySchema>;
    readonly objects: ReadonlyMap<HappyAgentPolicyKind, readonly HappyAgentPolicyObject[]>;
    /** The names of targeted objects, by ID, for a target this reader cannot list. */
    readonly names: ReadonlyMap<string, string>;
    /** The class and predicate names memory shows the reader, for a memory policy's pickers. */
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    /** Whether the reader may save; a reader who may not sees the policy only. */
    readonly canChange: boolean;
    readonly saving: boolean;
    /** The server's own refusal, shown exactly as it worded it. */
    readonly error?: string;
    onDraftChange: (part: Partial<HappyAgentPolicyDraft>) => void;
    onSave: () => void;
    /** Asks to delete it; offered for an existing policy the reader may change. */
    onDelete?: () => void;
    onClose: () => void;
}

/**
 * One policy, read or written: what it is for, what it covers, whether it
 * gates or refuses, and the whole of its rules or its program.
 */
export function HappyAgentPolicyEditorDialog(props: HappyAgentPolicyEditorDialogProps) {
    const text = t().settingsAccess.policyEditor;
    const notice = t().settingsAccess.policyNotice;
    const { draft, policy } = props;
    const [rulesView, setRulesView] = useState<"editor" | "json">("editor");
    const schema = props.schemas.get(draft.kind);
    const kindInfo = props.kinds.find((info) => info.kind === draft.kind);
    // The kind's own schema once read; until then what the kinds list says of it.
    const info = schema ?? kindInfo;
    const refusal = happyAgentPolicyDraftRefusal(draft);
    const existing = policy !== undefined;
    const readOnly = !props.canChange;
    const close = (): void => {
        if (!props.saving) props.onClose();
    };
    const rulesText = draft.json ?? happyAgentPolicyRulesJson(draft.rules);
    const jsonOpen = (): void => {
        setRulesView("json");
        props.onDraftChange({ json: happyAgentPolicyRulesJson(draft.rules) });
    };
    const editorOpen = (): void => {
        // What the raw view holds becomes the rules again; text that cannot be
        // read leaves the rules as they were, so nothing typed is lost.
        const parsed = draft.json === null ? undefined : happyAgentPolicyRulesParse(draft.json);
        setRulesView("editor");
        props.onDraftChange({
            json: null,
            ...(parsed && "rules" in parsed ? { rules: parsed.rules } : {}),
        });
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={props.saving}
                footer={
                    readOnly ? (
                        <Button onClick={close}>{t().common.action.done}</Button>
                    ) : (
                        <>
                            <Button disabled={props.saving} onClick={close} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                disabled={refusal !== undefined}
                                loading={props.saving}
                                onClick={props.onSave}
                            >
                                {existing ? t().common.action.save : text.create}
                            </Button>
                        </>
                    )
                }
                icon="shield"
                onClose={props.saving ? undefined : close}
                size="large"
                title={existing ? text.policy : t().settingsAccess.policies.newPolicy}
            >
                <Box
                    className="happy-agent-policies__form"
                    data-happy-desktop-ui="happy-agent-policy-editor"
                >
                    {props.error ? (
                        <Banner tone="danger" title={existing ? text.notSaved : text.notCreated}>
                            <span className="happy-agent-policies__refusal">{props.error}</span>
                        </Banner>
                    ) : null}
                    {readOnly ? (
                        <>
                            <span className="happy-agent-policies__description">
                                {draft.description}
                            </span>
                            {policy ? <HappyAgentPolicyTags policy={policy} /> : null}
                            <Box className="happy-agent-policies__facts">
                                <span>{text.kind}</span>
                                <span>{happyAgentPolicyKindLabel(props.kinds, draft.kind)}</span>
                                <span>{text.covers}</span>
                                <span>
                                    {policy
                                        ? happyAgentPolicyTargetsText(
                                              policy.targets,
                                              props.names,
                                              props.kinds,
                                          )
                                        : ""}
                                </span>
                                <span>{text.state}</span>
                                <span>
                                    {policy?.enabled === false
                                        ? t().common.state.off
                                        : t().common.state.on}
                                </span>
                            </Box>
                        </>
                    ) : (
                        <>
                            <TextField
                                autoFocus={!existing}
                                disabled={props.saving}
                                fullWidth
                                hint={text.descriptionHint}
                                label={t().common.word.description}
                                multiline
                                onValueChange={(description) =>
                                    props.onDraftChange({ description })
                                }
                                rows={2}
                                value={draft.description}
                            />
                            {existing ? null : (
                                <Select
                                    disabled={props.saving}
                                    fullWidth
                                    label={text.kind}
                                    {...(kindInfo && kindInfo.description !== ""
                                        ? { hint: kindInfo.description }
                                        : {})}
                                    onValueChange={(value) => {
                                        const kind = props.kinds.find(
                                            (candidate) => candidate.kind === value,
                                        );
                                        if (kind)
                                            props.onDraftChange(
                                                happyAgentPolicyDraftKindChange(draft, kind),
                                            );
                                    }}
                                    options={[
                                        ...props.kinds.map((kind) => ({
                                            value: kind.kind,
                                            label: kind.label,
                                        })),
                                        // A draft's kind the server does not list stays named.
                                        ...(kindInfo
                                            ? []
                                            : [{ value: draft.kind, label: draft.kind }]),
                                    ]}
                                    value={draft.kind}
                                />
                            )}
                            <Box className="happy-agent-policies__field">
                                <span className="happy-agent-policies__label">{text.mode}</span>
                                {happyAgentPolicyKindAllowOnly(draft.kind) ? (
                                    <span className="happy-agent-policies__meta">
                                        {text.modeAllowOnly}
                                    </span>
                                ) : (
                                    <SegmentedControl
                                        aria-label={text.mode}
                                        disabled={props.saving}
                                        onChange={(value) =>
                                            props.onDraftChange({
                                                mode: value === "allow" ? "allow" : "deny",
                                            })
                                        }
                                        segments={[
                                            { value: "deny", label: notice.deny },
                                            { value: "allow", label: notice.allow },
                                        ]}
                                        value={draft.mode}
                                    />
                                )}
                                <span className="happy-agent-policies__meta">
                                    {HAPPY_AGENT_POLICY_MODE_TEXT[draft.mode]}
                                </span>
                            </Box>
                            <Box className="happy-agent-policies__field">
                                <span className="happy-agent-policies__label">{text.format}</span>
                                {existing ? (
                                    <span className="happy-agent-policies__meta">
                                        {text.formatFixed({ format: draft.format })}
                                    </span>
                                ) : happyAgentPolicyKindRulesOnly(draft.kind) ? (
                                    <span className="happy-agent-policies__meta">
                                        {text.formatRulesOnly}
                                    </span>
                                ) : (
                                    <SegmentedControl
                                        aria-label={text.format}
                                        disabled={props.saving}
                                        onChange={(value) =>
                                            props.onDraftChange({
                                                format: value === "code" ? "code" : "rules",
                                            })
                                        }
                                        segments={[
                                            { value: "rules", label: notice.rules },
                                            { value: "code", label: notice.code },
                                        ]}
                                        value={draft.format}
                                    />
                                )}
                                <span className="happy-agent-policies__meta">
                                    {HAPPY_AGENT_POLICY_FORMAT_TEXT[draft.format]}
                                </span>
                            </Box>
                            <TargetsField
                                disabled={props.saving}
                                draft={draft}
                                {...(kindInfo ? { info: kindInfo } : {})}
                                names={props.names}
                                objects={props.objects.get(draft.kind) ?? []}
                                onChange={props.onDraftChange}
                            />
                        </>
                    )}
                    {draft.format === "code" ? (
                        <Box className="happy-agent-policies__field">
                            <span className="happy-agent-policies__label">{text.program}</span>
                            {readOnly ? (
                                <CodeBlock lang="python" text={draft.code} wrap />
                            ) : (
                                <>
                                    <CodeEditor
                                        className="happy-agent-policies__code"
                                        name="policy.py"
                                        onValueChange={(code) => props.onDraftChange({ code })}
                                        value={draft.code}
                                    />
                                    {schema && schema.stub !== "" ? (
                                        <Box className="happy-agent-policies__stub">
                                            <span className="happy-agent-policies__label">
                                                {text.stub}
                                            </span>
                                            <CodeBlock lang="python" text={schema.stub} wrap />
                                        </Box>
                                    ) : null}
                                </>
                            )}
                        </Box>
                    ) : readOnly ? (
                        <Box className="happy-agent-policies__field">
                            <span className="happy-agent-policies__label">{notice.rules}</span>
                            <CodeBlock lang="json" text={rulesText} wrap />
                        </Box>
                    ) : (
                        <Box className="happy-agent-policies__field">
                            <Box className="happy-agent-policies__rules-head">
                                <span className="happy-agent-policies__label">{notice.rules}</span>
                                <SegmentedControl
                                    aria-label={text.rulesView}
                                    disabled={props.saving}
                                    onChange={(value) =>
                                        value === "json" ? jsonOpen() : editorOpen()
                                    }
                                    segments={[
                                        { value: "editor", label: text.editor },
                                        { value: "json", label: text.json },
                                    ]}
                                    size="small"
                                    value={rulesView}
                                />
                            </Box>
                            {rulesView === "json" ? (
                                <CodeEditor
                                    className="happy-agent-policies__code"
                                    name="rules.json"
                                    onValueChange={(json) => props.onDraftChange({ json })}
                                    value={rulesText}
                                />
                            ) : (
                                <>
                                    {draft.rules.map((rule, index) => (
                                        <RuleEditor
                                            deny={draft.mode === "deny"}
                                            disabled={props.saving}
                                            index={index}
                                            key={rule.key}
                                            onChange={(changed) =>
                                                props.onDraftChange({
                                                    rules: draft.rules.map((entry, at) =>
                                                        at === index ? changed : entry,
                                                    ),
                                                })
                                            }
                                            {...(draft.rules.length > 1
                                                ? {
                                                      onRemove: () =>
                                                          props.onDraftChange({
                                                              rules: draft.rules.filter(
                                                                  (_entry, at) => at !== index,
                                                              ),
                                                          }),
                                                  }
                                                : {})}
                                            rule={rule}
                                            {...(info ? { info } : {})}
                                            kinds={props.kinds}
                                            teams={schema?.teams ?? []}
                                            {...(draft.kind === "memory" && props.memoryNames
                                                ? { memoryNames: props.memoryNames }
                                                : {})}
                                        />
                                    ))}
                                    <Box className="happy-agent-policies__actions">
                                        <Button
                                            disabled={props.saving}
                                            icon="plus"
                                            onClick={() =>
                                                props.onDraftChange({
                                                    rules: [
                                                        ...draft.rules,
                                                        happyAgentPolicyRuleEmpty(),
                                                    ],
                                                })
                                            }
                                            size="small"
                                            variant="secondary"
                                        >
                                            {text.addRule}
                                        </Button>
                                    </Box>
                                </>
                            )}
                        </Box>
                    )}
                    {refusal !== undefined && !readOnly ? (
                        <span className="happy-agent-policies__meta">{refusal}</span>
                    ) : null}
                    {props.onDelete && existing && !readOnly ? (
                        <Box className="happy-agent-policies__danger">
                            <Box className="happy-agent-policies__text">
                                <span className="happy-agent-policies__name">
                                    {text.deleteTitle}
                                </span>
                                <span className="happy-agent-policies__meta">
                                    {text.deleteHint}
                                </span>
                            </Box>
                            <Button
                                disabled={props.saving}
                                onClick={props.onDelete}
                                size="small"
                                variant="danger"
                            >
                                {text.deleteEllipsis}
                            </Button>
                        </Box>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentPolicyDeleteDialogProps {
    readonly description: string;
    onClose: () => void;
    /** Deletes it; rejects with the reason to show. */
    onDelete: () => Promise<void>;
}

/** Confirms deleting a policy, and says what stops being gated or refused. */
export function HappyAgentPolicyDeleteDialog(props: HappyAgentPolicyDeleteDialogProps) {
    const text = t().settingsAccess.policyEditor;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const submit = (): void => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onDelete().then(
            () => props.onClose(),
            (reason: unknown) => {
                setBusy(false);
                setError(reason instanceof Error ? reason.message : String(reason));
            },
        );
    };
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={busy} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            {text.deletePolicy}
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={text.deleteConfirm}
                tone="danger"
            >
                <Box className="happy-agent-policies__confirm">
                    <p>{props.description}</p>
                    <p>{text.deleteBody}</p>
                    {error ? (
                        <Banner tone="danger" title={text.notDeleted}>
                            <span className="happy-agent-policies__refusal">{error}</span>
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
