import type { ReactNode } from "react";
import {
    GptLiveSettings,
    GptLiveVoiceSettings,
    HappyAgentAccountSettings,
    HappyAgentConnectionSettingsSection,
    HappyAgentDebugLogPanel,
    HappyAgentDebugSettings,
    HappyAgentExperimentalSettings,
    HappyAgentFileTierSettings,
    HappyAgentGeneralSettings,
    HappyAgentInstructionsSettings,
    HappyAgentMobileSettings,
    HappyAgentProfileSettings,
    HappyAgentProfilerSettings,
    HappyAgentProviderSettings,
    HappyAgentSecretSettings,
    HappyAgentSettingsList,
    HappyAgentSettingsShell,
    HappyAgentStateSettings,
    HappyAgentSurfaceSettings,
    HappyAgentTaskSettings,
    HappyAgentUsageSettings,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    fileTierRows,
    instructions,
    providers,
    secrets,
    settingsDefaultModel,
    settingsMenus,
    usageAccounts,
    usageHistoryRecent,
    usageHistoryYear,
    usageNow,
    voiceController,
} from "./happyAgentSettingsFixtures";
import { direct } from "./mobilePairingFixtures";
import { directSectionSpecimen } from "./mobilePairingSpecimens";

/** The component plan this page documents. */
export const componentNumber = "P-012f";

/** The moment the Inference rows are told against. */
const PROVIDERS_NOW = Date.UTC(2026, 10, 25, 19, 0);

/** Every category the settings window lists, in the app's order. */
const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "bell", id: "sharing", label: "Notifications", tone: "red" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access", tone: "green" },
    { icon: "call", id: "voice", label: "Voice", tone: "orange" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions", tone: "purple" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "zap", id: "usage", label: "Usage", tone: "teal" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
    { group: "Advanced", icon: "file-diff", id: "file-tiers", label: "File tiers", tone: "orange" },
    { group: "Advanced", icon: "zap", id: "experimental", label: "Experimental", tone: "purple" },
    { group: "Advanced", icon: "code", id: "debug", label: "Dev tools", tone: "gray" },
];

/** The app's category descriptions, keyed like the categories. */
const descriptions: Record<string, string> = {
    experimental: "Features still being built",
    voice: "Voice calls, controller and prompt",
    debug: "Live state, debuggers and renderer profiles",
    general: "Appearance, behavior and new-session defaults",
    sharing: "Which of other people’s tasks, docs, lists and calendars come to you",
    "mobile-access": "Use Happy on your phone with this computer",
    account: "Your name, photo and Happy account",
    "file-tiers": "Which changed files are listed apart",
    instructions: "Agent guidance and permission review for this machine",
    secrets: "Environment variables for agents",
    providers: "The models agents run on, and the accounts behind them",
    usage: "What each provider account has spent",
};

const noop = () => undefined;
const diagnosticsPath = () =>
    Promise.resolve("~/Library/Application Support/Happy/desktop/diagnostics/raw-state.txt");
const WINDOW = { width: 1100, height: 760 } as const;

/** Every setting in one list, here with General's drawn and the other pages opened from it. */
const search = {
    onOpen: noop,
    list: (query: string) => (
        <HappyAgentSettingsList
            onPageOpen={noop}
            pages={categories.map((category) => ({
                category,
                description: descriptions[category.id],
                settings: category.id === "general" ? 27 : 0,
                opens: category.id !== "general",
            }))}
            query={query}
            settingsRender={() => <General />}
        />
    ),
};

/** One settings category, or the list of them all, in the settings window at the review size. */
function Screen(props: { number: string; screen: string; id?: string; children?: ReactNode }) {
    const label = categories.find((entry) => entry.id === props.id)?.label ?? "Search";
    const description = props.id === undefined ? undefined : descriptions[props.id];
    return (
        <FullScreenSpecimen
            detail={description ?? "Every setting in one list, filtered by the search"}
            label={`Settings — ${label}`}
            number={props.number}
            screen={props.screen}
            window={WINDOW}
        >
            <HappyAgentSettingsShell
                {...(props.id === undefined ? {} : { activeCategoryId: props.id })}
                categories={categories}
                description={description}
                onCategorySelect={noop}
                onClose={noop}
                search={search}
                title={label}
            >
                {props.children}
            </HappyAgentSettingsShell>
        </FullScreenSpecimen>
    );
}

function General(props: { pickerOpen?: boolean }) {
    return (
        <HappyAgentGeneralSettings
            happyMcp={{ enabled: false, saving: false, onChange: noop }}
            versions={{
                previewUpdatesEnabled: false,
                onPreviewUpdatesChange: noop,
                onUpdatesCheck: noop,
                serverLabel: "This computer",
                onAgentCheck: noop,
                onAgentRestart: noop,
                onAgentUpgrade: noop,
                onAgentVersionSelect: noop,
                agent: {
                    availableVersion: "0.3.1",
                    installedVersion: "0.3.0",
                    managed: true,
                    message: "Happy Agent 0.3.1 is ready to install.",
                    operation: "idle",
                    readyVersion: "0.3.1",
                    runningVersion: "0.3.0",
                    runtime: "ready",
                    updateAvailable: true,
                    versions: [
                        { downloaded: true, prerelease: false, version: "0.3.1" },
                        { downloaded: false, prerelease: true, version: "0.3.1-rc.2" },
                        { downloaded: true, prerelease: false, version: "0.3.0" },
                    ],
                },
            }}
            appearance="system"
            defaultAccessMenus={settingsMenus("claude", "anthropic/opus-5-5")}
            {...settingsDefaultModel(props.pickerOpen === true)}
            onAppearanceChange={noop}
            statusBar={{
                themeShown: true,
                keepAwakeShown: false,
                onThemeShownChange: noop,
                onKeepAwakeShownChange: noop,
            }}
            keepAwake="agent"
            onKeepAwakeChange={noop}
            completionSound="focused"
            onCompletionSoundChange={noop}
            messageSound="unfocused"
            onMessageSoundChange={noop}
            onUsageAnalyticsChange={noop}
            usageAnalyticsEnabled
            onPermissionModeChange={noop}
            newSessionStart="lastStarted"
            onNewSessionStartChange={noop}
            onScrollbarVisibilityChange={noop}
            onLinkOpenPlacementChange={noop}
            linkOpenPlacement="panel"
            onTitleShimmerChange={noop}
            onProjectsHiddenChange={noop}
            projectsHidden={false}
            scrollbarVisibility="automatic"
            avatarsAnimated={false}
            onAvatarsAnimatedChange={noop}
            onToolCallsGroupedChange={noop}
            toolCallsGrouped={false}
            titleShimmerEnabled
        />
    );
}

export function HappyAgentSettingsFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Every settings category once, in the order the window lists them, at one review window size."
            title="Happy Agent settings flow"
            width={WINDOW.width + 96}
        >
            <Screen number="00" screen="00-search" />
            <Screen id="general" number="01" screen="01-general">
                <General />
            </Screen>
            <Screen id="general" number="02" screen="02-general-model-picker">
                <General pickerOpen />
            </Screen>
            <Screen id="sharing" number="03" screen="03-sharing">
                <HappyAgentConnectionSettingsSection connectionLabel="This Mac">
                    <HappyAgentTaskSettings
                        autoJoinEnabled
                        connectionLabel="This Mac"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                    <HappyAgentSurfaceSettings
                        autoJoinEnabled
                        connectionLabel="This Mac"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                </HappyAgentConnectionSettingsSection>
                <HappyAgentConnectionSettingsSection connectionLabel="Design team">
                    <HappyAgentTaskSettings
                        autoJoinEnabled={false}
                        connectionLabel="Design team"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                    <HappyAgentSurfaceSettings
                        autoJoinEnabled={false}
                        connectionLabel="Design team"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                </HappyAgentConnectionSettingsSection>
            </Screen>
            <Screen id="account" number="04" screen="04-account">
                <HappyAgentProfileSettings
                    email="steve@korshakov.com"
                    name="Steve Korshakov"
                    onEmailChange={noop}
                    onNameChange={noop}
                    onPhotoChoose={noop}
                    onPhotoCropCancel={noop}
                    onPhotoCropConfirm={noop}
                    onPhotoRemove={noop}
                    onRevert={noop}
                    onSave={noop}
                />
                <HappyAgentAccountSettings
                    email="steve@example.com"
                    onConnect={noop}
                    onDisconnect={noop}
                    status="connected"
                />
            </Screen>
            <Screen id="file-tiers" number="05" screen="05-file-tiers">
                <HappyAgentFileTierSettings
                    onTierAdd={noop}
                    onTierMove={noop}
                    onTierNameChange={noop}
                    onTierPatternsChange={noop}
                    onTierRemove={noop}
                    tiers={fileTierRows}
                />
            </Screen>
            <Screen id="instructions" number="06" screen="06-instructions">
                <HappyAgentInstructionsSettings
                    documents={[
                        {
                            bytes: instructions.length,
                            description:
                                "Given to every agent this machine starts, on top of the project's own AGENTS.md.",
                            id: "agents",
                            label: "AGENTS.md",
                            maximumBytes: 32 * 1024,
                            onRevert: noop,
                            onSave: noop,
                            onValueChange: noop,
                            path: "~/Happy/Config/AGENTS.md",
                            placeholder: "Anything every agent on this machine should know…",
                            value: instructions,
                        },
                        {
                            bytes: 0,
                            description:
                                "Applied when this machine reviews whether an agent action is allowed.",
                            id: "security",
                            label: "SECURITY.md",
                            maximumBytes: 32 * 1024,
                            onRevert: noop,
                            onSave: noop,
                            onValueChange: noop,
                            path: "~/Happy/Config/SECURITY.md",
                            placeholder: "Rules for deciding which agent actions are allowed…",
                            value: "",
                        },
                    ]}
                />
            </Screen>
            <Screen id="secrets" number="07" screen="07-secrets">
                <HappyAgentSecretSettings
                    onSecretCreate={() => Promise.resolve()}
                    secrets={secrets}
                />
            </Screen>
            <Screen id="providers" number="08" screen="08-providers">
                <HappyAgentProviderSettings
                    currentTime={PROVIDERS_NOW}
                    onModelEnabledChange={noop}
                    onProviderEnabledChange={noop}
                    providers={providers}
                />
            </Screen>
            <Screen id="usage" number="09" screen="09-usage">
                <HappyAgentUsageSettings
                    currentTime={usageNow}
                    history={usageHistoryYear}
                    providers={usageAccounts}
                />
            </Screen>
            <Screen id="usage" number="09b" screen="09b-usage-recent">
                <HappyAgentUsageSettings
                    currentTime={usageNow}
                    history={usageHistoryRecent}
                    providers={usageAccounts}
                />
            </Screen>
            <Screen id="usage" number="09c" screen="09c-usage-no-history">
                <HappyAgentUsageSettings currentTime={usageNow} providers={usageAccounts} />
            </Screen>
            <Screen id="voice" number="10" screen="10-voice">
                <GptLiveSettings
                    accountId="subscription"
                    accounts={[
                        {
                            id: "subscription",
                            label: "Codex subscription",
                            providerId: "codex",
                            kind: "subscription",
                        },
                        { id: "api", label: "OpenAI API", providerId: "openai", kind: "api" },
                    ]}
                    accountsVisible
                    enabled
                    onAccountSelect={noop}
                    onEnabledChange={noop}
                />
                <GptLiveVoiceSettings
                    controller={voiceController}
                    onSpeedChange={noop}
                    speed="ultrafast"
                    speedDefault
                    speeds={["regular", "fast", "ultrafast"]}
                    onPromptCancel={noop}
                    onPromptChange={noop}
                    onPromptDefaultCopy={noop}
                    onPromptReset={noop}
                    onPromptSave={noop}
                    prompt={
                        "You are Happy's voice. Answer what the window already shows.\nHand anything that needs work to the controller."
                    }
                    promptCustom={false}
                    promptEditing={false}
                />
            </Screen>
            <Screen id="mobile-access" number="11" screen="11-mobile-access">
                <HappyAgentMobileSettings
                    configured
                    direct={directSectionSpecimen(direct.paired)}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    status="connected"
                />
            </Screen>
            <Screen id="mobile-access" number="12" screen="12-mobile-access-unlinked">
                <HappyAgentMobileSettings
                    configured={false}
                    direct={directSectionSpecimen(direct.closed)}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    status="disconnected"
                />
            </Screen>
            <Screen id="mobile-access" number="15" screen="15-mobile-access-pairing-off">
                <HappyAgentMobileSettings
                    configured={false}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    pairingOff
                    status="disabled"
                />
            </Screen>
            <Screen id="experimental" number="13" screen="13-experimental">
                <HappyAgentExperimentalSettings
                    features={[
                        { id: "inbox", label: "Inbox", enabled: true, setting: "inbox" },
                        {
                            id: "voice",
                            label: "Voice calls",
                            enabled: false,
                            setting: "voice-calls",
                        },
                    ]}
                    onFeatureChange={noop}
                />
            </Screen>
            <Screen id="debug" number="14" screen="14-dev-tools">
                <HappyAgentStateSettings
                    onPathWrite={diagnosticsPath}
                    documents={[
                        {
                            description: "The model catalog and what a new session starts on",
                            id: "models",
                            label: "Models",
                            value: '{\n  "type": "ready"\n}',
                        },
                        {
                            description: "Desktop appearance mode",
                            id: "appearance",
                            label: "Appearance",
                            value: '{\n  "mode": "system"\n}',
                        },
                    ]}
                />
                <HappyAgentDebugLogPanel
                    onPathWrite={diagnosticsPath}
                    discardedEntries={0}
                    entries={[
                        {
                            detail: '{\n  "previous": "reconnecting",\n  "next": "live"\n}',
                            id: 1,
                            level: "info",
                            message: "Connection state changed: reconnecting → live",
                            occurredAt: 1_700_000_000_000,
                            source: "connection",
                        },
                    ]}
                />
                <HappyAgentDebugSettings
                    daemon={{ status: "running", url: "ws://127.0.0.1:62701/happy-agent" }}
                    daemonConnected
                    main={{ status: "stopped" }}
                    onAllStart={noop}
                    onAllStop={noop}
                    onDaemonStart={noop}
                    onDaemonStop={noop}
                    onMainStart={noop}
                    onMainStop={noop}
                    onRendererStart={noop}
                    onRendererStop={noop}
                    renderer={{ status: "stopped" }}
                    supported
                />
                <HappyAgentProfilerSettings
                    capabilities={{
                        liveDebuggerAttach: true,
                        nativeTrace: true,
                        processMetrics: true,
                        reactAttribution: true,
                        reactDevtoolsProfiling: true,
                        rendererMetrics: true,
                    }}
                    onStart={noop}
                    onStop={noop}
                    status="stopped"
                    supported
                />
            </Screen>
        </ComponentPage>
    );
}
