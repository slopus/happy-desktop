import type { DaemonConfig, GitFileChange, Project } from "happy-desktop-client";
import { happyAgentProviderGroupRead } from "./happyAgentProviderGroup.js";
import type {
    HappyAgentChangedFileDocument,
    HappyAgentGitChangedFile,
    HappyAgentModel,
    HappyAgentModelCatalog,
    HappyAgentProjectCompute,
    HappyAgentProjectSettingsInput,
    HappyAgentProjectSettingsState,
    HappyAgentProjectId,
    HappyAgentServiceTierChoice,
    HappyAgentThinkingLevel,
} from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

type ProviderModel = DaemonConfig["providers"][string]["models"][number];

/** The IDs of the speeds Happy names itself, slowest to fastest. */
const SERVICE_TIER_IDS: readonly string[] = ["priority", "ultrafast"];

/** What a speed named only by its ID is called. */
function serviceTierLabel(id: string): string | undefined {
    if (id === "priority") return t().desktop.serviceTier.fast;
    if (id === "ultrafast") return t().desktop.serviceTier.ultrafast;
    return undefined;
}

/**
 * The speed menu for the faster tiers an account serves, which the server
 * names only by ID: the default first, then each tier, slowest to fastest.
 * `named` is a menu the agent already labelled, whose labels win. A tier
 * nothing names is left out, and with no faster tier there is no menu.
 */
export function happyAgentServiceTierChoices(
    tiers: readonly string[] | undefined,
    named: readonly HappyAgentServiceTierChoice[],
): readonly HappyAgentServiceTierChoice[] {
    if (tiers === undefined) return [];
    const faster = [
        ...SERVICE_TIER_IDS.filter((id) => tiers.includes(id)),
        ...named.flatMap((option) =>
            option.id !== null && !SERVICE_TIER_IDS.includes(option.id) && tiers.includes(option.id)
                ? [option.id]
                : [],
        ),
    ].map(
        (id): HappyAgentServiceTierChoice => ({
            id,
            label: named.find((option) => option.id === id)?.label ?? serviceTierLabel(id) ?? id,
        }),
    );
    if (faster.length === 0) return [];
    return [
        named.find((option) => option.id === null) ?? {
            id: null,
            label: t().desktop.serviceTier.regular,
        },
        ...faster,
    ];
}

function modelProject(
    config: DaemonConfig,
    modelId: string,
    reference?: ProviderModel,
): HappyAgentModel | undefined {
    const definition = config.models[modelId];
    if (definition === undefined) return undefined;
    const wire = wireOf(reference) ?? wireOf(definition);
    return {
        id: modelId,
        name: reference?.name ?? definition.name,
        serviceTierOptions: (
            reference?.serviceTierOptions ??
            definition.serviceTierOptions ??
            // A server that names its tiers without a menu, as Happy Cloud did.
            happyAgentServiceTierChoices(reference?.serviceTiers ?? definition.serviceTiers, [])
        ).map((option) => ({ id: option.id, label: option.label })),
        thinkingLevels: (reference?.efforts ?? definition.efforts) as HappyAgentThinkingLevel[],
        defaultThinkingLevel: (reference?.defaultEffort ??
            definition.defaultEffort) as HappyAgentThinkingLevel,
        ...(definition.contextWindow === null ? {} : { contextWindow: definition.contextWindow }),
        // An older daemon omits the threshold; the gauge then has no notch to draw rather than a
        // guessed one.
        ...(definition.autoCompactWindow === undefined || definition.autoCompactWindow === null
            ? {}
            : { autoCompactWindow: definition.autoCompactWindow }),
        ...(wire === undefined ? {} : { wire }),
    };
}

/**
 * The name a team's own endpoint is sent, which Happy Cloud adds to its
 * models in `/v0/config` beyond the daemon's schema.
 */
function wireOf(model: object | undefined): string | undefined {
    const wire = (model as { readonly wire?: unknown } | undefined)?.wire;
    return typeof wire === "string" && wire !== "" ? wire : undefined;
}

/** Projects Happy Agent's `/v0/config` model catalog into the product model vocabulary. */
export function happyAgentModelCatalogProject(config: DaemonConfig): HappyAgentModelCatalog {
    return {
        defaultModelId: config.defaults.modelId,
        defaultProviderId: config.defaults.providerId,
        defaultEffort: config.defaults.effort as HappyAgentThinkingLevel,
        models: Object.keys(config.models).flatMap((modelId) => {
            const model = modelProject(config, modelId);
            return model === undefined ? [] : [model];
        }),
        providers: Object.entries(config.providers).map(([providerId, provider]) => {
            // Happy Cloud adds the picker section beyond the daemon's schema.
            const group = happyAgentProviderGroupRead(
                (provider as { readonly group?: unknown }).group,
            );
            const references = provider.models.filter((model) => model.enabled);
            const models = references.flatMap((reference) => {
                const model = modelProject(config, reference.id, reference);
                return model === undefined ? [] : [model];
            });
            return {
                enabled: provider.enabled,
                hidden: provider.hidden ?? false,
                hiddenModels: references
                    .filter((reference) => reference.hidden === true)
                    .map((reference) => reference.id),
                ...(provider.pool === undefined ? {} : { poolMembers: provider.pool.members }),
                id: providerId,
                ...(provider.name === undefined ? {} : { name: provider.name }),
                ...(group ? { group } : {}),
                type: provider.type,
                models,
                ...(provider.enabled
                    ? models.length === 0
                        ? { disabledReason: "no_models" as const }
                        : {}
                    : { disabledReason: "not_enabled" as const }),
            };
        }),
    };
}

/** Projects what the host holds about a project's new workspaces: compute, setup, first words. */
export function happyAgentProjectSettingsProject(project: Project): HappyAgentProjectSettingsState {
    const selected = project.settings.defaultWorkspaceCompute;
    const initialPrompt = project.settings.workspaceInitialPrompt;
    return {
        projectId: project.id as HappyAgentProjectId,
        // Happy Agent versions the project resource rather than maintaining a
        // second counter for one setting. The UI uses this only as opaque
        // confirmed-state metadata.
        generation: project.initialization.attempt,
        // A runner is a place Happy cannot name or choose yet, so a project on
        // one states nothing here rather than being shown as this machine.
        ...(selected.type === "runner"
            ? {}
            : {
                  compute:
                      selected.type === "host"
                          ? ({ type: "local" } as const)
                          : ({ type: "docker", image: selected.image } as const),
              }),
        // An older daemon does not report the list; nothing is shown rather than
        // a guess.
        setupCommands: project.workspaceSetupCommands ?? [],
        ...(initialPrompt === undefined || initialPrompt === null ? {} : { initialPrompt }),
    };
}

export function happyAgentComputeRequest(
    compute: HappyAgentProjectCompute | undefined,
): { readonly type: "host" } | { readonly type: "docker"; readonly image: string } {
    return compute?.type === "docker" ? { type: "docker", image: compute.image } : { type: "host" };
}

/** The whole settings body the host replaces: compute, and the first message or `null` for none. */
export function happyAgentProjectSettingsRequest(settings: HappyAgentProjectSettingsInput): {
    readonly defaultWorkspaceCompute: ReturnType<typeof happyAgentComputeRequest>;
    readonly workspaceInitialPrompt: string | null;
} {
    return {
        defaultWorkspaceCompute: happyAgentComputeRequest(settings.compute),
        workspaceInitialPrompt: settings.initialPrompt ?? null,
    };
}

export function happyAgentGitChangeProject(change: GitFileChange): HappyAgentGitChangedFile {
    const status =
        change.status === "added" ||
        change.status === "deleted" ||
        change.status === "renamed" ||
        change.status === "untracked"
            ? change.status
            : "modified";
    return {
        path: change.path,
        status,
        // Git state is a computed snapshot rather than a versioned resource.
        // The facts that affect an open diff are its status and line counts.
        revision: `${status}:${change.insertions}:${change.deletions}`,
        ...(change.binary ? {} : { addedLines: change.insertions, deletedLines: change.deletions }),
    };
}

export function happyAgentChangedFileProject(input: {
    readonly path: string;
    readonly oldPath?: string;
    readonly oldContent: string;
    readonly newContent: string;
    readonly hash?: string;
}): HappyAgentChangedFileDocument {
    return {
        path: input.path,
        oldPath: input.oldPath ?? input.path,
        oldContent: input.oldContent,
        newContent: input.newContent,
        ...(input.hash === undefined ? {} : { hash: input.hash }),
    };
}

export function happyAgentTextEncodeBase64(value: string): string {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
}

export function happyAgentTextDecodeBase64(value: string): string {
    const binary = atob(value);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}
