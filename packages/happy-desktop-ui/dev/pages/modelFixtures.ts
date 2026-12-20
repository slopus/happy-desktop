/*
 * Offline 3D models for the Blueprint: built here, so a page needs no network
 * and no binary asset, and every run draws the same model.
 */

/**
 * A stepped pyramid as ASCII STL, built here so the page needs no network and
 * no binary asset: three stacked boxes, each half the footprint of the last.
 */
function steppedPyramid(): string {
    const facets: string[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
        for (const [p, q, r] of [
            [a, b, c],
            [a, c, d],
        ] as const)
            facets.push(
                `facet normal 0 0 0\nouter loop\n${[p, q, r]
                    .map((v) => `vertex ${v.join(" ")}`)
                    .join("\n")}\nendloop\nendfacet`,
            );
    };
    const box = (half: number, z0: number, z1: number) => {
        const lo = [-half, -half];
        const hi = [half, half];
        const corners = (z: number) => [
            [lo[0]!, lo[1]!, z],
            [hi[0]!, lo[1]!, z],
            [hi[0]!, hi[1]!, z],
            [lo[0]!, hi[1]!, z],
        ];
        const bottom = corners(z0);
        const top = corners(z1);
        quad(bottom[0]!, bottom[3]!, bottom[2]!, bottom[1]!);
        quad(top[0]!, top[1]!, top[2]!, top[3]!);
        for (let side = 0; side < 4; side += 1) {
            const next = (side + 1) % 4;
            quad(bottom[side]!, bottom[next]!, top[next]!, top[side]!);
        }
    };
    box(4, 0, 1.5);
    box(2.6, 1.5, 3);
    box(1.4, 3, 4.5);
    return `solid pyramid\n${facets.join("\n")}\nendsolid pyramid\n`;
}

export const pyramidUrl = URL.createObjectURL(new Blob([steppedPyramid()], { type: "model/stl" }));

/** A file that holds no model at all: what a tile shows when one cannot be read. */
export const emptyModelUrl = URL.createObjectURL(new Blob([""], { type: "model/stl" }));
