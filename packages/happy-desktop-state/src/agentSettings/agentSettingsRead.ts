import type { HappyAgentProviderTokenCounts } from "../happyAgent/happyAgentProviderUsageStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import {
    HAPPY_AGENT_AGENT_NETWORK_MODES,
    type HappyAgentAgentNetwork,
    type HappyAgentAgentNetworkMode,
    type HappyAgentAgentSettings,
    type HappyAgentAgentSettingsChanges,
    type HappyAgentAgentUsageNode,
    type HappyAgentAgentUsageTree,
} from "./agentSettingsTypes.js";

/*
 * Agent settings and usage trees (happy-cluster, `capabilities.agentSettings`).
 * The published `happy-desktop-client` does not name these routes yet, so this
 * file is the one place their wire shape is read.
 */

/** Says an agent's settings changed: `{ agentId, version }`, a hint to read them again. */
export const HAPPY_AGENT_AGENT_SETTINGS_EVENT = "agent.settings.updated";

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isCount = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0;
const strings = (value: unknown): readonly string[] =>
    Array.isArray(value) ? value.filter(isString) : [];

function networkRead(value: unknown): HappyAgentAgentNetwork | undefined {
    const network = recordOf(value);
    const mode = HAPPY_AGENT_AGENT_NETWORK_MODES.find((known) => known === network?.mode);
    if (!network || mode === undefined) return undefined;
    return {
        mode: mode satisfies HappyAgentAgentNetworkMode,
        allowedHosts: strings(network.allowedHosts),
        packageManagers: network.packageManagers === true,
    };
}

/** An agent's settings, or undefined for an answer that holds none. */
export function happyAgentAgentSettingsRead(answer: unknown): HappyAgentAgentSettings | undefined {
    const settings = recordOf(recordOf(answer)?.settings);
    const network = networkRead(settings?.network);
    const limits = recordOf(settings?.limits);
    const can = recordOf(settings?.can);
    if (
        !settings ||
        !network ||
        !limits ||
        !can ||
        !isString(settings.agentId) ||
        !isString(settings.version) ||
        !isString(settings.reviewGuidance) ||
        !isCount(limits.instructionsBytes) ||
        !isCount(limits.reviewGuidanceBytes) ||
        !isCount(limits.allowedHosts)
    )
        return undefined;
    return {
        agentId: settings.agentId,
        version: settings.version,
        instructions: isString(settings.instructions) ? settings.instructions : null,
        reviewGuidance: settings.reviewGuidance,
        network,
        packageManagerHosts: strings(settings.packageManagerHosts),
        limits: {
            instructionsBytes: limits.instructionsBytes,
            reviewGuidanceBytes: limits.reviewGuidanceBytes,
            allowedHosts: limits.allowedHosts,
        },
        can: {
            instructions: can.instructions === true,
            security: can.security === true,
            network: can.network === true,
        },
    };
}

/** Which agent an `agent.settings.updated` names, and the version it now has. */
export function happyAgentAgentSettingsEventRead(
    payload: unknown,
): { readonly agentId: string; readonly version: string | null } | undefined {
    const body = recordOf(payload);
    if (!isString(body?.agentId)) return undefined;
    return { agentId: body.agentId, version: isString(body.version) ? body.version : null };
}

/** The settings a refusal of a stale version carries; undefined for any other refusal. */
export function happyAgentAgentSettingsConflict(
    error: unknown,
): HappyAgentAgentSettings | undefined {
    return error instanceof HappyCloudRequestRefusal &&
        (error.status === 409 || error.status === 412)
        ? happyAgentAgentSettingsRead(error.body)
        : undefined;
}

const settingsPath = (agentId: string) => `v0/agents/${encodeURIComponent(agentId)}/settings`;

function settingsOf(answer: unknown): HappyAgentAgentSettings {
    const settings = happyAgentAgentSettingsRead(answer);
    if (!settings) throw new Error("Happy Cloud answered without the agent's settings.");
    return settings;
}

/** `GET /v0/agents/:rootAgentId/settings`. */
export async function happyAgentAgentSettingsGet(
    request: HappyCloudRequest,
    agentId: string,
    signal: AbortSignal,
): Promise<HappyAgentAgentSettings> {
    return settingsOf(await request("GET", settingsPath(agentId), undefined, undefined, signal));
}

/** `PATCH /v0/agents/:rootAgentId/settings` against the version it replaces; the settings as changed. */
export async function happyAgentAgentSettingsPatch(
    request: HappyCloudRequest,
    agentId: string,
    version: string,
    changes: HappyAgentAgentSettingsChanges,
    mutationId: string,
): Promise<HappyAgentAgentSettings> {
    return settingsOf(
        await request(
            "PATCH",
            settingsPath(agentId),
            { ...changes, mutationId },
            { "if-match": version },
        ),
    );
}

const count = (value: unknown): number => (isCount(value) ? value : 0);

/** `{ [provider]: { [model]: counts } }` as one sum; a field not recorded counts nothing. */
function countsRead(value: unknown): HappyAgentProviderTokenCounts {
    let inputTokens = 0;
    let outputTokens = 0;
    let cacheReadTokens = 0;
    let cacheWriteTokens = 0;
    for (const models of Object.values(recordOf(value) ?? {}))
        for (const fields of Object.values(recordOf(models) ?? {})) {
            const counts = recordOf(fields);
            inputTokens += count(counts?.input);
            outputTokens += count(counts?.output);
            cacheReadTokens += count(counts?.cacheRead);
            cacheWriteTokens += count(counts?.cacheWrite);
        }
    return { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens };
}

const KINDS = ["root", "subtask", "subagent"] as const;

/**
 * `GET /v0/agents/:rootAgentId/usage/tree` as the client models it. Agents come
 * root first and then oldest first; here each stands under the one that made
 * it, and one whose parent is not listed stands under the root.
 */
export function happyAgentAgentUsageTreeRead(answer: unknown): HappyAgentAgentUsageTree {
    const body = recordOf(answer);
    if (!body || !Array.isArray(body.agents))
        throw new Error("Happy Cloud answered without the agents' usage.");
    const total = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    const listed = body.agents.flatMap((entry): Omit<HappyAgentAgentUsageNode, "depth">[] => {
        const node = recordOf(entry);
        const kind = KINDS.find((known) => known === node?.kind);
        if (!node || !isString(node.agentId) || kind === undefined) return [];
        const counts = countsRead(node.usage);
        total.inputTokens += counts.inputTokens;
        total.outputTokens += counts.outputTokens;
        total.cacheReadTokens += counts.cacheReadTokens;
        total.cacheWriteTokens += counts.cacheWriteTokens;
        return [
            {
                agentId: node.agentId,
                parentAgentId: isString(node.parentAgentId) ? node.parentAgentId : null,
                title: isString(node.title) && node.title.trim() !== "" ? node.title : null,
                kind,
                running: node.running === true,
                archived: node.archived === true,
                totalTokens:
                    counts.inputTokens +
                    counts.outputTokens +
                    counts.cacheReadTokens +
                    counts.cacheWriteTokens,
            },
        ];
    });
    const root = listed.find((node) => node.kind === "root");
    const ids = new Set(listed.map((node) => node.agentId));
    const under = new Map<string, Omit<HappyAgentAgentUsageNode, "depth">[]>();
    for (const node of listed) {
        if (node === root) continue;
        const parent =
            node.parentAgentId !== null && ids.has(node.parentAgentId)
                ? node.parentAgentId
                : (root?.agentId ?? "");
        under.set(parent, [...(under.get(parent) ?? []), node]);
    }
    const agents: HappyAgentAgentUsageNode[] = [];
    const placed = new Set<string>();
    const place = (node: Omit<HappyAgentAgentUsageNode, "depth">, depth: number): void => {
        if (placed.has(node.agentId)) return;
        placed.add(node.agentId);
        agents.push({ ...node, depth });
        for (const child of under.get(node.agentId) ?? []) place(child, depth + 1);
    };
    if (root) place(root, 0);
    for (const node of listed) place(node, root ? 1 : 0);
    return {
        agents,
        truncated: body.truncated === true,
        artifacts: isCount(body.artifacts) ? body.artifacts : null,
        counts: total,
        totalTokens:
            total.inputTokens + total.outputTokens + total.cacheReadTokens + total.cacheWriteTokens,
    };
}
