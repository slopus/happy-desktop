/**
 * The renderer and every parser are about 1 MB of JavaScript that most
 * sessions never need, so they load the first time a model is drawn, by the
 * viewer or a tile, and once for both.
 */
let runtime: Promise<typeof import("./modelScene")> | undefined;

export function modelRuntime(): Promise<typeof import("./modelScene")> {
    runtime ??= import("./modelScene");
    return runtime;
}
