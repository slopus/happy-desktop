import type { ConfigurationBlock } from "happy-desktop-client";
import type { HappyAgentModel, HappyAgentModelProvider } from "./happyAgentTypes.js";
import { happyAgentPermissionLabel, happyAgentPermissionModeRead } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

function effortLabel(effort: string): string {
    const words = t().desktop.configChanges;
    switch (effort) {
        case "none":
            return words.effortNone;
        case "minimal":
            return words.effortMinimal;
        case "low":
            return words.effortLow;
        case "medium":
            return words.effortMedium;
        case "high":
            return words.effortHigh;
        case "xhigh":
            return words.effortXhigh;
        case "max":
            return words.effortMax;
        case "ultra":
            return words.effortUltra;
        case "persistent":
            return words.effortPersistent;
        default:
            return effort;
    }
}

/**
 * Only durable execution identity decides a switch; the current catalog only
 * names what changed. A model or account the catalog no longer lists keeps its ID.
 */
export function happyAgentConfigurationChanges(
    configuration: ConfigurationBlock,
    models: readonly HappyAgentModel[],
    providers: readonly HappyAgentModelProvider[] = [],
): readonly {
    readonly field: "model" | "account" | "provider" | "effort" | "permissions" | "speed";
    readonly text: string;
}[] {
    const { before, after } = configuration;
    if (before === null) return [];
    const changes: {
        field: "model" | "account" | "provider" | "effort" | "permissions" | "speed";
        text: string;
    }[] = [];
    const modelName = (id: string): string => models.find((model) => model.id === id)?.name ?? id;
    const providerName = (id: string): string =>
        providers.find((provider) => provider.id === id)?.name ?? id;
    const speedName = (modelId: string, tier: string | null): string =>
        models
            .find((model) => model.id === modelId)
            ?.serviceTierOptions.find((option) => option.id === tier)?.label ??
        (tier === null
            ? t().desktop.configChanges.speedDefault
            : tier === "fast"
              ? t().desktop.configChanges.speedFast
              : tier);
    const modelChanged = before.modelId !== after.modelId;
    if (modelChanged)
        changes.push({
            field: "model",
            text: t().desktop.configChanges.model({
                before: modelName(before.modelId),
                after: modelName(after.modelId),
            }),
        });
    const sameFamily =
        before.providerType !== undefined && before.providerType === after.providerType;
    const familyChanged =
        before.providerType !== undefined &&
        after.providerType !== undefined &&
        before.providerType !== after.providerType;
    if (sameFamily && before.account && after.account && before.account.id !== after.account.id) {
        changes.push({
            field: "account",
            text:
                before.account.label && after.account.label
                    ? t().desktop.configChanges.account({
                          before: before.account.label,
                          after: after.account.label,
                      })
                    : t().desktop.configChanges.accountChanged,
        });
    } else if (before.providerId !== after.providerId && !(modelChanged && familyChanged)) {
        // A known cross-family model switch already states the change.
        // Route IDs are authoritative even if family/account identity was withheld.
        changes.push({
            field: "provider",
            text: t().desktop.configChanges.provider({
                before: providerName(before.providerId),
                after: providerName(after.providerId),
            }),
        });
    }
    if (before.effort !== after.effort)
        changes.push({
            field: "effort",
            text: t().desktop.configChanges.effort({
                before: effortLabel(before.effort),
                after: effortLabel(after.effort),
            }),
        });
    // Retired modes read as Auto, so a change to or from one may state nothing.
    const accessBefore = happyAgentPermissionModeRead(before.permissionMode);
    const accessAfter = happyAgentPermissionModeRead(after.permissionMode);
    if (accessBefore !== accessAfter)
        changes.push({
            field: "permissions",
            text: t().desktop.configChanges.permissions({
                before: happyAgentPermissionLabel(accessBefore),
                after: happyAgentPermissionLabel(accessAfter),
            }),
        });
    if (before.serviceTier !== after.serviceTier)
        changes.push({
            field: "speed",
            text: t().desktop.configChanges.speed({
                before: speedName(before.modelId, before.serviceTier),
                after: speedName(after.modelId, after.serviceTier),
            }),
        });
    return changes;
}
