import { useSyncExternalStore } from "react";
import type {
    HappyAgentMemory,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntitySnapshot,
} from "happy-desktop-state";
import { HappyAgentMemoryPage, type HappyAgentActivityCardActions } from "happy-desktop-ui";

const SUBSCRIBE_NONE = () => () => undefined;
const ENTITY_NONE = (): HappyAgentMemoryEntitySnapshot | undefined => undefined;

/**
 * The Memory page of one Happy Cloud server: its graph and tables, live, and
 * the entity the address names beside them. Selecting another entity goes
 * through `onEntitySelect`, so the window's Back and Forward walk the entities
 * the reader opened.
 */
export function HappyAgentMemorySurface(props: {
    readonly memory: HappyAgentMemory;
    /** Whether the reader's account has Memory installed, as the feature list says. */
    readonly available: boolean;
    readonly entityId?: string;
    readonly actions?: HappyAgentActivityCardActions;
    readonly onEntitySelect: (entityId: string | undefined) => void;
}) {
    const graphStore = props.memory.graph();
    const graph = useSyncExternalStore(graphStore.subscribe, graphStore.get, graphStore.get);
    const entityStore =
        props.entityId === undefined
            ? undefined
            : props.memory.entity(props.entityId as HappyAgentMemoryEntityId);
    const entity = useSyncExternalStore(
        entityStore?.subscribe ?? SUBSCRIBE_NONE,
        entityStore?.get ?? ENTITY_NONE,
        entityStore?.get ?? ENTITY_NONE,
    );
    return (
        <HappyAgentMemoryPage
            {...(props.actions ? { actions: props.actions } : {})}
            availability={props.available ? graph.availability : "unsupported"}
            entity={
                entity
                    ? {
                          phase: entity.phase,
                          view: entity.view,
                          error: entity.error?.message ?? null,
                      }
                    : null
            }
            error={graph.error?.message ?? null}
            graph={graph.graph}
            loading={graph.loading}
            onEntitySelect={(id) => props.onEntitySelect(id ?? undefined)}
            refusal={graph.refusal}
            selectedId={entity ? entity.id : null}
        />
    );
}
