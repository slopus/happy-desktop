import { useState, type ReactNode } from "react";
import {
    HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS,
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    happyAgentCloudColumns,
    type HappyAgentAiProviderAction,
    type HappyAgentAiProviderGroup,
    type HappyAgentCloudSection,
    type HappyAgentAiProviderCredentialRow,
    type HappyAgentCloudAccount,
    type HappyAgentCloudWindowId,
    type IconTileProps,
    type MenuItem,
    type HappyAgentPluginProviderDialogProps,
    type HappyAgentProviderAddDestination,
    type HappyAgentProviderAddDialogProps,
    type HappyAgentProviderAddFlow,
    type HappyAgentProviderAddFormProps,
    type HappyAgentProviderAuth,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

const ANTHROPIC = HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS.anthropic;

/** The component plan this page documents. */
export const componentNumber = "P-050";

/** The window Happy opens at, and its smallest. */
const WINDOWS = [
    { width: 1280, height: 792 },
    { width: 760, height: 670 },
] as const;

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

/** Sunday 29 November 2026, 9:40 AM in Los Angeles. */
const NOW = Date.UTC(2026, 10, 29, 17, 40);
const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;

/** A token of the fixture: what its dialogs name, and how it stands. */
type CredentialFixture = HappyAgentAiProviderCredentialRow & {
    readonly plan: string;
    readonly enabled: boolean;
    readonly state: HappyAgentCloudAccount["state"];
    readonly coolingUntil?: number;
    readonly canRecheck?: boolean;
    /** It signs in, so it can sign in again. */
    readonly reauth?: boolean;
};

/** A provider of the fixture: its name and mark, whose it is, and its tokens. */
interface AiProviderFixture {
    readonly row: { readonly id: string; readonly name: string; readonly tile: IconTileProps };
    readonly scope: "team" | "private";
    readonly named: boolean;
    readonly credentials: readonly CredentialFixture[];
}

const aiProviderFixtures: readonly AiProviderFixture[] = [
    {
        row: {
            id: "anthropic",
            name: "Anthropic",
            tile: { mark: "claude", tone: "orange" },
        },
        scope: "team",
        named: false,
        credentials: [
            {
                id: "c1",
                label: "Anthropic API key",
                plan: "API key",
                meta: "Anthropic · API key",
                enabled: true,
                state: "cooling",
                canRecheck: true,
                coolingUntil: Date.UTC(2026, 10, 29, 23, 40),
                replaceWith: "key",
                connection: { vendor: ANTHROPIC, auth: "default", headerNames: [] },
            },
            {
                id: "c2",
                label: "Backup key",
                plan: "API key",
                meta: "Anthropic · API key",
                enabled: true,
                state: "cooling",
                coolingUntil: Date.UTC(2026, 10, 29, 23, 40),
                replaceWith: "key",
                connection: {
                    vendor: ANTHROPIC,
                    url: "https://llm-gateway.acme.dev/anthropic",
                    auth: "bearer",
                    headerNames: ["x-acme-team"],
                },
            },
        ],
    },
    {
        row: {
            id: "codex",
            name: "ChatGPT",
            tile: { mark: "openai", tone: "green" },
        },
        scope: "team",
        named: false,
        credentials: [
            {
                id: "c3",
                label: "Team Pro",
                plan: "Pro",
                meta: "ChatGPT · Subscription",
                enabled: true,
                state: "ready",
                reauth: true,
            },
        ],
    },
    {
        row: {
            id: "p-research",
            name: "Research",
            tile: { mark: "openai", tone: "green" },
        },
        scope: "team",
        named: true,
        credentials: [
            {
                id: "c4",
                label: "Research key",
                plan: "API key",
                meta: "OpenAI · API key",
                enabled: true,
                state: "invalid",
                replaceWith: "key",
                connection: {
                    vendor: HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS.openai,
                    auth: "default",
                    headerNames: [],
                    supportsImages: false,
                },
            },
            {
                id: "c7",
                label: "Gateway key",
                plan: "API key",
                meta: "OpenAI · API key",
                enabled: true,
                state: "ready",
                replaceWith: "key",
                connection: {
                    vendor: HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS.openai,
                    url: "https://llm-gateway.acme.dev/openai/v1",
                    auth: "default",
                    headerNames: [],
                    supportsImages: true,
                },
            },
        ],
    },
    {
        row: {
            id: "private",
            name: "My account",
            tile: { ionicon: "person-outline", tone: "blue" },
        },
        scope: "private",
        named: false,
        credentials: [
            {
                id: "c5",
                label: "Claude Max",
                plan: "Setup token",
                meta: "Claude · Setup token",
                enabled: true,
                state: "ready",
                replaceWith: "token",
            },
            {
                id: "c6",
                label: "Grok API key",
                plan: "API key",
                meta: "Grok · API key",
                enabled: false,
                state: "disabled",
                replaceWith: "key",
                connection: {
                    vendor: HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS.grok,
                    auth: "default",
                    headerNames: [],
                },
            },
        ],
    },
];

/** Where each fixture flow lands for the team when nothing else is picked. */
function teamDefaultOf(flow: HappyAgentProviderAddFlow): { id: string; name: string } {
    if (flow.kind === "apiKey")
        return {
            id: flow.vendor,
            name: {
                openai: "OpenAI",
                anthropic: "Anthropic",
                grok: "Grok",
                bedrock: "Amazon Bedrock",
            }[flow.vendor],
        };
    if (flow.kind === "chatgpt") return { id: "codex", name: "ChatGPT" };
    return { id: "claude-code", name: "Claude" };
}

/** What this fixture server offers: no Claude sign-in, as Happy Cloud today. */
const FLOWS: readonly HappyAgentProviderAddFlow[] = [
    { kind: "chatgpt" },
    { kind: "apiKey", vendor: "openai" },
    { kind: "claude", setupToken: true },
    { kind: "apiKey", vendor: "anthropic" },
    { kind: "apiKey", vendor: "grok" },
    { kind: "apiKey", vendor: "bedrock" },
];

/** The flows a provider's sheet offers: a team vendor's own takes only that vendor's. */
function flowsOf(fixture: AiProviderFixture): readonly HappyAgentProviderAddFlow[] {
    if (fixture.named || fixture.scope === "private")
        return FLOWS.filter((flow) => !(flow.kind === "apiKey" && flow.vendor === "bedrock"));
    return FLOWS.filter((flow) => teamDefaultOf(flow).id === fixture.row.id);
}

function labelPlaceholderOf(flow: HappyAgentProviderAddFlow): string | undefined {
    if (flow.kind === "apiKey") return `${teamDefaultOf(flow).name} API key`;
    if (flow.kind === "claude" && flow.setupToken) return "Claude (setup token)";
    return undefined;
}

/** A token form a specimen opens on. */
type AiProvidersForm = Pick<
    HappyAgentProviderAddFormProps,
    "flow" | "phase" | "signIn" | "error" | "planBrowser"
> & {
    readonly label?: string;
    readonly endpoint?: string;
    readonly auth?: HappyAgentProviderAuth;
    readonly supportsImages?: boolean;
};

/** The add dialog a specimen opens on. */
type AiProvidersAdd = AiProvidersForm &
    Pick<HappyAgentProviderAddDialogProps, "done"> & {
        readonly destination?: HappyAgentProviderAddDestination;
    };

/** What a specimen has open over a provider: one action, or its add form. */
interface AiProvidersDetail {
    readonly id: string;
    readonly action?: HappyAgentAiProviderAction;
    readonly add?: AiProvidersForm & { readonly credentialId?: string };
}

/** What a specimen opens in place: one provider's account. */
interface AiProvidersOpen {
    readonly id: string;
    readonly accountId: string;
}

/** A token's actions, in the menu of its open detail: only those it has. */
function accountMenuOf(credential: CredentialFixture): readonly MenuItem[] {
    return [
        { kind: "item", id: "rename", label: "Rename", icon: "edit" },
        ...(credential.replaceWith
            ? [
                  {
                      kind: "item" as const,
                      id: "replace",
                      label: credential.replaceWith === "key" ? "Replace key" : "Replace token",
                      icon: "lock" as const,
                  },
              ]
            : []),
        ...(credential.connection
            ? [
                  {
                      kind: "item" as const,
                      id: "connection",
                      label: "Connection",
                      icon: "globe" as const,
                  },
              ]
            : []),
        ...(credential.reauth
            ? [
                  {
                      kind: "item" as const,
                      id: "reauth",
                      label: "Sign in again",
                      icon: "repeat" as const,
                  },
              ]
            : []),
        { kind: "separator" },
        { kind: "item", id: "remove", label: "Remove", icon: "trash", danger: true },
    ];
}

/** A token read in place with no usage behind it: its name, its plan and how it stands. */
function accountOf(credential: CredentialFixture): HappyAgentCloudAccount {
    return {
        id: credential.id,
        label: credential.label,
        ...(credential.plan === "API key" || credential.plan === "Setup token"
            ? {}
            : { plan: credential.plan }),
        auth:
            credential.plan === "API key"
                ? "apiKey"
                : credential.plan === "Setup token"
                  ? "setupToken"
                  : "signIn",
        state: credential.state,
        ...(credential.canRecheck ? { canRecheck: true } : {}),
        enabled: credential.enabled,
        ...(credential.coolingUntil === undefined ? {} : { coolingUntil: credential.coolingUntil }),
        metered: false,
        utilization: null,
        windows: [],
    };
}

/** The token form's props over a specimen's local state. */
function formProps(
    form: AiProvidersForm,
    flows: readonly HappyAgentProviderAddFlow[],
    set: (form: AiProvidersForm) => void,
): HappyAgentProviderAddFormProps {
    const labelPlaceholder = labelPlaceholderOf(form.flow);
    return {
        ...form,
        flows,
        label: form.label ?? "",
        ...(labelPlaceholder === undefined ? {} : { labelPlaceholder }),
        teamRoutingEditable: true,
        endpoints: true,
        endpoint: form.endpoint ?? "",
        auth: form.auth ?? "default",
        endpointImages: true,
        supportsImages: form.supportsImages ?? false,
        onEndpointChange: (endpoint) => set({ ...form, endpoint }),
        onAuthChange: (auth) => set({ ...form, auth }),
        onSupportsImagesChange: (supportsImages) => set({ ...form, supportsImages }),
        onFlowSelect: (flow) => set({ flow, phase: "idle" }),
        onLabelChange: (label) => set({ ...form, label }),
        onApiKeySubmit: noop,
        onCustomProviderOffer: noop,
        onAwsKeysSubmit: noop,
        onSetupTokenSubmit: noop,
        onSignInStart: () =>
            set({
                ...form,
                phase: "waiting",
                signIn: {
                    url: "https://auth.openai.com/codex/device",
                    userCode: "ABCD-1234",
                    acceptsCode: false,
                },
            }),
        onSignInCodeSubmit: noop,
        ...(form.planBrowser ? { onSignInCodeInstead: noop, onSignInAddressSubmit: noop } : {}),
    };
}

const FIRST_FLOW: HappyAgentProviderAddFlow = { kind: "chatgpt" };

/** AI providers wired to local state, so the list, menus and dialogs answer. */
function AiProvidersSpecimen(props: {
    readonly empty?: boolean;
    readonly add?: AiProvidersAdd;
    readonly detail?: AiProvidersDetail;
    readonly busy?: boolean;
    readonly open?: AiProvidersOpen;
    readonly plugin?: HappyAgentPluginProviderDialogProps;
}) {
    const [add, addSet] = useState(props.add);
    const [to, toSet] = useState<"private" | "team">("team");
    const [detail, detailSet] = useState(props.detail);
    const fixtures = props.empty ? [] : aiProviderFixtures;
    const teamOnly = add?.flow.kind === "apiKey" && add.flow.vendor === "bedrock";
    const scopeOfAdd = teamOnly ? "team" : to;
    const destinations = add
        ? [
              scopeOfAdd === "team"
                  ? teamDefaultOf(add.flow)
                  : { id: "private", name: "My account" },
              ...(teamOnly
                  ? []
                  : fixtures
                        .filter((fixture) => fixture.named && fixture.scope === scopeOfAdd)
                        .map((fixture) => ({ id: fixture.row.id, name: fixture.row.name }))),
          ]
        : [];
    const destination: HappyAgentProviderAddDestination = add?.destination ?? {
        kind: "existing",
        id: destinations[0]?.id ?? "private",
    };
    const open = detail ? fixtures.find((fixture) => fixture.row.id === detail.id) : undefined;
    const sheetAdd = detail?.add;
    const actionSet = (action: HappyAgentAiProviderAction | undefined) =>
        detail && detailSet({ id: detail.id, ...(action ? { action } : {}) });
    // Each provider as a group of its own, with one table.
    const blockOf = (fixture: AiProviderFixture): HappyAgentAiProviderGroup => {
        const id = fixture.row.id;
        const tokens = fixture.credentials.length;
        return {
            id,
            name: fixture.row.name,
            tile: fixture.row.tile,
            meta: `${fixture.scope === "team" ? "Team" : "Personal"} · ${String(tokens)} ${tokens === 1 ? "token" : "tokens"}`,
            now: NOW,
            zone: ZONE,
            onAccountAdd: () =>
                detailSet({ id, add: { flow: flowsOf(fixture)[0]!, phase: "idle" } }),
            sections: [
                sectionOf(fixture),
                ...(fixture.scope === "private"
                    ? [
                          {
                              id: "endpoint:river",
                              name: "River",
                              tile: { icon: "globe" as const, tone: "blue" as const },
                              accounts: [],
                              columns: [],
                              pool: null,
                              endpoint: {
                                  description: "OpenAI-compatible · 2 models",
                                  onOpen: () => {},
                              },
                          },
                      ]
                    : []),
            ],
        };
    };
    const sectionOf = (fixture: AiProviderFixture): HappyAgentCloudSection => {
        const id = fixture.row.id;
        return {
            id,
            name: fixture.row.name,
            tile: fixture.row.tile,
            pool: null,
            // A Claude setup token's windows, a ChatGPT plan's; an API key has none.
            columns: happyAgentCloudColumns(
                fixture.credentials.flatMap((credential): HappyAgentCloudWindowId[] =>
                    credential.plan === "Setup token"
                        ? ["weekly", "fableWeekly", "fiveHour"]
                        : credential.plan === "Pro"
                          ? ["weekly", "fiveHour"]
                          : [],
                ),
            ),
            accounts: fixture.credentials.map(accountOf),
            accountMenu: (accountId) => {
                const credential = fixture.credentials.find((each) => each.id === accountId);
                return credential ? accountMenuOf(credential) : [];
            },
            onAccountRecheck: (credentialId) =>
                detailSet({ id, action: { kind: "recheck", credentialId } }),
            onAccountMenuSelect: (credentialId, item) => {
                if (item === "rename") detailSet({ id, action: { kind: "label", credentialId } });
                if (item === "replace") detailSet({ id, action: { kind: "secret", credentialId } });
                if (item === "connection")
                    detailSet({ id, action: { kind: "connection", credentialId } });
                if (item === "remove") detailSet({ id, action: { kind: "remove", credentialId } });
                if (item === "reauth")
                    detailSet({
                        id,
                        add: {
                            flow: { kind: "chatgpt" },
                            phase: "waiting",
                            credentialId,
                            signIn: {
                                url: "https://auth.openai.com/codex/device",
                                userCode: "ABCD-1234",
                                acceptsCode: false,
                            },
                        },
                    });
            },
            onAccountEnabledChange: noop,
        };
    };
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
                transform: "translateZ(0)",
            }}
        >
            <HappyAgentSettingsShell
                activeCategoryId="providers"
                categories={categories}
                description="The models agents run on, and the accounts behind them"
                onCategorySelect={noop}
                onClose={noop}
                title="Inference"
            >
                <HappyAgentAiProviders
                    {...(props.plugin ? { plugin: props.plugin } : {})}
                    groups={[...fixtures]
                        .sort((a, b) => (a.scope === "team" ? 0 : 1) - (b.scope === "team" ? 0 : 1))
                        .map(blockOf)}
                    {...(add
                        ? {
                              add: {
                                  ...formProps(add, FLOWS, (form) =>
                                      addSet({
                                          ...form,
                                          ...(add.destination
                                              ? { destination: add.destination }
                                              : {}),
                                      }),
                                  ),
                                  ...(add.done === undefined ? {} : { done: add.done }),
                                  to: scopeOfAdd,
                                  scopeChoice: !teamOnly,
                                  destinations,
                                  destination,
                                  newAllowed: !teamOnly,
                                  teamOnly,
                                  onClose: () => addSet(undefined),
                                  onScopeChange: toSet,
                                  onDestinationSelect: (id) =>
                                      addSet({ ...add, destination: { kind: "existing", id } }),
                                  onDestinationNewSelect: () =>
                                      addSet({ ...add, destination: { kind: "new", name: "" } }),
                                  onDestinationNameChange: (name) =>
                                      addSet({ ...add, destination: { kind: "new", name } }),
                                  onCustomProviderCreate: () => addSet(undefined),
                              },
                          }
                        : {})}
                    {...(detail && open
                        ? {
                              dialogs: {
                                  name: open.row.name,
                                  credentials: open.credentials,
                                  busy: props.busy === true,
                                  ...(detail.action ? { action: detail.action } : {}),
                                  ...(sheetAdd
                                      ? {
                                            add: {
                                                ...(sheetAdd.credentialId === undefined
                                                    ? {}
                                                    : { credentialId: sheetAdd.credentialId }),
                                                form: formProps(sheetAdd, flowsOf(open), (form) =>
                                                    detailSet({
                                                        id: detail.id,
                                                        add: { ...sheetAdd, ...form },
                                                    }),
                                                ),
                                                onClose: () => detailSet(undefined),
                                            },
                                        }
                                      : {}),
                                  onActionCancel: () => actionSet(undefined),
                                  onCredentialLabelSave: () => actionSet(undefined),
                                  onCredentialSecretSave: () => actionSet(undefined),
                                  onCredentialConnectionSave: () => actionSet(undefined),
                                  onCredentialRecheck: () =>
                                      actionSet({
                                          kind: "recheck",
                                          credentialId: "c1",
                                          result: { ok: true, message: "The key is ready to use." },
                                      }),
                                  onCredentialRemove: () => actionSet(undefined),
                              },
                          }
                        : {})}
                    onAdd={() => addSet({ flow: FIRST_FLOW, phase: "idle" })}
                />
            </HappyAgentSettingsShell>
        </div>
    );
}

/** A plugin's models on a server that has not paid yet. */
function PluginTrialSpecimen() {
    const [modelIds, modelIdsSet] = useState<readonly string[]>(["deepseek", "neon"]);
    return (
        <AiProvidersSpecimen
            plugin={{
                modelIds,
                models: [
                    { id: "astra", name: "GPT-6.3 Astra", locked: true },
                    { id: "sol", name: "GPT-6.2 Sol", locked: true },
                    { id: "deepseek", name: "DeepSeek V4.1 Flash" },
                    { id: "neon", name: "Gemini 4 Neon" },
                ],
                name: "Happy Inference",
                pluginName: "Happy Inference",
                saving: false,
                onClose: noop,
                onModelChange: (id, selected) =>
                    modelIdsSet(
                        selected ? [...modelIds, id] : modelIds.filter((entry) => entry !== id),
                    ),
                onRemove: noop,
                onSave: noop,
            }}
        />
    );
}

/** One screen of the flow, at each window size. */
function Screens(props: {
    readonly step: string;
    readonly label: string;
    readonly detail: string;
    readonly children: () => ReactNode;
}) {
    return (
        <>
            {WINDOWS.map((window) => (
                <FullScreenSpecimen
                    detail={props.detail}
                    key={window.width}
                    label={props.label}
                    number={`${props.step.slice(0, 2)}·${String(window.width)}`}
                    screen={`${props.step}-${String(window.width)}x${String(window.height)}`}
                    window={window}
                >
                    {props.children()}
                </FullScreenSpecimen>
            ))}
        </>
    );
}

/**
 * Settings › Inference on Happy Cloud, in the order a person meets it: the
 * team's providers read in place, their own, nothing added yet, one token
 * opened with each of its actions, then the add page.
 */
export function CloudProvidersFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud's AI providers: what the team or the reader added, each provider read in place with its tokens; a token opens under its row with one menu of actions, each action opens a dialog of its own over the page, and adding is one page in a dialog."
            title="Cloud AI providers"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Only what the team added, with each vendor's mark and how many tokens it holds; Team is shown first"
                label="Team providers"
                step="01-list"
            >
                {() => <AiProvidersSpecimen />}
            </Screens>
            <Screens
                detail="Nothing added yet: no catalog of switched-off defaults, only a way to add one"
                label="No providers"
                step="03-empty"
            >
                {() => <AiProvidersSpecimen empty />}
            </Screens>
            <Screens
                detail="One token opened in place: its switch and one menu with its actions"
                label="A token opened"
                step="04-provider"
            >
                {() => <AiProvidersSpecimen open={{ id: "anthropic", accountId: "c2" }} />}
            </Screens>
            <Screens
                detail="One billable test request, pending"
                label="Checking a cooling key"
                step="04-checking-key"
            >
                {() => (
                    <AiProvidersSpecimen
                        busy
                        detail={{
                            id: "anthropic",
                            action: { kind: "recheck", credentialId: "c1" },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="A failed check leaves the key resting"
                label="Key still unavailable"
                step="04-check-failed"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{
                            id: "anthropic",
                            action: {
                                kind: "recheck",
                                credentialId: "c1",
                                result: {
                                    ok: false,
                                    message: "The credit balance is still too low.",
                                },
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="Rename opens a dialog of its own over the page"
                label="Rename a token"
                step="05-rename-token"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{ id: "anthropic", action: { kind: "label", credentialId: "c2" } }}
                    />
                )}
            </Screens>
            <Screens
                detail="Replace key: a dialog over the page with the new key and its button"
                label="Replace a key"
                step="06-replace-key"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{ id: "anthropic", action: { kind: "secret", credentialId: "c1" } }}
                    />
                )}
            </Screens>
            <Screens
                detail="Remove asks once, in a confirmation dialog"
                label="Remove a token"
                step="07-remove-token"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{ id: "anthropic", action: { kind: "remove", credentialId: "c2" } }}
                    />
                )}
            </Screens>
            <Screens
                detail="Sign in again runs a ChatGPT sign-in for that token, in a dialog over the page"
                label="Sign in again"
                step="08-reauth"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{
                            id: "codex",
                            add: {
                                flow: { kind: "chatgpt" },
                                phase: "waiting",
                                credentialId: "c3",
                                signIn: {
                                    url: "https://auth.openai.com/codex/device",
                                    userCode: "ABCD-1234",
                                    acceptsCode: false,
                                },
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="Add account opens the form in a dialog: it goes to this provider, so only the way, the key and its name"
                label="Add a token here"
                step="09-add-token"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{
                            id: "p-research",
                            add: { flow: { kind: "apiKey", vendor: "openai" }, phase: "idle" },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="Adding is one page: the vendor, how to connect, whose, which provider, the name, then the key or the sign-in"
                label="Add a provider"
                step="11-add"
            >
                {() => <AiProvidersSpecimen add={{ flow: { kind: "chatgpt" }, phase: "idle" }} />}
            </Screens>
            <Screens
                detail="An Anthropic key kept in a new provider by name"
                label="Add: to a new provider"
                step="12-add-new-provider"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "apiKey", vendor: "anthropic" },
                            phase: "idle",
                            label: "Prod key",
                            destination: { kind: "new", name: "Evals" },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="The vendor refused the key: the page stays as it was, with why"
                label="Add: refused"
                step="13-add-error"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "apiKey", vendor: "anthropic" },
                            phase: "idle",
                            error: {
                                title: "Couldn't add the key",
                                message: "The vendor rejected the credential.",
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="An Amazon Bedrock key: only the team's Bedrock provider takes it, with the region every team Bedrock key routes to"
                label="Add: Bedrock"
                step="14-add-bedrock"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{ flow: { kind: "apiKey", vendor: "bedrock" }, phase: "idle" }}
                    />
                )}
            </Screens>
            <Screens
                detail="ChatGPT's device sign-in, waiting for the code to be entered at OpenAI"
                label="Add: ChatGPT sign-in"
                step="15-add-chatgpt"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "chatgpt" },
                            phase: "waiting",
                            signIn: {
                                url: "https://auth.openai.com/codex/device",
                                userCode: "ABCD-1234",
                                acceptsCode: false,
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="ChatGPT's browser sign-in before it starts: no device code to turn on"
                label="Add: ChatGPT in the browser, before signing in"
                step="15a-add-chatgpt-browser-idle"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{ flow: { kind: "chatgpt" }, phase: "idle", planBrowser: true }}
                    />
                )}
            </Screens>
            <Screens
                detail="ChatGPT's browser sign-in after the server refused a pasted address: it still waits"
                label="Add: ChatGPT in the browser, address refused"
                step="15c-add-chatgpt-browser-refused"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "chatgpt" },
                            phase: "waiting",
                            planBrowser: true,
                            signIn: {
                                method: "browser",
                                url: "https://auth.openai.com/oauth/authorize",
                                acceptsCode: false,
                            },
                            error: {
                                title: "Sign-in failed",
                                message:
                                    "That address isn’t from this sign-in. Copy the whole address again.",
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="ChatGPT's browser sign-in, waiting for the browser to come back to this computer, with its paste and code fallbacks"
                label="Add: ChatGPT in the browser"
                step="15b-add-chatgpt-browser"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "chatgpt" },
                            phase: "waiting",
                            planBrowser: true,
                            signIn: {
                                method: "browser",
                                url: "https://auth.openai.com/oauth/authorize",
                                acceptsCode: false,
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="Each key has its own connection: one on Anthropic itself, one through a gateway with its own auth and headers, whose values never come back"
                label="A key's connection"
                step="17-connection"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{
                            id: "anthropic",
                            action: { kind: "connection", credentialId: "c2" },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="An OpenAI key's own endpoint also says whether it makes images, so GPT image requests may go there"
                label="An OpenAI key's connection"
                step="17b-connection-images"
            >
                {() => (
                    <AiProvidersSpecimen
                        detail={{
                            id: "p-research",
                            action: { kind: "connection", credentialId: "c7" },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="API key or custom endpoint: a proxy, how the token signs there, and headers of its own"
                label="Add: through a proxy"
                step="18-add-proxy"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "apiKey", vendor: "anthropic" },
                            phase: "idle",
                            label: "Gateway",
                            endpoint: "https://llm-gateway.acme.dev/anthropic",
                            auth: "bearer",
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="The key works, but the endpoint serves its own models, not OpenAI's: the banner offers adding it as an OpenAI-compatible provider, with the endpoint and key typed"
                label="Add: an endpoint with models of its own"
                step="18b-add-endpoint-models"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "apiKey", vendor: "openai" },
                            phase: "idle",
                            label: "River",
                            endpoint: "https://api.river.ai/v1",
                            auth: "bearer",
                            error: {
                                title: "Couldn't add the key",
                                message:
                                    "The key works, but this endpoint doesn't serve OpenAI's models. Add it as an OpenAI-compatible provider instead.",
                                customProviderOffer: true,
                            },
                        }}
                    />
                )}
            </Screens>
            <Screens
                detail="Claude: the subscription through a setup token, or the API and any endpoint that speaks it"
                label="Add: Claude subscription"
                step="19-add-claude"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{ flow: { kind: "claude", setupToken: true }, phase: "idle" }}
                    />
                )}
            </Screens>
            <Screens
                detail="Happy Inference on trial: the models it has now, then the ones its first payment unlocks"
                label="Plugin models on trial"
                step="20-plugin-trial"
            >
                {() => <PluginTrialSpecimen />}
            </Screens>
            <Screens
                detail="Added: the dialog says what was connected"
                label="Added"
                step="16-add-done"
            >
                {() => (
                    <AiProvidersSpecimen
                        add={{
                            flow: { kind: "chatgpt" },
                            phase: "done",
                            done: "ChatGPT connected",
                        }}
                    />
                )}
            </Screens>
        </ComponentPage>
    );
}
