import type { ReactNode } from "react";
import type {
    HappyAgentCustomPlugin,
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { HappyAgentPluginPage } from "../../src/pages/plugins/HappyAgentPluginPage";
import { HappyAgentPluginsPage } from "../../src/pages/plugins/HappyAgentPluginsPage";
import { PluginConfigureDialog } from "../../src/pages/plugins/PluginConfigureDialog";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    githubCustomConfiguring,
    githubCustomPlugin,
    githubInstallation,
    githubPickScreen,
    githubPlugin,
    storeGithubCustom,
    storeGithubReady,
    storeSnapshot,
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
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const githubActive: HappyAgentPluginInstallation = {
    id: "inst-1",
    pluginId: "github",
    kind: "integration",
    name: "GitHub",
    ordinal: 1,
    label: "Acme",
    status: "active",
    error: null,
    configuration: null,
    authMethod: "token",
    toolPrefix: "plugin_github_",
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
    name: "jira",
    ordinal: 1,
    label: null,
    status: "notConfigured",
    error: null,
    configuration: null,
    authMethod: null,
    toolPrefix: "plugin_jira_",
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
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store: null,
};

const pipelinesInstalled: HappyAgentPluginInstallation = {
    id: "pipelines",
    pluginId: "pipelines",
    kind: "feature",
    name: "Pipelines",
    ordinal: 1,
    label: null,
    status: "active",
    error: null,
    configuration: null,
    authMethod: null,
    toolPrefix: "",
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

/*
 * The plain GitHub plugin with three installations, each answering its
 * plugin's screen: waiting for the pick, carrying one out, and failed.
 */
const configuringInstallation = (
    id: string,
    ordinal: number,
    label: string,
    status: "configurationNeeded" | "submitting" | "configurationFailed",
    error: string | null,
): HappyAgentPluginInstallation => ({
    ...githubActive,
    id,
    ordinal,
    label,
    status,
    authMethod: "install",
    toolPrefix: `plugin_github_${String(ordinal)}_`,
    configuration: {
        screen: githubPickScreen,
        error,
        submission:
            status === "submitting"
                ? { id: "sub-1", element: "account-48213", userId: "user-1", startedAt: 0 }
                : null,
    },
});

const configuring: HappyAgentPluginsSnapshot = {
    ...manager,
    plugins: [github],
    installations: [
        configuringInstallation("inst-c1", 1, "Acme", "configurationNeeded", null),
        configuringInstallation("inst-c2", 2, "Labs", "submitting", null),
        configuringInstallation(
            "inst-c3",
            3,
            "Personal",
            "configurationFailed",
            "GitHub did not answer in time. Pick the account again.",
        ),
    ],
};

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
    name: plugin.name,
    ordinal: 1,
    label: null,
    status,
    error,
    configuration: null,
    authMethod: null,
    toolPrefix: null,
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

const detailHandlers = {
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
    onConfigurationSubmit: settle,
    onConfigurationCancel: settle,
    onEnabledChange: settle,
    onInstall: settle,
    onRemove: settle,
};

const STORE_WINDOW = { width: 1100, height: 1500 } as const;
const PAGE_WINDOW = { width: 1100, height: 1700 } as const;
const DIALOG_WINDOW = { width: 1100, height: 900 } as const;

const dialogHandlers = {
    onClose: () => undefined,
    onConfigure: detailHandlers.onConfigure,
    onConnect: settle,
    onDefaultToolGroupsChange: settle,
    onDisconnect: settle,
    onConfigurationSubmit: settle,
    onConfigurationCancel: settle,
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
                    onPluginInstall={settle}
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
                        onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
                detail="Signed in to GitHub, with the plugin's screen still to answer: which account to connect. The store page draws the plugin's Gen UI screen bare, in its own section under the hero; each account's button submits its key. Status reads One step left."
                label="Plugin page, configuration needed"
                number="C1"
                screen="c1-configuration-needed-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={githubCustomPlugin.id}
                    plugins={storeGithubCustom(githubCustomConfiguring("configurationNeeded"))}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same page in the dark appearance."
                label="Plugin page, configuration needed, dark"
                number="C2"
                screen="c2-configuration-needed-dark-1100x1700"
                window={PAGE_WINDOW}
            >
                <ThemeScope mode="dark">
                    <HappyAgentPluginPage
                        {...detailHandlers}
                        pluginId={githubCustomPlugin.id}
                        plugins={storeGithubCustom(githubCustomConfiguring("configurationNeeded"))}
                    />
                </ThemeScope>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The answer is being carried out: the account pressed draws working, every other button and Cancel setup are held, and the note says it takes a moment."
                label="Plugin page, submitting"
                number="C3"
                screen="c3-submitting-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={githubCustomPlugin.id}
                    plugins={storeGithubCustom(githubCustomConfiguring("submitting"))}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The plugin refused the answer and asks again: the same screen, with why above it."
                label="Plugin page, answer refused"
                number="C4"
                screen="c4-refused-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={githubCustomPlugin.id}
                    plugins={storeGithubCustom(
                        githubCustomConfiguring("configurationNeeded", {
                            error: "Happy's GitHub App is no longer installed on acme-labs. Pick another account.",
                        }),
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Carrying the answer out failed: Setup failed, the reason above the screen, which stays to be answered again."
                label="Plugin page, configuration failed"
                number="C5"
                screen="c5-failed-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={githubCustomPlugin.id}
                    plugins={storeGithubCustom(
                        githubCustomConfiguring("configurationFailed", {
                            error: "GitHub did not answer in time. Pick the account again.",
                        }),
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone who may not manage plugins sees that one step is left and who can take it, not the screen."
                label="Plugin page, configuration needed, member"
                number="C6"
                screen="c6-configuration-member-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage
                    {...detailHandlers}
                    pluginId={githubCustomPlugin.id}
                    plugins={storeGithubCustom(
                        githubCustomConfiguring("configurationNeeded"),
                        false,
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The Configure dialog left open while the person signed in in the browser: once back, the plugin's screen takes the place of the sign-in steps, drawn bare, without a card of its own."
                label="Configure dialog, configuration needed"
                number="C7"
                screen="c7-configure-configuration-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <PluginConfigureDialog
                        {...dialogHandlers}
                        installation={githubCustomConfiguring("configurationNeeded")}
                        manage
                        plugin={githubCustomPlugin}
                    />
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same dialog, dark, while the answer is carried out."
                label="Configure dialog, submitting, dark"
                number="C8"
                screen="c8-configure-submitting-dark-1100x900"
                window={DIALOG_WINDOW}
            >
                <DialogStage>
                    <ThemeScope mode="dark">
                        <PluginConfigureDialog
                            {...dialogHandlers}
                            installation={githubCustomConfiguring("submitting")}
                            manage
                            plugin={githubCustomPlugin}
                        />
                    </ThemeScope>
                </DialogStage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A plugin without a store page: each installation's card carries its status and, while it is configuring, the plugin's screen in place of the sign-in. One waits for the pick, one is connecting, one failed."
                label="Plugin, installations configuring"
                number="C9"
                screen="c9-plain-configuring-1100x1700"
                window={PAGE_WINDOW}
            >
                <HappyAgentPluginPage {...detailHandlers} pluginId="github" plugins={configuring} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A manager sees what is installed, then every plugin the server offers with Install on its row. An installation of a plugin the server stopped offering reads Unavailable."
                label="Catalog, manager"
                number="01"
                screen="01-catalog-manager-1100x760"
                window={WINDOW}
            >
                <HappyAgentPluginsPage
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
                    onPluginOpen={() => undefined}
                    plugins={loading}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="One plugin: its installations, one signed in and one waiting for setup with a choice of sign-in, then the tools it gives agents."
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
                <HappyAgentPluginPage {...detailHandlers} pluginId="github" plugins={manager} />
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
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
                    onPluginInstall={settle}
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
