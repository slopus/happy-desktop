import "./styles.css";
import { screenshotPixels } from "happy-desktop-gym/playwright";
import { expect, it } from "vitest";
import { Spinner } from "./Spinner";
import { createRenderer } from "./testing";
import { testDepth } from "./testing/testDepth";

// Independent reference for the original eight-dot turn: fade for 60ms, stay
// dim until 100ms, recover by 160ms. No git history or golden PNGs required.
const pulse = [
    { offset: 0, opacity: 1 },
    { offset: 60 / 800, opacity: 0.18 },
    { offset: 100 / 800, opacity: 0.18 },
    { offset: 160 / 800, opacity: 1 },
    { offset: 1, opacity: 1 },
];
const dotDelays = [0, -700, -600, -500, -100, -200, -300, -400];
const moving = [0, 30, 60, 75, 100, 130, 160, 250, 500, 799, 800, 79999.99, 80000, 80000.01];
if (testDepth === "full") {
    for (let i = 0; i < 800; i += 4) moving.push(i);
    for (let i = 0; i < 100; i++) moving.push(i * 800 + ((i * 37) % 800) + 0.25);
}

it("paints the sidebar spinner's original pulse and all eight parked glyphs", async () => {
    const times = [...new Set(moving)];
    const slots = 16;
    const side = 24;
    // Each row contains a reference and a production spinner in each theme.
    // The last eight rows are actually parked through the component's frame prop.
    const rows = Array.from({ length: slots + 8 }, (_, i) => i);
    const view = createRenderer().render(
        () => (
            <div>
                {rows.map((i) => (
                    <div key={i} style={{ display: "flex" }}>
                        {["light", "dark"].flatMap((theme) =>
                            ["reference", "actual"].map((arm) => (
                                <div
                                    key={`${theme}-${arm}`}
                                    className={`happy-theme-${theme}`}
                                    style={{
                                        width: side,
                                        height: side,
                                        background: "var(--surface)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Spinner
                                        size={16}
                                        variant="braille-2"
                                        frame={i < slots ? undefined : i - slots}
                                    />
                                </div>
                            )),
                        )}
                    </div>
                ))}
            </div>
        ),
        { width: side * 4, height: side * rows.length },
    );
    await view.ready();
    const sheet = view.container.querySelector<HTMLElement>("[data-gym-surface]")!;
    const groups = [...sheet.querySelectorAll<HTMLElement>(".happy-spinner")].map(
        (spinner, index) => {
            const row = Math.floor(index / 4);
            const dots = [...spinner.querySelectorAll<HTMLElement>(".happy-spinner__dot")];
            expect(dots).toHaveLength(8);
            return dots.map((dot, i) => {
                let animation: Animation;
                if (index % 2 === 0) {
                    dot.style.animationName = "none";
                    animation = dot.animate(pulse, {
                        duration: 800,
                        iterations: Infinity,
                        delay: dotDelays[i]! - (row < slots ? 0 : (row - slots) * 100 + 75),
                    });
                } else {
                    const animations = dot.getAnimations();
                    expect(animations).toHaveLength(1);
                    animation = animations[0]!;
                    expect(animation.playState).toBe(row < slots ? "running" : "paused");
                }
                animation.pause();
                return animation;
            });
        },
    );
    expect(groups).toHaveLength(rows.length * 4);
    await Promise.all(groups.flat().map((a) => a.ready));
    const size = side * devicePixelRatio;
    for (let start = 0; start < times.length; start += slots) {
        groups.forEach((group, i) => {
            const row = Math.floor(i / 4);
            for (const a of group) a.currentTime = row < slots ? (times[start + row] ?? 0) : 0;
        });
        await new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
        );
        const image = await screenshotPixels(sheet);
        expect([image.width, image.height]).toEqual([size * 4, size * rows.length]);
        const pixels = new Uint32Array(
            image.data.buffer,
            image.data.byteOffset,
            image.data.length / 4,
        );
        for (const theme of [0, 1]) {
            const parked = new Set<string>();
            for (const row of rows) {
                if (row < slots && start + row >= times.length) continue;
                const tile = [];
                for (let y = 0; y < size; y++) {
                    const first = (row * size + y) * image.width + 2 * theme * size;
                    for (let x = 0; x < size; x++) {
                        const color = pixels[first + x]!;
                        if (color !== pixels[first + size + x]) {
                            const when =
                                row < slots
                                    ? `${times[start + row]}ms`
                                    : `parked frame ${row - slots}`;
                            throw Error(
                                `Spinner differs at ${when}, ${theme ? "dark" : "light"}, pixel (${x},${y})`,
                            );
                        }
                        if (row >= slots) tile.push(color);
                    }
                }
                if (row >= slots) parked.add(tile.join(","));
            }
            // Blank captures, a frozen spinner or eight identical frames cannot pass.
            expect(parked.size).toBe(8);
        }
    }
});
