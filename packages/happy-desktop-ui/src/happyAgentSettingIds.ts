/**
 * The stable ID of every individual setting, by the settings page it is on.
 * An ID is lowercase words joined by hyphens; it is never derived from a label
 * and never translated. Links name settings by it, as in
 * `happy://settings/general?setting=hide-subtasks`, so renaming one breaks them. An ID may stand on two pages that each hold the
 * same setting, and on several rows where a page repeats it, once for each
 * connection.
 */
export const HAPPY_AGENT_SETTING_IDS = {
    general: [
        "language",
        "theme",
        "theme-this-device-only",
        "theme-in-status-bar",
        "scrollbars",
        "title-shimmer",
        "animated-avatars",
        "group-tool-calls",
        "hide-projects",
        "hide-subtasks",
        "keep-awake",
        "keep-awake-in-status-bar",
        "completion-sound",
        "message-sound",
        "unread-badge",
        "subtask-unread",
        "open-links-in",
        "new-sessions-start-on",
        "default-model",
        "default-access",
        "happy-mcp",
        "release-channel",
        "renderer-version",
        "native-app-version",
        "happy-agent-version",
        "cluster-version",
        "share-analytics",
        "always-allowed-tools",
    ],
    account: [
        "switch-server",
        "sign-out",
        "profile-photo",
        "profile-name",
        "git-email",
        "status",
        "show-location",
        "share-device-location",
        "happy-account",
    ],
    sharing: ["auto-join-tasks", "auto-join-surfaces"],
    "mobile-access": ["connect-phone", "happy-server-link", "disconnect-computer"],
    devices: ["connect-phone"],
    voice: ["voice-calls", "voice-account", "voice-model", "voice-speed", "voice-prompt"],
    browser: ["clear-browsing-data"],
    instructions: ["global-files"],
    providers: ["server-default-model", "this-computer"],
    administration: [
        "server-icon",
        "onboarding-ai",
        "onboarding-plugins",
        "onboarding-computer",
        "onboarding-team",
        "onboarding-phone",
        "onboarding-notifications",
        "onboarding-payment",
        "task-auto-archive",
    ],
    payments: ["add-credit", "payment-method", "payment-history", "spending-cap"],
    danger: ["delete-server"],
    "file-tiers": ["add-file-tier", "file-tier-order"],
    experimental: ["inbox", "genui-forms-preview"],
    debug: [
        "raw-state",
        "state-log",
        "all-debuggers",
        "main-debugger",
        "renderer-debugger",
        "daemon-debugger",
        "console-watch",
        "performance-capture",
        "react-attribution",
        "live-debugger",
        "react-devtools",
        "last-capture",
    ],
} as const;

/** One individual setting's stable ID. */
export type HappyAgentSettingId =
    (typeof HAPPY_AGENT_SETTING_IDS)[keyof typeof HAPPY_AGENT_SETTING_IDS][number];
