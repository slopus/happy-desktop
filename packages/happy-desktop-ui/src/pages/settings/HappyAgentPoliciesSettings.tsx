import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type {
    HappyAgentPolicy,
    HappyAgentPolicyCategory,
    HappyAgentPolicyCategoryInfo,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import {
    HappyAgentPolicyDeleteDialog,
    HappyAgentPolicyDetailsDialog,
    HappyAgentPolicyEditorDialog,
} from "./HappyAgentPolicyDialogs";
import { HappyAgentPolicyMark } from "./HappyAgentPolicyNotices";
import {
    happyAgentPolicyCategoryLabel,
    happyAgentPolicyDraftCreate,
    happyAgentPolicyDraftOf,
    type HappyAgentPolicyDraft,
} from "./happyAgentPolicyDraft";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One policy as the list shows it, with its own words already localized. */
export interface HappyAgentPolicyRow {
    readonly policy: HappyAgentPolicy;
    /** Who changed it last and when, for example "Changed by Ann · 4 Dec". */
    readonly changed: string;
}

/** Which dialog is open; a fixture may open one on first render. */
export type HappyAgentPolicyDialog =
    | { readonly kind: "create"; readonly draft: HappyAgentPolicyDraft }
    | { readonly kind: "details"; readonly policyId: string }
    | {
          readonly kind: "edit";
          readonly policyId: string;
          /** The version the form was opened at, which saving replaces and no other. */
          readonly version: string;
          readonly draft: HappyAgentPolicyDraft;
      }
    | { readonly kind: "delete"; readonly policyId: string };

/** The category the list is filtered to, or every one. */
export type HappyAgentPolicyFilter = HappyAgentPolicyCategory | "all";

export interface HappyAgentPoliciesSettingsProps {
    readonly loading?: boolean;
    readonly error?: string;
    readonly policies: readonly HappyAgentPolicyRow[];
    /**
     * Whether the reader may change some policy, as the server decides. A
     * change it refuses is shown in the server's words.
     */
    readonly canChange: boolean;
    /** Every category a policy may be of, as the server lists them, in its order. */
    readonly categories: readonly HappyAgentPolicyCategoryInfo[];
    readonly initialDialog?: HappyAgentPolicyDialog;
    /** A refusal to show on first render, on one policy or in the dialog that opens. */
    readonly initialRefusal?: { readonly policyId?: string; readonly message: string };
    readonly initialFilter?: HappyAgentPolicyFilter;
    /** Creates one policy; rejects with the server's own words. */
    onPolicyCreate: (draft: HappyAgentPolicyDraft) => Promise<void>;
    /** Replaces one policy at the version it was opened at; rejects with the server's words. */
    onPolicyUpdate: (
        policyId: string,
        version: string,
        draft: HappyAgentPolicyDraft,
    ) => Promise<void>;
    onPolicyEnabledChange: (policyId: string, version: string, enabled: boolean) => Promise<void>;
    onPolicyDelete: (policyId: string, version: string) => Promise<void>;
}

function reasonText(reason: unknown): string {
    return reason instanceof Error ? reason.message : String(reason);
}

/**
 * Settings › Policies on a Happy Cloud server: every policy by its description
 * under its category. What a policy decides is JSON only the server reads; it
 * is shown and written as text. Whoever the server lets change them writes
 * them (`canChange`); everyone else reads them.
 */
export function HappyAgentPoliciesSettings(props: HappyAgentPoliciesSettingsProps) {
    const [chosen, setChosen] = useState<HappyAgentPolicyFilter>(props.initialFilter ?? "all");
    const [dialog, setDialog] = useState(props.initialDialog);
    const [saving, setSaving] = useState(false);
    const [refusal, setRefusal] = useState(props.initialRefusal);
    const opened =
        dialog && dialog.kind !== "create"
            ? props.policies.find((row) => row.policy.id === dialog.policyId)
            : undefined;
    const dialogShow = (next: HappyAgentPolicyDialog | undefined): void => {
        setDialog(next);
        setSaving(false);
        setRefusal(undefined);
    };
    const close = (): void => dialogShow(undefined);
    const save = (): void => {
        if (saving || (dialog?.kind !== "create" && dialog?.kind !== "edit")) return;
        setSaving(true);
        setRefusal(undefined);
        const sent =
            dialog.kind === "edit"
                ? props.onPolicyUpdate(dialog.policyId, dialog.version, dialog.draft)
                : props.onPolicyCreate(dialog.draft);
        void sent.then(close, (reason: unknown) => {
            setSaving(false);
            setRefusal({ message: reasonText(reason) });
        });
    };
    const enabledChange = (policy: HappyAgentPolicy, enabled: boolean): void => {
        setRefusal(undefined);
        void props
            .onPolicyEnabledChange(policy.id, policy.version, enabled)
            .catch((reason: unknown) =>
                setRefusal({ policyId: policy.id, message: reasonText(reason) }),
            );
    };
    // The categories policies are of, in the server's order; one it does not list comes last.
    const order = (category: HappyAgentPolicyCategory): number => {
        const at = props.categories.findIndex((info) => info.category === category);
        return at === -1 ? props.categories.length : at;
    };
    const categories = [...new Set(props.policies.map((row) => row.policy.category))].sort(
        (left, right) => order(left) - order(right),
    );
    // A category whose last policy went is no longer one to filter by.
    const filter = categories.includes(chosen) ? chosen : "all";
    const writable = props.categories.filter((info) => info.example !== null);
    const starting = writable.find((info) => info.category === filter) ?? writable[0];
    const createOpen =
        props.canChange && starting
            ? () => dialogShow({ kind: "create", draft: happyAgentPolicyDraftCreate(starting) })
            : undefined;
    const words = t().settingsAccess.policies;
    if (props.error)
        return (
            <Banner tone="danger" title={words.unavailable}>
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>{words.reading}</span>
            </Box>
        );
    return (
        <>
            {props.policies.length === 0 ? (
                <Box className="happy-agent-policies__empty">
                    <EmptyState
                        description={createOpen ? words.emptyCanChange : words.emptyReadOnly}
                        icon="shield"
                        title={words.empty}
                        {...(createOpen
                            ? {
                                  action: {
                                      label: words.newPolicy,
                                      icon: "plus",
                                      onClick: createOpen,
                                  },
                              }
                            : {})}
                    />
                </Box>
            ) : (
                <>
                    <HappyAgentSettingsSection
                        description={
                            props.canChange ? words.descriptionCanChange : words.descriptionReadOnly
                        }
                        rows="cards"
                    >
                        <Box className="happy-agent-policies__bar">
                            {/* A select rather than segments: the categories do not fit a row. */}
                            <Select
                                aria-label={words.filter}
                                onValueChange={setChosen}
                                options={[
                                    { value: "all", label: words.allCategories },
                                    ...categories.map((category) => ({
                                        value: category,
                                        label: happyAgentPolicyCategoryLabel(
                                            props.categories,
                                            category,
                                        ),
                                    })),
                                ]}
                                size="small"
                                value={filter}
                                width={240}
                            />
                            {createOpen ? (
                                <Button
                                    icon="plus"
                                    onClick={createOpen}
                                    size="small"
                                    variant="secondary"
                                >
                                    {words.newPolicy}
                                </Button>
                            ) : null}
                        </Box>
                    </HappyAgentSettingsSection>
                    {categories
                        .filter((category) => filter === "all" || category === filter)
                        .map((category) => (
                            <HappyAgentSettingsSection
                                key={category}
                                title={happyAgentPolicyCategoryLabel(props.categories, category)}
                            >
                                <Box
                                    className="happy-agent-policies__list"
                                    data-happy-desktop-ui="happy-agent-policies-list"
                                >
                                    {props.policies
                                        .filter((row) => row.policy.category === category)
                                        .map((row) => (
                                            <PolicyRow
                                                canChange={props.canChange}
                                                key={row.policy.id}
                                                onEnabledChange={(enabled) =>
                                                    enabledChange(row.policy, enabled)
                                                }
                                                onOpen={() => {
                                                    // Its refusal, if any, is read whole inside.
                                                    setDialog({
                                                        kind: "details",
                                                        policyId: row.policy.id,
                                                    });
                                                }}
                                                {...(refusal?.policyId === row.policy.id
                                                    ? { refusal: refusal.message }
                                                    : {})}
                                                row={row}
                                            />
                                        ))}
                                </Box>
                            </HappyAgentSettingsSection>
                        ))}
                </>
            )}
            {dialog?.kind === "details" && opened ? (
                <HappyAgentPolicyDetailsDialog
                    categories={props.categories}
                    changed={opened.changed}
                    {...(refusal?.policyId === opened.policy.id ? { error: refusal.message } : {})}
                    onClose={close}
                    {...(props.canChange
                        ? {
                              onDelete: () =>
                                  dialogShow({ kind: "delete", policyId: opened.policy.id }),
                          }
                        : {})}
                    {...(props.canChange && opened.policy.document !== null
                        ? {
                              onEdit: () =>
                                  dialogShow({
                                      kind: "edit",
                                      policyId: opened.policy.id,
                                      version: opened.policy.version,
                                      draft: happyAgentPolicyDraftOf(opened.policy),
                                  }),
                          }
                        : {})}
                    policy={opened.policy}
                />
            ) : null}
            {dialog?.kind === "create" || dialog?.kind === "edit" ? (
                <HappyAgentPolicyEditorDialog
                    categories={props.categories}
                    draft={dialog.draft}
                    {...(refusal && refusal.policyId === undefined
                        ? { error: refusal.message }
                        : {})}
                    {...(dialog.kind === "edit"
                        ? {
                              onBack: () =>
                                  dialogShow({ kind: "details", policyId: dialog.policyId }),
                          }
                        : {})}
                    onClose={close}
                    onDraftChange={(draft) =>
                        setDialog((current) =>
                            current?.kind === "create" || current?.kind === "edit"
                                ? { ...current, draft }
                                : current,
                        )
                    }
                    onSave={save}
                    saving={saving}
                />
            ) : null}
            {dialog?.kind === "delete" && opened ? (
                <HappyAgentPolicyDeleteDialog
                    description={opened.policy.description}
                    onClose={() => dialogShow({ kind: "details", policyId: opened.policy.id })}
                    onDelete={() => props.onPolicyDelete(opened.policy.id, opened.policy.version)}
                />
            ) : null}
        </>
    );
}

function PolicyRow(props: {
    readonly row: HappyAgentPolicyRow;
    readonly canChange: boolean;
    /** Why turning it on or off was refused. */
    readonly refusal?: string;
    onOpen: () => void;
    onEnabledChange: (enabled: boolean) => void;
}) {
    const policy = props.row.policy;
    const words = t().settingsAccess.policies;
    const ignored = policy.ignoredReason !== null;
    const meta = props.refusal ?? policy.ignoredReason ?? props.row.changed;
    return (
        <Box
            className="happy-agent-policies__row"
            data-happy-desktop-ui="happy-agent-policy"
            data-enabled={policy.enabled && !ignored ? "" : undefined}
        >
            <button className="happy-agent-policies__open" onClick={props.onOpen} type="button">
                <span className="happy-agent-policies__text">
                    <span className="happy-agent-policies__description">{policy.description}</span>
                    {meta === "" ? null : (
                        <span
                            className="happy-agent-policies__meta"
                            data-tone={
                                props.refusal !== undefined
                                    ? "error"
                                    : ignored
                                      ? "warning"
                                      : undefined
                            }
                        >
                            {meta}
                        </span>
                    )}
                </span>
                <HappyAgentPolicyMark effect={policy.mode} />
            </button>
            {props.canChange && !ignored ? (
                <Switch
                    aria-label={policy.enabled ? words.turnOff : words.turnOn}
                    checked={policy.enabled}
                    onChange={props.onEnabledChange}
                    size="small"
                />
            ) : (
                <span className="happy-agent-policies__state">
                    {ignored
                        ? words.ignored
                        : policy.enabled
                          ? t().common.state.on
                          : t().common.state.off}
                </span>
            )}
            <Icon name="chevron-right" size={14} />
        </Box>
    );
}
