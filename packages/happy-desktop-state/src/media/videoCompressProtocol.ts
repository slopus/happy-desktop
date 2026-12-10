/** What the page asks the video compression worker to do: one file, once. */
export interface VideoCompressRequest {
    readonly file: Blob;
    /** The largest result worth having; the bitrate is lowered to stay under it. */
    readonly maxBytes: number;
}

/** What the worker says back, in order: `started`, any number of `progress`, then one ending. */
export type VideoCompressReply =
    | { readonly type: "started"; readonly duration: number }
    | { readonly type: "progress"; readonly progress: number }
    | {
          readonly type: "compressed";
          readonly file: Blob;
          readonly container: "mp4" | "webm";
          readonly codec: string;
          readonly width: number;
          readonly height: number;
          readonly bitrate: number;
      }
    | { readonly type: "failed"; readonly reason: string };
