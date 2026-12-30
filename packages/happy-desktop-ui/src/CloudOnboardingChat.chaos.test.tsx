import "./styles.css";
import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import {
    CloudOnboardingChat,
    type CloudOnboardingChatInput,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatProps,
} from "./CloudOnboardingChat";
import { createRenderer } from "./testing";
import { testDepthCount } from "./testing/testDepth";

/*
 * Nothing jumps. The enforcement of that design principle (DESIGN.md →
 * "Nothing jumps") for Happy Cloud's onboarding chat, run as a seeded chaos
 * test on a small and a large window.
 *
 * Every run drives the chat through what a real one goes through, in random
 * order and at random pace, often before the last change has settled: the
 * transcript loading after a restart, the agent typing and then speaking
 * (short, long Markdown, long enough to scroll), the text field, which is
 * there the whole time, growing to several lines and being sent, a long list of options being picked from, an
 * answer on its way being confirmed or let go, Complete, the reconnecting and
 * error lines coming and going, and the window being resized. Every box is
 * read on every frame, and the run fails on the first frame that breaks the
 * property:
 *
 *   - no box changes height in a frame unless a glide is carrying it, and a
 *     glide moves it by no more than its curve can in that frame's time: no
 *     box ever steps to its new height, at a glide's start, end or anywhere;
 *   - a message, hint or the dock already on screen moves only in a frame in
 *     which some box glided or the window was resized, and by no more than
 *     those changed: positions follow heights, so a step anywhere shows here;
 *   - a change made from rest moves each of them once, in one direction;
 *   - confirming an answer on its way moves nothing;
 *   - no two messages, hints or the lane overlap;
 *   - the transcript scrolls only by its own glide on to a new batch or
 *     answer, never back, and by no more in a frame than that glide can;
 *   - once Complete is tapped the chat holds still until it is taken away:
 *     the same Complete stands in the same place, spinning, and nothing
 *     comes in its place or under it (no "Opening…" line, no other page).
 *
 * Messages, the dots, hints, the lane and the dock, which stands inline under
 * them, are read where they stand in the transcript, so its own scroll is
 * judged on its own.
 */

const GLIDE_MS = 280;
/** The glide curve's steepest slope, as a multiple of its average: cubic-bezier(0.2, 0, 0, 1) is 4.05. */
const GLIDE_STEEPEST = 4.2;
/** The transcript's own scroll: 420ms on the glides' own curve. */
const SCROLL_MS = 420;
const SCROLL_STEEPEST = GLIDE_STEEPEST;

const random = (seed: number) => {
    let state = seed >>> 0 || 1;
    return () => {
        state = (Math.imul(state, 1103515245) + 12345) >>> 0;
        return state / 4294967296;
    };
};

const frame = () => new Promise<number>(requestAnimationFrame);

const SHORT = "Nice to meet *Acme Robotics*. What will your agents mostly work on?";
const LONG =
    "Great. I'd name your server **@acme-robotics**. It will live at [acme-robotics.happy.engineering](https://acme-robotics.happy.engineering) and you can:\n\n- invite your team\n- connect your computers\n- pick the AI your agents use\n\nAll of this can change later in Settings, and nothing is shared until you say so.";
const HUGE = Array.from(
    { length: 14 },
    (_, index) =>
        `Paragraph ${String(index + 1)}: here is what Happy will set up for you, with every detail written out so the message is far taller than any window it is read in.`,
).join("\n\n");
const OPTIONS = [
    "Code",
    "Research",
    "Design",
    "Support",
    "Operations",
    "Sales",
    "Writing",
    "Data and analytics",
    "Just me, really?! (solo)",
];
const ANSWERS = ["Acme Robotics", "We build robots\nthat build robots", "a\nb\nc\nd\ne\nf"];

type Model = Omit<
    CloudOnboardingChatProps,
    "appearance" | "onTextChange" | "onTextSubmit" | "onOptionPick" | "onComplete" | "onRetry"
>;

/** One box, as the frame showed it. */
interface Box {
    readonly key: string;
    /** Where its contents stand: the bubble or the line, clipped to its box while it glides. */
    readonly top: number;
    readonly bottom: number;
    /** Its gliding box's height, and the glide carrying it now, from and to. */
    readonly height: number;
    readonly glide?: { readonly from: number; readonly to: number; readonly time: number };
    /** Still coming in: its own entrance is not a move. */
    readonly entering: boolean;
    /**
     * What the dock's lane holds, or how many lines the text field has: new
     * when it changes, and faded in or grown under the person's hands, which
     * is not a move.
     */
    readonly content?: string;
}
interface Frame {
    readonly at: number;
    readonly boxes: ReadonlyMap<string, Box>;
    /** The window's height and width changed by this much since the frame before. */
    readonly resized: number;
    /** Which change was made just before this frame, if any. */
    readonly change?: string;
    /** The transcript's scroll, and its own glide under way, from and to. */
    readonly scroll: { readonly top: number; readonly from?: number; readonly to?: number };
}

/**
 * What of `content` shows: while its box is clipped for a glide, nothing above
 * the room it keeps at its top, nor under its foot, where a message grows out
 * of the dots downwards.
 */
const clip = (content: DOMRect, box: HTMLElement, gliding: boolean) => {
    if (!gliding) return { top: content.top, bottom: content.bottom };
    const room = parseFloat(getComputedStyle(box.firstElementChild!).paddingTop);
    const { top: head, bottom: foot } = box.getBoundingClientRect();
    const top = head + room;
    return {
        top: Math.max(content.top, top),
        bottom: Math.max(top, Math.min(content.bottom, foot)),
    };
};

const glideOf = (element: Element) => {
    const glide = element.getAnimations().find((animation) => animation.id === "glide");
    if (!glide || glide.playState !== "running") return undefined;
    const frames = (glide.effect as KeyframeEffect).getKeyframes();
    return {
        from: parseFloat(String(frames[0]!.height)),
        to: parseFloat(String(frames.at(-1)!.height)),
        time: Number(glide.currentTime),
    };
};

/** Where `edges` stand in the transcript, by its scroll. */
const inTranscript = (edges: { top: number; bottom: number }, scroll: number) => ({
    top: edges.top + scroll,
    bottom: edges.bottom + scroll,
});

/** Complete, whether it spins, and the words its lane shows besides. */
const completeRead = (chat: HTMLElement) => {
    const node = chat.querySelector<HTMLElement>(".happy-cloud-chat__complete");
    const lane = chat.querySelector<HTMLElement>('[data-happy-desktop-ui="cloud-chat-lane"]');
    return {
        node,
        busy: node?.dataset.loading !== undefined,
        // What the lane says besides Complete's own label: nothing may come in its place.
        words: (lane?.textContent ?? "").replace("Complete", "").trim(),
    };
};

const scrollOf = (chat: HTMLElement): Frame["scroll"] => {
    const scroll = chat.querySelector<HTMLElement>(".happy-cloud-chat__scroll")!;
    const { scrollFrom, scrollTo } = scroll.dataset;
    return {
        top: scroll.scrollTop,
        ...(scrollFrom !== undefined && scrollTo !== undefined
            ? { from: Number(scrollFrom), to: Number(scrollTo) }
            : {}),
    };
};

const read = (chat: HTMLElement): Map<string, Box> => {
    const boxes = new Map<string, Box>();
    const scroll = chat.querySelector<HTMLElement>(".happy-cloud-chat__scroll")!.scrollTop;
    for (const outer of chat.querySelectorAll<HTMLElement>(".happy-cloud-chat__entry")) {
        const key = outer.dataset.entry!;
        const content =
            outer.querySelector(".happy-cloud-chat__bubble, .happy-cloud-chat__card-slot") ??
            outer.querySelector(".happy-cloud-chat__error, .happy-cloud-chat__reconnecting")!;
        const glide = glideOf(outer);
        boxes.set(key, {
            key,
            ...inTranscript(
                clip(content.getBoundingClientRect(), outer, outer.dataset.gliding !== undefined),
                scroll,
            ),
            height: outer.getBoundingClientRect().height,
            ...(glide ? { glide } : {}),
            entering: content.getAnimations().length > 0,
        });
    }
    // The lane, inline under the agent's last message: what it holds fades in,
    // which is not a move; empty, its foot.
    const lane = chat.querySelector<HTMLElement>(".happy-cloud-chat__lane")!;
    const slot = lane.querySelector<HTMLElement>(".happy-cloud-chat__slot");
    const laneGlide = glideOf(lane);
    const laneFoot = lane.getBoundingClientRect().bottom;
    boxes.set("lane", {
        key: "lane",
        content: slot?.dataset.slot ?? "none",
        ...inTranscript(
            slot
                ? clip(slot.getBoundingClientRect(), lane, lane.dataset.gliding !== undefined)
                : { top: laneFoot, bottom: laneFoot },
            scroll,
        ),
        height: lane.getBoundingClientRect().height,
        ...(laneGlide ? { glide: laneGlide } : {}),
        entering: false,
    });
    // The dock: the text field while it is there, by its lines; its foot
    // otherwise. The field coming, going or growing is not a move.
    const dock = chat.querySelector<HTMLElement>('[data-happy-desktop-ui="cloud-chat-dock"]')!;
    const field = dock.querySelector<HTMLElement>('[data-happy-desktop-ui="cloud-chat-compose"]');
    const foot = dock.getBoundingClientRect().bottom;
    const glide = glideOf(dock);
    boxes.set("dock", {
        key: "dock",
        content: field ? `field ${String(field.querySelector("textarea")?.rows ?? 1)}` : "empty",
        ...inTranscript(
            field
                ? clip(field.getBoundingClientRect(), dock, dock.dataset.gliding !== undefined)
                : { top: foot, bottom: foot },
            scroll,
        ),
        height: dock.getBoundingClientRect().height,
        ...(glide ? { glide } : {}),
        entering: false,
    });
    return boxes;
};

const check = (frames: readonly Frame[]): string[] => {
    const problems: string[] = [];
    // A frame that took longer than a whole glide cannot show one: it is not
    // judged. A browser painting in software, as WebKit on a Linux box
    // without a GPU does, takes that long for a third of its frames; a run
    // where most frames could not be judged proves too little.
    let unseen = 0;
    for (let index = 1; index < frames.length; index += 1) {
        const before = frames[index - 1]!;
        const now = frames[index]!;
        const dt = Math.max(1, now.at - before.at);
        if (dt >= GLIDE_MS) {
            unseen += 1;
            continue;
        }
        let changed = 0;
        for (const box of now.boxes.values()) {
            const was = before.boxes.get(box.key);
            const step = Math.abs(box.height - (was?.height ?? 0));
            changed += step;
            if (step <= 0.5) continue;
            // A glide that ended this frame lands where it was going.
            const glide = box.glide ?? was?.glide;
            // The glide's own clock, where it ran across both frames: a frame's
            // stamp can lag what a busy compositor painted.
            const ran =
                box.glide && was?.glide && box.glide.to === was.glide.to
                    ? Math.max(dt, box.glide.time - was.glide.time)
                    : dt;
            if (!glide) {
                problems.push(
                    `${box.key} stepped ${step.toFixed(1)}px in height at frame ${String(index)} with nothing gliding it (${now.change ?? "no change"})`,
                );
                continue;
            }
            const most =
                Math.abs(glide.to - glide.from) * Math.min(1, (GLIDE_STEEPEST * ran) / GLIDE_MS) +
                1;
            if (step > most)
                problems.push(
                    `${box.key} glided ${step.toFixed(1)}px in ${ran.toFixed(0)}ms at frame ${String(index)}, more than its glide of ${glide.from.toFixed(1)}→${glide.to.toFixed(1)} can (${now.change ?? "no change"})`,
                );
        }
        for (const was of before.boxes.values()) if (!now.boxes.has(was.key)) changed += was.height;
        for (const box of now.boxes.values()) {
            const was = before.boxes.get(box.key);
            if (!was || box.entering || was.entering || box.content !== was.content) continue;
            // The answer field grows and shrinks under the person's hands as they type.
            if (box.key === "dock" && now.change === "type") continue;
            const move = Math.max(Math.abs(box.top - was.top), Math.abs(box.bottom - was.bottom));
            if (move <= 0.5) continue;
            if (move > changed + now.resized + 0.5)
                problems.push(
                    `${box.key} jumped ${move.toFixed(1)}px at frame ${String(index)}, while heights glided ${changed.toFixed(1)}px and the window changed ${now.resized.toFixed(1)}px (${now.change ?? "no change"})`,
                );
        }
        // The transcript's scroll moves only on, by its own glide, or as the
        // heights under it and the window let it.
        const scrolled = now.scroll.top - before.scroll.top;
        if (Math.abs(scrolled) > 0.5) {
            const glide = now.scroll.to !== undefined ? now.scroll : before.scroll;
            const most =
                glide.to !== undefined && glide.from !== undefined
                    ? Math.abs(glide.to - glide.from) *
                          Math.min(1, (SCROLL_STEEPEST * dt) / SCROLL_MS) +
                      changed +
                      1
                    : changed + now.resized + 0.5;
            if (Math.abs(scrolled) > most)
                problems.push(
                    `the transcript scrolled ${scrolled.toFixed(1)}px in ${dt.toFixed(0)}ms at frame ${String(index)}, more than ${most.toFixed(1)} (${now.change ?? "no change"})`,
                );
            if (glide.to !== undefined && scrolled < -0.5 && now.resized === 0)
                problems.push(
                    `the transcript scrolled back ${scrolled.toFixed(1)}px at frame ${String(index)}`,
                );
        }
        const shown = [...now.boxes.values()]
            .filter((box) => box.key !== "dock" && box.bottom - box.top > 1)
            .sort((a, b) => a.top - b.top);
        for (let at = 1; at < shown.length; at += 1)
            if (shown[at]!.top < shown[at - 1]!.bottom - 1) {
                const recent = frames
                    .slice(Math.max(0, index - 20), index + 1)
                    .flatMap((entry) => (entry.change ? [entry.change] : []));
                problems.push(
                    `${shown[at - 1]!.key} and ${shown[at]!.key} overlap by ${(shown[at - 1]!.bottom - shown[at]!.top).toFixed(1)}px at frame ${String(index)} (after ${recent.join(", ")})`,
                );
                break;
            }
    }
    if (unseen > frames.length / 2)
        problems.push(
            `${String(unseen)} of ${String(frames.length)} frames took longer than a glide`,
        );
    return problems;
};

/** Splits a series of tops into separate moves: runs of change between rests. */
const movesOf = (tops: readonly number[]): number[][] => {
    const moves: number[][] = [];
    let current: number[] | undefined;
    let still = 0;
    for (let index = 1; index < tops.length; index += 1) {
        if (Math.abs(tops[index]! - tops[index - 1]!) < 0.05) {
            still += 1;
            if (still >= 3) current = undefined;
            continue;
        }
        still = 0;
        if (!current) {
            current = [tops[index - 1]!];
            moves.push(current);
        }
        current.push(tops[index]!);
    }
    return moves;
};

/** A change made from rest and left to settle: each box moves once, one way; a confirmation not at all. */
const checkSettled = (frames: readonly Frame[], change: string): string[] => {
    const problems: string[] = [];
    const keys = [...frames[0]!.boxes.keys()];
    for (const key of keys) {
        const content = frames[0]!.boxes.get(key)!.content;
        const tops = frames.flatMap((entry) => {
            const box = entry.boxes.get(key);
            return box && !box.entering && box.content === content ? [box.top] : [];
        });
        if (tops.length < frames.length) continue;
        const moves = movesOf(tops);
        if (change === "confirm" && moves.length > 0)
            problems.push(`${key} moved when an answer was confirmed`);
        if (moves.length > 1)
            problems.push(
                `${key} moved ${String(moves.length)} times for one ${change}: ${moves.map((move) => move.map((top) => top.toFixed(1)).join(" ")).join(" | ")}`,
            );
        for (const move of moves) {
            const net = move.at(-1)! - move[0]!;
            for (let index = 1; index < move.length; index += 1)
                if ((move[index]! - move[index - 1]!) * Math.sign(net) < -0.5) {
                    problems.push(
                        `${key} reversed mid-glide for ${change} (${move.map((top) => top.toFixed(1)).join(" ")})`,
                    );
                    break;
                }
        }
    }
    return problems;
};

const chaos = async (seed: number, steps: number, size: { width: number; height: number }) => {
    const next = random(seed);
    const pick = <T,>(values: readonly T[]): T => values[Math.floor(next() * values.length)]!;
    let serial = 0;
    const id = (prefix: string) => `${prefix}${String((serial += 1))}`;
    const restart = next() < 0.5;
    let model: Model = {
        loaded: !restart,
        messages: [],
        working: true,
        input: { kind: "none" },
    };
    let publish: (next: Model) => void = () => undefined;
    const show = (next: Model) => {
        model = next;
        flushSync(() => publish(next));
    };
    const Fixture = () => {
        const [shown, setShown] = useState(model);
        publish = setShown;
        return (
            <CloudOnboardingChat
                appearance="light"
                {...shown}
                onComplete={() => undefined}
                onOptionPick={() => undefined}
                onRetry={() => undefined}
                onTextChange={() => undefined}
                onTextSubmit={() => undefined}
            />
        );
    };
    const view = createRenderer().render(() => <Fixture />, size);
    await view.ready();
    const surface = view.container.querySelector<HTMLElement>("[data-gym-surface]")!;
    // The sky behind the chat and the blur its words type in with move
    // nothing, and painting them in software, as a WebKit without a GPU
    // does, makes frames longer than a glide.
    const skyless = document.createElement("style");
    skyless.textContent =
        ".happy-cloud-chat > .happy-onboarding-sky { visibility: hidden; } .happy-cloud-chat__word { filter: none !important; }";
    document.head.append(skyless);
    const chat = surface.querySelector<HTMLElement>('[data-testid="cloud-onboarding-chat"]')!;
    let width = size.width;
    let height = size.height;

    /**
     * What the agent asks with a message: to type (`none`, and it waits),
     * options, options or typed words, or nothing as it goes on. The text
     * field is there only where words are asked for.
     */
    const asked = (): {
        readonly input: CloudOnboardingChatInput;
        readonly waits: boolean;
        readonly text: boolean;
    } => {
        const roll = next();
        if (roll < 0.3) return { input: { kind: "none" }, waits: true, text: true };
        if (roll < 0.85)
            return {
                input: {
                    kind: "options",
                    options: OPTIONS.slice(0, 2 + Math.floor(next() * (OPTIONS.length - 1))).map(
                        (label) => ({ id: label, label }),
                    ),
                },
                waits: true,
                text: roll >= 0.6,
            };
        return { input: { kind: "none" }, waits: false, text: false };
    };
    const pending = () => model.messages.find((message) => message.sending);
    /** An answer on its way: what was offered goes, the text field with it. */
    const answer = (text: string) => {
        const { composer: _composer, ...rest } = model;
        show({
            ...rest,
            messages: [...model.messages, { id: id("answer-"), role: "user", text, sending: true }],
            input: { kind: "none" },
            working: true,
        });
    };

    /** The changes the chat can go through from where it stands, by name. */
    const changes = (): [string, () => void][] => {
        const list: [string, () => void][] = [];
        const { input } = model;
        if (!model.loaded)
            list.push([
                "load",
                () => {
                    const history: CloudOnboardingChatMessage[] = [];
                    for (let index = Math.floor(next() * 8); index > 0; index -= 1)
                        history.push({
                            id: id("h"),
                            role: index % 2 === 0 ? "user" : "agent",
                            text: index % 2 === 0 ? pick(ANSWERS) : pick([SHORT, LONG]),
                        });
                    show({
                        ...model,
                        loaded: true,
                        messages: history,
                        working: false,
                        input: { kind: "none" },
                        composer: { value: "" },
                    });
                },
            ]);
        if (!model.loaded) return list;
        if (model.working && !pending() && !model.complete)
            list.push([
                "agent",
                () => {
                    const text = pick([SHORT, SHORT, LONG, LONG, HUGE]);
                    const { input: next, waits, text: words } = asked();
                    const completes = !waits && model.messages.length > 2;
                    const { composer: _composer, ...rest } = model;
                    show({
                        ...rest,
                        messages: [...model.messages, { id: id("a"), role: "agent", text }],
                        working: !completes && !waits,
                        input: next,
                        // The text field comes with a question that takes words.
                        ...(words ? { composer: { value: "" } } : {}),
                        ...(completes ? { complete: {} } : {}),
                    });
                },
            ]);
        // The field takes text while it is there.
        const { composer } = model;
        if (composer) {
            list.push(["type", () => show({ ...model, composer: { value: pick(ANSWERS) } })]);
            if (composer.value !== "") list.push(["submit", () => answer(composer.value)]);
        }
        if (input.kind === "options" && !pending())
            list.push(["pick", () => answer(pick(input.options).label)]);
        const sending = pending();
        if (sending) {
            list.push([
                "confirm",
                () =>
                    show({
                        ...model,
                        messages: model.messages.map((message) =>
                            message === sending ? { ...message, sending: undefined } : message,
                        ) as CloudOnboardingChatMessage[],
                    }),
            ]);
            if (next() < 0.3)
                list.push([
                    "refuse",
                    () =>
                        show({
                            ...model,
                            messages: model.messages.filter((message) => message !== sending),
                            working: false,
                            input: { kind: "none" },
                            composer: { value: sending.text },
                            error: { message: "That answer isn't one this chat takes." },
                        }),
                ]);
        }
        if (model.complete && !model.complete.busy)
            // Tapped, the text field goes with everything else that answers.
            list.push([
                "complete",
                () => {
                    const { composer: _composer, ...rest } = model;
                    show({ ...rest, complete: { busy: true } });
                },
            ]);
        list.push([
            model.trouble ? "recovered" : "trouble",
            () => {
                const { trouble, ...rest } = model;
                show(trouble ? rest : { ...rest, trouble: pick(["network", "server"] as const) });
            },
        ]);
        if (model.error)
            list.push([
                "error cleared",
                () => {
                    const { error: _error, ...rest } = model;
                    show(rest);
                },
            ]);
        list.push(["resize", () => undefined]);
        return list;
    };

    const frames: Frame[] = [];
    // Complete as it stood when tapped: its node, and the words its lane shows.
    let completing: ReturnType<typeof completeRead> | undefined;
    let settledFrom: number | undefined;
    let settledChange: string | undefined;
    const problems: string[] = [];
    const sample = async (change?: string, resized = 0) => {
        const at = await frame();
        if (completing) {
            const now = completeRead(chat);
            if (now.node !== completing.node)
                problems.push(
                    `Complete was replaced after it was tapped (${change ?? "no change"})`,
                );
            else if (!now.busy)
                problems.push(
                    `Complete stopped spinning after it was tapped (${change ?? "no change"})`,
                );
            if (now.words !== completing.words)
                problems.push(`the chat said "${now.words}" after Complete was tapped`);
        }
        frames.push({
            at,
            boxes: read(chat),
            scroll: scrollOf(chat),
            resized,
            ...(change ? { change } : {}),
        });
    };
    await sample();
    for (let step = 0; step < steps; step += 1) {
        const [change, apply] = pick(changes());
        const fromRest =
            frames.length >= 4 &&
            frames
                .slice(-4)
                .every((entry) =>
                    [...entry.boxes.values()].every((box) => !box.glide && !box.entering),
                );
        if (change === "resize") {
            // The person drags the window's corner: a few pixels a frame, either way.
            const dh = (next() < 0.5 ? -1 : 1) * (2 + Math.floor(next() * 6));
            const dw = (next() < 0.5 ? -1 : 1) * Math.floor(next() * 6);
            for (let pace = 10 + Math.floor(next() * 30); pace > 0; pace -= 1) {
                height = Math.max(480, Math.min(1500, height + dh));
                width = Math.max(640, Math.min(1500, width + dw));
                surface.style.height = `${String(height)}px`;
                surface.style.width = `${String(width)}px`;
                await sample("resize", Math.abs(dh) + Math.abs(dw));
            }
            continue;
        }
        apply();
        if (change === "complete") completing = completeRead(chat);
        const start = frames.length;
        await sample(change);
        // Often the next change comes before this one has settled.
        const rest = next() < 0.4 ? Math.floor(next() * 8) : 24;
        for (let wait = 0; wait < rest; wait += 1) await sample();
        if (fromRest && rest === 24) {
            settledFrom = start;
            settledChange = change;
            problems.push(...checkSettled(frames.slice(settledFrom - 1), settledChange));
        }
    }
    // Every run ends as a chat does: the agent's last words with Complete,
    // then Complete tapped, after which the chat holds still.
    if (!model.complete) {
        const { composer: _composer, error: _error, ...rest } = model;
        show({
            ...rest,
            messages: [
                ...model.messages.map((message) =>
                    message.sending ? { ...message, sending: undefined } : message,
                ),
                { id: id("a"), role: "agent", text: SHORT },
            ] as CloudOnboardingChatMessage[],
            working: false,
            input: { kind: "none" },
            complete: {},
        });
        await sample("agent");
        for (let wait = 0; wait < 24; wait += 1) await sample();
    }
    if (!model.complete?.busy) {
        const { composer: _composer, ...rest } = model;
        show({ ...rest, complete: { busy: true } });
        completing = completeRead(chat);
        if (!completing.node || !completing.busy)
            problems.push("Complete did not spin when tapped");
        await sample("complete");
    }
    for (let wait = 0; wait < 30; wait += 1) await sample();
    skyless.remove();
    problems.push(...check(frames));
    expect(problems.slice(0, 12)).toEqual([]);
};

const SIZES = {
    small: { width: 760, height: 560 },
    large: { width: 1200, height: 1000 },
} as const;

for (const [name, size] of Object.entries(SIZES))
    for (const seed of [1, 7, 42, 2026, 9001].slice(0, testDepthCount(2, 5)))
        it(
            `nothing jumps in the onboarding chat on a ${name} window (seed ${String(seed)})`,
            { timeout: 900_000 },
            async () => {
                await chaos(seed, testDepthCount(28, 80), size);
            },
        );
