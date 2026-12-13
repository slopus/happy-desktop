/**
 * Whether WebGL is being rasterized on the CPU. Chromium answers most of this
 * by refusing a context with a major performance caveat; the renderer string
 * covers the software drivers it does not flag. Both are the GPU stack's own
 * report, which Happy does not own and cannot ask any other way.
 */
function softwareRendered(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer: unknown = gl.getParameter(
        info === null ? gl.RENDERER : info.UNMASKED_RENDERER_WEBGL,
    );
    return (
        typeof renderer === "string" &&
        /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(renderer)
    );
}

let acceleratedAnswer: boolean | undefined;

/**
 * The one rule for whether onboarding art may move or run a shader at all:
 * only on a GPU. Without one (a VM, a blocklisted driver) Chromium rasterizes
 * WebGL on the CPU, which spends the whole main thread and still stutters, and
 * it composites in software, which snaps moving layers to whole pixels so slow
 * motion climbs a staircase. Asked once per process with a throwaway context;
 * false wherever WebGL cannot be asked.
 */
export function gpuAccelerated(): boolean {
    if (acceleratedAnswer !== undefined) return acceleratedAnswer;
    const gl =
        globalThis.document
            ?.createElement("canvas")
            .getContext("webgl", { failIfMajorPerformanceCaveat: true }) ?? null;
    acceleratedAnswer = gl !== null && !softwareRendered(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return acceleratedAnswer;
}

/**
 * The canvas's own context for the kind it draws with, and whether it is
 * drawn on a GPU. `create` is the canvas's own `getContext`.
 */
export function webglContextGet<Context extends WebGLRenderingContext | WebGL2RenderingContext>(
    create: (attributes: WebGLContextAttributes) => Context | null,
    attributes: WebGLContextAttributes,
): { readonly gl: Context; readonly accelerated: boolean } | null {
    const accelerated = create({ ...attributes, failIfMajorPerformanceCaveat: true });
    const gl = accelerated ?? create(attributes);
    if (gl === null) return null;
    return { gl, accelerated: accelerated !== null && !softwareRendered(gl) };
}
