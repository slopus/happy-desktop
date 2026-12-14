import { useId } from "react";
import { AssistantMark } from "./AssistantMark";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** The providers Happy Cloud onboarding's AI step offers, in the order it lists them: plans first. */
export type CloudOnboardingProvider = "chatgpt" | "claude" | "xai" | "bedrock" | "custom";

/** One connection, or a verified Happy Agent item the person can choose to import. */
export interface CloudOnboardingProviderAccount {
    readonly id: string;
    readonly label: string;
    readonly detail?: string;
    readonly removal?: {
        readonly kind: "suggestion" | "personal" | "team";
        readonly disabled?: boolean;
        onRemove(): void;
    };
}

/** One provider's row. */
export interface CloudOnboardingProviderRow {
    readonly id: CloudOnboardingProvider;
    readonly accounts: readonly CloudOnboardingProviderAccount[];
    /** Opens the provider's dialog. The row and its "Add another" open the same form. */
    readonly onOpen?: () => void;
    /** What the row says while nothing is connected, in place of the provider's own offer. */
    readonly offer?: string;
}

const ROWS: Readonly<
    Record<CloudOnboardingProvider, { readonly name: string; readonly offer: string }>
> = {
    chatgpt: { name: "ChatGPT", offer: "ChatGPT plan or OpenAI API key" },
    claude: { name: "Claude", offer: "Claude plan or Anthropic API key" },
    xai: { name: "xAI", offer: "xAI API key for Grok" },
    bedrock: { name: "Amazon Bedrock", offer: "AWS credentials" },
    custom: { name: "Custom endpoint", offer: "OpenAI-compatible server" },
};

/** The provider's name, as its row and its dialog say it. */
export function cloudOnboardingProviderName(provider: CloudOnboardingProvider): string {
    return ROWS[provider].name;
}

/** A provider's mark: the vendor's own where there is one, a glyph otherwise. */
export function CloudOnboardingProviderMark(props: {
    readonly provider: CloudOnboardingProvider;
    readonly size: number;
}) {
    switch (props.provider) {
        case "chatgpt":
            return <AssistantMark name="openai" size={props.size} tone="brand" />;
        case "claude":
            return <AssistantMark name="claude" size={props.size} tone="brand" />;
        case "xai":
            return <AssistantMark name="grok" size={props.size} tone="brand" />;
        case "bedrock":
            return <Ionicon name="cloud-outline" size={props.size} />;
        case "custom":
            return <Ionicon name="code-slash-outline" size={props.size} />;
    }
}

function Account(props: {
    readonly account: CloudOnboardingProviderAccount;
    onConfirm?: (id: string) => void;
}) {
    const { label, detail, removal } = props.account;
    const suggestion = removal?.kind === "suggestion";
    const action = suggestion
        ? `Skip importing ${label}`
        : `Remove ${label} from ${removal?.kind === "team" ? "the team" : "Happy Cloud"}`;
    return (
        <div
            className="happy-cloud-provider-account"
            data-happy-desktop-ui="cloud-onboarding-provider-account"
        >
            <span aria-hidden className="happy-cloud-provider-account__branch" />
            <span className="happy-cloud-provider-account__name" title={label}>
                {label}
            </span>
            {detail ? <span className="happy-cloud-provider-account__detail">{detail}</span> : null}
            {removal ? (
                <button
                    type="button"
                    disabled={removal.disabled}
                    className="happy-cloud-provider-account__remove"
                    aria-label={action}
                    title={action}
                    onClick={() => {
                        if (suggestion) removal.onRemove();
                        else props.onConfirm?.(props.account.id);
                    }}
                >
                    <Icon name="close" size={14} />
                </button>
            ) : null}
        </div>
    );
}

/** C-371 — The provider button and its accounts are siblings, so removing an account
 * can never open sign-in. Settings uses the compact provider picker inside a card. */
export function CloudOnboardingProviderRows(props: {
    readonly rows: readonly CloudOnboardingProviderRow[];
    readonly layout?: "cards" | "list";
    onConfirm?: (id: string) => void;
}) {
    const list = props.layout === "list";
    const descriptionPrefix = useId();
    return (
        <div
            className="happy-cloud-provider-rows"
            data-happy-desktop-ui="cloud-onboarding-provider-rows"
            data-layout={list ? "list" : undefined}
        >
            {props.rows.map((row) => {
                const known = ROWS[row.id];
                const count = row.accounts.filter(
                    (account) => account.removal?.kind !== "suggestion",
                ).length;
                const connected = count > 0;
                const descriptionId = `${descriptionPrefix}-${row.id}`;
                const action = connected ? "Add another" : "Connect";
                const line =
                    list && connected
                        ? accountCount(row.accounts.length)
                        : (row.offer ?? known.offer);
                return (
                    <div className="happy-cloud-provider-group" key={row.id}>
                        <button
                            aria-describedby={
                                connected || !row.accounts.length ? descriptionId : undefined
                            }
                            aria-label={
                                connected && !list
                                    ? `Add another ${known.name} account`
                                    : known.name
                            }
                            className="happy-cloud-provider-row"
                            data-connected={connected ? "true" : undefined}
                            data-happy-desktop-ui="cloud-onboarding-provider-row"
                            data-provider={row.id}
                            disabled={!row.onOpen}
                            onClick={row.onOpen}
                            type="button"
                        >
                            <span aria-hidden className="happy-cloud-provider-row__mark">
                                <CloudOnboardingProviderMark provider={row.id} size={24} />
                            </span>
                            <span className="happy-cloud-provider-row__text">
                                <span className="happy-cloud-provider-row__name">{known.name}</span>
                                {list || !row.accounts.length ? (
                                    <span
                                        className="happy-cloud-provider-row__line"
                                        id={descriptionId}
                                        title={line}
                                    >
                                        {line}
                                    </span>
                                ) : connected ? (
                                    <span id={descriptionId} className="happy-visually-hidden">
                                        <span className="happy-cloud-provider-row__line">
                                            {accountCount(count)} connected
                                        </span>
                                    </span>
                                ) : null}
                            </span>
                            {row.onOpen ? (
                                <span
                                    className="happy-cloud-provider-row__action"
                                    data-happy-desktop-ui={
                                        connected
                                            ? "cloud-onboarding-provider-add-another"
                                            : undefined
                                    }
                                >
                                    {connected && !list ? <Icon name="plus" size={14} /> : null}
                                    {list ? null : action}
                                    {connected && !list ? null : (
                                        <Icon name="chevron-right" size={14} />
                                    )}
                                </span>
                            ) : null}
                        </button>
                        {list
                            ? null
                            : row.accounts.map((account) => (
                                  <Account
                                      account={account}
                                      key={account.id}
                                      onConfirm={props.onConfirm}
                                  />
                              ))}
                    </div>
                );
            })}
        </div>
    );
}

function accountCount(count: number): string {
    return count === 1 ? "1 account" : `${String(count)} accounts`;
}

/** Where a finding on this computer stands, and what its row offers. */
export type CloudOnboardingDiscoveredState =
    | { readonly kind: "checking" }
    | { readonly kind: "importing" }
    | { readonly kind: "ready"; readonly busy: boolean; onImport(): void }
    | { readonly kind: "imported" }
    | { readonly kind: "duplicate" }
    | {
          readonly kind: "failed";
          readonly message: string;
          readonly busy: boolean;
          onImport(): void;
      };

/** One credential found on this computer, offered for import on its own. */
export interface CloudOnboardingDiscoveredItem {
    readonly id: string;
    /** The provider row whose mark it wears. */
    readonly provider: CloudOnboardingProvider;
    /** Where it was kept, first: "Codex CLI", "Happy Agent". */
    readonly label: string;
    /** What it is: "ChatGPT subscription (maya@example.com, Plus)". */
    readonly detail: string;
    readonly state: CloudOnboardingDiscoveredState;
}

function DiscoveredEnd(props: { readonly item: CloudOnboardingDiscoveredItem }) {
    const { state, label } = props.item;
    switch (state.kind) {
        case "checking":
            return <span className="happy-cloud-discovered__status">Checking…</span>;
        case "importing":
            return (
                <span className="happy-cloud-discovered__status" role="status">
                    <Spinner label={`Importing ${label}`} size={14} /> Importing…
                </span>
            );
        case "imported":
            return (
                <span className="happy-cloud-discovered__status">
                    <Icon name="check" size={14} /> Imported
                </span>
            );
        case "duplicate":
            return <span className="happy-cloud-discovered__status">Already added</span>;
        case "ready":
        case "failed":
            return (
                <Button
                    aria-label={`Import ${label}`}
                    loading={state.busy}
                    onClick={state.onImport}
                    size="small"
                    variant="secondary"
                >
                    Import
                </Button>
            );
    }
}

/** What the reader presses to have this computer looked at. */
export const CLOUD_ONBOARDING_DISCOVER_LABEL = "Find AI sign-ins on this computer";

/**
 * Under the providers: the button that asks for a look at this computer, then
 * "Discovered on this computer", what the look found, each imported on its own.
 * Nothing is looked at before the press.
 */
export function CloudOnboardingDiscovered(props: {
    readonly searching: boolean;
    /** A look finished and offered nothing to import. */
    readonly empty: boolean;
    readonly items: readonly CloudOnboardingDiscoveredItem[];
    onSearch(): void;
}) {
    if (!props.searching && props.items.length === 0)
        return (
            <div
                className="happy-cloud-discovered happy-cloud-discovered--ask"
                data-happy-desktop-ui="cloud-onboarding-discover"
            >
                {props.empty ? (
                    <p className="happy-cloud-discovered__none" role="status">
                        Nothing to import on this computer.
                    </p>
                ) : null}
                <Button icon="search" onClick={props.onSearch} size="small" variant="ghost">
                    {props.empty ? "Look again" : CLOUD_ONBOARDING_DISCOVER_LABEL}
                </Button>
            </div>
        );
    return (
        <section
            aria-label="Discovered on this computer"
            className="happy-cloud-discovered"
            data-happy-desktop-ui="cloud-onboarding-discovered"
        >
            <h2 className="happy-cloud-discovered__heading">
                Discovered on this computer
                {props.searching ? (
                    <span className="happy-cloud-discovered__searching"> · Looking…</span>
                ) : null}
            </h2>
            {props.items.map((item) => (
                <div className="happy-cloud-discovered__row" key={item.id}>
                    <span aria-hidden className="happy-cloud-provider-row__mark">
                        <CloudOnboardingProviderMark provider={item.provider} size={24} />
                    </span>
                    <span className="happy-cloud-provider-row__text">
                        <span className="happy-cloud-provider-row__name">{item.label}</span>
                        <span className="happy-cloud-provider-row__line" title={item.detail}>
                            {item.detail}
                        </span>
                    </span>
                    <DiscoveredEnd item={item} />
                </div>
            ))}
        </section>
    );
}
