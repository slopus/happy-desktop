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
import { memo, useId, useState, type CSSProperties, type PointerEvent } from "react";
import { Button } from "../../Button";
import { CANVAS_GRID_UNIT } from "../../canvasGrid";
import type { GenUiFormHost } from "../../genUi/genUiFormContext";
import type { GenUiActionType } from "../../genUi/genUiRender";
import type { FileLinkOpenHandler } from "../../fileReference";
import type { MessageReferences } from "../../messageReferences";
import { genUiMessageDocumentParse } from "../../genUi/genUiMessageDocument";
import { GenUiRenderView, type GenUiActionHandler } from "../../genUi/GenUiRenderView";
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
import { t } from "happy-desktop-i18n";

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
          /** What its links and buttons do; absent, every action is drawn unavailable. */
          readonly actions?: {
              readonly onAction: GenUiActionHandler;
              readonly supported: ReadonlySet<GenUiActionType>;
          };
      }
    /** One of the tree's activities, as its own card draws it; `null` when it is gone. */
    | { readonly kind: "activity"; readonly card: HappyAgentActivityCardProps | null }
    /** A page, as its route answered; absent before it is asked for. */
    | { readonly kind: "html"; readonly html: HappyAgentCanvasWidgetHtml | undefined }
    /**
     * Markdown, as the app draws a Markdown document: its `happy://` links
     * open through `entities` and its file links through `onFileLinkOpen`,
     * and without them each reads as its words.
     */
    | {
          readonly kind: "markdown";
          readonly text: string;
          readonly entities?: MessageReferences;
          readonly onFileLinkOpen?: FileLinkOpenHandler;
      }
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
    /** Whether it can be dismissed, as an answered form can: a × in its header. */
    readonly dismissible?: boolean;
    /** Fading out while its dismissal is on its way. */
    readonly dismissing?: boolean;
}

export interface HappyAgentAutomatonCanvasLayerProps {
    readonly widgets: readonly HappyAgentAutomatonCanvasWidgetView[];
    readonly arrows: readonly HappyAgentCanvasArrow[];
    /**
     * Moves a widget to `x`, `y` in grid units, after the reader dragged it by
     * its header or frame and dropped it clear of every other card. Absent,
     * widgets stay where they are.
     */
    onWidgetMove?: (widgetId: string, x: number, y: number) => void;
    /** Dismisses a widget marked `dismissible`. */
    onWidgetDismiss?: (widgetId: string) => void;
}

/** A widget held by its handle: where the press began, and how far it has gone in canvas pixels. */
interface WidgetDrag {
    readonly id: string;
    readonly pointerId: number;
    readonly startX: number;
    readonly startY: number;
    /** Canvas pixels per screen pixel, as the canvas was zoomed when the press began. */
    readonly ratio: number;
    readonly dx: number;
    readonly dy: number;
    /** Past the press threshold: the widget follows the pointer. */
    readonly moving: boolean;
}

/** How far a press travels before it drags, as the canvas's own. */
const DRAG_THRESHOLD = 4;

/** Whether two rects share any area; touching edges do not. */
function rectsOverlap(a: HappyAgentCanvasRect, b: HappyAgentCanvasRect): boolean {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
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
    const [drag, setDrag] = useState<WidgetDrag | null>(null);
    const dragged = drag?.moving
        ? props.widgets.find((widget) => widget.id === drag.id)
        : undefined;
    // Where the held widget would land: its place moved by whole grid units.
    const landing: HappyAgentCanvasRect | undefined =
        dragged && drag
            ? {
                  x: dragged.x + Math.round(drag.dx / unit),
                  y: dragged.y + Math.round(drag.dy / unit),
                  w: dragged.w,
                  h: dragged.h,
              }
            : undefined;
    const landingBlocked =
        landing !== undefined &&
        [
            HAPPY_AGENT_CANVAS_BASE,
            ...props.widgets.filter((widget) => widget.id !== dragged?.id),
        ].some((other) => rectsOverlap(landing, other));
    const rects = new Map<string, HappyAgentCanvasRect>([
        [HAPPY_AGENT_CANVAS_BASE_ID, HAPPY_AGENT_CANVAS_BASE],
        // Arrows follow the held widget to where it would land.
        ...props.widgets.map(
            (widget) =>
                [widget.id, widget.id === dragged?.id && landing ? landing : widget] as const,
        ),
    ]);
    const dismissing = new Set(
        props.widgets.filter((widget) => widget.dismissing).map((widget) => widget.id),
    );
    const onWidgetMove = props.onWidgetMove;

    /** The handlers of a widget's handle, its header or frame, when it can move. */
    const handle = (widget: HappyAgentAutomatonCanvasWidgetView) =>
        onWidgetMove === undefined || widget.dismissing
            ? {}
            : {
                  onPointerDown: (event: PointerEvent<HTMLElement>) => {
                      if (event.button !== 0) return;
                      // Only its frame, header or grip hold it; a control in the header
                      // presses as itself, and what it shows keeps its own presses.
                      const target = event.target as HTMLElement;
                      if (
                          target !== event.currentTarget &&
                          (target.closest("button") !== null ||
                              target.closest(
                                  ".happy-automaton-canvas__title, .happy-automaton-canvas__grip",
                              ) === null)
                      )
                          return;
                      const card = event.currentTarget.closest<HTMLElement>("[data-canvas-widget]");
                      const drawn = card?.getBoundingClientRect().width ?? 0;
                      setDrag({
                          id: widget.id,
                          pointerId: event.pointerId,
                          startX: event.clientX,
                          startY: event.clientY,
                          ratio: drawn > 0 ? (widget.w * unit) / drawn : 1,
                          dx: 0,
                          dy: 0,
                          moving: false,
                      });
                  },
                  onPointerMove: (event: PointerEvent<HTMLElement>) => {
                      if (drag?.id !== widget.id || drag.pointerId !== event.pointerId) return;
                      const sx = event.clientX - drag.startX;
                      const sy = event.clientY - drag.startY;
                      if (!drag.moving) {
                          if (Math.hypot(sx, sy) < DRAG_THRESHOLD) return;
                          event.currentTarget.setPointerCapture(event.pointerId);
                      }
                      setDrag({ ...drag, dx: sx * drag.ratio, dy: sy * drag.ratio, moving: true });
                  },
                  onPointerUp: (event: PointerEvent<HTMLElement>) => {
                      if (drag?.id !== widget.id || drag.pointerId !== event.pointerId) return;
                      setDrag(null);
                      // Dropped over another card, it glides back to where it was.
                      if (
                          landing &&
                          !landingBlocked &&
                          (landing.x !== widget.x || landing.y !== widget.y)
                      )
                          onWidgetMove(widget.id, landing.x, landing.y);
                  },
                  onPointerCancel: () => setDrag(null),
              };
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
                            data-dismissing={
                                dismissing.has(arrow.from.widget) || dismissing.has(arrow.to.widget)
                                    ? ""
                                    : undefined
                            }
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
                        data-dismissing={
                            dismissing.has(arrow.from.widget) || dismissing.has(arrow.to.widget)
                                ? ""
                                : undefined
                        }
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
            {landing ? (
                // Where the held widget lands, or red where it would overlap a card.
                <div
                    aria-hidden
                    className="happy-automaton-canvas__ghost"
                    data-blocked={landingBlocked ? "" : undefined}
                    data-happy-desktop-ui="happy-automaton-canvas-ghost"
                    style={{
                        transform: `translate(${String(landing.x * unit)}px, ${String(landing.y * unit)}px)`,
                        width: landing.w * unit,
                        height: landing.h * unit,
                    }}
                />
            ) : null}
            {props.widgets.map((widget) => {
                const held = drag?.moving === true && drag.id === widget.id ? drag : undefined;
                const dismissible = widget.dismissible === true && props.onWidgetDismiss;
                const grip = handle(widget);
                return (
                    <section
                        aria-label={widget.title ?? undefined}
                        className="happy-automaton-canvas__widget"
                        data-canvas-item=""
                        data-canvas-widget={widget.id}
                        data-dismissing={widget.dismissing ? "" : undefined}
                        data-dragging={held ? "" : undefined}
                        data-happy-desktop-ui="happy-automaton-canvas-widget"
                        data-kind={widget.body.kind}
                        data-movable={onWidgetMove === undefined ? undefined : ""}
                        data-needs-input={widget.needsInput ? "" : undefined}
                        key={widget.id}
                        style={{
                            // Held, it follows the pointer; let go, it glides to its place.
                            transform: `translate(${String(widget.x * unit + (held?.dx ?? 0))}px, ${String(widget.y * unit + (held?.dy ?? 0))}px)`,
                            width: widget.w * unit,
                            height: widget.h * unit,
                        }}
                        {...grip}
                        // Its frame holds it; what it shows still pans the canvas.
                        {...(onWidgetMove === undefined ? {} : { "data-canvas-no-pan-self": "" })}
                    >
                        {widget.title === null && !dismissible ? (
                            // A card without a header is held by a strip along its top.
                            onWidgetMove === undefined ? null : (
                                <div
                                    aria-hidden
                                    className="happy-automaton-canvas__grip"
                                    data-canvas-no-pan=""
                                />
                            )
                        ) : (
                            <header
                                className="happy-automaton-canvas__title"
                                {...(onWidgetMove === undefined
                                    ? {}
                                    : { "data-canvas-no-pan": "" })}
                            >
                                <span className="happy-automaton-canvas__title-text">
                                    {widget.title}
                                </span>
                                {dismissible ? (
                                    <Button
                                        aria-label={t().common.action.dismiss}
                                        className="happy-automaton-canvas__dismiss"
                                        disabled={widget.dismissing === true}
                                        icon="close"
                                        iconOnly
                                        onClick={() => props.onWidgetDismiss?.(widget.id)}
                                        size="small"
                                        title={t().common.action.dismiss}
                                        variant="ghost"
                                    />
                                ) : null}
                            </header>
                        )}
                        <WidgetBody body={widget.body} title={widget.title} />
                    </section>
                );
            })}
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

/**
 * What a card shows, drawn again only when its host hands it a new `body` or
 * title. The layer draws again on every move of a held card and the host on
 * every tick of its clock and frame of its chat; a dense canvas re-rendered
 * every card's Gen UI, table and activity each time, 1,640 bodies for one
 * drag of 20 cards. A host keeps `body` the same object while it is unchanged.
 */
const WidgetBody = memo(function WidgetBody(props: {
    body: HappyAgentAutomatonCanvasWidgetBody;
    title: string | null;
}) {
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
                <MarkdownDocument
                    {...(body.entities ? { entities: body.entities } : {})}
                    flow="inline"
                    {...(body.onFileLinkOpen ? { onFileLinkOpen: body.onFileLinkOpen } : {})}
                    text={body.text}
                />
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
                    title={props.title ?? t().surfaces.automaton.widget}
                />
            );
        return (
            <p className="happy-automaton-canvas__note">
                {html?.type === "error" ? html.error.message : t().common.state.loading}
            </p>
        );
    }
    if (body.kind === "activity" && body.card === null)
        return (
            <p className="happy-automaton-canvas__note">{t().surfaces.automaton.activityGone}</p>
        );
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
                    actionsSupported={body.actions?.supported ?? NO_ACTIONS}
                    {...(body.actions ? { onAction: body.actions.onAction } : {})}
                    document={genUiMessageDocumentParse(body.render)}
                    fileUrl={(path) => files.get(path) ?? MISSING_FILE}
                    {...(body.form ? { form: body.form } : {})}
                    inCard
                />
            ) : null}
        </ScrollArea>
    );
});
