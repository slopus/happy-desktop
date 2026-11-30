import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import {
    cameraCrop,
    cameraRest,
    deviceScaleFactor,
    maximumZoom,
    output,
    sceneRectangle,
    window as windowRectangle,
} from "./scene.mjs";

/*
 * The clock a demo is written against.
 *
 * One continuous wall-time pump samples the compositor at the output cadence.
 * It stays running between choreography calls, including while the scenario
 * awaits real daemon work. Page animations, timers, and inference all keep
 * their native clocks; no slow screenshot loop can compress a live response.
 */

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutQuint = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);

/** Deterministic jitter, so a demo recorded twice is the same demo twice. */
function randomSequence(seed) {
    let value = 0;
    for (const character of seed) value = (value * 31 + character.charCodeAt(0)) >>> 0;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

/** macOS key caps for a Playwright chord, for the badge the video shows. */
function keyCaps(chord) {
    const names = {
        alt: "⌥",
        arrowdown: "↓",
        arrowleft: "←",
        arrowright: "→",
        arrowup: "↑",
        backspace: "⌫",
        control: "⌃",
        enter: "↩",
        escape: "esc",
        meta: "⌘",
        shift: "⇧",
        tab: "⇥",
    };
    return chord.split("+").map((part) => names[part.toLowerCase()] ?? part.toUpperCase());
}

export class Director {
    #page;
    #sink;
    #fps;
    #random;
    #camera = cameraRest();
    #pointer = { x: 0, y: 0, press: 0, visible: false };
    #caption;
    #keysLife = 0;
    #sounds = [];
    #sticker;
    #confetti;
    #card;
    #liveWaits = [];
    #typingSpeed = 1;
    #playbackSpeed = 1;
    #recording = false;
    #pump;
    #startedAt;
    #finishedAt;
    #motion;
    #error;
    #maxFrameLatenessMs = 0;
    #lockedCrop;
    #restCrop;
    #pointerExternal = false;

    constructor(options) {
        this.#page = options.page;
        this.#sink = options.sink;
        this.#fps = options.fps;
        this.#random = randomSequence(options.seed);
        this.#pointer.x = options.viewport.width * 0.5;
        this.#pointer.y = options.viewport.height * 0.62;
    }

    get page() {
        return this.#page;
    }

    /** Every sound cue the take asked for, as `{ frame, sound }`. */
    get sounds() {
        return this.#sounds;
    }

    /** Evidence for the take's real-time waits, used by the demo assertion. */
    get timing() {
        return {
            fps: this.#fps,
            startedAt: this.#startedAt,
            frames: this.#sink.frames.length,
            liveWaits: this.#liveWaits.map((wait) => ({ ...wait })),
            wallMs:
                this.#startedAt === undefined
                    ? 0
                    : (this.#finishedAt ?? performance.now()) - this.#startedAt,
            maxFrameLatenessMs: this.#maxFrameLatenessMs,
            sourceFrames: new Set(this.#sink.frames.map((frame) => frame.sourceFrame)).size,
        };
    }

    /** Measures real compositor delivery over a selected part of the take. */
    captureSummary(from, to = this.#sink.frames.length) {
        const frames = this.#sink.frames.slice(from, to);
        const freshFrames = new Set(frames.map((frame) => frame.sourceFrame)).size;
        const ages = frames.map((frame) => frame.sourceAgeMs).sort((a, b) => a - b);
        let repeated = 0;
        let maxRepeatedFrames = 0;
        let previous;
        for (const frame of frames) {
            repeated = frame.sourceFrame === previous ? repeated + 1 : 1;
            maxRepeatedFrames = Math.max(maxRepeatedFrames, repeated);
            previous = frame.sourceFrame;
        }
        return {
            frames: frames.length,
            freshFrames,
            freshFramesPerSecond: (freshFrames / Math.max(1, frames.length)) * this.#fps,
            maxRepeatedFrames,
            frameAgeP95Ms: ages[Math.floor(ages.length * 0.95)] ?? 0,
            speedBadgeFrames: frames.filter((frame) => frame.typingSpeed === 3).length,
        };
    }

    /**
     * Where the screencast stalled in the middle of motion: one picture held
     * for at least `minimumMs` while new pictures arrived about every frame on
     * both sides of it. A page that is merely still sends nothing either, but
     * not between two steady runs. Each freeze is `{ from, to }` in take
     * frames, `to` exclusive: the repeats of the held picture, so cutting it
     * joins that picture to the first one after.
     */
    captureFreezes(minimumMs = 80) {
        const frames = this.#sink.frames;
        const fresh = frames.flatMap((frame, index) =>
            index > 0 && frame.sourceFrame === frames[index - 1].sourceFrame ? [] : [index],
        );
        // Steady: at least five of the six intervals on that side are one or two frames.
        const steady = (from) => {
            const run = fresh.slice(Math.max(0, from), Math.max(0, from + 7));
            const intervals = run.slice(1).map((index, offset) => index - run[offset]);
            return intervals.length === 6 && intervals.filter((frames) => frames <= 2).length >= 5;
        };
        const freezes = [];
        for (let next = 1; next < fresh.length; next += 1) {
            const held = fresh[next] - fresh[next - 1];
            if (held * this.#step < minimumMs || !steady(next - 7) || !steady(next)) continue;
            freezes.push({ from: fresh[next - 1] + 1, to: fresh[next] });
        }
        return freezes;
    }

    /** Milliseconds one frame is worth. */
    get #step() {
        return 1000 / this.#fps;
    }

    // ---------------------------------------------------------------- frames

    /** Poses the recorder overlay without replacing the page's animation clock. */
    async #frame(at) {
        const step = this.#step;
        await this.#page.evaluate(
            ([x, y, press, visible, rippleStep, keys, tick]) => {
                const demo = window.__happyDemo;
                demo.pointer(x, y, press, visible);
                demo.rippleStep(rippleStep);
                if (keys >= 0) demo.keysFade(keys);
                demo.clockLiveTick(tick);
            },
            [
                this.#pointer.x,
                this.#pointer.y,
                this.#pointer.press,
                this.#pointer.visible && !this.#pointerExternal,
                step / 460,
                this.#keysBadge(step),
                step,
            ],
        );
        await this.#captureCurrent({ at });
    }

    /** Captures the current page pose with the director's current framing. */
    async #captureCurrent(options = {}) {
        await this.#sink.capture(
            {
                camera: this.#lockedCrop ?? cameraCrop(this.#camera),
                ...(this.#caption ? { caption: this.#caption } : {}),
                ...(this.#card ? { card: this.#card } : {}),
                ...(this.#typingSpeed === 3 ? { typingSpeed: 3 } : {}),
                ...(this.#playbackSpeed !== 1 ? { playbackSpeed: this.#playbackSpeed } : {}),
                ...(this.#pointerExternal
                    ? {
                          pointer: {
                              x: Math.round(this.#pointer.x * 100) / 100,
                              y: Math.round(this.#pointer.y * 100) / 100,
                              press: Math.round(this.#pointer.press * 1000) / 1000,
                              visible: this.#pointer.visible,
                          },
                      }
                    : {}),
                ...this.#stickerPose(this.#step),
                ...this.#confettiTick(),
            },
            options,
        );
    }

    /** The confetti's age in frames, advanced by one frame; gone when its life ends. */
    #confettiTick() {
        const confetti = this.#confetti;
        if (!confetti) return {};
        const tick = confetti.tick;
        confetti.tick += 1;
        if (confetti.tick >= confetti.ticks) this.#confetti = undefined;
        return { confetti: { tick, ticks: confetti.ticks } };
    }

    /** Runs independently of scenario actions, so API awaits remain on film. */
    async #recordLoop() {
        while (this.#recording) {
            const at = this.#startedAt + this.#sink.frames.length * this.#step;
            const remaining = at - performance.now();
            if (remaining > 0) await delay(remaining);
            if (!this.#recording) break;
            this.#maxFrameLatenessMs = Math.max(this.#maxFrameLatenessMs, performance.now() - at);
            const motion = this.#motion;
            const progress =
                motion === undefined
                    ? 0
                    : Math.min(
                          1,
                          Math.max(0, (at - motion.startedAt) / Math.max(1, motion.duration)),
                      );
            if (motion?.apply) await motion.apply(progress);
            await this.#frame(at);
            if (motion && progress >= 1 && this.#motion === motion) {
                this.#motion = undefined;
                motion.resolve();
            }
        }
    }

    /** Freezes the final timeline before its assertions and composition. */
    async finish() {
        this.#recording = false;
        await this.#pump;
        if (this.#startedAt !== undefined) this.#finishedAt ??= performance.now();
        if (this.#error) throw this.#error;
    }

    async #liveWait(target, options = {}) {
        const startedAt = performance.now();
        const firstFrame = this.#sink.frames.length;
        if (target !== undefined) {
            await this.#locator(target).waitFor({
                state: "visible",
                timeout: options.timeout ?? 30_000,
            });
        }
        await this.hold(options.after ?? 500);
        this.#liveWaits.push({
            frames: this.#sink.frames.length - firstFrame,
            wallMs: performance.now() - startedAt,
        });
    }

    /** The sticker's pose for this frame, aged by one step. */
    #stickerPose(step) {
        const sticker = this.#sticker;
        if (!sticker) return {};
        const t = sticker.age;
        sticker.age += step;
        if (sticker.age >= sticker.duration) this.#sticker = undefined;
        // Pop in with an overshoot, wave while alive, slip away at the end.
        const backOut = (value) => {
            const c = 1.70158 * 1.2;
            return 1 + (c + 1) * (value - 1) ** 3 + c * (value - 1) ** 2;
        };
        const arrival = Math.min(1, t / 280);
        const leaving = Math.max(0, (t - (sticker.duration - 240)) / 240);
        const scale = backOut(arrival) * (1 - 0.18 * leaving);
        const wave = Math.sin((t / 1000) * Math.PI * 2 * 1.4) * 6 * (1 - leaving);
        return {
            sticker: {
                name: sticker.name,
                x: sticker.x,
                y: sticker.y,
                size: Math.max(1, Math.round(sticker.size * scale)),
                rotation: wave,
                opacity: Math.min(1, arrival * 1.6) * (1 - leaving),
            },
        };
    }

    /** Key caps hold at full strength, then fade; -1 means leave the badge alone. */
    #keysBadge(step) {
        if (this.#keysLife <= 0) return -1;
        this.#keysLife = Math.max(0, this.#keysLife - step);
        if (this.#keysLife > 420) return 1;
        return easeOutCubic(this.#keysLife / 420);
    }

    /** Animates for a real duration on the same continuous capture timeline. */
    async #render(durationMs, onFrame) {
        if (this.#error) throw this.#error;
        if (this.#motion) throw new Error("Demo camera/pointer motions must be sequential.");
        if (this.#pump && !this.#recording) throw new Error("The demo take has already finished.");
        await new Promise((resolve, reject) => {
            this.#motion = {
                startedAt: performance.now(),
                duration: durationMs,
                apply: onFrame,
                resolve,
                reject,
            };
            if (this.#pump) return;
            this.#startedAt = performance.now();
            this.#recording = true;
            this.#pump = this.#recordLoop().catch((error) => {
                this.#error = error;
                this.#recording = false;
                this.#motion?.reject(error);
                this.#motion = undefined;
            });
        });
    }

    // ---------------------------------------------------------------- camera

    /**
     * Keeps the pointer inside the shot while the camera is close.
     *
     * A zoomed camera that ignores the pointer loses it off the edge; one that
     * tracks it exactly swims. This does neither: the camera is still until the
     * pointer leaves a generous inner box, then follows only far enough to put
     * it back on the edge of that box, eased so the correction is never abrupt.
     */
    #follow() {
        if (this.#lockedCrop) return;
        if (this.#camera.level <= 1.01) return;
        const crop = cameraCrop(this.#camera);
        const point = {
            x: this.#pointer.x * deviceScaleFactor + 100,
            y: this.#pointer.y * deviceScaleFactor + 100,
        };
        const slack = { x: (crop.width * 0.62) / 2, y: (crop.height * 0.62) / 2 };
        const drift = { x: point.x - this.#camera.x, y: point.y - this.#camera.y };
        const correct = (value, limit) =>
            value > limit ? value - limit : value < -limit ? value + limit : 0;
        this.#camera.x += correct(drift.x, slack.x) * 0.14;
        this.#camera.y += correct(drift.y, slack.y) * 0.14;
    }

    /**
     * Eases the camera onto a region.
     *
     * With no level, one is chosen so the region fills a comfortable share of
     * the shot rather than butting against its edges, and it is never pushed
     * past the point where the scene stops having real pixels to show.
     */
    async zoomTo(target, options = {}) {
        const rectangle = sceneRectangle(await this.#rectangle(target));
        const level =
            options.level ??
            Math.min(
                maximumZoom,
                Math.max(
                    1.12,
                    Math.min(
                        (3200 * 0.74) / Math.max(rectangle.width, 320),
                        (1800 * 0.7) / Math.max(rectangle.height, 180),
                    ),
                ),
            );
        await this.#camera_to(
            {
                level,
                x: rectangle.x + rectangle.width / 2,
                y: rectangle.y + rectangle.height / 2,
            },
            options.duration ?? 760,
        );
    }

    /** Eases the camera back to the whole scene. */
    async zoomOut(options = {}) {
        if (this.#lockedCrop) {
            await this.#cropTo(
                this.#restCrop ?? cameraCrop(cameraRest()),
                options.duration ?? 1000,
            );
            return;
        }
        await this.#camera_to(cameraRest(), options.duration ?? 620);
    }

    /**
     * Measure before shooting. The delivery aspect is the actual panel, not
     * 16:9. A raw-window take instead delivers the whole application viewport
     * at its captured pixels, with no camera, wallpaper, or frame of its own.
     */
    async framingPrepare(target, options = {}) {
        if (this.#recording) throw new Error("Measure the delivery geometry before recording.");
        const css = await this.#rectangle(target);
        const rectangle = sceneRectangle(css);
        const crop = {
            left: Math.round(rectangle.x),
            top: Math.round(rectangle.y),
            width: Math.floor(rectangle.width / 2) * 2,
            height: Math.floor(rectangle.height / 2) * 2,
        };
        output.width = crop.width;
        output.height = crop.height;
        if (options.rawWindow) {
            const viewport = this.#page.viewportSize();
            this.#restCrop = {
                left: windowRectangle.x,
                top: windowRectangle.y,
                width: Math.floor((viewport.width * deviceScaleFactor) / 2) * 2,
                height: Math.floor((viewport.height * deviceScaleFactor) / 2) * 2,
            };
            if (
                this.#restCrop.width > windowRectangle.width ||
                this.#restCrop.height > windowRectangle.height
            )
                throw new Error("The viewport is larger than the capture window.");
            this.#lockedCrop = this.#restCrop;
            output.width = this.#restCrop.width;
            output.height = this.#restCrop.height;
        }
        return { css, crop, restCrop: this.#restCrop, output: { ...output }, deviceScaleFactor };
    }

    /** One explicit camera move, then a fixed crop independent of pointer motion. */
    async frameTo(crop, options = {}) {
        await this.#cropTo(crop, options.duration ?? 1000);
    }

    async #cropTo(to, duration) {
        const from = this.#lockedCrop ?? cameraCrop(this.#camera);
        await this.#render(duration, (progress) => {
            const eased = easeInOutQuint(progress);
            this.#lockedCrop = Object.fromEntries(
                Object.entries(to).map(([key, value]) => [
                    key,
                    Math.round(from[key] + (value - from[key]) * eased),
                ]),
            );
        });
    }

    async #camera_to(to, durationMs) {
        const from = { ...this.#camera };
        await this.#render(durationMs, (progress) => {
            const eased = easeInOutQuint(progress);
            this.#camera = {
                level: from.level + (to.level - from.level) * eased,
                x: from.x + (to.x - from.x) * eased,
                y: from.y + (to.y - from.y) * eased,
            };
        });
    }

    // --------------------------------------------------------------- pointer

    /**
     * Glides the pointer onto a target.
     *
     * The path bows rather than running straight, because a straight line
     * between two points is the one thing a hand never draws, and the duration
     * grows with distance so a long reach does not snap. The real mouse is
     * moved along with the drawn one, so hover states light up under it exactly
     * as they would for a person.
     */
    async moveTo(target, options = {}) {
        const point = await this.#point(target);
        const from = { ...this.#pointer };
        const distance = Math.hypot(point.x - from.x, point.y - from.y);
        if (distance < 1.5) return point;
        // Fitts-like: long reaches take longer, but not proportionally longer.
        const duration =
            (options.duration ??
                Math.max(320, Math.min(900, 240 + 125 * Math.log2(1 + distance / 30)))) *
            (0.92 + this.#random() * 0.16);
        const along = { x: (point.x - from.x) / distance, y: (point.y - from.y) / distance };
        // A wrist pivots, so a reach bows a little, and to the same side a hand
        // would sag: the bulge points down the screen, or right on a vertical move.
        let normal = { x: -along.y, y: along.x };
        if (normal.y < 0 || (Math.abs(normal.y) < 0.2 && normal.x < 0))
            normal = { x: -normal.x, y: -normal.y };
        const bow = options.straight ? 0 : Math.min(36, distance * (0.05 + this.#random() * 0.04));
        // Long reaches sometimes land a few pixels past and settle back.
        const overshoot = distance > 240 && this.#random() < 0.4 ? 3 + this.#random() * 3 : 0;
        const land = {
            x: point.x + along.x * overshoot,
            y: point.y + along.y * overshoot,
        };
        const c1 = {
            x: from.x + (land.x - from.x) * 0.3 + normal.x * bow,
            y: from.y + (land.y - from.y) * 0.3 + normal.y * bow,
        };
        const c2 = {
            x: from.x + (land.x - from.x) * 0.78 + normal.x * bow * 0.45,
            y: from.y + (land.y - from.y) * 0.78 + normal.y * bow * 0.45,
        };
        const bezier = (t, a, b, c, d) =>
            (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
        // Minimum jerk, with its speed peak a little before the middle, as a
        // hand's is: no linear slide, no tremor.
        const minimumJerk = (t) => t ** 3 * (10 - 15 * t + 6 * t ** 2);
        const reach = overshoot > 0 ? duration * 0.86 : duration;
        await this.#render(reach, async (progress) => {
            const t = minimumJerk(progress ** 0.88);
            this.#pointer.visible = true;
            this.#pointer.x = bezier(t, from.x, c1.x, c2.x, land.x);
            this.#pointer.y = bezier(t, from.y, c1.y, c2.y, land.y);
            this.#follow();
            await this.#page.mouse.move(this.#pointer.x, this.#pointer.y);
        });
        if (overshoot > 0)
            await this.#render(duration - reach, async (progress) => {
                const t = minimumJerk(progress);
                this.#pointer.x = land.x + (point.x - land.x) * t;
                this.#pointer.y = land.y + (point.y - land.y) * t;
                this.#follow();
                await this.#page.mouse.move(this.#pointer.x, this.#pointer.y);
            });
        return point;
    }

    /** Glides onto a target, presses it, and lets the ripple play out. */
    async click(target, options = {}) {
        const point = await this.moveTo(target, options);
        await this.hold(options.before ?? 250 + this.#random() * 450);
        await this.#render(90, (progress) => {
            this.#pointer.press = progress;
        });
        await options.onPress?.();
        await this.#page.mouse.down({ button: options.button ?? "left" });
        this.#sounds.push({ frame: this.#sink.frames.length, sound: "click" });
        if (!this.#pointerExternal)
            await this.#page.evaluate(
                ([x, y]) => window.__happyDemo.ripple(x, y),
                [this.#pointer.x, this.#pointer.y],
            );
        await this.#page.mouse.up({ button: options.button ?? "left" });
        await this.#render(130, (progress) => {
            this.#pointer.press = 1 - progress;
        });
        await this.hold(options.after ?? 320);
        return point;
    }

    /** Clicks whatever carries this visible text. */
    async clickText(text, options = {}) {
        return this.click({ text }, options);
    }

    /** Wheels a scrollable region, in CSS pixels, over a duration. */
    async scroll(target, by, options = {}) {
        await this.moveTo(target);
        const duration = options.duration ?? Math.min(1400, 380 + Math.abs(by) * 0.9);
        let sent = 0;
        await this.#render(duration, async (progress) => {
            const want = Math.round(by * easeInOutCubic(progress));
            if (want === sent) return;
            await this.#page.mouse.wheel(0, want - sent);
            sent = want;
        });
        await this.hold(options.after ?? 260);
    }

    // -------------------------------------------------------------- keyboard

    /**
     * Types at a human cadence.
     *
     * The gaps are jittered from the demo's own seed rather than a real random
     * source, so the rhythm looks typed but a re-recording is identical.
     */
    async type(text, options = {}) {
        const speed = options.speed ?? 1;
        if (speed !== 1 && speed !== 3) throw new Error("Typing speed must be 1 or 3.");
        if (!this.#pump) await this.#render(0);
        const base = (options.perKey ?? 96) / speed;
        this.#typingSpeed = speed;
        let nextAt = performance.now();
        let ordinaryKey = 0;
        let spaceKey = 0;
        try {
            for (const [index, character] of [...text].entries()) {
                if (this.#error) throw this.#error;
                await this.#page.keyboard.type(character);
                await options.afterCharacter?.(index + 1);
                const sound =
                    character === " "
                        ? `space-${String((spaceKey++ % 2) + 1).padStart(3, "0")}`
                        : `key-${String((ordinaryKey++ % 29) + 1).padStart(3, "0")}`;
                this.#sounds.push({
                    frame: this.#sink.frames.length,
                    sound,
                });
                const rhythm = base * (0.72 + this.#random() * 0.66);
                const pause =
                    character === "\n"
                        ? base * 3.4
                        : /[.!?]/u.test(character)
                          ? base * 2.8
                          : /[,;:]/u.test(character)
                            ? base * 2
                            : character === " "
                              ? base * 1.25
                              : rhythm;
                nextAt += pause;
                const remaining = nextAt - performance.now();
                if (remaining > 0) await delay(remaining);
            }
        } finally {
            this.#typingSpeed = 1;
        }
        await this.hold(options.after ?? 340);
    }

    /** Sends a keyboard chord and shows it as key caps while it lands. */
    async press(chord, options = {}) {
        const caps = keyCaps(chord);
        this.#keysLife = options.badge ?? 1100;
        if (this.#keysLife > 0)
            await this.#page.evaluate((value) => window.__happyDemo.keys(value), caps);
        await this.hold(options.before ?? 220);
        this.#sounds.push({
            frame: this.#sink.frames.length,
            sound: chord.toLowerCase() === "enter" ? "enter" : "key-001",
        });
        await this.#page.keyboard.press(chord);
        await this.hold(options.after ?? 620);
    }

    /** Plays a named cue from the palette at the current frame. */
    sound(name) {
        this.#sounds.push({ frame: this.#sink.frames.length, sound: name });
    }

    /**
     * Publishes a scripted local-daemon snapshot into the app's real daemon
     * store. Spends no frames: the surfaces that react to it are shot by
     * whatever the demo does next.
     */
    async daemonPublish(snapshot) {
        await this.#page.evaluate((value) => window.__happyDemoDaemon.publish(value), snapshot);
    }

    /**
     * Pops an animated sticker beside a target and lets it live for a couple
     * of seconds while the demo carries on. The sticker rides the app content,
     * so the camera treats it like anything else on screen.
     */
    async sticker(name, target, options = {}) {
        const rectangle = sceneRectangle(await this.#rectangle(target));
        const offset = options.offset ?? { x: 1.02, y: -0.12 };
        this.#sticker = {
            age: 0,
            duration: options.duration ?? 2200,
            name,
            size: options.size ?? 300,
            x: rectangle.x + rectangle.width * offset.x,
            y: rectangle.y + rectangle.height * offset.y,
        };
    }

    /**
     * Fires the standard celebration: two confetti cannons from the bottom
     * corners that live for about three seconds over the whole shot. Spends no
     * frames itself; the confetti falls across whatever the demo does next.
     */
    confetti(options = {}) {
        this.#confetti = {
            tick: 0,
            ticks: Math.round(((options.duration ?? 3200) / 1000) * this.#fps),
        };
    }

    // ----------------------------------------------------------------- shots

    /** Holds the shot, letting the app's own motion play. */
    async hold(durationMs) {
        await this.#render(durationMs);
    }

    /** A reading pause may include one tiny, unhurried hand adjustment. */
    async read(durationMs) {
        const start = { ...this.#pointer };
        if (!start.visible || durationMs <= 1500) return this.hold(durationMs);
        const distance = 10 + this.#random() * 15;
        const angle = (this.#random() - 0.5) * 0.5;
        const dx = Math.cos(angle) * distance;
        const dy = Math.sin(angle) * distance;
        const begins = 0.2 + this.#random() * 0.35;
        await this.#render(durationMs, async (progress) => {
            const drift = easeOutCubic(Math.max(0, (progress - begins) / (1 - begins)));
            this.#pointer.x = start.x + dx * drift;
            this.#pointer.y = start.y + dy * drift;
            await this.#page.mouse.move(this.#pointer.x, this.#pointer.y);
        });
    }

    /** Shows a full-frame title card, with no app content visible in the shot. */
    async card(text, options = {}) {
        this.#card = text;
        if (options.hold) await this.hold(options.hold);
    }

    /** Shows a caption under the shot. It stays until the next one, or `undefined` clears it. */
    async caption(text, options = {}) {
        this.#caption = text;
        if (options.hold) await this.hold(options.hold);
    }

    /** Editorial playback rate; the app and capture clock remain real-time. */
    playbackSpeed(speed) {
        if (speed !== 1 && speed !== 4) throw new Error("Playback speed must be 1 or 4.");
        this.#playbackSpeed = speed;
    }

    /** Preparation waits are off camera; all waits after the first shot stay live. */
    async settle(selector, options = {}) {
        // Before the first shot, waits are genuinely off camera. From the
        // first shot onward, every wait is filmed at wall-clock speed.
        if (this.#sink.frames.length === 0) {
            if (selector)
                await this.#page.waitForSelector(selector, { timeout: options.timeout ?? 30_000 });
            await this.#page.waitForTimeout(options.after ?? 500);
            return;
        }
        await this.#liveWait(selector, options);
    }

    /** Brings the pointer on or off screen without moving it. */
    async pointerVisible(visible) {
        this.#pointer.visible = visible;
    }

    /**
     * Leaves the pointer out of the captured window: the real mouse still
     * moves, hovers and clicks, but nothing is drawn in the page. Every frame
     * records the pointer's pose instead (`pointerTrack`), so a composition
     * that crops the window draws it itself, sharp at any magnification.
     */
    pointerExternal(external = true) {
        this.#pointerExternal = external;
    }

    /** Where the pointer is now, in CSS pixels. */
    get pointer() {
        return { x: this.#pointer.x, y: this.#pointer.y };
    }

    /** The pointer's pose on every frame of a take shot with `pointerExternal`, in CSS pixels. */
    get pointerTrack() {
        return this.#sink.frames.map((frame) => frame.pointer ?? null);
    }

    /**
     * Puts the pointer, shown, on a target at once, the real mouse with it: where
     * a take's first frame finds the hand resting.
     */
    async pointerPlace(target) {
        const point = await this.#point(target);
        this.#pointer.x = point.x;
        this.#pointer.y = point.y;
        this.#pointer.visible = true;
        await this.#page.mouse.move(point.x, point.y);
        // Drawn now, so the first captured frame already has it.
        if (!this.#pointerExternal)
            await this.#page.evaluate(
                ([x, y]) => window.__happyDemo?.pointer(x, y, 0, true),
                [point.x, point.y],
            );
        return point;
    }

    // ---------------------------------------------------------------- target

    /**
     * Resolves the many ways a demo may name something on screen.
     *
     * A demo reads better when it addresses what a person would look for — the
     * visible words, the accessible role — than when it addresses a class name,
     * so those come first and a raw selector is the fallback.
     */
    #locator(target) {
        if (typeof target?.click === "function") return target;
        if (typeof target === "string") return this.#page.locator(target).first();
        if (target.text)
            return this.#page.getByText(target.text, { exact: target.exact ?? false }).first();
        if (target.role) return this.#page.getByRole(target.role, { name: target.name }).first();
        if (target.label) return this.#page.getByLabel(target.label).first();
        if (target.placeholder) return this.#page.getByPlaceholder(target.placeholder).first();
        if (target.selector) return this.#page.locator(target.selector).first();
        throw new Error(
            `A demo named a target this director cannot resolve: ${JSON.stringify(target)}`,
        );
    }

    async #rectangle(target) {
        if (target?.x !== undefined && target?.width !== undefined) return target;
        const locator = this.#locator(target);
        await locator.waitFor({ state: "visible", timeout: 20_000 });
        const box = await locator.boundingBox();
        if (!box) throw new Error("A demo target is on the page but has no box to aim at.");
        return box;
    }

    async #point(target) {
        if (target?.x !== undefined && target?.width === undefined) return target;
        const box = await this.#rectangle(target);
        const offset = target?.offset ?? { x: 0.5, y: 0.5 };
        return { x: box.x + box.width * offset.x, y: box.y + box.height * offset.y };
    }
}
