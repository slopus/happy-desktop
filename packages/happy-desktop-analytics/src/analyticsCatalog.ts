/**
 * Every event the desktop may send, and every property it may carry: the
 * desktop's part of the shared `catalog.json`, which `catalog.test.ts` holds
 * it to. Anything not named here does not typecheck, and `analyticsEnvelope`
 * drops any property it does not know, or whose value its rule does not allow,
 * before an event leaves the window.
 *
 * Only enums, counts, booleans, version numbers, and the identity hashes the
 * catalog defines: never a model id, an IP, a name, a raw id, a path, a URL,
 * or any text the reader or an agent wrote.
 */

/** Operating-system family of a Happy Agent, shared with the phone. */
export const ANALYTICS_AGENT_OS = ["mac", "win", "linux", "other"] as const;
export type AnalyticsOs = (typeof ANALYTICS_AGENT_OS)[number];

/** Where the desktop itself runs: Electron ships for these three only. */
export const ANALYTICS_DESKTOP_OS = ["mac", "win", "linux"] as const;
export type AnalyticsDesktopOs = (typeof ANALYTICS_DESKTOP_OS)[number];

/** A provider's configured type, folded onto the catalog's list; anything else is `other`. */
export const ANALYTICS_PROVIDER_KINDS = [
    "claude",
    "codex",
    "grok",
    "bedrock",
    "anthropic",
    "gemini",
    "glm",
    "kimi",
    "openai",
    "other",
] as const;
export type AnalyticsProviderKind = (typeof ANALYTICS_PROVIDER_KINDS)[number];

/**
 * Why a turn failed, as the daemon typed it. `other` is a kind newer than this
 * client; `untyped` is a Happy Agent failure that came with no typed reason.
 */
export const ANALYTICS_FAILURE_KINDS = [
    "signin_missing",
    "usage_limit",
    "no_account_available",
    "rate_limited",
    "provider_unavailable",
    "network",
    "context_too_long",
    "provider_disabled",
    "provider_error",
    "internal",
    "other",
    "untyped",
] as const;
export type AnalyticsFailureKind = (typeof ANALYTICS_FAILURE_KINDS)[number];

/** The machine code a provider refused a turn with, for a `provider_error`. */
export const ANALYTICS_PROVIDER_ERROR_CODES = [
    "model_not_found",
    "credit_balance_exhausted",
    "cyber_policy",
    "invalid_request",
    "unsupported_endpoint",
    "other",
] as const;
export type AnalyticsProviderErrorCode = (typeof ANALYTICS_PROVIDER_ERROR_CODES)[number];

export const ANALYTICS_DURATIONS = [
    "under_10s",
    "10s_to_30s",
    "30s_to_2m",
    "2m_to_5m",
    "5m_to_15m",
    "15m_to_1h",
    "over_1h",
] as const;
export type AnalyticsDuration = (typeof ANALYTICS_DURATIONS)[number];

/** What an error a person saw was, from typed causes and HTTP status, never its message. */
export const ANALYTICS_ERROR_CODES = [
    "offline",
    "timeout",
    "unauthorized",
    "forbidden",
    "not_found",
    "conflict",
    "too_large",
    "rate_limited",
    "server_error",
    "refused",
    "unknown",
] as const;
export type AnalyticsErrorCode = (typeof ANALYTICS_ERROR_CODES)[number];

export const ANALYTICS_EFFORTS = [
    "off",
    "on",
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
    "ultra",
    "persistent",
] as const;
export type AnalyticsEffort = (typeof ANALYTICS_EFFORTS)[number];

/**
 * A model's family, from the catalog's `model_family_rule` prefix table; the
 * model id itself never leaves the window.
 */
export const ANALYTICS_MODEL_FAMILIES = [
    "claude_opus",
    "claude_sonnet",
    "claude_haiku",
    "claude_fable",
    "gpt",
    "grok",
    "gemini",
    "glm",
    "kimi",
    "other",
] as const;
export type AnalyticsModelFamily = (typeof ANALYTICS_MODEL_FAMILIES)[number];

/** The catalog's `model_family_rule`: the first prefix a bare model id starts with names its family. */
export const ANALYTICS_MODEL_FAMILY_RULES: readonly (readonly [string, AnalyticsModelFamily])[] = [
    ["anthropic/opus", "claude_opus"],
    ["anthropic/claude-opus", "claude_opus"],
    ["anthropic/sonnet", "claude_sonnet"],
    ["anthropic/claude-sonnet", "claude_sonnet"],
    ["anthropic/haiku", "claude_haiku"],
    ["anthropic/claude-haiku", "claude_haiku"],
    ["anthropic/fable", "claude_fable"],
    ["openai/gpt", "gpt"],
    ["xai/grok", "grok"],
    ["google/gemini", "gemini"],
    ["zai/glm", "glm"],
    ["moonshotai/kimi", "kimi"],
];

/** Why a create failed: `HappyAgentActionFailure`. */
export const ANALYTICS_CREATE_ERROR_CODES = ["refused", "offline", "unknown"] as const;
export type AnalyticsCreateErrorCode = (typeof ANALYTICS_CREATE_ERROR_CODES)[number];

/** How an action ended. `error_code` is a closed kind, never message text. */
export type AnalyticsOutcome =
    | { readonly result: "ok" }
    | {
          readonly result: "failed";
          readonly error_code: AnalyticsCreateErrorCode;
      };

export const ANALYTICS_FLAVORS = ["standard", "nightly", "preview"] as const;
export type AnalyticsFlavor = (typeof ANALYTICS_FLAVORS)[number];
export const ANALYTICS_AGENT_LOCATIONS = ["local", "remote"] as const;
export const ANALYTICS_ARCHES = ["arm64", "x64", "other"] as const;

/**
 * What kind of account an event belongs to. The desktop has no Happy relay
 * accounts, so it never says `happy_relay`.
 */
export const ANALYTICS_ACCOUNT_KINDS = [
    "happy_cloud",
    "team_server",
    "my_computer",
    "none",
] as const;
export type AnalyticsAccountKind = (typeof ANALYTICS_ACCOUNT_KINDS)[number];

/** The reader's role on a Happy Cloud server. */
export const ANALYTICS_MEMBER_ROLES = ["owner", "member"] as const;
export type AnalyticsMemberRole = (typeof ANALYTICS_MEMBER_ROLES)[number];

/** Carried by every desktop event. The `agent_*` fields describe the Happy Agent it happened on. */
export interface AnalyticsCommonProperties {
    readonly client: "desktop";
    readonly device_class: "desktop";
    /** Numbers only; null, and so left out, for a build whose version is not. */
    readonly app_version: string | null;
    /** Which build: what tells a preview from the release of the same numbers. */
    readonly flavor: AnalyticsFlavor;
    /** Where the desktop runs. */
    readonly os: AnalyticsDesktopOs;
    /** Major and minor only, e.g. `15.6` or `10.0`; null on Linux and older shells. */
    readonly os_version: string | null;
    /** The desktop app's own architecture; null on shells too old to say. */
    readonly arch: (typeof ANALYTICS_ARCHES)[number] | null;
    readonly agent_os: AnalyticsOs | null;
    readonly agent_location: (typeof ANALYTICS_AGENT_LOCATIONS)[number] | null;
    readonly happy_agent_version: string | null;
    /**
     * Who did it: an `H()` hash of the account's ids, or null for this
     * install's own ID, which the envelope puts in as the event leaves.
     */
    readonly happy_identity: string | null;
    readonly account_kind: AnalyticsAccountKind;
    /** An `H()` hash of the server or agent; null for a team server or no account. */
    readonly connection_hash: string | null;
    /** On a Happy Cloud server once read; null everywhere else. */
    readonly member_role: AnalyticsMemberRole | null;
}

/** The model fields `conversation_created` shares with `message_sent`. */
export interface AnalyticsModelProperties {
    /** The model's family, `other` for any model outside the table, null for the agent default. */
    readonly model_family: AnalyticsModelFamily | null;
    readonly model_provider_kind: AnalyticsProviderKind | null;
    /** The effort level sent; null is the model default. */
    readonly effort: AnalyticsEffort | null;
}

export const ANALYTICS_TARGETS = ["chief_of_staff", "bot", "session"] as const;
export type AnalyticsTarget = (typeof ANALYTICS_TARGETS)[number];

export const ANALYTICS_MESSAGE_SOURCES = ["chat", "new_session", "voice"] as const;
export const ANALYTICS_CONVERSATION_SOURCES = [
    "workspace",
    "command_palette",
    "shortcut",
    "voice",
] as const;
export const ANALYTICS_PROJECT_SOURCES = ["open_folder", "clone_repository"] as const;
export const ANALYTICS_BOT_SOURCES = ["sidebar", "voice"] as const;
/** Where a task was asked for: the sidebar's New task, or a voice call. */
export const ANALYTICS_TASK_SOURCES = ["sidebar", "voice"] as const;

/** What one Subscriptions card says about its assistant once its check settles. */
export const ANALYTICS_ASSISTANT_STATUSES = [
    "signed_in",
    "not_signed_in",
    "not_installed",
    "check_failed",
] as const;
export type AnalyticsAssistantStatus = (typeof ANALYTICS_ASSISTANT_STATUSES)[number];

export const ANALYTICS_ASSISTANTS = ["claude", "codex", "grok", "custom"] as const;
/** This computer's own setup, sent only once the welcome is behind it. */
export const ANALYTICS_LOCAL_SETUP_STEPS = [
    "setup",
    "sandbox",
    "subscriptions",
    "get_app",
] as const;
/**
 * Getting in: the welcome with its ways, and Happy Cloud's screens from
 * signing in to the account's servers, a new one, or its waitlist.
 */
export const ANALYTICS_GETTING_IN_STEPS = [
    "welcome",
    "sign_in",
    "email",
    "email_code",
    "servers",
    "interview",
    "create_server",
    "waitlist",
    "qr_sign_in",
    "invite",
    /** A team server's own sign-in, shown again once its session ended. */
    "server_sign_in",
] as const;
export type AnalyticsGettingInStep = (typeof ANALYTICS_GETTING_IN_STEPS)[number];
const INTERVIEW_AVATARS = ["founder", "happy"] as const;

/**
 * Why a first-run Setup attempt did not end with Happy Agent connected, by the
 * step that failed: never the message it failed with.
 */
export const ANALYTICS_SETUP_ERROR_CODES = [
    /** No Node runtime on this machine. */
    "node_missing",
    /** Fetching Happy Agent failed. */
    "download_failed",
    /** Selecting or starting the downloaded Happy Agent failed. */
    "start_failed",
    /** Happy Agent was started but did not answer in time. */
    "start_timeout",
    /** Happy Agent answered, but speaks a protocol this desktop cannot use. */
    "version_mismatch",
    /** Happy Agent is installed but could not be reached. */
    "connect_failed",
    /** The window could not read setup's own state from the app. */
    "state_unreadable",
    /** The window closed while setup was still working, with no failure seen. */
    "closed_during_setup",
] as const;
export type AnalyticsSetupErrorCode = (typeof ANALYTICS_SETUP_ERROR_CODES)[number];

/**
 * Where a `download_failed` stopped, as the shell coded it where the failure
 * was raised. Absent from shells too old to say.
 */
export const ANALYTICS_SETUP_ERROR_DETAILS = [
    "release_lookup_rate_limited",
    "release_lookup_failed",
    "release_unavailable",
    "network_unreachable",
    "transfer_interrupted",
    "transfer_timeout",
    "transfer_http_error",
    "integrity_mismatch",
    "disk_full",
    "filesystem_locked",
    "extract_failed",
    "install_lock_timeout",
    "unclassified",
] as const;
export type AnalyticsSetupErrorDetail = (typeof ANALYTICS_SETUP_ERROR_DETAILS)[number];

/** How much of the archive had arrived when a download failed, as a percentage band. */
export const ANALYTICS_TRANSFER_PERCENT_BUCKETS = [
    "none",
    "under_half",
    "over_half",
    "complete",
] as const;
export type AnalyticsTransferPercentBucket = (typeof ANALYTICS_TRANSFER_PERCENT_BUCKETS)[number];

/** What a shell that codes its download failures adds to a `download_failed`. */
export interface AnalyticsSetupDownloadFailure {
    readonly error_detail: AnalyticsSetupErrorDetail;
    /** Requests made for the archive, resumes included; 0 when it failed before asking. */
    readonly attempt_count: number;
    readonly transfer_percent_bucket: AnalyticsTransferPercentBucket;
}

/** How a phone pairs: through the Happy server (relay), or a direct connection over Tailcat. */
export const ANALYTICS_PAIRING_METHODS = ["relay", "direct"] as const;
export type AnalyticsMobilePairingMethod = (typeof ANALYTICS_PAIRING_METHODS)[number];

/** Which pairing page: first-run onboarding, or Settings → Mobile Access. */
export const ANALYTICS_PAIRING_SURFACES = ["onboarding", "mobile_access"] as const;
export type AnalyticsMobilePairingSurface = (typeof ANALYTICS_PAIRING_SURFACES)[number];

/** Why a pairing this window showed ended unlinked, from the pairing's own typed status. */
export const ANALYTICS_PAIRING_ERROR_CODES = [
    "expired",
    "rejected",
    "unavailable",
    "unknown",
] as const;
export type AnalyticsPairingErrorCode = (typeof ANALYTICS_PAIRING_ERROR_CODES)[number];

export const ANALYTICS_FAILURE_ACTIONS = [
    "retry",
    "switch_model",
    "new_chat",
    "ask_chief",
] as const;
export type AnalyticsFailureAction = (typeof ANALYTICS_FAILURE_ACTIONS)[number];

export const ANALYTICS_CONNECTION_CODES = [
    "unreachable",
    "auth_expired",
    "version_mismatch",
    "unknown",
] as const;
export type AnalyticsConnectionCode = (typeof ANALYTICS_CONNECTION_CODES)[number];

export const ANALYTICS_CONNECTION_OUTCOMES = [
    "recovered",
    "restarted",
    "gave_up",
    "backgrounded",
    "closed",
] as const;
export type AnalyticsConnectionOutcome = (typeof ANALYTICS_CONNECTION_OUTCOMES)[number];

/** Which screen showed an error the person saw: the desktop surfaces that report one. */
export const ANALYTICS_ERROR_AREAS = [
    "conversation_load",
    "message_send",
    "file_load",
    "diff_load",
    "update",
] as const;
export type AnalyticsErrorArea = (typeof ANALYTICS_ERROR_AREAS)[number];

/** Why a held sign-in ended without the person asking for it. */
export const ANALYTICS_SIGN_IN_LOSS_REASONS = [
    "refused",
    "server_refused",
    "refresh_unavailable",
    "address_changed",
    "server_unlisted",
] as const;

/** The code of the answer that ended it. */
export const ANALYTICS_SIGN_IN_LOSS_CODES = [
    "invalid_grant",
    "refresh_unavailable",
    "other",
] as const;

/** How a sign-in failed, from the shell's typed code, never its message. */
export const ANALYTICS_SIGN_IN_ERROR_CODES = [
    "invalid_address",
    "no_sign_in",
    "edge_blocked",
    "unreachable",
    "denied",
    "expired",
    "invalid_token",
    "rejected",
    "profile_required",
    "wrong_server",
    "rate_limited",
    "server_error",
    "invalid_response",
    "storage_failed",
    "unknown",
] as const;
export type AnalyticsSignInErrorCode = (typeof ANALYTICS_SIGN_IN_ERROR_CODES)[number];

/** The desktop's sign-ins: Happy Cloud's account, and a team server's. */
export const ANALYTICS_SIGN_IN_METHODS = ["happy_cloud", "team_server"] as const;
export type AnalyticsSignInMethod = (typeof ANALYTICS_SIGN_IN_METHODS)[number];

/**
 * The way Happy Cloud's account was signed in: a provider, a code sent by
 * email, or a code a phone already signed in scanned.
 */
export const ANALYTICS_SIGN_IN_PROVIDERS = [
    "apple",
    "google",
    "github",
    "email",
    "qr_code",
] as const;
export type AnalyticsSignInProvider = (typeof ANALYTICS_SIGN_IN_PROVIDERS)[number];

/**
 * Where a sign-in, or a step on the way in, began: the welcome with no account
 * here yet, adding another account, or an account whose session ended signed
 * in again.
 */
export const ANALYTICS_SIGN_IN_SURFACES = ["first_launch", "add_account", "sign_in_again"] as const;
export type AnalyticsSignInSurface = (typeof ANALYTICS_SIGN_IN_SURFACES)[number];

/** The ways the desktop's welcome offers: this computer, or Happy Cloud. */
export const ANALYTICS_WAYS = ["happy_cloud", "my_computer"] as const;
export type AnalyticsWay = (typeof ANALYTICS_WAYS)[number];

/** How a Happy Cloud server came to this app other than by creating it. */
export const ANALYTICS_JOIN_VIAS = ["invite_link", "sign_in"] as const;
export type AnalyticsJoinVia = (typeof ANALYTICS_JOIN_VIAS)[number];

/** Why a Happy Cloud server could not be added: the invitation's own reason, or the join's. */
export const ANALYTICS_JOIN_ERROR_CODES = [
    "expired",
    "revoked",
    "used_up",
    "already_accepted",
    "invalid",
    "email_mismatch",
    "unreachable",
    "unknown",
] as const;
export type AnalyticsJoinErrorCode = (typeof ANALYTICS_JOIN_ERROR_CODES)[number];

/** A Happy Cloud server's onboarding gate; one this client does not know is `unknown`. */
export const ANALYTICS_ONBOARDING_GATES = [
    "profile",
    "computer",
    "mobile_app",
    "inference",
    "plugins",
    "teammates",
    "payment_method",
    "payment",
    "unknown",
] as const;
export type AnalyticsOnboardingGate = (typeof ANALYTICS_ONBOARDING_GATES)[number];

/** Whose a gate is: the person's own (`member`), or the organization's (`server`). */
export const ANALYTICS_ONBOARDING_PARTS = ["person", "organization"] as const;
export type AnalyticsOnboardingPart = (typeof ANALYTICS_ONBOARDING_PARTS)[number];

export const ANALYTICS_GATE_BLOCKS = [
    "waiting_on_owner",
    "unavailable",
    "update_required",
] as const;
export type AnalyticsGateBlock = (typeof ANALYTICS_GATE_BLOCKS)[number];

/** Where a finished onboarding opens: the server's Chief of Staff, or home. */
export const ANALYTICS_LANDINGS = ["chief_of_staff", "home"] as const;
export type AnalyticsLanding = (typeof ANALYTICS_LANDINGS)[number];

export const ANALYTICS_INVITE_SURFACES = ["onboarding", "settings"] as const;
export type AnalyticsInviteSurface = (typeof ANALYTICS_INVITE_SURFACES)[number];

/**
 * The core screens: counted once per arrival, never again for the same one
 * within 5 seconds, and with no tap tracking on them.
 */
export const ANALYTICS_CORE_SCREENS = [
    "home",
    "conversation",
    "activity",
    "artifacts",
    "artifact",
    "handbook",
    "vault",
] as const;
export type AnalyticsCoreScreen = (typeof ANALYTICS_CORE_SCREENS)[number];

/**
 * Accounts, Settings and its pages, and every configuration sheet and dialog:
 * counted on every arrival, and where controls are recorded. The desktop has
 * no account switcher, its rail being always on screen, and its invites are
 * part of Members, so neither of those screens is listed.
 */
export const ANALYTICS_CONFIG_SCREENS = [
    "account_add",
    "account_remove_confirm",
    "sign_out_confirm",
    "settings",
    "settings_search",
    "settings_general",
    "settings_account",
    "settings_profile",
    "settings_appearance",
    "settings_language",
    "settings_agents",
    "settings_voice",
    "settings_data_storage",
    "settings_connection",
    "settings_privacy",
    "settings_about",
    "settings_changelog",
    "settings_backup",
    "settings_notifications",
    "settings_usage",
    "settings_system_monitor",
    "settings_billing",
    "settings_administration",
    "settings_danger_zone",
    "settings_file_tiers",
    "settings_secrets",
    "settings_secret",
    "settings_instructions",
    "settings_security_policy",
    "settings_policies",
    "settings_sharing",
    "settings_tunnels",
    "settings_repositories",
    "settings_mobile_access",
    "settings_browser",
    "settings_terminal",
    "settings_tools",
    "settings_this_computer",
    "settings_experimental",
    "settings_developer",
    "settings_support",
    "team_members",
    "member_profile",
    "teams",
    "team",
    "computers",
    "computer",
    "machine",
    "model_providers",
    "provider_accounts",
    "provider_account",
    "plugins",
    "plugin",
    "plugin_installation",
    "bot_settings",
    "channel_settings",
    "vault_settings",
    "connection_diagnostics",
    "troubleshoot",
    "provider_add",
    "provider_api_key",
    "provider_custom",
    "provider_subscription",
    "provider_sign_in",
    "provider_models",
    "provider_remove_confirm",
    "computer_add",
    "computer_rename",
    "computer_remove_confirm",
    "plugin_install",
    "plugin_configure",
    "plugin_remove_confirm",
    "invite_create",
    "invite_qr",
    "invite_revoke_confirm",
    "member_role",
    "member_remove_confirm",
    "team_create",
    "team_rename",
    "team_add_member",
    "team_delete_confirm",
    "server_rename",
    "secret_add",
    "secret_remove_confirm",
    "profile_photo",
    "agent_name",
    "agent_avatar",
    "payment_method_add",
    "credit_purchase",
    "spend_cap",
    "pair_phone",
    "phone_unpair_confirm",
    "backup_key",
    "tunnel_add",
    "repository_add",
    "enter_link",
    "pairing_confirm",
    "sign_in_browser",
    "unlock_account",
    "desktop_migration",
] as const;
export type AnalyticsConfigScreen = (typeof ANALYTICS_CONFIG_SCREENS)[number];

/** The screens `screen_viewed` names; any other sends nothing. */
export const ANALYTICS_SCREENS = [...ANALYTICS_CORE_SCREENS, ...ANALYTICS_CONFIG_SCREENS] as const;
export type AnalyticsScreen = AnalyticsCoreScreen | AnalyticsConfigScreen;

/** Every onboarding step the desktop shows. */
export type AnalyticsStep = (typeof ANALYTICS_LOCAL_SETUP_STEPS)[number] | AnalyticsGettingInStep;

/** The places where controls are recorded: everything but the core screens. */
export type AnalyticsTrackedPlace =
    | AnalyticsConfigScreen
    | `step_${AnalyticsStep}`
    | `gate_${AnalyticsOnboardingGate}`;

/**
 * Where a person can be: a screen, an onboarding step or gate, `other` for a
 * screen the catalog does not list, and `none` before the first arrival.
 */
export type AnalyticsPlace = AnalyticsCoreScreen | AnalyticsTrackedPlace | "other" | "none";

export const ANALYTICS_TRACKED_PLACES: readonly AnalyticsTrackedPlace[] = [
    ...ANALYTICS_CONFIG_SCREENS,
    ...[...ANALYTICS_LOCAL_SETUP_STEPS, ...ANALYTICS_GETTING_IN_STEPS].map(
        (step) => `step_${step}` as const,
    ),
    ...ANALYTICS_ONBOARDING_GATES.map((gate) => `gate_${gate}` as const),
];
export const ANALYTICS_PLACES: readonly AnalyticsPlace[] = [
    ...ANALYTICS_CORE_SCREENS,
    ...ANALYTICS_TRACKED_PLACES,
    "other",
    "none",
];

/** Whether a place is one where controls and configuration are recorded. */
export function analyticsPlaceTracked(place: AnalyticsPlace): place is AnalyticsTrackedPlace {
    return (ANALYTICS_TRACKED_PLACES as readonly string[]).includes(place);
}

/**
 * The controls `control_used` names, one vocabulary on every client: a generic
 * word wherever it means the same thing, else `<area>.<what>`.
 */
export const ANALYTICS_CONTROLS = [
    "back",
    "close",
    "swipe_dismiss",
    "cancel",
    "confirm",
    "continue",
    "done",
    "skip",
    "retry",
    "open",
    "more",
    "help",
    "learn_more",
    "copy",
    "share",
    "search",
    "refresh",
    "edit",
    "save",
    "remove",
    "terms",
    "privacy_policy",
    "setup.install",
    "setup.details",
    "sandbox.enable",
    "subscriptions.sign_in",
    "subscriptions.install",
    "subscriptions.check_again",
    "get_app.ios",
    "get_app.android",
    "get_app.pair",
    "welcome.happy_cloud",
    "welcome.my_computer",
    "welcome.team_server",
    "welcome.self_hosted",
    "welcome.scan_code",
    "welcome.enter_link",
    "welcome.restore_account",
    "welcome.custom_server",
    "welcome.toggle",
    "sign_in.apple",
    "sign_in.google",
    "sign_in.github",
    "sign_in.email",
    "sign_in.test_account",
    "sign_in.other_account",
    "sign_in.open_browser",
    "email.send_code",
    "email_code.verify",
    "email_code.resend",
    "email_code.change_email",
    "servers.open",
    "servers.create",
    "servers.join_code",
    "servers.scan",
    "servers.paste_link",
    "servers.sign_out",
    "create_server.create",
    "waitlist.check_again",
    "waitlist.switch_account",
    "install_desktop.copy_link",
    "install_desktop.share_link",
    "install_desktop.scan",
    "install_desktop.enter_link",
    "install_desktop.continue_on_phone",
    "pair.scan",
    "pair.enter_link",
    "pair.torch",
    "pair.camera_settings",
    "pair.emoji_match",
    "pair.emoji_mismatch",
    "server_sign_in.continue",
    "server_sign_in.sign_in",
    "qr_sign_in.approve",
    "invite.accept",
    "invite.decline",
    "invite.switch_account",
    "profile.save",
    "profile.photo",
    "restore_account.scan",
    "restore_account.enter_key",
    "custom_server.save",
    "custom_server.reset",
    "unlock.retry",
    "unlock.remove",
    "gate.continue",
    "gate.profile.save",
    "gate.profile.photo",
    "gate.profile.skip",
    "gate.computer.add",
    "gate.computer.copy_command",
    "gate.computer.skip",
    "gate.mobile_app.download",
    "gate.mobile_app.pair",
    "gate.mobile_app.notifications",
    "gate.mobile_app.skip",
    "gate.inference.connect",
    "gate.inference.skip",
    "gate.plugins.install",
    "gate.plugins.configure",
    "gate.plugins.skip",
    "gate.teammates.copy_link",
    "gate.teammates.send_email",
    "gate.teammates.skip",
    "gate.payment_method.add",
    "gate.payment_method.skip",
    "gate.payment.buy",
    "gate.payment.skip",
    "gate.sign_out",
    "account.switch",
    "account.add",
    "account.remove",
    "account.sign_out",
    "account.sign_in_again",
    "profile.edit_name",
    "profile.edit_photo",
    "agent.edit_name",
    "agent.edit_avatar",
    "provider.add",
    "provider.connect",
    "provider.disconnect",
    "provider.sign_in",
    "provider.sign_out",
    "provider.models",
    "provider.set_default",
    "computer.add",
    "computer.copy_command",
    "computer.rename",
    "computer.remove",
    "computer.restart",
    "computer.monitor",
    "plugin.install",
    "plugin.uninstall",
    "plugin.enable",
    "plugin.disable",
    "plugin.configure",
    "plugin.add_installation",
    "invite.create_link",
    "invite.send_email",
    "invite.copy_link",
    "invite.show_qr",
    "invite.revoke",
    "member.open",
    "member.change_role",
    "member.remove",
    "team.create",
    "team.rename",
    "team.delete",
    "team.add_member",
    "team.remove_member",
    "server.rename",
    "secret.add",
    "secret.remove",
    "policy.edit",
    "policy.save",
    "phone.pair",
    "phone.unpair",
    "notifications.system_settings",
    "notifications.test",
    "billing.add_payment_method",
    "billing.buy_credit",
    "billing.open_portal",
    "billing.spend_cap",
    "backup.show_key",
    "backup.copy_key",
    "data.clear_cache",
    "connection.diagnose",
    "tunnel.add",
    "tunnel.remove",
    "repository.add",
    "repository.remove",
    "about.whats_new",
    "about.github",
    "about.report_issue",
    "about.terms",
    "about.privacy",
    "about.eula",
    "setting.analytics",
    "setting.notifications",
    "setting.notification_kind",
    "setting.theme",
    "setting.language",
    "setting.animated_avatars",
    "setting.shimmer_low_power",
    "setting.group_tool_calls",
    "setting.show_thinking",
    "setting.highlight_subtasks",
    "setting.hide_projects",
    "setting.dictation_opens_task",
    "setting.multilingual_dictation",
    "setting.chat_pages",
    "setting.context_ring",
    "setting.subtle_send",
    "setting.voice",
    "setting.default_model",
    "setting.default_effort",
    "setting.permission_mode",
    "setting.default_computer",
    "setting.sandbox",
    "setting.launch_at_login",
    "setting.auto_update",
    "setting.mobile_access",
    "setting.direct_connection",
    "setting.experiment",
    "chat.complete",
    "chat.step_start",
    "chat.step_cancel",
    "chat.handoff_open",
    "chat.import_found",
    "chat.open_link",
    "chat.play_video",
] as const;
export type AnalyticsControl = (typeof ANALYTICS_CONTROLS)[number];

/** One change to configuration the person asked for. */
export const ANALYTICS_CONFIG_ACTIONS = [
    "provider_connect",
    "provider_disconnect",
    "provider_sign_in",
    "provider_sign_out",
    "provider_models_change",
    "provider_default_change",
    "computer_add",
    "computer_rename",
    "computer_remove",
    "computer_restart",
    "plugin_install",
    "plugin_uninstall",
    "plugin_enable",
    "plugin_disable",
    "plugin_configure",
    "invite_link_create",
    "invite_email_send",
    "invite_revoke",
    "member_role_change",
    "member_remove",
    "team_create",
    "team_rename",
    "team_delete",
    "team_member_add",
    "team_member_remove",
    "account_remove",
    "account_sign_out",
    "phone_unpair",
    "notification_enable",
    "notification_disable",
    "analytics_enable",
    "profile_save",
    "profile_photo_change",
    "agent_name_change",
    "agent_avatar_change",
    "server_rename",
    "secret_add",
    "secret_remove",
    "policy_save",
    "payment_method_add",
    "credit_purchase",
    "spend_cap_change",
    "setting_save",
    "assistant_sign_in",
    "tunnel_add",
    "tunnel_remove",
    "tunnel_rename",
    "tunnel_route_add",
    "tunnel_route_remove",
    "repository_edit",
    "server_delete",
    "server_leave",
    "team_permission_change",
    "account_switch",
    "billing_portal_open",
    "repository_add",
    "repository_remove",
    "backup_key_show",
    "custom_server_save",
] as const;
export type AnalyticsConfigAction = (typeof ANALYTICS_CONFIG_ACTIONS)[number];

/** Why a configuration change failed: the shared error codes, and the ones only a change meets. */
export const ANALYTICS_CONFIG_ERROR_CODES = [
    "offline",
    "timeout",
    "unauthorized",
    "forbidden",
    "not_found",
    "conflict",
    "too_large",
    "rate_limited",
    "server_error",
    "refused",
    "version_mismatch",
    "invalid_response",
    "unsupported",
    "invalid_input",
    "invalid_credential",
    "already_exists",
    "limit_reached",
    "payment_required",
    "system_denied",
    "storage_failed",
    "browser_failed",
    "unknown",
] as const;
export type AnalyticsConfigErrorCode = (typeof ANALYTICS_CONFIG_ERROR_CODES)[number];

/** Where a configuration change began: a step or gate, Settings or a configuration page, or elsewhere. */
export const ANALYTICS_CONFIG_SURFACES = ["onboarding", "settings", "other"] as const;
export type AnalyticsConfigSurface = (typeof ANALYTICS_CONFIG_SURFACES)[number];

/** How a step or gate was left unfinished; a window has no sheet to swipe down. */
export const ANALYTICS_LEAVINGS = ["back", "close", "signed_out", "account_switched"] as const;
export type AnalyticsLeaving = (typeof ANALYTICS_LEAVINGS)[number];

export const ANALYTICS_CONVERSATION_KINDS = ["chief_of_staff", "bot", "task", "session"] as const;
export type AnalyticsConversationKind = (typeof ANALYTICS_CONVERSATION_KINDS)[number];

export const ANALYTICS_ARTIFACT_TYPES = [
    "markdown",
    "html",
    "gen_ui",
    "image",
    "video",
    "document",
] as const;
export type AnalyticsArtifactType = (typeof ANALYTICS_ARTIFACT_TYPES)[number];

/** What the signup chat asked for, by the kind of input it showed. */
export const ANALYTICS_CHAT_PROMPTS = ["text", "options", "step", "theme", "complete"] as const;
export type AnalyticsChatPrompt = (typeof ANALYTICS_CHAT_PROMPTS)[number];

/** The setup step on one of the chat's cards, by its gate; one not listed is `unknown`. */
export const ANALYTICS_CHAT_STEPS = [
    "profile",
    "computer",
    "mobile_app",
    "notifications",
    "inference",
    "plugins",
    "teammates",
    "payment_method",
    "payment",
    "unknown",
] as const;
export type AnalyticsChatStep = (typeof ANALYTICS_CHAT_STEPS)[number];

/** What the agent put first on a card. */
export const ANALYTICS_CHAT_FOCUSES = ["github", "gitlab", "claude", "chatgpt"] as const;
export type AnalyticsChatFocus = (typeof ANALYTICS_CHAT_FOCUSES)[number];

/** A question's fixed subject, as the server names it; one not listed is `other`. */
export const ANALYTICS_CHAT_TOPICS = [
    "space_kind",
    "team_size",
    "private_tasks",
    "work",
    "website",
    "ai_account",
    "theme",
    "server_name",
    "assistant_name",
    "avatar_style",
    "avatar_pick",
    "code_host",
    "heard_from",
    "other",
] as const;
export type AnalyticsChatTopic = (typeof ANALYTICS_CHAT_TOPICS)[number];

/** The options an answer may name; any other option's ID is `unlisted`. */
export const ANALYTICS_CHAT_ANSWERS = [
    "just_me",
    "shared",
    "team_2_99",
    "team_100_999",
    "team_1000_plus",
    "yes",
    "no",
    "engineer",
    "founder",
    "product_design",
    "student",
    "hobby",
    "no_website",
    "claude",
    "chatgpt",
    "github",
    "gitlab",
    "neither",
    "friend",
    "x",
    "search",
    "youtube",
    "community",
    "use_this",
    "try_another",
    "change_style",
    "type_my_own",
    "skip",
    "other",
    "unlisted",
] as const;
export type AnalyticsChatAnswer = (typeof ANALYTICS_CHAT_ANSWERS)[number];

/** The looks the chat's theme picker offers. */
export const ANALYTICS_CHAT_THEMES = ["system", "light", "dark"] as const;
export type AnalyticsChatTheme = (typeof ANALYTICS_CHAT_THEMES)[number];

/** How a prompt of the signup chat was answered. */
export const ANALYTICS_CHAT_HOWS = [
    "option",
    "options",
    "text",
    "theme",
    "step_done",
    "step_skipped",
] as const;
export type AnalyticsChatHow = (typeof ANALYTICS_CHAT_HOWS)[number];

/** Why the signup chat could not go on. The desktop has no word for a stalled agent. */
export const ANALYTICS_CHAT_FAILED_ACTIONS = ["read", "answer", "complete", "connect"] as const;
export type AnalyticsChatFailedAction = (typeof ANALYTICS_CHAT_FAILED_ACTIONS)[number];

/** What every event of the signup chat says of the opening it happened in. */
interface AnalyticsChatOpening {
    readonly surface: AnalyticsSignInSurface;
    readonly interview_avatar?: (typeof INTERVIEW_AVATARS)[number];
}

/** What a prompt of the signup chat was, never a word of it. */
interface AnalyticsChatPromptAbout {
    /** Absent for a card, Complete, and a question the server gave no topic. */
    readonly topic?: AnalyticsChatTopic;
    /** For `step` only, as is `focus`. */
    readonly step?: AnalyticsChatStep;
    readonly focus?: AnalyticsChatFocus;
    /** For `options` only. */
    readonly option_count?: number;
    /** Its place among the prompts this opening showed, from 1. */
    readonly prompt_index: number;
}

const SETUP_KINDS = ["plugin", "secret", "mixed"] as const;
const SETUP_OPTIONS = [
    "plugin",
    "plugin_configure",
    "secret",
    "cluster_secret",
    "link",
    "other",
] as const;
const SETUP_POSITIONS = ["first", "second", "third", "fourth", "later"] as const;
const SETUP_STEPS = [
    "install_opened",
    "configure_opened",
    "fields_selected",
    "oauth_selected",
    "guide_opened",
    "oauth_link",
    "oauth_browser",
    "next_step",
    "sign_in_required",
    "active",
    "blocked",
    "closed",
    "form_opened",
    "open_failed",
    "save_started",
    "save_failed",
    "saved",
] as const;
interface SetupOption {
    readonly setup_kind: (typeof SETUP_KINDS)[number];
    readonly option_kind: (typeof SETUP_OPTIONS)[number];
    readonly position: (typeof SETUP_POSITIONS)[number];
}

/** Event-specific properties, by event name. */
export interface AnalyticsEvents {
    readonly setup_card_shown: { readonly setup_kind: SetupOption["setup_kind"] };
    readonly setup_option_shown: SetupOption;
    readonly setup_option_clicked: SetupOption;
    readonly setup_step: {
        readonly setup_kind: "plugin" | "secret";
        readonly step: (typeof SETUP_STEPS)[number];
    };
    readonly app_crashed: {
        readonly process: "renderer" | "app";
        readonly reason: "crash" | "oom" | "killed" | "launch_failed" | "integrity" | "unknown";
        readonly crashed_version: string | null;
    };
    readonly app_opened: {
        /** Every desktop launch is a cold start: the renderer has no background state. */
        readonly is_cold_start: true;
    };
    /** An onboarding step came on top, once per arrival. */
    readonly onboarding_step_viewed: (
        | { readonly step: (typeof ANALYTICS_LOCAL_SETUP_STEPS)[number] }
        | { readonly step: AnalyticsGettingInStep; readonly surface: AnalyticsSignInSurface }
    ) & {
        readonly interview_avatar?: (typeof INTERVIEW_AVATARS)[number];
        /** The place on top just before this arrival. */
        readonly previous_screen: AnalyticsPlace;
    };
    readonly onboarding_setup_result: (
        | { readonly result: "ok" }
        | ({
              readonly result: "failed";
              readonly error_code: AnalyticsSetupErrorCode;
          } & Partial<AnalyticsSetupDownloadFailure>)
    ) & {
        /** From the Setup step first showing in this window to its end. */
        readonly duration: AnalyticsDuration;
    };
    readonly onboarding_assistant_status: {
        readonly assistant: (typeof ANALYTICS_ASSISTANTS)[number];
        /** For `custom`, `signed_in` means a valid custom configuration. */
        readonly status: AnalyticsAssistantStatus;
        /**
         * The command was found only on a PATH entry added after the shell
         * started, or at its installer's default location; false for `custom`
         * and for an assistant that is not installed.
         */
        readonly path_refreshed: boolean;
    };
    readonly onboarding_mobile: { readonly action: "paired" | "skipped" };
    /**
     * Empty: the desktop's own local setup reached its end. Otherwise a Happy
     * Cloud server's onboarding ended, `POST /v0/onboarding/complete` answering.
     */
    readonly onboarding_completed:
        | Readonly<Record<never, never>>
        | {
              /** `organization` when the walk had a server-scope gate. */
              readonly part: AnalyticsOnboardingPart;
              readonly lands_on: AnalyticsLanding;
              readonly interview_avatar?: (typeof INTERVIEW_AVATARS)[number];
              /** From the walk's first gate on screen here; absent when none showed. */
              readonly duration?: AnalyticsDuration;
          };
    /** The signup chat asked something new, on screen: once per question and opening. */
    readonly onboarding_chat_prompt_shown: AnalyticsChatOpening &
        AnalyticsChatPromptAbout & {
            readonly prompt: AnalyticsChatPrompt;
            /** For `options` only, as is `has_text`. */
            readonly is_multiple?: boolean;
            readonly has_text?: boolean;
            /** How long the agent kept the person waiting for it. */
            readonly wait?: AnalyticsDuration;
        };
    /** The server took this window's answer to a prompt, once per answer. */
    readonly onboarding_chat_prompt_answered: AnalyticsChatOpening &
        AnalyticsChatPromptAbout & {
            readonly prompt: Exclude<AnalyticsChatPrompt, "complete">;
            readonly how: AnalyticsChatHow;
            /** For how `option` only, as is `option_index`, from 1. */
            readonly answer?: AnalyticsChatAnswer;
            readonly option_index?: number;
            /** For how `options` only. */
            readonly picked_count?: number;
            /** For how `theme` only. */
            readonly theme?: AnalyticsChatTheme;
            /** From the prompt showing to the person's press, not the server's word. */
            readonly duration: AnalyticsDuration;
        };
    /** The signup chat could not go on and said so, once per episode. */
    readonly onboarding_chat_failed: AnalyticsChatOpening & {
        readonly action: AnalyticsChatFailedAction;
        readonly error_code?: AnalyticsErrorCode;
        readonly prompt?: AnalyticsChatPrompt;
        readonly step?: AnalyticsChatStep;
    };
    /** The server completed the signup chat after Complete was pressed here. */
    readonly onboarding_chat_completed: AnalyticsChatOpening & {
        readonly duration: AnalyticsDuration;
        readonly prompt_count: number;
    };
    /** The person continued from a welcome with one of its ways. */
    readonly onboarding_way_chosen: {
        readonly way: AnalyticsWay;
        /** `add_account` for the sidebar's "+", or a welcome shown again with no usable account. */
        readonly surface: "first_launch" | "add_account";
    };
    /** A sign-in succeeded, and the account is kept on this device. */
    readonly sign_in_completed: {
        readonly method: AnalyticsSignInMethod;
        /**
         * Happy Cloud: whether the servers listed right after signing in were
         * none; omitted when the flow listed none.
         */
        readonly is_new_account?: boolean;
        readonly surface: AnalyticsSignInSurface;
        /** Happy Cloud's, when the way it was signed in is known. */
        readonly sign_in_provider?: AnalyticsSignInProvider;
    };
    /** The person began a sign-in: a provider pressed, an email code sent, or a phone's code shown. */
    readonly sign_in_started: {
        readonly method: "happy_cloud";
        readonly surface: AnalyticsSignInSurface;
        readonly sign_in_provider?: AnalyticsSignInProvider;
    };
    /** A sign-in failed; leaving it is `sign_in_cancelled`. */
    readonly sign_in_failed: {
        readonly method: AnalyticsSignInMethod;
        readonly error_code: AnalyticsSignInErrorCode;
        /** Happy Cloud's, when the way it was signed in is known. */
        readonly sign_in_provider?: AnalyticsSignInProvider;
    };
    /** A sign-in this device held ended without the person asking for it. */
    readonly sign_in_lost: {
        readonly reason: (typeof ANALYTICS_SIGN_IN_LOSS_REASONS)[number];
        /** The answer that ended it; null when none did. */
        readonly http_status: number | null;
        readonly error_code: (typeof ANALYTICS_SIGN_IN_LOSS_CODES)[number] | null;
        /** The sign-ins lost in the minute up to this one, itself included. */
        readonly recent_count: number;
        /** The native app's version, which holds the sign-ins. */
        readonly shell_version: string | null;
    };
    /** A sign-in that was begun was left before it ended. */
    readonly sign_in_cancelled: {
        readonly method: "happy_cloud";
        readonly surface: AnalyticsSignInSurface;
        readonly sign_in_provider?: AnalyticsSignInProvider;
    };
    /** Creating a Happy Cloud server was answered, from the request to its answer. */
    readonly cloud_delivery_changed: {
        readonly outcome: "pending" | "confirmed" | "failed";
        readonly duration: AnalyticsDuration;
    };
    readonly cloud_recovery_completed: { readonly duration: AnalyticsDuration };
    readonly cloud_sync_failed: { readonly surface: "home" | "chat" };
    readonly cloud_server_created: AnalyticsOutcome & { readonly duration: AnalyticsDuration };
    /** A Happy Cloud server was added to this app, other than by creating it. */
    readonly cloud_server_joined: { readonly via: AnalyticsJoinVia };
    /** Adding a Happy Cloud server other than by creating it did not work. */
    readonly cloud_server_join_failed: {
        readonly via: AnalyticsJoinVia;
        readonly error_code: AnalyticsJoinErrorCode;
    };
    /** The notice that a waitlisted Happy Cloud server let its member in came on screen. */
    readonly cloud_waitlist_notice_shown: Record<string, never>;
    /** That notice was pressed, opening the server's setup. */
    readonly cloud_waitlist_notice_opened: Record<string, never>;
    /** That notice was dismissed with its close control. */
    readonly cloud_waitlist_notice_dismissed: Record<string, never>;
    /** A server onboarding gate came on screen, once per arrival. */
    readonly onboarding_gate_viewed: {
        readonly gate: AnalyticsOnboardingGate;
        readonly part: AnalyticsOnboardingPart;
        readonly requirement: "required" | "optional";
        /** The place on top just before this arrival. */
        readonly previous_screen: AnalyticsPlace;
    };
    /** The person finished or skipped a gate and the server took it. */
    readonly onboarding_gate_completed: {
        readonly gate: AnalyticsOnboardingGate;
        readonly part: AnalyticsOnboardingPart;
        readonly outcome: "done" | "skipped";
        /** From the gate's last `onboarding_gate_viewed` here. */
        readonly duration: AnalyticsDuration;
        /** The inference gate's provider connected; absent elsewhere and when skipped. */
        readonly provider_kind?: AnalyticsProviderKind;
    };
    /** A gate came on screen that the person cannot pass, once per arrival. */
    readonly onboarding_gate_blocked: {
        readonly gate: AnalyticsOnboardingGate;
        readonly reason: AnalyticsGateBlock;
    };
    /** The server took a new invite: one per request, never a count of addresses. */
    readonly invite_created: {
        readonly method: "link" | "email";
        readonly role: AnalyticsMemberRole;
        readonly surface: AnalyticsInviteSurface;
    };
    /** A screen became the top one, once per arrival. */
    readonly screen_viewed: {
        readonly screen: AnalyticsScreen;
        /** The place on top just before this arrival. */
        readonly previous_screen: AnalyticsPlace;
        /** For `conversation` only. */
        readonly conversation_kind?: AnalyticsConversationKind;
        /** For `artifact` only, and only a type the catalog names. */
        readonly artifact_type?: AnalyticsArtifactType;
    };
    /** The person opened another account than the one on screen. */
    readonly account_switched: {
        readonly from_kind: AnalyticsAccountKind;
        readonly to_kind: AnalyticsAccountKind;
    };
    /** A phone pairing page showed its Relay | Direct choice. */
    readonly mobile_pairing_options_shown: {
        readonly options: "relay_direct";
        /** The method selected as it showed: the person's choice, else Direct. */
        readonly default_method: AnalyticsMobilePairingMethod;
        readonly surface: AnalyticsMobilePairingSurface;
    };
    readonly mobile_pairing_option_selected: {
        readonly from: AnalyticsMobilePairingMethod;
        readonly to: AnalyticsMobilePairingMethod;
        readonly surface: AnalyticsMobilePairingSurface;
    };
    /** A pairing this window showed linked a phone. */
    readonly mobile_pairing_completed: { readonly method: AnalyticsMobilePairingMethod };
    /** A pairing this window showed ended unlinked: no code, an error, or emoji that did not match. */
    readonly mobile_pairing_failed: {
        readonly method: AnalyticsMobilePairingMethod;
        readonly error_code: AnalyticsPairingErrorCode;
    };
    /** A pairing in progress was left: its page closed or skipped, or the other method chosen. */
    readonly mobile_pairing_cancelled: { readonly method: AnalyticsMobilePairingMethod };
    readonly conversation_created: AnalyticsModelProperties & {
        readonly source: (typeof ANALYTICS_CONVERSATION_SOURCES)[number];
    };
    readonly project_added: {
        readonly source: (typeof ANALYTICS_PROJECT_SOURCES)[number];
    } & AnalyticsOutcome;
    readonly workspace_created: AnalyticsOutcome;
    readonly bot_created: {
        readonly source: (typeof ANALYTICS_BOT_SOURCES)[number];
    } & AnalyticsOutcome;
    readonly task_created: {
        readonly source: (typeof ANALYTICS_TASK_SOURCES)[number];
    } & AnalyticsOutcome;
    /**
     * One event across phone and desktop with the same property names; the
     * denominator for failure rates.
     */
    readonly message_sent: AnalyticsModelProperties & {
        readonly source: (typeof ANALYTICS_MESSAGE_SOURCES)[number];
        readonly target: AnalyticsTarget | null;
        readonly session_client: "happy_agent" | null;
        /** `chief_of_staff` for that system bot; null for every other conversation. */
        readonly bot_system_key: "chief_of_staff" | null;
        /** 0 top-level conversation or bot, 1 subtask, 2 sub-subtask, …; null when unknown. */
        readonly task_depth: number | null;
        readonly has_attachment: boolean;
        /** Sent while the agent was still working on the conversation. */
        readonly is_steering: boolean;
    };
    /** A failed agent turn's card was shown, fresh, in the focused conversation. */
    readonly chat_failure_shown: {
        readonly kind: AnalyticsFailureKind;
        /** The failing provider's kind; null when the failure names no single provider. */
        readonly provider_kind: AnalyticsProviderKind | null;
        readonly target: AnalyticsTarget;
        readonly session_client: "happy_agent";
        /** The turn ran on a routing pool. */
        readonly is_pool: boolean;
        /** The code a `provider_error` came with; null when it named none, and for other kinds. */
        readonly provider_error_code: AnalyticsProviderErrorCode | null;
    };
    readonly chat_failure_action_clicked: {
        readonly kind: AnalyticsFailureKind;
        readonly action: AnalyticsFailureAction;
    };
    /** The active Happy Agent was out of reach for 10 s or more while the window showed. */
    readonly agent_connection_lost: {
        readonly transport: (typeof ANALYTICS_AGENT_LOCATIONS)[number];
        readonly code: AnalyticsConnectionCode;
        readonly outcome: AnalyticsConnectionOutcome;
        readonly duration: AnalyticsDuration;
        /** The full-window "Happy is in a broken state" screen showed during it. */
        readonly is_recovery_screen_shown: boolean;
    };
    readonly error_shown: {
        readonly area: AnalyticsErrorArea;
        readonly code: AnalyticsErrorCode;
    };
    /** The person used a control on an onboarding, account, Settings or configuration place. */
    readonly control_used: {
        readonly screen: AnalyticsTrackedPlace | "account_switcher";
        readonly control: AnalyticsControl;
        /** For `open`: where it leads. */
        readonly target?: AnalyticsPlace;
        /** For a `setting.*` switch: its new state. */
        readonly is_on?: boolean;
        /** For a control naming one vendor. */
        readonly provider_kind?: AnalyticsProviderKind;
        /** On a gate, or a sheet a gate opened. */
        readonly gate?: AnalyticsOnboardingGate;
        /** On a getting-in step, as its `onboarding_step_viewed` says. */
        readonly surface?: AnalyticsSignInSurface;
        /** In the signup chat only: the setup card it is on. */
        readonly step?: AnalyticsChatStep;
    };
    /** The person began one change to configuration. */
    readonly config_started: AnalyticsConfigChange;
    /** That change ended, once: taken, refused, or left unfinished. */
    readonly config_ended: AnalyticsConfigChange &
        (
            | { readonly result: "ok" | "cancelled" }
            | { readonly result: "failed"; readonly error_code: AnalyticsConfigErrorCode }
        ) & {
            /** From its `config_started`. */
            readonly duration: AnalyticsDuration;
        };
    /** An onboarding step or a server's gate was left unfinished. */
    readonly onboarding_left: (
        | {
              readonly step: AnalyticsStep;
              /** On a getting-in step, as its `onboarding_step_viewed` says. */
              readonly surface?: AnalyticsSignInSurface;
          }
        | {
              readonly gate: AnalyticsOnboardingGate;
              readonly part: AnalyticsOnboardingPart;
              /** Leaving ended the server's onboarding, rather than going back a gate. */
              readonly is_walk_ended: boolean;
          }
    ) & {
        readonly how: AnalyticsLeaving;
        /** From the step's or gate's latest arrival. */
        readonly duration: AnalyticsDuration;
    };
}

/** What `config_started` and `config_ended` say about one change. */
export interface AnalyticsConfigChange {
    readonly action: AnalyticsConfigAction;
    readonly surface: AnalyticsConfigSurface;
    /** The place it was started from. */
    readonly screen: AnalyticsTrackedPlace | "account_switcher";
    /** For a provider's change, or an assistant's sign-in. */
    readonly provider_kind?: AnalyticsProviderKind;
    /** On a gate, or a sheet a gate opened. */
    readonly gate?: AnalyticsOnboardingGate;
}

export type AnalyticsEventName = keyof AnalyticsEvents;

/** What one `track` call sends: the common fields and that event's own. */
export type AnalyticsEventProperties<E extends AnalyticsEventName> = AnalyticsCommonProperties &
    AnalyticsEvents[E];

/** How one property's value is checked as an event leaves, as `catalog.json` states it. */
export type AnalyticsPropertyRule = (
    | { readonly type: "enum"; readonly values: readonly string[] }
    | {
          readonly type: "bool" | "count" | "version" | "os_version" | "hash" | "happy_identity";
      }
) & { readonly nullable?: true; readonly optional?: true };

type AllKeys<T> = T extends unknown ? keyof T : never;

/** Every property of `T`, each with its rule. */
type AnalyticsPropertyRules<T> = { readonly [P in AllKeys<T>]-?: AnalyticsPropertyRule };

const oneOf = (values: readonly string[]) => ({ type: "enum", values }) as const;
const nullable = <R extends AnalyticsPropertyRule>(rule: R) =>
    ({ ...rule, nullable: true }) as const;
const optional = <R extends AnalyticsPropertyRule>(rule: R) =>
    ({ ...rule, optional: true }) as const;
const BOOL = { type: "bool" } as const;
const COUNT = { type: "count" } as const;
const MODEL_RULES = {
    model_family: nullable(oneOf(ANALYTICS_MODEL_FAMILIES)),
    model_provider_kind: nullable(oneOf(ANALYTICS_PROVIDER_KINDS)),
    effort: nullable(oneOf(ANALYTICS_EFFORTS)),
} as const;
/** Sent with every arrival, though the catalog lets an older client leave it out. */
const PREVIOUS_SCREEN = optional(oneOf(ANALYTICS_PLACES));
const SETUP_OPTION_RULES = {
    setup_kind: oneOf(SETUP_KINDS),
    option_kind: oneOf(SETUP_OPTIONS),
    position: oneOf(SETUP_POSITIONS),
} as const;
const CONFIG_RULES = {
    action: oneOf(ANALYTICS_CONFIG_ACTIONS),
    surface: oneOf(ANALYTICS_CONFIG_SURFACES),
    screen: oneOf([...ANALYTICS_TRACKED_PLACES, "account_switcher"]),
    provider_kind: optional(oneOf(ANALYTICS_PROVIDER_KINDS)),
    gate: optional(oneOf(ANALYTICS_ONBOARDING_GATES)),
} as const;
const CHAT_OPENING_RULES = {
    surface: oneOf(ANALYTICS_SIGN_IN_SURFACES),
    interview_avatar: optional(oneOf(INTERVIEW_AVATARS)),
} as const;
const CHAT_PROMPT_RULES = {
    topic: optional(oneOf(ANALYTICS_CHAT_TOPICS)),
    step: optional(oneOf(ANALYTICS_CHAT_STEPS)),
    focus: optional(oneOf(ANALYTICS_CHAT_FOCUSES)),
    option_count: optional(COUNT),
    prompt_index: COUNT,
} as const;
const OUTCOME_RULES = {
    result: oneOf(["ok", "failed"]),
    error_code: optional(oneOf(ANALYTICS_CREATE_ERROR_CODES)),
} as const;

export const ANALYTICS_COMMON_RULES: AnalyticsPropertyRules<AnalyticsCommonProperties> = {
    client: oneOf(["desktop"]),
    device_class: oneOf(["desktop"]),
    app_version: { type: "version" },
    flavor: oneOf(ANALYTICS_FLAVORS),
    os: oneOf(ANALYTICS_DESKTOP_OS),
    os_version: nullable({ type: "os_version" }),
    arch: nullable(oneOf(ANALYTICS_ARCHES)),
    agent_os: nullable(oneOf(ANALYTICS_AGENT_OS)),
    agent_location: nullable(oneOf(ANALYTICS_AGENT_LOCATIONS)),
    happy_agent_version: nullable({ type: "version" }),
    happy_identity: { type: "happy_identity" },
    account_kind: oneOf(ANALYTICS_ACCOUNT_KINDS),
    connection_hash: nullable({ type: "hash" }),
    member_role: nullable(oneOf(ANALYTICS_MEMBER_ROLES)),
};

/** Each event's own properties and their rules. */
export const ANALYTICS_EVENT_RULES: {
    readonly [E in AnalyticsEventName]: AnalyticsPropertyRules<AnalyticsEvents[E]>;
} = {
    setup_card_shown: { setup_kind: oneOf(SETUP_KINDS) },
    setup_option_shown: SETUP_OPTION_RULES,
    setup_option_clicked: SETUP_OPTION_RULES,
    setup_step: { setup_kind: oneOf(["plugin", "secret"]), step: oneOf(SETUP_STEPS) },
    app_crashed: {
        process: oneOf(["renderer", "app"]),
        reason: oneOf(["crash", "oom", "killed", "launch_failed", "integrity", "unknown"]),
        crashed_version: nullable({ type: "version" }),
    },
    app_opened: { is_cold_start: BOOL },
    onboarding_step_viewed: {
        step: oneOf([...ANALYTICS_LOCAL_SETUP_STEPS, ...ANALYTICS_GETTING_IN_STEPS]),
        interview_avatar: optional(oneOf(INTERVIEW_AVATARS)),
        surface: optional(oneOf(ANALYTICS_SIGN_IN_SURFACES)),
        previous_screen: PREVIOUS_SCREEN,
    },
    onboarding_setup_result: {
        result: oneOf(["ok", "failed"]),
        error_code: optional(oneOf(ANALYTICS_SETUP_ERROR_CODES)),
        error_detail: optional(oneOf(ANALYTICS_SETUP_ERROR_DETAILS)),
        attempt_count: optional(COUNT),
        transfer_percent_bucket: optional(oneOf(ANALYTICS_TRANSFER_PERCENT_BUCKETS)),
        duration: oneOf(ANALYTICS_DURATIONS),
    },
    onboarding_assistant_status: {
        assistant: oneOf(ANALYTICS_ASSISTANTS),
        status: oneOf(ANALYTICS_ASSISTANT_STATUSES),
        path_refreshed: BOOL,
    },
    onboarding_mobile: { action: oneOf(["paired", "skipped"]) },
    onboarding_completed: {
        part: optional(oneOf(ANALYTICS_ONBOARDING_PARTS)),
        interview_avatar: optional(oneOf(INTERVIEW_AVATARS)),
        lands_on: optional(oneOf(ANALYTICS_LANDINGS)),
        duration: optional(oneOf(ANALYTICS_DURATIONS)),
    },
    onboarding_chat_prompt_shown: {
        ...CHAT_OPENING_RULES,
        ...CHAT_PROMPT_RULES,
        prompt: oneOf(ANALYTICS_CHAT_PROMPTS),
        is_multiple: optional(BOOL),
        has_text: optional(BOOL),
        wait: optional(oneOf(ANALYTICS_DURATIONS)),
    },
    onboarding_chat_prompt_answered: {
        ...CHAT_OPENING_RULES,
        ...CHAT_PROMPT_RULES,
        prompt: oneOf(ANALYTICS_CHAT_PROMPTS.filter((prompt) => prompt !== "complete")),
        how: oneOf(ANALYTICS_CHAT_HOWS),
        answer: optional(oneOf(ANALYTICS_CHAT_ANSWERS)),
        option_index: optional(COUNT),
        picked_count: optional(COUNT),
        theme: optional(oneOf(ANALYTICS_CHAT_THEMES)),
        duration: oneOf(ANALYTICS_DURATIONS),
    },
    onboarding_chat_failed: {
        ...CHAT_OPENING_RULES,
        action: oneOf(ANALYTICS_CHAT_FAILED_ACTIONS),
        error_code: optional(oneOf(ANALYTICS_ERROR_CODES)),
        prompt: optional(oneOf(ANALYTICS_CHAT_PROMPTS)),
        step: optional(oneOf(ANALYTICS_CHAT_STEPS)),
    },
    onboarding_chat_completed: {
        ...CHAT_OPENING_RULES,
        duration: oneOf(ANALYTICS_DURATIONS),
        prompt_count: COUNT,
    },
    onboarding_way_chosen: {
        way: oneOf(ANALYTICS_WAYS),
        surface: oneOf(["first_launch", "add_account"]),
    },
    sign_in_completed: {
        method: oneOf(ANALYTICS_SIGN_IN_METHODS),
        is_new_account: optional(BOOL),
        surface: oneOf(ANALYTICS_SIGN_IN_SURFACES),
        sign_in_provider: optional(oneOf(ANALYTICS_SIGN_IN_PROVIDERS)),
    },
    sign_in_started: {
        method: oneOf(["happy_cloud"]),
        sign_in_provider: optional(oneOf(ANALYTICS_SIGN_IN_PROVIDERS)),
        surface: oneOf(ANALYTICS_SIGN_IN_SURFACES),
    },
    sign_in_failed: {
        method: oneOf(ANALYTICS_SIGN_IN_METHODS),
        error_code: oneOf(ANALYTICS_SIGN_IN_ERROR_CODES),
        sign_in_provider: optional(oneOf(ANALYTICS_SIGN_IN_PROVIDERS)),
    },
    sign_in_lost: {
        reason: oneOf(ANALYTICS_SIGN_IN_LOSS_REASONS),
        http_status: nullable(COUNT),
        error_code: nullable(oneOf(ANALYTICS_SIGN_IN_LOSS_CODES)),
        recent_count: COUNT,
        shell_version: nullable({ type: "version" }),
    },
    sign_in_cancelled: {
        method: oneOf(["happy_cloud"]),
        sign_in_provider: optional(oneOf(ANALYTICS_SIGN_IN_PROVIDERS)),
        surface: oneOf(ANALYTICS_SIGN_IN_SURFACES),
    },
    cloud_delivery_changed: {
        outcome: oneOf(["pending", "confirmed", "failed"]),
        duration: oneOf(ANALYTICS_DURATIONS),
    },
    cloud_recovery_completed: { duration: oneOf(ANALYTICS_DURATIONS) },
    cloud_sync_failed: { surface: oneOf(["home", "chat"]) },
    cloud_server_created: { ...OUTCOME_RULES, duration: oneOf(ANALYTICS_DURATIONS) },
    cloud_server_joined: { via: oneOf(ANALYTICS_JOIN_VIAS) },
    cloud_server_join_failed: {
        via: oneOf(ANALYTICS_JOIN_VIAS),
        error_code: oneOf(ANALYTICS_JOIN_ERROR_CODES),
    },
    cloud_waitlist_notice_shown: {},
    cloud_waitlist_notice_opened: {},
    cloud_waitlist_notice_dismissed: {},
    onboarding_gate_viewed: {
        gate: oneOf(ANALYTICS_ONBOARDING_GATES),
        part: oneOf(ANALYTICS_ONBOARDING_PARTS),
        requirement: oneOf(["required", "optional"]),
        previous_screen: PREVIOUS_SCREEN,
    },
    onboarding_gate_completed: {
        gate: oneOf(ANALYTICS_ONBOARDING_GATES),
        part: oneOf(ANALYTICS_ONBOARDING_PARTS),
        outcome: oneOf(["done", "skipped"]),
        duration: oneOf(ANALYTICS_DURATIONS),
        provider_kind: optional(oneOf(ANALYTICS_PROVIDER_KINDS)),
    },
    onboarding_gate_blocked: {
        gate: oneOf(ANALYTICS_ONBOARDING_GATES),
        reason: oneOf(ANALYTICS_GATE_BLOCKS),
    },
    invite_created: {
        method: oneOf(["link", "email"]),
        role: oneOf(ANALYTICS_MEMBER_ROLES),
        surface: oneOf(ANALYTICS_INVITE_SURFACES),
    },
    screen_viewed: {
        screen: oneOf(ANALYTICS_SCREENS),
        previous_screen: PREVIOUS_SCREEN,
        conversation_kind: optional(oneOf(ANALYTICS_CONVERSATION_KINDS)),
        artifact_type: optional(oneOf(ANALYTICS_ARTIFACT_TYPES)),
    },
    account_switched: {
        from_kind: oneOf(ANALYTICS_ACCOUNT_KINDS),
        to_kind: oneOf(ANALYTICS_ACCOUNT_KINDS),
    },
    mobile_pairing_options_shown: {
        options: oneOf(["relay_direct"]),
        default_method: oneOf(ANALYTICS_PAIRING_METHODS),
        surface: oneOf(ANALYTICS_PAIRING_SURFACES),
    },
    mobile_pairing_option_selected: {
        from: oneOf(ANALYTICS_PAIRING_METHODS),
        to: oneOf(ANALYTICS_PAIRING_METHODS),
        surface: oneOf(ANALYTICS_PAIRING_SURFACES),
    },
    mobile_pairing_completed: { method: oneOf(ANALYTICS_PAIRING_METHODS) },
    mobile_pairing_failed: {
        method: oneOf(ANALYTICS_PAIRING_METHODS),
        error_code: oneOf(ANALYTICS_PAIRING_ERROR_CODES),
    },
    mobile_pairing_cancelled: { method: oneOf(ANALYTICS_PAIRING_METHODS) },
    conversation_created: { ...MODEL_RULES, source: oneOf(ANALYTICS_CONVERSATION_SOURCES) },
    project_added: { source: oneOf(ANALYTICS_PROJECT_SOURCES), ...OUTCOME_RULES },
    workspace_created: OUTCOME_RULES,
    bot_created: { source: oneOf(ANALYTICS_BOT_SOURCES), ...OUTCOME_RULES },
    task_created: { source: oneOf(ANALYTICS_TASK_SOURCES), ...OUTCOME_RULES },
    message_sent: {
        ...MODEL_RULES,
        source: oneOf(ANALYTICS_MESSAGE_SOURCES),
        target: nullable(oneOf(ANALYTICS_TARGETS)),
        session_client: nullable(oneOf(["happy_agent"])),
        bot_system_key: nullable(oneOf(["chief_of_staff"])),
        task_depth: nullable(COUNT),
        has_attachment: BOOL,
        is_steering: BOOL,
    },
    chat_failure_shown: {
        kind: oneOf(ANALYTICS_FAILURE_KINDS),
        provider_kind: nullable(oneOf(ANALYTICS_PROVIDER_KINDS)),
        target: oneOf(ANALYTICS_TARGETS),
        session_client: oneOf(["happy_agent"]),
        is_pool: BOOL,
        provider_error_code: nullable(oneOf(ANALYTICS_PROVIDER_ERROR_CODES)),
    },
    chat_failure_action_clicked: {
        kind: oneOf(ANALYTICS_FAILURE_KINDS),
        action: oneOf(ANALYTICS_FAILURE_ACTIONS),
    },
    agent_connection_lost: {
        transport: oneOf(ANALYTICS_AGENT_LOCATIONS),
        code: oneOf(ANALYTICS_CONNECTION_CODES),
        outcome: oneOf(ANALYTICS_CONNECTION_OUTCOMES),
        duration: oneOf(ANALYTICS_DURATIONS),
        is_recovery_screen_shown: BOOL,
    },
    error_shown: {
        area: oneOf(ANALYTICS_ERROR_AREAS),
        code: oneOf(ANALYTICS_ERROR_CODES),
    },
    control_used: {
        screen: oneOf([...ANALYTICS_TRACKED_PLACES, "account_switcher"]),
        control: oneOf(ANALYTICS_CONTROLS),
        target: optional(oneOf(ANALYTICS_PLACES)),
        is_on: optional(BOOL),
        provider_kind: optional(oneOf(ANALYTICS_PROVIDER_KINDS)),
        gate: optional(oneOf(ANALYTICS_ONBOARDING_GATES)),
        surface: optional(oneOf(ANALYTICS_SIGN_IN_SURFACES)),
        step: optional(oneOf(ANALYTICS_CHAT_STEPS)),
    },
    config_started: CONFIG_RULES,
    config_ended: {
        ...CONFIG_RULES,
        result: oneOf(["ok", "failed", "cancelled"]),
        error_code: optional(oneOf(ANALYTICS_CONFIG_ERROR_CODES)),
        duration: oneOf(ANALYTICS_DURATIONS),
    },
    onboarding_left: {
        step: optional(oneOf([...ANALYTICS_LOCAL_SETUP_STEPS, ...ANALYTICS_GETTING_IN_STEPS])),
        gate: optional(oneOf(ANALYTICS_ONBOARDING_GATES)),
        how: oneOf(ANALYTICS_LEAVINGS),
        duration: oneOf(ANALYTICS_DURATIONS),
        is_walk_ended: optional(BOOL),
        surface: optional(oneOf(ANALYTICS_SIGN_IN_SURFACES)),
        part: optional(oneOf(ANALYTICS_ONBOARDING_PARTS)),
    },
};

/** Every event name the catalog allows; `analyticsEnvelope` drops any other. */
export const ANALYTICS_EVENT_NAMES: ReadonlySet<string> = new Set(
    Object.keys(ANALYTICS_EVENT_RULES),
);

/** The shapes the catalog's `types` allow for a string value. */
export const ANALYTICS_VALUE_PATTERNS = {
    version: /^[0-9]+(\.[0-9]+){0,3}$/,
    os_version: /^[0-9]+(\.[0-9]+)?$/,
    hash: /^[0-9a-f]{32}$/,
    happy_identity:
        /^([0-9a-f]{32}|[0-9a-f]{16}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/,
} as const;
/** The install ID: a lowercase UUID, the only `distinct_id` an event may carry. */
export const ANALYTICS_INSTALL_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VERSION = ANALYTICS_VALUE_PATTERNS.version;
const VERSION_MAX_LENGTH = 32;
const COUNT_MAX = 1_000_000;

/** Whether a value is one `rule` allows. */
export function analyticsValueAllowed(rule: AnalyticsPropertyRule, value: unknown): boolean {
    if (value === null) return rule.nullable === true;
    switch (rule.type) {
        case "enum":
            return typeof value === "string" && rule.values.includes(value);
        case "bool":
            return typeof value === "boolean";
        case "count":
            return (
                Number.isInteger(value) && (value as number) >= 0 && (value as number) <= COUNT_MAX
            );
        case "version":
            return (
                typeof value === "string" &&
                value.length <= VERSION_MAX_LENGTH &&
                VERSION.test(value)
            );
        case "os_version":
        case "hash":
        case "happy_identity":
            return typeof value === "string" && ANALYTICS_VALUE_PATTERNS[rule.type].test(value);
    }
}

/** The rule for one property of one event, common ones included; undefined for anything else. */
export function analyticsRuleOf(
    event: string,
    property: string,
): AnalyticsPropertyRule | undefined {
    if (Object.hasOwn(ANALYTICS_COMMON_RULES, property))
        return ANALYTICS_COMMON_RULES[property as keyof AnalyticsCommonProperties];
    if (!Object.hasOwn(ANALYTICS_EVENT_RULES, event)) return undefined;
    const rules: Readonly<Record<string, AnalyticsPropertyRule>> =
        ANALYTICS_EVENT_RULES[event as AnalyticsEventName];
    return Object.hasOwn(rules, property) ? rules[property] : undefined;
}

/** A provider's configured type on the catalog's list, else `other`; null when unknown. */
export function analyticsProviderKind(
    providerType: string | undefined,
): AnalyticsProviderKind | null {
    if (providerType === undefined || providerType.length === 0) return null;
    return (ANALYTICS_PROVIDER_KINDS as readonly string[]).includes(providerType)
        ? (providerType as AnalyticsProviderKind)
        : "other";
}

/**
 * A conversation failure's kind on the catalog's list: `untyped` for a failure
 * that came without one, `other` for a kind this client does not name.
 */
export function analyticsFailureKind(kind: string | undefined): AnalyticsFailureKind {
    if (kind === undefined) return "untyped";
    return kind !== "untyped" && (ANALYTICS_FAILURE_KINDS as readonly string[]).includes(kind)
        ? (kind as AnalyticsFailureKind)
        : "other";
}

/** A `provider_error`'s code on the catalog's list; null when the provider named none. */
export function analyticsProviderErrorCode(
    code: string | null | undefined,
): AnalyticsProviderErrorCode | null {
    if (code === null || code === undefined || code === "") return null;
    return (ANALYTICS_PROVIDER_ERROR_CODES as readonly string[]).includes(code)
        ? (code as AnalyticsProviderErrorCode)
        : "other";
}

/** What a Happy Agent refusal was, by its HTTP status. */
export function analyticsErrorCodeOfStatus(status: number): AnalyticsErrorCode {
    switch (status) {
        case 401:
            return "unauthorized";
        case 403:
            return "forbidden";
        case 404:
            return "not_found";
        case 408:
        case 504:
            return "timeout";
        case 409:
        case 412:
            return "conflict";
        case 413:
            return "too_large";
        case 429:
            return "rate_limited";
        default:
            return status >= 500 ? "server_error" : "refused";
    }
}

/**
 * A Happy Agent model id's family: its `providerId:` prefix stripped, then the
 * first rule it starts with, else `other`, since a custom provider's model
 * name could say something private. Null is the agent default.
 */
export function analyticsModelFamily(modelId: string | undefined): AnalyticsModelFamily | null {
    if (modelId === undefined || modelId.length === 0) return null;
    const separator = modelId.indexOf(":");
    const bare = separator === -1 ? modelId : modelId.slice(separator + 1);
    return ANALYTICS_MODEL_FAMILY_RULES.find(([prefix]) => bare.startsWith(prefix))?.[1] ?? "other";
}

/**
 * A version as the catalog allows it: numbers only, cut at the first `-` or
 * `+`; null when what is left is still not one.
 */
export function analyticsVersion(version: string | null | undefined): string | null {
    if (!version) return null;
    const bare = version.split(/[-+]/, 1)[0]!;
    return bare.length <= VERSION_MAX_LENGTH && VERSION.test(bare) ? bare : null;
}

/** A numbered preview's version, as preview releases embed it. */
const PREVIEW_VERSION = /^[0-9]+\.[0-9]+\.[0-9]+-preview\.(0|[1-9][0-9]*)$/;

/**
 * Which build an event came from. `app_version` leaves as numbers only, so
 * `0.0.104-preview.1` and `0.0.104` send the same one; this tells them apart.
 * The hosted Nightly renderer, which only ever ships as a preview, is
 * `nightly`; a numbered preview of the standard app is `preview`; anything
 * else is `standard`.
 */
export function analyticsFlavor(build: {
    readonly nightly: boolean;
    readonly version: string;
}): AnalyticsFlavor {
    if (build.nightly) return "nightly";
    return PREVIEW_VERSION.test(build.version) ? "preview" : "standard";
}

/** An OS version cut to major.minor (`15.6.0` is `15.6`); null when it is not a plain number. */
export function analyticsOsVersion(version: string | null | undefined): string | null {
    const match = version ? /^([0-9]+)(\.[0-9]+)?/.exec(version) : null;
    return match ? `${match[1]}${match[2] ?? ""}` : null;
}

/** How long something lasted, as the catalog's coarse band. */
export function analyticsDuration(milliseconds: number): AnalyticsDuration {
    const seconds = milliseconds / 1000;
    if (seconds < 10) return "under_10s";
    if (seconds < 30) return "10s_to_30s";
    if (seconds < 120) return "30s_to_2m";
    if (seconds < 300) return "2m_to_5m";
    if (seconds < 900) return "5m_to_15m";
    if (seconds < 3600) return "15m_to_1h";
    return "over_1h";
}
