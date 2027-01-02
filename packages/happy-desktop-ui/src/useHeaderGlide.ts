import { useCallback } from "react";
import { reducedMotionGet } from "./reducedMotion";

const GLIDE_MS = 180;
const GLIDE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

/** A member's distance from the edge the row is held by, to its own trailing edge and to its middle. */
interface Place {
    readonly end: number;
    readonly middle: number;
}

/**
 * How far a member moved. One that only grew toward the leading edge kept its
 * end, and a lone control shrinking to its size among others kept its middle:
 * neither has moved, so the lesser of the two is what the eye would see jump.
 */
function movedBy(was: Place, now: Place): number {
    const end = now.end - was.end;
    const middle = now.middle - was.middle;
    return Math.abs(middle) < Math.abs(end) ? middle : end;
}

/** How far a glide still running on `node` has it from its place. */
function carriedRead(node: HTMLElement, running: Map<HTMLElement, Animation>): number {
    return running.has(node) ? new DOMMatrixReadOnly(getComputedStyle(node).transform).m41 : 0;
}

/** Whether something in the row is changing its own width over time, which moves the rest smoothly. */
function widthEasing(row: HTMLElement): boolean {
    return row
        .getAnimations({ subtree: true })
        .some(
            (animation) =>
                animation instanceof CSSTransition &&
                animation.transitionProperty === "width" &&
                animation.playState === "running",
        );
}

/**
 * A row of controls held by its trailing edge, whose members come and go
 * without the others jumping: one that moved glides once from where it stood
 * to its new place, and a new one fades in.
 *
 * Members fill themselves from stores of their own, so the row learns of a
 * change from its own width, which a ResizeObserver reports after layout and
 * before paint. `scope` names what the row is about: another chat's controls
 * are simply there. Returns the row's ref callback, which starts over with it.
 */
export function useHeaderGlide(scope: string | undefined): (row: HTMLElement | null) => () => void {
    return useCallback(
        (row: HTMLElement | null) => {
            if (!row) return () => undefined;
            let last: Map<HTMLElement, Place> | undefined;
            const running = new Map<HTMLElement, Animation>();
            const observer = new ResizeObserver(() => {
                const edge = row.getBoundingClientRect().right;
                const now = new Map<HTMLElement, Place>();
                const carried = new Map<HTMLElement, number>();
                for (const node of row.children) {
                    if (!(node instanceof HTMLElement) || node.getClientRects().length === 0)
                        continue;
                    const offset = carriedRead(node, running);
                    carried.set(node, offset);
                    const { right, width } = node.getBoundingClientRect();
                    const end = edge - (right - offset);
                    now.set(node, { end, middle: end + width / 2 });
                }
                const before = last;
                last = now;
                if (before === undefined || reducedMotionGet() || widthEasing(row)) return;
                for (const [node, place] of now) {
                    const was = before.get(node);
                    const delta = was === undefined ? 0 : movedBy(was, place);
                    if (was !== undefined && Math.abs(delta) < 0.5) continue;
                    const from = delta + carried.get(node)!;
                    running.get(node)?.cancel();
                    const animation = node.animate(
                        was === undefined
                            ? { opacity: [0, 1] }
                            : {
                                  transform: [`translateX(${String(from)}px)`, "translateX(0)"],
                              },
                        { duration: GLIDE_MS, easing: GLIDE_EASING },
                    );
                    running.set(node, animation);
                    const ended = (): void => {
                        if (running.get(node) === animation) running.delete(node);
                    };
                    animation.finished.then(ended, ended);
                }
            });
            observer.observe(row);
            return () => {
                observer.disconnect();
                for (const animation of running.values()) animation.cancel();
            };
        },
        // A changed scope must reattach: its first geometry is a new start, not a move.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [scope],
    );
}
