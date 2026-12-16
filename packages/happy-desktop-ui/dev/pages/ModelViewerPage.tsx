import { type ReactNode } from "react";
import { ModelViewer } from "../../src/ModelViewer";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-404";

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

const pyramidUrl = URL.createObjectURL(new Blob([steppedPyramid()], { type: "model/stl" }));

function frame(children: ReactNode, height = 340, width = 560) {
    return (
        <div
            style={{
                background: "var(--surface)",
                border: "1px solid var(--divider)",
                borderRadius: "10px",
                height: `${String(height)}px`,
                overflow: "hidden",
                width: `${String(width)}px`,
            }}
        >
            {children}
        </div>
    );
}

export function ModelViewerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One 3D model, turned in the hand: GLB, glTF, STL, OBJ, PLY, FBX, 3MF, AMF, COLLADA, 3DS, USD, VRML, STEP, IGES, BREP, G-code, PCD, XYZ, VTK, VOX, LightWave and KMZ. Drag turns it, a right-drag moves it, the wheel brings it closer, and an Alt-drag turns the lights. The tool bar picks the surface (original, clay, wireframe, normals), the lighting and the background, turns the model and circles the lights, states its size, and puts the view back. It draws only when something changes, and gives its GPU memory back when it closes."
            title="ModelViewer"
        >
            <Specimen
                detail="Framed to fit on open · transparent canvas on the grouped background · 40 px tool bar"
                label="At rest"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {frame(
                        <ModelViewer
                            content={{ type: "url", url: pyramidUrl }}
                            format="stl"
                            name="pyramid.stl"
                        />,
                    )}
                    <DimensionRule label="560 × 340 px region · tool bar 40 px" />
                </div>
            </Specimen>

            <Specimen
                detail="Clay on a paper sweep under one hard side light: form, nothing else"
                label="Clay"
                number="02"
                stage="surface"
            >
                {frame(
                    <ModelViewer
                        content={{ type: "url", url: pyramidUrl }}
                        format="stl"
                        initialLook={{
                            surface: "clay",
                            lighting: "dramatic",
                            backdrop: "paper",
                            turntable: false,
                            lightSpin: false,
                        }}
                        name="pyramid.stl"
                    />,
                )}
            </Specimen>

            <Specimen
                detail="A daylight sky stands behind the model and lights it; the sun agrees with the key light"
                label="Sky"
                number="03"
                stage="surface"
            >
                {frame(
                    <ModelViewer
                        content={{ type: "url", url: pyramidUrl }}
                        format="stl"
                        initialLook={{
                            surface: "original",
                            lighting: "studio",
                            backdrop: "sky",
                            turntable: false,
                            lightSpin: false,
                        }}
                        name="pyramid.stl"
                    />,
                )}
            </Specimen>

            <Specimen
                detail="Under 480 px the size gives way first; every control stays"
                label="Narrow"
                number="04"
                stage="surface"
            >
                {frame(
                    <ModelViewer
                        content={{ type: "url", url: pyramidUrl }}
                        format="stl"
                        name="pyramid.stl"
                    />,
                    300,
                    440,
                )}
            </Specimen>

            <Specimen
                detail="The same notice every viewer shows while its file is on its way"
                label="Opening"
                number="05"
                stage="surface"
            >
                {frame(
                    <ModelViewer content={{ type: "loading" }} format="glb" name="robot.glb" />,
                    240,
                )}
            </Specimen>

            <Specimen
                detail="A read or a parse that failed says so, in the danger tone"
                label="Failed"
                number="06"
                stage="surface"
            >
                {frame(
                    <ModelViewer
                        content={{ type: "error", message: "The file could not be read (404)." }}
                        format="glb"
                        name="robot.glb"
                    />,
                    240,
                )}
            </Specimen>

            <Specimen
                detail="Bytes that are not a model this viewer reads"
                label="Unavailable"
                number="07"
                stage="surface"
            >
                {frame(
                    <ModelViewer content={{ type: "unavailable" }} format="fbx" name="rig.fbx" />,
                    240,
                )}
            </Specimen>
        </ComponentPage>
    );
}
