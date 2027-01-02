import { t } from "happy-desktop-i18n";
import type { HappyAgentPluginImage } from "happy-desktop-state";
import { useId } from "react";
import { AssistantMark } from "./AssistantMark";
import { Button } from "./Button";
import type { CloudOnboardingComputerOs } from "./CloudOnboardingComputer";
import { Icon } from "./Icon";
import { PluginMark } from "./pages/plugins/pluginPresentation";
import { Spinner } from "./Spinner";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** The providers Happy Cloud onboarding's AI step offers, in the order it lists them: plans first. */
export type CloudOnboardingProvider = "chatgpt" | "claude" | "xai" | "bedrock" | "custom";

/** The providers Settings' "Add account" lists: onboarding's, and Google Gemini, which only it offers. */
export type CloudAccountProvider = CloudOnboardingProvider | "gemini";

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
export type CloudOnboardingProviderRow<
    Provider extends CloudAccountProvider = CloudOnboardingProvider,
> = (
    | { readonly id: Provider }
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
    /** Its saved account is being checked right now, as `offer` says: too early to offer Connect. */
    readonly checking?: true;
    /** What a look at this computer found for this provider, each imported on its own. */
    readonly found?: readonly CloudOnboardingDiscoveredItem[];
};

function rows(): Readonly<
    Record<CloudAccountProvider, { readonly name: string; readonly offer: string }>
> {
    const words = t().onboarding.providerRows;
    return {
        chatgpt: { name: "ChatGPT", offer: words.chatGptOffer },
        claude: { name: "Claude", offer: words.claudeOffer },
        xai: { name: "xAI", offer: words.xaiOffer },
        gemini: {
            name: "Google Gemini",
            offer: t().settingsGeneral.providerAdd.vendorApiKey({ vendor: "Gemini" }),
        },
        bedrock: { name: "Amazon Bedrock", offer: words.bedrockOffer },
        custom: { name: words.custom, offer: words.customOffer },
    };
}

/** The provider's name, as its row and its dialog say it. */
export function cloudOnboardingProviderName(provider: CloudAccountProvider): string {
    return rows()[provider].name;
}

/** A provider's mark: the vendor's own where there is one, a glyph otherwise. */
export function CloudOnboardingProviderMark(props: {
    readonly provider: CloudAccountProvider | "plugin";
    readonly size: number;
}) {
    switch (props.provider) {
        case "chatgpt":
            return <AssistantMark name="openai" size={props.size} tone="brand" />;
        case "claude":
            return <AssistantMark name="claude" size={props.size} tone="brand" />;
        case "xai":
            return <AssistantMark name="grok" size={props.size} tone="brand" />;
        case "gemini":
            return <AssistantMark name="gemini" size={props.size} tone="brand" />;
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
    const words = t().onboarding.providerRows;
    const action = suggestion
        ? words.skipImporting({ label })
        : removal?.kind === "team"
          ? words.removeFromTeam({ label })
          : words.removeFromCloud({ label });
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
    readonly rows: readonly CloudOnboardingProviderRow<CloudAccountProvider>[];
    readonly layout?: "cards" | "list";
    onConfirm?: (id: string) => void;
    /** Opens why a finding couldn't be imported. */
    onErrorOpen?: (id: string) => void;
}) {
    const list = props.layout === "list";
    const descriptionPrefix = useId();
    const words = t().onboarding.providerRows;
    const providers = rows();
    return (
        <div
            className="happy-cloud-provider-rows"
            data-happy-desktop-ui="cloud-onboarding-provider-rows"
            data-layout={list ? "list" : undefined}
        >
            {props.rows.map((row) => {
                const known = row.id === "plugin" ? row : providers[row.id];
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
                    row.id === "plugin"
                        ? words.chooseModels
                        : connected
                          ? words.addAnother
                          : t().common.action.connect;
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
                                    ? words.addAnotherNamed({ name: known.name })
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
                                        {words.connectedCount({ count })}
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
    return t().onboarding.providerRows.accounts({ count });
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
    | {
          readonly kind: "failed";
          readonly message: string;
          /** Tries the import again, where it can be. */
          onRetry?(): void;
      };

/** One credential found on this computer, offered for import on its own. */
export interface CloudOnboardingDiscoveredItem {
    readonly id: string;
    /** The provider row whose mark it wears. */
    readonly provider: CloudOnboardingProvider;
    /** What it is, first: "Subscription (maya@example.com, Plus)", or the account's own name. */
    readonly label: string;
    /** Where it was kept: "Codex CLI", "Happy Agent". */
    readonly detail: string;
    /** Importing it signs the app it was kept by out on this computer. */
    readonly signsOut?: true;
    readonly state: CloudOnboardingDiscoveredState;
}

function DiscoveredEnd(props: {
    readonly item: CloudOnboardingDiscoveredItem;
    onErrorOpen?: (id: string) => void;
}) {
    const { state, label } = props.item;
    const words = t().onboarding.providerRows;
    switch (state.kind) {
        case "checking":
            return <span className="happy-cloud-discovered__status">{words.checking}</span>;
        case "importing":
            return (
                <span className="happy-cloud-discovered__status" role="status">
                    <Spinner label={words.importingNamed({ label })} size={14} /> {words.importing}
                </span>
            );
        case "imported":
            return (
                <span className="happy-cloud-discovered__status">
                    <Icon name="check" size={14} /> {words.imported}
                </span>
            );
        case "duplicate":
            return <span className="happy-cloud-discovered__status">{words.alreadyAdded}</span>;
        case "connected":
            return null;
        case "failed":
            return (
                <button
                    aria-haspopup="dialog"
                    aria-label={words.whyFailed({ label })}
                    className="happy-cloud-discovered__error"
                    data-happy-desktop-ui="cloud-onboarding-found-error"
                    onClick={() => props.onErrorOpen?.(props.item.id)}
                    title={state.message}
                    type="button"
                >
                    <Icon name="alert" size={14} />
                    {words.error}
                </button>
            );
        case "ready":
            return (
                <Button
                    aria-label={words.importNamed({ label })}
                    disabled={state.busy}
                    onClick={state.onImport}
                    size="small"
                    variant="secondary"
                >
                    {words.import}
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
 * The control above the step's action: asks for a look at this computer, then
 * imports everything the look found. Nothing is looked at before the press.
 */
export type CloudOnboardingDiscover =
    | {
          readonly kind: "ask";
          /** The last look offered nothing to import. */
          readonly none: boolean;
          /** A previous look failed. The person can start a new one. */
          readonly failed?: true;
          /** It failed because access to this computer was denied, which stays so until it is reset. */
          readonly denied?: true;
          onSearch(): void;
      }
    | {
          /** This computer isn't one of the server's yet: using it, then looking at it. */
          readonly kind: "connect";
          readonly os: CloudOnboardingComputerOs;
          /** Why the last try did not connect it. */
          readonly error?: string;
          onConnect(): void;
      }
    | { readonly kind: "searching"; readonly waiting?: true }
    | { readonly kind: "unavailable"; readonly reason: "scope" | "unavailable" }
    | {
          readonly kind: "found";
          /** One finding is importing on its own: the rest wait for it. */
          readonly busy: boolean;
          onImportAll(): void;
      }
    | { readonly kind: "importing" };

/** One width for the control whatever it says, so it holds still as it changes. */
const DISCOVER_WIDTH = 280;

/** Phrasing content only: it sits in the page's line above the action, whose room it always holds. */
export function CloudOnboardingDiscoverControl(props: {
    readonly discover: CloudOnboardingDiscover | undefined;
}) {
    const discover = props.discover;
    const words = t().onboarding.providerRows;
    return (
        <span className="happy-cloud-discover" data-happy-desktop-ui="cloud-onboarding-discover">
            {discover === undefined || discover.kind === "unavailable" ? null : discover.kind ===
              "ask" ? (
                discover.none ? (
                    <>
                        <span className="happy-cloud-discover__none" role="status">
                            {words.nothingToImport}
                        </span>
                        <Button onClick={discover.onSearch} size="small" variant="ghost">
                            {words.lookAgain}
                        </Button>
                    </>
                ) : (
                    <Button
                        icon="search"
                        onClick={discover.onSearch}
                        variant="secondary"
                        width={DISCOVER_WIDTH}
                    >
                        {words.discover}
                    </Button>
                )
            ) : discover.kind === "connect" ? (
                <Button
                    icon="search"
                    onClick={discover.onConnect}
                    variant="secondary"
                    width={DISCOVER_WIDTH}
                >
                    {t().onboarding.computer.use({ os: discover.os })}
                </Button>
            ) : discover.kind === "searching" ? (
                <Button icon="search" loading variant="secondary" width={DISCOVER_WIDTH}>
                    {words.looking}
                </Button>
            ) : discover.kind === "found" ? (
                <Button
                    disabled={discover.busy}
                    icon="download"
                    onClick={discover.onImportAll}
                    variant="secondary"
                    width={DISCOVER_WIDTH}
                >
                    {words.importAll}
                </Button>
            ) : (
                <Button icon="download" loading variant="secondary" width={DISCOVER_WIDTH}>
                    {words.importing}
                </Button>
            )}
        </span>
    );
}
