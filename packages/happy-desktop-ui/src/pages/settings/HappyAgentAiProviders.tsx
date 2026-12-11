import { useRef, useState } from "react";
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
    type HappyAgentCloudCarry,
} from "./HappyAgentCloudAccounts";
import {
    HappyAgentCloudGroupCreateDialog,
    type HappyAgentCloudGroupCreateDialogProps,
} from "./HappyAgentCloudGroupCreateDialog";
import {
    HappyAgentProviderAddDialog,
    type HappyAgentProviderAddDialogProps,
} from "./HappyAgentProviderAddDialog";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/**
 * One group of accounts, read inline: the team's pool, a named group or the
 * reader's own. `addTo` says where "Add account" in it keeps a new one, through
 * the page's own add card; without it the group's own `onAccountAdd` adds.
 */
export type HappyAgentAiProviderGroup = Omit<
    HappyAgentCloudAccountsProps,
    "carry" | "onCarry" | "onCarryDrop"
> & {
    readonly addTo?: "team" | "private";
    /**
     * Drawn even while it holds no account, as a named group is; without it,
     * a page where every group is empty is one invitation to add an account.
     */
    readonly persistent?: boolean;
};

/** One Happy Cloud provider's pool as the page's head sums it up. */
export type HappyAgentAiProviderPool = CloudPoolSummaryProps & { readonly id: string };

export interface HappyAgentAiProvidersProps {
    /**
     * Every Happy Cloud pool, whoever's, on a server that keeps them: how
     * worried to be at a glance, at the head of the page.
     */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** Every group of accounts: the team's pool, named groups, then the reader's own. */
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
    readonly provider?: CloudOnboardingProviderDialogProps;
    /** Fixtures pin the add card open; in the app it starts shut. */
    readonly defaultConnectOpen?: boolean;
    /** The one action open over a provider, while it is open. */
    readonly dialogs?: HappyAgentAiProviderDialogsProps;
    /** Naming a new group, while it is open. */
    readonly groupCreate?: HappyAgentCloudGroupCreateDialogProps;
    /** Opens the add dialog; absent where the reader may add nothing. */
    onAdd?: () => void;
    /** Opens naming a new group; absent where the reader may create none. */
    onGroupCreate?: () => void;
    /**
     * Moves an account carried from one group into another, before
     * `beforeId` in its vendor's table there or at its end; absent where no
     * account may be moved between groups.
     */
    onAccountMove?: (
        accountId: string,
        fromGroupId: string,
        toGroupId: string,
        beforeId: string | null,
    ) => void;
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
    // Where the open add card keeps a new account; the server's choice when unsaid.
    const [connectTo, setConnectTo] = useState<"team" | "private" | undefined>(undefined);
    const connectAt = (to: "team" | "private" | undefined) => {
        setConnectTo(to);
        setConnectOpen(true);
    };
    const add = props.connect ? () => connectAt(undefined) : props.onAdd;
    // The account carried between groups, held here so every group can draw where it lands.
    const [carry, setCarry] = useState<HappyAgentCloudCarry | undefined>(undefined);
    const groupsRoot = useRef<HTMLDivElement | null>(null);
    /** The group under the pointer, other than the one carried from, and where in it the account lands. */
    const overAt = (
        accountId: string,
        vendor: string,
        fromGroupId: string,
        point: { readonly x: number; readonly y: number },
    ): HappyAgentCloudCarry["over"] => {
        const nodes = groupsRoot.current?.querySelectorAll<HTMLElement>(
            "[data-happy-agent-cloud-group]",
        );
        const node = [...(nodes ?? [])].find((candidate) => {
            const bounds = candidate.getBoundingClientRect();
            return (
                point.x >= bounds.left &&
                point.x <= bounds.right &&
                point.y >= bounds.top &&
                point.y <= bounds.bottom
            );
        });
        const groupId = node?.dataset["happyAgentCloudGroup"];
        const group = props.groups.find((entry) => entry.id === groupId);
        if (!node || !group?.drop || group.id === fromGroupId) return undefined;
        // The first row of the vendor's table there whose middle is below the pointer.
        const rows = [
            ...node.querySelectorAll<HTMLElement>(
                `[data-happy-agent-cloud-vendor="${CSS.escape(vendor)}"] [data-reordering-list-row]:not([data-exiting])`,
            ),
        ]
            .map((row) => ({ row, bounds: row.getBoundingClientRect() }))
            .sort((a, b) => a.bounds.top - b.bounds.top);
        const before = rows.find(({ bounds }) => point.y < bounds.top + bounds.height / 2);
        return {
            groupId: group.id,
            beforeId: before?.row.dataset["reorderingListKey"] ?? null,
            drop: group.drop(accountId, vendor),
        };
    };
    const carryAt =
        (fromGroupId: string) =>
        (
            accountId: string,
            vendor: string,
            point: { readonly x: number; readonly y: number } | undefined,
        ): void => {
            const over = point ? overAt(accountId, vendor, fromGroupId, point) : undefined;
            setCarry({ accountId, vendor, fromGroupId, ...(over ? { over } : {}) });
        };
    const carryDrop = (accountId: string): void => {
        const over = carry?.accountId === accountId ? carry.over : undefined;
        setCarry(undefined);
        if (carry && over?.drop.allowed)
            props.onAccountMove?.(accountId, carry.fromGroupId, over.groupId, over.beforeId);
    };
    const move = props.onAccountMove;
    const pools = props.pools ?? [];
    // No account in any group yet: one invitation, rather than a card per empty group.
    const none = props.groups.every(
        (group) => group.sections.length === 0 && group.persistent !== true,
    );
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
                description="Who each account serves: the team's pool, named groups, and your own."
                rows="cards"
                title="Accounts"
            >
                <Box
                    className="happy-agent-ai-providers"
                    data-happy-desktop-ui="happy-agent-ai-providers"
                >
                    {(add && !none) || props.onGroupCreate ? (
                        <Box className="happy-agent-ai-providers__actions">
                            {add && !none ? (
                                <Button icon="plus" onClick={add} size="small" variant="secondary">
                                    Add account
                                </Button>
                            ) : null}
                            {props.onGroupCreate ? (
                                <Button
                                    icon="plus"
                                    onClick={props.onGroupCreate}
                                    size="small"
                                    variant="ghost"
                                >
                                    New group
                                </Button>
                            ) : null}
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
                    ) : none ? (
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
                        <div className="happy-agent-ai-providers__groups" ref={groupsRoot}>
                            {props.groups.map(({ addTo, persistent: _persistent, ...group }) => (
                                <HappyAgentCloudAccounts
                                    key={group.id}
                                    {...group}
                                    {...(addTo && props.connect
                                        ? { onAccountAdd: () => connectAt(addTo) }
                                        : {})}
                                    {...(carry ? { carry } : {})}
                                    {...(move
                                        ? { onCarry: carryAt(group.id), onCarryDrop: carryDrop }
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
                {props.dialogs ? <HappyAgentAiProviderDialogs {...props.dialogs} /> : null}
                {props.groupCreate ? (
                    <HappyAgentCloudGroupCreateDialog {...props.groupCreate} />
                ) : null}
            </HappyAgentSettingsSection>
        </>
    );
}
