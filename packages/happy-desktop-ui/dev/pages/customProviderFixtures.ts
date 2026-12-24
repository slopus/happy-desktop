import type {
    LocalOnboardingAssistant,
    LocalOnboardingCustomProvider,
} from "../../src/LocalOnboardingScreen";
import type {
    HappyAgentCustomProviderEndpointModels,
    HappyAgentCustomProviderValues,
} from "../../src/pages/settings/HappyAgentCustomProviderDialog";
import type { HappyAgentProviderRow } from "../../src/pages/settings/HappyAgentProviderSettings";

/**
 * A corporate machine: no CLI signed in, and its model access configured in
 * `happy.toml` instead, each provider with its own check.
 */
export const customProviders: readonly LocalOnboardingCustomProvider[] = [
    {
        authentication: "error",
        id: "corp-sso",
        kind: "Bedrock",
        type: "bedrock",
        message:
            "No AWS credentials found for profile `corp-sso`. Run `aws sso login --profile corp-sso` or add credentials for that profile, then try again.",
        name: "Bedrock · corp-sso",
    },
    {
        authentication: "error",
        id: "gateway",
        kind: "OpenAI-compatible",
        type: "openai_compatible",
        message:
            "The TLS certificate of llm.corp.example is not trusted (self-signed certificate in chain). If your network uses a TLS-inspecting proxy, set NODE_EXTRA_CA_CERTS to your organization's CA bundle for Happy and restart it.",
        name: "Internal gateway",
    },
    {
        authentication: "valid",
        id: "anthropic-key",
        kind: "Claude",
        type: "claude",
        name: "Claude API key",
    },
];

/** Claude Code and Codex installed but not signed in, Grok not here. */
export function customProvidersAssistants(
    authentication: "checking" | "invalid",
): LocalOnboardingAssistant[] {
    return [
        {
            command: "/opt/homebrew/bin/claude",
            connect: { installable: true, installed: true },
            id: "claude",
            status: "found",
            // Settled, its check ran out of time behind the same proxy.
            ...(authentication === "checking"
                ? { authentication }
                : { authentication: "error", message: "Timed out after 60s" }),
        },
        {
            authentication,
            command: "/opt/homebrew/bin/codex",
            connect: { installable: true, installed: true },
            id: "codex",
            status: "found",
        },
        {
            authentication: "unavailable",
            connect: { installable: true, installed: false },
            id: "grok",
            status: "missing",
        },
    ];
}

/** The same machine mid-check: the API key has answered, the other two are still out. */
export const customProvidersChecking: readonly LocalOnboardingCustomProvider[] =
    customProviders.map((provider) =>
        provider.authentication === "valid"
            ? provider
            : {
                  authentication: "checking",
                  id: provider.id,
                  kind: provider.kind,
                  name: provider.name,
                  type: provider.type,
              },
    );

/*
 * River AI's own OpenAI-compatible endpoint, as its `GET /models` really
 * answers: nine models, sorted, no context sizes.
 */
export const riverBaseUrl = "https://api.river.ai/v1";

export const riverModels: HappyAgentCustomProviderEndpointModels = {
    status: "loaded",
    models: [
        { id: "GLM-5.3" },
        { id: "Qwen/Qwen3.5-9B" },
        { id: "Qwen/Qwen3.8-27B-FP8" },
        { id: "deepseek-ai/DeepSeek-V4.1-Flash" },
        { id: "deepseek-ai/DeepSeek-V4.1-Flash-1017" },
        { id: "moonshotai/Kimi-K3" },
        { id: "moonshotai/Kimi-K3.1-Pro" },
        { id: "nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-NVFP4" },
        { id: "zai-org/GLM-5.3-Flash" },
    ],
};

/** The endpoint answered 404 at `/models`: the server's sentence, and typing them in. */
export const riverModelsNotFound: HappyAgentCustomProviderEndpointModels = {
    status: "failed",
    message: "The endpoint has no model list at /models (HTTP 404).",
};

/** River saved with two of its models picked from the list. */
export const riverProviderValues: HappyAgentCustomProviderValues = {
    providerId: "river",
    name: "River AI",
    baseUrl: riverBaseUrl,
    protocol: "openai_responses",
    promptCacheKey: false,
    models: [
        {
            id: "moonshotai/Kimi-K3.1-Pro",
            name: "Kimi K3.1 Pro",
            contextWindow: 128000,
            images: false,
            efforts: ["low", "high", "max"],
        },
        { id: "GLM-5.3", name: "GLM-5.3", contextWindow: null, images: false, efforts: [] },
    ],
};

/** River's card: each model with the exact name Happy sends it. */
export const riverProviderRow: HappyAgentProviderRow = {
    custom: { protocol: "openai_responses" },
    enabled: true,
    id: "river",
    keys: {
        addable: true,
        source: "tenant",
        list: [{ enabled: true, id: "default", label: "River key", state: "ready" }],
    },
    models: [
        {
            contextWindow: 128000,
            efforts: [],
            enabled: true,
            id: "river:river/moonshotai/Kimi-K3.1-Pro",
            isDefault: false,
            modelId: "river/moonshotai/Kimi-K3.1-Pro",
            name: "Kimi K3.1 Pro",
            wire: "moonshotai/Kimi-K3.1-Pro",
        },
        {
            efforts: [],
            enabled: true,
            id: "river:river/GLM-5.3",
            isDefault: false,
            modelId: "river/GLM-5.3",
            name: "GLM-5.3",
            wire: "GLM-5.3",
        },
    ],
    name: "River AI",
    serviceTiers: [],
    status: "ready",
};
