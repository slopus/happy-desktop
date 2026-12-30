import { t } from "happy-desktop-i18n";
import { createContext, useContext, useState, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import chiefOfStaffPicture from "./assets/animations/chief-of-staff.webp?inline";
import kirillFounder from "./assets/people/kirill-founder.jpg?inline";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import {
    CloudOnboardingChatAttachments,
    type CloudOnboardingChatAttachment,
    type CloudOnboardingChatYoutubePage,
} from "./CloudOnboardingChatAttachments";
import {
    CloudOnboardingChatChoices,
    type CloudOnboardingChatOption,
} from "./CloudOnboardingChatChoices";
import {
    CloudOnboardingChatStep,
    CloudOnboardingChatStepMemory,
    type CloudOnboardingChatStepProps,
} from "./CloudOnboardingChatStep";
import {
    CloudOnboardingChatThemes,
    type CloudOnboardingChatTheme,
    type CloudOnboardingChatThemeId,
} from "./CloudOnboardingChatThemes";
import { OnboardingSky } from "./OnboardingSky";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";
import type { ThemeCrossfadeFrom } from "./themeCrossfade";
import { WindowDragRegion } from "./TitleBar";
import { useWindowCaptionTrailing, windowCaptionCoverRef } from "./windowCaption";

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
    /** What an agent message shows under its words: pictures, recordings, links and files. */
    readonly attachments?: readonly CloudOnboardingChatAttachment[];
}

export type { CloudOnboardingChatOption };

/**
 * What the agent offers to tap, in the lane under its words: options, or the app's
 * looks to choose from; `none` offers nothing.
 */
export type CloudOnboardingChatInput =
    | { readonly kind: "none" }
    | {
          readonly kind: "options";
          readonly options: readonly CloudOnboardingChatOption[];
          /** One or more are ticked, then sent together with Continue. */
          readonly multiple?: true;
          /** The options ticked so far, of a `multiple` input. */
          readonly picked?: readonly string[];
      }
    | {
          readonly kind: "theme";
          readonly themes: readonly CloudOnboardingChatTheme[];
          /** The look the app shows now. */
          readonly shown: CloudOnboardingChatThemeId;
      };

/**
 * The text field, in the dock under what the agent offers to tap. It is
 * there only while the agent's question takes typed words: asked for alone,
 * or beside options. Once an answer is sent it goes, until text is offered
 * again.
 */
export interface CloudOnboardingChatComposer {
    readonly value: string;
    /** What the agent asks to be typed; without it the field says what may be typed. */
    readonly placeholder?: string;
}

/**
 * Who the agent's messages are from, as the server assigned them: `founder`,
 * Kirill's portrait; `happy`, Happy's otter, as on the phones.
 */
export type CloudOnboardingChatAvatar = "founder" | "happy";

export interface CloudOnboardingChatProps {
    readonly appearance: ThemeMode;
    /**
     * The face beside the agent's messages; none without it, once the chat
     * has been read. Until then it is Happy's, so the first dots have a face.
     */
    readonly avatar?: CloudOnboardingChatAvatar;
    /**
     * The chat has been read once. Until then nothing is drawn in the
     * transcript; what it then shows was already there, and is not typed out.
     * Absent, it has been.
     */
    readonly loaded?: boolean;
    readonly messages: readonly CloudOnboardingChatMessage[];
    /** The agent is writing: three dots, in the row its message then takes. */
    readonly working: boolean;
    readonly input: CloudOnboardingChatInput;
    /** The text field, while the chat takes text; its place is kept without it. */
    readonly composer?: CloudOnboardingChatComposer;
    /**
     * The chat can be completed: Complete stands in the lane under the
     * agent's last words. `busy` once it was tapped: it spins in its place,
     * and the chat stands as it is until what it opens is ready under it.
     */
    readonly complete?: { readonly busy?: boolean };
    /** What went wrong, inline; `retry` offers Try again. */
    readonly error?: { readonly message: string; readonly retry?: boolean };
    /**
     * Tries keep failing and go on by themselves: a quiet line says whether
     * the network is not answering or Happy Cloud answers with an error.
     */
    readonly trouble?: "network" | "server";
    /** The window's top-right corner, for the ⋯ menu; a host with a corner of its own gives none. */
    readonly menu?: ReactNode;
    /** Back to the account's servers, where there are others. */
    readonly back?: { onSelect(): void };
    onTextChange(value: string): void;
    onTextSubmit(): void;
    onOptionPick(id: string): void;
    /** Ticks an option of a `multiple` input, or takes its tick off. */
    onOptionToggle?(id: string): void;
    /** Sends the ticked options of a `multiple` input. */
    onOptionsSubmit?(): void;
    /**
     * The theme picker's choice moved: the app is shown in that look, which
     * spreads from `from`, the tile chosen.
     */
    onThemeChoose?(id: CloudOnboardingChatThemeId, from: ThemeCrossfadeFrom): void;
    /** The chosen look is kept: the person's answer. */
    onThemePick?(id: CloudOnboardingChatThemeId): void;
    onComplete(): void;
    /** Try again, where `error.retry` offers it. */
    onRetry?(): void;
    /**
     * Opens a link from an agent message, in its words or attached to it.
     * Absent, links open in a new window.
     */
    onLinkOpen?(url: string): void;
    /** Saves a picture or recording opened full size. */
    onMediaDownload?(url: string, name: string): Promise<void>;
    /** A recording of an agent message was played. */
    onVideoPlay?(): void;
    /** The shell's page for YouTube's player, for a `file:` window (`CloudOnboardingChatAttachments`). */
    youtubePage?: CloudOnboardingChatYoutubePage;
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
/** How long one word takes to come in (`.happy-cloud-chat__word` in the CSS). */
const TYPE_WORD_MS = 220;

/** How long a message takes to be typed out, to its last word in. */
function typingLasts(text: string): number {
    const words = text.split(/\s+/u).filter((word) => word !== "").length;
    if (words === 0) return 0;
    return TYPE_AFTER + (TYPE_LONGEST * (words - 1)) / (words - 1 + TYPE_HALF) + TYPE_WORD_MS;
}

/** Until when the agent's arriving words are still being typed out, by chat. */
const typedUntil = new WeakMap<Element, number>();

/** An arriving message of the agent's is being typed out from now. */
function typingStart(chat: Element, text: string): void {
    const until = performance.now() + typingLasts(text);
    if (until > (typedUntil.get(chat) ?? 0)) typedUntil.set(chat, until);
}

/**
 * What the agent offers under its words (options, a step's card, the theme
 * picker, Complete, the text field) comes once those words are typed out: as
 * it is first drawn, its coming waits for what is left of them. Its room is
 * there from the start, so nothing moves when it comes.
 */
function typingAfter(node: HTMLElement | null): void {
    if (!node || node.style.getPropertyValue("--happy-cloud-chat-after") !== "") return;
    const chat = node.closest(".happy-cloud-chat");
    const left = chat ? (typedUntil.get(chat) ?? 0) - performance.now() : 0;
    node.style.setProperty(
        "--happy-cloud-chat-after",
        `${String(Math.max(0, Math.round(left)))}ms`,
    );
}

/**
 * Settles once the card `node` stands in can be seen: it has faded in after
 * the words it came with, and the window is on screen. Rejects where the card
 * goes first (`signal`), so what waits for it never happens for a card that
 * is gone.
 */
export async function cloudOnboardingChatCardShown(
    node: HTMLElement,
    signal: AbortSignal,
): Promise<void> {
    // The slot's fade is timed as the slot itself comes, after what is in it.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const slot = node.closest(".happy-cloud-chat__card-slot");
    await Promise.allSettled((slot?.getAnimations() ?? []).map(({ finished }) => finished));
    signal.throwIfAborted();
    if (document.visibilityState !== "hidden") return;
    await new Promise<void>((resolve, reject) => {
        const seen = new AbortController();
        document.addEventListener(
            "visibilitychange",
            () => {
                if (document.visibilityState === "hidden") return;
                seen.abort();
                resolve();
            },
            { signal: AbortSignal.any([signal, seen.signal]) },
        );
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
}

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

const motionReduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * How long every change of height glides, and how: one curve for all, so
 * glides that start together add up to one (`--chat-open` in the CSS).
 */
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
        // A step card's rows band gliding by itself carries this box with it.
        if (
            !leaving &&
            outer.style.height !== "" &&
            !("gliding" in outer.dataset) &&
            [...inner.querySelectorAll(".happy-step-card__rows")].some((band) =>
                band.getAnimations().some((running) => running instanceof CSSTransition),
            )
        ) {
            outer.style.height = `${String(inner.getBoundingClientRect().height)}px`;
            return;
        }
        const target = leaving ? 0 : inner.getBoundingClientRect().height;
        const held = outer.style.height;
        if (held !== "" && Math.abs(parseFloat(held) - target) < 0.5) {
            // One that goes before it ever opened has no glide to wait for.
            if (leaving && !outer.getAnimations().some((running) => running.id === "glide"))
                gone?.();
            return;
        }
        const shown = outer.getBoundingClientRect().height;
        for (const running of outer.getAnimations()) if (running.id === "glide") running.cancel();
        outer.style.height = `${String(target)}px`;
        if (Math.abs(shown - target) < 0.5 || motionReduced()) {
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

/** What each box was last told to hold (`Glide`'s `holds`). */
const drawnSeen = new WeakMap<HTMLElement, string>();

/** A box whose height only ever glides; see `glideAttach`. */
function Glide(props: {
    readonly className: string;
    readonly from: "closed" | "open";
    readonly leaving?: boolean;
    readonly gone?: () => void;
    /** What the box holds: `drawn` is told once for each. */
    readonly holds?: string;
    /** Told as what the box holds is first drawn. */
    readonly drawn?: (outer: HTMLDivElement) => void;
    readonly children: ReactNode;
    readonly [data: `data-${string}`]: string | undefined;
}) {
    const { className, from, leaving, gone, holds = "", drawn, children, ...data } = props;
    return (
        <div
            className={`happy-cloud-chat__glide ${className}`}
            data-leaving={leaving ? "" : undefined}
            {...data}
            ref={(outer) => {
                if (!outer) return undefined;
                const detach = glideAttach(outer, from, leaving === true, gone);
                if (drawn && drawnSeen.get(outer) !== holds) {
                    drawnSeen.set(outer, holds);
                    drawn(outer);
                }
                return detach;
            }}
        >
            <div className="happy-cloud-chat__glide-inner">{children}</div>
        </div>
    );
}

/** How long the transcript's own scroll to what came takes, on the glides' curve. */
const SCROLL_MS = 420;

/** Where the glides' curve, cubic-bezier(0.2, 0, 0, 1), stands at `t` of its time. */
function scrollEase(t: number): number {
    if (t <= 0 || t >= 1) return Math.min(1, Math.max(0, t));
    // Its time grows with the curve's own parameter: halve until it is found.
    let low = 0;
    let high = 1;
    for (let turn = 0; turn < 24; turn += 1) {
        const at = (low + high) / 2;
        if (0.6 * (1 - at) ** 2 * at + at ** 3 < t) low = at;
        else high = at;
    }
    return 3 * (1 - low) * low ** 2 + low ** 3;
}

/** The transcript's scroll under way, and where it goes, by scrollport. */
const scrolling = new WeakMap<HTMLElement, { frame: number; readonly place: () => number }>();
/** Where a scroll was going as its window's server left the screen, by scrollport. */
const scrollLeft = new WeakMap<HTMLElement, () => number>();
/** Scrollports the person has scrolled since the transcript's own last glide. */
const personScrolled = new WeakSet<HTMLElement>();
/** Scrollports that are on screen: what is drawn in them from then on comes while they are watched. */
const scrollWatched = new WeakSet<HTMLElement>();

/** The window's own band over the transcript (`--chat-bar`), which it goes under. */
const REST_BAR = 40;
/** How far down what is left a batch of the agent's rests (`--chat-line`). */
const REST_LINE = 0.3;
/** The least over the top of what shows, and the room under its foot. */
const REST_HEAD = 12;
const REST_FOOT = 16;

/**
 * Where the transcript rests: the agent's last batch with its top on the line
 * 30% down, and on from there just as far as the foot of all that shows needs
 * to be in sight, but never so far that the turn's own top leaves it. The
 * person's answer and the dots after it stand in the room already under the
 * batch, so only their foot is minded.
 *
 * Every row is counted as tall as it will be once its glide is done, so a
 * scroll knows from its first frame where it ends. `foot` minds only the
 * foot: something grew, and no new batch came.
 */
function transcriptRest(scroll: HTMLElement, foot?: "foot"): number {
    const stage = scroll.firstElementChild as HTMLElement | null;
    if (!stage) return 0;
    let end = parseFloat(getComputedStyle(stage).paddingTop);
    let batch: number | undefined;
    let turn: number | undefined;
    for (const box of stage.querySelectorAll<HTMLElement>(".happy-cloud-chat__glide")) {
        const inner = box.firstElementChild;
        if (!inner || "leaving" in box.dataset) continue;
        if ("opens" in box.dataset) {
            turn = end + parseFloat(getComputedStyle(inner).paddingTop);
            if (box.dataset.role === "agent" && box.dataset.kind !== "typing") batch = turn;
        }
        end += inner.getBoundingClientRect().height;
    }
    const height = scroll.clientHeight;
    const line = REST_BAR + Math.floor(REST_LINE * (height - REST_BAR));
    return Math.max(
        0,
        foot || batch === undefined ? 0 : batch - line,
        Math.min(end + REST_FOOT - height, turn === undefined ? 0 : turn - REST_BAR - REST_HEAD),
    );
}

/**
 * The room under the transcript: never less than what shows now, so nothing
 * that goes from under what shows pulls the transcript down. Raised as the
 * chat moves on its own; set to what shows where the person scrolls
 * (`floorKeep`).
 */
function floorRaise(scroll: HTMLElement, bottom: number): void {
    const stage = scroll.firstElementChild as HTMLElement | null;
    if (!stage) return;
    const floor = parseFloat(stage.style.getPropertyValue("--happy-cloud-chat-floor")) || 0;
    if (bottom > floor + 0.5)
        stage.style.setProperty("--happy-cloud-chat-floor", `${String(Math.ceil(bottom))}px`);
}

function floorKeep(scroll: HTMLElement): void {
    const stage = scroll.firstElementChild as HTMLElement | null;
    if (!stage) return;
    const bottom = Math.ceil(scroll.scrollTop + scroll.clientHeight);
    stage.style.setProperty("--happy-cloud-chat-floor", `${String(bottom)}px`);
}

function scrollStop(scroll: HTMLElement): void {
    const running = scrolling.get(scroll);
    if (!running) return;
    cancelAnimationFrame(running.frame);
    scrolling.delete(scroll);
    delete scroll.dataset.scrollFrom;
    delete scroll.dataset.scrollTo;
}

/**
 * Scrolls the transcript on to where `place` says, in one glide: only ever
 * on, never back, and with room added beneath where the transcript is too
 * short to go there. `place` is asked every frame, so a box above that is
 * still opening carries the target with it and nothing steps, even where
 * every box is still closed as it starts.
 */
function scrollOn(scroll: HTMLElement, place: () => number, instant: boolean): void {
    scrollStop(scroll);
    personScrolled.delete(scroll);
    const from = scroll.scrollTop;
    // Only ever further on, within one glide too: a lane closing as the
    // person answers would otherwise draw the end back up.
    let reach = from;
    const target = (): number => {
        reach = Math.max(reach, place());
        floorRaise(scroll, reach + scroll.clientHeight);
        return reach;
    };
    if (instant || motionReduced()) {
        if (place() > from + 0.5) scroll.scrollTop = target();
        return;
    }
    const start = performance.now();
    const running = { frame: 0, place };
    const step = (now: number): void => {
        const t = Math.min(1, Math.max(0, (now - start) / SCROLL_MS));
        const to = target();
        scroll.dataset.scrollFrom = String(from);
        scroll.dataset.scrollTo = String(to);
        scroll.scrollTop = from + (to - from) * scrollEase(t);
        if (t < 1) running.frame = requestAnimationFrame(step);
        else scrollStop(scroll);
    };
    running.frame = requestAnimationFrame(step);
    scrolling.set(scroll, running);
}

/**
 * Holds the transcript where `place` says while its rows open, so a transcript
 * read whole opens around the active step, which stands at rest from the first
 * frame: the rows above it only ever open upwards. The person's own scroll
 * ends it, as it does `scrollOn`.
 */
function scrollHold(scroll: HTMLElement, place: () => number): void {
    scrollStop(scroll);
    personScrolled.delete(scroll);
    const start = performance.now();
    let reach = scroll.scrollTop;
    const running = { frame: 0, place };
    const step = (now: number): void => {
        reach = Math.max(reach, place());
        floorRaise(scroll, reach + scroll.clientHeight);
        scroll.scrollTop = reach;
        const opening =
            now - start < GLIDE_MS ||
            scroll.getAnimations({ subtree: true }).some((glide) => glide.id === "glide");
        if (opening) running.frame = requestAnimationFrame(step);
        else scrollStop(scroll);
    };
    running.frame = requestAnimationFrame(step);
    scrolling.set(scroll, running);
}

/** The keys that scroll what has the focus. */
const SCROLL_KEYS = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "]);

/**
 * The transcript's scrollport: the person's own scroll cuts the transcript's
 * short, and every extent it shows is kept as room beneath. A server that
 * leaves the screen while its chat scrolls comes back with it where it was going.
 */
function scrollAttach(scroll: HTMLElement | null): (() => void) | undefined {
    if (!scroll) return undefined;
    scrollWatched.add(scroll);
    const stop = () => {
        scrollStop(scroll);
        personScrolled.add(scroll);
    };
    // A press on the bar is the scrollport's own; one on what it shows is not a scroll.
    const pressed = (event: PointerEvent) => {
        if (event.target === scroll) stop();
    };
    const keyed = (event: KeyboardEvent) => {
        const typing = event.target instanceof Element && event.target.closest("textarea, input");
        if (!typing && SCROLL_KEYS.has(event.key)) stop();
    };
    // The room only grows while the chat moves on its own, so nothing that
    // goes pulls the transcript back; where the person scrolls, it is what
    // shows and no more, so there is no empty room to scroll into.
    const kept = () =>
        personScrolled.has(scroll)
            ? floorKeep(scroll)
            : floorRaise(scroll, scroll.scrollTop + scroll.clientHeight);
    scroll.addEventListener("wheel", stop, { passive: true });
    scroll.addEventListener("touchstart", stop, { passive: true });
    scroll.addEventListener("pointerdown", pressed);
    scroll.addEventListener("keydown", keyed);
    scroll.addEventListener("scroll", kept, { passive: true });
    const left = scrollLeft.get(scroll);
    scrollLeft.delete(scroll);
    if (left && !scrolling.has(scroll)) scrollOn(scroll, left, true);
    // Whatever grows under the last batch (a card's rows, the field's lines, a
    // problem's line) or the window keeps the foot in sight, unless the person
    // has scrolled: the next batch takes over from them.
    const grown = new ResizeObserver(() => {
        if (scrolling.has(scroll) || personScrolled.has(scroll)) return;
        const rest = () => transcriptRest(scroll, "foot");
        if (rest() > scroll.scrollTop + 0.5) scrollOn(scroll, rest, false);
    });
    grown.observe(scroll);
    for (const box of scroll.querySelectorAll(".happy-cloud-chat__stage > *")) grown.observe(box);
    return () => {
        const going = scrolling.get(scroll);
        if (going) scrollLeft.set(scroll, going.place);
        scrollStop(scroll);
        scroll.removeEventListener("wheel", stop);
        scroll.removeEventListener("touchstart", stop);
        grown.disconnect();
        scroll.removeEventListener("pointerdown", pressed);
        scroll.removeEventListener("keydown", keyed);
        scroll.removeEventListener("scroll", kept);
    };
}

/**
 * One entry of the transcript: a bubble, the card of the step a message asked
 * for, the dots while the agent writes, or the line under them saying what
 * went wrong.
 */
type Entry =
    | {
          readonly key: string;
          readonly kind: "message";
          readonly role: "agent" | "user";
          readonly message: CloudOnboardingChatMessage;
      }
    | {
          readonly key: string;
          readonly kind: "attachments";
          readonly role: "agent";
          /** The message they belong to. */
          readonly of: string;
          readonly attachments: readonly CloudOnboardingChatAttachment[];
      }
    | {
          readonly key: string;
          readonly kind: "step";
          readonly role: "agent";
          /** The message that asked for it. */
          readonly of: string;
          readonly step: CloudOnboardingChatStepProps;
      }
    | {
          readonly key: string;
          readonly kind: "typing";
          readonly role: "agent";
      }
    | {
          readonly key: string;
          readonly kind: "error";
          readonly role?: undefined;
          readonly error: NonNullable<CloudOnboardingChatProps["error"]>;
      }
    | {
          readonly key: string;
          readonly kind: "trouble";
          readonly role?: undefined;
          readonly trouble: "network" | "server";
      };

/** An entry that went, closing where it stood: after `after`, or first. */
interface Leaving {
    readonly entry: Entry;
    readonly after: string | null;
}

const keysOf = (entries: readonly Entry[]): string =>
    entries.map((entry) => `${entry.kind} ${entry.key}`).join("\n");

/** The agent's face, beside the first row of its turn; `comes` as the row does while it is watched. */
function AgentFace(props: { readonly avatar: CloudOnboardingChatAvatar; readonly comes: boolean }) {
    return (
        <span
            aria-hidden
            className="happy-cloud-chat__face"
            data-avatar={props.avatar}
            data-comes={props.comes ? "" : undefined}
        >
            {props.avatar === "founder" ? (
                <Avatar imageUrl={kirillFounder} initials="K" size="sm" />
            ) : (
                <Avatar imageUrl={chiefOfStaffPicture} initials="H" size="sm" />
            )}
        </span>
    );
}

/**
 * C-405 CloudOnboardingChat — Happy Cloud's onboarding chat, full window on
 * the onboarding sky: the agent's messages on the left, the person's on the
 * right, a setup step's card under the message that asked for it, and under
 * them the dock.
 *
 * While the agent writes, three dots stand in a row of their own at the end
 * of the transcript, and the message takes that row: its bubble grows out of
 * theirs, the face beside it staying where it is. Under the agent's last
 * words, on its own edge, the lane holds what it offers: options to tap, the
 * theme picker or Complete (and, once tapped, what is being opened); with a
 * step's card waiting in the transcript, nothing. The text field follows
 * across the column, only while the agent's question takes typed words.
 *
 * Nothing jumps. Every message, card, hint and the dock is a box whose height
 * only ever glides, and all glide on one curve: a message that comes opens
 * its room, one that goes closes it, and the dock glides to the height of
 * what it holds, so whatever stands above or below moves in one glide or not
 * at all. A step's card is one height in every state of its step.
 *
 * Every batch of the agent's rests with its top 30% down the window, or
 * further up where its foot needs it (`transcriptRest`).
 */
export function CloudOnboardingChat(props: CloudOnboardingChatProps) {
    const { messages, input, composer } = props;
    const loaded = props.loaded ?? true;
    const avatar = props.avatar ?? (loaded ? undefined : "happy");
    const captionTrailing = useWindowCaptionTrailing();
    // Whether the chat had been read as it came on screen: if not, what the
    // first read shows opens as one glide.
    const [loadedAtMount] = useState(loaded);
    // What was there once the chat was first read; anything later arrives.
    const [present, setPresent] = useState<ReadonlySet<string> | null>(() =>
        loaded ? new Set(messages.map((message) => message.id)) : null,
    );
    if (present === null && loaded) setPresent(new Set(messages.map((message) => message.id)));
    // The rows that took the dots' place, by what is in them: each keeps the
    // dots' own box, so the message grows out of them where they stood.
    const [taken, setTaken] = useState<ReadonlyMap<string, string>>(new Map());
    const typingKey = `typing:${String(taken.size)}`;
    const said: Entry[] =
        // A message and the card of the step it asks for are rows of one run.
        loaded
            ? messages.flatMap((message): Entry[] => [
                  ...(message.text !== "" ||
                  message.role !== "agent" ||
                  (!message.step && !message.attachments?.length)
                      ? [
                            {
                                key: message.id,
                                kind: "message" as const,
                                role: message.role,
                                message,
                            },
                        ]
                      : []),
                  ...(message.attachments?.length && message.role === "agent"
                      ? [
                            {
                                key: `${message.id}:attachments`,
                                kind: "attachments" as const,
                                role: "agent" as const,
                                of: message.id,
                                attachments: message.attachments,
                            },
                        ]
                      : []),
                  ...(message.step && message.role === "agent"
                      ? [
                            {
                                key: `${message.id}:step`,
                                kind: "step" as const,
                                role: "agent" as const,
                                of: message.id,
                                step: message.step,
                            },
                        ]
                      : []),
              ])
            : [];
    // A hint belongs under what it was said under: one that comes back under
    // a later message is a new line there, while the old one closes in place.
    const under = said.at(-1)?.key ?? "";
    // Dots only while nothing waits for the person.
    const typing = props.working && !props.complete && input.kind === "none";
    const entries: Entry[] = [
        ...said.map((entry) => ({ ...entry, key: taken.get(entry.key) ?? entry.key })),
        ...(typing ? [{ key: typingKey, kind: "typing" as const, role: "agent" as const }] : []),
        ...(props.error
            ? [{ key: `error:${under}`, kind: "error" as const, error: props.error }]
            : []),
        ...(props.trouble && !props.error
            ? [{ key: `trouble:${under}`, kind: "trouble" as const, trouble: props.trouble }]
            : []),
    ];
    // Entries that went stay, closing, until their room is gone.
    const [last, setLast] = useState<readonly Entry[]>(entries);
    const [leaving, setLeaving] = useState<readonly Leaving[]>([]);
    const batches = (rows: readonly Entry[]): ReadonlySet<string> =>
        new Set(
            rows.flatMap((entry, index) => {
                const before = rows[index - 1];
                return entry.role === "agent" &&
                    (before?.role !== "agent" ||
                        (before.kind === "step" &&
                            (entry.kind === "message" || entry.kind === "typing")))
                    ? [entry.key]
                    : [];
            }),
        );
    // Where each batch of the agent's rows starts: the first after the person's, the
    // first of all, or the agent's words after a step's card, which come once it is done.
    const heads = batches(entries);
    // Only the agent's first words so far: a chat just started, as its first read shows it.
    const begun = heads.size === 1 && entries.every((entry) => entry.role !== "user");
    const dots = last.find((entry) => entry.kind === "typing" && entry.key === typingKey);
    const fresh = said.find(
        (entry) =>
            entry.role === "agent" &&
            !taken.has(entry.key) &&
            !last.some((was) => was.key === entry.key),
    );
    // A transcript read whole opens around the dots; only a message that comes takes their place.
    if (dots && fresh && (present !== null || begun))
        setTaken(new Map(taken).set(fresh.key, typingKey));
    else if (keysOf(last) !== keysOf(entries)) {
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
    const takenKeys = new Set(taken.values());
    const goneAt = (key: string) => () =>
        setLeaving((current) => current.filter(({ entry }) => entry.key !== key));
    const arriving = (id: string) => present !== null && !present.has(id);
    /**
     * What a row holds, as it is first drawn. A new batch of the agent's comes
     * to rest on the line; more of the same batch, the person's answer and the
     * dots only keep their foot in sight. A chat returned to stands at rest
     * from the start, whether it opened with its transcript or reads it later.
     */
    const drawn =
        (entry: Entry, came: boolean) =>
        (outer: HTMLDivElement): void => {
            const scroll = outer.closest<HTMLElement>(".happy-cloud-chat__scroll");
            if (!scroll) return;
            const chat = scroll.closest(".happy-cloud-chat");
            if (came && chat && entry.kind === "message" && entry.role === "agent")
                typingStart(chat, entry.message.text);
            const rest = () => transcriptRest(scroll);
            const watched = scrollWatched.has(scroll);
            if (watched && (came || entry.kind === "typing" || begun)) {
                const batch = entry.kind !== "typing" && heads.has(entry.key);
                // The person's own scroll holds until the next batch, or their own answer.
                if (personScrolled.has(scroll) && !batch && entry.role !== "user") return;
                scrollOn(scroll, rest, false);
            } else if (entry === entries.at(-1)) {
                if (loadedAtMount) scrollOn(scroll, rest, true);
                else if (watched) scrollHold(scroll, rest);
            }
        };

    // What the lane holds: what the agent offers now.
    const slot: "options" | "theme" | "complete" | "none" = props.complete
        ? "complete"
        : input.kind;
    const latest = said.at(-1);
    // An open step's card is the last thing in the transcript: typing is the other way on.
    const stepOpen =
        latest?.kind === "step" &&
        !latest.step.result &&
        !latest.step.superseded &&
        (latest.step.view !== undefined || latest.step.live !== undefined);
    const words = t().onboarding.chat;
    const placeholder =
        composer?.placeholder ??
        (slot === "options"
            ? words.placeholderOptions
            : slot === "theme"
              ? words.placeholderTheme
              : stepOpen
                ? words.placeholderStep
                : slot === "complete"
                  ? words.placeholderComplete
                  : words.placeholder);
    const lines = Math.min(
        FIELD_LINES_MAX,
        Math.max(1, (composer?.value ?? "").split("\n").length),
    );
    const submit = () => {
        if (composer) props.onTextSubmit();
    };
    return (
        <CloudOnboardingChatStepMemory>
            <div
                className="happy-cloud-chat"
                data-appearance={props.appearance}
                data-avatar={avatar}
                data-backdrop="sky"
                data-happy-desktop-ui="cloud-onboarding-chat"
                data-testid="cloud-onboarding-chat"
                ref={windowCaptionCoverRef}
            >
                <OnboardingSky appearance={props.appearance} />
                <WindowDragRegion />
                {props.menu ? (
                    <div
                        className="happy-cloud-chat__menu"
                        data-caption={captionTrailing ? "trailing" : undefined}
                    >
                        {props.menu}
                    </div>
                ) : null}
                <div
                    className="happy-cloud-chat__scroll"
                    data-happy-desktop-ui="cloud-chat-scroll"
                    ref={scrollAttach}
                >
                    <div className="happy-cloud-chat__stage">
                        <div
                            className="happy-cloud-chat__column"
                            role="log"
                            aria-label={words.label}
                        >
                            {shown.map(({ entry, leaving: going }, index) => {
                                const from =
                                    entry.kind === "message"
                                        ? arriving(entry.message.id) || !loadedAtMount
                                            ? "closed"
                                            : "open"
                                        : entry.kind === "step" || entry.kind === "attachments"
                                          ? arriving(entry.of) || !loadedAtMount
                                              ? "closed"
                                              : "open"
                                          : "closed";
                                const common = {
                                    "data-entry": entry.key,
                                    from,
                                    leaving: going,
                                    gone: goneAt(entry.key),
                                    holds: `${entry.kind} ${entry.key}`,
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
                                                        {t().common.action.tryAgain}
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
                                            <p
                                                className="happy-cloud-chat__reconnecting"
                                                role="status"
                                            >
                                                {entry.trouble === "network"
                                                    ? words.reconnecting
                                                    : words.trouble}
                                            </p>
                                        </Glide>
                                    );
                                // A run is one sender's rows in a row: they stand close,
                                // their inner corners joined, the agent's face by its first.
                                // What goes keeps out of it: nothing beside it changes.
                                const at = entries.indexOf(entry);
                                const next = entries[at + 1];
                                const opens = going
                                    ? shown[index - 1]?.entry.role !== entry.role
                                    : heads.has(entry.key) ||
                                      (entry.role === "user" && entries[at - 1]?.role !== "user");
                                const closes = going
                                    ? shown[index + 1]?.entry.role !== entry.role
                                    : next?.role !== entry.role || heads.has(next.key);
                                const came =
                                    entry.kind !== "typing" &&
                                    arriving(
                                        entry.kind === "message" ? entry.message.id : entry.of,
                                    );
                                const grown = entry.kind !== "typing" && takenKeys.has(entry.key);
                                return (
                                    <Glide
                                        className="happy-cloud-chat__entry"
                                        drawn={going ? undefined : drawn(entry, came)}
                                        data-arriving={came ? "" : undefined}
                                        data-closes={closes ? "" : undefined}
                                        data-grown={grown ? "" : undefined}
                                        data-kind={entry.kind}
                                        data-opens={opens ? "" : undefined}
                                        data-role={entry.role}
                                        data-sending={
                                            entry.kind === "message" && entry.message.sending
                                                ? ""
                                                : undefined
                                        }
                                        key={entry.key}
                                        {...common}
                                    >
                                        <div className="happy-cloud-chat__row">
                                            {entry.role === "agent" && avatar ? (
                                                opens ? (
                                                    <AgentFace
                                                        avatar={avatar}
                                                        comes={
                                                            came ||
                                                            (entry.kind === "typing" && loaded)
                                                        }
                                                    />
                                                ) : (
                                                    <span
                                                        aria-hidden
                                                        className="happy-cloud-chat__face"
                                                    />
                                                )
                                            ) : null}
                                            {entry.kind === "typing" ? (
                                                <div
                                                    aria-label={words.typing}
                                                    className="happy-cloud-chat__bubble happy-cloud-chat__typing"
                                                    role="status"
                                                >
                                                    <span />
                                                    <span />
                                                    <span />
                                                </div>
                                            ) : entry.kind === "attachments" ? (
                                                <div
                                                    className="happy-cloud-chat__card-slot"
                                                    ref={came ? typingAfter : undefined}
                                                >
                                                    <CloudOnboardingChatAttachments
                                                        attachments={entry.attachments}
                                                        {...(props.onLinkOpen
                                                            ? { onLinkOpen: props.onLinkOpen }
                                                            : {})}
                                                        {...(props.youtubePage
                                                            ? { youtubePage: props.youtubePage }
                                                            : {})}
                                                        {...(props.onMediaDownload
                                                            ? {
                                                                  onMediaDownload:
                                                                      props.onMediaDownload,
                                                              }
                                                            : {})}
                                                        {...(props.onVideoPlay
                                                            ? { onVideoPlay: props.onVideoPlay }
                                                            : {})}
                                                    />
                                                </div>
                                            ) : entry.kind === "step" ? (
                                                <div
                                                    className="happy-cloud-chat__card-slot"
                                                    ref={came ? typingAfter : undefined}
                                                >
                                                    <CloudOnboardingChatStep {...entry.step} />
                                                </div>
                                            ) : (
                                                <div
                                                    className="happy-cloud-chat__bubble"
                                                    data-happy-desktop-ui="cloud-chat-bubble"
                                                >
                                                    {entry.role === "agent" ? (
                                                        <AgentText
                                                            arriving={came}
                                                            text={entry.message.text}
                                                            {...(props.onLinkOpen
                                                                ? { onLinkOpen: props.onLinkOpen }
                                                                : {})}
                                                        />
                                                    ) : (
                                                        <p>{entry.message.text}</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </Glide>
                                );
                            })}
                        </div>
                        {/* What the agent offers now, inline under what it said:
                        options, the theme picker, Complete. It lines up with the
                        agent's bubbles. */}
                        <Glide
                            className="happy-cloud-chat__lane"
                            data-happy-desktop-ui="cloud-chat-lane-room"
                            data-slot={slot}
                            from="open"
                        >
                            {slot === "none" ? null : (
                                <div
                                    className="happy-cloud-chat__slot"
                                    data-happy-desktop-ui="cloud-chat-lane"
                                    data-slot={slot}
                                    // What the agent offers under new words is new: it comes
                                    // again, once they are typed out.
                                    key={`${slot}:${under}`}
                                    ref={typingAfter}
                                >
                                    {avatar ? (
                                        <span aria-hidden className="happy-cloud-chat__face" />
                                    ) : null}
                                    {input.kind === "options" && slot === "options" ? (
                                        <CloudOnboardingChatChoices
                                            multiple={input.multiple === true}
                                            onPick={props.onOptionPick}
                                            onSubmit={() => props.onOptionsSubmit?.()}
                                            onToggle={(id) => props.onOptionToggle?.(id)}
                                            options={input.options}
                                            picked={input.picked ?? []}
                                        />
                                    ) : null}
                                    {input.kind === "theme" && slot === "theme" ? (
                                        <CloudOnboardingChatThemes
                                            onChoose={(id, from) => props.onThemeChoose?.(id, from)}
                                            onPick={(id) => props.onThemePick?.(id)}
                                            shown={input.shown}
                                            themes={input.themes}
                                        />
                                    ) : null}
                                    {props.complete && slot === "complete" ? (
                                        <Button
                                            autoFocus
                                            className="happy-cloud-chat__complete happy-cloud-chat__primary"
                                            loading={props.complete.busy}
                                            onClick={props.onComplete}
                                            size="large"
                                            variant="primary"
                                            width={240}
                                        >
                                            {words.complete}
                                        </Button>
                                    ) : null}
                                </div>
                            )}
                        </Glide>
                        <Glide
                            className="happy-cloud-chat__dock"
                            data-happy-desktop-ui="cloud-chat-dock"
                            from="open"
                        >
                            {composer ? (
                                <form
                                    className="happy-cloud-chat__compose"
                                    ref={typingAfter}
                                    data-happy-desktop-ui="cloud-chat-compose"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        submit();
                                    }}
                                >
                                    <TextField
                                        aria-label={words.answerLabel}
                                        // The field comes when the agent asks for words: the caret is in it.
                                        autoFocus
                                        className="happy-cloud-chat__field"
                                        focusOnType
                                        fullWidth
                                        multiline
                                        onSubmit={submit}
                                        onValueChange={props.onTextChange}
                                        placeholder={placeholder}
                                        rows={lines}
                                        size="large"
                                        value={composer.value}
                                    />
                                    <Button
                                        aria-label={t().common.action.send}
                                        className="happy-cloud-chat__send"
                                        disabled={composer.value.trim() === ""}
                                        icon="arrow-up"
                                        iconOnly
                                        size="medium"
                                        type="submit"
                                        variant="secondary"
                                    />
                                </form>
                            ) : null}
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
                            {t().common.action.back}
                        </Button>
                    </div>
                ) : null}
            </div>
        </CloudOnboardingChatStepMemory>
    );
}
