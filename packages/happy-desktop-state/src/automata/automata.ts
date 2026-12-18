import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { automataListStoreCreate } from "./automataListStore.js";
import { happyAgentAutomataApiCreate } from "./automatonRead.js";
import { happyAgentCanvasApiCreate } from "./canvasRead.js";
import { canvasStoreCreate } from "./canvasStore.js";
import { automatonUsageStoreCreate } from "./automatonUsage.js";
import type { HappyAgentMenusSnapshot } from "../happyAgent/happyAgentTypes.js";
import type {
    HappyAgentAutomata,
    HappyAgentAutomatonId,
    HappyAgentAutomatonModel,
} from "./automatonTypes.js";

export * from "./automatonTypes.js";
export * from "./canvasTypes.js";
export { happyAgentAutomatonIdRead } from "./automatonRead.js";
export { happyAgentAutomatonLocation } from "./automataListStore.js";

/**
 * One Happy Cloud server's automata over its connection's own transport.
 * The list is made on first access and opens nothing until subscribed; it
 * says through its `availability` whether the server has automata. An
 * automaton's chat is its root agent's ordinary conversation, opened through
 * the workspace at `happyAgentAutomatonLocation`.
 */
export function happyAgentAutomataCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which pictures are read from. */
    readonly endpoint: string;
}): HappyAgentAutomata {
    const api = happyAgentAutomataApiCreate(deps.request, deps.endpoint);
    const canvasApi = happyAgentCanvasApiCreate(deps.request, deps.endpoint);
    let list: ReturnType<typeof automataListStoreCreate> | undefined;
    const canvases = new Map<HappyAgentAutomatonId, ReturnType<typeof canvasStoreCreate>>();
    const usages = new Map<HappyAgentAutomatonId, ReturnType<typeof automatonUsageStoreCreate>>();
    let disposed = false;
    return {
        list: () =>
            (list ??= automataListStoreCreate({
                api,
                sync: deps.sync,
                // What its canvas showed goes with it; shown again, it is read anew.
                hidden(automatonId) {
                    canvases.get(automatonId)?.[Symbol.dispose]();
                    canvases.delete(automatonId);
                    usages.get(automatonId)?.[Symbol.dispose]();
                    usages.delete(automatonId);
                },
                // A stop ends its runs: read whether any still goes, so Stop settles.
                stopped(automatonId) {
                    usages.get(automatonId)?.refresh();
                },
            })),
        canvas(automatonId) {
            const held = canvases.get(automatonId);
            if (held) return held;
            const store = canvasStoreCreate({
                api: canvasApi,
                sync: deps.sync,
                automatonId,
                // A `404` there may mean it is hidden now, which its own route says.
                missing: () => list?.automatonVerify(automatonId),
            });
            if (!disposed) canvases.set(automatonId, store);
            return store;
        },
        usage(automatonId) {
            const held = usages.get(automatonId);
            if (held) return held;
            const store = automatonUsageStoreCreate({
                request: deps.request,
                automatonId,
                missing: () => list?.automatonVerify(automatonId),
            });
            if (!disposed) usages.set(automatonId, store);
            return store;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
            for (const store of canvases.values()) store[Symbol.dispose]();
            canvases.clear();
            for (const store of usages.values()) store[Symbol.dispose]();
            usages.clear();
        },
    };
}

/**
 * The model pickers as they stand for an automaton: its conversation's
 * catalog, with the automaton's own model as the one chosen, since that model
 * wins over whatever its agent's session last ran on.
 */
export function happyAgentAutomatonMenus(
    menus: HappyAgentMenusSnapshot,
    model: HappyAgentAutomatonModel,
): HappyAgentMenusSnapshot {
    const modelOptions = menus.modelOptions.map((option) => {
        const current = option.providerId === model.providerId && option.modelId === model.modelId;
        return option.current === current ? option : { ...option, current };
    });
    const currentOption = modelOptions.find((option) => option.current);
    const { currentOption: _held, currentServiceTier: _tier, ...rest } = menus;
    return {
        ...rest,
        modelOptions,
        currentProviderId: model.providerId,
        currentModelId: model.modelId,
        currentEffort: model.effort,
        ...(currentOption === undefined ? {} : { currentOption }),
        ...(model.serviceTier === null ? {} : { currentServiceTier: model.serviceTier }),
    };
}
