import {
    HAPPY_AGENT_CANVAS_BASE,
    HAPPY_AGENT_CANVAS_BASE_ID,
    type ConversationGenUiDocument,
    type ConversationGenUiImage,
    type HappyAgentCanvasArrow,
    type HappyAgentCanvasArrowColor,
    type HappyAgentCanvasArrowWidth,
    type HappyAgentCanvasRect,
    type HappyAgentCanvasWidgetFile,
    type HappyAgentCanvasWidgetHtml,
} from "happy-desktop-state";
import { useId, type CSSProperties } from "react";
import { CANVAS_GRID_UNIT } from "../../canvasGrid";
import type { GenUiFormHost } from "../../genUi/genUiFormContext";
import { genUiMessageDocumentParse } from "../../genUi/genUiMessageDocument";
import { GenUiRenderView } from "../../genUi/GenUiRenderView";
import { genUiPlotPaint } from "../../genUi/genUiTheme";
import {
    HappyAgentActivityCard,
    type HappyAgentActivityCardProps,
} from "../../HappyAgentActivityCard";
import { FilePreview, filePreviewKind, type FilePreviewKind } from "../../FilePreview";
import { MarkdownDocument } from "../../MarkdownDocument";
import { ScrollArea } from "../../Scrollbar";
import { artifactSizeText } from "../artifacts/artifactPresentation";
import { canvasAnchorPoint, canvasArrowRoute } from "./canvasArrowGeometry";

/** What one widget's card holds, as the host resolved it. */
export type HappyAgentAutomatonCanvasWidgetBody =
    /**
     * A Gen UI card, drawn as an activity's body is, with the pictures it
     * names; a form takes answers through `form` as a chat's does.
     */
    | {
          readonly kind: "genui";
          readonly render: ConversationGenUiDocument;
          readonly images?: readonly ConversationGenUiImage[];
          readonly form?: GenUiFormHost;
      }
    /** One of the tree's activities, as its own card draws it; `null` when it is gone. */
    | { readonly kind: "activity"; readonly card: HappyAgentActivityCardProps | null }
    /** A page, as its route answered; absent before it is asked for. */
    | { readonly kind: "html"; readonly html: HappyAgentCanvasWidgetHtml | undefined }
    /** Markdown, as the app draws a Markdown document. */
    | { readonly kind: "markdown"; readonly text: string }
    /** A file in the app's file viewer; `file` absent before it is asked for. */
    | {
          readonly kind: "file";
          readonly name: string;
          readonly mediaType: string;
          readonly size: number;
          readonly file: HappyAgentCanvasWidgetFile | undefined;
      };

export interface HappyAgentAutomatonCanvasWidgetView extends HappyAgentCanvasRect {
    readonly id: string;
    readonly title: string | null;
    readonly body: HappyAgentAutomatonCanvasWidgetBody;
    /** Whether the automaton waits on a person here; the card wears the accent rim. */
    readonly needsInput: boolean;
}

export interface HappyAgentAutomatonCanvasLayerProps {
    readonly widgets: readonly HappyAgentAutomatonCanvasWidgetView[];
    readonly arrows: readonly HappyAgentCanvasArrow[];
}

const NO_ACTIONS = new Set<never>();
/* An address that never loads: a picture the card was not given keeps its placeholder. */
const MISSING_FILE = "data:,";

/** An arrow colour as the theme paints it. */
function arrowPaint(color: HappyAgentCanvasArrowColor): string {
    switch (color) {
        case "text":
            return "var(--text)";
        case "muted":
            return "var(--text-secondary)";
        case "accent":
            return "var(--text-link)";
        default:
            return genUiPlotPaint(Number(color.slice("chart-".length)));
    }
}

/** A dash pattern for a line style at a width. */
function arrowDash(line: HappyAgentCanvasArrow["line"], width: number): string | undefined {
    if (line === "dashed") return `${String(width * 4)} ${String(width * 3)}`;
    if (line === "dotted") return `0.01 ${String(width * 3)}`;
    return undefined;
}

/** A head's length along its arrow, in canvas pixels, for a line width. */
const headSize = (width: HappyAgentCanvasArrowWidth): number => 6 + width * 2;

/**
 * The widgets an automaton's agent placed on its canvas and the arrows
 * between them, in canvas units from the automaton's own card: the arrows in
 * one SVG under every card, their labels at their midpoints, then the cards.
 * A card that moves or resizes glides there; an arrow's route glides with it.
 */
export function HappyAgentAutomatonCanvasLayer(props: HappyAgentAutomatonCanvasLayerProps) {
    const unit = CANVAS_GRID_UNIT;
    const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const rects = new Map<string, HappyAgentCanvasRect>([
        [HAPPY_AGENT_CANVAS_BASE_ID, HAPPY_AGENT_CANVAS_BASE],
        ...props.widgets.map((widget) => [widget.id, widget] as const),
    ]);
    const routes = props.arrows.flatMap((arrow) => {
        const fromRect = rects.get(arrow.from.widget);
        const toRect = rects.get(arrow.to.widget);
        // An arrow to a widget that is not there yet is drawn once it is.
        if (!fromRect || !toRect) return [];
        const route = canvasArrowRoute(
            arrow.shape,
            canvasAnchorPoint(fromRect, arrow.from),
            arrow.from.side,
            canvasAnchorPoint(toRect, arrow.to),
            arrow.to.side,
        );
        return [{ arrow, route }];
    });
    const markerId = (color: HappyAgentCanvasArrowColor, width: HappyAgentCanvasArrowWidth) =>
        `${prefix}-head-${color}-${String(width)}`;
    const markers = [
        ...new Map(
            routes
                .filter(({ arrow }) => arrow.heads !== "none")
                .map(({ arrow }) => [markerId(arrow.color, arrow.width), arrow] as const),
        ),
    ];
    return (
        <>
            <svg
                aria-hidden
                className="happy-automaton-canvas__arrows"
                data-happy-desktop-ui="happy-automaton-canvas-arrows"
            >
                <defs>
                    {markers.map(([id, arrow]) => {
                        const size = headSize(arrow.width);
                        return (
                            <marker
                                id={id}
                                key={id}
                                markerHeight={size}
                                markerUnits="userSpaceOnUse"
                                markerWidth={size}
                                orient="auto-start-reverse"
                                refX={size}
                                refY={size / 2}
                                viewBox={`0 0 ${String(size)} ${String(size)}`}
                            >
                                <path
                                    d={`M 0 0 L ${String(size)} ${String(size / 2)} L 0 ${String(size)} Z`}
                                    style={{ fill: arrowPaint(arrow.color) }}
                                />
                            </marker>
                        );
                    })}
                </defs>
                {routes.map(({ arrow, route }) => {
                    const head = `url(#${markerId(arrow.color, arrow.width)})`;
                    const dash = arrowDash(arrow.line, arrow.width);
                    return (
                        <path
                            className="happy-automaton-canvas__arrow"
                            data-shape={arrow.shape}
                            key={arrow.id}
                            {...(arrow.heads === "end" || arrow.heads === "both"
                                ? { markerEnd: head }
                                : {})}
                            {...(arrow.heads === "start" || arrow.heads === "both"
                                ? { markerStart: head }
                                : {})}
                            // The route is a style, so a moved one glides to its new shape.
                            style={
                                {
                                    d: `path("${route.d}")`,
                                    stroke: arrowPaint(arrow.color),
                                    strokeWidth: arrow.width,
                                    strokeLinecap: arrow.line === "dotted" ? "round" : "butt",
                                    ...(dash ? { strokeDasharray: dash } : {}),
                                } as CSSProperties
                            }
                        />
                    );
                })}
            </svg>
            {routes.map(({ arrow, route }) =>
                arrow.label === null ? null : (
                    <span
                        className="happy-automaton-canvas__label"
                        data-happy-desktop-ui="happy-automaton-canvas-label"
                        key={arrow.id}
                        style={{
                            transform: `translate(${String(route.middle.x)}px, ${String(route.middle.y)}px) translate(-50%, -50%)`,
                        }}
                    >
                        {arrow.label}
                    </span>
                ),
            )}
            {props.widgets.map((widget) => (
                <section
                    aria-label={widget.title ?? undefined}
                    className="happy-automaton-canvas__widget"
                    data-canvas-item=""
                    data-canvas-widget={widget.id}
                    data-happy-desktop-ui="happy-automaton-canvas-widget"
                    data-kind={widget.body.kind}
                    data-needs-input={widget.needsInput ? "" : undefined}
                    key={widget.id}
                    style={{
                        transform: `translate(${String(widget.x * unit)}px, ${String(widget.y * unit)}px)`,
                        width: widget.w * unit,
                        height: widget.h * unit,
                    }}
                >
                    {widget.title === null ? null : (
                        <header className="happy-automaton-canvas__title">{widget.title}</header>
                    )}
                    <WidgetBody body={widget.body} title={widget.title} />
                </section>
            ))}
        </>
    );
}

/** Which viewer a file's media type picks, else what its name says. */
function fileKind(name: string, mediaType: string): FilePreviewKind {
    if (mediaType === "application/pdf") return "pdf";
    if (mediaType === "text/markdown") return "markdown";
    if (mediaType.startsWith("image/")) return "image";
    if (mediaType.startsWith("video/")) return "video";
    if (mediaType.startsWith("audio/")) return "audio";
    return filePreviewKind(name);
}

function WidgetBody(props: { body: HappyAgentAutomatonCanvasWidgetBody; title: string | null }) {
    const body = props.body;
    if (body.kind === "file") {
        const file = body.file;
        return (
            <FilePreview
                className="happy-automaton-canvas__file"
                content={
                    file?.type === "ready"
                        ? { type: "url", url: file.url }
                        : file?.type === "error"
                          ? { type: "error", message: file.error.message }
                          : { type: "loading" }
                }
                kind={fileKind(body.name, body.mediaType)}
                path={body.name}
                size={artifactSizeText(body.size)}
            />
        );
    }
    if (body.kind === "markdown")
        return (
            <ScrollArea
                className="happy-automaton-canvas__body"
                viewportClassName="happy-automaton-canvas__body-viewport"
            >
                <MarkdownDocument flow="inline" text={body.text} />
            </ScrollArea>
        );
    if (body.kind === "html") {
        const html = body.html;
        if (html?.type === "ready")
            return (
                <iframe
                    className="happy-automaton-canvas__frame"
                    data-happy-desktop-ui="happy-automaton-canvas-frame"
                    referrerPolicy="no-referrer"
                    // Scripts only: no origin, so the page reaches nothing the
                    // app's window holds, and it scrolls inside its own frame.
                    sandbox="allow-scripts"
                    srcDoc={html.html}
                    title={props.title ?? "Widget"}
                />
            );
        return (
            <p className="happy-automaton-canvas__note">
                {html?.type === "error" ? html.error.message : "Loading…"}
            </p>
        );
    }
    if (body.kind === "activity" && body.card === null)
        return <p className="happy-automaton-canvas__note">This activity is no longer here.</p>;
    const files = new Map(
        (body.kind === "genui" ? (body.images ?? []) : []).map((image) => [image.file, image.url]),
    );
    return (
        <ScrollArea
            className="happy-automaton-canvas__body"
            viewportClassName="happy-automaton-canvas__body-viewport"
        >
            {body.kind === "activity" && body.card !== null ? (
                <HappyAgentActivityCard {...body.card} />
            ) : body.kind === "genui" ? (
                <GenUiRenderView
                    actionsSupported={NO_ACTIONS}
                    document={genUiMessageDocumentParse(body.render)}
                    fileUrl={(path) => files.get(path) ?? MISSING_FILE}
                    {...(body.form ? { form: body.form } : {})}
                    inCard
                />
            ) : null}
        </ScrollArea>
    );
}
