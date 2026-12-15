import type { ConversationEntry, ConversationGenUiDocument } from "happy-desktop-state";
import coast from "./assets/genui/assets/coast.jpg?url";
import secretCard from "./assets/genui/14-cluster-secret.render.json";

export const genUiMessageDocument = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "The release is ready for review.",
    elements: {
        root: { type: "box", props: { gap: "blocks" }, children: ["title", "actions"] },
        title: { type: "text", props: { role: "heading", spans: [{ text: "Ready for review" }] } },
        actions: {
            type: "box",
            props: { role: "actions", direction: "row" },
            children: ["message", "copy", "open", "tool", "plugin", "secret", "cluster"],
        },
        message: {
            type: "button",
            props: { label: "Review", action: { type: "message", text: "Review this release" } },
        },
        copy: {
            type: "button",
            props: { label: "Copy", action: { type: "copy", text: "Release ready" } },
        },
        open: {
            type: "button",
            props: { label: "Open", action: { type: "open", url: "https://example.com/release" } },
        },
        tool: {
            type: "button",
            props: { label: "Run tool", action: { type: "tool", name: "exec_command" } },
        },
        plugin: {
            type: "button",
            props: { label: "Plugin", action: { type: "plugin", plugin: { id: "example" } } },
        },
        secret: {
            type: "button",
            props: {
                label: "Secret",
                action: { type: "secret", secret: { variables: [{ name: "TOKEN" }] } },
            },
        },
        cluster: {
            type: "button",
            props: {
                label: "Cluster secret",
                action: {
                    type: "cluster_secret",
                    secret: { type: "environment", name: "Example" },
                },
            },
        },
    },
} satisfies ConversationGenUiDocument;

export const genUiMessageEntry = {
    kind: "agentActivity",
    id: "direct-gen-ui",
    sequence: "1",
    activity: {
        kind: "tool",
        tool: {
            toolCallId: "direct-gen-ui",
            toolName: "gen_ui",
            arguments: {},
            status: "success",
            failed: false,
            presentation: { type: "gen_ui", document: genUiMessageDocument },
        },
    },
} satisfies ConversationEntry;

/** The agent whose conversation the inline cards below are in. */
export const genUiInlineAgentId = "blueprint-agent";

/** `request_secret`'s inline card: the call's own presentation, recorded by the server. */
export const genUiSecretCardEntry = {
    kind: "agentActivity",
    id: "inline-secret-card",
    sequence: "2",
    activity: {
        kind: "tool",
        tool: {
            toolCallId: "inline-secret-card",
            toolName: "request_secret",
            arguments: {},
            status: "success",
            failed: false,
            presentation: {
                type: "gen_ui",
                document: secretCard as ConversationGenUiDocument,
                card: {
                    toolCall: { agentId: genUiInlineAgentId, callId: "inline-secret-card" },
                    terms: null,
                },
            },
        },
    },
} satisfies ConversationEntry;

/** A `gen_ui` card showing one of the agent's files, served as the call's `media/0`. */
export const genUiPictureCardEntry = {
    kind: "agentActivity",
    id: "inline-picture-card",
    sequence: "3",
    activity: {
        kind: "tool",
        tool: {
            toolCallId: "inline-picture-card",
            toolName: "gen_ui",
            arguments: {},
            status: "success",
            failed: false,
            presentation: {
                type: "gen_ui",
                document: {
                    genuiRender: 1,
                    compiler: "1.0.0",
                    root: "root",
                    elements: {
                        root: {
                            type: "box",
                            props: { gap: "blocks" },
                            children: ["title", "pic", "caption"],
                        },
                        title: {
                            type: "text",
                            props: { role: "title", spans: [{ text: "Coast survey, frame 12" }] },
                        },
                        pic: {
                            type: "image",
                            props: {
                                file: "media/0",
                                width: 1200,
                                height: 900,
                                thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
                                alt: "Rocky coast at dusk",
                                shape: "landscape",
                                role: "figure",
                            },
                        },
                        caption: {
                            type: "text",
                            props: {
                                role: "note",
                                spans: [
                                    {
                                        text: "From /local/survey/frame-12.jpg, shown with the call.",
                                    },
                                ],
                            },
                        },
                    },
                },
                images: [
                    {
                        file: "media/0",
                        url: coast,
                        width: 1200,
                        height: 900,
                        thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
                    },
                ],
            },
        },
    },
} satisfies ConversationEntry;

/** A `gen_ui` card whose links and buttons are Happy links into the app. */
export const genUiLinkCardEntry = {
    kind: "agentActivity",
    id: "inline-link-card",
    sequence: "4",
    activity: {
        kind: "tool",
        tool: {
            toolCallId: "inline-link-card",
            toolName: "gen_ui",
            arguments: {},
            status: "success",
            failed: false,
            presentation: {
                type: "gen_ui",
                document: {
                    genuiRender: 1,
                    compiler: "1.0.0",
                    root: "root",
                    elements: {
                        root: {
                            type: "box",
                            props: { gap: "blocks" },
                            children: ["title", "body", "actions"],
                        },
                        title: {
                            type: "text",
                            props: {
                                role: "title",
                                spans: [{ text: "Release notes are drafted" }],
                            },
                        },
                        body: {
                            type: "text",
                            props: {
                                role: "body",
                                spans: [
                                    { text: "The draft is in " },
                                    {
                                        text: "Release notes",
                                        link: "happy://artifacts/k3v9q2release?version=2",
                                    },
                                    { text: "; the change itself is in " },
                                    {
                                        text: "CHANGELOG.md:12",
                                        link: "happy://agents/blueprint-agent/files/CHANGELOG.md#L12",
                                        code: true,
                                    },
                                    { text: "." },
                                ],
                            },
                        },
                        actions: {
                            type: "box",
                            props: { role: "actions", direction: "row", gap: "inline", wrap: true },
                            children: ["open-artifact", "open-agent"],
                        },
                        "open-artifact": {
                            type: "button",
                            props: {
                                label: "Open the draft",
                                variant: "primary",
                                action: { type: "open", url: "happy://artifacts/k3v9q2release" },
                            },
                        },
                        "open-agent": {
                            type: "button",
                            props: {
                                label: "Open the review agent",
                                action: { type: "open", url: "happy://agents/r7reviewagent" },
                            },
                        },
                    },
                },
            },
        },
    },
} satisfies ConversationEntry;

/**
 * The card a pending `join_computer` shows the computer's owner, exactly as the
 * server records it with the call: approve, deny, or read about team computers.
 */
export const genUiComputeApprovalDocument = {
    compiler: "1.0.0",
    genuiRender: 1,
    root: "card",
    fallback: "Helper asked to join your private computer laptop: approve or deny it.",
    elements: {
        card: {
            type: "box",
            props: { gap: "blocks", role: "card" },
            children: ["card.header", "text", "card.actions"],
        },
        "card.header": {
            type: "box",
            props: {
                align: "start",
                direction: "row",
                gap: "inline",
                justify: "between",
                role: "header",
            },
            children: ["card.title"],
        },
        "card.title": {
            type: "text",
            props: { role: "title", spans: [{ text: "Let Helper join laptop?" }] },
        },
        text: {
            type: "text",
            props: {
                role: "body",
                spans: [
                    {
                        text: "It asked to join your private computer laptop. Approve it once, and the agents it creates can join too.",
                    },
                ],
            },
        },
        "card.actions": {
            type: "box",
            props: { direction: "row", gap: "inline", role: "actions", wrap: true },
            children: ["approve", "deny", "team-computers"],
        },
        approve: {
            type: "button",
            props: {
                action: { approve: true, type: "compute_approval" },
                label: "Approve",
                variant: "primary",
            },
        },
        deny: {
            type: "button",
            props: {
                action: { approve: false, type: "compute_approval" },
                label: "Deny",
                variant: "secondary",
            },
        },
        "team-computers": {
            type: "button",
            props: {
                action: { type: "team_computers" },
                label: "Configure team computers",
                variant: "secondary",
            },
        },
    },
} satisfies ConversationGenUiDocument;

/** One pending `join_computer` call's recorded card, by its call ID. */
export function genUiComputeApprovalCardEntry(callId: string) {
    return {
        kind: "agentActivity",
        id: callId,
        sequence: "4",
        activity: {
            kind: "tool",
            tool: {
                toolCallId: callId,
                toolName: "join_computer",
                arguments: {},
                status: "success",
                failed: false,
                presentation: {
                    type: "gen_ui",
                    document: genUiComputeApprovalDocument,
                    card: { toolCall: { agentId: genUiInlineAgentId, callId }, terms: null },
                },
            },
        },
    } satisfies ConversationEntry;
}
