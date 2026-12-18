import {
    agentAuthor,
    happyAgentOwnerAuthor,
    genUiConnectionTarget,
    type ComposerSource,
    type ConversationAuthor,
    type ConversationMessageEntry,
    type HappyCloudInterviewAvatar,
    type HappyCloudSetupAction,
    type HappyCloudOnboardingQuestion,
    type ConversationGenUiDocument,
    type ConversationEntry,
} from "happy-desktop-state";
import { happyLogoBlackUrl } from "./assets";
import teamPhoto from "./assets/people/happy-team.jpg?inline";
import { Button } from "./Button";
import {
    AgentWorkspace,
    AgentConversationPane,
    AgentConversation,
    AgentConversationDock,
} from "./AgentConversation";
import { EmptyState } from "./EmptyState";
import { ExternalMarkdownContext } from "./MessageMarkdown";
import type { ThemeMode } from "./ThemeScope";
import type { GenUiMessageHost } from "./genUi/GenUiMessage";
import { genUiIconNames } from "./genUi/genUiRender";
import { genUiMessageDocumentParse } from "./genUi/genUiMessageDocument";

export interface CloudOnboardingChatMessage {
    readonly id: string;
    readonly role: "agent" | "user";
    readonly text: string;
    readonly createdAt?: string;
    readonly sending?: true;
}

export interface CloudOnboardingChatOption {
    readonly id: string;
    readonly label: string;
}

export type CloudOnboardingChatInput =
    | { readonly kind: "none" }
    | { readonly kind: "text"; readonly composer: ComposerSource; readonly placeholder?: string }
    | {
          readonly kind: "options";
          readonly options: readonly CloudOnboardingChatOption[];
          readonly question?: HappyCloudOnboardingQuestion;
      };

export interface CloudOnboardingChatProps {
    readonly avatar?: HappyCloudInterviewAvatar;
    readonly appearance: ThemeMode;
    readonly messages: readonly CloudOnboardingChatMessage[];
    readonly working: boolean;
    readonly input: CloudOnboardingChatInput;
    /** Free-form replies while answering a question or considering a setup offer. */
    readonly replyComposer?: ComposerSource;
    readonly complete?: {
        readonly busy?: boolean;
        readonly setupUi?: ConversationGenUiDocument;
        readonly selected?: HappyCloudSetupAction;
    };
    readonly error?: { readonly message: string };
    readonly trouble?: "network" | "server";
    readonly back?: { onSelect(): void };
    onTextChange(value: string): void;
    onFocusChange?(focused: boolean): void;
    onTextSubmit(): void;
    onOptionPick(id: string): void;
    onComplete(action?: HappyCloudSetupAction): void;
}

interface History {
    readonly history: true;
    readonly avatar?: HappyCloudInterviewAvatar;
    readonly messages: readonly CloudOnboardingChatMessage[];
    readonly loading: boolean;
    readonly error?: { readonly message: string };
}

const TEAM: ConversationAuthor = {
    ...agentAuthor,
    agentRole: "external",
    imageUrl: teamPhoto,
    displayName: "Happy Team",
    username: "happy-team",
};
const BRANDED_TEAM: ConversationAuthor = { ...TEAM, imageUrl: happyLogoBlackUrl };

export function happyTeamAuthor(avatar?: HappyCloudInterviewAvatar): ConversationAuthor {
    return avatar === "happy" ? BRANDED_TEAM : TEAM;
}

// A chat item never changes after delivery. Keep the same entry object for
// subsequent long-poll responses, so the transcript can reuse its row layout.
const entries = new WeakMap<CloudOnboardingChatMessage, ConversationMessageEntry>();
function entryOf(
    item: CloudOnboardingChatMessage,
    team: ConversationAuthor,
): ConversationMessageEntry {
    const sender = item.role === "user" ? happyAgentOwnerAuthor : team;
    const known = entries.get(item);
    if (known?.message.sender === sender) return known;
    const entry: ConversationMessageEntry = {
        kind: "message",
        source: item.sending ? "local" : "server",
        delivery: item.sending ? "sending" : "sent",
        sentHere: item.sending,
        message: {
            id: item.id,
            chatId: team.id,
            sender,
            text: item.text,
            createdAt: item.createdAt ?? "",
            sequence: item.id,
            changePts: item.id,
            reactions: [],
            attachments: [],
        },
    };
    entries.set(item, entry);
    return entry;
}

/** Each question has its own lifetime, even when the compiler reuses every key. */
function inlineEntry(id: string, document: ConversationGenUiDocument): ConversationEntry {
    return {
        kind: "agentActivity",
        id,
        sequence: id,
        activity: {
            kind: "tool",
            tool: {
                toolCallId: id,
                toolName: "gen_ui",
                arguments: {},
                status: "success",
                failed: false,
                presentation: { type: "gen_ui", document },
            },
        },
    };
}

function supportedQuestion(question?: HappyCloudOnboardingQuestion) {
    if (!question) return undefined;
    const { document } = question;
    if (
        Object.values(document.elements).some(
            (node) =>
                node.type === "icon" && !genUiIconNames.some((name) => node.props.name === name),
        )
    )
        return undefined;
    return genUiMessageDocumentParse(document).root ? question : undefined;
}

const noop = () => undefined;
/** C-405. Same single-agent pane, transcript and dock as a workspace task. */
export function CloudOnboardingChat(props: CloudOnboardingChatProps | History) {
    const live = "history" in props ? undefined : props;
    const complete = live?.complete;
    const input = live?.input;
    const error =
        props.error?.message ??
        (live?.trouble === "network"
            ? "Reconnecting…"
            : live?.trouble === "server"
              ? "Happy Cloud is having trouble. Retrying…"
              : undefined);
    const question =
        !complete && !live?.working && input?.kind === "options"
            ? supportedQuestion(input.question)
            : undefined;
    const document = complete?.setupUi;
    const proceed =
        live && complete ? (
            <Button
                variant="ghost"
                trailingIcon={document ? undefined : "arrow-right"}
                disabled={complete.busy}
                loading={complete.busy && !complete.selected}
                onClick={() => live.onComplete()}
            >
                {document ? "Skip for now" : "Continue"}
            </Button>
        ) : null;
    const team = happyTeamAuthor(props.avatar);
    const entries: ConversationEntry[] = props.messages.map((item) => entryOf(item, team));
    let genUi: GenUiMessageHost | undefined;
    if (live && question) {
        entries.push(inlineEntry(`onboarding:question:${question.replyTo}`, question.document));
        genUi = {
            actionsSupported: new Set(["message"]),
            onAction(key, action) {
                const option = question.rows.get(key);
                if (option && action.type === "message" && action.text === option.label)
                    live.onOptionPick(option.id);
            },
        };
    } else if (live && document) {
        entries.push(inlineEntry("onboarding:connections", document));
        genUi = {
            connectionAlternative: proceed,
            actionsSupported: new Set(complete.busy ? [] : ["plugin", "open"]),
            actionAvailable: (action) =>
                document.elements[document.root]?.children?.some(
                    (key) =>
                        genUiConnectionTarget(document.elements[key]?.props.role, action) === key,
                ) === true,
            onAction(key, action) {
                if (complete.busy) return;
                const role = document.elements[key]?.props.role;
                const target = genUiConnectionTarget(role, action);
                if (
                    target &&
                    key === target &&
                    document.elements[document.root]?.children?.includes(key)
                )
                    live.onComplete(target);
            },
        };
    }
    const controls =
        live && !live.working && input?.kind === "options" && !complete && !question ? (
            <div className="happy-cloud-chat__options" role="group" aria-label="Answers">
                {input.options.map((option) => (
                    <Button
                        key={option.id}
                        onClick={() => live.onOptionPick(option.id)}
                        variant="secondary"
                    >
                        {option.label}
                    </Button>
                ))}
            </div>
        ) : !document ? (
            proceed
        ) : null;
    const text = !complete && input?.kind === "text" ? input : undefined;
    const composer = text?.composer ?? live?.replyComposer;
    const dock =
        live && composer ? (
            <AgentConversationDock
                composer={composer}
                {...(text ? { composerFocusKey: composer.get().scopeId } : {})}
                composerFocusOnType
                composerAboveControl={controls}
                {...(error ? { notice: [error] } : {})}
                {...(text?.placeholder ? { composerPlaceholder: text.placeholder } : {})}
                onComposerFocusChange={live.onFocusChange}
                onComposerValueChange={live.onTextChange}
                onComposerSend={live.onTextSubmit}
            />
        ) : controls || error ? (
            <div className="happy-cloud-chat__tail">
                {controls}
                {error ? (
                    <span className="happy-system-notice__text" role="status">
                        {error}
                    </span>
                ) : null}
            </div>
        ) : null;
    return (
        <ExternalMarkdownContext value={true}>
            <div
                className="happy-cloud-chat"
                data-happy-desktop-ui="cloud-onboarding-chat"
                data-testid="cloud-onboarding-chat"
            >
                {live?.back ? (
                    <Button
                        className="happy-cloud-chat__back"
                        icon="arrow-left"
                        onClick={live.back.onSelect}
                        variant="ghost"
                    >
                        Back
                    </Button>
                ) : null}
                <AgentWorkspace
                    controlsAppearance="capsule"
                    main={
                        <AgentConversationPane activeId={team.id} tabs={[]} onSelect={noop}>
                            <AgentConversation
                                agentAuthor={team}
                                viewerId={happyAgentOwnerAuthor.id}
                                conversationId={team.id}
                                entries={entries}
                                genUi={genUi}
                                dock={dock}
                                loading={
                                    "history" in props
                                        ? props.loading
                                        : !complete && !props.messages.length && !error
                                }
                                emptyContent={
                                    <EmptyState
                                        icon="chat"
                                        title={
                                            error ??
                                            (complete ? "Ready to continue" : "No messages")
                                        }
                                        size="panel"
                                    />
                                }
                                running={live?.working}
                                workingPhase="thinking"
                                liftSendId={props.messages.find((item) => item.sending)?.id}
                            />
                        </AgentConversationPane>
                    }
                />
            </div>
        </ExternalMarkdownContext>
    );
}
