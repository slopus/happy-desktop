import type { PreviewRequest } from "../../src/core/previewInput";

/** One reference screenshot and how to render its screen again. */
export type CompareReference = {
    /** Its name in the output: `<screen>-<theme>`. */
    readonly name: string;
    readonly png: string;
    /** The page's screen id for the platform. */
    readonly screen: string;
    readonly request: PreviewRequest;
    /** CSS pixels and device pixel ratio: width × scale is the PNG's width. */
    readonly width: number;
    readonly height: number;
    readonly scale: number;
    /** Rectangles in PNG pixels left out of the count (a live clock). */
    readonly masks: readonly (readonly [number, number, number, number])[];
};

/** A platform's references, with the share of differing pixels it accepts and why. */
export type CompareSet = {
    readonly platform: string;
    readonly references: readonly CompareReference[];
    readonly threshold: number;
    readonly thresholdReason: string;
};
