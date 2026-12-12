import type {
    HappyAgentPlugin,
    HappyAgentPluginAsset,
    HappyAgentPluginConfiguration,
    HappyAgentPluginInstallation,
    HappyAgentPluginStore,
    HappyAgentPluginToolGroup,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";

/* The plugin store as a server with Happy's built-in plugins serves it. */

const own = (file: string) => new URL(`../assets/plugin-store/${file}`, import.meta.url).href;
const vendor = (file: string) => new URL(`../assets/plugins/${file}.png`, import.meta.url).href;

const asset = (name: string, width: number, height: number): HappyAgentPluginAsset => ({
    name,
    kind: "image",
    url: own(name),
    thumbhash: "",
    width,
    height,
    poster: null,
});

const desktop = (name: string, caption: string) => ({
    platform: "desktop" as const,
    image: asset(name, 1600, 1000),
    caption,
});

const HAPPY = { name: "Happy", url: "https://happy.engineering", builtIn: true } as const;

const CATEGORIES = {
    create: { id: "create", title: "Create", order: 0 },
    developer: { id: "developer", title: "Developer tools", order: 1 },
    apps: { id: "apps", title: "Ship your app", order: 2 },
    web: { id: "web", title: "Browse the web", order: 3 },
    business: { id: "business", title: "Business", order: 4 },
} as const;

const group = (
    id: string,
    title: string,
    icon: string,
    description: string,
    tools: readonly (readonly [string, string])[],
): HappyAgentPluginToolGroup => ({
    id,
    title,
    icon,
    description,
    tools: tools.map(([name, toolTitle]) => ({ name, title: toolTitle, description: null })),
});

const storeOf = (
    store: Partial<HappyAgentPluginStore> &
        Pick<HappyAgentPluginStore, "tagline" | "category" | "pricing">,
): HappyAgentPluginStore => ({
    publisher: HAPPY,
    about: "",
    facts: [],
    previews: [],
    featured: null,
    toolGroups: [],
    methods: [],
    ...store,
});

const plugin = (
    id: string,
    name: string,
    image: string | null,
    store: HappyAgentPluginStore,
    rest: Partial<HappyAgentPlugin> = {},
): HappyAgentPlugin => ({
    id,
    kind: "integration",
    name,
    description: store.tagline,
    version: "2026.12.1",
    image: image ? { url: image, thumbhash: null } : null,
    tools: store.toolGroups.flatMap((entry) =>
        entry.tools.map((tool) => ({ name: tool.name, summary: tool.title })),
    ),
    authRequired: false,
    authMethods: [],
    multiInstance: false,
    installRefusal: null,
    catalog: null,
    install: { state: "notInstalled", installationId: null },
    store,
    ...rest,
});

export const imagePlugin = plugin(
    "image",
    "Image",
    own("icon-image.webp"),
    storeOf({
        tagline: "Make and edit pictures right in the chat",
        category: CATEGORIES.create,
        pricing: { kind: "payPerUse", note: "Varies by model and size" },
        about: "Image gives your agents an eye for pictures. Ask for a blog cover, a product shot, an icon or a mood board, and they come back in the conversation, ready to drop into a document or a page.\n\nEvery picture is saved in the agent's files, so the team can find it later. Image uses Google's Nano Banana and Nano Banana Pro and ByteDance's Seedream.",
        facts: [{ label: "Models", value: "3", detail: "Nano Banana, Seedream" }],
        previews: [
            desktop("image-desktop-1.webp", "Ask for a picture, get four"),
            desktop("image-desktop-2.webp", "Edit with words, not layers"),
            desktop("image-desktop-3.webp", "Every picture lands in your files"),
        ],
        featured: {
            eyebrow: "New this week",
            headline: "Pictures, made right in the chat",
            image: asset("image-featured.webp", 1200, 600),
        },
        toolGroups: [
            group(
                "create",
                "Create images",
                "sparkles-outline",
                "Describe what you want and get pictures back, in the size and shape you ask for.",
                [
                    ["generate_image", "Make images from a description"],
                    ["list_image_models", "Compare models and what they cost"],
                ],
            ),
            group(
                "edit",
                "Edit images",
                "brush-outline",
                "Change a picture you send or one it made: restyle it, swap the background, fix a detail.",
                [["edit_image", "Edit or combine pictures"]],
            ),
        ],
    }),
);

const githubGroups = [
    group(
        "pulls",
        "Pull requests",
        "git-pull-request-outline",
        "Open pull requests, review the changes, leave comments and merge when checks pass.",
        [
            ["create_pull_request", "Open a pull request"],
            ["get_pull_request_diff", "Review changes"],
            ["create_review_comment", "Comment on a line"],
            ["merge_pull_request", "Merge"],
            ["list_pull_request_files", "See changed files"],
        ],
    ),
    group("issues", "Issues", "bug-outline", "File, label, assign and answer issues.", [
        ["create_issue", "File an issue"],
        ["update_issue", "Label and assign"],
        ["add_issue_comment", "Answer an issue"],
        ["search_issues", "Find issues"],
    ]),
    group(
        "actions",
        "Actions and CI",
        "play-circle-outline",
        "Start workflows, read failing job logs, rerun or cancel runs.",
        [
            ["run_workflow", "Start a workflow"],
            ["get_job_logs", "Read a job's log"],
            ["rerun_workflow_run", "Rerun a run"],
            ["cancel_workflow_run", "Cancel a run"],
        ],
    ),
    group(
        "code",
        "Read and change code",
        "code-slash-outline",
        "Browse files, commits and branches; commit a change without a checkout.",
        [
            ["get_contents", "Read files and folders"],
            ["compare_commits", "Compare commits"],
            ["create_branch", "Create a branch"],
            ["create_or_update_file", "Commit a change"],
        ],
    ),
    group("releases", "Releases", "rocket-outline", "Draft releases with notes and tags.", [
        ["create_release", "Draft a release"],
        ["list_releases", "See releases"],
    ]),
    group(
        "access",
        "Repositories and access",
        "people-outline",
        "Create repositories, manage teams, collaborators and branch rules.",
        [
            ["create_repository", "Create a repository"],
            ["add_collaborator", "Add a collaborator"],
            ["update_branch_protection", "Change branch rules"],
        ],
    ),
];

const githubGuide = {
    markdown: [
        "## Create a personal access token",
        "",
        "GitHub calls it a **fine-grained token**. Give it only the repositories your agents should work in.",
        "",
        "1. On GitHub, open **Settings → Developer settings → Personal access tokens → Fine-grained tokens** and click **Generate new token**.",
        "",
        "   ![Generate new token](token-1.webp)",
        "",
        "2. Name it `Happy`, pick an expiry, and under **Repository access** choose the repositories agents may use.",
        "3. Under **Permissions**, set **Contents** and **Pull requests** to *Read and write*. Add Issues and Actions if you want those too.",
        "4. Click **Generate token**, copy it, and paste it beside this guide.",
        "",
        "> GitHub shows the token only once. If you lose it, make a new one and paste that instead.",
    ].join("\n"),
    link: {
        label: "Open GitHub settings",
        url: "https://github.com/settings/personal-access-tokens/new",
    },
    assets: [{ ...asset("github-token-1.webp", 1200, 560), name: "token-1.webp" }],
};

const githubBase = plugin(
    "github",
    "GitHub",
    vendor("github"),
    storeOf({
        tagline: "Pull requests, issues and CI for your repos",
        category: CATEGORIES.developer,
        pricing: { kind: "ownAccount", note: "Uses your GitHub plan" },
        about: "GitHub lets your agents work where your code lives: they open pull requests, read why CI failed, answer issues and ship releases, all through your team's connection, so no one pastes tokens into chat.",
        previews: [
            desktop("github-desktop-1.webp", "Agents open the pull request"),
            desktop("github-desktop-2.webp", "CI went red? It reads the log"),
            desktop("github-desktop-3.webp", "Issues, triaged while you sleep"),
        ],
        featured: {
            eyebrow: "Essential for coding",
            headline: "Your agents open the pull request",
            image: asset("github-featured.webp", 1200, 600),
        },
        toolGroups: githubGroups,
        methods: [
            {
                id: "install",
                summary: "Pick which organizations and repositories it may see. Nothing to copy.",
                recommended: true,
                setupGuide: null,
            },
            {
                id: "token",
                summary: "Paste a token from your GitHub account. It acts as you.",
                recommended: false,
                setupGuide: githubGuide,
            },
        ],
    }),
    {
        authRequired: true,
        multiInstance: true,
        authMethods: [
            { type: "oauth", id: "install", label: "GitHub App", scopes: ["repo"] },
            {
                type: "fields",
                id: "token",
                label: "Personal token",
                fields: [
                    {
                        key: "token",
                        label: "Personal access token",
                        help: "",
                        required: true,
                        secret: true,
                        multiline: false,
                    },
                ],
            },
        ],
        install: { state: "needsSetup", installationId: "gh-1" },
    },
);

export const githubPlugin = githubBase;

export const githubInstallation: HappyAgentPluginInstallation = {
    id: "gh-1",
    pluginId: "github",
    kind: "integration",
    name: "GitHub",
    ordinal: 1,
    label: null,
    status: "notConfigured",
    error: null,
    configuration: null,
    authMethod: null,
    toolPrefix: "plugin_github_",
    image: githubBase.image,
    available: true,
    enabled: true,
    defaultTools: { kind: "all" },
    defaultToolGroups: [
        { id: "pulls", state: "on" },
        { id: "issues", state: "on" },
        { id: "actions", state: "on" },
        { id: "code", state: "on" },
        { id: "releases", state: "partial" },
        { id: "access", state: "off" },
    ],
};

const simple = (
    id: string,
    name: string,
    image: string | null,
    tagline: string,
    category: HappyAgentPluginStore["category"],
    rest: Partial<HappyAgentPlugin> = {},
) =>
    plugin(
        id,
        name,
        image,
        storeOf({
            tagline,
            category,
            pricing: { kind: "ownAccount", note: null },
            toolGroups: [
                group("all", name, "construct-outline", tagline, [[`${id}_tool`, tagline]]),
            ],
        }),
        rest,
    );

const installedReady = (id: string): Partial<HappyAgentPlugin> => ({
    install: { state: "ready", installationId: `${id}-1` },
});

const audio = simple(
    "audio",
    "Audio",
    own("icon-audio.webp"),
    "Voiceovers, music, sound effects and transcripts",
    CATEGORIES.create,
    installedReady("audio"),
);
const video = simple(
    "video",
    "Video",
    own("icon-video.webp"),
    "Turn a sentence or a photo into a clip",
    CATEGORIES.create,
);
const appStore = plugin(
    "app-store",
    "App Store Connect",
    vendor("app-store"),
    storeOf({
        tagline: "TestFlight, builds and App Store reviews",
        category: CATEGORIES.apps,
        pricing: { kind: "ownAccount", note: "Needs an Apple Developer Program membership" },
        about: "App Store Connect lets agents ship your iOS app: they upload builds, hand them to TestFlight testers, submit versions for review and answer customer reviews.",
        toolGroups: [
            group(
                "builds",
                "Builds and TestFlight",
                "construct-outline",
                "Upload builds and send them to testers.",
                [
                    ["upload_build", "Upload a build"],
                    ["add_testers", "Invite testers"],
                ],
            ),
            group(
                "review",
                "App Review",
                "checkmark-done-outline",
                "Submit versions and follow their review.",
                [["submit_for_review", "Submit for review"]],
            ),
            group(
                "reviews",
                "Customer reviews",
                "chatbubbles-outline",
                "Read reviews and reply to them.",
                [
                    ["list_reviews", "Read reviews"],
                    ["reply_review", "Reply to a review"],
                ],
            ),
        ],
    }),
    {
        version: "0.1.0",
        authRequired: true,
        authMethods: [
            {
                type: "fields",
                id: "key",
                label: "API key",
                fields: [
                    {
                        key: "key",
                        label: "API key",
                        help: "",
                        required: true,
                        secret: true,
                        multiline: true,
                    },
                ],
            },
        ],
        install: { state: "ready", installationId: "app-store-1" },
    },
);

export const appStorePlugin = appStore;
const googlePlay = simple(
    "google-play",
    "Google Play",
    vendor("google-play"),
    "Releases, rollouts and store listings",
    CATEGORIES.apps,
);
const revenueCat = simple(
    "revenuecat",
    "RevenueCat",
    vendor("revenuecat"),
    "Subscribers, offerings and revenue metrics",
    CATEGORIES.apps,
);
const vercel = simple(
    "vercel",
    "Vercel",
    own("icon-vercel.webp"),
    "Deploy, watch logs, manage domains",
    CATEGORIES.developer,
);
const cloudflare = simple(
    "cloudflare",
    "Cloudflare",
    vendor("cloudflare"),
    "DNS, Workers and caching for your sites",
    CATEGORIES.developer,
);
const browserUse = simple(
    "browser-use",
    "Browser Use",
    vendor("browser-use"),
    "Hand off a task to a browser that clicks for you",
    CATEGORIES.web,
);
const firecrawl = simple(
    "firecrawl",
    "Firecrawl",
    vendor("firecrawl"),
    "Read any website as clean, structured data",
    CATEGORIES.web,
);
const browserbase = simple(
    "browserbase",
    "Browserbase",
    vendor("browserbase"),
    "Cloud browsers your agents can drive",
    CATEGORIES.web,
);
const stripe = simple(
    "stripe",
    "Stripe",
    own("icon-stripe.webp"),
    "Customers, payments, refunds and payouts",
    CATEGORIES.business,
);

const readyInstallation = (source: HappyAgentPlugin): HappyAgentPluginInstallation => ({
    ...githubInstallation,
    id: `${source.id}-1`,
    pluginId: source.id,
    name: source.name,
    status: "active",
    authMethod: "key",
    image: source.image,
    toolPrefix: `plugin_${source.id}_`,
});

export const storeSnapshot: HappyAgentPluginsSnapshot = {
    loading: false,
    manage: true,
    plugins: [
        appStore,
        audio,
        browserbase,
        browserUse,
        cloudflare,
        firecrawl,
        githubBase,
        googlePlay,
        imagePlugin,
        revenueCat,
        stripe,
        vercel,
        video,
    ],
    installations: [githubInstallation, readyInstallation(audio), readyInstallation(appStore)],
    customPlugins: [
        {
            id: "release-checklist",
            name: "Release checklist",
            description: "The steps the team follows before every desktop release.",
            image: null,
            owner: "team",
            skills: [
                {
                    name: "release-preview",
                    description: "Cut a preview build from main and post its notes.",
                },
            ],
        },
        {
            id: "happy-skills",
            name: "Happy Skills",
            description: "Code walkthroughs, blast-radius checks, prose cleanup and sync-to-main.",
            image: null,
            owner: "me",
            skills: [
                { name: "how", description: "" },
                { name: "unslop", description: "" },
                { name: "sync-to-main", description: "" },
            ],
        },
    ],
};

/** GitHub once its token is pasted: ready, the token method signed in. */
export const storeGithubReady: HappyAgentPluginsSnapshot = {
    ...storeSnapshot,
    plugins: storeSnapshot.plugins.map((entry) =>
        entry.id === "github"
            ? { ...entry, install: { state: "ready", installationId: "gh-1" } }
            : entry,
    ),
    installations: storeSnapshot.installations.map((entry) =>
        entry.id === "gh-1" ? { ...entry, status: "active", authMethod: "token" } : entry,
    ),
};

/*
 * GitHub Custom App once Happy's GitHub App is installed in the browser: the
 * installation asks which account to connect, as the plugin's screen. A plain
 * stack, no card: a heading, a line of text, then one row per account, a
 * `press` keyed `account-<GitHub installation ID>` whose `tool` action the
 * server reads back from the stored screen. Compiled the way the server
 * compiles the plugin's `raw` rows.
 */

const accountRow = (id: number, login: string, organization: boolean) => {
    const key = `account-${String(id)}`;
    return [
        [
            key,
            {
                type: "press",
                props: {
                    role: "item",
                    action: {
                        type: "tool",
                        name: "github_pick_installation",
                        input: { githubInstallationId: id },
                    },
                },
                children: [`${key}.1`],
            },
        ],
        [
            `${key}.1`,
            {
                type: "box",
                props: {
                    role: "item",
                    direction: "row",
                    gap: "inline",
                    align: "center",
                    leading: "icon",
                },
                children: [`${key}.2`, `${key}.3`, `${key}.5`],
            },
        ],
        [
            `${key}.2`,
            { type: "icon", props: { name: organization ? "users" : "user", role: "leading" } },
        ],
        [`${key}.3`, { type: "box", props: { grow: true }, children: [`${key}.4`] }],
        [
            `${key}.4`,
            {
                type: "text",
                props: { role: "item", overflow: "truncate", spans: [{ text: login }] },
            },
        ],
        [
            `${key}.5`,
            { type: "icon", props: { name: "chevron-right", role: "inline", tone: "muted" } },
        ],
    ] as const;
};

const GITHUB_ACCOUNTS = [
    accountRow(48213, "acme-corp", true),
    accountRow(48377, "acme-labs", true),
    accountRow(51904, "octo-steve", false),
] as const;

export const githubPickScreen: NonNullable<HappyAgentPluginConfiguration["screen"]> = {
    genuiRender: 1,
    compiler: "1.0.0",
    fallback: "Pick the GitHub organization or account to connect.",
    root: "stack",
    elements: {
        stack: {
            type: "box",
            props: { gap: "blocks" },
            children: ["title", "text", ...GITHUB_ACCOUNTS.map((rows) => rows[0][0])],
        },
        title: {
            type: "text",
            props: { spans: [{ text: "Choose what to connect" }], role: "heading" },
        },
        text: {
            type: "text",
            props: {
                spans: [
                    {
                        text: "Pick the GitHub organization or account this installation connects. Install the plugin again to connect another.",
                    },
                ],
                role: "body",
            },
        },
        ...Object.fromEntries(GITHUB_ACCOUNTS.flat()),
    },
};

const githubCustomBase: HappyAgentPlugin = {
    ...githubBase,
    id: "githubcustom",
    name: "GitHub Custom App",
    authMethods: [{ type: "oauth", id: "app", label: "GitHub", scopes: [] }],
    multiInstance: true,
    install: { state: "needsSetup", installationId: "ghc-1" },
    store: githubBase.store && {
        ...githubBase.store,
        tagline: "Connect one GitHub organization through Happy's GitHub App",
        featured: null,
        methods: [
            {
                id: "app",
                summary: "Install Happy's GitHub App, then pick the account it connects.",
                recommended: true,
                setupGuide: null,
            },
        ],
    },
};

const githubCustomInstallation: HappyAgentPluginInstallation = {
    ...githubInstallation,
    id: "ghc-1",
    pluginId: "githubcustom",
    name: "GitHub Custom App",
    authMethod: "app",
    toolPrefix: "plugin_githubcustom_",
};

/** The GitHub Custom App installation in one configuring state. */
export const githubCustomConfiguring = (
    status: "configurationNeeded" | "submitting" | "configurationFailed",
    configuration: Partial<HappyAgentPluginConfiguration> = {},
): HappyAgentPluginInstallation => ({
    ...githubCustomInstallation,
    status,
    configuration: {
        screen: githubPickScreen,
        error: null,
        submission:
            status === "submitting"
                ? {
                      id: "sub-1",
                      element: "account-48377",
                      userId: "user-1",
                      startedAt: 1_797_000_000_000,
                  }
                : null,
        ...configuration,
    },
});

export const githubCustomPlugin = githubCustomBase;

/** The store with GitHub Custom App installed and its installation in `installation`'s state. */
export const storeGithubCustom = (
    installation: HappyAgentPluginInstallation,
    manage = true,
): HappyAgentPluginsSnapshot => ({
    ...storeSnapshot,
    manage,
    plugins: [...storeSnapshot.plugins, githubCustomBase],
    installations: [...storeSnapshot.installations, installation],
});
