import { prismPainter } from "./prismDraw";

/** The camera can see the first face as soon as the opening turn settles.
 * Only the animation listens for a wake. Nothing here authorizes a request. */
export function PrismCode({
    display,
    onUnavailable,
}: {
    readonly onUnavailable: () => void;
    readonly display: {
        readonly pages: readonly number[];
        readonly ready: number;
        readonly wake?: number;
    };
}) {
    return (
        <canvas
            className="happy-welcome-deck__mark happy-welcome-deck__live"
            data-happy-desktop-ui="welcome-mark"
            width={384}
            height={384}
            role="img"
            aria-label="Colorful H sign-in code. Keep Happy’s scanner pointed at it through four views."
            ref={(canvas) => {
                if (!canvas) return;
                const gl = canvas.getContext("webgl2", {
                    alpha: true,
                    antialias: true,
                    powerPreference: "low-power",
                });
                if (!gl) {
                    onUnavailable();
                    return;
                }
                const scene = prismPainter(gl, display.pages);
                if (!scene) {
                    onUnavailable();
                    return;
                }
                const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
                let animation = 0,
                    timer = 0;
                const draw = (now: number) => {
                    cancelAnimationFrame(animation);
                    window.clearTimeout(timer);
                    if (document.hidden) return;
                    // Anchor motion to the display clock. Callback scheduling jitter
                    // shouldn't alter a turn's angular velocity from frame to frame.
                    const elapsed = Math.max(0, now - display.ready);
                    const moving =
                        display.wake === undefined
                            ? undefined
                            : Math.max(0, now - Math.max(display.ready + 1200, display.wake));
                    // Keep the resting camera and reflections fixed. CSS floats the
                    // finished canvas, so waiting needs no WebGL frames and the
                    // first turn starts from exactly the pose the phone saw.
                    scene.draw(Math.min(1200, elapsed) + (moving ?? 0), moving, motion.matches);
                    if (motion.matches) {
                        if (moving !== undefined) timer = window.setTimeout(resume, 200);
                    } else if (elapsed < 1200 || moving !== undefined) {
                        animation = requestAnimationFrame(draw);
                    }
                };
                const resume = () => draw(performance.now());
                canvas.addEventListener("webglcontextlost", onUnavailable);
                motion.addEventListener("change", resume);
                document.addEventListener("visibilitychange", resume);
                resume();
                return () => {
                    canvas.removeEventListener("webglcontextlost", onUnavailable);
                    motion.removeEventListener("change", resume);
                    document.removeEventListener("visibilitychange", resume);
                    cancelAnimationFrame(animation);
                    window.clearTimeout(timer);
                    scene.dispose();
                };
            }}
        />
    );
}
