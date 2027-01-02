import type { SetupActivity } from "../SetupActivity";
import { useState } from "react";
import type { HappyAgentGenUiSource } from "happy-desktop-state";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { ModalOverlay } from "../ModalOverlay";
import {
    HappyAgentClusterSecretCreateDialog,
    HappyAgentClusterSecretEditDialog,
    HappyAgentClusterSecretMoveDialog,
} from "../pages/settings/HappyAgentClusterSecretDialogs";
import {
    happyAgentClusterSecretDraftFromPrefill,
    type HappyAgentClusterSecretCreateInput,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretUpdateInput,
} from "../pages/settings/happyAgentClusterSecretDraft";
import { happyAgentClusterSecretProposalOf } from "../pages/settings/happyAgentClusterSecretChange";
import type { HappyAgentClusterSecretRow } from "../pages/settings/HappyAgentClusterSecretSettings";
import {
    HappyAgentSecretCreateDialog,
    happyAgentSecretDraftImport,
    happyAgentSecretCreateDraftValid,
    happyAgentSecretNameError,
    type HappyAgentSecretCreateDraft,
    type HappyAgentSecretVariableDraft,
} from "../pages/settings/HappyAgentSecretCreateDialog";
import type { GenUiClusterSecretPrefill, GenUiSecretPrefill } from "./genUiRender";
import { t } from "happy-desktop-i18n";

/** Where a `cluster_secret` form is opened and saved, as the application reads it. */
export interface GenUiClusterSecretHost {
    /** Rejects with the reason to show, such as a named secret the reader cannot see. */
    formOpen(
        source: HappyAgentGenUiSource,
        element: string,
        secretId: string | undefined,
    ): Promise<GenUiClusterSecretForm>;
}

/** One opening of a cluster secret form; every save from it is one click. */
export interface GenUiClusterSecretForm {
    readonly ownersOnly?: boolean;
    readonly owners: readonly HappyAgentClusterSecretOwner[];
    /**
     * Set when the agent asked for a temporary secret of its own: what the form
     * creates is that agent's alone, deleted `expiresIn` seconds after saving.
     */
    readonly temporary?: { readonly expiresIn: number };
    /** The secret a change-mode action names; nothing when the action creates one. */
    readonly secret: HappyAgentClusterSecretRow | undefined;
    /** Set when the agent asked only to move `secret` to this owner; nothing else changes. */
    readonly ownerChange?: { readonly owner: HappyAgentClusterSecretOwner };
    /** Markdown the agent wrote for the top of the form: how to get the value. */
    readonly instructions?: string;
    create(input: HappyAgentClusterSecretCreateInput): Promise<void>;
    update(version: string, input: HappyAgentClusterSecretUpdateInput): Promise<void>;
    ownerUpdate(version: string, owner: HappyAgentClusterSecretOwner): Promise<void>;
}

/** Where a Happy Agent `secret` form is opened and saved, as the application reads it. */
export interface GenUiSecretHost {
    formOpen(
        source: HappyAgentGenUiSource,
        element: string,
        secretId: string | undefined,
    ): Promise<GenUiSecretForm>;
}

/** One opening of a Happy Agent secret form; every save from it is one click. */
export interface GenUiSecretForm {
    /** The stored secret the form changes; nothing when it creates one. */
    readonly secret:
        | {
              readonly id: string;
              readonly description: string;
              readonly variables: readonly string[];
          }
        | undefined;
    create(input: {
        readonly id: string;
        readonly description: string;
        readonly environment: ReadonlyMap<string, string>;
    }): Promise<void>;
    /** A value sets a variable, `null` removes it, and a name left out keeps its value. */
    update(input: {
        readonly description: string;
        readonly environment: ReadonlyMap<string, string | null>;
    }): Promise<void>;
}

/** A secret form being shown: what the agent suggested and how opening it went. */
type SecretReport = ReturnType<SetupActivity["secretStarted"]> | undefined;
export type GenUiSecretFormOpen = { readonly report: SecretReport } & (
    | {
          readonly type: "cluster_secret";
          readonly prefill: GenUiClusterSecretPrefill;
          readonly opened: { readonly form: GenUiClusterSecretForm } | { readonly error: string };
          readonly finish: (saved: boolean) => void;
      }
    | {
          readonly type: "secret";
          readonly prefill: GenUiSecretPrefill;
          readonly opened: { readonly form: GenUiSecretForm } | { readonly error: string };
          readonly finish: (saved: boolean) => void;
      }
);

async function save(report: SecretReport, submit: () => Promise<void>) {
    report?.("save_started");
    try {
        await submit();
    } catch (error) {
        report?.("save_failed");
        throw error;
    }
}

/** The form a secret action opened, or why it could not open; its report says which was shown. */
export function GenUiSecretFormView(props: { readonly open: GenUiSecretFormOpen }) {
    const open = props.open;
    const error =
        "error" in open.opened
            ? open.opened.error
            : open.type === "cluster_secret" &&
                "form" in open.opened &&
                open.opened.form.secret === undefined &&
                // An agent's temporary secret is stored the way the reader's own one is.
                (open.opened.form.temporary
                    ? !open.opened.form.owners.includes("me")
                    : open.opened.form.owners.length === 0)
              ? t().conversation.genUiSecretForms.roleCannotAdd
              : undefined;
    const { report } = open;
    return (
        <>
            {/* Reported from a mark drawn with the dialog, on the same decision, role refusals
                included: a form whose card left before it opened was never shown. */}
            <span
                hidden
                ref={(mark) => {
                    if (mark) report?.(error === undefined ? "form_opened" : "open_failed");
                }}
            />
            <SecretFormDialog error={error} open={open} />
        </>
    );
}

/** The dialog itself: the form, or `error` in its place. */
function SecretFormDialog(props: {
    readonly open: GenUiSecretFormOpen;
    readonly error: string | undefined;
}) {
    const { open, error } = props;
    const { finish } = open;
    if (error !== undefined)
        return (
            <ModalOverlay onDismiss={() => finish(false)}>
                <Modal
                    footer={
                        <Button onClick={() => finish(false)}>{t().common.action.close}</Button>
                    }
                    icon="lock"
                    onClose={() => finish(false)}
                    size="small"
                    title={t().conversation.genUiSecretForms.cannotOpen}
                >
                    {error}
                </Modal>
            </ModalOverlay>
        );
    if (open.type === "secret" && "form" in open.opened)
        return (
            <SecretForm
                report={open.report}
                finish={finish}
                form={open.opened.form}
                prefill={open.prefill}
            />
        );
    if (open.type === "cluster_secret" && "form" in open.opened)
        return (
            <ClusterSecretForm
                report={open.report}
                finish={finish}
                form={open.opened.form}
                prefill={open.prefill}
            />
        );
    return null;
}

function ClusterSecretForm(props: {
    readonly prefill: GenUiClusterSecretPrefill;
    readonly form: GenUiClusterSecretForm;
    readonly finish: (saved: boolean) => void;
    readonly report: SecretReport;
}) {
    const { prefill, form, finish } = props;
    const secret = form.secret;
    if (secret && form.ownerChange) {
        const owner = form.ownerChange.owner;
        if (secret.owner === owner)
            return (
                <ModalOverlay onDismiss={() => finish(false)}>
                    <Modal
                        footer={
                            <Button onClick={() => finish(false)}>{t().common.action.close}</Button>
                        }
                        icon="lock"
                        onClose={() => finish(false)}
                        size="small"
                        title={
                            owner === "team"
                                ? t().conversation.genUiSecretForms.alreadyTeam
                                : t().conversation.genUiSecretForms.alreadyPersonal
                        }
                    >
                        {owner === "team"
                            ? t().conversation.genUiSecretForms.alreadyTeamBody({
                                  name: secret.name,
                              })
                            : t().conversation.genUiSecretForms.alreadyPersonalBody({
                                  name: secret.name,
                              })}
                    </Modal>
                </ModalOverlay>
            );
        return (
            <HappyAgentClusterSecretMoveDialog
                intro={t().conversation.genUiSecretForms.ownerChangeIntro}
                name={secret.name}
                {...(secret.type === "oidc" ? { oidc: true } : {})}
                onClose={() => finish(false)}
                onMove={async () => {
                    await save(props.report, () => form.ownerUpdate(secret.version, owner));
                    finish(true);
                }}
                owner={owner}
            />
        );
    }
    if (secret)
        return (
            <HappyAgentClusterSecretEditDialog
                {...(form.instructions === undefined ? {} : { instructions: form.instructions })}
                /* The agent proposes changes over the stored secret: the form shows
                   each before and after, and keeps the value unless the person
                   replaces it or a change moves it somewhere new. */
                proposal={happyAgentClusterSecretProposalOf(secret, prefill)}
                onClose={() => finish(false)}
                onSave={async (version, input) => {
                    await save(props.report, () => form.update(version, input));
                    finish(true);
                }}
                secret={secret}
            />
        );
    const draft = happyAgentClusterSecretDraftFromPrefill(prefill);
    const owner = form.owners.includes(draft.owner) ? draft.owner : (form.owners[0] ?? draft.owner);
    return (
        <HappyAgentClusterSecretCreateDialog
            initialDraft={{ ...draft, owner }}
            onClose={() => finish(false)}
            onSubmit={async (input) => {
                await save(props.report, () => form.create(input));
                finish(true);
            }}
            owners={form.owners}
            {...(form.temporary ? { temporary: form.temporary } : {})}
            {...(form.ownersOnly ? { ownersOnly: true } : {})}
            {...(form.instructions === undefined ? {} : { instructions: form.instructions })}
        />
    );
}

/*
 * The form a Happy Agent `secret` action opens: the agent's name, description
 * and variable names, each value typed here. When the action names a stored
 * secret, its variables are listed with their values kept unless retyped.
 */
function initialDraft(
    prefill: GenUiSecretPrefill,
    secret: GenUiSecretForm["secret"],
): HappyAgentSecretCreateDraft {
    const hints = new Map(
        prefill.variables.flatMap((variable) =>
            variable.description ? [[variable.name, variable.description] as const] : [],
        ),
    );
    const files = new Set(
        prefill.variables.flatMap((variable) => (variable.file ? [variable.name] : [])),
    );
    const stored = secret?.variables ?? [];
    const names = [
        ...stored,
        ...prefill.variables
            .map((variable) => variable.name)
            .filter((name) => !stored.includes(name)),
    ];
    const variables: HappyAgentSecretVariableDraft[] = names.map((name, index) => {
        const hint = hints.get(name);
        return {
            id: index + 1,
            name,
            value: "",
            ...(stored.includes(name) ? { stored: true } : {}),
            ...(hint === undefined ? {} : { hint }),
            ...(files.has(name) ? { file: true } : {}),
        };
    });
    return {
        availableToAgents: false,
        description: prefill.description ?? secret?.description ?? "",
        nextVariableId: variables.length + 2,
        variables: variables.length > 0 ? variables : [{ id: 1, name: "", value: "" }],
    };
}

function SecretForm(props: {
    readonly prefill: GenUiSecretPrefill;
    readonly form: GenUiSecretForm;
    readonly finish: (saved: boolean) => void;
    readonly report: SecretReport;
}) {
    const { form, finish } = props;
    const secret = form.secret;
    const [name, setName] = useState(secret?.id ?? props.prefill.id ?? "");
    const [draft, setDraft] = useState(() => initialDraft(props.prefill, secret));
    const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
    const [attempted, setAttempted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string>();
    const change = (next: HappyAgentSecretCreateDraft) => {
        setDraft(next);
        setError(undefined);
    };
    const variableChange = (id: number, patch: Partial<HappyAgentSecretVariableDraft>) =>
        change({
            ...draft,
            variables: draft.variables.map((variable) =>
                variable.id === id ? { ...variable, ...patch } : variable,
            ),
        });
    const submit = () => {
        if (submitting) return;
        setAttempted(true);
        const nameValid = secret !== undefined || happyAgentSecretNameError(name) === undefined;
        if (!nameValid || !happyAgentSecretCreateDraftValid(draft, true)) return;
        setSubmitting(true);
        setError(undefined);
        const description = draft.description.trim();
        const saving = save(props.report, () =>
            secret
                ? form.update({
                      description,
                      environment: new Map<string, string | null>([
                          ...[...removed].map((gone) => [gone, null] as const),
                          ...draft.variables.flatMap((variable) =>
                              variable.stored && variable.value === ""
                                  ? []
                                  : [[variable.name, variable.value] as const],
                          ),
                      ]),
                  })
                : form.create({
                      id: name,
                      description,
                      environment: new Map(
                          draft.variables.map(
                              (variable) => [variable.name, variable.value] as const,
                          ),
                      ),
                  }),
        );
        void saving.then(
            () => finish(true),
            (reason: unknown) => {
                setSubmitting(false);
                setError(reason instanceof Error ? reason.message : String(reason));
            },
        );
    };
    return (
        <HappyAgentSecretCreateDialog
            attempted={attempted}
            draft={draft}
            {...(error === undefined ? {} : { error })}
            name={{ value: name, locked: secret !== undefined, onChange: setName }}
            onClose={() => finish(false)}
            onDescriptionChange={(description) => change({ ...draft, description })}
            onSubmit={submit}
            onVariableAdd={() =>
                change({
                    ...draft,
                    nextVariableId: draft.nextVariableId + 1,
                    variables: [
                        ...draft.variables,
                        { id: draft.nextVariableId, name: "", value: "" },
                    ],
                })
            }
            onVariablesImport={(variables) => change(happyAgentSecretDraftImport(draft, variables))}
            onVariableNameChange={(id, value) => variableChange(id, { name: value })}
            onVariableRemove={(id) => {
                const gone = draft.variables.find((variable) => variable.id === id);
                if (gone?.stored) setRemoved(new Set([...removed, gone.name]));
                change({
                    ...draft,
                    variables: draft.variables.filter((variable) => variable.id !== id),
                });
            }}
            onVariableValueChange={(id, value) => variableChange(id, { value })}
            submitLabel={
                secret
                    ? t().conversation.genUiSecretForms.save
                    : t().conversation.genUiSecretForms.create
            }
            submitting={submitting}
            title={
                secret
                    ? t().conversation.genUiSecretForms.changeTitle({ id: secret.id })
                    : t().conversation.genUiSecretForms.addTitle
            }
            valuesRequired
        />
    );
}
