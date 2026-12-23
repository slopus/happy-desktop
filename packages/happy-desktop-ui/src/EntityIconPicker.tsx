import { t } from "happy-desktop-i18n";
import { useRef, useState } from "react";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { entityAvatarSizedUrl } from "./entityAvatarSizedUrl";
import { escapeLayerRegister } from "./escapeLayers";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";
import { WindowOverlay } from "./WindowOverlay";

/** One icon of the grid, as the server draws it in the colour being picked. */
export interface EntityIconPickerTile {
    readonly name: string;
    readonly url: string;
}

export interface EntityIconPickerProps {
    /** What the task, Space or channel is called now. */
    readonly title: string;
    /**
     * Renames it, on Enter or as the picker closes, when the name was changed.
     * Absent, the name is shown and cannot be changed here.
     */
    readonly onTitleCommit?: (title: string) => void;
    /** The picture it wears now, beside its name; its initial stands in without one. */
    readonly currentUrl?: string;
    /** Says `currentUrl` is an icon in this colour, drawn on its own tinted tile. */
    readonly currentIconColor?: string;
    /**
     * Whether its server keeps built-in icons for it: the colours and the grid
     * are offered only then, and otherwise just the name and a picture.
     */
    readonly icons: boolean;
    /** The server's icons, each drawn in `color`. */
    readonly tiles: readonly EntityIconPickerTile[];
    /** The icon it wears, or the one last picked here, ringed in the grid. */
    readonly chosen?: string;
    /** Whether the grid and colours have been read; their room is kept either way. */
    readonly catalog: "loading" | "ready" | "failed";
    /** The server's colours, lower-case `#rrggbb`. */
    readonly colors: readonly string[];
    readonly color: string;
    /** Whether it wears a picture of any kind, so Remove is offered. */
    readonly removable: boolean;
    /**
     * Where the picker hangs from, in window coordinates; it is moved in to
     * stay inside the window. Absent, it is drawn in place, as the blueprint does.
     */
    readonly at?: { readonly x: number; readonly y: number };
    readonly onIconChoose: (name: string) => void;
    readonly onColorChoose: (color: string) => void;
    /** Picks a picture of its own instead: today's upload. */
    readonly onUpload: () => void;
    readonly onRemove: () => void;
    /** A press outside it or Escape: it should go. */
    readonly onClose: () => void;
    readonly "data-testid"?: string;
}

/** Tiles to a row: the grid's width is eight 32 px tiles with 4 px between. */
const COLUMNS = 8;
/** Rows kept while the icons are being read, so the colours under them never move. */
const LOADING_ROWS = 7;
const TILE = 32;
const GAP = 4;
/** Clear space kept between the picker and the window's edges. */
const EDGE = 8;

/**
 * C-422 EntityIconPicker — the picture of a task, a Happy Space or a channel,
 * picked in place: its name with its picture beside it, a row of colours,
 * the server's icons, and Upload and Remove buttons under them. The server draws each icon in two
 * tones of the one colour, and the grid in whichever is chosen. Picking an icon or a colour is reported at once and
 * nothing here pretends it has been applied: the owner's update redraws it.
 */
export function EntityIconPicker(props: EntityIconPickerProps) {
    const [draft, setDraft] = useState(props.title);
    // What was last sent, so closing after Enter does not rename twice.
    const committed = useRef(props.title);

    const titleCommit = (): void => {
        const name = draft.trim();
        if (!props.onTitleCommit || name === "" || name === committed.current.trim()) return;
        committed.current = name;
        props.onTitleCommit(name);
    };
    const close = (): void => {
        titleCommit();
        props.onClose();
    };

    /**
     * Places the floating picker inside the window before it is painted, and
     * listens for the press outside it and Escape for as long as it is mounted.
     */
    const layerRef = (node: HTMLDivElement | null): (() => void) | undefined => {
        if (node === null || props.at === undefined) return undefined;
        const bounds = node.getBoundingClientRect();
        const view = node.ownerDocument.defaultView ?? window;
        const left = Math.max(EDGE, Math.min(props.at.x, view.innerWidth - bounds.width - EDGE));
        const top = Math.max(EDGE, Math.min(props.at.y, view.innerHeight - bounds.height - EDGE));
        node.style.left = `${left}px`;
        node.style.top = `${top}px`;
        node.style.visibility = "visible";
        const outside = (event: PointerEvent): void => {
            if (!node.contains(event.target as Node)) close();
        };
        node.ownerDocument.addEventListener("pointerdown", outside, true);
        const escape = escapeLayerRegister(node, "menu", close);
        return () => {
            node.ownerDocument.removeEventListener("pointerdown", outside, true);
            escape();
        };
    };

    const rows = Math.ceil(
        (props.catalog === "ready" ? props.tiles.length : LOADING_ROWS * COLUMNS) / COLUMNS,
    );
    const words = t().app.iconPicker;
    const card = (
        <div
            aria-label={words.title}
            className="happy-entity-icon-picker"
            data-happy-desktop-ui="entity-icon-picker"
            data-testid={props["data-testid"]}
            role="dialog"
        >
            <div className="happy-entity-icon-picker__header">
                <Avatar
                    className="happy-entity-icon-picker__current"
                    imageIconColor={props.currentIconColor}
                    imageUrl={props.currentUrl}
                    initials={props.title.slice(0, 1).toUpperCase()}
                    size="sm"
                    type="agent"
                />
                <TextField
                    aria-label={words.name}
                    autoFocus={props.at !== undefined && props.onTitleCommit !== undefined}
                    className="happy-entity-icon-picker__title"
                    fullWidth
                    onSubmit={titleCommit}
                    onValueChange={setDraft}
                    readOnly={props.onTitleCommit === undefined}
                    size="small"
                    value={draft}
                />
            </div>
            {props.icons ? (
                <>
                    <EntityIconPickerSwatches
                        chosen={props.color}
                        colors={props.colors}
                        label={words.color}
                        onChoose={props.onColorChoose}
                    />
                    <div
                        aria-label={words.icons}
                        className="happy-entity-icon-picker__grid"
                        data-happy-desktop-ui="entity-icon-picker-grid"
                        data-state={props.catalog}
                        role="listbox"
                        style={{ height: rows * TILE + (rows - 1) * GAP }}
                    >
                        {props.catalog === "ready" ? (
                            <>
                                {props.tiles.map((tile) => (
                                    <button
                                        aria-label={tile.name}
                                        aria-selected={tile.name === props.chosen}
                                        className="happy-entity-icon-picker__tile"
                                        data-happy-desktop-ui="entity-icon-picker-tile"
                                        data-selected={tile.name === props.chosen ? "" : undefined}
                                        key={tile.name}
                                        onClick={() => props.onIconChoose(tile.name)}
                                        role="option"
                                        title={tile.name}
                                        type="button"
                                    >
                                        <img
                                            alt=""
                                            draggable={false}
                                            src={entityAvatarSizedUrl(tile.url, TILE)}
                                        />
                                    </button>
                                ))}
                            </>
                        ) : props.catalog === "loading" ? (
                            <span className="happy-entity-icon-picker__status">
                                <Spinner />
                            </span>
                        ) : (
                            <span className="happy-entity-icon-picker__status">
                                {words.loadFailed}
                            </span>
                        )}
                    </div>
                </>
            ) : null}
            <div className="happy-entity-icon-picker__footer">
                <Button
                    data-happy-desktop-ui="entity-icon-picker-upload"
                    icon="image"
                    onClick={() => {
                        titleCommit();
                        props.onUpload();
                    }}
                    size="small"
                    variant="secondary"
                >
                    {words.upload}
                </Button>
                {props.removable ? (
                    <Button
                        onClick={() => {
                            titleCommit();
                            props.onRemove();
                        }}
                        size="small"
                        variant="ghost"
                    >
                        {words.remove}
                    </Button>
                ) : null}
            </div>
        </div>
    );
    if (props.at === undefined) return card;
    return (
        <WindowOverlay>
            <div
                className="happy-entity-icon-picker-layer"
                data-happy-desktop-ui="entity-icon-picker-layer"
                ref={layerRef}
            >
                {card}
            </div>
        </WindowOverlay>
    );
}

function EntityIconPickerSwatches(props: {
    readonly label: string;
    readonly colors: readonly string[];
    readonly chosen: string;
    readonly onChoose: (color: string) => void;
}) {
    return (
        <div
            className="happy-entity-icon-picker__colors"
            role="radiogroup"
            aria-label={props.label}
        >
            <span className="happy-entity-icon-picker__colors-label">{props.label}</span>
            <span className="happy-entity-icon-picker__swatches">
                {props.colors.map((color) => (
                    <button
                        aria-checked={color === props.chosen}
                        aria-label={color}
                        className="happy-entity-icon-picker__swatch"
                        data-happy-desktop-ui="entity-icon-picker-swatch"
                        data-selected={color === props.chosen ? "" : undefined}
                        key={color}
                        onClick={() => props.onChoose(color)}
                        role="radio"
                        // The colour is the server's data, not a colour of the design.
                        style={{ backgroundColor: color }}
                        title={color}
                        type="button"
                    />
                ))}
            </span>
        </div>
    );
}
