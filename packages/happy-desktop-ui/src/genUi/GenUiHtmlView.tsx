import type { HappyAgentWidgetPage } from "happy-desktop-state";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { widgetPageAttach } from "../pages/widgets/widgetPageFrames";
import { genUiMaxHeights, type GenUiHtml } from "./genUiRender";

/**
 * A widget's web page in its box. The page starts when the box is first on
 * screen and is then kept running: scrolled away, unmounted by a list, or
 * carried to another place, it comes back as it was left.
 */
export function GenUiHtmlView(props: {
    readonly node: GenUiHtml;
    /** Absent where the page is not held, such as in a card from outside a widget. */
    readonly page: HappyAgentWidgetPage | undefined;
    readonly serverUrl?: string;
    /** The card's own name for where it is drawn, by which its page comes back to it. */
    readonly owner?: string;
    readonly onOpen: (url: string) => void;
}) {
    const { node, page, serverUrl } = props;
    const owner = props.owner === undefined ? undefined : `${props.owner} ${node.key}`;
    const [drawn, drawnSet] = useState(false);
    const slot = useRef<HTMLDivElement>(null);
    const open = useEffectEvent((url: string) => props.onOpen(url));
    // eslint-disable-next-line happy-react/no-layout-effect -- a running frame must leave its place before React removes that, and stand in the next one before it is painted
    useLayoutEffect(() => {
        if (!slot.current || !page) return;
        const leave = widgetPageAttach(
            {
                page,
                title: node.title,
                ...(serverUrl === undefined ? {} : { serverUrl }),
                ...(owner === undefined ? {} : { owner }),
            },
            {
                slot: slot.current,
                className: "gen-ui-html__frame",
                drawnChange: drawnSet,
                open: (url) => open(url),
            },
        );
        return () => {
            leave();
            drawnSet(false);
        };
    }, [node.title, owner, page, serverUrl]);
    return (
        <div
            className="gen-ui-html"
            data-drawn={drawn ? "" : undefined}
            data-happy-desktop-ui="gen-ui-html"
            style={{ minHeight: genUiMaxHeights[node.height] }}
        >
            <span className="gen-ui-html__title">{node.title}</span>
            {/* The page's own element is put here and taken away outside React. */}
            <div className="gen-ui-html__slot" ref={slot} />
        </div>
    );
}
