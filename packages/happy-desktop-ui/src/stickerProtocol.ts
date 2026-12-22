/** What the page and the worker that draws stickers say to each other. */

/** How a picture is laid on its canvas, in device pixels. */
export interface StickerLayout {
    readonly width: number;
    readonly height: number;
    /** Device pixels to a CSS pixel. */
    readonly scale: number;
    /** Room around the picture for its outline and shadow; zero draws neither. */
    readonly bleed: number;
}

export type StickerRequest =
    /** Draws one frame and answers `still`. */
    | {
          readonly type: "still";
          readonly id: number;
          readonly blob: Blob;
          readonly frame: "first" | "last";
          readonly layout: StickerLayout;
      }
    /** Plays the animation once onto the canvas: `playing` at its first frame, `still` with its last. */
    | {
          readonly type: "play";
          readonly id: number;
          readonly blob: Blob;
          readonly canvas: OffscreenCanvas;
          readonly layout: StickerLayout;
      }
    | { readonly type: "stop"; readonly id: number };

export type StickerResponse =
    | { readonly type: "playing"; readonly id: number }
    | { readonly type: "still"; readonly id: number; readonly picture: Blob }
    /** It cannot be decoded here. */
    | { readonly type: "failed"; readonly id: number };
