import { createContext, useContext, useState, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import { Button } from "./Button";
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

export interface CloudOnboardingChatProps {
    readonly appearance: ThemeMode;
    /**
     * The chat has been read once. Until then nothing is drawn in the
     * transcript; what it then shows was already there, and is not typed out.
     * Absent, it has been.
     */
    readonly loaded?: boolean;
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

/** How an agent message's links open, for its one link component. */
const LinkOpen = createContext<((url: string) => void) | undefined>(undefined);

/**
 * A link in an agent message. One component for every render: a new one each
 * time would remount the link and type its words in again.
 */
function AgentLink(props: { readonly href?: string; readonly children?: ReactNode }) {
    const open = useContext(LinkOpen);
    if (!props.href) return <>{props.children}</>;
    return (
        <a
            href={props.href}
            onClick={(event) => {
                if (!open) return;
                event.preventDefault();
                open(props.href!);
            }}
            rel="noreferrer noopener"
            target="_blank"
        >
            {props.children}
        </a>
    );
}
const AGENT_COMPONENTS: Components = { a: AgentLink };

function AgentText(props: {
    readonly text: string;
    /** Arrived while the chat is watched: typed out a word at a time. */
    readonly arriving: boolean;
    onLinkOpen?(url: string): void;
}) {
    return (
        <LinkOpen.Provider value={props.onLinkOpen}>
            <Markdown
                allowedElements={props.arriving ? ALLOWED_ARRIVING : ALLOWED}
                {...(props.arriving ? { rehypePlugins: TYPED_PLUGINS } : {})}
                components={AGENT_COMPONENTS}
                skipHtml
                unwrapDisallowed
                urlTransform={linkSafe}
            >
                {props.text}
            </Markdown>
        </LinkOpen.Provider>
    );
}

/** How long every change of height glides, and how: one curve for all, so glides that start together add up to one. */
const GLIDE_MS = 280;
const GLIDE_EASING = "cubic-bezier(0.2, 0, 0, 1)";
/** The most lines the answer field grows to before it scrolls. */
const FIELD_LINES_MAX = 5;

/** Boxes that have been drawn once: one that starts closed starts closed only the first time. */
const glideSeen = new WeakSet<HTMLElement>();

/**
 * Makes `outer` follow its one child's height by gliding: whenever the child's
 * height changes, `outer` keeps the height it shows and glides to the new one,
 * so everything above or below it moves in one glide, never a step. It starts
 * closed when `from` is `closed`, and closes when `leaving`, then calls `gone`.
 */
function glideAttach(
    outer: HTMLDivElement,
    from: "closed" | "open",
    leaving: boolean,
    gone: (() => void) | undefined,
): () => void {
    const inner = outer.firstElementChild as HTMLElement | null;
    if (!inner) return () => undefined;
    if (!glideSeen.has(outer)) {
        glideSeen.add(outer);
        if (from === "closed") {
            outer.style.height = "0px";
            outer.dataset.gliding = "";
        }
    }
    const follow = () => {
        const target = leaving ? 0 : inner.getBoundingClientRect().height;
        const held = outer.style.height;
        if (held !== "" && Math.abs(parseFloat(held) - target) < 0.5) return;
        const shown = outer.getBoundingClientRect().height;
        for (const running of outer.getAnimations()) if (running.id === "glide") running.cancel();
        outer.style.height = `${String(target)}px`;
        if (Math.abs(shown - target) < 0.5) {
            if (leaving) return gone?.();
            delete outer.dataset.gliding;
            return;
        }
        outer.dataset.gliding = "";
        const glide = outer.animate(
            [{ height: `${String(shown)}px` }, { height: `${String(target)}px` }],
            { duration: GLIDE_MS, easing: GLIDE_EASING },
        );
        glide.id = "glide";
        glide.onfinish = () => {
            // One that went stays clipped to nothing until it is taken away.
            if (leaving) return gone?.();
            delete outer.dataset.gliding;
        };
    };
    const observer = new ResizeObserver(follow);
    observer.observe(inner);
    return () => observer.disconnect();
}

/** A box whose height only ever glides; see `glideAttach`. */
function Glide(props: {
    readonly className: string;
    readonly from: "closed" | "open";
    readonly leaving?: boolean;
    readonly gone?: () => void;
    readonly children: ReactNode;
    readonly [data: `data-${string}`]: string | undefined;
}) {
    const { className, from, leaving, gone, children, ...data } = props;
    return (
        <div
            className={`happy-cloud-chat__glide ${className}`}
            data-leaving={leaving ? "" : undefined}
            {...data}
            ref={(outer) => (outer ? glideAttach(outer, from, leaving === true, gone) : undefined)}
        >
            <div className="happy-cloud-chat__glide-inner">{children}</div>
        </div>
    );
}

/** One entry of the transcript: a message, or the line under it saying what went wrong. */
type Entry =
    | {
          readonly key: string;
          readonly kind: "message";
          readonly message: CloudOnboardingChatMessage;
      }
    | {
          readonly key: "error";
          readonly kind: "error";
          readonly error: NonNullable<CloudOnboardingChatProps["error"]>;
      }
    | { readonly key: "trouble"; readonly kind: "trouble"; readonly trouble: "network" | "server" };

/** An entry that went, closing where it stood: after `after`, or first. */
interface Leaving {
    readonly entry: Entry;
    readonly after: string | null;
}

const keysOf = (entries: readonly Entry[]): string => entries.map((entry) => entry.key).join("\n");

/**
 * C-405 CloudOnboardingChat — Happy Cloud's onboarding chat, full window on
 * the onboarding sky: the agent's messages on the left, the person's on the
 * right, and under them, in the dock, exactly what the chat asks for: the
 * answer field, the options, Complete, or three dots while the agent writes.
 *
 * Nothing jumps. Every message, hint and the dock is a box whose height only
 * ever glides, and all glide on one curve: a message that comes opens its
 * room, one that goes closes it, and the dock glides to the height of what it
 * holds, so whatever stands above or below moves in one glide or not at all.
 *
 * Where it sits: the transcript and the dock are one column. While it is short
 * it hangs from a baseline lifted off the window's foot by half of whatever
 * the window has over 640px, so on a large window it sits near the middle and
 * on a small one at the foot; new messages push the older ones up. Once it
 * reaches the top, the dock comes down towards the foot as it grows, and the
 * messages stay where they are; once it fills the window it scrolls, anchored
 * to its end.
 */
export function CloudOnboardingChat(props: CloudOnboardingChatProps) {
    const { messages, input } = props;
    const loaded = props.loaded ?? true;
    // Whether the chat had been read as it came on screen: if not, what the
    // first read shows opens as one glide.
    const [loadedAtMount] = useState(loaded);
    // What was there once the chat was first read; anything later arrives.
    const [present, setPresent] = useState<ReadonlySet<string> | null>(() =>
        loaded ? new Set(messages.map((message) => message.id)) : null,
    );
    if (present === null && loaded) setPresent(new Set(messages.map((message) => message.id)));
    const entries: Entry[] = [
        ...(loaded
            ? messages.map((message): Entry => ({ key: message.id, kind: "message", message }))
            : []),
        ...(props.error
            ? [{ key: "error" as const, kind: "error" as const, error: props.error }]
            : []),
        ...(props.trouble && !props.error
            ? [{ key: "trouble" as const, kind: "trouble" as const, trouble: props.trouble }]
            : []),
    ];
    // Entries that went stay, closing, until their room is gone.
    const [last, setLast] = useState<readonly Entry[]>(entries);
    const [leaving, setLeaving] = useState<readonly Leaving[]>([]);
    if (keysOf(last) !== keysOf(entries)) {
        const now = new Set(entries.map((entry) => entry.key));
        const gone = last.flatMap((entry, index): Leaving[] =>
            now.has(entry.key) ? [] : [{ entry, after: last[index - 1]?.key ?? null }],
        );
        setLast(entries);
        setLeaving([
            ...leaving.filter(
                ({ entry }) => !now.has(entry.key) && !gone.some((g) => g.entry.key === entry.key),
            ),
            ...gone,
        ]);
    }
    const shown: { readonly entry: Entry; readonly leaving: boolean }[] = entries.map((entry) => ({
        entry,
        leaving: false,
    }));
    for (const went of leaving) {
        if (shown.some(({ entry }) => entry.key === went.entry.key)) continue;
        const at =
            went.after === null ? -1 : shown.findIndex(({ entry }) => entry.key === went.after);
        shown.splice(at + 1, 0, { entry: went.entry, leaving: true });
    }
    const goneAt = (key: string) => () =>
        setLeaving((current) => current.filter(({ entry }) => entry.key !== key));
    const arriving = (id: string) => present !== null && !present.has(id);

    // The one thing the person can do now, in the dock's one slot: what the
    // agent asks, or that it is writing. Only the slot's contents change.
    const slot: "typing" | "text" | "options" | "complete" | "none" = props.complete
        ? "complete"
        : input.kind !== "none"
          ? input.kind
          : props.working
            ? "typing"
            : "none";
    const lines =
        input.kind === "text"
            ? Math.min(FIELD_LINES_MAX, Math.max(1, input.value.split("\n").length))
            : 1;
    return (
        <div
            className="happy-cloud-chat"
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-onboarding-chat"
            data-testid="cloud-onboarding-chat"
        >
            <OnboardingSky appearance={props.appearance} />
            <WindowDragRegion />
            <div className="happy-cloud-chat__scroll" data-happy-desktop-ui="cloud-chat-scroll">
                {/* The scrollport is reversed, so once full it stays at its end. */}
                <div className="happy-cloud-chat__stage">
                    <div
                        className="happy-cloud-chat__column"
                        role="log"
                        aria-label="Onboarding chat"
                    >
                        {shown.map(({ entry, leaving: going }) => {
                            const from =
                                entry.kind === "message"
                                    ? arriving(entry.message.id) || !loadedAtMount
                                        ? "closed"
                                        : "open"
                                    : "closed";
                            const common = {
                                "data-entry": entry.key,
                                from,
                                leaving: going,
                                gone: goneAt(entry.key),
                            } as const;
                            if (entry.kind === "error")
                                return (
                                    <Glide
                                        className="happy-cloud-chat__entry"
                                        key={entry.key}
                                        {...common}
                                    >
                                        <div className="happy-cloud-chat__error" role="alert">
                                            <p>{entry.error.message}</p>
                                            {entry.error.retry ? (
                                                <Button
                                                    onClick={props.onRetry}
                                                    size="small"
                                                    variant="secondary"
                                                >
                                                    Try again
                                                </Button>
                                            ) : null}
                                        </div>
                                    </Glide>
                                );
                            if (entry.kind === "trouble")
                                return (
                                    <Glide
                                        className="happy-cloud-chat__entry"
                                        key={entry.key}
                                        {...common}
                                    >
                                        <p className="happy-cloud-chat__reconnecting" role="status">
                                            {entry.trouble === "network"
                                                ? "Reconnecting…"
                                                : "Happy Cloud is having trouble. Retrying…"}
                                        </p>
                                    </Glide>
                                );
                            const { message } = entry;
                            const typed = message.role === "agent" && arriving(message.id);
                            return (
                                <Glide
                                    className="happy-cloud-chat__entry"
                                    data-arriving={arriving(message.id) ? "" : undefined}
                                    data-role={message.role}
                                    data-sending={message.sending ? "" : undefined}
                                    key={entry.key}
                                    {...common}
                                >
                                    <div className="happy-cloud-chat__row">
                                        <div
                                            className="happy-cloud-chat__bubble"
                                            data-happy-desktop-ui="cloud-chat-bubble"
                                        >
                                            {message.role === "agent" ? (
                                                <AgentText
                                                    arriving={typed}
                                                    text={message.text}
                                                    {...(props.onLinkOpen
                                                        ? { onLinkOpen: props.onLinkOpen }
                                                        : {})}
                                                />
                                            ) : (
                                                <p>{message.text}</p>
                                            )}
                                        </div>
                                    </div>
                                </Glide>
                            );
                        })}
                    </div>
                    <Glide
                        className="happy-cloud-chat__dock"
                        data-happy-desktop-ui="cloud-chat-dock"
                        from="open"
                    >
                        <div className="happy-cloud-chat__slot" data-slot={slot} key={slot}>
                            {slot === "typing" ? (
                                <div
                                    aria-label="Happy is typing"
                                    className="happy-cloud-chat__typing"
                                    role="status"
                                >
                                    <span />
                                    <span />
                                    <span />
                                </div>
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
                                        multiline
                                        onSubmit={props.onTextSubmit}
                                        onValueChange={props.onTextChange}
                                        placeholder={input.placeholder ?? "Type your answer"}
                                        rows={lines}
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
                    </Glide>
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
