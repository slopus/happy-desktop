import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CloudPoolSummary, type CloudPoolSummaryProps } from "../../CloudPoolSummary";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "../../CloudOnboardingProviderDialog";
import type { CloudOnboardingProviderRow } from "../../CloudOnboardingProviderRows";
import { EmptyState } from "../../EmptyState";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import {
    HappyAgentAiProviderDialogs,
    type HappyAgentAiProviderDialogsProps,
} from "./HappyAgentAiProviderDialogs";
import {
    HappyAgentCloudAccounts,
    type HappyAgentCloudAccountsProps,
} from "./HappyAgentCloudAccounts";
import {
    HappyAgentProviderAddDialog,
    type HappyAgentProviderAddDialogProps,
} from "./HappyAgentProviderAddDialog";
import { HappyAgentProviderConnectDialog } from "./HappyAgentProviderConnectDialog";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Whose providers the list shows: the team's, or the reader's own. */
export type HappyAgentAiProvidersScope = "team" | "private";

/** One provider someone added, read inline: its pool and its accounts. */
export type HappyAgentAiProviderBlock = HappyAgentCloudAccountsProps & { readonly id: string };

/** One Happy Cloud provider's pool as the page's head sums it up. */
export type HappyAgentAiProviderPool = CloudPoolSummaryProps & { readonly id: string };

export interface HappyAgentAiProvidersProps {
    readonly scope: HappyAgentAiProvidersScope;
    /**
     * Every Happy Cloud pool, whoever's, on a server that keeps them: how
     * worried to be at a glance, at the head of the page.
     */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** The providers of `scope`, only those someone added. */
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
     * "Add provider" as onboarding connects AI: these rows in a dialog, in
     * place of `onAdd`. A row opens its provider's dialog, `provider`.
     */
    readonly connectRows?: readonly CloudOnboardingProviderRow[];
    /** One provider's dialog, as onboarding's, while it is open. */
    readonly provider?: CloudOnboardingProviderDialogProps;
    /** Fixtures pin the rows' dialog open; in the app it starts shut. */
    readonly defaultConnectOpen?: boolean;
    /** The one action open over a provider, while it is open. */
    readonly dialogs?: HappyAgentAiProviderDialogsProps;
    onScopeChange: (scope: HappyAgentAiProvidersScope) => void;
    /** Opens the add dialog; absent where the reader may add nothing. */
    onAdd?: () => void;
}

const EMPTY_TITLES: Record<HappyAgentAiProvidersScope, string> = {
    team: "No server providers yet",
    private: "No personal providers yet",
};

const EMPTY_DESCRIPTIONS: Record<HappyAgentAiProvidersScope, string> = {
    team: "Add an API key or a subscription for everyone on the server to run on.",
    private: "Add your own API key or subscription to run on your own account.",
};

/**
 * Settings › Inference on Happy Cloud: at its head every pool at a glance,
 * two to a line; then the providers the team or the reader added, the team's
 * first, each read in place — its pool and its accounts — rather than behind
 * a row. What changes a provider or a token opens in a dialog of its own over
 * the page.
 */
export function HappyAgentAiProviders(props: HappyAgentAiProvidersProps) {
    const [connectOpen, setConnectOpen] = useState(props.defaultConnectOpen ?? false);
    const add = props.connectRows ? () => setConnectOpen(true) : props.onAdd;
    const pools = props.pools ?? [];
    return (
        <>
            {pools.length > 0 ? (
                <HappyAgentSettingsSection
                    description="Burn rate — how full each pool is on average over the next 7 days. Near 90% you'll run out."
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
                    <Box className="happy-agent-ai-providers__actions">
                        <SegmentedControl
                            aria-label="Whose providers"
                            onChange={(scope) =>
                                props.onScopeChange(scope === "private" ? "private" : "team")
                            }
                            segments={[
                                { value: "team", label: "Team" },
                                { value: "private", label: "Personal" },
                            ]}
                            size="small"
                            value={props.scope}
                        />
                        {add ? (
                            <Button icon="plus" onClick={add} size="small" variant="secondary">
                                Add provider
                            </Button>
                        ) : null}
                    </Box>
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
                            description={EMPTY_DESCRIPTIONS[props.scope]}
                            icon="spark"
                            size="inline"
                            title={EMPTY_TITLES[props.scope]}
                            {...(add
                                ? {
                                      action: {
                                          label: "Add provider",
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
                {props.connectRows && connectOpen ? (
                    <HappyAgentProviderConnectDialog
                        onClose={() => setConnectOpen(false)}
                        rows={props.connectRows}
                    />
                ) : null}
                {props.provider ? <CloudOnboardingProviderDialog {...props.provider} /> : null}
                {props.dialogs ? <HappyAgentAiProviderDialogs {...props.dialogs} /> : null}
            </HappyAgentSettingsSection>
        </>
    );
}
