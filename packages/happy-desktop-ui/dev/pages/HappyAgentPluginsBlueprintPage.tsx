import type { ReactNode } from "react";
import type {
    HappyAgentCustomPlugin,
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginsSnapshot,
    HappyAgentPolicy,
} from "happy-desktop-state";
import type { HappyAgentPolicyNotice } from "../../src/pages/settings/HappyAgentPolicyNotices";
import { HappyAgentPluginPage } from "../../src/pages/plugins/HappyAgentPluginPage";
import { HappyAgentPluginsPage } from "../../src/pages/plugins/HappyAgentPluginsPage";
import { PluginConfigureDialog } from "../../src/pages/plugins/PluginConfigureDialog";
import { PluginInstallDialog } from "../../src/pages/plugins/PluginInstallDialog";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    githubInstallation,
    githubPlugin,
    storeGithubReady,
    storeSnapshot,
    telegramPersonalInstallation,
    telegramPersonalPlugin,
} from "./pluginStoreFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-045";

const WINDOW = { width: 1100, height: 760 } as const;

const github: HappyAgentPlugin = {
    id: "github",
    kind: "integration",
    name: "GitHub",
    description:
        "Lets agents read and change repositories, issues and pull requests on the team's GitHub.",
    version: "1.2.0",
    image: null,
    tools: [
        { name: "list_issues", summary: "Lists a repository's issues, newest first." },
        { name: "create_pull_request", summary: "Opens a pull request from a pushed branch." },
        { name: "comment", summary: "Comments on an issue or a pull request." },
    ],
    authRequired: true,
    authMethods: [
        {
            type: "fields",
            id: "token",
            label: "Access token",
            fields: [
                {
                    key: "token",
                    label: "Personal access token",
                    help: "A fine-grained token with access to the repositories agents work on.",
                    required: true,
                    secret: true,
                    multiline: false,
                },
            ],
        },
        { type: "oauth", id: "install", label: "GitHub App", scopes: ["repo"] },
    ],
    multiInstance: true,
    sharing: "team",
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const linear: HappyAgentPlugin = {
    id: "linear",
    kind: "integration",
    name: "Linear",
    description: "Reads and files issues in Linear.",
    version: "0.4.1",
    image: null,
    tools: [{ name: "search_issues", summary: "Finds issues by text." }],
    authRequired: true,
    authMethods: [{ type: "oauth", id: "oauth", label: "Linear", scopes: ["read", "write"] }],
    multiInstance: true,
    // Each person files issues as themselves, unless the team shares one account.
    sharing: "private",
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const weather: HappyAgentPlugin = {
    id: "weather",
    kind: "integration",
    name: "Weather",
    description: "",
    version: "2.0.0",
    image: null,
    tools: [],
    authRequired: false,
    authMethods: [],
    multiInstance: true,
    sharing: "team",
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const githubActive: HappyAgentPluginInstallation = {
    id: "inst-1",
    pluginId: "github",
    kind: "integration",
    owner: "team",
    name: "GitHub",
    ordinal: 1,
    label: "Acme",
    status: "active",
    error: null,
    authMethod: "token",
    toolPrefix: "plugin_github_",
    presentation: null,
    image: null,
    available: true,
    enabled: true,
    defaultTools: { kind: "listed", tools: ["list_issues", "comment"] },
    defaultToolGroups: [],
};

const githubSecond: HappyAgentPluginInstallation = {
    ...githubActive,
    id: "inst-2",
    ordinal: 2,
    // The reader's own, connected with their account.
    owner: "me",
    label: null,
    status: "notConfigured",
    authMethod: null,
    toolPrefix: "plugin_github_2_",
    // Switched off for the whole server; its defaults are kept for when it is on.
    enabled: false,
    defaultTools: { kind: "all" },
};

const retired: HappyAgentPluginInstallation = {
    id: "inst-3",
    pluginId: "jira",
    kind: "integration",
    owner: "team",
    name: "jira",
    ordinal: 1,
    label: null,
    status: "notConfigured",
    error: null,
    authMethod: null,
    toolPrefix: "plugin_jira_",
    presentation: null,
    image: null,
    available: false,
    enabled: true,
    defaultTools: null,
    defaultToolGroups: [],
};

/* A feature plugin: the reader's own Pipelines, installed by everyone until they uninstall it. */
const pipelines: HappyAgentPlugin = {
    id: "pipelines",
    kind: "feature",
    experimental: true,
    name: "Pipelines",
    description: "Pipelines in the sidebar, and the tools agents use to build and run them.",
    version: "1.0.0",
    image: null,
    tools: [
        { name: "pipeline_list", summary: "Lists the team's pipelines." },
        { name: "pipeline_get", summary: "Reads one pipeline and its definition." },
        { name: "pipeline_save", summary: "Saves a new version of a pipeline." },
        { name: "pipeline_run", summary: "Starts a run of a pipeline." },
        { name: "pipeline_run_get", summary: "Reads one run and its nodes." },
        { name: "pipeline_run_abort", summary: "Stops a run that is still going." },
        { name: "pipeline_node_log", summary: "Reads one node's log in a run." },
    ],
    authRequired: false,
    authMethods: [],
    multiInstance: false,
    sharing: null,
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const pipelinesInstalled: HappyAgentPluginInstallation = {
    id: "pipelines",
    pluginId: "pipelines",
    kind: "feature",
    owner: "me",
    name: "Pipelines",
    ordinal: 1,
    label: null,
    status: "active",
    error: null,
    authMethod: null,
    toolPrefix: "",
    presentation: null,
    image: null,
    available: true,
    enabled: true,
    defaultTools: null,
    defaultToolGroups: [],
};

/** A member who manages nothing, with Pipelines installed, as everyone starts. */
const featureInstalled: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: false,
    plugins: [github, linear, pipelines],
    installations: [githubActive, pipelinesInstalled],
    customPlugins: [],
};

/** The same member after uninstalling Pipelines. */
const featureUninstalled: HappyAgentPluginsSnapshot = {
    ...featureInstalled,
    installations: [githubActive],
};

const manager: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: true,
    plugins: [github, linear, weather],
    installations: [githubActive, githubSecond, retired],
    customPlugins: [],
};

const member: HappyAgentPluginsSnapshot = { ...manager, manage: false };

const loading: HappyAgentPluginsSnapshot = {
    loading: true,
    manage: false,
    plugins: [],
    installations: [],
    customPlugins: [],
};

/* A Happy Agent's own plugins: skill bundles from its public and cluster catalogs. */
const daemonPlugin = (
    id: string,
    name: string,
    description: string,
    installRefusal: string | null = null,
): HappyAgentPlugin => ({
    id: `${id === "figma-export" ? "cluster" : "public"}:${id}`,
    kind: "integration",
    name,
    description,
    version: "1.0.0",
    image: null,
    tools: [],
    authRequired: false,
    authMethods: [],
    multiInstance: false,
    sharing: null,
    installRefusal,
    catalog: id === "figma-export" ? "cluster" : "public",
    install: { state: "notInstalled", installationId: null },
    store: null,
});

const releaseNotes = daemonPlugin(
    "release-notes",
    "Release notes",
    "Skills for writing release notes from merged pull requests.",
);
const figma = daemonPlugin(
    "figma-export",
    "Figma export",
    "Exports frames from a Figma file into a workspace.",
    "Needs Happy Agent 0.0.170 or newer.",
);
const translations = daemonPlugin(
    "translations",
    "Translations",
    "Skills for keeping app strings translated.",
);

const daemonInstallation = (
    plugin: HappyAgentPlugin,
    status: HappyAgentPluginInstallation["status"],
    error: string | null = null,
): HappyAgentPluginInstallation => ({
    id: `daemon-${plugin.id}`,
    pluginId: plugin.id,
    kind: "integration",
    owner: "team",
    name: plugin.name,
    ordinal: 1,
    label: null,
    status,
    error,
    authMethod: null,
    toolPrefix: null,
    presentation: null,
    image: null,
    available: true,
    enabled: true,
    defaultTools: null,
    defaultToolGroups: [],
});

const daemon: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: true,
    plugins: [figma, releaseNotes, translations],
    installations: [
        daemonInstallation(releaseNotes, "active"),
        daemonInstallation(
            translations,
            "failed",
            "The archive's checksum did not match the catalog.",
        ),
    ],
    customPlugins: [],
};

/* Custom plugins agents made: one of the member's own, one shared, one with docs and no skills. */
const happySkills: HappyAgentCustomPlugin = {
    id: "happy-skills",
    installationId: "custom-happy-skills",
    name: "Happy Skills",
    description:
        "Instruction skills for Happy Agent: code walkthroughs, blast-radius checks, TypeScript practices, prose cleanup, sync-to-main and visuals.",
    image: null,
    owner: "me",
    skills: [
        {
            name: "blast-radius",
            description:
                "Investigate what a change could break beyond its diff and prove the key safety assumptions with real code.",
        },
        {
            name: "bro",
            description:
                "Restate the previous assistant message in simple, concise human language.",
        },
        {
            name: "how",
            description:
                "Explain how a subsystem works, trace runtime behavior, or answer code ownership and layering questions.",
        },
        {
            name: "sync-to-main",
            description:
                "Commit all workspace work, rebase on main, and push to main without force.",
        },
        {
            name: "unslop",
            description:
                "Edit prose to remove generic AI phrasing, jargon and filler while preserving meaning and tone.",
        },
    ],
};

const releaseChecklist: HappyAgentCustomPlugin = {
    id: "release-checklist",
    installationId: "custom-release-checklist",
    name: "Release checklist",
    description: "The steps the team follows before every desktop release.",
    image: null,
    owner: "team",
    skills: [
        {
            name: "release-preview",
            description: "Cut a preview build from main and post its notes in the release chat.",
        },
    ],
};

const styleGuide: HappyAgentCustomPlugin = {
    id: "style-guide",
    installationId: "custom-style-guide",
    name: "Style guide",
    description: "",
    image: null,
    owner: "team",
    skills: [],
};

const custom: HappyAgentPluginsSnapshot = {
    ...manager,
    customPlugins: [happySkills, releaseChecklist, styleGuide],
};

const customOnly: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: false,
    plugins: [],
    installations: [],
    customPlugins: [releaseChecklist],
};

const settle = (): Promise<void> => Promise.resolve();
/** A blueprint's list never gains the installation, so no setup dialog follows. */
const installSettle = (): Promise<string> => Promise.resolve("blueprint-installation");

/** The policies applying to each installation, as the server names them beside it. */
function policiesOf(
    snapshot: HappyAgentPluginsSnapshot,
): ReadonlyMap<string, HappyAgentPolicyNotice> {
    const policy: HappyAgentPolicy = {
        id: "default-plugin",
        category: "plugin",
        description: "Default: everyone sees plugins and calls their read, safe and paid tools.",
        mode: "allow",
        document: '{\n  "mode": "allow",\n  "targets": {\n    "all": true\n  }\n}',
        enabled: true,
        ignoredReason: null,
        version: "1",
        createdBy: null,
        updatedBy: null,
        createdAt: 0,
        updatedAt: 0,
    };
    const merges: HappyAgentPolicy = {
        ...policy,
        id: "p_merges",
        description: "Only an owner's own assistant merges.",
        mode: "deny",
    };
    return new Map(
        snapshot.installations.map((installation) => [
            installation.id,
            { actions: [], policies: [policy, merges] },
        ]),
    );
}

const detailHandlers = {
    onPoliciesOpen: () => undefined,
    onDefaultToolGroupsChange: settle,
    onLinkOpen: () => undefined,
    onConfigure: async (_id: string, _method: string, values: ReadonlyMap<string, string>) =>
        values.get("token") === "bad"
            ? {
                  message: "GitHub did not accept this token.",
                  fields: new Map([["token", "GitHub did not accept this token."]]),
              }
            : undefined,
    onConnect: settle,
    onDefaultToolsChange: settle,
    onDisconnect: settle,
    onEnabledChange: settle,
    onLabelChange: settle,
    onInstall: installSettle,
    onRemove: settle,
};

/** Remote MCP: a form naming the server, and the sign-in that continues it. */
const remoteMcp: HappyAgentPlugin = {
    id: "mcp",
    kind: "integration",
    name: "Remote MCP",
    description: "Connects one remote MCP server over Streamable HTTP and offers agents its tools.",
    version: "0.1.0",
    image: null,
    tools: [],
    authRequired: true,
    authMethods: [
        {
            type: "fields",
            id: "server",
            label: "Remote MCP server",
            fields: [
                {
                    key: "url",
                    label: "Server URL",
                    help: "The server's Streamable HTTP endpoint, such as https://mcp.example.com/mcp.",
                    required: true,
                    secret: false,
                    multiline: false,
                },
                {
                    key: "token",
                    label: "Access token or API key",
                    help: "Sent as `Authorization: Bearer <token>`, if the server asks for one.",
                    required: false,
                    secret: true,
                    multiline: false,
                },
            ],
        },
        {
            type: "oauth",
            id: "sign_in",
            label: "Sign in to the server",
            scopes: [],
            after: "server",
        },
    ],
    multiInstance: true,
    sharing: "team",
    installRefusal: null,
    catalog: null,
    install: { state: "needsSetup", installationId: "mcp-1" },
    store: null,
};

const remoteMcpInstallation: HappyAgentPluginInstallation = {
    ...githubInstallation,
    id: "mcp-1",
    pluginId: "mcp",
    name: "Remote MCP",
    toolPrefix: "plugin__mcp__",
    image: null,
    defaultToolGroups: [],
};

const fixtureIcon = (file: string) =>
    new URL(`../assets/plugins/${file}.png`, import.meta.url).href;

/** Remote MCP connected to a server that says what it is: its name, description and icon. */
const remoteMcpPresented: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: true,
    plugins: [
        {
            ...remoteMcp,
            image: { url: fixtureIcon("mcp"), thumbhash: null },
            install: { state: "ready", installationId: "mcp-1" },
        },
    ],
    installations: [
        {
            ...remoteMcpInstallation,
            status: "active",
            authMethod: "sign_in",
            image: { url: fixtureIcon("mcp"), thumbhash: null },
            presentation: {
                name: "Grafana",
                description:
                    "Search dashboards, query Prometheus and Loki, and read incidents in your Grafana stack.",
                avatar: { url: fixtureIcon("grafana"), thumbhash: null },
            },
        },
    ],
    customPlugins: [],
};

/** Remote MCP installed for two servers: one still to sign in, one connected. */
const remoteMcpSeveral: HappyAgentPluginsSnapshot = {
    ...remoteMcpPresented,
    plugins: [
        {
            ...remoteMcpPresented.plugins[0]!,
            install: { state: "needsSetup", installationId: "mcp-2" },
            ...(githubPlugin.store ? { store: githubPlugin.store } : {}),
        },
    ],
    installations: [
        {
            ...remoteMcpInstallation,
            id: "mcp-2",
            label: "Analytics",
            status: "notConfigured",
            connectedBy: { userId: "u-ana", name: "Ana Ruiz" },
        },
        {
            ...remoteMcpPresented.installations[0]!,
            id: "mcp-4",
            presentation: { name: "Linear", description: null, avatar: null },
            connectedTo: ["mcp.linear.app"],
            connectedBy: { userId: "u-kirill", name: "Kirill Dubovitskiy" },
        },
        {
            ...remoteMcpPresented.installations[0]!,
            owner: "me",
            label: "Dashboards",
            connectedTo: ["mcp.grafana.com"],
            connectedBy: { userId: "u-kirill", name: "Kirill Dubovitskiy" },
        },
        {
            ...remoteMcpInstallation,
            id: "mcp-3",
            owner: "me",
            label: "Notion",
            status: "notConfigured",
            connectedBy: { userId: "u-kirill", name: "Kirill Dubovitskiy" },
        },
    ],
    memberInstallations: [
        {
            pluginId: "mcp",
            userId: "u-ana",
            name: "Ana Ruiz",
            status: "active",
            enabled: true,
            label: null,
            presentation: { name: "Sentry", description: null, avatar: null },
            connectedTo: ["mcp.sentry.dev"],
        },
        {
            pluginId: "mcp",
            userId: "u-ana",
            name: "Ana Ruiz",
            status: "active",
            enabled: false,
            label: "Work",
            presentation: { name: "Figma", description: null, avatar: null },
            connectedTo: ["mcp.figma.com"],
        },
        {
            pluginId: "mcp",
            userId: "u-tom",
            name: "Tom Baker",
            status: "notConfigured",
            enabled: true,
            label: null,
            presentation: null,
            connectedTo: [],
        },
    ],
};

const STORE_WINDOW = { width: 1100, height: 1500 } as const;
const PAGE_WINDOW = { width: 1100, height: 1700 } as const;
const DIALOG_WINDOW = { width: 1100, height: 900 } as const;

const dialogHandlers = {
    onClose: () => undefined,
    onConfigure: detailHandlers.onConfigure,
    onConnect: settle,
    onConnectLink: () =>
        Promise.resolve(
            "https://mcp.example.com/oauth/authorize?response_type=code&client_id=happy&state=blueprint",
        ),
    onDefaultToolGroupsChange: settle,
    onDisconnect: settle,
    onLinkOpen: () => undefined,
};

/** Holds a dialog's window-fixed overlay inside its specimen. */
function DialogStage(props: { readonly children: ReactNode }) {
    return (
        <div style={{ position: "relative", transform: "translateZ(0)", display: "flex" }}>
            {props.children}
        </div>
    );
}

/** App Store Connect's page inside Settings, headed as the app heads it. */
function SettingsPluginPage(props: { readonly mode: ThemeMode }) {
    return (
        <ThemeScope mode={props.mode}>
            <HappyAgentSettingsShell
                activeCategoryId="plugins"
                categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                onBack={() => undefined}
                onCategorySelect={() => undefined}
                onClose={() => undefined}
                title="App Store Connect"
                titleInBody
                windowControls
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    embedded
                    pluginId="app-store"
                    plugins={storeSnapshot}
                />
            </HappyAgentSettingsShell>
        </ThemeScope>
    );
}

export function HappyAgentPluginsBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The plugins a server offers and the team's installations of them, and one plugin's page where each installation is set up."
            title="Plugins"
            width={1440 + 64}
        >
            {([1440, 1000] as const).flatMap((width) =>
                (["light", "dark"] as const).map((mode) => (
                    <FullScreenSpecimen
                        detail="A plugin's page as Settings shows it: the header names where it is, and the page's icon, words and facts stand on one column."
                        key={`${String(width)}-${mode}`}
                        label={`In Settings, ${String(width)} px, ${mode}`}
                        number="H"
                        screen={`h-settings-${String(width)}-${mode}`}
                        window={{ width, height: 720 }}
                    >
                        <SettingsPluginPage mode={mode} />
                    </FullScreenSpecimen>
                )),
            )}
            <FullScreenSpecimen
                detail="The store, Discover: search, the three tabs, featured plugins on their own artwork, then a shelf per category. Discover lists only what is not installed, so each row offers Install; installed plugins live in Installed."
                label="Store, Discover"
                number="S1"
                screen="s1-store-1100x1500"
                window={STORE_WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={storeSnapshot}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same store in the dark appearance."
                label="Store, Discover, dark"
                number="S2"
                screen="s2-store-dark-1100x1500"
                window={STORE_WINDOW}
            >
                <ThemeScope mode="dark">
                    <HappyAgentPluginsPage
                        onPluginInstall={installSettle}
                        onPluginOpen={() => undefined}
                        plugins={storeSnapshot}
                    />
                </ThemeScope>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Every plugin is installed: Discover has nothing left to offer and says so, with no featured row and no shelves."
                label="Store, Discover, all installed"
                number="S2b"
                screen="s2b-store-all-installed-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={{
                        ...storeSnapshot,
                        plugins: storeSnapshot.plugins.map((plugin) => ({
                            ...plugin,
                            install: { state: "ready", installationId: plugin.id },
                        })),
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A plugin not installed: its squircle, name, tagline and maker, Install with who it is for and how it is paid, the facts, the desktop previews in one sideways row, what agents can do, about and information."
                label="Plugin page, not installed"
                number="S3"
                screen="s3-image-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="image"
                    plugins={storeSnapshot}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Installed but waiting for a sign-in: Configure, the one-step-left banner, and the tool groups, one opened to its actions."
                label="Plugin page, needs setup"
                number="S4"
                screen="s4-github-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="github"
                    plugins={storeSnapshot}
                    policies={policiesOf(storeSnapshot)}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same page in the dark appearance."
                label="Plugin page, needs setup, dark"
                number="S5"
                screen="s5-github-dark-1100x1700"
                window={PAGE_WINDOW}
            >
                <ThemeScope mode="dark">
                    <HappyAgentPluginPage
                        {...detailHandlers}
                        pluginId="github"
                        plugins={storeSnapshot}
                    />
                </ThemeScope>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Configure: how it signs in, connecting in the browser, and which tool groups agents get. The recommended method is chosen first."
                label="Configure dialog"
                number="S6"
                screen="s6-configure-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <PluginConfigureDialog
                        {...dialogHandlers}
                        installation={githubInstallation}
                        manage
                        plugin={githubPlugin}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A method with a setup guide widens the dialog and reads the plugin's guide, with its pictures, beside the form."
                label="Configure dialog, with a guide"
                number="S7"
                screen="s7-configure-guide-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <PluginConfigureDialog
                        {...dialogHandlers}
                        installation={{ ...githubInstallation, authMethod: "token" }}
                        manage
                        plugin={githubPlugin}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Signed in: step 2 says with what and offers Sign out; Done closes."
                label="Configure dialog, signed in, dark"
                number="S8"
                screen="s8-configure-ready-dark-1100x900"
                window={DIALOG_WINDOW}
            >
                <ThemeScope mode="dark">
                    <DialogStage>
                        <PluginConfigureDialog
                            {...dialogHandlers}
                            installation={storeGithubReady.installations[0]!}
                            manage
                            plugin={githubPlugin}
                        />
                    </DialogStage>
                </ThemeScope>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Once connected, a Remote MCP installation goes by what its server says it is: the server's name, icon and description, beside the plugin's own."
                label="Plugin page, a server that names itself"
                number="S10"
                screen="s10-mcp-presented-1100x900"
                window={DIALOG_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="mcp"
                    plugins={remoteMcpPresented}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Installed more than once: one table, the team's installations first, then a group for each person with their own, the reader leading. Each row leads with what the integration is, who connected it under it, then the address it is connected to and its status, with Configure and a menu to rename, turn off or remove that one. Someone who manages plugins sees the same of other people's own, with nothing to change."
                label="Plugin page, several installations"
                number="S11"
                screen="s11-mcp-several-1100x900"
                window={DIALOG_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    people={[
                        { userId: "u-kirill", name: "Kirill Dubovitskiy", self: true },
                        { userId: "u-ana", name: "Ana Ruiz", self: false },
                        { userId: "u-tom", name: "Tom Baker", self: false },
                    ]}
                    pluginId="mcp"
                    plugins={remoteMcpSeveral}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An installed plugin keeps its place in the catalog, and its row counts every installation the reader knows of."
                label="Store, a plugin installed several times"
                number="S12"
                screen="s12-store-count-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={{
                        ...remoteMcpSeveral,
                        plugins: [...remoteMcpSeveral.plugins, linear, weather],
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A form whose server signs people in: Save checks the server, then step 2 turns into its sign-in, with Back to the form, and Use another browser shows its link to copy. The sign-in is never a method to pick on its own."
                label="Configure dialog, a server that signs people in"
                number="S9"
                screen="s9-configure-sign-in-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <PluginConfigureDialog
                        {...dialogHandlers}
                        installation={{ ...remoteMcpInstallation, label: "Analytics" }}
                        manage
                        onConfigure={() => Promise.resolve({ signInMethodId: "sign_in" })}
                        plugin={remoteMcp}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Installing a plugin that lets the installer choose asks whose it is, its default chosen first: Vercel is just for the installer unless they install it for the team."
                label="Install, whose it is"
                number="P1"
                screen="p1-install-owner-1100x760"
                window={WINDOW}
            >
                <DialogStage>
                    <PluginInstallDialog
                        error={undefined}
                        manage
                        onClose={() => undefined}
                        onInstall={() => undefined}
                        pending={false}
                        plugin={storeSnapshot.plugins.find((entry) => entry.id === "vercel")!}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A member who does not manage plugins installs one just for themselves; For the team says who can."
                label="Install, member"
                number="P2"
                screen="p2-install-member-1100x760"
                window={WINDOW}
            >
                <DialogStage>
                    <PluginInstallDialog
                        error={undefined}
                        manage={false}
                        onClose={() => undefined}
                        onInstall={() => undefined}
                        pending={false}
                        plugin={linear}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A personal plugin's page: always just for the installer, said under Install, in the facts and in Information."
                label="Plugin page, personal"
                number="P3"
                screen="p3-personal-1100x1200"
                window={{ width: 1100, height: 1200 }}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="personal_telegram"
                    plugins={storeSnapshot}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A sign-in in steps: Save sends the phone number, and the form goes on. What was typed stays, and the login code's field says what to enter, as an instruction rather than a refusal."
                label="Configure dialog, a form that goes on"
                number="P4"
                screen="p4-configure-next-step-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <PluginConfigureDialog
                        {...dialogHandlers}
                        installation={telegramPersonalInstallation}
                        manage={false}
                        onConfigure={(_id, _method, values) =>
                            Promise.resolve(
                                values.get("code")
                                    ? undefined
                                    : {
                                          nextStep: new Map([
                                              [
                                                  "code",
                                                  "Telegram sent a login code to your Telegram apps. Enter it here and send the form again.",
                                              ],
                                          ]),
                                      },
                            )
                        }
                        plugin={telegramPersonalPlugin}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A manager sees what is installed, then every plugin the server offers with Install on its row. An installation of a plugin the server stopped offering reads Unavailable."
                label="Catalog, manager"
                number="01"
                screen="01-catalog-manager-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={manager}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A member without mcp.manage sees what the server offers and what the team installed, but cannot install."
                label="Catalog, member"
                number="02"
                screen="02-catalog-member-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={member}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Before the server first answers nothing is claimed."
                label="Catalog, loading"
                number="03"
                screen="03-catalog-loading-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={loading}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="One plugin: its installations, the team's signed in and the reader's own, marked private, waiting for setup with a choice of sign-in, then the tools it gives agents."
                label="Plugin, installed twice"
                number="04"
                screen="04-plugin-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage {...detailHandlers} pluginId="github" plugins={manager} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The whole page for a manager: each installation's server-wide kill switch, and the tools agents get of it. The second installation is off on this server, its defaults kept for when it is on."
                label="Plugin, switches and default tools"
                number="04b"
                screen="04b-plugin-defaults-1100x1400"
                window={{ width: 1100, height: 1400 }}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="github"
                    plugins={manager}
                    policies={policiesOf(manager)}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A plugin nobody installed yet, as a member sees it."
                label="Plugin, not installed"
                number="05"
                screen="05-plugin-member-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage {...detailHandlers} pluginId="linear" plugins={member} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A Happy Agent's own plugins. One installed, one whose install failed with the daemon's reason, and one this machine cannot install yet, which says why instead of offering Install. A plugin installed once is not offered again."
                label="Catalog, Happy Agent"
                number="06"
                screen="06-catalog-happy-agent-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={daemon}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A failed install on a Happy Agent: the reason under the installation, Remove to clear it. These plugins have no sign-in and no tool prefix."
                label="Plugin, failed on a Happy Agent"
                number="07"
                screen="07-plugin-happy-agent-failed-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={translations.id}
                    plugins={daemon}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An installed plugin as a member sees it: its installations and their state, with nothing to sign in, sign out or remove."
                label="Plugin, installed, member"
                number="08"
                screen="08-plugin-installed-member-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage {...detailHandlers} pluginId="github" plugins={member} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Custom plugins agents made sit between what is installed and what the server offers, each with its picture, whether the team shares it or it is the reader's own, and its skills. Nothing on them opens or installs: agents make, change and delete them. One has docs and no skills."
                label="Catalog, custom plugins"
                number="09"
                screen="09-catalog-custom-1100x1200"
                window={{ width: WINDOW.width, height: 1200 }}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={custom}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A server that offers no plugins and has nothing installed still lists the team's custom plugins instead of saying there are none."
                label="Catalog, custom plugins only"
                number="10"
                screen="10-catalog-custom-only-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={customOnly}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A feature plugin is the reader's own. Pipelines is installed, as it is for everyone until they uninstall it, and listed as a Feature beside the team's installations."
                label="Catalog, feature installed"
                number="11"
                screen="11-catalog-feature-installed-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={featureInstalled}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Pipelines stays under Experimental after uninstalling it. Any member can install it again."
                label="Catalog, feature uninstalled"
                number="12"
                screen="12-catalog-feature-uninstalled-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={installSettle}
                    onPluginOpen={() => undefined}
                    plugins={featureUninstalled}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The installed feature plugin's page: Uninstall on its one installation, with nothing to sign in or label, and the note that uninstalling deletes nothing."
                label="Feature plugin, installed"
                number="13"
                screen="13-feature-installed-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="pipelines"
                    plugins={featureInstalled}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The feature plugin's page once uninstalled: Install, for a member who manages nothing."
                label="Feature plugin, uninstalled"
                number="14"
                screen="14-feature-uninstalled-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId="pipelines"
                    plugins={featureUninstalled}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
