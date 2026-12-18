import { useState } from "react";
import Markdown, { type Components } from "react-markdown";
import kirillFounder from "./assets/people/kirill-founder.jpg?inline";
import { happyLogoBlackUrl } from "./assets";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import {
    CloudOnboardingChatStep,
    type CloudOnboardingChatStepProps,
} from "./CloudOnboardingChatStep";
import { OnboardingSky } from "./OnboardingSky";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";
import { WindowDragRegion } from "./TitleBar";

/** One message of the onboarding chat. */
export interface CloudOnboardingChatMessage {
    readonly id: string;
    readonly role: "agent" | "user";
    /** Markdown for the agent (paragraphs, bold, italic, links, lists); plain for the person. */
    readonly text: string;
    /** The person's message on its way: drawn as theirs, quieter, until it is in. */
    readonly sending?: true;
    /**
     * A setup step the agent asked for with this message: its card under the
     * words, in the agent's run, where it stays, live and then done or skipped.
     */
    readonly step?: CloudOnboardingChatStepProps;
}

export interface CloudOnboardingChatOption {
    readonly id: string;
    readonly label: string;
}

/** What may be answered under the transcript; `none` draws nothing at all. */
export type CloudOnboardingChatInput =
    | { readonly kind: "none" }
    | { readonly kind: "text"; readonly value: string; readonly placeholder?: string }
    | { readonly kind: "options"; readonly options: readonly CloudOnboardingChatOption[] };

/**
 * Who the agent's messages are from, as the server assigned them: `founder`,
 * Kirill's portrait; `happy`, Happy's mark.
 */
export type CloudOnboardingChatAvatar = "founder" | "happy";

export interface CloudOnboardingChatProps {
    readonly appearance: ThemeMode;
    /** The face beside the agent's messages; none without it. */
    readonly avatar?: CloudOnboardingChatAvatar;
    readonly messages: readonly CloudOnboardingChatMessage[];
    /** The agent is writing: the typing indicator under the last message. */
    readonly working: boolean;
    readonly input: CloudOnboardingChatInput;
    /**
     * The chat can be completed: Complete stands under the last agent
     * message, and nothing else may be answered. `busy` once it was tapped.
     */
    readonly complete?: { readonly busy?: boolean };
    /** What went wrong, inline; `retry` offers Try again. */
    readonly error?: { readonly message: string; readonly retry?: boolean };
    /**
     * Tries keep failing and go on by themselves: a quiet line says whether
     * the network is not answering or Happy Cloud answers with an error.
     */
    readonly trouble?: "network" | "server";
    /** Back to the account's servers, where there are others. */
    readonly back?: { onSelect(): void };
    onTextChange(value: string): void;
    onTextSubmit(): void;
    onOptionPick(id: string): void;
    onComplete(): void;
    /** Try again, where `error.retry` offers it. */
    onRetry?(): void;
    /** Opens a link from an agent message. Absent, links open in a new window. */
    onLinkOpen?(url: string): void;
}

/** The Markdown an agent message may use; anything else reads as its text. */
const ALLOWED = ["p", "strong", "em", "a", "ul", "ol", "li", "br"];
/** The same, with the words an arriving message is typed out in. */
const ALLOWED_ARRIVING = [...ALLOWED, "span"];

/** However long a message is, its last word starts within this long. */
const TYPE_LONGEST = 1400;
/** The word that starts halfway through that time. */
const TYPE_HALF = 40;
/** The bubble grows from the typing dots' size first; the words come after this. */
const TYPE_AFTER = 160;

interface HastNode {
    type: string;
    value?: string;
    tagName?: string;
    properties?: Record<string, unknown>;
    children?: HastNode[];
}

/**
 * Splits every text of an arriving message into its words, each a span that
 * comes in on its own turn: the first a few tens of milliseconds apart and the
 * rest ever closer, so a long message is not long in arriving.
 */
function rehypeTyped() {
    return (tree: HastNode) => {
        let place = 0;
        const split = (node: HastNode): HastNode[] => {
            if (node.type !== "text") {
                if (node.children) node.children = node.children.flatMap(split);
                return [node];
            }
            return (node.value ?? "").split(/(\s+)/u).flatMap((part): HastNode[] => {
                if (part === "") return [];
                if (/^\s+$/u.test(part)) return [{ type: "text", value: part }];
                const delay = TYPE_AFTER + (TYPE_LONGEST * place) / (place + TYPE_HALF);
                place += 1;
                return [
                    {
                        type: "element",
                        tagName: "span",
                        properties: {
                            className: ["happy-cloud-chat__word"],
                            style: `--happy-cloud-chat-delay: ${String(Math.round(delay))}ms`,
                        },
                        children: [{ type: "text", value: part }],
                    },
                ];
            });
        };
        split(tree);
    };
}
const TYPED_PLUGINS = [rehypeTyped];

const linkSafe = (url: string): string => (/^(https?:|mailto:)/i.test(url) ? url : "");

function AgentText(props: {
    readonly text: string;
    /** Arrived while the chat is watched: typed out a word at a time. */
    readonly arriving: boolean;
    onLinkOpen?(url: string): void;
}) {
    const components: Components = {
        a: ({ href, children }) =>
            href ? (
                <a
                    href={href}
                    onClick={(event) => {
                        if (!props.onLinkOpen) return;
                        event.preventDefault();
                        props.onLinkOpen(href);
                    }}
                    rel="noreferrer noopener"
                    target="_blank"
                >
                    {children}
                </a>
            ) : (
                <>{children}</>
            ),
    };
    return (
        <Markdown
            allowedElements={props.arriving ? ALLOWED_ARRIVING : ALLOWED}
            {...(props.arriving ? { rehypePlugins: TYPED_PLUGINS } : {})}
            components={components}
            skipHtml
            unwrapDisallowed
            urlTransform={linkSafe}
        >
            {props.text}
        </Markdown>
    );
}

/**
 * Keeps an element at the tallest it has been while on screen, so nothing
 * under or over it moves when what it holds gets shorter: a step's card going
 * from live to done, or the dock's options giving way to the dots.
 */
function heightHold(node: HTMLElement | null): (() => void) | undefined {
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    let tallest = 0;
    const observer = new ResizeObserver(() => {
        const height = node.getBoundingClientRect().height;
        if (height <= tallest) return;
        tallest = height;
        node.style.minHeight = `${String(height)}px`;
    });
    observer.observe(node);
    return () => observer.disconnect();
}

/**
 * Keeps what the transcript shows where it is when the dock's options give
 * way: the dock keeps their room, and gives it up only as the transcript
 * grows under it, the person's answer and then the agent's next message
 * filling it. Nothing above them moves.
 */
function roomHold(root: HTMLElement | null): (() => void) | undefined {
    if (!root || typeof ResizeObserver === "undefined") return undefined;
    const column = root.querySelector<HTMLElement>(".happy-cloud-chat__column");
    const dock = root.querySelector<HTMLElement>(".happy-cloud-chat__dock");
    if (!column || !dock) return undefined;
    let columnHeight = column.getBoundingClientRect().height;
    let held = 0;
    const own = (): number => {
        const kept = dock.style.minHeight;
        dock.style.minHeight = "";
        const height = dock.getBoundingClientRect().height;
        dock.style.minHeight = kept;
        return height;
    };
    const settle = () => {
        const grown = Math.max(0, column.getBoundingClientRect().height - columnHeight);
        columnHeight = column.getBoundingClientRect().height;
        const natural = own();
        held = Math.max(natural, held - grown);
        dock.style.minHeight = held > natural ? `${String(held)}px` : "";
    };
    const sizes = new ResizeObserver(settle);
    sizes.observe(column);
    sizes.observe(dock);
    const contents = new MutationObserver(settle);
    contents.observe(dock, { childList: true, subtree: true });
    settle();
    return () => {
        sizes.disconnect();
        contents.disconnect();
    };
}

/** One row of the transcript: a bubble, or the card of the step a message asked for. */
type Row =
    | {
          readonly key: string;
          readonly role: "agent" | "user";
          readonly message: CloudOnboardingChatMessage;
      }
    | { readonly key: string; readonly role: "agent"; readonly step: CloudOnboardingChatStepProps };

/** The agent's face, beside the last of its messages in a row and its typing. */
function AgentFace(props: { readonly avatar: CloudOnboardingChatAvatar | undefined }) {
    if (!props.avatar) return null;
    return (
        <span aria-hidden className="happy-cloud-chat__face" data-avatar={props.avatar}>
            {props.avatar === "founder" ? (
                <Avatar imageUrl={kirillFounder} initials="K" size="sm" />
            ) : (
                <Avatar imageTheme="brand" imageUrl={happyLogoBlackUrl} initials="H" size="sm" />
            )}
        </span>
    );
}

/**
 * C-405 CloudOnboardingChat — Happy Cloud's onboarding chat, full window on
 * the onboarding sky: the agent's messages on the left, the person's on the
 * right, and under them exactly what the chat asks for. Options and Complete
 * hang under the last agent message; text is typed in the dock at the foot,
 * whose box is reserved whether or not it holds a field, so nothing moves when
 * it comes and goes. The transcript is anchored to its end: new messages
 * arrive at the bottom and push the old ones up, without script.
 *
 * The dock under the transcript holds one thing at a time, in one slot of
 * one height: the text field, the options, Complete, or three dots typing
 * while the agent writes. The message the agent then sends grows out of a
 * small bubble, its words typed in after it; messages already there when the chat came on
 * screen are simply there.
 */
export function CloudOnboardingChat(props: CloudOnboardingChatProps) {
    const { messages, input } = props;
    // What was there as the chat came on screen; anything later arrives.
    const [present] = useState(() => new Set(messages.map((message) => message.id)));
    // Options and Complete are only ever asked after the agent spoke last, so
    // they hang under the last message, which is its.
    // The one thing the person can do now, in the dock's one slot: what the
    // agent asks, or that it is writing. Only the slot's contents change.
    const slot: "typing" | "text" | "options" | "complete" | "none" = props.complete
        ? "complete"
        : input.kind !== "none"
          ? input.kind
          : props.working
            ? "typing"
            : "none";
    // A message and the card of the step it asks for are rows of one run.
    const rows: readonly Row[] = messages.flatMap((message): Row[] => [
        ...(message.text !== "" || !message.step
            ? [{ key: message.id, role: message.role, message }]
            : []),
        ...(message.step && message.role === "agent"
            ? [{ key: `${message.id}:step`, role: "agent" as const, step: message.step }]
            : []),
    ]);
    return (
        <div
            className="happy-cloud-chat"
            data-appearance={props.appearance}
            data-avatar={props.avatar}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-onboarding-chat"
            data-testid="cloud-onboarding-chat"
            ref={roomHold}
        >
            <OnboardingSky appearance={props.appearance} />
            <WindowDragRegion />
            <div className="happy-cloud-chat__scroll" data-happy-desktop-ui="cloud-chat-scroll">
                {/* The scrollport is reversed, so it starts and stays at its end. */}
                <div className="happy-cloud-chat__column" role="log" aria-label="Onboarding chat">
                    {rows.map((row, index) => {
                        // A run is one sender's rows in a row: they stand close,
                        // their inner corners joined, the agent's face by its last.
                        const opens = rows[index - 1]?.role !== row.role;
                        const closes = rows[index + 1]?.role !== row.role;
                        const id = "message" in row ? row.message.id : row.key;
                        const arriving =
                            row.role === "agent" && !present.has(id.replace(/:step$/u, ""));
                        return (
                            <div
                                className="happy-cloud-chat__row"
                                data-closes={closes ? "" : undefined}
                                data-opens={opens ? "" : undefined}
                                data-role={row.role}
                                data-sending={
                                    "message" in row && row.message.sending ? "" : undefined
                                }
                                key={row.key}
                            >
                                {row.role === "agent" && props.avatar ? (
                                    closes ? (
                                        <AgentFace avatar={props.avatar} />
                                    ) : (
                                        <span aria-hidden className="happy-cloud-chat__face" />
                                    )
                                ) : null}
                                {"step" in row ? (
                                    <div
                                        className="happy-cloud-chat__card-hold"
                                        data-arriving={arriving ? "" : undefined}
                                        ref={heightHold}
                                    >
                                        <CloudOnboardingChatStep {...row.step} />
                                    </div>
                                ) : (
                                    <div
                                        className="happy-cloud-chat__bubble"
                                        data-arriving={arriving ? "" : undefined}
                                        data-happy-desktop-ui="cloud-chat-bubble"
                                    >
                                        {row.role === "agent" ? (
                                            <AgentText
                                                arriving={arriving}
                                                text={row.message.text}
                                                {...(props.onLinkOpen
                                                    ? { onLinkOpen: props.onLinkOpen }
                                                    : {})}
                                            />
                                        ) : (
                                            <p>{row.message.text}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {props.error ? (
                        <div className="happy-cloud-chat__error" role="alert">
                            <p>{props.error.message}</p>
                            {props.error.retry ? (
                                <Button onClick={props.onRetry} size="small" variant="secondary">
                                    Try again
                                </Button>
                            ) : null}
                        </div>
                    ) : null}
                    {props.trouble && !props.error ? (
                        <p className="happy-cloud-chat__reconnecting" role="status">
                            {props.trouble === "network"
                                ? "Reconnecting…"
                                : "Happy Cloud is having trouble. Retrying…"}
                        </p>
                    ) : null}
                </div>
            </div>
            <div className="happy-cloud-chat__dock" data-happy-desktop-ui="cloud-chat-dock">
                <div className="happy-cloud-chat__slot" data-slot={slot} key={slot}>
                    {slot === "typing" ? (
                        <>
                            <AgentFace avatar={props.avatar} />
                            <div
                                aria-label="Happy is typing"
                                className="happy-cloud-chat__typing"
                                role="status"
                            >
                                <span />
                                <span />
                                <span />
                            </div>
                        </>
                    ) : null}
                    {input.kind === "options" && slot === "options" ? (
                        <div
                            className="happy-cloud-chat__options"
                            role="group"
                            aria-label="Answers"
                        >
                            {input.options.map((option) => (
                                <Button
                                    className="happy-cloud-chat__option"
                                    key={option.id}
                                    onClick={() => props.onOptionPick(option.id)}
                                    size="large"
                                    variant="secondary"
                                >
                                    {option.label}
                                </Button>
                            ))}
                        </div>
                    ) : null}
                    {props.complete && slot === "complete" ? (
                        <Button
                            autoFocus
                            className="happy-cloud-chat__complete"
                            loading={props.complete.busy}
                            onClick={props.onComplete}
                            size="large"
                            variant="primary"
                            width={240}
                        >
                            Complete
                        </Button>
                    ) : null}
                    {input.kind === "text" && slot === "text" ? (
                        <form
                            className="happy-cloud-chat__compose"
                            onSubmit={(event) => {
                                event.preventDefault();
                                props.onTextSubmit();
                            }}
                        >
                            <TextField
                                aria-label="Your answer"
                                autoFocus
                                className="happy-cloud-chat__field"
                                focusOnType
                                fullWidth
                                onSubmit={props.onTextSubmit}
                                onValueChange={props.onTextChange}
                                placeholder={input.placeholder ?? "Type your answer"}
                                size="large"
                                value={input.value}
                            />
                            <Button
                                aria-label="Send"
                                className="happy-cloud-chat__send"
                                disabled={input.value.trim() === ""}
                                icon="arrow-up"
                                iconOnly
                                size="large"
                                type="submit"
                                variant="secondary"
                            />
                        </form>
                    ) : null}
                </div>
            </div>
            {props.back ? (
                <div className="happy-cloud-chat__back">
                    <Button
                        icon="arrow-left"
                        onClick={props.back.onSelect}
                        size="medium"
                        variant="ghost"
                    >
                        Back
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
