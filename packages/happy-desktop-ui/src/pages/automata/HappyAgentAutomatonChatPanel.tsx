import { useMemo, type CSSProperties } from "react";
import type { ComposerSnapshot, HappyAgentAutomatonChatSnapshot } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { ConversationDock } from "../../ConversationDock";
import { ConversationView } from "../../ConversationView";
import { EmptyState } from "../../EmptyState";
import { PanelHeader } from "../../PanelHeader";
import {
    automatonConversationAuthor,
    automatonConversationEntries,
    type HappyAgentAutomatonAuthorFace,
    type HappyAgentAutomatonPerson,
} from "./automatonConversation";

export interface HappyAgentAutomatonChatPanelProps {
    /** The automaton as its replies are signed: its id, name, and picture. */
    automaton: HappyAgentAutomatonAuthorFace;
    chat: HappyAgentAutomatonChatSnapshot;
    /** The people who may have written to it, by user id. */
    people: ReadonlyMap<string, HappyAgentAutomatonPerson>;
    /** The reader's own user id, whose messages take the own treatment. */
    viewerId?: string;
    onDraftChange: (text: string) => void;
    onDraftSubmit: () => void;
    onMessageRetry: (messageId: HappyAgentAutomatonChatSnapshot["sending"][number]["id"]) => void;
    onOlderLoad: () => void;
    onFailureDismiss: () => void;
    /**
     * Why nothing can be sent right now, such as the server being
     * unreachable or the automaton archived. Writing stays open; sending waits.
     */
    unavailable?: string;
    /** Makes the composer the window's place to type. */
    focusOnType?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentAutomatonChatPanel — an automaton's chat, in the panel column
 * beside its canvas. It holds only what people sent the automaton and what
 * the automaton sent back as replies; its agent's own transcript, tools, and
 * thinking are never here. A message sent shows at once, marked as sending,
 * and stays where it is once the server has it.
 */
export function HappyAgentAutomatonChatPanel(props: HappyAgentAutomatonChatPanelProps) {
    const { chat, automaton, people, viewerId } = props;
    const entries = useMemo(
        () => automatonConversationEntries(chat, automaton, people, viewerId),
        [chat, automaton, people, viewerId],
    );
    const failed = chat.sending.find((message) => message.delivery === "failed");
    const composer: ComposerSnapshot = {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        scopeId: `automaton:${chat.automatonId}`,
        submission: { status: "idle" },
        text: chat.draft,
    };
    const aboveComposer =
        chat.failure === null &&
        failed === undefined &&
        props.unavailable === undefined ? undefined : (
            <div className="happy-automaton-chat__above-composer">
                {props.unavailable === undefined ? null : (
                    <Banner tone="neutral">{props.unavailable}</Banner>
                )}
                {chat.failure === null && failed === undefined ? null : (
                    <Banner
                        data-testid="happy-automaton-chat-failure"
                        {...(failed
                            ? {
                                  action: {
                                      label: "Retry",
                                      onClick: () => props.onMessageRetry(failed.id),
                                  },
                              }
                            : {})}
                        onDismiss={props.onFailureDismiss}
                        tone="danger"
                    >
                        {chat.failure?.message ?? "A message couldn’t be sent."}
                    </Banner>
                )}
            </div>
        );
    return (
        <section
            aria-label={`Chat with ${automaton.name}`}
            className={["happy-automaton-chat", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-automaton-chat"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader className="happy-automaton-chat__header">
                <div className="happy-automaton-chat__lead">
                    <h2 className="happy-automaton-chat__title">Chat</h2>
                    <span className="happy-automaton-chat__scope">Messages and replies</span>
                </div>
            </PanelHeader>
            <div className="happy-automaton-chat__body">
                <ConversationView
                    conversationId={`automaton:${chat.automatonId}`}
                    entries={entries}
                    emptyContent={
                        <EmptyState
                            description={`Tell ${automaton.name} what to work on. Only its replies show here.`}
                            icon="chat"
                            size="panel"
                            title="No messages yet"
                        />
                    }
                    loading={chat.loading && entries.length === 0}
                    agentAuthor={automatonConversationAuthor(automaton)}
                    {...(viewerId === undefined ? {} : { viewerId })}
                    onStartReached={chat.older === "more" ? props.onOlderLoad : undefined}
                    dock={
                        <ConversationDock
                            composer={composer}
                            composerAboveControl={aboveComposer}
                            composerFocusKey={chat.automatonId}
                            composerFocusOnType={props.focusOnType}
                            composerPlaceholder={`Message ${automaton.name}`}
                            data-testid="happy-automaton-chat-dock"
                            onComposerSend={props.onDraftSubmit}
                            onComposerValueChange={props.onDraftChange}
                            submitDisabled={props.unavailable !== undefined}
                        />
                    }
                />
            </div>
        </section>
    );
}
