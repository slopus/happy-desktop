import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import type {
    CloudAccountDialogProvider,
    CloudOnboardingProviderDialogProps,
} from "../../CloudOnboardingProviderDialog";
import { EmptyState } from "../../EmptyState";
import { Spinner } from "../../Spinner";
import {
    HappyAgentAiProviderDialogs,
    type HappyAgentAiProviderDialogsProps,
} from "./HappyAgentAiProviderDialogs";
import {
    HappyAgentAccountAddDialog,
    HappyAgentPluginProviderDialog,
    type HappyAgentPluginProviderDialogProps,
    type HappyAgentAccountAddDialogProps,
} from "./HappyAgentAccountAddDialog";
import {
    HappyAgentCloudAccounts,
    type HappyAgentCloudAccountsProps,
} from "./HappyAgentCloudAccounts";
import {
    HappyAgentCloudResetDialog,
    type HappyAgentCloudResetDialogProps,
} from "./HappyAgentCloudResetDialog";
import {
    HappyAgentProviderAddDialog,
    type HappyAgentProviderAddDialogProps,
} from "./HappyAgentProviderAddDialog";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/**
 * One group of accounts, read inline: the team's pool, the reader's own or a
 * member's. `addTo` says where "Add account" in it keeps a new one, through
 * the page's own add card; without it the group's own `onAccountAdd` adds.
 */
export type HappyAgentAiProviderGroup = HappyAgentCloudAccountsProps & {
    readonly addTo?: "team" | "private";
    /**
     * Drawn even while it holds no account, as a member's own is; without it,
     * a page where every group is empty is one invitation to add an account.
     */
    readonly persistent?: boolean;
};

export interface HappyAgentAiProvidersProps {
    /** Every group of accounts: the team's pool, the reader's own, then members'. */
    readonly groups: readonly HappyAgentAiProviderGroup[];
    /** True until the first answer. */
    readonly loading?: boolean;
    /** Why the list could not be read. */
    readonly error?: string;
    /** Why the last change to a token was refused. */
    readonly saveError?: string;
    /** The add dialog, while it is open. */
    readonly add?: HappyAgentProviderAddDialogProps;
    /**
     * "Add account" as onboarding connects AI, in place of `onAdd`: the
     * provider rows, then the chosen provider's form, `provider`, in one card.
     */
    readonly connect?: Omit<
        HappyAgentAccountAddDialogProps,
        "rows" | "provider" | "onRowsShow" | "onClose"
    > & {
        /** The provider rows, each opening its form to keep a new account where asked. */
        readonly rows: (to?: "team" | "private") => HappyAgentAccountAddDialogProps["rows"];
    };
    /** The chosen provider's form, as onboarding's, while it is open. */
    readonly provider?: CloudOnboardingProviderDialogProps<CloudAccountDialogProvider>;
    readonly plugin?: HappyAgentPluginProviderDialogProps | undefined;
    /** Fixtures pin the add card open; in the app it starts shut. */
    readonly defaultConnectOpen?: boolean;
    /** The one action open over a provider, while it is open. */
    readonly dialogs?: HappyAgentAiProviderDialogsProps;
    /** Using one of an account's resets: the question, then what came of it, while open. */
    readonly reset?: HappyAgentCloudResetDialogProps | undefined;
    /** Opens the add dialog; absent where the reader may add nothing. */
    onAdd?: () => void;
}

/**
 * Settings › Inference on Happy Cloud: the groups of accounts, the team's
 * first, each read in place — a dial per vendor and its accounts — rather
 * than behind a row. What changes a provider or a token opens in a dialog of its own over
 * the page.
 */
export function HappyAgentAiProviders(props: HappyAgentAiProvidersProps) {
    const [connectOpen, setConnectOpen] = useState(props.defaultConnectOpen ?? false);
    // Where the open add card keeps a new account; the server's choice when unsaid.
    const [connectTo, setConnectTo] = useState<"team" | "private" | undefined>(undefined);
    const connectAt = (to: "team" | "private" | undefined) => {
        setConnectTo(to);
        setConnectOpen(true);
    };
    const add = props.connect ? () => connectAt(undefined) : props.onAdd;
    // No account in any group yet: one invitation, rather than a card per empty group.
    const none = props.groups.every(
        (group) => group.sections.length === 0 && group.persistent !== true,
    );
    const words = t().settingsGeneral.aiProviders;
    return (
        <>
            <HappyAgentSettingsSection
                description={words.accountsDescription}
                rows="cards"
                title={words.accounts}
            >
                <Box
                    className="happy-agent-ai-providers"
                    data-happy-desktop-ui="happy-agent-ai-providers"
                >
                    {add && !none ? (
                        <Box className="happy-agent-ai-providers__actions">
                            <Button icon="plus" onClick={add} size="small" variant="secondary">
                                {words.addAccount}
                            </Button>
                        </Box>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title={words.notChanged}>
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title={words.unavailable}>
                            {props.error}
                        </Banner>
                    ) : props.loading ? (
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>{words.reading}</span>
                        </Box>
                    ) : none ? (
                        <EmptyState
                            description={words.emptyDescription}
                            icon="spark"
                            size="inline"
                            title={words.empty}
                            {...(add
                                ? {
                                      action: {
                                          label: words.addAccount,
                                          icon: "plus",
                                          onClick: add,
                                      },
                                  }
                                : {})}
                        />
                    ) : (
                        <div className="happy-agent-ai-providers__groups">
                            {props.groups.map(({ addTo, persistent: _persistent, ...group }) => (
                                <HappyAgentCloudAccounts
                                    key={group.id}
                                    {...group}
                                    {...(addTo && props.connect
                                        ? { onAccountAdd: () => connectAt(addTo) }
                                        : {})}
                                />
                            ))}
                        </div>
                    )}
                </Box>
                {props.add ? <HappyAgentProviderAddDialog {...props.add} /> : null}
                {props.connect && (connectOpen || props.provider) ? (
                    <HappyAgentAccountAddDialog
                        {...props.connect}
                        rows={props.connect.rows(connectTo)}
                        onClose={() => setConnectOpen(false)}
                        onRowsShow={() => setConnectOpen(true)}
                        {...(props.provider ? { provider: props.provider } : {})}
                    />
                ) : null}
                {props.plugin ? (
                    <HappyAgentPluginProviderDialog
                        {...props.plugin}
                        {...(!props.plugin.onRemove
                            ? {
                                  onBack: () => {
                                      props.plugin?.onClose();
                                      setConnectOpen(true);
                                  },
                              }
                            : {})}
                    />
                ) : null}
                {props.reset ? <HappyAgentCloudResetDialog {...props.reset} /> : null}
                {props.dialogs ? <HappyAgentAiProviderDialogs {...props.dialogs} /> : null}
            </HappyAgentSettingsSection>
        </>
    );
}
