import { Type, type Static, type TObject } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { ClientTool } from "happy-desktop-client";
import { t } from "happy-desktop-i18n";

/** A main section of the window, as `switch_tab` names it to agents. */
export type HappyAgentClientToolTab =
    | "activity"
    | "artifacts"
    | "widgets"
    | "handbook"
    | "memory"
    | "files"
    | "automations"
    | "pipelines"
    | "quests"
    | "settings";

/** What is on screen, in terms an agent can use: never what it says inside. */
export interface HappyAgentClientToolView {
    /** Opens the same place again, where a `happy://` link can name it. */
    readonly url?: string;
    readonly kind: string;
    readonly title?: string;
}

/**
 * What one window can do for the agents of one connection. Every action
 * settles once it is on screen, or rejects with a message written for the
 * agent. `signal` aborts when the call is over and nobody waits for it.
 */
export interface HappyAgentClientToolsWindow {
    /** Whether the connection is far enough along to act on; until then the window offers nothing. */
    ready(): boolean;
    /** Tells when `ready`, `tabs` or anything else it offers may have changed. */
    subscribe(listener: () => void): () => void;
    /** The sections this window can switch to now; none in a window that has no sections. */
    tabs(): readonly HappyAgentClientToolTab[];
    /** Set in a window that shows one agent conversation: the only one it writes drafts in. */
    readonly draftAgentId?: string;
    /** Whether the window writes drafts at all; one that shows a channel does not. */
    readonly drafts: boolean;
    viewRead(): HappyAgentClientToolView;
    linkOpen(url: string, signal: AbortSignal): Promise<void>;
    tabOpen(tab: HappyAgentClientToolTab, signal: AbortSignal): Promise<void>;
    /**
     * Appends to the draft of a conversation, or of a new task, and opens it. Never sends.
     * Resolves once the draft holds the text, saying whether its message box shows it.
     */
    draftAppend(
        text: string,
        agentId: string | undefined,
        signal: AbortSignal,
    ): Promise<{ readonly shown: boolean }>;
    webPageOpen(url: string, signal: AbortSignal): Promise<void>;
    /** Present only where the app can open a conversation in a window of its own. */
    readonly windowOpen?: (url: string, signal: AbortSignal) => Promise<void>;
}

/** What the prompt says, in the window's language, and the agent's text it shows as data. */
export interface HappyAgentClientToolPromptWords {
    readonly title: string;
    /** One plain sentence on what will or won't happen. */
    readonly note?: string;
    /** The argument that matters, in full. */
    readonly detail?: {
        readonly label: string;
        readonly value: string;
        /** An address is set in the code face; text keeps its lines. */
        readonly kind: "address" | "text";
    };
}

/** One tool, with its arguments' type erased so a list can hold them all. */
export interface HappyAgentClientTool {
    readonly name: HappyAgentClientToolName;
    readonly confirmation: ClientTool["confirmation"];
    /** What Settings calls the tool once it is always allowed. */
    label(): string;
    /** The tool as this window registers it now, or nothing where it cannot do it. */
    declare(window: HappyAgentClientToolsWindow): ClientTool | undefined;
    /** Checks one call's arguments; throws, with words for the agent, on ones it cannot take. */
    prepare(argumentsValue: unknown, window: HappyAgentClientToolsWindow): HappyAgentClientToolAct;
}

/** One checked call, ready to be asked about and then done once. */
export interface HappyAgentClientToolAct {
    prompt(): HappyAgentClientToolPromptWords;
    run(signal: AbortSignal): Promise<object>;
}

interface ToolEntry<Name extends string, Schema extends TObject> {
    readonly name: Name;
    /** Written for the model. */
    readonly description: string;
    /** The arguments this window can take, or nothing where it cannot do it at all. */
    readonly schema: (window: HappyAgentClientToolsWindow) => Schema | undefined;
    readonly effect: ClientTool["effect"];
    readonly confirmation: ClientTool["confirmation"];
    readonly timeoutMs: number;
    readonly label: () => string;
    readonly prompt: (input: Static<Schema>) => HappyAgentClientToolPromptWords;
    /** Checks what a schema cannot say, before the person is asked; throws words for the agent. */
    readonly check?: (input: Static<Schema>) => Static<Schema>;
    readonly run: (
        input: Static<Schema>,
        window: HappyAgentClientToolsWindow,
        signal: AbortSignal,
    ) => Promise<object>;
}

type Tool<Name extends string> = Omit<HappyAgentClientTool, "name"> & { readonly name: Name };

/** Binds one entry's schema, prompt and handler to the same argument type. */
function tool<const Name extends string, Schema extends TObject>(
    entry: ToolEntry<Name, Schema>,
): Tool<Name> {
    return {
        name: entry.name,
        confirmation: entry.confirmation,
        label: entry.label,
        declare(window) {
            const schema = entry.schema(window);
            return schema === undefined
                ? undefined
                : {
                      name: entry.name,
                      description: entry.description,
                      inputSchema: schema,
                      effect: entry.effect,
                      confirmation: entry.confirmation,
                      timeoutMs: entry.timeoutMs,
                  };
        },
        prepare(argumentsValue, window) {
            const schema = entry.schema(window);
            if (schema === undefined)
                throw new Error(`This window can't do ${entry.name} right now.`);
            if (!Value.Check(schema, argumentsValue)) {
                const error = Value.Errors(schema, argumentsValue).First();
                throw new Error(
                    `The arguments don't fit ${entry.name}${error ? ` at ${error.path || "/"}: ${error.message}` : ""}. List the client's tools again for what it takes now.`,
                );
            }
            const input = entry.check ? entry.check(argumentsValue) : argumentsValue;
            return {
                prompt: () => entry.prompt(input),
                run: (signal) => entry.run(input, window, signal),
            };
        },
    };
}

const STRICT = { additionalProperties: false } as const;
const LINK_MAX = 4096;

const noArguments = Type.Object({}, STRICT);
const linkArguments = Type.Object(
    { url: Type.String({ minLength: 1, maxLength: LINK_MAX, description: "A happy:// link." }) },
    STRICT,
);

/** The `https` address a call may open, as the browser will read it, so the prompt shows no other. */
function webAddress(value: string): string {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new Error("That is not a web address. Give a full https:// address.");
    }
    if (url.protocol !== "https:") throw new Error("Only https:// addresses can be opened.");
    if (url.username !== "" || url.password !== "")
        throw new Error("Addresses with a user name or password in them can't be opened.");
    return url.href;
}

/**
 * Every tool an agent can call in this app. A tool is one entry here: what it
 * says to the model, what it takes, whether it asks, what the prompt says, and
 * what it does. None approves a permission, answers a question, sends a
 * message, reads a secret, or changes a security setting.
 */
const TOOLS = [
    tool({
        name: "get_current_view",
        description:
            "Tells what is on screen in this window: its kind, its title, and a happy:// link to it where it has one. Never its contents. `other_server` means the person is looking at another server, which this one learns nothing more about.",
        schema: () => noArguments,
        effect: "read",
        confirmation: "never",
        timeoutMs: 5_000,
        label: () => t().app.clientTools.tools.getCurrentView,
        prompt: () => ({
            title: t().app.clientTools.prompt.viewTitle,
            note: t().app.clientTools.prompt.viewNote,
        }),
        run: async (_input, window) => window.viewRead(),
    }),
    tool({
        name: "open_link",
        description:
            "Opens a happy:// link in this window, as if the person had clicked it: a conversation, message, artifact, Happy Space, vault, file, handbook page, person, or settings page on this server. Answers with what is on screen afterwards. A window showing a single conversation opens only links to things in it.",
        schema: () => linkArguments,
        effect: "view",
        confirmation: "never",
        timeoutMs: 20_000,
        label: () => t().app.clientTools.tools.openLink,
        prompt: (input) => ({
            title: t().app.clientTools.prompt.linkTitle,
            detail: {
                label: t().app.clientTools.prompt.link,
                value: input.url,
                kind: "address",
            },
        }),
        run: async (input, window, signal) => {
            await window.linkOpen(input.url, signal);
            return { view: window.viewRead() };
        },
    }),
    tool({
        name: "switch_tab",
        description:
            "Shows one of this window's main sections, as clicking it in the sidebar does.",
        schema: (window) => {
            const tabs = window.tabs();
            return tabs.length === 0
                ? undefined
                : Type.Object({ tab: Type.Union(tabs.map((tab) => Type.Literal(tab))) }, STRICT);
        },
        effect: "view",
        confirmation: "never",
        timeoutMs: 10_000,
        label: () => t().app.clientTools.tools.switchTab,
        prompt: (input) => ({
            title: t().app.clientTools.prompt.tabTitle({
                tab: clientToolTabLabel(input.tab as HappyAgentClientToolTab),
            }),
        }),
        run: async (input, window, signal) => {
            await window.tabOpen(input.tab as HappyAgentClientToolTab, signal);
            return { view: window.viewRead() };
        },
    }),
    tool({
        name: "create_draft",
        description:
            "Puts text in the message box of a conversation and shows it, for the person to read, change and send themselves. Give agentId for an existing conversation, or leave it out for a new task where the schema allows that. Text already there is kept and yours is added after it. Nothing is ever sent. Answers { saved, shown, sent: false }. When `shown` is false the text is in the draft but not on screen yet: never tell the person it is.",
        schema: (window) => {
            if (!window.drafts) return undefined;
            const text = Type.String({ minLength: 1, maxLength: 20_000 });
            return window.draftAgentId === undefined
                ? Type.Object({ text, agentId: Type.Optional(agentIdSchema()) }, STRICT)
                : Type.Object({ text, agentId: Type.Literal(window.draftAgentId) }, STRICT);
        },
        effect: "write",
        confirmation: "never",
        timeoutMs: 30_000,
        label: () => t().app.clientTools.tools.createDraft,
        prompt: (input) => ({
            title:
                input.agentId === undefined
                    ? t().app.clientTools.prompt.draftNewTitle
                    : t().app.clientTools.prompt.draftTitle,
            note: t().app.clientTools.prompt.draftNote,
            detail: {
                label: t().app.clientTools.prompt.text,
                value: input.text,
                kind: "text",
            },
        }),
        check(input) {
            if (input.text.trim() === "") throw new Error("The text is empty.");
            return input;
        },
        run: async (input, window, signal) => {
            const { shown } = await window.draftAppend(input.text, input.agentId, signal);
            return { saved: true, shown, sent: false };
        },
    }),
    tool({
        name: "open_window",
        description:
            "Opens a conversation in a window of its own, or raises the window it already has. Takes only a happy:// link to a conversation: an agent, a channel, or a message in one. Any other link fails.",
        schema: (window) => (window.windowOpen ? linkArguments : undefined),
        effect: "view",
        confirmation: "never",
        timeoutMs: 20_000,
        label: () => t().app.clientTools.tools.openWindow,
        prompt: (input) => ({
            title: t().app.clientTools.prompt.windowTitle,
            detail: {
                label: t().app.clientTools.prompt.link,
                value: input.url,
                kind: "address",
            },
        }),
        run: async (input, window, signal) => {
            if (!window.windowOpen) throw new Error("This window can't open other windows.");
            await window.windowOpen(input.url, signal);
            return { opened: true };
        },
    }),
    tool({
        name: "open_web_page",
        description:
            "Opens an https page the way clicking a web link does: in the browser beside the conversation or in the person's own browser, as they set it. The person is shown the full address and asked first.",
        schema: () =>
            Type.Object(
                {
                    url: Type.String({
                        minLength: 1,
                        maxLength: LINK_MAX,
                        description: "A full https:// address.",
                    }),
                },
                STRICT,
            ),
        effect: "view",
        confirmation: "always",
        timeoutMs: 15_000,
        label: () => t().app.clientTools.tools.openWebPage,
        prompt: (input) => ({
            title: t().app.clientTools.prompt.pageTitle,
            detail: {
                label: t().app.clientTools.prompt.address,
                value: input.url,
                kind: "address",
            },
        }),
        check: (input) => ({ url: webAddress(input.url) }),
        run: async (input, window, signal) => {
            await window.webPageOpen(input.url, signal);
            return { opened: true };
        },
    }),
] as const;

function agentIdSchema() {
    return Type.String({
        minLength: 2,
        maxLength: 32,
        pattern: "^[a-z][a-z0-9]*$",
        description: "The conversation's agent ID, on this server.",
    });
}

export type HappyAgentClientToolName = (typeof TOOLS)[number]["name"];
export type HappyAgentClientToolsCatalog = readonly HappyAgentClientTool[];

export const HAPPY_AGENT_CLIENT_TOOLS: HappyAgentClientToolsCatalog = TOOLS;

export function clientToolsCatalogFind(
    catalog: HappyAgentClientToolsCatalog,
    name: string,
): HappyAgentClientTool | undefined {
    return catalog.find((entry) => entry.name === name);
}

/** A section's name, in the window's language. */
function clientToolTabLabel(tab: HappyAgentClientToolTab): string {
    const { rows, widgetsHost, handbook, automata, quests } = t().app;
    const labels: Readonly<Record<HappyAgentClientToolTab, string>> = {
        activity: rows.activity,
        artifacts: rows.artifacts,
        widgets: widgetsHost.rowLabel,
        handbook: handbook.handbook,
        memory: rows.memory,
        files: rows.files,
        automations: automata.automations,
        pipelines: rows.pipelines,
        quests: quests.quests,
        settings: t().common.word.settings,
    };
    return labels[tab];
}
