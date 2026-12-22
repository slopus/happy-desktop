import { t } from "happy-desktop-i18n";
import type {
    ConversationMediaItem,
    ConversationSticker,
    HappyAgentSticker,
} from "happy-desktop-state";
import { useRef, useState, type CSSProperties } from "react";
import { ContextMenu } from "./ContextMenu";
import type { MenuItem } from "./Menu";
import { reducedMotionGet } from "./reducedMotion";
import { stickerMount, type StickerMounted } from "./stickerStage";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

/** The longest side of a sticker in a conversation. */
export const STICKER_SIZE = 180;

/** What drawing a sticker needs. */
export interface StickerPicture {
    /** The bytes' SHA-256: one digest is one picture, wherever it is read from. */
    readonly digest: string;
    readonly url: string;
    readonly width: number;
    readonly height: number;
    readonly thumbhash?: string;
    readonly animated: boolean;
    /** What it shows and means, which is what it is called. */
    readonly description: string;
}

/** The box a sticker is laid out in: its own shape, its longest side `size`, known before its bytes. */
export function stickerBox(
    picture: { readonly width: number; readonly height: number },
    size: number = STICKER_SIZE,
): { readonly width: number; readonly height: number } {
    const longest = Math.max(1, picture.width, picture.height);
    return {
        width: Math.max(1, Math.round((picture.width / longest) * size)),
        height: Math.max(1, Math.round((picture.height / longest) * size)),
    };
}

/** The words a sticker is announced by. */
export function stickerLabel(description: string): string {
    return t().conversation.stickers.label({ description });
}

export interface StickerProps {
    readonly className?: string;
    readonly picture: StickerPicture;
    /** The longest side, in CSS pixels. Default 180. */
    readonly size?: number;
    /**
     * An animated one plays once when it first comes into view, remembered
     * under this name: the message it is in. Absent, it stays still.
     */
    readonly playId?: string;
}

/**
 * A sticker as sent: its picture alone, with a faint light outline and a soft
 * shadow that follow its edge. An animated one plays once and holds its last
 * frame, and a press plays it once more.
 */
export function Sticker(props: StickerProps) {
    const { picture, playId } = props;
    const { digest, animated } = picture;
    const { width, height } = stickerBox(picture, props.size);
    const mounted = useRef<StickerMounted | null>(null);
    const stage = (
        <span
            aria-hidden="true"
            className="happy-sticker__stage"
            data-url={picture.url}
            // Drawn again only for another picture or size: the same bytes at
            // another address, as a sent one has once the server took it, are not.
            key={`${digest}:${String(width)}x${String(height)}`}
            ref={(node) => {
                if (!node) return;
                const sticker = stickerMount(node, {
                    digest,
                    animated,
                    width,
                    height,
                    outlined: true,
                    ...(playId === undefined ? {} : { playId }),
                });
                mounted.current = sticker;
                return () => {
                    if (mounted.current === sticker) mounted.current = null;
                    sticker.dispose();
                };
            }}
        />
    );
    const shared = {
        "aria-label": stickerLabel(picture.description),
        className: ["happy-sticker", props.className].filter(Boolean).join(" "),
        "data-happy-desktop-ui": "sticker",
        style: { width: `${String(width)}px`, height: `${String(height)}px` } as CSSProperties,
        title: picture.description,
    };
    const placeholder = <StickerPlaceholder thumbhash={picture.thumbhash} />;
    return animated ? (
        <button {...shared} onClick={() => mounted.current?.play()} type="button">
            {placeholder}
            {stage}
        </button>
    ) : (
        <div {...shared} role="img">
            {placeholder}
            {stage}
        </div>
    );
}

/** The picture's blurred colours in its own shape, until it is drawn. */
function StickerPlaceholder(props: { readonly thumbhash?: string }) {
    const url = props.thumbhash ? thumbhashDataUrl(props.thumbhash) : undefined;
    return url === undefined ? null : (
        <img alt="" className="happy-sticker__placeholder" draggable={false} src={url} />
    );
}

/** The side of a sticker's cell in a grid to choose from, and of the picture inside it. */
export const STICKER_CELL = 72;
const STICKER_CELL_PICTURE = 60;

/**
 * A sticker's picture alone, with no outline and still: for a grid to choose
 * from and a pack's icon. `mounted` is handed what plays it.
 */
export function StickerArt(props: {
    readonly mounted?: (sticker: StickerMounted | null) => void;
    readonly picture: StickerPicture;
    readonly size: number;
}) {
    const { mounted, picture } = props;
    const { digest, animated } = picture;
    const { width, height } = stickerBox(picture, props.size);
    return (
        <span
            className="happy-sticker-art"
            style={{ width: `${String(width)}px`, height: `${String(height)}px` }}
        >
            <StickerPlaceholder thumbhash={picture.thumbhash} />
            <span
                aria-hidden="true"
                className="happy-sticker__stage"
                data-plain=""
                data-url={picture.url}
                key={digest}
                ref={(node) => {
                    if (!node) return;
                    const sticker = stickerMount(node, {
                        digest,
                        animated,
                        width,
                        height,
                        outlined: false,
                    });
                    mounted?.(sticker);
                    return () => {
                        mounted?.(null);
                        sticker.dispose();
                    };
                }}
            />
        </span>
    );
}

export interface StickerCellProps {
    readonly picture: StickerPicture;
    readonly onSelect: () => void;
}

/**
 * One sticker to choose: no outline, still, and played while the pointer or
 * the keyboard rests on it, unless the reader asked for less motion.
 */
export function StickerCell(props: StickerCellProps) {
    const { picture } = props;
    const mounted = useRef<StickerMounted | null>(null);
    const play = () => {
        if (!reducedMotionGet()) mounted.current?.play();
    };
    const rest = () => {
        if (picture.animated) mounted.current?.rest();
    };
    return (
        <button
            aria-label={stickerLabel(picture.description)}
            className="happy-sticker-cell"
            data-happy-desktop-ui="sticker-cell"
            onBlur={rest}
            onClick={props.onSelect}
            onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) play();
            }}
            onPointerEnter={play}
            onPointerLeave={rest}
            title={picture.description}
            type="button"
        >
            <StickerArt
                mounted={(sticker) => {
                    mounted.current = sticker;
                }}
                picture={picture}
                size={STICKER_CELL_PICTURE}
            />
        </button>
    );
}

/** What drawing a sticker of the reader's packs needs. */
export function stickerPictureOf(sticker: HappyAgentSticker): StickerPicture {
    return { ...sticker.image, description: sticker.description };
}

/** A sticker's stated size: the server measures every one, and a square stands in for one it has not. */
export function conversationStickerSize(picture: {
    readonly width?: number;
    readonly height?: number;
}): { readonly width: number; readonly height: number } {
    return { width: picture.width ?? 512, height: picture.height ?? 512 };
}

/** What drawing a sticker of a message or an agent's call needs. */
export function conversationStickerPicture(
    sticker: ConversationSticker,
    picture: {
        readonly url: string;
        readonly width?: number;
        readonly height?: number;
        readonly thumbhash?: string;
    },
): StickerPicture {
    return {
        digest: sticker.digest,
        url: picture.url,
        ...conversationStickerSize(picture),
        ...(picture.thumbhash === undefined ? {} : { thumbhash: picture.thumbhash }),
        animated: sticker.animated,
        description: sticker.description,
    };
}

/** The menu row that shows the pack a sticker is from. */
export function stickerPackMenuItem() {
    return {
        kind: "item",
        id: "stickerPackOpen",
        icon: "smile",
        label: t().conversation.stickers.viewPack,
    } as const satisfies MenuItem;
}

/**
 * The stickers an agent sent with one call, each by itself. A sticker of a
 * pack the reader may see offers it from its own menu.
 */
export function StickerCallBody(props: {
    readonly items: readonly ConversationMediaItem[];
    readonly onPackOpen?: (packId: string) => void;
    /** What names the call among everything that plays once. */
    readonly toolCallId: string;
}) {
    const { onPackOpen } = props;
    const [menu, setMenu] = useState<{ x: number; y: number; packId: string }>();
    return (
        <div className="happy-agent-activity__stickers">
            {props.items.map((item, index) => {
                const sticker = item.sticker;
                if (sticker === undefined) return null;
                const packId = sticker.packId;
                return (
                    <div
                        // A call's items never change place.
                        key={`${String(index)}:${sticker.digest}`}
                        onContextMenu={
                            packId === undefined || !onPackOpen
                                ? undefined
                                : (event) => {
                                      event.preventDefault();
                                      setMenu({ x: event.clientX, y: event.clientY, packId });
                                  }
                        }
                    >
                        <Sticker
                            picture={conversationStickerPicture(sticker, item)}
                            playId={`${props.toolCallId}:${String(index)}`}
                        />
                    </div>
                );
            })}
            {menu ? (
                <ContextMenu
                    items={[stickerPackMenuItem()]}
                    onClose={() => setMenu(undefined)}
                    onSelect={() => {
                        setMenu(undefined);
                        onPackOpen?.(menu.packId);
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </div>
    );
}

/** Whether a call's files are stickers the agent sent, drawn as said rather than as a step. */
export function stickersOnly(items: readonly ConversationMediaItem[]): boolean {
    return items.length > 0 && items.every((item) => item.sticker !== undefined);
}
