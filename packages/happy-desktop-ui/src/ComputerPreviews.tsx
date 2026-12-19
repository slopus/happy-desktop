import { Button } from "./Button";
import { MenuButton } from "./MenuButton";
import { Tooltip } from "./Tooltip";
import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";

/** What a computer preview shows: a web page on a port, or a screen stream. */
export type ComputerPreviewKind = "web" | "screen";

/** One computer preview as a row or menu item names it. */
export interface ComputerPreviewItem {
    readonly id: string;
    readonly kind: ComputerPreviewKind;
    readonly title: string;
    /** Where it is: `localhost:5173/`, or a screen's size. */
    readonly detail: string;
    /** A web page's host and port, `localhost:5173`, which names it where its path won't fit. */
    readonly host?: string;
    /** Still starting on its computer: it can be opened, and shows so. */
    readonly starting?: boolean;
}

const KIND_GLYPH: Record<ComputerPreviewKind, IoniconName> = {
    web: "globe-outline",
    screen: "desktop-outline",
};

/** The glyph that stands for a preview's kind. */
export function ComputerPreviewGlyph(props: { kind: ComputerPreviewKind; size?: 12 | 14 | 16 }) {
    return <Ionicon name={KIND_GLYPH[props.kind]} size={props.size ?? 16} />;
}

export interface ComputerPreviewGroupProps {
    readonly previews: readonly ComputerPreviewItem[];
    readonly onOpen: (id: string) => void;
}

/**
 * ComputerPreviewGroup — the previews an agent opened on its computer, as a
 * group in its Activity: a web page or a screen stream per row, each opening
 * where the reader looks at it. With none, nothing is drawn.
 */
export function ComputerPreviewGroup(props: ComputerPreviewGroupProps) {
    if (props.previews.length === 0) return null;
    return (
        <section className="computer-preview-group" data-happy-desktop-ui="computer-preview-group">
            <h3 className="computer-preview-group__heading">
                <span className="computer-preview-group__label">Previews</span>
                <span className="computer-preview-group__detail">
                    {`${String(props.previews.length)} open`}
                </span>
            </h3>
            <div className="computer-preview-group__rows">
                {props.previews.map((preview) => (
                    <button
                        className="computer-preview-row"
                        data-happy-desktop-ui="computer-preview-row"
                        data-kind={preview.kind}
                        key={preview.id}
                        onClick={() => props.onOpen(preview.id)}
                        type="button"
                    >
                        <span className="computer-preview-row__mark" aria-hidden="true">
                            <ComputerPreviewGlyph kind={preview.kind} />
                        </span>
                        <span className="computer-preview-row__text">
                            <span className="computer-preview-row__title">{preview.title}</span>
                            <span className="computer-preview-row__detail">
                                {preview.starting ? `Starting · ${preview.detail}` : preview.detail}
                            </span>
                        </span>
                        <span className="computer-preview-row__action">Open</span>
                    </button>
                ))}
            </div>
        </section>
    );
}

export interface ComputerPreviewHeaderButtonProps {
    readonly previews: readonly ComputerPreviewItem[];
    readonly onOpen: (id: string) => void;
}

/**
 * ComputerPreviewHeaderButton — a control among a conversation's header's
 * while its agent has a preview open: it opens the one preview, or offers
 * each when there are several. With none, nothing is drawn.
 */
export function ComputerPreviewHeaderButton(props: ComputerPreviewHeaderButtonProps) {
    const [only, ...rest] = props.previews;
    if (only === undefined) return null;
    if (rest.length === 0)
        return (
            <Tooltip align="end" detail={only.detail} label={only.title} placement="bottom">
                <Button
                    aria-label={`Open preview: ${only.title}`}
                    className="computer-preview-header-button"
                    data-testid="computer-preview-header-button"
                    icon={only.kind === "web" ? "globe" : "laptop"}
                    onClick={() => props.onOpen(only.id)}
                    size="small"
                    variant="ghost"
                >
                    Preview
                </Button>
            </Tooltip>
        );
    return (
        <MenuButton
            align="end"
            className="computer-preview-header-button"
            data-testid="computer-preview-header-button"
            icon="laptop"
            items={props.previews.map((preview) => ({
                kind: "item" as const,
                id: preview.id,
                label: preview.title,
                icon: preview.kind === "web" ? ("globe" as const) : ("laptop" as const),
                // A menu row's detail keeps its whole width, so a page is named
                // by its host and port there: its path has no bound and would
                // push the title out. The Activity group names the whole place.
                ...(preview.kind === "web"
                    ? preview.host === undefined
                        ? {}
                        : { detail: preview.host }
                    : { detail: preview.detail }),
            }))}
            label="Open a preview"
            menuLabel="Previews"
            onSelect={props.onOpen}
            overlay
            size="small"
            text={`Previews ${String(props.previews.length)}`}
            variant="ghost"
        />
    );
}
