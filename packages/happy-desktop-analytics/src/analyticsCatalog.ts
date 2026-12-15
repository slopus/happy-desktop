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
    "internal",
    "other",
    "untyped",
] as const;
export type AnalyticsFailureKind = (typeof ANALYTICS_FAILURE_KINDS)[number];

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
export const ANALYTICS_PROJECT_SOURCES = ["open_folder", "clone_github"] as const;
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
    "create_server",
    "waitlist",
    "qr_sign_in",
    "invite",
] as const;
export type AnalyticsGettingInStep = (typeof ANALYTICS_GETTING_IN_STEPS)[number];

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

/** The screens `screen_viewed` names; any other sends nothing. */
export const ANALYTICS_SCREENS = [
    "home",
    "conversation",
    "activity",
    "artifacts",
    "artifact",
    "account_add",
    "settings",
    "team_members",
    "teams",
    "computers",
    "model_providers",
    "plugins",
    "handbook",
] as const;
export type AnalyticsScreen = (typeof ANALYTICS_SCREENS)[number];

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

/** Event-specific properties, by event name. */
export interface AnalyticsEvents {
    readonly app_opened: {
        /** Every desktop launch is a cold start: the renderer has no background state. */
        readonly is_cold_start: true;
    };
    /** An onboarding step came on top, once per arrival. */
    readonly onboarding_step_viewed:
        | { readonly step: (typeof ANALYTICS_LOCAL_SETUP_STEPS)[number] }
        | { readonly step: AnalyticsGettingInStep; readonly surface: AnalyticsSignInSurface };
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
              /** From the walk's first gate on screen here; absent when none showed. */
              readonly duration?: AnalyticsDuration;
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
    /** A sign-in that was begun was left before it ended. */
    readonly sign_in_cancelled: {
        readonly method: "happy_cloud";
        readonly surface: AnalyticsSignInSurface;
        readonly sign_in_provider?: AnalyticsSignInProvider;
    };
    /** Creating a Happy Cloud server was answered, from the request to its answer. */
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
    app_opened: { is_cold_start: BOOL },
    onboarding_step_viewed: {
        step: oneOf([...ANALYTICS_LOCAL_SETUP_STEPS, ...ANALYTICS_GETTING_IN_STEPS]),
        surface: optional(oneOf(ANALYTICS_SIGN_IN_SURFACES)),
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
        lands_on: optional(oneOf(ANALYTICS_LANDINGS)),
        duration: optional(oneOf(ANALYTICS_DURATIONS)),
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
    sign_in_cancelled: {
        method: oneOf(["happy_cloud"]),
        sign_in_provider: optional(oneOf(ANALYTICS_SIGN_IN_PROVIDERS)),
        surface: oneOf(ANALYTICS_SIGN_IN_SURFACES),
    },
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
