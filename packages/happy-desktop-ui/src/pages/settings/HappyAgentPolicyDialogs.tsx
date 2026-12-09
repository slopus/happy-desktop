import { useState } from "react";
import {
    HAPPY_AGENT_POLICY_AGENT_OWNERS,
    HAPPY_AGENT_POLICY_AGENT_TYPES,
    HAPPY_AGENT_POLICY_KINDS,
    happyAgentPolicyKindAllowOnly,
    happyAgentPolicyKindRulesOnly,
    type HappyAgentPolicy,
    type HappyAgentPolicyAgentOwner,
    type HappyAgentPolicyAgentType,
    type HappyAgentPolicyClause,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyMemoryNames,
    type HappyAgentPolicyObject,
    type HappyAgentPolicySchema,
} from "happy-desktop-state";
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
    happyAgentPolicyKindWhole,
    happyAgentPolicyPatterns,
    happyAgentPolicyRuleEmpty,
    happyAgentPolicyRulesJson,
    happyAgentPolicyRulesParse,
    happyAgentPolicyTargetsText,
    HAPPY_AGENT_POLICY_FORMAT_TEXT,
    HAPPY_AGENT_POLICY_KIND_OPTIONS,
    HAPPY_AGENT_POLICY_KIND_TEXT,
    HAPPY_AGENT_POLICY_MODE_TEXT,
    type HappyAgentPolicyDraft,
    type HappyAgentPolicyDraftRule,
} from "./happyAgentPolicyDraft";

/** The conditions a rule may carry, in the words their fields wear. */
const CONDITION_TEXT: Readonly<Record<string, { readonly label: string; readonly hint: string }>> =
    {
        repos: { label: "Repositories", hint: "Patterns such as acme/*, comma separated" },
        branches: { label: "Branches", hint: "Patterns such as feature/*, comma separated" },
        plugins: { label: "Plugins", hint: "Plugin IDs such as github, comma separated" },
        tools: { label: "Tools", hint: "Patterns such as merge*, comma separated" },
        toolClasses: {
            label: "Tool classes",
            hint: "read, safe, destructive or paid, comma separated; covers tools added later too",
        },
        paths: { label: "Paths", hint: "Patterns such as Legal/*, comma separated" },
        classes: {
            label: "Classes",
            hint: "Class names such as Person or Deal*, comma separated: their records, fields and links, and the class itself",
        },
        entities: {
            label: "Entities",
            hint: "Entity IDs, comma separated: a record, or a class's or predicate's own entity",
        },
        predicates: {
            label: "Predicates",
            hint: "Predicate names such as crm/salary or crm/*, comma separated: that field or link on every record, and its definition",
        },
    };

const AGENT_TYPE_TEXT: Readonly<Record<HappyAgentPolicyAgentType, string>> = {
    task: "Tasks",
    bot: "Bots",
};

const AGENT_OWNER_TEXT: Readonly<Record<HappyAgentPolicyAgentOwner, string>> = {
    self: "Their own",
    others: "Someone else’s",
    none: "No one’s",
};

/**
 * The conditions whose values are fixed words rather than patterns, offered
 * as chips: an agent's types and whose it is, and the kinds of policies a
 * rule about changing policies covers.
 */
const CONDITION_WORDS: Readonly<
    Record<
        string,
        {
            readonly label: string;
            readonly hint: string;
            readonly words: readonly { readonly value: string; readonly label: string }[];
        }
    >
> = {
    types: {
        label: "Types",
        hint: "None picked covers both",
        words: HAPPY_AGENT_POLICY_AGENT_TYPES.map((type) => ({
            value: type,
            label: AGENT_TYPE_TEXT[type],
        })),
    },
    owner: {
        label: "Whose",
        hint: "Whose the task or bot is to whoever acts; a shared bot is no one’s. None picked covers all",
        words: HAPPY_AGENT_POLICY_AGENT_OWNERS.map((owner) => ({
            value: owner,
            label: AGENT_OWNER_TEXT[owner],
        })),
    },
    kinds: {
        label: "Kinds of policies",
        hint: "None picked covers the policies of every kind",
        words: HAPPY_AGENT_POLICY_KINDS.map((kind) => ({
            value: kind,
            label: HAPPY_AGENT_POLICY_KIND_TEXT[kind].many,
        })),
    },
};

/** The conditions whose names the reader may pick from memory, and what the picker says. */
const MEMORY_PICKERS: Readonly<Record<string, { readonly add: string; readonly none: string }>> = {
    classes: { add: "Add a class…", none: "No classes to pick" },
    predicates: { add: "Add a predicate…", none: "No predicates to pick" },
};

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
    readonly schema?: HappyAgentPolicySchema;
    /** The names memory shows the reader, for a memory policy's pickers. */
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    readonly disabled: boolean;
    /** Says the fields are an exception's, in their hints. */
    readonly exception: boolean;
    onChange: (part: Partial<HappyAgentPolicyClause>) => void;
}) {
    const { clause, schema } = props;
    const change = props.onChange;
    const conditionValue = (condition: string): readonly string[] => {
        switch (condition) {
            case "repos":
                return clause.repos;
            case "branches":
                return clause.branches;
            case "plugins":
                return clause.plugins;
            case "tools":
                return clause.tools;
            case "toolClasses":
                return clause.toolClasses;
            case "paths":
                return clause.paths;
            case "classes":
                return clause.classes;
            case "entities":
                return clause.entities;
            case "predicates":
                return clause.predicates;
            case "types":
                return clause.types;
            case "owner":
                return clause.owner;
            case "kinds":
                return clause.kinds;
            default:
                return [];
        }
    };
    const conditionChange = (condition: string, patterns: readonly string[]): void => {
        switch (condition) {
            case "repos":
                change({ repos: patterns });
                return;
            case "branches":
                change({ branches: patterns });
                return;
            case "plugins":
                change({ plugins: patterns });
                return;
            case "tools":
                change({ tools: patterns });
                return;
            case "toolClasses":
                change({ toolClasses: patterns });
                return;
            case "paths":
                change({ paths: patterns });
                return;
            case "classes":
                change({ classes: patterns });
                return;
            case "entities":
                change({ entities: patterns });
                return;
            case "predicates":
                change({ predicates: patterns });
                return;
            case "types":
                change({ types: patterns });
                return;
            case "owner":
                change({ owner: patterns });
                return;
            case "kinds":
                change({ kinds: patterns });
                return;
        }
    };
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
                return "A policy keeps memory from you";
            case "unavailable":
                return "Memory can't be read here";
            default:
                return "Reading memory…";
        }
    };
    return (
        <>
            <SegmentedControl
                aria-label={
                    props.exception ? "Who the exception is about" : "Who the rule is about"
                }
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
                    { value: "any", label: "Anyone" },
                    { value: "people", label: "People" },
                    { value: "agents", label: "Agents" },
                    { value: "chief_of_staff", label: "Chief of Staff" },
                ]}
                size="small"
                value={clause.actors}
            />
            {(schema?.teams ?? []).length > 0 ? (
                <Box className="happy-agent-policies__field">
                    <span className="happy-agent-policies__label">Teams</span>
                    <Box className="happy-agent-policies__chips">
                        {(schema?.teams ?? []).map((team) => (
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
                hint={
                    props.exception
                        ? "User IDs, comma separated"
                        : "User IDs, comma separated; empty means everyone the rule's actors cover"
                }
                label="People"
                onValueChange={(value) => change({ users: happyAgentPolicyPatterns(value) })}
                value={clause.users.join(", ")}
            />
            {(schema?.conditions ?? []).map((condition) => {
                const words = CONDITION_WORDS[condition];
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
                const picker = memoryNames ? MEMORY_PICKERS[condition] : undefined;
                const names = pickable(condition);
                const field = (
                    <TextField
                        disabled={props.disabled}
                        fullWidth
                        hint={CONDITION_TEXT[condition]?.hint ?? "Patterns, comma separated"}
                        key={condition}
                        label={CONDITION_TEXT[condition]?.label ?? condition}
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
                                    : "From the names memory shows you"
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
    readonly schema?: HappyAgentPolicySchema;
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
    readonly disabled: boolean;
    onChange: (rule: HappyAgentPolicyDraftRule) => void;
    onRemove?: () => void;
}) {
    const { rule, schema } = props;
    const change = (part: Partial<HappyAgentPolicyDraftRule>): void =>
        props.onChange({ ...rule, ...part });
    // `*` is every action of the kind, those added later too; the schema
    // names the kind's own actions, and the default policies name `*`.
    const actions =
        (schema?.actions ?? []).length === 0
            ? []
            : ["*", ...(schema?.actions ?? []).filter((action) => action !== "*")];
    const clauseChange = (key: string, part: Partial<HappyAgentPolicyClause>): void =>
        change({
            not: rule.not.map((clause) => (clause.key === key ? { ...clause, ...part } : clause)),
        });
    return (
        <Box className="happy-agent-policies__rule" data-happy-desktop-ui="happy-agent-policy-rule">
            <Box className="happy-agent-policies__rule-head">
                <span className="happy-agent-policies__heading">
                    {`Rule ${String(props.index + 1)}`}
                </span>
                {props.onRemove ? (
                    <Button
                        disabled={props.disabled}
                        onClick={props.onRemove}
                        size="small"
                        variant="ghost"
                    >
                        Remove
                    </Button>
                ) : null}
            </Box>
            <Box className="happy-agent-policies__field">
                <span className="happy-agent-policies__label">Actions</span>
                <Box className="happy-agent-policies__chips">
                    {actions.map((action) => (
                        <Chip
                            disabled={props.disabled}
                            key={action}
                            label={action === "*" ? "Everything" : action}
                            onToggle={() => change({ actions: toggled(rule.actions, action) })}
                            selected={rule.actions.includes(action)}
                        />
                    ))}
                    {(schema?.actions ?? []).length === 0 ? (
                        <TextField
                            disabled={props.disabled}
                            fullWidth
                            hint="Actions of this kind, comma separated"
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
                {...(schema ? { schema } : {})}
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
                                ? "Except when"
                                : `Except when (${String(at + 1)})`}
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
                            Remove
                        </Button>
                    </Box>
                    <ClauseFields
                        clause={clause}
                        disabled={props.disabled}
                        exception
                        onChange={(part) => clauseChange(clause.key, part)}
                        {...(schema ? { schema } : {})}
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
                    Add exception
                </Button>
            </Box>
            {props.deny ? (
                <TextField
                    disabled={props.disabled}
                    fullWidth
                    hint="Shown to whoever this rule refuses"
                    label="Message"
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
    readonly objects: readonly HappyAgentPolicyObject[];
    readonly names: ReadonlyMap<string, string>;
    readonly disabled: boolean;
    onChange: (part: Partial<HappyAgentPolicyDraft>) => void;
}) {
    const { draft } = props;
    const many = HAPPY_AGENT_POLICY_KIND_TEXT[draft.kind].many.toLowerCase();
    // Memory is one object: a policy covers all of it, and its rules say
    // which classes, records and fields inside it they are about.
    if (happyAgentPolicyKindWhole(draft.kind))
        return (
            <Box className="happy-agent-policies__field">
                <span className="happy-agent-policies__label">Covers</span>
                <span className="happy-agent-policies__meta">
                    {draft.kind === "policy"
                        ? "All of the server’s policies. Owners in person can always change them."
                        : "All of memory. Its rules name the classes, entities and predicates they are about."}
                </span>
            </Box>
        );
    // An object the policy already covers that this reader cannot list stays ticked.
    const listed = props.objects.map((object) => object.id);
    const extra = draft.targetIds.filter((id) => !listed.includes(id));
    return (
        <Box className="happy-agent-policies__field">
            <span className="happy-agent-policies__label">Covers</span>
            <Switch
                checked={draft.allTargets}
                description={`Every one of the team's ${many}, those added later too.`}
                disabled={props.disabled}
                label={`All ${many}`}
                onChange={(allTargets) => props.onChange({ allTargets })}
            />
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
                            {`This server has no ${many} to cover yet.`}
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
    const { draft, policy } = props;
    const [rulesView, setRulesView] = useState<"editor" | "json">("editor");
    const schema = props.schemas.get(draft.kind);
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
                        <Button onClick={close}>Done</Button>
                    ) : (
                        <>
                            <Button disabled={props.saving} onClick={close} variant="ghost">
                                Cancel
                            </Button>
                            <Button
                                disabled={refusal !== undefined}
                                loading={props.saving}
                                onClick={props.onSave}
                            >
                                {existing ? "Save" : "Create policy"}
                            </Button>
                        </>
                    )
                }
                icon="shield"
                onClose={props.saving ? undefined : close}
                size="large"
                title={existing ? "Policy" : "New policy"}
            >
                <Box
                    className="happy-agent-policies__form"
                    data-happy-desktop-ui="happy-agent-policy-editor"
                >
                    {props.error ? (
                        <Banner tone="danger" title={existing ? "Not saved" : "Not created"}>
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
                                <span>Kind</span>
                                <span>{HAPPY_AGENT_POLICY_KIND_TEXT[draft.kind].one}</span>
                                <span>Covers</span>
                                <span>
                                    {policy
                                        ? happyAgentPolicyTargetsText(policy.targets, props.names)
                                        : ""}
                                </span>
                                <span>State</span>
                                <span>{policy?.enabled === false ? "Off" : "On"}</span>
                            </Box>
                        </>
                    ) : (
                        <>
                            <TextField
                                autoFocus={!existing}
                                disabled={props.saving}
                                fullWidth
                                hint="What this policy is for, in a sentence. Everyone who sees the policy reads it."
                                label="Description"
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
                                    label="Kind"
                                    onValueChange={(value) => {
                                        const kind = HAPPY_AGENT_POLICY_KIND_OPTIONS.find(
                                            (candidate) => candidate === value,
                                        );
                                        if (kind)
                                            props.onDraftChange(
                                                happyAgentPolicyDraftKindChange(draft, kind),
                                            );
                                    }}
                                    options={HAPPY_AGENT_POLICY_KIND_OPTIONS.map((kind) => ({
                                        value: kind,
                                        label: HAPPY_AGENT_POLICY_KIND_TEXT[kind].many,
                                    }))}
                                    value={draft.kind}
                                />
                            )}
                            <Box className="happy-agent-policies__field">
                                <span className="happy-agent-policies__label">Mode</span>
                                {happyAgentPolicyKindAllowOnly(draft.kind) ? (
                                    <span className="happy-agent-policies__meta">
                                        Allow · who changes policies is said by allow policies alone
                                    </span>
                                ) : (
                                    <SegmentedControl
                                        aria-label="Mode"
                                        disabled={props.saving}
                                        onChange={(value) =>
                                            props.onDraftChange({
                                                mode: value === "allow" ? "allow" : "deny",
                                            })
                                        }
                                        segments={[
                                            { value: "deny", label: "Deny" },
                                            { value: "allow", label: "Allow" },
                                        ]}
                                        value={draft.mode}
                                    />
                                )}
                                <span className="happy-agent-policies__meta">
                                    {HAPPY_AGENT_POLICY_MODE_TEXT[draft.mode]}
                                </span>
                            </Box>
                            <Box className="happy-agent-policies__field">
                                <span className="happy-agent-policies__label">Format</span>
                                {existing ? (
                                    <span className="happy-agent-policies__meta">
                                        {`${draft.format === "code" ? "Code" : "Rules"} · fixed when the policy was created`}
                                    </span>
                                ) : happyAgentPolicyKindRulesOnly(draft.kind) ? (
                                    <span className="happy-agent-policies__meta">
                                        Rules · policies of this kind are written as rules
                                    </span>
                                ) : (
                                    <SegmentedControl
                                        aria-label="Format"
                                        disabled={props.saving}
                                        onChange={(value) =>
                                            props.onDraftChange({
                                                format: value === "code" ? "code" : "rules",
                                            })
                                        }
                                        segments={[
                                            { value: "rules", label: "Rules" },
                                            { value: "code", label: "Code" },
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
                                names={props.names}
                                objects={props.objects.get(draft.kind) ?? []}
                                onChange={props.onDraftChange}
                            />
                        </>
                    )}
                    {draft.format === "code" ? (
                        <Box className="happy-agent-policies__field">
                            <span className="happy-agent-policies__label">Program</span>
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
                                                What the server calls
                                            </span>
                                            <CodeBlock lang="python" text={schema.stub} wrap />
                                        </Box>
                                    ) : null}
                                </>
                            )}
                        </Box>
                    ) : readOnly ? (
                        <Box className="happy-agent-policies__field">
                            <span className="happy-agent-policies__label">Rules</span>
                            <CodeBlock lang="json" text={rulesText} wrap />
                        </Box>
                    ) : (
                        <Box className="happy-agent-policies__field">
                            <Box className="happy-agent-policies__rules-head">
                                <span className="happy-agent-policies__label">Rules</span>
                                <SegmentedControl
                                    aria-label="How the rules are written"
                                    disabled={props.saving}
                                    onChange={(value) =>
                                        value === "json" ? jsonOpen() : editorOpen()
                                    }
                                    segments={[
                                        { value: "editor", label: "Editor" },
                                        { value: "json", label: "JSON" },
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
                                            {...(schema ? { schema } : {})}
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
                                            Add rule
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
                                    Delete this policy
                                </span>
                                <span className="happy-agent-policies__meta">
                                    Whatever it gates or refuses goes back to the server’s own
                                    permissions.
                                </span>
                            </Box>
                            <Button
                                disabled={props.saving}
                                onClick={props.onDelete}
                                size="small"
                                variant="danger"
                            >
                                Delete…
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
                            Cancel
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            Delete policy
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title="Delete this policy?"
                tone="danger"
            >
                <Box className="happy-agent-policies__confirm">
                    <p>{props.description}</p>
                    <p>
                        Whatever it gates or refuses goes back to the server’s own permissions. This
                        cannot be undone.
                    </p>
                    {error ? (
                        <Banner tone="danger" title="Not deleted">
                            <span className="happy-agent-policies__refusal">{error}</span>
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
