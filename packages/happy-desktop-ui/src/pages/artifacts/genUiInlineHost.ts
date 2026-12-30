import type { HappyAgentGenUiActionResult, HappyAgentGenUiSource } from "happy-desktop-state";
import type {
    GenUiClusterSecretHost,
    GenUiHandbookHost,
    GenUiPluginHost,
    GenUiSecretHost,
    GenUiTeamComputersHost,
} from "../../genUi/GenUiArtifact";
import type { GenUiActionType } from "../../genUi/genUiRender";
import type { GenUiActionHandler } from "../../genUi/GenUiRenderView";

/** What a Gen UI artifact in a reply may ask its conversation to do. */
export interface GenUiInlineHost {
    readonly onAction: GenUiActionHandler;
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    /** Actions this host would run for someone who may write where the card is held. */
    readonly actionsViewOnly?: ReadonlySet<GenUiActionType>;
    /** Opens and saves a Happy Agent's `secret` forms. */
    readonly secrets?: GenUiSecretHost;
    /** Opens and saves `cluster_secret` forms, on a Happy Cloud server. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Opens `plugin` elements' pages and submits their setup to the agent that asked. */
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    /** Explains computers and asks the Chief of Staff for a team one. */
    readonly teamComputers?: GenUiTeamComputersHost;
    /** A version's element states, where the server answers actions with results. */
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
}

/** What a Gen UI artifact takes from the host it is drawn in. */
export function genUiArtifactHost(host: GenUiInlineHost) {
    return {
        actionsSupported: host.actionsSupported,
        ...(host.actionsViewOnly ? { actionsViewOnly: host.actionsViewOnly } : {}),
        onAction: host.onAction,
        ...(host.secrets ? { secrets: host.secrets } : {}),
        ...(host.clusterSecrets ? { clusterSecrets: host.clusterSecrets } : {}),
        ...(host.plugins ? { plugins: host.plugins } : {}),
        ...(host.handbook ? { handbook: host.handbook } : {}),
        ...(host.teamComputers ? { teamComputers: host.teamComputers } : {}),
        ...(host.results ? { results: host.results } : {}),
    };
}
