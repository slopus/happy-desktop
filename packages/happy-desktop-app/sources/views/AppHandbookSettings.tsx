import { useSyncExternalStore } from "react";
import {
    happyAgentSurfaceCatalogStoreNoop,
    type HappyAgentClockStore,
    type HappyAgentHandbookStore,
    type HappyAgentSurfaceCatalogStore,
    type HappyAgentTeamRoster,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import type { HappyAgentSettingsShellProps } from "happy-desktop-ui";
import { documentUserOf } from "../AppHappyAgentView";
import { HappyAgentHandbookSurface } from "./HappyAgentHandbookSurface";

/**
 * Settings › Handbook on a Happy Cloud server: the team's handbook, with the
 * page the address names open. The reader's caret is named from the server's
 * Surface catalog, as it is in a shared document.
 */
export function AppHandbookSettings(props: {
    readonly shell: Omit<
        HappyAgentSettingsShellProps,
        "children" | "title" | "description" | "parent" | "trailing" | "headerInline"
    >;
    readonly description: string;
    readonly handbook: HappyAgentHandbookStore;
    readonly itemId?: string;
    readonly clock: HappyAgentClockStore;
    readonly team?: HappyAgentTeamRoster;
    readonly workspace: HappyAgentWorkspaceStore;
    readonly surfaceCatalog?: HappyAgentSurfaceCatalogStore;
    onItemOpen(itemId?: string): void;
}) {
    const catalogStore = props.surfaceCatalog ?? happyAgentSurfaceCatalogStoreNoop;
    const catalog = useSyncExternalStore(
        catalogStore.subscribe,
        catalogStore.get,
        catalogStore.get,
    );
    return (
        <HappyAgentHandbookSurface
            clock={props.clock}
            description={props.description}
            handbook={props.handbook}
            {...(props.itemId === undefined ? {} : { itemId: props.itemId })}
            onItemOpen={props.onItemOpen}
            shell={props.shell}
            {...(props.team ? { team: props.team } : {})}
            user={documentUserOf(catalog)}
            workspace={props.workspace}
        />
    );
}
