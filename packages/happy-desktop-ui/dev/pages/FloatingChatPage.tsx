import { useState } from "react";
import { agentAuthor, happyAgentOwnerAuthor } from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { FloatingChat } from "../../src/FloatingChat";
import { PaneControls } from "../../src/PaneControls";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { CHAT_ENTRIES, COMPOSER, PLAN_INLINE } from "./taskLayoutFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-379";

const noop = () => undefined;

function Floated(props: { readonly id: string; readonly expanded: boolean }) {
    const [expanded, setExpanded] = useState(props.expanded);
    return (
        <div
            style={{
                alignItems: "flex-end",
                display: "flex",
                height: "560px",
                justifyContent: "center",
                padding: "16px",
                width: "800px",
            }}
        >
            <FloatingChat
                composer={
                    <ConversationDock
                        composer={{ ...COMPOSER, scopeId: props.id }}
                        composerControls={
                            <PaneControls
                                controls={[
                                    expanded
                                        ? {
                                              id: "fold",
                                              icon: "chevron-down",
                                              label: "Hide messages",
                                          }
                                        : {
                                              id: "fold",
                                              icon: "chevron-up",
                                              label: "Show messages",
                                          },
                                    {
                                        id: "move",
                                        icon: "panel-expand",
                                        label: "Open chat to the side",
                                    },
                                ]}
                                label="Chat"
                                onControl={(id) => {
                                    if (id === "fold") setExpanded(!expanded);
                                }}
                                tooltipPlacement="top"
                            />
                        }
                        composerPlaceholder="Message Happy…"
                        onComposerSend={noop}
                        onComposerValueChange={noop}
                        placement="floating"
                        running={false}
                    />
                }
                expanded={expanded}
                label="Chat with Happy"
                transcript={
                    <ConversationView
                        agentAuthor={agentAuthor}
                        conversationId={props.id}
                        entries={CHAT_ENTRIES}
                        inlinePages={{
                            artifacts: PLAN_INLINE,
                            artifactsRequest: noop,
                            artifactsContentRequest: noop,
                            artifactOpen: noop,
                            pageOpen: noop,
                        }}
                        onToolMediaOpen={noop}
                        running={false}
                        style={{ flex: "1 1 auto", minWidth: 0 }}
                        viewerId={happyAgentOwnerAuthor.id}
                    />
                }
            />
        </div>
    );
}

export function FloatingChatPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A chat on a card over the bottom of a pane. Folded, it is the composer alone; opened, the card grows upward to the chat's last messages while the composer and its controls hold still."
            title="Floating chat"
            width={944}
        >
            <Specimen
                detail="the composer on its card; the fold control rides in the composer, where it stays when the card opens"
                label="Folded"
                number="F-01"
                stage="app"
            >
                <div style={{ padding: "24px" }}>
                    <Floated expanded={false} id="floating-chat-folded" />
                    <DimensionRule label="max 736 · inset 8 · radius 24 = composer 16 + 8 · 1px divider" />
                </div>
            </Specimen>
            <Specimen
                detail="the last messages above the composer, fading into the card's top edge"
                label="Opened"
                number="F-02"
                stage="app"
            >
                <div style={{ padding: "24px" }}>
                    <Floated expanded id="floating-chat-opened" />
                    <DimensionRule label="480 high · lower edge and composer unmoved · top fade 32" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
