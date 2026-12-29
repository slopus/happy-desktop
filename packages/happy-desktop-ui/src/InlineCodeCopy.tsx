import { t } from "happy-desktop-i18n";
import { CopyButton } from "./CopyButton";
import { WindowOverlay } from "./WindowOverlay";

/** The trailing edge of a run of inline code's last line, in viewport pixels. */
export type InlineCodeEnd = {
    readonly right: number;
    readonly top: number;
    readonly height: number;
};

/** How far the button's fill reaches back over the code's own trailing padding and rounded corners. */
const CODE_OVERLAP = 4;

export function inlineCodeEndOf(code: HTMLElement): InlineCodeEnd | undefined {
    const rect = [...code.getClientRects()].at(-1);
    return rect && { right: rect.right, top: rect.top, height: rect.height };
}

/**
 * The copy button at the trailing edge of the inline code under the pointer.
 *
 * It floats on the window's overlay lane rather than standing in the text, so
 * showing it moves no word and changes nothing in the message body, whose
 * characters quoted passages are counted in. A scroll carries the code out
 * from under it, so it goes.
 */
export function InlineCodeCopy(props: {
    readonly end: InlineCodeEnd;
    readonly text: string;
    readonly onScroll: () => void;
}) {
    return (
        <WindowOverlay>
            <span
                className="happy-inline-code-copy"
                data-happy-desktop-ui="inline-code-copy"
                ref={(node) => {
                    if (!node) return undefined;
                    // Put at its containing block's origin first, to learn where
                    // that lands (as `quoteOverlayPlace` does).
                    node.style.left = "0px";
                    node.style.top = "0px";
                    node.style.height = `${String(props.end.height)}px`;
                    const origin = node.getBoundingClientRect();
                    const width = node.ownerDocument.documentElement.clientWidth;
                    const left = Math.min(props.end.right - CODE_OVERLAP, width - origin.width);
                    node.style.left = `${String(left - origin.left)}px`;
                    node.style.top = `${String(props.end.top - origin.top)}px`;
                    const listening = new AbortController();
                    node.ownerDocument.addEventListener("scroll", props.onScroll, {
                        capture: true,
                        passive: true,
                        signal: listening.signal,
                    });
                    return () => listening.abort();
                }}
            >
                <CopyButton label={t().conversation.messageMarkdown.copyCode} text={props.text} />
            </span>
        </WindowOverlay>
    );
}
