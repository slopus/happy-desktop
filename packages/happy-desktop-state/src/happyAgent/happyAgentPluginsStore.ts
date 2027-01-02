import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentPolicyStatusField, type HappyAgentPolicyStatus } from "./happyAgentPolicies.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import {
    happyAgentPluginEndpointsStoreCreate,
    happyAgentPluginEndpointsStoreNone,
    type HappyAgentPluginEndpointsStore,
} from "./happyAgentPluginEndpointsStore.js";
import {
    happyAgentPluginCurrentStoreCreate,
    happyAgentPluginCurrentStoreNone,
    type HappyAgentPluginCurrentStore,
} from "./happyAgentPluginCurrentStore.js";
import { happyAgentPluginImageRead } from "./happyAgentProviderGroup.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/** A plugin's picture: its address, with the ThumbHash painted until it loads. */
export interface HappyAgentPluginImage {
    readonly url: string;
    readonly thumbhash: string | null;
}

export interface HappyAgentPluginTool {
    readonly name: string;
    readonly summary: string;
}

/** One value a fields sign-in asks for, such as an API key. */
export interface HappyAgentPluginAuthField {
    readonly key: string;
    readonly label: string;
    readonly help: string;
    readonly required: boolean;
    /** Typed into a password field and never shown again. */
    readonly secret: boolean;
    readonly multiline: boolean;
    /**
     * `endpoint` is picked from the reader's endpoint secrets and tunnel
     * routes, and its value is the picked one's `secretId`. Absent is text.
     */
    readonly kind?: "endpoint";
}

/** One way an installation signs in to the service its plugin wraps. */
export type HappyAgentPluginAuthMethod =
    | {
          readonly type: "oauth";
          readonly id: string;
          readonly label: string;
          readonly scopes: readonly string[];
          /**
           * The fields method this sign-in continues: not one to pick on its
           * own, but offered once saving that form answered that the
           * provider signs people in.
           */
          readonly after?: string;
      }
    | {
          readonly type: "fields";
          readonly id: string;
          readonly label: string;
          readonly fields: readonly HappyAgentPluginAuthField[];
      };

/**
 * A file of a plugin's store page: a preview, the featured artwork, or a
 * picture or clip a setup guide shows, served by its digest.
 */
export interface HappyAgentPluginAsset {
    /** What a guide's Markdown names it with, as `![alt](name)`. */
    readonly name: string;
    readonly kind: "image" | "video";
    readonly url: string;
    /** A video's is its poster's. */
    readonly thumbhash: string;
    readonly width: number;
    readonly height: number;
    /** The still a video shows before it plays; null for an image. */
    readonly poster: HappyAgentPluginAsset | null;
}

/** How to get what a sign-in method asks for, written by the plugin. */
export interface HappyAgentPluginGuide {
    /** Pictures and videos as `![alt](name)`, each named in `assets`. */
    readonly markdown: string;
    /** Where the guide sends the person, such as "Open GitHub settings". */
    readonly link: { readonly label: string; readonly url: string } | null;
    readonly assets: readonly HappyAgentPluginAsset[];
}

/** What the store says about one sign-in method; its `id` is an `authMethods` ID. */
export interface HappyAgentPluginMethodStore {
    readonly id: string;
    /** One line under the method's label. */
    readonly summary: string;
    /** At most one method of a plugin is. */
    readonly recommended: boolean;
    readonly setupGuide: HappyAgentPluginGuide | null;
}

/** The shelf a plugin stands on; `order` places the shelf, 0 first. */
export interface HappyAgentPluginCategory {
    readonly id: string;
    readonly title: string;
    readonly order: number;
}

/**
 * How using a plugin is paid: `free`, `payPerUse` from the team's Happy
 * credits, or `ownAccount` on the plan of the account it signs in with.
 */
export type HappyAgentPluginPricingKind = "free" | "payPerUse" | "ownAccount";

/** One tool of a group, in words a person reads. */
export interface HappyAgentPluginToolGroupTool {
    /** The plugin's own name for it, as default tools list it. */
    readonly name: string;
    readonly title: string;
    readonly description: string | null;
}

/** Related tools under one human title: what agents can do with a plugin. */
export interface HappyAgentPluginToolGroup {
    readonly id: string;
    readonly title: string;
    /** One line. */
    readonly description: string;
    /** An Ionicons glyph name, such as `sparkles-outline`. */
    readonly icon: string;
    readonly tools: readonly HappyAgentPluginToolGroupTool[];
}

/** A plugin's page in the store, in words and pictures for people. */
export interface HappyAgentPluginStore {
    readonly tagline: string;
    readonly category: HappyAgentPluginCategory;
    readonly publisher: {
        readonly name: string;
        readonly url: string | null;
        readonly builtIn: boolean;
    };
    readonly pricing: { readonly kind: HappyAgentPluginPricingKind; readonly note: string | null };
    /** Markdown. */
    readonly about: string;
    /** Up to two facts of its own, after the ones every plugin has. */
    readonly facts: readonly {
        readonly label: string;
        readonly value: string;
        readonly detail: string | null;
    }[];
    readonly previews: readonly {
        readonly platform: "desktop" | "phone";
        readonly image: HappyAgentPluginAsset;
        readonly caption: string | null;
    }[];
    readonly featured: {
        readonly eyebrow: string;
        readonly headline: string;
        readonly image: HappyAgentPluginAsset;
    } | null;
    readonly toolGroups: readonly HappyAgentPluginToolGroup[];
    /** Joined with `authMethods` by ID. */
    readonly methods: readonly HappyAgentPluginMethodStore[];
}

/**
 * Which button a plugin shows: Install when `notInstalled`, Configure when
 * `needsSetup`, Open when `ready`. `installationId` is the one Configure and
 * Open act on, null when not installed.
 */
export interface HappyAgentPluginInstall {
    readonly state: "notInstalled" | "needsSetup" | "ready";
    readonly installationId: string | null;
}

/**
 * What installing a plugin does. An `integration` gives the team's agents a
 * service's tools and is installed for the team by those who manage plugins.
 * A `feature` turns one of Happy's own features on for the person alone, in
 * every team they belong to: any member installs or uninstalls their own, it
 * has nothing to set up, and uninstalling it deletes nothing.
 */
export type HappyAgentPluginKind = "integration" | "feature";

/**
 * Whose an integration's installations are. `teamOnly` is always the whole
 * team's and `privateOnly` always the installer's own; `team` is the team's
 * and `private` the installer's own unless the installer chooses otherwise.
 */
export type HappyAgentPluginSharing = "teamOnly" | "team" | "private" | "privateOnly";

/**
 * Whose one installation is: the whole team's, or the reader's own, which
 * only their agents use. Another member's own is never listed.
 */
export type HappyAgentPluginOwner = "team" | "me";

/** One plugin the server offers, installed or not. */
export interface HappyAgentPlugin {
    /** The store's own key for it; pass it back unchanged, never read into. */
    readonly id: string;
    readonly kind: HappyAgentPluginKind;
    readonly experimental?: boolean;
    /** The caller's installation state, supplied for account-scoped features. */
    readonly installed?: boolean;
    readonly name: string;
    readonly description: string;
    readonly version: string;
    readonly image: HappyAgentPluginImage | null;
    readonly tools: readonly HappyAgentPluginTool[];
    /** Whether an installation does nothing until it signs in. */
    readonly authRequired: boolean;
    /** Only the methods that work on this server. */
    readonly authMethods: readonly HappyAgentPluginAuthMethod[];
    /** Whether it may be installed again while installed. */
    readonly multiInstance: boolean;
    /**
     * Whose its installations are, and whether the installer may choose; null
     * for a feature, always the reader's own, and a Happy Agent's plugins.
     */
    readonly sharing: HappyAgentPluginSharing | null;
    /** Why this server cannot install it, in plain words; null when it can. */
    readonly installRefusal: string | null;
    /** `cluster` for a Happy Agent plugin from its cluster's own catalog rather than the public one. */
    readonly catalog: "public" | "cluster" | null;
    readonly install: HappyAgentPluginInstall;
    /** Its store page; null for a plugin that has none, listed plainly. */
    readonly store: HappyAgentPluginStore | null;
}

/** One skill a custom plugin gives agents. */
export interface HappyAgentCustomPluginSkill {
    readonly name: string;
    readonly description: string;
}

/**
 * A plugin agents made for this team: skills and docs with a name and an
 * avatar, and no tools. It is never installed; it is there for everyone who
 * sees it. `team` is shared with every member, `me` is the reader's own.
 */
export interface HappyAgentCustomPlugin {
    readonly id: string;
    /** What policies know it by; null on a server that doesn't say. */
    readonly installationId: string | null;
    readonly name: string;
    readonly description: string;
    readonly image: HappyAgentPluginImage | null;
    readonly owner: "team" | "me";
    readonly skills: readonly HappyAgentCustomPluginSkill[];
}

/**
 * `notConfigured` is installed but waiting for a sign-in; `methodUnavailable`
 * signed in with a method this server no longer offers. `installing` and
 * `failed` are a Happy Agent unpacking a plugin, and that ending in an error.
 */
export type HappyAgentPluginInstallationStatus =
    | "active"
    | "installing"
    | "failed"
    | "notConfigured"
    | "methodUnavailable";

/** What agents get of an installation's tools. */
export type HappyAgentPluginDefaultTools =
    /** Every tool, those the plugin adds later too. */
    | { readonly kind: "all" }
    /** Only the tools named, by the plugin's own names; none when empty. */
    | { readonly kind: "listed"; readonly tools: readonly string[] };

/** Whether agents get all, none, or some of a tool group's tools by default. */
export type HappyAgentPluginToolGroupState = "on" | "off" | "partial";

/**
 * What an installation's service says it is, once connected: a Remote MCP
 * server's own name, description and icon. The service's claims.
 */
export interface HappyAgentPluginInstallationPresentation {
    readonly name: string | null;
    readonly description: string | null;
    readonly avatar: HappyAgentPluginImage | null;
}

/** One installation of a plugin on the server. A plugin may be installed more than once. */
export interface HappyAgentPluginInstallation {
    readonly id: string;
    readonly pluginId: string;
    /** A `feature` installation is the reader's own, never another member's. */
    readonly kind: HappyAgentPluginKind;
    /** The team's, or the reader's own, which they set up and remove without managing plugins. */
    readonly owner: HappyAgentPluginOwner;
    /** The plugin's name, or its ID once the server stops offering it. */
    readonly name: string;
    /** Counts installations of one plugin from 1; never reused. */
    readonly ordinal: number;
    readonly label: string | null;
    readonly status: HappyAgentPluginInstallationStatus;
    /** Why a `failed` installation failed. */
    readonly error: string | null;
    /** The method it signed in with, if any. */
    readonly authMethod: string | null;
    /** What the agent's tools from this installation are named with, where it has tools. */
    readonly toolPrefix: string | null;
    readonly image: HappyAgentPluginImage | null;
    /** What its service says it is; null when it says nothing. */
    readonly presentation: HappyAgentPluginInstallationPresentation | null;
    /** The accounts and servers it is connected to, such as `mcp.example.com`. */
    readonly connectedTo?: readonly string[];
    /** Who connected it, or installed it while it has no connection; absent for nobody known. */
    readonly connectedBy?: { readonly userId: string; readonly name: string };
    /** False for a plugin this server no longer offers; it cannot be changed or removed then. */
    readonly available: boolean;
    /**
     * The server-wide kill switch: off, no agent gets its tools, and its
     * defaults are kept for when it is on.
     */
    readonly enabled: boolean;
    /**
     * The server's default tools of it, for someone who manages plugins;
     * `null` for anyone else, a feature, or a server that doesn't serve them.
     */
    readonly defaultTools: HappyAgentPluginDefaultTools | null;
    /**
     * The same defaults by the plugin's store tool groups; empty where
     * `defaultTools` is null or the plugin has no groups.
     */
    readonly defaultToolGroups: readonly {
        readonly id: string;
        readonly state: HappyAgentPluginToolGroupState;
    }[];
    /** What a policy decided about it, where one applies to it. */
    readonly policy?: HappyAgentPolicyStatus;
}

/**
 * What another member installed of their own, for a reader who manages
 * plugins: whose it is and what it is connected to. It has no ID here, as the
 * reader can neither open nor change it, and its secret is never told.
 */
export interface HappyAgentPluginMemberInstallation {
    readonly pluginId: string;
    readonly userId: string;
    /** Null for someone whose profile is gone. */
    readonly name: string | null;
    readonly status: HappyAgentPluginInstallationStatus;
    readonly enabled: boolean;
    readonly label: string | null;
    readonly presentation: HappyAgentPluginInstallationPresentation | null;
    readonly connectedTo: readonly string[];
}

export interface HappyAgentPluginsSnapshot {
    /** True until the server first answers, so "nothing installed" is never claimed early. */
    readonly loading: boolean;
    /** Why the first read failed. A later successful read clears it. */
    readonly error?: UserError;
    /** Sorted by name. */
    readonly plugins: readonly HappyAgentPlugin[];
    /** Every installation on the team; a reader who may not manage them sees them too. */
    readonly installations: readonly HappyAgentPluginInstallation[];
    /**
     * What others installed of their own, by plugin and name. Absent for a
     * reader who does not manage plugins, or a server that doesn't say.
     */
    readonly memberInstallations?: readonly HappyAgentPluginMemberInstallation[];
    /** The team's custom plugins and the reader's own, sorted by name. Agents manage them. */
    readonly customPlugins: readonly HappyAgentCustomPlugin[];
    /** Whether the reader may install, set up and remove plugins. */
    readonly manage: boolean;
}

/** What the person's browser is sent to for a sign-in. Never kept by the store. */
export interface HappyAgentPluginConnectTarget {
    open(url: string): void;
}

/**
 * A setup the server refused, with what is wrong with each field by its key.
 * The messages never repeat a value.
 */
export class HappyAgentPluginFieldsError extends UserError {
    constructor(
        message: string,
        readonly fields: ReadonlyMap<string, string>,
    ) {
        super(message, "invalid_fields");
        this.name = "HappyAgentPluginFieldsError";
    }
}

/**
 * A setup the server accepted that goes on: send the form again, with the
 * same values, and with what each field's message asks for, by its key.
 * Not a refusal: the messages are instructions, such as the login code a
 * service just sent.
 */
export class HappyAgentPluginNextStepError extends UserError {
    constructor(
        message: string,
        readonly fields: ReadonlyMap<string, string>,
    ) {
        super(message, "next_step");
        this.name = "HappyAgentPluginNextStepError";
    }
}

/**
 * A setup the server accepted, whose provider signs people in: it goes on
 * with the sign-in method `methodId`.
 */
export class HappyAgentPluginSignInRequiredError extends UserError {
    constructor(
        message: string,
        readonly methodId: string,
    ) {
        super(message, "sign_in_required");
        this.name = "HappyAgentPluginSignInRequiredError";
    }
}

/**
 * The plugins one server offers and the team's installations of them. Every
 * action is a promise that rejects with the reason to show, and the list is
 * read again after it settles.
 */
export interface HappyAgentPluginsStore {
    get(): HappyAgentPluginsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Installs one plugin, for the team or as the reader's own as `owner`
     * says, else as its `sharing` says, and answers the new installation's ID.
     */
    pluginInstall(pluginId: string, owner?: HappyAgentPluginOwner): Promise<string>;
    /** Removes an installation with its secrets; one already gone counts as removed. */
    installationRemove(installationId: string): Promise<void>;
    /**
     * Signs an installation in with a fields method. Refused fields reject
     * with `HappyAgentPluginFieldsError`, a form that goes on with
     * `HappyAgentPluginNextStepError`; a provider that signs people in
     * rejects with `HappyAgentPluginSignInRequiredError`, naming the sign-in
     * to start next.
     */
    installationConfigure(
        installationId: string,
        methodId: string,
        values: ReadonlyMap<string, string>,
    ): Promise<void>;
    /** Starts an OAuth sign-in and sends `target` to the provider; the server finishes it. */
    installationConnect(
        installationId: string,
        methodId: string,
        target: HappyAgentPluginConnectTarget,
    ): Promise<void>;
    /** Forgets every secret of an installation, revoking each grant upstream where it can. */
    installationDisconnect(installationId: string): Promise<void>;
    /** Turns an installation on or off for the whole server. */
    installationEnabledUpdate(installationId: string, enabled: boolean): Promise<void>;
    /**
     * Names an installation beside its plugin's name, such as the account it
     * connects; null takes the label away.
     */
    installationLabelUpdate(installationId: string, label: string | null): Promise<void>;
    /** Sets which of an installation's tools agents get. */
    installationDefaultToolsUpdate(
        installationId: string,
        tools: HappyAgentPluginDefaultTools,
    ): Promise<void>;
    /** Lets agents have exactly the tools of these store tool groups. */
    installationDefaultToolGroupsUpdate(
        installationId: string,
        groupIds: readonly string[],
    ): Promise<void>;
    /**
     * The endpoints a form with an `endpoint` field picks from, for the team's
     * installation or the reader's own: the same store every time, which reads
     * nothing until it is watched.
     */
    pluginEndpoints(owner: HappyAgentPluginOwner): HappyAgentPluginEndpointsStore;
    /**
     * What an installation is set up with now, for the form that sets it up
     * again: the same store every time, which reads nothing until it is watched.
     */
    installationCurrent(installationId: string): HappyAgentPluginCurrentStore;
    [Symbol.dispose](): void;
}

const EMPTY: HappyAgentPluginsSnapshot = {
    loading: true,
    plugins: [],
    installations: [],
    customPlugins: [],
    manage: false,
};
/** Installation and custom plugin writes stream an event; the catalog changes only with a server release. */
const POLL_INTERVAL_MS = 30_000;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function text(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

function listOf(value: unknown): readonly unknown[] {
    return Array.isArray(value) ? value : [];
}

function fieldRead(value: unknown): HappyAgentPluginAuthField | undefined {
    const field = recordOf(value);
    const key = textOrNull(field?.key);
    if (!field || key === null) return undefined;
    return {
        key,
        label: textOrNull(field.label) ?? key,
        help: text(field.help),
        required: field.required === true,
        secret: field.secret === true,
        multiline: field.multiline === true,
        ...(field.kind === "endpoint" ? { kind: "endpoint" } : {}),
    };
}

function methodRead(value: unknown): HappyAgentPluginAuthMethod | undefined {
    const method = recordOf(value);
    const id = textOrNull(method?.id);
    if (!method || id === null) return undefined;
    const label = textOrNull(method.label) ?? id;
    switch (method.type) {
        case "oauth": {
            const after = textOrNull(method.after);
            return {
                type: "oauth",
                id,
                label,
                scopes: listOf(method.scopes).filter(
                    (scope): scope is string => typeof scope === "string",
                ),
                ...(after === null ? {} : { after }),
            };
        }
        case "fields":
            return {
                type: "fields",
                id,
                label,
                fields: listOf(method.fields).flatMap((field) => {
                    const read = fieldRead(field);
                    return read ? [read] : [];
                }),
            };
        default:
            return undefined;
    }
}

function statusRead(status: unknown, reason: unknown): HappyAgentPluginInstallationStatus {
    if (status === "active") return "active";
    return reason === "method_unavailable" ? "methodUnavailable" : "notConfigured";
}

/** A server older than feature plugins names no kind; every plugin it offers is an integration. */
function kindRead(value: unknown): HappyAgentPluginKind {
    return value === "feature" ? "feature" : "integration";
}

function sharingRead(value: unknown): HappyAgentPluginSharing | null {
    switch (value) {
        case "team_only":
            return "teamOnly";
        case "team":
            return "team";
        case "private":
            return "private";
        case "private_only":
            return "privateOnly";
        default:
            return null;
    }
}

function numberOr(value: unknown, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function installRead(value: unknown): HappyAgentPluginInstall {
    const install = recordOf(value);
    const state =
        install?.state === "ready" || install?.state === "needsSetup"
            ? install.state
            : "notInstalled";
    return { state, installationId: textOrNull(install?.installationId) };
}

function toolGroupRead(value: unknown): HappyAgentPluginToolGroup | undefined {
    const group = recordOf(value);
    const id = textOrNull(group?.id);
    if (!group || id === null) return undefined;
    return {
        id,
        title: textOrNull(group.title) ?? id,
        description: text(group.description),
        icon: textOrNull(group.icon) ?? "extension-puzzle-outline",
        tools: listOf(group.tools).flatMap((tool) => {
            const entry = recordOf(tool);
            const name = textOrNull(entry?.name);
            return name === null
                ? []
                : [
                      {
                          name,
                          title: textOrNull(entry?.title) ?? name,
                          description: textOrNull(entry?.description),
                      },
                  ];
        }),
    };
}

function toolGroupStatesRead(value: unknown): HappyAgentPluginInstallation["defaultToolGroups"] {
    return listOf(value).flatMap((entry) => {
        const group = recordOf(entry);
        const id = textOrNull(group?.id);
        const state = group?.state;
        return id !== null && (state === "on" || state === "off" || state === "partial")
            ? [{ id, state }]
            : [];
    });
}

function compareByName(left: { readonly name: string }, right: { readonly name: string }): number {
    return left.name.localeCompare(right.name);
}

/**
 * The plugins of a Happy Cloud server, compiled into it, the team's
 * installations of them, and the custom plugins agents made. Both lists are
 * read again on `plugins.changed`, which every installation and custom plugin
 * write journals.
 */
export function happyAgentPluginsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves plugin pictures from. */
    readonly endpoint: string;
    readonly sync?: HappyAgentSync;
}): HappyAgentPluginsStore {
    const store = createStore<HappyAgentPluginsSnapshot>()(() => EMPTY);
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let follow: AbortController | undefined;
    const endpoints = new Map<HappyAgentPluginOwner, HappyAgentPluginEndpointsStore>();
    const currents = new Map<string, HappyAgentPluginCurrentStore>();
    const installation = (id: string): string =>
        `v0/plugins/installations/${encodeURIComponent(id)}`;

    const imageRead = (value: unknown): HappyAgentPluginImage | null =>
        happyAgentPluginImageRead(deps.endpoint, value);

    const assetRead = (value: unknown): HappyAgentPluginAsset | undefined => {
        const asset = recordOf(value);
        const name = textOrNull(asset?.name);
        const digest = textOrNull(asset?.digest);
        if (!asset || name === null || digest === null) return undefined;
        const thumbhash = text(asset.thumbhash);
        return {
            name,
            kind: asset.kind === "video" ? "video" : "image",
            url: happyAgentImageUrl(
                deps.endpoint,
                `/v0/plugins/images/${encodeURIComponent(digest)}`,
                thumbhash || digest,
            ),
            thumbhash,
            width: numberOr(asset.width, 0),
            height: numberOr(asset.height, 0),
            poster: assetRead(asset.poster) ?? null,
        };
    };

    const guideRead = (value: unknown): HappyAgentPluginGuide | null => {
        const guide = recordOf(value);
        const markdown = textOrNull(guide?.markdown);
        if (!guide || markdown === null) return null;
        const link = recordOf(guide.link);
        const url = textOrNull(link?.url);
        return {
            markdown,
            link: url === null ? null : { label: textOrNull(link?.label) ?? url, url },
            assets: listOf(guide.assets).flatMap((asset) => {
                const read = assetRead(asset);
                return read ? [read] : [];
            }),
        };
    };

    const storeRead = (value: unknown): HappyAgentPluginStore | null => {
        const store = recordOf(value);
        const category = recordOf(store?.category);
        const categoryId = textOrNull(category?.id);
        if (!store || categoryId === null) return null;
        const publisher = recordOf(store.publisher);
        const pricing = recordOf(store.pricing);
        const featured = recordOf(store.featured);
        const featuredImage = assetRead(featured?.image);
        return {
            tagline: text(store.tagline),
            category: {
                id: categoryId,
                title: textOrNull(category?.title) ?? categoryId,
                order: numberOr(category?.order, Number.MAX_SAFE_INTEGER),
            },
            publisher: {
                name: text(publisher?.name),
                url: textOrNull(publisher?.url),
                builtIn: publisher?.builtIn === true,
            },
            pricing: {
                kind:
                    pricing?.kind === "payPerUse" || pricing?.kind === "ownAccount"
                        ? pricing.kind
                        : "free",
                note: textOrNull(pricing?.note),
            },
            about: text(store.about),
            facts: listOf(store.facts).flatMap((entry) => {
                const fact = recordOf(entry);
                const label = textOrNull(fact?.label);
                return label === null
                    ? []
                    : [{ label, value: text(fact?.value), detail: textOrNull(fact?.detail) }];
            }),
            previews: listOf(store.previews).flatMap((entry) => {
                const preview = recordOf(entry);
                const image = assetRead(preview?.image);
                return image
                    ? [
                          {
                              platform:
                                  preview?.platform === "phone"
                                      ? ("phone" as const)
                                      : ("desktop" as const),
                              image,
                              caption: textOrNull(preview?.caption),
                          },
                      ]
                    : [];
            }),
            featured:
                featured && featuredImage
                    ? {
                          eyebrow: text(featured.eyebrow),
                          headline: text(featured.headline),
                          image: featuredImage,
                      }
                    : null,
            toolGroups: listOf(store.toolGroups).flatMap((group) => {
                const read = toolGroupRead(group);
                return read ? [read] : [];
            }),
            methods: listOf(store.methods).flatMap((entry) => {
                const method = recordOf(entry);
                const id = textOrNull(method?.id);
                return id === null
                    ? []
                    : [
                          {
                              id,
                              summary: text(method?.summary),
                              recommended: method?.recommended === true,
                              setupGuide: guideRead(method?.setupGuide),
                          },
                      ];
            }),
        };
    };

    const pluginRead = (value: unknown): HappyAgentPlugin | undefined => {
        const plugin = recordOf(value);
        const id = textOrNull(plugin?.id);
        if (!plugin || id === null) return undefined;
        const auth = recordOf(plugin.auth);
        const kind = kindRead(plugin.kind);
        return {
            id,
            kind,
            ...(typeof plugin.experimental === "boolean"
                ? { experimental: plugin.experimental }
                : {}),
            ...(kind === "feature" && typeof plugin.installed === "boolean"
                ? { installed: plugin.installed }
                : {}),
            name: textOrNull(plugin.name) ?? id,
            description: text(plugin.description),
            version: text(plugin.version),
            image: imageRead(plugin.image),
            tools: listOf(plugin.tools).flatMap((tool) => {
                const entry = recordOf(tool);
                const name = textOrNull(entry?.name);
                return name === null ? [] : [{ name, summary: text(entry?.summary) }];
            }),
            authRequired: auth?.required === true,
            authMethods: listOf(auth?.methods).flatMap((method) => {
                const read = methodRead(method);
                return read ? [read] : [];
            }),
            // The person has a feature or does not.
            multiInstance: kind === "integration",
            sharing: kind === "integration" ? sharingRead(plugin.sharing) : null,
            installRefusal: null,
            catalog: null,
            install: installRead(plugin.install),
            store: storeRead(plugin.store),
        };
    };

    const customPluginRead = (value: unknown): HappyAgentCustomPlugin | undefined => {
        const plugin = recordOf(value);
        const id = textOrNull(plugin?.id);
        const owner = plugin?.owner;
        if (!plugin || id === null || (owner !== "team" && owner !== "me")) return undefined;
        return {
            id,
            installationId: textOrNull(plugin.installationId),
            name: textOrNull(plugin.name) ?? id,
            description: text(plugin.description),
            image: imageRead(plugin.image),
            owner,
            skills: listOf(plugin.skills).flatMap((skill) => {
                const entry = recordOf(skill);
                const name = textOrNull(entry?.name);
                return name === null ? [] : [{ name, description: text(entry?.description) }];
            }),
        };
    };

    /**
     * An installation's server defaults, as the list and `default-tools` give
     * them; `null` for someone who doesn't manage plugins and for a feature.
     */
    const defaultToolsRead = (value: unknown): HappyAgentPluginDefaultTools | null => {
        const defaults = recordOf(value);
        if (!defaults) return null;
        if (defaults.allTools === true) return { kind: "all" };
        return {
            kind: "listed",
            tools: listOf(defaults.tools).filter(
                (tool): tool is string => typeof tool === "string",
            ),
        };
    };

    const presentationRead = (value: unknown): HappyAgentPluginInstallationPresentation | null => {
        const presentation = recordOf(value);
        if (!presentation) return null;
        return {
            name: textOrNull(presentation.name),
            description: textOrNull(presentation.description),
            avatar: imageRead(presentation.avatar),
        };
    };

    const textsRead = (value: unknown): readonly string[] =>
        Array.isArray(value) ? value.flatMap((entry) => textOrNull(entry) ?? []) : [];

    const connectedByRead = (value: unknown): Pick<HappyAgentPluginInstallation, "connectedBy"> => {
        const entry = recordOf(value);
        const userId = textOrNull(entry?.userId);
        const name = textOrNull(entry?.name);
        return userId === null || name === null ? {} : { connectedBy: { userId, name } };
    };

    const installationRead = (value: unknown): HappyAgentPluginInstallation | undefined => {
        const entry = recordOf(value);
        const id = textOrNull(entry?.id);
        const pluginId = textOrNull(entry?.plugin);
        if (!entry || id === null || pluginId === null) return undefined;
        return {
            id,
            pluginId,
            kind: kindRead(entry.kind),
            // Another member's own is never listed, so an owner is always the reader.
            owner: textOrNull(entry.ownerUserId) === null ? "team" : "me",
            name: textOrNull(entry.pluginName) ?? pluginId,
            ordinal: typeof entry.ordinal === "number" ? entry.ordinal : 1,
            label: textOrNull(entry.label),
            status: statusRead(entry.status, entry.reason),
            error: null,
            authMethod: textOrNull(entry.authMethod),
            toolPrefix: textOrNull(entry.toolPrefix),
            image: imageRead(entry.image),
            presentation: presentationRead(entry.presentation),
            connectedTo: textsRead(entry.connectedTo),
            ...connectedByRead(entry.connectedBy),
            available: entry.available !== false,
            enabled: entry.enabled !== false,
            defaultTools: defaultToolsRead(entry.defaults),
            defaultToolGroups: toolGroupStatesRead(recordOf(entry.defaults)?.groups),
            ...happyAgentPolicyStatusField(entry.policy),
        };
    };

    const memberInstallationRead = (
        value: unknown,
    ): readonly HappyAgentPluginMemberInstallation[] => {
        const entry = recordOf(value);
        const pluginId = textOrNull(entry?.plugin);
        const userId = textOrNull(entry?.userId);
        if (!entry || pluginId === null || userId === null) return [];
        return [
            {
                pluginId,
                userId,
                name: textOrNull(entry.name),
                status: statusRead(entry.status, null),
                enabled: entry.enabled !== false,
                label: textOrNull(entry.label),
                presentation: presentationRead(entry.presentation),
                connectedTo: textsRead(entry.connectedTo),
            },
        ];
    };

    /** Takes one installation the server answered a change with into the list. */
    const installationAnswered = (id: string, change: Partial<HappyAgentPluginInstallation>) => {
        const current = store.getState();
        store.setState(
            {
                installations: current.installations.map((entry) =>
                    entry.id === id ? { ...entry, ...change } : entry,
                ),
            },
            false,
        );
    };

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, POLL_INTERVAL_MS);
    };

    const read = async (): Promise<void> => {
        // Every member reads both; the installations say whether the reader may manage them.
        const [catalog, installed] = await Promise.all([
            deps.request("GET", "v0/plugins"),
            deps.request("GET", "v0/plugins/installations"),
        ]);
        const manage = recordOf(installed)?.canManage === true;
        if (disposed) return;
        const installations = listOf(recordOf(installed)?.installations).flatMap((entry) => {
            const read = installationRead(entry);
            return read ? [read] : [];
        });
        const members = recordOf(installed)?.memberInstallations;
        const current = store.getState();
        const { error: _cleared, memberInstallations: _members, ...rest } = current;
        store.setState(
            {
                ...rest,
                loading: false,
                manage,
                plugins: referencesPreserve(
                    current.plugins,
                    listOf(recordOf(catalog)?.plugins)
                        .flatMap((plugin) => {
                            const entry = pluginRead(plugin);
                            return entry ? [entry] : [];
                        })
                        .sort(compareByName),
                ),
                installations: referencesPreserve(current.installations, installations),
                ...(Array.isArray(members)
                    ? { memberInstallations: members.flatMap(memberInstallationRead) }
                    : {}),
                customPlugins: referencesPreserve(
                    current.customPlugins,
                    listOf(recordOf(catalog)?.customPlugins)
                        .flatMap((plugin) => {
                            const entry = customPluginRead(plugin);
                            return entry ? [entry] : [];
                        })
                        .sort(compareByName),
                ),
            },
            true,
        );
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (!disposed && store.getState().loading)
                    store.setState({ loading: false, error: happyAgentUserError(error) });
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
                else schedule();
            });
    }

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["plugins.changed"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent after this subscription was installed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                load();
            }
        })().catch(() => undefined);
    };

    /** Runs one write, then reads the list again whether it succeeded or not. */
    const write = async <T>(send: () => Promise<T>): Promise<T> => {
        if (disposed) throw new UserError(t().desktop.plugins.connectionClosed);
        try {
            return await send();
        } catch (error) {
            throw happyAgentUserError(error);
        } finally {
            load();
            for (const entry of currents.values()) entry.currentRead();
        }
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(load);
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
                if (timer !== undefined) clearTimeout(timer);
                timer = undefined;
            };
        },
        pluginInstall: (pluginId, owner) =>
            write(async () => {
                const answer = await deps.request("POST", "v0/plugins/installations", {
                    plugin: pluginId,
                    ...(owner === undefined ? {} : { private: owner === "me" }),
                });
                const id = textOrNull(recordOf(recordOf(answer)?.installation)?.id);
                if (id === null) throw new UserError(t().desktop.plugins.noInstallation);
                return id;
            }),
        installationRemove: (installationId) =>
            write(async () => {
                try {
                    await deps.request("DELETE", installation(installationId));
                } catch (error) {
                    if (error instanceof UserError && error.code === "not_found") return;
                    throw error;
                }
            }),
        installationConfigure: (installationId, methodId, values) =>
            write(async () => {
                try {
                    await deps.request("POST", `${installation(installationId)}/configure`, {
                        method: methodId,
                        values: Object.fromEntries(values),
                    });
                } catch (error) {
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        error.code === "sign_in_required"
                    ) {
                        const next = textOrNull(recordOf(error.body)?.method);
                        if (next !== null)
                            throw new HappyAgentPluginSignInRequiredError(error.message, next);
                    }
                    const fields =
                        error instanceof HappyCloudRequestRefusal &&
                        (error.code === "invalid_fields" || error.code === "next_step")
                            ? recordOf(recordOf(error.body)?.fields)
                            : undefined;
                    if (!fields) throw error;
                    const messages = new Map(
                        Object.entries(fields).flatMap(([key, message]) =>
                            typeof message === "string" ? [[key, message] as const] : [],
                        ),
                    );
                    if (error instanceof HappyCloudRequestRefusal && error.code === "next_step")
                        throw new HappyAgentPluginNextStepError(error.message, messages);
                    throw new HappyAgentPluginFieldsError(
                        error instanceof Error ? error.message : t().desktop.plugins.fieldsRefused,
                        messages,
                    );
                }
            }),
        installationConnect: (installationId, methodId, target) =>
            write(async () => {
                const answer = await deps.request(
                    "POST",
                    `${installation(installationId)}/connect`,
                    { method: methodId },
                );
                const url = textOrNull(recordOf(answer)?.authorizeUrl);
                if (url === null || !url.startsWith("https://"))
                    throw new UserError(t().desktop.plugins.noSignInAddress);
                target.open(url);
            }),
        installationDisconnect: (installationId) =>
            write(async () => {
                await deps.request("POST", `${installation(installationId)}/disconnect`, {});
            }),
        installationEnabledUpdate: (installationId, enabled) =>
            write(async () => {
                const answer = await deps.request(
                    "PUT",
                    `${installation(installationId)}/enabled`,
                    { enabled },
                );
                const read = installationRead(recordOf(answer)?.installation);
                installationAnswered(installationId, { enabled: read ? read.enabled : enabled });
            }),
        installationLabelUpdate: (installationId, label) =>
            write(async () => {
                const answer = await deps.request("PUT", `${installation(installationId)}/label`, {
                    label,
                });
                const read = installationRead(recordOf(answer)?.installation);
                installationAnswered(installationId, { label: read ? read.label : label });
            }),
        installationDefaultToolsUpdate: (installationId, tools) =>
            write(async () => {
                const answer = await deps.request(
                    "PUT",
                    `${installation(installationId)}/default-tools`,
                    tools.kind === "all" ? { allTools: true } : { tools: tools.tools },
                );
                const defaults = recordOf(answer)?.defaults;
                installationAnswered(installationId, {
                    defaultTools: defaultToolsRead(defaults) ?? tools,
                    defaultToolGroups: toolGroupStatesRead(recordOf(defaults)?.groups),
                });
            }),
        installationDefaultToolGroupsUpdate: (installationId, groupIds) =>
            write(async () => {
                const answer = await deps.request(
                    "PUT",
                    `${installation(installationId)}/default-tools`,
                    { groups: groupIds },
                );
                const defaults = recordOf(answer)?.defaults;
                const read = defaultToolsRead(defaults);
                installationAnswered(installationId, {
                    ...(read ? { defaultTools: read } : {}),
                    defaultToolGroups: toolGroupStatesRead(recordOf(defaults)?.groups),
                });
            }),
        pluginEndpoints(owner) {
            if (disposed) return happyAgentPluginEndpointsStoreNone;
            const known = endpoints.get(owner);
            if (known) return known;
            const created = happyAgentPluginEndpointsStoreCreate({
                request: deps.request,
                ...(deps.sync ? { sync: deps.sync } : {}),
                owner,
            });
            endpoints.set(owner, created);
            return created;
        },
        installationCurrent(installationId) {
            if (disposed) return happyAgentPluginCurrentStoreNone;
            const known = currents.get(installationId);
            if (known) return known;
            const created = happyAgentPluginCurrentStoreCreate({
                request: deps.request,
                ...(deps.sync ? { sync: deps.sync } : {}),
                installationId,
            });
            currents.set(installationId, created);
            return created;
        },
        [Symbol.dispose]() {
            disposed = true;
            follow?.abort();
            follow = undefined;
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
            listeners.clear();
            for (const entry of endpoints.values()) entry[Symbol.dispose]();
            endpoints.clear();
            for (const entry of currents.values()) entry[Symbol.dispose]();
            currents.clear();
        },
    };
}

const NONE: HappyAgentPluginsSnapshot = { ...EMPTY, loading: false };

/** For a connection without plugins: nothing to read, nothing ever loads. */
export const happyAgentPluginsStoreNone: HappyAgentPluginsStore = {
    get: () => NONE,
    subscribe: () => () => undefined,
    pluginInstall: () => Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationRemove: () => Promise.resolve(),
    installationConfigure: () => Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationConnect: () => Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationDisconnect: () => Promise.resolve(),
    installationEnabledUpdate: () => Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationLabelUpdate: () => Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationDefaultToolsUpdate: () =>
        Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    installationDefaultToolGroupsUpdate: () =>
        Promise.reject(new UserError(t().desktop.plugins.noPlugins)),
    pluginEndpoints: () => happyAgentPluginEndpointsStoreNone,
    installationCurrent: () => happyAgentPluginCurrentStoreNone,
    [Symbol.dispose]: () => undefined,
};
