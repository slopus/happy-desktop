import { useState, type CSSProperties, type ReactNode } from "react";

/** One card the masonry places, by its stable id. */
export interface HappyAgentActivityMasonryCard {
    readonly id: string;
    readonly content: ReactNode;
}

export interface HappyAgentActivityMasonryProps {
    /**
     * The cards in the order they should be placed when first seen. A card
     * keeps the column and place it was given for as long as it is listed.
     */
    cards: readonly HappyAgentActivityMasonryCard[];
    "aria-label"?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** The masonry's width at which a second and a third column open. */
const TWO_COLUMNS = 560;
const THREE_COLUMNS = 880;
/** The gap between columns and between the cards in one; `happy-agent-activity.css` draws it. */
const GAP = 16;
/** A card not measured yet is taken to be this tall when choosing the shortest column. */
const ESTIMATE = 240;

/** How many columns a masonry this wide has. */
export function happyAgentActivityMasonryColumns(width: number): number {
    if (width <= 0) return 0;
    return width >= THREE_COLUMNS ? 3 : width >= TWO_COLUMNS ? 2 : 1;
}

/** Where every card stands: its column, by id, and each column's cards top to bottom. */
interface Placement {
    readonly columns: number;
    readonly lanes: readonly (readonly string[])[];
    /** Cards that left the list, fading out where they stood, with what they last showed. */
    readonly leaving: ReadonlyMap<string, ReactNode>;
    /** Cards placed after the first layout, which fade in where they land. */
    readonly entering: ReadonlySet<string>;
    /** The list the placement was made for. */
    readonly cards: readonly HappyAgentActivityMasonryCard[];
}

const LEAVING_NONE: ReadonlyMap<string, ReactNode> = new Map();
const ENTERING_NONE: ReadonlySet<string> = new Set();

/**
 * A lane's height: its cards' measured heights, or the estimate, with the
 * gaps between them. A card leaving is already on its way out and takes no
 * room, so a lane it empties is the shortest even before it has gone.
 */
function laneHeight(
    lane: readonly string[],
    heights: ReadonlyMap<string, number>,
    leaving: ReadonlyMap<string, ReactNode>,
): number {
    const staying = lane.filter((id) => !leaving.has(id));
    const known = staying.reduce((sum, id) => sum + (heights.get(id) ?? ESTIMATE), 0);
    return known + Math.max(0, staying.length - 1) * GAP;
}

/** The first of the shortest lanes. */
function shortest(
    lanes: readonly (readonly string[])[],
    heights: ReadonlyMap<string, number>,
    leaving: ReadonlyMap<string, ReactNode> = LEAVING_NONE,
) {
    let best = 0;
    let bestHeight = Number.POSITIVE_INFINITY;
    lanes.forEach((lane, index) => {
        const height = laneHeight(lane, heights, leaving);
        if (height < bestHeight) {
            best = index;
            bestHeight = height;
        }
    });
    return best;
}

/**
 * The placement once a card has gone: when its column is left so short that
 * the bottom card of the tallest one would stand lower there than where it
 * is, that card moves over and fades in at its new place. One card at most,
 * so a leave moves nothing but what it must.
 */
function placeLeft(held: Placement, id: string, heights: ReadonlyMap<string, number>): Placement {
    const leaving = new Map(held.leaving);
    leaving.delete(id);
    const lanes = held.lanes.map((lane) => lane.filter((each) => each !== id));
    const measured = lanes.map((lane) => laneHeight(lane, heights, leaving));
    const tallest = measured.indexOf(Math.max(...measured));
    const target = shortest(lanes, heights, leaving);
    const from = lanes[tallest] ?? [];
    const moved = from.filter((each) => !leaving.has(each)).at(-1);
    const unchanged = { ...held, leaving, lanes };
    if (moved === undefined || tallest === target || from.length < 2) return unchanged;
    const movedHeight = heights.get(moved) ?? ESTIMATE;
    const landsAt = (measured[target] ?? 0) + (measured[target] === 0 ? 0 : GAP);
    if (landsAt + movedHeight >= (measured[tallest] ?? 0)) return unchanged;
    return {
        ...unchanged,
        lanes: lanes.map((lane, index) =>
            index === tallest
                ? lane.filter((each) => each !== moved)
                : index === target
                  ? [...lane, moved]
                  : lane,
        ),
        entering: new Set(held.entering).add(moved),
    };
}

/** Every card placed afresh, each in the shortest column as it comes. */
function placeAll(
    cards: readonly HappyAgentActivityMasonryCard[],
    columns: number,
    heights: ReadonlyMap<string, number>,
): Placement {
    const lanes: string[][] = Array.from({ length: columns }, () => []);
    for (const card of cards) lanes[shortest(lanes, heights)]?.push(card.id);
    return { columns, lanes, leaving: LEAVING_NONE, entering: ENTERING_NONE, cards };
}

/**
 * The placement after the list changed: a card that left stays where it
 * stood, leaving; a new one goes to the shortest column, below its cards;
 * every other card stays exactly where it was.
 */
function placeChanged(
    held: Placement,
    cards: readonly HappyAgentActivityMasonryCard[],
    heights: ReadonlyMap<string, number>,
): Placement {
    const listed = new Set(cards.map((card) => card.id));
    const placed = new Set(held.lanes.flat());
    const leaving = new Map(held.leaving);
    for (const card of held.cards)
        if (!listed.has(card.id) && placed.has(card.id)) leaving.set(card.id, card.content);
    // A card listed again while it was leaving stays, and stops leaving.
    for (const id of listed) leaving.delete(id);
    const lanes = held.lanes.map((lane) => [...lane]);
    const entering = new Set(held.entering);
    for (const card of cards) {
        if (placed.has(card.id)) continue;
        lanes[shortest(lanes, heights, leaving)]?.push(card.id);
        entering.add(card.id);
    }
    return { columns: held.columns, lanes, leaving, entering, cards };
}

/**
 * HappyAgentActivityMasonry — live cards in one to three flexbox columns, by
 * the masonry's own width. Placement is stable: a new card goes to the
 * shortest column and never moves after that, and an update to a card moves
 * nothing but what is under it in its own column as it grows or shrinks. A
 * card that leaves the list fades out where it stands, then closes, and the
 * cards below it glide up once; when that leaves its column far shorter than
 * another, that column's bottom card moves over and fades in there, so no
 * column stands empty beside a stack. Only a change in the number of columns
 * lays the cards out afresh.
 */
export function HappyAgentActivityMasonry(props: HappyAgentActivityMasonryProps) {
    const [width, widthSet] = useState(0);
    const [heights, heightsSet] = useState<ReadonlyMap<string, number>>(() => new Map());
    const [placement, placementSet] = useState<Placement | null>(null);
    const columns = happyAgentActivityMasonryColumns(width);
    // The placement follows the list and the column count as they change, in
    // the render that sees the change, so no frame shows a card out of place.
    let current = placement;
    if (columns > 0 && (current === null || current.columns !== columns)) {
        current = placeAll(props.cards, columns, heights);
        placementSet(current);
    } else if (current !== null && current.cards !== props.cards) {
        current = placeChanged(current, props.cards, heights);
        placementSet(current);
    }
    const measure = (element: HTMLDivElement | null) => {
        if (element === null) return;
        // Read as it appears, before it is painted, and again whenever it is resized.
        const read = () => widthSet(element.clientWidth);
        read();
        const observer = new ResizeObserver(read);
        observer.observe(element);
        return () => observer.disconnect();
    };
    const cardMeasure = (id: string) => (element: HTMLDivElement | null) => {
        if (element === null) return;
        const read = () => {
            // A leaving card closes from the height it had; its shrinking is not its size.
            if (element.dataset.leaving !== undefined) return;
            const height = element.getBoundingClientRect().height;
            heightsSet((held) => (held.get(id) === height ? held : new Map(held).set(id, height)));
        };
        read();
        const observer = new ResizeObserver(read);
        observer.observe(element);
        // A leave the browser drops, such as on a page hidden mid-way, still
        // ends: the card goes. React has no handler for it.
        const canceled = (event: AnimationEvent) => {
            if (event.target === element) left(id);
        };
        element.addEventListener("animationcancel", canceled);
        return () => {
            observer.disconnect();
            element.removeEventListener("animationcancel", canceled);
        };
    };
    const left = (id: string) =>
        placementSet((held) =>
            held === null || !held.leaving.has(id) ? held : placeLeft(held, id, heights),
        );
    const contents = new Map(props.cards.map((card) => [card.id, card.content]));
    return (
        <div
            aria-label={props["aria-label"]}
            className={["happy-agent-activity-masonry", props.className].filter(Boolean).join(" ")}
            data-columns={columns}
            data-happy-desktop-ui="happy-agent-activity-masonry"
            data-testid={props["data-testid"]}
            ref={measure}
            role="list"
            style={props.style}
        >
            {current?.lanes.map((lane, index) => (
                <div
                    className="happy-agent-activity-masonry__lane"
                    data-happy-desktop-ui="happy-agent-activity-masonry-lane"
                    // The lanes are positions, not entities: the column count fixes them.
                    key={`lane:${String(index)}`}
                >
                    {lane.map((id) => {
                        const leaving = current.leaving.get(id);
                        const content = contents.get(id) ?? leaving;
                        const height = heights.get(id);
                        return (
                            <div
                                className="happy-agent-activity-masonry__card"
                                data-entering={current.entering.has(id) ? "" : undefined}
                                data-leaving={current.leaving.has(id) ? "" : undefined}
                                data-happy-desktop-ui="happy-agent-activity-masonry-card"
                                key={id}
                                onAnimationEnd={(event) => {
                                    if (
                                        event.target === event.currentTarget &&
                                        current.leaving.has(id)
                                    )
                                        left(id);
                                }}
                                ref={cardMeasure(id)}
                                role="listitem"
                                style={
                                    current.leaving.has(id) && height !== undefined
                                        ? ({
                                              "--happy-activity-leave-height": `${String(height)}px`,
                                          } as CSSProperties)
                                        : undefined
                                }
                            >
                                {content}
                            </div>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
