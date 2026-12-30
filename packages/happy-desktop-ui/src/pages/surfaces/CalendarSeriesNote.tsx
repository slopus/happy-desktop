import { Icon } from "../../Icon";
import { t } from "happy-desktop-i18n";

/**
 * CalendarSeriesNote — the note beside the pointer while an occurrence of a
 * series is dragged, saying the whole series moves with it. It stands just
 * below and right of the pointer, in the coordinates of the view it is in, and
 * follows the pointer over that view without the view being drawn again.
 */
export function CalendarSeriesNote(props: {
    /** The view the note is placed in; nothing is drawn until it is known. */
    root: HTMLElement | null;
    /** The pointer as the view was last drawn, in window coordinates. */
    x: number;
    y: number;
}) {
    const root = props.root;
    if (root === null) return null;
    const placeAt = (x: number, y: number): string => {
        const rect = root.getBoundingClientRect();
        return `${String(Math.round(x - rect.left + 12))}px ${String(Math.round(y - rect.top + 16))}px`;
    };
    const follow = (node: HTMLSpanElement | null) => {
        if (node === null) return;
        const move = (event: PointerEvent) => {
            node.style.translate = placeAt(event.clientX, event.clientY);
        };
        root.addEventListener("pointermove", move);
        return () => root.removeEventListener("pointermove", move);
    };
    return (
        <span
            className="happy-calendar-series-note"
            data-happy-desktop-ui="calendar-series-note"
            ref={follow}
            role="status"
            style={{ translate: placeAt(props.x, props.y) }}
        >
            <Icon name="repeat" size={12} />
            {t().surfaces.calendar.seriesNote}
        </span>
    );
}
