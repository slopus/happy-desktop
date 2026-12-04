import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CloudPoolSummary, type CloudPoolSummaryProps } from "../../CloudPoolSummary";
import type { CloudOnboardingProviderDialogProps } from "../../CloudOnboardingProviderDialog";
import { EmptyState } from "../../EmptyState";
import { Spinner } from "../../Spinner";
import {
    HappyAgentAiProviderDialogs,
    type HappyAgentAiProviderDialogsProps,
} from "./HappyAgentAiProviderDialogs";
import {
    HappyAgentAccountAddDialog,
    type HappyAgentAccountAddDialogProps,
} from "./HappyAgentAccountAddDialog";
import {
    HappyAgentCloudAccounts,
    type HappyAgentCloudAccountsProps,
} from "./HappyAgentCloudAccounts";
import {
    HappyAgentProviderAddDialog,
    type HappyAgentProviderAddDialogProps,
} from "./HappyAgentProviderAddDialog";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One provider someone added, read inline: its pool and its accounts. */
export type HappyAgentAiProviderBlock = HappyAgentCloudAccountsProps & { readonly id: string };

/** One Happy Cloud provider's pool as the page's head sums it up. */
export type HappyAgentAiProviderPool = CloudPoolSummaryProps & { readonly id: string };

export interface HappyAgentAiProvidersProps {
    /**
     * Every Happy Cloud pool, whoever's, on a server that keeps them: how
     * worried to be at a glance, at the head of the page.
     */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** Every provider someone added, the team's first, then the reader's own. */
    readonly providers: readonly HappyAgentAiProviderBlock[];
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
    readonly connect?: Omit<HappyAgentAccountAddDialogProps, "provider" | "onRowsShow" | "onClose">;
    /** The chosen provider's form, as onboarding's, while it is open. */
    readonly provider?: CloudOnboardingProviderDialogProps;
    /** Fixtures pin the add card open; in the app it starts shut. */
    readonly defaultConnectOpen?: boolean;
    /** The one action open over a provider, while it is open. */
    readonly dialogs?: HappyAgentAiProviderDialogsProps;
    /** Opens the add dialog; absent where the reader may add nothing. */
    onAdd?: () => void;
}

/**
 * Settings › Inference on Happy Cloud: at its head every pool at a glance,
 * two to a line; then the providers the team or the reader added, the team's
 * first, each read in place — its pool and its accounts — rather than behind
 * a row. What changes a provider or a token opens in a dialog of its own over
 * the page.
 */
export function HappyAgentAiProviders(props: HappyAgentAiProvidersProps) {
    const [connectOpen, setConnectOpen] = useState(props.defaultConnectOpen ?? false);
    const add = props.connect ? () => setConnectOpen(true) : props.onAdd;
    const pools = props.pools ?? [];
    return (
        <>
            {pools.length > 0 ? (
                <HappyAgentSettingsSection
                    description="What each provider has left in its tightest window: the mean of its accounts, as its Average row says."
                    rows="cards"
                    title="Usage"
                >
                    <div
                        className="happy-agent-ai-providers__pools"
                        data-happy-desktop-ui="happy-agent-ai-providers-pools"
                    >
                        {pools.map(({ id, ...pool }) => (
                            <CloudPoolSummary key={id} {...pool} />
                        ))}
                    </div>
                </HappyAgentSettingsSection>
            ) : null}
            <HappyAgentSettingsSection
                description="What your conversations run on, and how much each pool of accounts has left."
                rows="cards"
                title="Providers"
            >
                <Box
                    className="happy-agent-ai-providers"
                    data-happy-desktop-ui="happy-agent-ai-providers"
                >
                    {add && props.providers.length > 0 ? (
                        <Box className="happy-agent-ai-providers__actions">
                            <Button icon="plus" onClick={add} size="small" variant="secondary">
                                Add account
                            </Button>
                        </Box>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title="Not changed">
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title="Providers unavailable">
                            {props.error}
                        </Banner>
                    ) : props.loading ? (
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>Reading the providers…</span>
                        </Box>
                    ) : props.providers.length === 0 ? (
                        <EmptyState
                            description="Add a plan you already pay for, or an API key, for agents to run on."
                            icon="spark"
                            size="inline"
                            title="No accounts yet"
                            {...(add
                                ? {
                                      action: {
                                          label: "Add account",
                                          icon: "plus",
                                          onClick: add,
                                      },
                                  }
                                : {})}
                        />
                    ) : (
                        props.providers.map(({ id, ...provider }) => (
                            <HappyAgentCloudAccounts key={id} {...provider} />
                        ))
                    )}
                </Box>
                {props.add ? <HappyAgentProviderAddDialog {...props.add} /> : null}
                {props.connect && (connectOpen || props.provider) ? (
                    <HappyAgentAccountAddDialog
                        {...props.connect}
                        onClose={() => setConnectOpen(false)}
                        onRowsShow={() => setConnectOpen(true)}
                        {...(props.provider ? { provider: props.provider } : {})}
                    />
                ) : null}
                {props.dialogs ? <HappyAgentAiProviderDialogs {...props.dialogs} /> : null}
            </HappyAgentSettingsSection>
        </>
    );
}
