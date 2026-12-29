/*
 * What the page and one widget script's Worker say to each other. The Worker
 * answers every `start` and `tap`, and says `working` before each timer it
 * runs by itself, so the page can tell a Worker that hangs from one at rest.
 */

export type WidgetScriptRequest =
    | {
          readonly type: "start";
          /** The core's JavaScript, absolute: a Worker resolves nothing against the page. */
          readonly glueUrl: string;
          readonly module: WebAssembly.Module;
          /** The helper code that runs before `code`, checked by the page. */
          readonly preamble: string;
          readonly code: string;
          /** The authoring tree, as JSON text. */
          readonly ui?: string;
          /** The files it may show by `src`, as JSON text. */
          readonly files?: string;
      }
    | { readonly type: "tap"; readonly handler: number }
    | { readonly type: "paused"; readonly paused: boolean };

export type WidgetScriptReply =
    /** The interpreter is loaded and the script is about to start. */
    | { readonly type: "ready" }
    /** A timer is about to run. */
    | { readonly type: "working" }
    /** A start, tap or timer has run. */
    | {
          readonly type: "answered";
          /** The new render document as JSON text; absent when it did not change. */
          readonly render?: string;
          /**
           * The sidebar's own render document, given only with `render`. Absent
           * beside a new `render`, that is drawn in the sidebar too.
           */
          readonly sidebar?: string;
          readonly error?: string;
          /** The script cannot go on: it never started, or the interpreter itself failed. */
          readonly ended?: boolean;
      };
