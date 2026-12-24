import { happyAgentCloudOperatorProvider } from "./happyAgentCloudProviders.js";
import type { HappyAgentProviderGroup } from "./happyAgentProviderGroup.js";
import type { HappyAgentModelProvider, HappyAgentThinkingLevel } from "./happyAgentTypes.js";

/**
 * A model and effort the person keeps at the top of the model picker. It names
 * the picker section the model is served from, a group of accounts such as
 * Claude's subscriptions, and never one account in it. The same model may be
 * pinned at several efforts and in several sections.
 */
export interface HappyAgentModelPin {
    readonly sectionId: string;
    readonly modelId: string;
    /** Absent for a model that takes no effort. */
    readonly effort?: HappyAgentThinkingLevel;
}

/** What decides the picker section a provider is listed in. */
export interface HappyAgentModelSectionSource {
    readonly providerId: string;
    readonly providerType: string;
    readonly group?: HappyAgentProviderGroup;
}

/**
 * Whether the server sorts these providers into picker sections itself, as
 * Happy Cloud does. Happy Agent groups none.
 */
export function happyAgentModelSectionsGrouped(
    sources: readonly HappyAgentModelSectionSource[],
): boolean {
    return sources.some(
        (source) =>
            source.group !== undefined || happyAgentCloudOperatorProvider(source.providerId),
    );
}

/**
 * The picker section a provider's models are listed in. A server that groups
 * its providers decides every section, and one it puts in no group is a section
 * of its own. Otherwise accounts are listed by service: every `claude` account
 * under Claude.
 */
export function happyAgentModelSectionId(
    source: HappyAgentModelSectionSource,
    grouped: boolean,
): string {
    if (source.group) return source.group.id;
    return grouped ? source.providerId : source.providerType;
}

export function happyAgentModelPinSame(left: HappyAgentModelPin, right: HappyAgentModelPin) {
    return (
        left.sectionId === right.sectionId &&
        left.modelId === right.modelId &&
        left.effort === right.effort
    );
}

/**
 * The account a pin runs on now: the first of `preferred` in its section that
 * serves the model, else the section's first that does. Nothing when no usable
 * account there offers the model at the pinned effort any more.
 */
export function happyAgentModelPinProvider(
    providers: readonly HappyAgentModelProvider[],
    pin: HappyAgentModelPin,
    preferred: readonly (string | undefined)[],
): HappyAgentModelProvider | undefined {
    const listed = providers.filter((provider) => !provider.hidden && provider.models.length > 0);
    const sourceOf = (provider: HappyAgentModelProvider): HappyAgentModelSectionSource => ({
        providerId: provider.id,
        providerType: provider.type,
        ...(provider.group === undefined ? {} : { group: provider.group }),
    });
    const grouped = happyAgentModelSectionsGrouped(listed.map(sourceOf));
    const serving = listed.filter((provider) => {
        if (provider.disabledReason !== undefined) return false;
        if (happyAgentModelSectionId(sourceOf(provider), grouped) !== pin.sectionId) return false;
        const model = provider.models.find((candidate) => candidate.id === pin.modelId);
        if (model === undefined || provider.hiddenModels.includes(model.id)) return false;
        return model.thinkingLevels.length === 0
            ? pin.effort === undefined
            : pin.effort !== undefined && model.thinkingLevels.includes(pin.effort);
    });
    for (const id of preferred) {
        const provider = serving.find((candidate) => candidate.id === id);
        if (provider) return provider;
    }
    return serving[0];
}

/** The pins with `pin` added at the end, or taken out. The same list when nothing changes. */
export function happyAgentModelPinsUpdate(
    pins: readonly HappyAgentModelPin[],
    pin: HappyAgentModelPin,
    pinned: boolean,
): readonly HappyAgentModelPin[] {
    if (pins.some((entry) => happyAgentModelPinSame(entry, pin)) === pinned) return pins;
    return pinned ? [...pins, pin] : pins.filter((entry) => !happyAgentModelPinSame(entry, pin));
}

/**
 * The pins with `pin` changed to another effort where it stands. When that
 * effort is pinned already the two become one, on the earlier place.
 */
export function happyAgentModelPinsEffortUpdate(
    pins: readonly HappyAgentModelPin[],
    pin: HappyAgentModelPin,
    effort: HappyAgentThinkingLevel,
): readonly HappyAgentModelPin[] {
    const changed = { ...pin, effort };
    if (pin.effort === effort || !pins.some((entry) => happyAgentModelPinSame(entry, pin)))
        return pins;
    return pins
        .map((entry) => (happyAgentModelPinSame(entry, pin) ? changed : entry))
        .filter(
            (entry, index, all) =>
                all.findIndex((other) => happyAgentModelPinSame(other, entry)) === index,
        );
}

/**
 * The pins with `pin` moved in front of `before`, or to the end without one.
 * Neighbours are named rather than counted, so a pin the catalog cannot serve
 * now, which no picker shows, keeps its place.
 */
export function happyAgentModelPinsMove(
    pins: readonly HappyAgentModelPin[],
    pin: HappyAgentModelPin,
    before: HappyAgentModelPin | undefined,
): readonly HappyAgentModelPin[] {
    const moved = pins.find((entry) => happyAgentModelPinSame(entry, pin));
    if (moved === undefined || (before && happyAgentModelPinSame(before, pin))) return pins;
    const rest = pins.filter((entry) => entry !== moved);
    const at = before ? rest.findIndex((entry) => happyAgentModelPinSame(entry, before)) : -1;
    if (before && at < 0) return pins;
    return at < 0 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)];
}
