import type { HappyAgentPluginImage } from "happy-desktop-state";
import { useId } from "react";
import { AssistantMark } from "./AssistantMark";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { PluginMark } from "./pages/plugins/pluginPresentation";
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
export type CloudOnboardingProviderRow = (
    | { readonly id: CloudOnboardingProvider }
    | {
          readonly id: "plugin";
          readonly providerId: string;
          readonly name: string;
          readonly offer: string;
          /** The plugin's picture; the plugin glyph where it has none. */
          readonly image?: HappyAgentPluginImage | null;
      }
) & {
    readonly accounts: readonly CloudOnboardingProviderAccount[];
    /** Opens the provider's dialog. The row and its "Add another" open the same form. */
    readonly onOpen?: () => void;
    /** What the row says while nothing is connected, in place of the provider's own offer. */
    readonly offer?: string;
    /** What a look at this computer found for this provider, each imported on its own. */
    readonly found?: readonly CloudOnboardingDiscoveredItem[];
};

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
    readonly provider: CloudOnboardingProvider | "plugin";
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
        case "plugin":
            return <Ionicon name="sparkles-outline" size={props.size} />;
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
    /** Opens why a finding couldn't be imported. */
    onErrorOpen?: (id: string) => void;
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
                const known = row.id === "plugin" ? row : ROWS[row.id];
                const id = row.id === "plugin" ? row.providerId : row.id;
                const count = row.accounts.filter(
                    (account) => account.removal?.kind !== "suggestion",
                ).length;
                const connected = count > 0;
                const descriptionId = `${descriptionPrefix}-${id}`;
                // Accounts a finding's line shows in its own place, not here twice.
                const carried = new Set(
                    (row.found ?? []).flatMap((item) =>
                        item.state.kind === "connected" ? [item.state.account.id] : [],
                    ),
                );
                const action =
                    row.id === "plugin" ? "Choose models" : connected ? "Add another" : "Connect";
                const line =
                    list && connected
                        ? accountCount(row.accounts.length)
                        : (row.offer ?? known.offer);
                return (
                    <div className="happy-cloud-provider-group" key={id}>
                        <button
                            aria-describedby={descriptionId}
                            aria-label={
                                connected && !list
                                    ? `Add another ${known.name} account`
                                    : known.name
                            }
                            className="happy-cloud-provider-row"
                            data-connected={connected ? "true" : undefined}
                            data-happy-desktop-ui="cloud-onboarding-provider-row"
                            data-provider={id}
                            disabled={!row.onOpen}
                            onClick={row.onOpen}
                            type="button"
                        >
                            <span aria-hidden className="happy-cloud-provider-row__mark">
                                {row.id === "plugin" && row.image ? (
                                    <PluginMark image={row.image} size="badge" />
                                ) : (
                                    <CloudOnboardingProviderMark provider={row.id} size={24} />
                                )}
                            </span>
                            <span className="happy-cloud-provider-row__text">
                                <span className="happy-cloud-provider-row__name">{known.name}</span>
                                {/* Said on every row, connected or not, so a row
                                    is one height whatever hangs under it. */}
                                <span
                                    className="happy-cloud-provider-row__line"
                                    id={descriptionId}
                                    title={line}
                                >
                                    {line}
                                </span>
                                {connected && !list ? (
                                    <span className="happy-visually-hidden">
                                        {accountCount(count)} connected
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
                            : row.accounts
                                  .filter((account) => !carried.has(account.id))
                                  .map((account) => (
                                      <Account
                                          account={account}
                                          key={account.id}
                                          onConfirm={props.onConfirm}
                                      />
                                  ))}
                        {list
                            ? null
                            : row.found?.map((item) => (
                                  <Found
                                      item={item}
                                      key={item.id}
                                      onConfirm={props.onConfirm}
                                      onErrorOpen={props.onErrorOpen}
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
    /**
     * Its credential is one of the row's accounts: that account stands in this
     * line, where the finding was, instead of among the row's other accounts.
     */
    | { readonly kind: "connected"; readonly account: CloudOnboardingProviderAccount }
    /** It can't be imported: its error stands where its Import was, and opens to say why. */
    | { readonly kind: "failed"; readonly message: string };

/** One credential found on this computer, offered for import on its own. */
export interface CloudOnboardingDiscoveredItem {
    readonly id: string;
    /** The provider row whose mark it wears. */
    readonly provider: CloudOnboardingProvider;
    /** What it is, first: "Subscription (maya@example.com, Plus)", or the account's own name. */
    readonly label: string;
    /** Where it was kept: "Codex CLI", "Happy Agent". */
    readonly detail: string;
    readonly state: CloudOnboardingDiscoveredState;
}

function DiscoveredEnd(props: {
    readonly item: CloudOnboardingDiscoveredItem;
    onErrorOpen?: (id: string) => void;
}) {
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
        case "connected":
            return null;
        case "failed":
            return (
                <button
                    aria-haspopup="dialog"
                    aria-label={`Why ${label} couldn’t be imported`}
                    className="happy-cloud-discovered__error"
                    data-happy-desktop-ui="cloud-onboarding-found-error"
                    onClick={() => props.onErrorOpen?.(props.item.id)}
                    title={state.message}
                    type="button"
                >
                    <Icon name="alert" size={14} />
                    Error
                </button>
            );
        case "ready":
            return (
                <Button
                    aria-label={`Import ${label}`}
                    disabled={state.busy}
                    onClick={state.onImport}
                    size="small"
                    variant="secondary"
                >
                    Import
                </Button>
            );
    }
}

/** A finding under its provider: what it is, where it was kept, and its Import or its error. */
function Found(props: {
    readonly item: CloudOnboardingDiscoveredItem;
    onConfirm?: (id: string) => void;
    onErrorOpen?: (id: string) => void;
}) {
    const { label, detail, state } = props.item;
    if (state.kind === "connected")
        return <Account account={state.account} onConfirm={props.onConfirm} />;
    return (
        <div
            className="happy-cloud-provider-account"
            data-found=""
            data-happy-desktop-ui="cloud-onboarding-provider-found"
        >
            <span aria-hidden className="happy-cloud-provider-account__branch" />
            <span className="happy-cloud-provider-account__name" title={label}>
                {label}
            </span>
            <span className="happy-cloud-provider-account__detail" title={detail}>
                {detail}
            </span>
            <DiscoveredEnd item={props.item} onErrorOpen={props.onErrorOpen} />
        </div>
    );
}

/**
 * What a look at this computer found, each with its provider's mark, what it
 * is, where it was kept, and its Import: for a surface that offers the
 * findings before the providers, as the onboarding chat does.
 */
export function CloudOnboardingDiscoveredRows(props: {
    readonly items: readonly CloudOnboardingDiscoveredItem[];
    onErrorOpen?: (id: string) => void;
}) {
    return (
        <div
            className="happy-cloud-discovered-rows"
            data-happy-desktop-ui="cloud-onboarding-discovered-rows"
        >
            {props.items.map((item) => (
                <div className="happy-cloud-discovered-row" key={item.id}>
                    <span aria-hidden className="happy-cloud-provider-row__mark">
                        <CloudOnboardingProviderMark provider={item.provider} size={24} />
                    </span>
                    <span className="happy-cloud-provider-row__text">
                        <span className="happy-cloud-provider-row__name" title={item.label}>
                            {item.label}
                        </span>
                        <span className="happy-cloud-provider-row__line" title={item.detail}>
                            {item.detail}
                        </span>
                    </span>
                    {item.state.kind === "connected" ? (
                        <span className="happy-cloud-discovered__status">
                            <Icon name="check" size={14} /> Connected
                        </span>
                    ) : (
                        <DiscoveredEnd item={item} onErrorOpen={props.onErrorOpen} />
                    )}
                </div>
            ))}
        </div>
    );
}

/**
 * The control above the step's action: asks for a look at this computer, then
 * imports everything the look found. Nothing is looked at before the press.
 */
export type CloudOnboardingDiscover =
    | {
          readonly kind: "ask";
          /** The last look offered nothing to import. */
          readonly none: boolean;
          onSearch(): void;
      }
    | { readonly kind: "searching" }
    | {
          readonly kind: "found";
          /** One finding is importing on its own: the rest wait for it. */
          readonly busy: boolean;
          onImportAll(): void;
      }
    | { readonly kind: "importing" };

/** What the reader presses to have this computer looked at. */
export const CLOUD_ONBOARDING_DISCOVER_LABEL = "Find AI sign-ins on this computer";

/** One width for the control whatever it says, so it holds still as it changes. */
const DISCOVER_WIDTH = 280;

/** Phrasing content only: it sits in the page's line above the action, whose room it always holds. */
export function CloudOnboardingDiscoverControl(props: {
    readonly discover: CloudOnboardingDiscover | undefined;
}) {
    const discover = props.discover;
    return (
        <span className="happy-cloud-discover" data-happy-desktop-ui="cloud-onboarding-discover">
            {discover === undefined ? null : discover.kind === "ask" ? (
                discover.none ? (
                    <>
                        <span className="happy-cloud-discover__none" role="status">
                            Nothing to import on this computer.
                        </span>
                        <Button onClick={discover.onSearch} size="small" variant="ghost">
                            Look again
                        </Button>
                    </>
                ) : (
                    <Button
                        icon="search"
                        onClick={discover.onSearch}
                        variant="secondary"
                        width={DISCOVER_WIDTH}
                    >
                        {CLOUD_ONBOARDING_DISCOVER_LABEL}
                    </Button>
                )
            ) : discover.kind === "searching" ? (
                <Button icon="search" loading variant="secondary" width={DISCOVER_WIDTH}>
                    Looking on this computer…
                </Button>
            ) : discover.kind === "found" ? (
                <Button
                    disabled={discover.busy}
                    icon="download"
                    onClick={discover.onImportAll}
                    variant="secondary"
                    width={DISCOVER_WIDTH}
                >
                    Import all AI sign-ins
                </Button>
            ) : (
                <Button icon="download" loading variant="secondary" width={DISCOVER_WIDTH}>
                    Importing…
                </Button>
            )}
        </span>
    );
}
