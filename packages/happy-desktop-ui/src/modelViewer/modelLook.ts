import { t } from "happy-desktop-i18n";

/**
 * How a model is shown: what it is drawn in, how it is lit, what it stands in
 * front of, and what is turning. A property of looking at the model, so it
 * lives with the viewer rather than with the file.
 */

/** What the model's surfaces are drawn with. */
export type ModelSurface = "original" | "clay" | "wireframe" | "normals";

/** Where the light comes from. */
export type ModelLighting = "studio" | "soft" | "dramatic" | "rim" | "headlight";

/** What surrounds the model, and is reflected in it. */
export type ModelBackdrop = "theme" | "studio" | "sky" | "sunset" | "dusk" | "paper";

export interface ModelLook {
    readonly surface: ModelSurface;
    readonly lighting: ModelLighting;
    readonly backdrop: ModelBackdrop;
    /** The model turns on its own, as on a turntable. */
    readonly turntable: boolean;
    /** The lights and the backdrop circle the model. */
    readonly lightSpin: boolean;
}

export const MODEL_LOOK_DEFAULT: ModelLook = {
    surface: "original",
    lighting: "studio",
    backdrop: "theme",
    turntable: false,
    lightSpin: false,
};

export function modelSurfaces(): readonly {
    readonly value: ModelSurface;
    readonly label: string;
}[] {
    const words = t().shell.modelViewer.surface;
    return [
        { value: "original", label: words.original },
        { value: "clay", label: words.clay },
        { value: "wireframe", label: words.wireframe },
        { value: "normals", label: words.normals },
    ];
}

export function modelLightings(): readonly {
    readonly value: ModelLighting;
    readonly label: string;
}[] {
    const words = t().shell.modelViewer.lighting;
    return [
        { value: "studio", label: words.studio },
        { value: "soft", label: words.soft },
        { value: "dramatic", label: words.dramatic },
        { value: "rim", label: words.rim },
        { value: "headlight", label: words.headlight },
    ];
}

export function modelBackdrops(): readonly {
    readonly value: ModelBackdrop;
    readonly label: string;
}[] {
    const words = t().shell.modelViewer.backdrop;
    return [
        { value: "theme", label: t().common.state.none },
        { value: "studio", label: words.studio },
        { value: "sky", label: words.sky },
        { value: "sunset", label: words.sunset },
        { value: "dusk", label: words.dusk },
        { value: "paper", label: words.paper },
    ];
}
