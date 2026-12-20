import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { Lightbox } from "./Lightbox";
import { mermaidDiagramRender } from "./mermaidDiagramRender";
import { ModalOverlay } from "./ModalOverlay";
import { ScrollArea } from "./Scrollbar";
import { safeSvgElementCreate } from "./safeSvg";
import { t } from "happy-desktop-i18n";

export type MermaidDiagramProps = {
    className?: string;
    "data-testid"?: string;
    /** Incomplete streamed fences stay source until their message settles. */
    enabled?: boolean;
    label?: string;
    source: string;
    style?: CSSProperties;
    variant?: "document" | "message";
};

/** The theme bridges the diagram's colors resolve through; see `.happy-mermaid-diagram__canvas`. */
const THEME_VARIABLES = [
    "--happy-mermaid-accent",
    "--happy-mermaid-background",
    "--happy-mermaid-border",
    "--happy-mermaid-line",
    "--happy-mermaid-muted",
    "--happy-mermaid-surface",
    "--happy-mermaid-text",
] as const;

/**
 * How long the longer edge of a diagram opened full screen is drawn at. It is
 * a vector, so it is drawn large enough for the viewer to fit it to the
 * window rather than stop at its small intrinsic size.
 */
const FULL_SCREEN_EDGE = 2400;
const FULL_SCREEN_SCALE_MAX = 4;

const SHADOW_STYLE = `
    :host { display: block; }
    svg { display: block; width: 100%; max-width: 100%; height: auto; }
`;

/**
 * A Mermaid fence rendered without Mermaid.js, an iframe, or untrusted DOM.
 *
 * Beautiful Mermaid synchronously returns both the SVG and its intrinsic
 * geometry. A strict static-SVG allowlist runs before a deep DOM clone enters
 * a scoped Shadow Root; source strings are never assigned as HTML. Happy theme
 * roles inherit through explicit bridge variables, so the vector tree follows
 * appearance changes without being rerendered. The source remains visible if
 * the fence is incomplete, invalid, or over budget.
 *
 * A rendered diagram opens full screen when clicked, in the same viewer as a
 * picture, so it can be zoomed and panned. There it is a picture of the
 * diagram, its colors fixed to the appearance it was opened in.
 */
export function MermaidDiagram(props: MermaidDiagramProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "enabled",
        "label",
        "source",
        "style",
        "variant",
    ]);
    const enabled = local.enabled ?? true;
    const label = local.label ?? t().conversation.mermaid.diagram;
    const variant = local.variant ?? "document";
    const [opened, setOpened] = useState<string | null>(null);
    const open = (canvas: HTMLElement) => {
        try {
            setOpened(mermaidDiagramImageUrl(local.source, canvas));
        } catch {
            // It drew a moment ago; a source that no longer does stays in place.
        }
    };
    const mount = (canvas: HTMLDivElement | null) => {
        if (canvas === null) return;
        const element = canvas.parentElement;
        if (element === null) return;
        element.dataset.renderState = "source";
        const shadow = canvas.shadowRoot ?? canvas.attachShadow({ mode: "open" });
        shadow.replaceChildren();
        if (enabled) {
            try {
                const rendered = mermaidDiagramRender(local.source);
                const svg = safeSvgElementCreate(rendered.svg);
                const style = document.createElement("style");
                style.textContent = SHADOW_STYLE;
                svg.setAttribute("aria-hidden", "true");
                canvas.style.aspectRatio = `${String(rendered.width)} / ${String(rendered.height)}`;
                canvas.style.width = `${String(rendered.width)}px`;
                shadow.replaceChildren(svg, style);
                element.dataset.renderState = "ready";
            } catch {
                element.dataset.renderState = "source";
            }
        }
        return () => {
            shadow.replaceChildren();
            canvas.style.removeProperty("aspect-ratio");
            canvas.style.removeProperty("width");
        };
    };
    return (
        <div
            className={[
                "happy-mermaid-diagram",
                `happy-mermaid-diagram--${variant}`,
                local.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="mermaid-diagram"
            data-render-state="source"
            data-renderer="beautiful-mermaid"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <ScrollArea
                axes="both"
                className="happy-mermaid-diagram__fallback"
                viewportClassName="happy-mermaid-diagram__fallback-viewport"
            >
                <pre
                    aria-label={t().conversation.mermaid.source}
                    className="happy-mermaid-diagram__source"
                >
                    <code>{local.source}</code>
                </pre>
            </ScrollArea>
            <div
                aria-label={t().conversation.mermaid.openFullScreen({ label })}
                className="happy-mermaid-diagram__canvas"
                onClick={(event) => open(event.currentTarget)}
                onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    open(event.currentTarget);
                }}
                ref={mount}
                role="button"
                tabIndex={0}
            />
            {opened !== null ? (
                <ModalOverlay onDismiss={() => setOpened(null)} placement="fill">
                    <Lightbox
                        alt={label}
                        caption={label}
                        imageUrl={opened}
                        onClose={() => setOpened(null)}
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}

/**
 * The diagram as a picture of its own: an SVG image cannot read the page's
 * theme, so the bridges it draws through are resolved from the canvas and
 * written into it, and it is drawn large enough to fill a window.
 */
function mermaidDiagramImageUrl(source: string, canvas: HTMLElement): string {
    const rendered = mermaidDiagramRender(source);
    const computed = getComputedStyle(canvas);
    const theme = THEME_VARIABLES.map(
        (name) => `${name}:${computed.getPropertyValue(name).trim()}`,
    ).join(";");
    const scale = Math.min(
        FULL_SCREEN_SCALE_MAX,
        Math.max(1, FULL_SCREEN_EDGE / Math.max(rendered.width, rendered.height)),
    );
    const svg = rendered.svg.replace(/^<svg\b[^>]*>/u, (root) =>
        root
            .replace(/\swidth="[^"]*"/u, ` width="${String(rendered.width * scale)}"`)
            .replace(/\sheight="[^"]*"/u, ` height="${String(rendered.height * scale)}"`)
            .replace(/\sstyle="/u, ` style="${theme};`)
            // It lies on the viewer's own surface, not a band of its own.
            .replace(/;?background:var\(--bg\)/u, ""),
    );
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
