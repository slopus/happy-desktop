import remarkGfm, { type Options as RemarkGfmOptions } from "remark-gfm";
import type { Pluggable } from "unified";

/**
 * Shared GFM options for every Markdown parser and renderer in Happy Desktop.
 *
 * `singleTilde: false` keeps `~~strikethrough~~` while leaving single tildes
 * (`~$3.34/gal`, `~27 mpg`, `~/path`) as literal prose instead of striking
 * through everything between two approximations in the same paragraph.
 */
export const REMARK_GFM_OPTIONS = {
    singleTilde: false,
} as const satisfies RemarkGfmOptions;

/** Stable `[plugin, options]` tuple for `react-markdown`'s `remarkPlugins`. */
export const REMARK_GFM_PLUGIN = [remarkGfm, REMARK_GFM_OPTIONS] satisfies Pluggable;
