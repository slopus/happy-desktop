import { t } from "happy-desktop-i18n";
/**
 * What each plugin a Happy Cloud server offers is for, by the job it does for
 * a team, with the few words a short row has room for. The server's catalog
 * names a plugin and describes it in a paragraph; it does not group plugins
 * or say what a sign-in needs in two words, so this table does, keyed by the
 * server's plugin ID. A plugin the table does not name has no job, and a
 * plugin the server does not offer is never shown because the table names it.
 */

/** The jobs onboarding groups tools by. `code` is GitHub's alone. */
export type HappyAgentPluginJob = "code" | "ship" | "apps" | "web" | "growth";

/** GitHub's plugin ID on every Happy Cloud server. */
export const HAPPY_AGENT_PLUGIN_GITHUB = "github";

/** The jobs after Code, in the order they are offered, with their names. */
export const HAPPY_AGENT_PLUGIN_JOBS: readonly {
    readonly id: Exclude<HappyAgentPluginJob, "code">;
    readonly title: string;
}[] = [
    {
        id: "ship",
        get title() {
            return t().desktop.pluginJobs.ship;
        },
    },
    {
        id: "apps",
        get title() {
            return t().desktop.pluginJobs.apps;
        },
    },
    {
        id: "web",
        get title() {
            return t().desktop.pluginJobs.web;
        },
    },
    {
        id: "growth",
        get title() {
            return t().desktop.pluginJobs.growth;
        },
    },
];

/** One plugin's place among the jobs and its short words. */
export interface HappyAgentPluginJobEntry {
    /** Absent for a plugin offered only under "And N more". */
    readonly job?: HappyAgentPluginJob;
    /** A handful of words for a row; the server's description is a paragraph. */
    readonly summary: string;
    /** What the person brings to sign in, in two or three words. */
    readonly needs: string;
}

/** In each job, the order its plugins are listed in. */
function entries(): ReadonlyMap<string, HappyAgentPluginJobEntry> {
    return new Map([
        [
            HAPPY_AGENT_PLUGIN_GITHUB,
            {
                job: "code",
                summary: t().desktop.pluginJobs.githubSummary,
                needs: t().desktop.pluginJobs.githubNeeds,
            },
        ],
        [
            "vercel",
            {
                job: "ship",
                summary: t().desktop.pluginJobs.vercelSummary,
                needs: t().desktop.pluginJobs.accessToken,
            },
        ],
        [
            "cloudflare",
            {
                job: "ship",
                summary: t().desktop.pluginJobs.cloudflareSummary,
                needs: t().desktop.pluginJobs.apiToken,
            },
        ],
        [
            "kubernetes",
            {
                job: "ship",
                summary: t().desktop.pluginJobs.kubernetesSummary,
                needs: t().desktop.pluginJobs.serviceAccountToken,
            },
        ],
        [
            "app_store",
            {
                job: "apps",
                summary: t().desktop.pluginJobs.appStoreSummary,
                needs: t().desktop.pluginJobs.teamApiKey,
            },
        ],
        [
            "google_play",
            {
                job: "apps",
                summary: t().desktop.pluginJobs.googlePlaySummary,
                needs: t().desktop.pluginJobs.serviceAccountKey,
            },
        ],
        [
            "browser_use",
            {
                job: "web",
                summary: t().desktop.pluginJobs.browserUseSummary,
                needs: t().desktop.pluginJobs.apiKey,
            },
        ],
        [
            "browserbase",
            {
                job: "web",
                summary: t().desktop.pluginJobs.browserbaseSummary,
                needs: t().desktop.pluginJobs.apiKey,
            },
        ],
        [
            "revenuecat",
            {
                job: "growth",
                summary: t().desktop.pluginJobs.revenuecatSummary,
                needs: t().desktop.pluginJobs.apiKey,
            },
        ],
        [
            "firecrawl",
            {
                job: "growth",
                summary: t().desktop.pluginJobs.firecrawlSummary,
                needs: t().desktop.pluginJobs.apiKey,
            },
        ],
        [
            "grafana",
            {
                summary: t().desktop.pluginJobs.grafanaSummary,
                needs: t().desktop.pluginJobs.serviceAccountToken,
            },
        ],
        [
            "gitlab",
            {
                summary: t().desktop.pluginJobs.gitlabSummary,
                needs: t().desktop.pluginJobs.gitlabNeeds,
            },
        ],
        [
            "search_console",
            {
                summary: t().desktop.pluginJobs.searchConsoleSummary,
                needs: t().desktop.pluginJobs.serviceAccountKey,
            },
        ],
        [
            "stripe",
            { summary: t().desktop.pluginJobs.stripeSummary, needs: t().desktop.pluginJobs.apiKey },
        ],
        [
            "telegram",
            {
                summary: t().desktop.pluginJobs.telegramSummary,
                needs: t().desktop.pluginJobs.botToken,
            },
        ],
        [
            "models",
            {
                summary: t().desktop.pluginJobs.modelsSummary,
                needs: t().desktop.pluginJobs.noSignIn,
            },
        ],
        [
            "mcp",
            {
                summary: t().desktop.pluginJobs.mcpSummary,
                needs: t().desktop.pluginJobs.serverAddress,
            },
        ],
    ]);
}

/** The table's entry for one plugin, or none for a plugin it does not know. */
export function happyAgentPluginJobEntry(pluginId: string): HappyAgentPluginJobEntry | undefined {
    return entries().get(pluginId);
}

/**
 * The plugins of one job, in the table's order. Plugins the table does not
 * name keep the order they came in, after the named ones.
 */
export function happyAgentPluginJobSort<T extends { readonly id: string }>(
    plugins: readonly T[],
): readonly T[] {
    const order = [...entries().keys()];
    const rank = (id: string) => {
        const index = order.indexOf(id);
        return index === -1 ? order.length : index;
    };
    return [...plugins].sort((left, right) => rank(left.id) - rank(right.id));
}
