import type { HappyAgentWidgetPage } from "happy-desktop-state";
import { useCallback, useState } from "react";
import { WidgetPageFrame } from "../pages/widgets/WidgetPageFrame";
import { genUiMaxHeights, type GenUiHtml } from "./genUiRender";

/** How long a page goes on after it leaves the screen, so scrolling past does not stop it. */
const OFF_SCREEN_KEEP_MS = 5_000;

/**
 * A widget's web page in its box. The page runs only while the box is on
 * screen: nothing outside a document can pause it, so it is ended, and drawn
 * anew when it comes back. What it means to keep is in the widget's data.
 */
export function GenUiHtmlView(props: {
    readonly node: GenUiHtml;
    /** Absent where the page is not held, such as in a card from outside a widget. */
    readonly page: HappyAgentWidgetPage | undefined;
    readonly serverUrl?: string;
    readonly onOpen: (url: string) => void;
}) {
    const { node, page } = props;
    const [shown, shownSet] = useState(false);
    const [drawn, drawnSet] = useState(false);
    const boxRef = useCallback((box: HTMLDivElement | null) => {
        if (!box) return;
        let leaving: ReturnType<typeof setTimeout> | undefined;
        const observer = new IntersectionObserver((entries) => {
            clearTimeout(leaving);
            if (entries.at(-1)?.isIntersecting) shownSet(true);
            else leaving = setTimeout(() => shownSet(false), OFF_SCREEN_KEEP_MS);
        });
        observer.observe(box);
        return () => {
            clearTimeout(leaving);
            observer.disconnect();
        };
    }, []);
    return (
        <div
            className="gen-ui-html"
            data-drawn={drawn ? "" : undefined}
            data-happy-desktop-ui="gen-ui-html"
            ref={boxRef}
            style={{ minHeight: genUiMaxHeights[node.height] }}
        >
            <span className="gen-ui-html__title">{node.title}</span>
            {page && shown ? (
                <WidgetPageFrame
                    className="gen-ui-html__frame"
                    // Another page is another document; the same one in a new version stays.
                    key={page.digest}
                    onDrawnChange={drawnSet}
                    onOpen={props.onOpen}
                    page={page}
                    title={node.title}
                    {...(props.serverUrl === undefined ? {} : { serverUrl: props.serverUrl })}
                />
            ) : null}
        </div>
    );
}
