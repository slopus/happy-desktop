import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";

/**
 * How the caption buttons are drawn, while the design is chosen: `native`
 * repeats the Windows buttons cell for cell inside the card's corner,
 * `compact` keeps the Windows glyphs on buttons the height of the card's own
 * controls, and `house` draws them as the card's own ghost buttons.
 */
export type WindowCaptionVariant = "native" | "compact" | "house";

export interface WindowCaptionButtonsProps {
    readonly maximized: boolean;
    readonly onMinimize: () => void;
    readonly onMaximizeToggle: () => void;
    readonly onClose: () => void;
    readonly variant?: WindowCaptionVariant;
}

/*
 * The Windows glyphs are the system's own icon font, Segoe Fluent Icons on
 * Windows 11 and Segoe MDL2 Assets on Windows 10, the font the native caption
 * buttons draw from. These buttons are only drawn on Windows.
 */
const segoeGlyphs = {
    minimize: "\uE921",
    maximize: "\uE922",
    restore: "\uE923",
    close: "\uE8BB",
} as const;

const houseGlyphs: Record<keyof typeof segoeGlyphs, IoniconName> = {
    minimize: "remove-outline",
    maximize: "square-outline",
    restore: "copy-outline",
    close: "close-outline",
};

/**
 * The window's minimize, maximize and close buttons, drawn by the renderer in
 * the top-right corner of the card that meets the window's trailing edge,
 * where Windows would otherwise draw them over the card. A hairline before
 * them parts them from the card's own controls.
 */
export function WindowCaptionButtons(props: WindowCaptionButtonsProps) {
    const variant = props.variant ?? "compact";
    const glyph = (name: keyof typeof segoeGlyphs) =>
        variant === "house" ? (
            <Ionicon name={houseGlyphs[name]} size={name === "maximize" ? 14 : 16} />
        ) : (
            <span aria-hidden="true" className="happy-window-caption__glyph">
                {segoeGlyphs[name]}
            </span>
        );
    return (
        <div
            className="happy-window-caption"
            data-happy-desktop-ui="window-caption"
            data-variant={variant}
        >
            <span aria-hidden="true" className="happy-window-caption__rule" />
            <button
                aria-label="Minimize"
                className="happy-window-caption__button"
                data-button="minimize"
                onClick={props.onMinimize}
                tabIndex={-1}
                type="button"
            >
                {glyph("minimize")}
            </button>
            <button
                aria-label={props.maximized ? "Restore" : "Maximize"}
                className="happy-window-caption__button"
                data-button="maximize"
                onClick={props.onMaximizeToggle}
                tabIndex={-1}
                type="button"
            >
                {glyph(props.maximized ? "restore" : "maximize")}
            </button>
            <button
                aria-label="Close"
                className="happy-window-caption__button"
                data-button="close"
                onClick={props.onClose}
                tabIndex={-1}
                type="button"
            >
                {glyph("close")}
            </button>
        </div>
    );
}
