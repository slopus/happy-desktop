import { flushSync } from "react-dom";
import { reducedMotionGet } from "./lottie/dotLottieRuntime";

/** How long the window takes to cross-fade from one place to the next. */
const THEME_CROSSFADE_MS = 280;
/** How long a new look takes to spread over the whole window. */
const THEME_SPREAD_MS = 420;
/** How wide the soft edge of a spreading look is. */
const SPREAD_EDGE = 96;

/** A point of the window, in CSS pixels from its top left corner. */
export interface ThemeCrossfadeFrom {
    readonly x: number;
    readonly y: number;
}

interface Fade {
    readonly finished: Promise<void>;
}
type FadingDocument = Document & { startViewTransition?: (update: () => void) => Fade };

let fading = false;
/**
 * The changes the one being drawn will make, until it has made them: the
 * browser takes its picture of the window as it was first, and one asked for
 * in the same way before then is made with them, as the same change.
 */
let gathering: { readonly applies: (() => void)[]; readonly how: "fade" | "spread" } | undefined;
/** The changes asked for while one is drawn, and how the last of them is to be drawn. */
let waiting:
    | { readonly applies: (() => void)[]; how: "fade" | "spread"; from?: ThemeCrossfadeFrom }
    | undefined;

const pressHold = (event: MouseEvent): void => event.preventDefault();

/**
 * One change of what the whole window shows, drawn by the browser from a
 * picture of the window as it was and the window as it becomes: nothing is
 * laid out differently on the way, and no element leaves the document, so
 * focus, selection and every node stay as they are. `how` is the marker the
 * stylesheet draws it by.
 *
 * While it is drawn the browser hit-tests none of the window's elements (it
 * is showing pictures of them), so a press in that time reaches only the
 * root and is not taken. Left alone, such a press would also move focus to
 * the page and clear the selection; it is stopped from doing either.
 *
 * A change asked for while one is being drawn waits for it: a change is never
 * cut short, which would show as a flash. Those that wait are then made
 * together, in the order they were asked for, as one change drawn the way of
 * the last. Two parts of the app that change the window at the same moment
 * for the same reason, such as the onboarding chat leaving and its server's
 * workspace coming, are one change. With reduced motion, or where the browser cannot draw it, the
 * change is made at once.
 */
function windowChange(apply: () => void, how: "fade" | "spread", from?: ThemeCrossfadeFrom): void {
    const start = (document as FadingDocument).startViewTransition;
    if (typeof start !== "function" || reducedMotionGet()) return apply();
    if (gathering?.how === how) {
        gathering.applies.push(apply);
        return;
    }
    if (fading) {
        waiting = {
            applies: [...(waiting?.applies ?? []), apply],
            how,
            ...(from ? { from } : {}),
        };
        return;
    }
    fading = true;
    const root = document.documentElement;
    root.dataset.happyThemeFade = how;
    // A press that can reach nothing must not take focus or selection with it.
    document.addEventListener("mousedown", pressHold, true);
    if (how === "spread") {
        const { innerWidth: width, innerHeight: height } = window;
        const x = from?.x ?? width / 2;
        const y = from?.y ?? height / 2;
        // As far as the farthest corner, and the soft edge past it.
        const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + SPREAD_EDGE;
        root.style.setProperty("--happy-theme-spread-x", `${String(x)}px`);
        root.style.setProperty("--happy-theme-spread-y", `${String(y)}px`);
        root.style.setProperty("--happy-theme-spread-reach", `${String(reach)}px`);
    }
    const done = () => {
        fading = false;
        document.removeEventListener("mousedown", pressHold, true);
        delete root.dataset.happyThemeFade;
        for (const name of ["x", "y", "reach"])
            root.style.removeProperty(`--happy-theme-spread-${name}`);
        const then = waiting;
        waiting = undefined;
        if (then)
            windowChange(
                () => {
                    for (const each of then.applies) each();
                },
                then.how,
                then.from,
            );
    };
    const changes = { applies: [apply], how };
    gathering = changes;
    const make = () => {
        if (gathering === changes) gathering = undefined;
        for (const each of changes.applies.splice(0)) each();
    };
    try {
        // The change has to be in the document when this returns: it is what the change ends on.
        start.call(document, () => flushSync(make)).finished.then(done, done);
    } catch {
        done();
        make();
    }
}

/**
 * Changes the window's look. `apply` makes the change (a theme store update,
 * usually), and the new look spreads over the old one from `from`, the
 * choice that asked for it, or from the middle of the window.
 *
 * It spreads rather than fades because a look and its opposite cannot be
 * faded into each other with text readable on the way: dark text on a light
 * ground and light text on a dark one meet, halfway, as grey on the same
 * grey, whichever of the two pictures is drawn over the other. Spreading,
 * every part of the window is in one look or the other, with only a soft
 * edge passing over it, so everything stays readable for the whole change.
 */
export function themeCrossfade(apply: () => void, from?: ThemeCrossfadeFrom): void {
    windowChange(apply, "spread", from);
}

/**
 * Changes the place the window is in, such as the onboarding chat giving way
 * to the app, as one cross-fade: the window as it becomes fades in over the
 * window as it was, which stays whole under it until it is covered.
 */
export function windowCrossfade(apply: () => void): void {
    windowChange(apply, "fade");
}
