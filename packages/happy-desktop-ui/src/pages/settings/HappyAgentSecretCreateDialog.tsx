import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { DotEnvDrop } from "../../DotEnvDrop";
import type { DotEnvVariable } from "../../dotEnv";
import { FormRow } from "../../FormRow";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SecretValueField } from "../../SecretValueField";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";

export interface HappyAgentSecretVariableDraft {
    readonly id: number;
    readonly name: string;
    readonly value: string;
    /** Already stored on the secret the form changes: its name stays, and an empty value keeps it. */
    readonly stored?: boolean;
    /** What the value is, as the agent asking for it described it. */
    readonly hint?: string;
    /** The agent asking for it said the value is a file's contents. */
    readonly file?: boolean;
}

export interface HappyAgentSecretCreateDraft {
    readonly availableToAgents: boolean;
    readonly description: string;
    readonly nextVariableId: number;
    readonly variables: readonly HappyAgentSecretVariableDraft[];
}

/** The secret's own name, which a Gen UI `secret` form asks for. */
export interface HappyAgentSecretNameDraft {
    readonly value: string;
    /** The form changes the secret by this name, so the name is shown but not edited. */
    readonly locked: boolean;
    onChange(value: string): void;
}

export interface HappyAgentSecretCreateDialogProps {
    readonly attempted: boolean;
    /** Opens with a name field; Settings creates secrets without one. */
    readonly name?: HappyAgentSecretNameDraft;
    readonly title?: string;
    readonly submitLabel?: string;
    /** Every new variable needs a value; a stored one may keep its own. */
    readonly valuesRequired?: boolean;
    readonly draft: HappyAgentSecretCreateDraft;
    readonly error?: string;
    readonly submitting: boolean;
    readonly unavailable?: string;
    /** Without it the form does not offer the choice, as when the secret goes to one agent. */
    onAvailableToAgentsChange?(value: boolean): void;
    onClose(): void;
    onDescriptionChange(value: string): void;
    onSubmit(): void;
    onVariableAdd(): void;
    /** The variables a dropped or picked `.env` file sets; see `happyAgentSecretDraftImport`. */
    onVariablesImport(variables: readonly DotEnvVariable[]): void;
    onVariableNameChange(id: number, value: string): void;
    onVariableRemove(id: number): void;
    onVariableValueChange(id: number, value: string): void;
}

const ENVIRONMENT_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const SECRET_NAME = /^[a-z][a-z0-9_-]*$/u;
const DESCRIPTION_MAX_LENGTH = 2_000;
const ENVIRONMENT_NAME_MAX_LENGTH = 256;
const ENVIRONMENT_VALUE_MAX_LENGTH = 65_536;
export const HAPPY_AGENT_SECRET_ENVIRONMENT_MAX_VARIABLES = 256;

/** Why a secret name breaks the daemon's naming rules, or nothing when it fits them. */
export function happyAgentSecretNameError(name: string): string | undefined {
    const words = t().settingsAccess.secretCreate;
    if (name.length < 2 || name.length > 32)
        return t().settingsAccess.secretErrors.charactersRange({ min: 2, max: 32 });
    if (!SECRET_NAME.test(name)) return words.nameInvalid;
    return undefined;
}

/** True when the complete draft satisfies the daemon's public create contract. */
export function happyAgentSecretCreateDraftValid(
    draft: HappyAgentSecretCreateDraft,
    valuesRequired = false,
): boolean {
    return (
        descriptionError(draft.description) === undefined &&
        draft.variables.length > 0 &&
        draft.variables.length <= HAPPY_AGENT_SECRET_ENVIRONMENT_MAX_VARIABLES &&
        draft.variables.every(
            (variable) =>
                variableNameError(variable.name, draft.variables) === undefined &&
                variableValueError(variable, valuesRequired) === undefined,
        )
    );
}

/**
 * The draft after a `.env` file fills it in: a variable already listed takes
 * the file's value, a new one is added, and a row left blank gives way.
 */
export function happyAgentSecretDraftImport(
    draft: HappyAgentSecretCreateDraft,
    imported: readonly DotEnvVariable[],
): HappyAgentSecretCreateDraft {
    const values = new Map(imported.map((variable) => [variable.name, variable.value]));
    const kept = draft.variables
        .filter((variable) => variable.stored || variable.name !== "" || variable.value !== "")
        .map((variable) => {
            const value = values.get(variable.name);
            return value === undefined ? variable : { ...variable, value };
        });
    const listed = new Set(kept.map((variable) => variable.name));
    let nextVariableId = draft.nextVariableId;
    const added = imported
        .filter((variable) => !listed.has(variable.name))
        .map((variable) => ({ id: nextVariableId++, name: variable.name, value: variable.value }));
    return {
        ...draft,
        nextVariableId,
        variables: [...kept, ...added].slice(0, HAPPY_AGENT_SECRET_ENVIRONMENT_MAX_VARIABLES),
    };
}

/** The write-only create form hosted on the standard Settings modal layer. */
export function HappyAgentSecretCreateDialog(props: HappyAgentSecretCreateDialogProps) {
    const words = t().settingsAccess.secretCreate;
    const disabled = props.submitting || props.unavailable !== undefined;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!props.submitting) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={props.submitting} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            disabled={props.unavailable !== undefined}
                            loading={props.submitting}
                            onClick={props.onSubmit}
                        >
                            {props.submitLabel ?? words.create}
                        </Button>
                    </>
                }
                icon="lock"
                onClose={props.submitting ? undefined : props.onClose}
                size="large"
                title={props.title ?? words.create}
            >
                <Box
                    className="happy-agent-secret-create"
                    data-happy-desktop-ui="happy-agent-secret-create"
                >
                    <Banner icon="lock" tone="neutral" title={words.hiddenTitle}>
                        {words.hiddenBody}
                    </Banner>
                    {props.unavailable ? (
                        <Banner tone="neutral" title={t().settingsAccess.account.unavailable}>
                            {props.unavailable}
                        </Banner>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title={words.notSaved}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.name ? (
                        <TextField
                            autoComplete="off"
                            autoFocus={!props.name.locked}
                            disabled={disabled || props.name.locked}
                            error={
                                props.attempted && !props.name.locked
                                    ? happyAgentSecretNameError(props.name.value)
                                    : undefined
                            }
                            fullWidth
                            hint={words.nameHint}
                            label={t().common.word.name}
                            onSubmit={props.onSubmit}
                            onValueChange={props.name.onChange}
                            // eslint-disable-next-line happy-i18n/no-raw-text -- an example secret name, an identifier in every language.
                            placeholder="stripe"
                            value={props.name.value}
                        />
                    ) : null}
                    <TextField
                        autoFocus={props.name === undefined}
                        disabled={disabled}
                        error={
                            props.attempted ? descriptionError(props.draft.description) : undefined
                        }
                        fullWidth
                        label={t().common.word.description}
                        onSubmit={props.onSubmit}
                        onValueChange={props.onDescriptionChange}
                        placeholder={words.descriptionPlaceholder}
                        value={props.draft.description}
                    />
                    <fieldset className="happy-agent-secret-create__environment">
                        <legend>{t().settingsAccess.secrets.variables}</legend>
                        <p>{words.variablesNote}</p>
                        <DotEnvDrop
                            actions={
                                <Button
                                    disabled={
                                        disabled ||
                                        props.draft.variables.length >=
                                            HAPPY_AGENT_SECRET_ENVIRONMENT_MAX_VARIABLES
                                    }
                                    icon="plus"
                                    onClick={props.onVariableAdd}
                                    size="small"
                                    variant="ghost"
                                >
                                    {words.addVariable}
                                </Button>
                            }
                            disabled={disabled}
                            onImport={props.onVariablesImport}
                        >
                            {props.draft.variables.map((variable) => (
                                <Box
                                    className="happy-agent-secret-create__variable"
                                    data-happy-desktop-ui="happy-agent-secret-create-variable"
                                    key={variable.id}
                                >
                                    <TextField
                                        autoComplete="off"
                                        disabled={disabled || variable.stored === true}
                                        error={
                                            props.attempted
                                                ? variableNameError(
                                                      variable.name,
                                                      props.draft.variables,
                                                  )
                                                : undefined
                                        }
                                        fullWidth
                                        label={words.variableName}
                                        onSubmit={props.onSubmit}
                                        onValueChange={(value) =>
                                            props.onVariableNameChange(variable.id, value)
                                        }
                                        // eslint-disable-next-line happy-i18n/no-raw-text -- an example variable name, an identifier in every language.
                                        placeholder="API_TOKEN"
                                        value={variable.name}
                                    />
                                    <SecretValueField
                                        autoComplete="new-password"
                                        disabled={disabled}
                                        error={
                                            props.attempted
                                                ? variableValueError(
                                                      variable,
                                                      props.valuesRequired === true,
                                                  )
                                                : undefined
                                        }
                                        file={variable.file === true}
                                        fullWidth
                                        label={words.value}
                                        {...(variable.hint ? { hint: variable.hint } : {})}
                                        multiline
                                        onValueChange={(value) =>
                                            props.onVariableValueChange(variable.id, value)
                                        }
                                        placeholder={
                                            variable.stored
                                                ? words.keepStored
                                                : variable.file
                                                  ? words.dropFile
                                                  : words.enterValue
                                        }
                                        rows={1}
                                        value={variable.value}
                                    />
                                    <Box className="happy-agent-secret-create__remove">
                                        <Button
                                            aria-label={words.remove({
                                                name: variable.name || words.variableFallback,
                                            })}
                                            disabled={
                                                disabled || props.draft.variables.length === 1
                                            }
                                            icon="trash"
                                            iconOnly
                                            onClick={() => props.onVariableRemove(variable.id)}
                                            size="medium"
                                            variant="ghost"
                                        />
                                    </Box>
                                </Box>
                            ))}
                        </DotEnvDrop>
                    </fieldset>
                    {props.onAvailableToAgentsChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label={words.available}
                                    checked={props.draft.availableToAgents}
                                    disabled={disabled}
                                    id="happy-agent-secret-create-available"
                                    onChange={props.onAvailableToAgentsChange}
                                />
                            }
                            description={words.availableDescription}
                            htmlFor="happy-agent-secret-create-available"
                            label={words.available}
                        />
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

function descriptionError(description: string): string | undefined {
    const errors = t().settingsAccess.secretErrors;
    if (description.trim().length === 0) return t().settingsAccess.secretCreate.descriptionEmpty;
    if (description.length > DESCRIPTION_MAX_LENGTH)
        return errors.charactersMax({ max: String(DESCRIPTION_MAX_LENGTH) });
    return undefined;
}

function variableNameError(
    name: string,
    variables: readonly HappyAgentSecretVariableDraft[],
): string | undefined {
    const errors = t().settingsAccess.secretErrors;
    if (name.length === 0) return errors.variableNameEmpty;
    if (name.length > ENVIRONMENT_NAME_MAX_LENGTH)
        return errors.charactersMax({ max: String(ENVIRONMENT_NAME_MAX_LENGTH) });
    if (!ENVIRONMENT_NAME.test(name)) return errors.variableNameInvalid;
    if (variables.filter((variable) => variable.name === name).length > 1)
        return errors.variableNameDuplicate;
    return undefined;
}

function variableValueError(
    variable: HappyAgentSecretVariableDraft,
    required: boolean,
): string | undefined {
    const errors = t().settingsAccess.secretErrors;
    const value = variable.value;
    if (required && !variable.stored && value.length === 0)
        return t().settingsAccess.secretCreate.valueEmpty;
    if (value.includes("\0")) return t().settingsAccess.secretCreate.valueNull;
    if (value.length > ENVIRONMENT_VALUE_MAX_LENGTH)
        return errors.charactersMax({ max: String(ENVIRONMENT_VALUE_MAX_LENGTH) });
    return undefined;
}
