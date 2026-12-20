/**
 * The 3D formats the model viewer can draw, by the parser that reads them.
 *
 * A file's name is the only thing that says it is a model: none of these has a
 * media type the hosts agree on, and several are text that would otherwise be
 * read as source. This is the one boundary where the name is turned into a
 * format; everything past it carries the format explicitly.
 */
export type ModelFormat =
    | "glb"
    | "gltf"
    | "stl"
    | "obj"
    | "ply"
    | "fbx"
    | "3mf"
    | "amf"
    | "dae"
    | "3ds"
    | "usd"
    | "usdz"
    | "wrl"
    | "step"
    | "iges"
    | "brep"
    | "gcode"
    | "pcd"
    | "xyz"
    | "vtk"
    | "vox"
    | "lwo"
    | "kmz";

const EXTENSION_FORMAT: Readonly<Record<string, ModelFormat>> = {
    "3ds": "3ds",
    "3mf": "3mf",
    amf: "amf",
    brep: "brep",
    dae: "dae",
    fbx: "fbx",
    gcode: "gcode",
    glb: "glb",
    gltf: "gltf",
    iges: "iges",
    igs: "iges",
    kmz: "kmz",
    lwo: "lwo",
    obj: "obj",
    pcd: "pcd",
    ply: "ply",
    step: "step",
    stl: "stl",
    stp: "step",
    usd: "usd",
    usda: "usd",
    usdc: "usd",
    usdz: "usdz",
    vox: "vox",
    vtk: "vtk",
    vtp: "vtk",
    wrl: "wrl",
    xyz: "xyz",
};

/** Every extension the model viewer opens. */
export const MODEL_EXTENSIONS: readonly string[] = Object.keys(EXTENSION_FORMAT);

/** The format a path names, or `undefined` when it is not a model this viewer reads. */
export function modelFormat(path: string): ModelFormat | undefined {
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    const dot = name.lastIndexOf(".");
    return dot > 0 ? EXTENSION_FORMAT[name.slice(dot + 1)] : undefined;
}

/**
 * The media types a Happy Agent serves its models with. `model/x-<ext>` names
 * the rest by their extension.
 */
const MEDIA_TYPE_FORMAT: Readonly<Record<string, ModelFormat>> = {
    "application/vnd.google-earth.kmz": "kmz",
    "model/3mf": "3mf",
    "model/gltf+json": "gltf",
    "model/gltf-binary": "glb",
    "model/iges": "iges",
    "model/obj": "obj",
    "model/step": "step",
    "model/stl": "stl",
    "model/vnd.collada+xml": "dae",
    "model/vnd.usd": "usd",
    "model/vnd.usdz+zip": "usdz",
    "model/vrml": "wrl",
};

/**
 * The format a file is, by the media type its server declared, else by its
 * name: the declared type is the server's word, and a name is all a file
 * typed as plain bytes still has to say it.
 */
export function modelFormatOf(file: {
    readonly mimeType: string;
    readonly name: string;
}): ModelFormat | undefined {
    const type = file.mimeType.split(";")[0]!.trim().toLowerCase();
    const declared =
        MEDIA_TYPE_FORMAT[type] ??
        (type.startsWith("model/x-") ? EXTENSION_FORMAT[type.slice("model/x-".length)] : undefined);
    return declared ?? modelFormat(file.name);
}

/**
 * The files a model travels with, such as a glTF's buffers and textures or an
 * OBJ's materials: where the model itself sits among them, and the address
 * each one, by its path, is read from.
 */
export interface ModelCompanions {
    readonly path: string;
    readonly files: ReadonlyMap<string, string>;
}

/**
 * The address of a file a model names, among the files it travels with; else
 * `undefined`, and the model may not read it. A reference is resolved against
 * the model's own folder as a URL would be. Exporters also write absolute
 * paths from the machine that made the file, so a reference that resolves to
 * nothing still finds a companion of the same name when exactly one has it.
 */
export function modelCompanionUrl(
    companions: ModelCompanions,
    reference: string,
): string | undefined {
    let decoded = reference;
    try {
        decoded = decodeURIComponent(reference);
    } catch {
        // Not percent-encoded after all: the reference is its own path.
    }
    const parts = decoded.replaceAll("\\", "/").split(/[?#]/)[0]!.split("/");
    const name = parts.at(-1) ?? "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(decoded) && !decoded.startsWith("/")) {
        const segments = companions.path.split("/").slice(0, -1);
        let inside = true;
        for (const part of parts) {
            if (part === "" || part === ".") continue;
            if (part !== "..") segments.push(part);
            else if (segments.pop() === undefined) inside = false;
        }
        const url = inside ? companions.files.get(segments.join("/")) : undefined;
        if (url !== undefined) return url;
    }
    if (name === "") return undefined;
    const named = [...companions.files].filter(
        ([path]) => path.slice(path.lastIndexOf("/") + 1) === name,
    );
    return named.length === 1 ? named[0]![1] : undefined;
}
