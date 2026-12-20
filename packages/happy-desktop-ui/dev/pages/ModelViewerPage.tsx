import { type ReactNode } from "react";
import { ModelViewer } from "../../src/ModelViewer";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { pyramidUrl } from "./modelFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-404";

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
