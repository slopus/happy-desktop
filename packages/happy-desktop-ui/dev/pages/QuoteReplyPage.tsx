import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
    agentAuthor,
    composerStoreCreate,
    happyAgentMessageTextOf,
    happyAgentOwnerAuthor,
    type ComposerAttachment,
    type ComposerMessageQuote,
    type ComposerStore,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { plainTextMessageFixtures } from "../../src/fixtures/plainTextMessages";
import { Message } from "../../src/Message";
import { MESSAGE_QUOTE_SHORTCUT } from "../../src/MessageQuoteSelection";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, Specimen } from "../kit";
import { message } from "./happyAgentChatFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-409";

const noop = () => undefined;
const THEMES = ["light", "dark", "midnight"] as const;
/** The pane widths quotes are judged at: a full chat, and a split pane or small window. */
const PANE_WIDTHS = { wide: 720, narrow: 420 } as const;

const ENTRIES = [
    message("quote-ask", "you", "How would quoting a reply work? Keep it small."),
    message(
        "quote-answer",
        "agent",
        "Select words inside **one** message and take Quote, or press the shortcut, then reply.\n\n```ts\nconst sent = [...quotes.map(quoteBlock), text];\n```\n\nEach quote goes out as a Markdown blockquote with its reply under it, so every conversation reads it the same way.",
        "complete",
    ),
    message("quote-sent", "you", plainTextMessageFixtures.quoted),
];

/** Quotes waiting in a draft: more than the strip shows at once, replied to and not. */
export const WAITING_QUOTES: readonly ComposerMessageQuote[] = [
    { id: "w1", text: "Select words inside one message.", comment: "Even in the author line?" },
    {
        id: "w2",
        text: "const sent = [...quotes.map(quoteBlock), text];",
        codeBlock: true,
        language: "ts",
        comment: "Why not flatMap?",
    },
    { id: "w3", text: "Every conversation reads it the same way." },
    {
        id: "w4",
        text: "Each quote goes out as a Markdown blockquote with its reply under it.",
        comment: "A blank line between them, or CommonMark joins them.",
    },
    { id: "w5", text: "Scrolling closes an untouched editor.\n\nA typed reply survives it." },
    { id: "w6", text: "How would quoting a reply work?", comment: "Kept small." },
];

/** The quotes beside a file and review notes. */
const waiting = composerStoreCreate("blueprint-quote-reply-waiting", {
    attachments: [
        {
            kind: "workspaceFile",
            id: "waiting:pdf",
            name: "quote-reply.pdf",
            size: 184_320,
            mediaType: "application/pdf",
            file: new File([""], "quote-reply.pdf", { type: "application/pdf" }),
        },
        {
            kind: "reviewComments",
            id: "waiting:review",
            comments: [
                {
                    path: "src/ComposerQuoteRows.tsx",
                    lineNumber: 42,
                    side: "additions",
                    text: "Keep the reply in the primary colour.",
                    stale: false,
                },
            ],
        },
        ...WAITING_QUOTES.map((quote): ComposerAttachment => ({ ...quote, kind: "messageQuote" })),
    ],
}).getState();

function storeCreate(): ComposerStore {
    const store: ComposerStore = composerStoreCreate("blueprint-quote-reply", {
        // A blueprint has no server: a send is confirmed at once.
        output: (event) => {
            if (event.type === "textSubmitted")
                queueMicrotask(() =>
                    store
                        .getState()
                        .composerInput({ type: "submissionConfirmed", revision: event.revision }),
                );
        },
    });
    return store;
}

function Pane(props: { children: ReactNode; width: number; height?: number; screen?: string }) {
    return (
        <div
            data-screen={props.screen}
            style={{
                display: "flex",
                flex: "none",
                flexDirection: "column",
                width: `${String(props.width)}px`,
                ...(props.height === undefined ? {} : { height: `${String(props.height)}px` }),
                overflow: "hidden",
                background: "var(--surface)",
                border: "1px solid var(--divider)",
                borderRadius: "var(--happy-radius-md)",
            }}
        >
            {props.children}
        </div>
    );
}

/**
 * The quote flow end to end in a real conversation view against a real
 * composer store: select a passage, take the Quote pill, reply, and see the
 * quote wait in the composer as a row, beside the Markdown a send carries.
 */
export function QuoteReplyPage() {
    const [store] = useState(storeCreate);
    const [sent, setSent] = useState<string | undefined>(undefined);
    const composer = useSyncExternalStore(store.subscribe, store.getState, store.getState);
    const markdown = happyAgentMessageTextOf(composer.text, composer.attachments);
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Quote a passage of a message with an optional reply: select inside one message body, take the Quote pill or press the shortcut, reply in the compact editor, and send the quotes as Markdown blockquotes. Waiting quotes are rows above the draft, and their passages stay marked in the transcript."
            title="Quote reply"
            width={1240}
        >
            <Specimen
                detail={`select text in a message · Quote or ${MESSAGE_QUOTE_SHORTCUT.caps} · a row or a marked passage opens its reply, × removes it`}
                label="Interactive"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", gap: "24px", alignItems: "flex-start" }}>
                    <Pane height={760} width={PANE_WIDTHS.wide}>
                        <ConversationView
                            agentAuthor={agentAuthor}
                            dock={
                                <ConversationDock
                                    composer={composer}
                                    onComposerAttachmentRemove={(id) =>
                                        store.getState().attachmentRemove(id)
                                    }
                                    onComposerQuoteAdd={(quote) => store.getState().quoteAdd(quote)}
                                    onComposerQuoteCommentUpdate={(id, comment) =>
                                        store.getState().quoteCommentUpdate(id, comment)
                                    }
                                    onComposerSend={() => {
                                        setSent(markdown);
                                        store.getState().textSubmit();
                                    }}
                                    onComposerValueChange={(value) =>
                                        store.getState().textUpdate(value)
                                    }
                                />
                            }
                            entries={ENTRIES}
                            style={{ flex: "1 1 auto", minHeight: 0 }}
                            viewerId={happyAgentOwnerAuthor.id}
                        />
                    </Pane>
                    <div
                        style={{
                            display: "flex",
                            flex: "1 1 auto",
                            flexDirection: "column",
                            gap: "16px",
                            minWidth: 0,
                        }}
                    >
                        <MarkdownPane label="Would send" text={markdown} />
                        {sent === undefined ? null : <MarkdownPane label="Last sent" text={sent} />}
                    </div>
                </div>
            </Specimen>
            <Specimen
                detail="six quotes beside a file and review notes · three rows and the top of a fourth, then the strip scrolls · 420px and 720px panes"
                label="Waiting quotes · light, dark, midnight"
                number="02"
                stage="app"
            >
                <Themes>
                    {(mode) => (
                        <div style={{ display: "flex", gap: "24px", alignItems: "flex-end" }}>
                            {(["narrow", "wide"] as const).map((width) => (
                                <Pane
                                    key={width}
                                    screen={`quotes-${mode}-${width}`}
                                    width={PANE_WIDTHS[width]}
                                >
                                    <ConversationDock
                                        composer={waiting}
                                        onComposerAttachmentRemove={noop}
                                        onComposerQuoteCommentUpdate={noop}
                                        onComposerSend={noop}
                                        onComposerValueChange={noop}
                                    />
                                </Pane>
                            ))}
                        </div>
                    )}
                </Themes>
            </Specimen>
            <Specimen
                detail="own and incoming · the `>` markers drop, everything else stays as typed"
                label="Sent quotes · light, dark, midnight"
                number="03"
                stage="app"
            >
                <Themes>
                    {(mode) => (
                        <Pane screen={`sent-quotes-${mode}`} width={PANE_WIDTHS.wide}>
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    padding: "16px",
                                    gap: "16px",
                                }}
                            >
                                <Message
                                    author="You"
                                    body={plainTextMessageFixtures.quoted}
                                    bodyFormat="plain"
                                    own
                                    time="21:42"
                                />
                                <Message
                                    author="Maya Johnson"
                                    body={plainTextMessageFixtures.quoted}
                                    bodyFormat="plain"
                                    time="21:43"
                                />
                            </div>
                        </Pane>
                    )}
                </Themes>
            </Specimen>
        </ComponentPage>
    );
}

/** One specimen in each theme, stacked. */
function Themes(props: { children: (mode: (typeof THEMES)[number]) => ReactNode }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {THEMES.map((mode) => (
                <ThemeScope key={mode} mode={mode}>
                    {props.children(mode)}
                </ThemeScope>
            ))}
        </div>
    );
}

function MarkdownPane(props: { label: string; text: string }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
            <strong style={{ color: "var(--text)", fontSize: "13px" }}>{props.label}</strong>
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    minHeight: "120px",
                    maxHeight: "300px",
                    overflow: "auto",
                    background: "var(--surface)",
                    border: "1px solid var(--divider)",
                    borderRadius: "var(--happy-radius-sm)",
                }}
            >
                <pre
                    style={{
                        margin: 0,
                        padding: "12px",
                        color: "var(--text)",
                        fontFamily: "var(--happy-font-mono)",
                        fontSize: "12px",
                        lineHeight: "18px",
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                    }}
                >
                    {props.text.length === 0 ? "(empty)" : props.text}
                </pre>
            </div>
        </div>
    );
}
