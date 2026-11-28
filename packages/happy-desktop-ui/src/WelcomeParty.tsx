import {
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
} from "react";
import { happyLogoBlackUrl } from "./assets";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { LiquidMetalMark } from "./LiquidMetalMark";
import { OnboardingSky } from "./OnboardingSky";
import { ThemeAppearanceContext } from "./ThemeScope";
import { WindowDragRegion } from "./TitleBar";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";
import { welcomePartyFigures, type WelcomePartyFigureName } from "./welcomePartyArt";

export interface WelcomePartySlide {
    readonly id: string;
    readonly title: string;
    readonly copy: string;
}

/** One of the two ways in: its card, its selling points, and the button that leaves. */
export interface WelcomePartySide {
    readonly title: string;
    /** A short tag after the title, such as "Beta". */
    readonly tag?: string;
    readonly subtitle: string;
    /** At least one. The first is shown first. */
    readonly slides: readonly WelcomePartySlide[];
    readonly actionLabel: string;
    readonly actionDisabled?: boolean;
    onAction(): void;
}

/** What is said in the room. Each array is one speech, a line per entry. */
export interface WelcomePartyStory {
    /** What he thinks by the wall, before anyone has moved him. */
    readonly thought: readonly string[];
    /** The nudge under that thought, and what the figure itself is called. */
    readonly hint: string;
    /** What he says on the way over, before he is put down. */
    readonly greeting: string;
    /** What he says once he is there. */
    readonly pitch: readonly string[];
    /** The party's hello. */
    readonly welcome: string;
    /** What the party says back to his pitch. */
    readonly reply: readonly string[];
    /** His last word. */
    readonly done: string;
}

export interface WelcomePartyProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** Happy on this computer, by yourself: the wall he starts at. */
    readonly local: WelcomePartySide;
    /** Happy Cloud, with a team: the party. */
    readonly cloud: WelcomePartySide;
    readonly story: WelcomePartyStory;
    /** Where he stands when the screen opens. A fixture passes `party` for the joined state. */
    readonly initialPlace?: "wall" | "party";
    /** A hidden, pointer-only fast triple click on the room itself. */
    readonly onSecretPress?: () => void;
}

type Side = "local" | "cloud";

/** The picture is drawn at 1.2× its own pixels on a 1440 × 900 room. */
const ART_SCALE = 1.2;
const ROOM_WIDTH = 1440;
const ROOM_HEIGHT = 900;
/** Where the room is split: the wall's 40% and the party's 60%. */
const DIVIDER_X = 577;
/** How far he walks, along the picture's own sloping floor line. */
const WALK_X = 478;
const WALK_Y = 38.8;
const WALKER_WIDTH = 168;
/** How long one selling point stays up. */
const ADVANCE_MS = 6000;
/** The last line of the conversation lands 9.4s after he is put down, and gets a beat. */
const STORY_MS = 12000;
/** Past the divider he can see them, and smiles. */
const SMILE_AT = 0.55;
/** Close enough to say hello, still in the air. */
const GREETING_AT = 0.8;
/** One slow rock from side to side for about every 200px he is carried. */
const STRIDE = 32;

/*
 * The floor is the picture's one floor line laid end to end, each piece
 * starting where the last one stopped, so the slope carries across the room.
 */
const FLOOR_PIECES = [0, 1, 2, 3, 4, 5] as const;
/* The wall's straight top 144 pixels, stacked upward: enough sky for the narrowest window. */
const WALL_RISES = [1, 2, 3, 4] as const;

/**
 * Keeps the room as large as the window allows. A ref callback rather than
 * CSS because a length cannot be divided into the unitless factor `scale`
 * wants; it sets the factor before the first paint and again on every resize,
 * and React releases the observer through the function it returns.
 */
function roomFit(element: HTMLDivElement) {
    const fit = () => {
        const scale = Math.min(
            element.clientWidth / ROOM_WIDTH,
            element.clientHeight / ROOM_HEIGHT,
        );
        element.style.setProperty("--happy-welcome-party-scale", String(scale > 0 ? scale : 1));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => {
        observer.disconnect();
    };
}

/**
 * C-358 WelcomeParty — the welcome as the "they don't know" party picture: he
 * stands by the wall on his own computer, the team is dancing on Happy Cloud,
 * and the two ways in are the two halves of the room.
 *
 * The card of the half he stands in is up, with its selling points and its
 * button. Pointing at the other half raises that card instead, which is only a
 * look: joining the party means carrying him there. He rocks a little while
 * carried, starts smiling once he is past the divider, says hello before he is
 * put down, and the conversation plays once he is. The party itself never
 * moves; the cards slide up in front of its legs the way the picture's edge
 * crops them.
 *
 * The room is the picture's own 1440 × 900 composition, scaled as one piece to
 * the window and pinned to its bottom-right corner, where the picture is cut
 * off. The sky, the wall line and the wall's card run on past the room's left
 * and top edges, so a window of another shape shows more sky rather than an
 * edge.
 *
 * It is always the night sky, whatever appearance the window is on: the
 * figures are white paper cut out of the picture, and they only read on it.
 *
 * Props only: the words and both exits are the app's.
 */
export function WelcomeParty(props: WelcomePartyProps) {
    const [progress, setProgress] = useState(props.initialPlace === "party" ? 1 : 0);
    const [drag, setDrag] = useState<{
        readonly startX: number;
        readonly startProgress: number;
        readonly travel: number;
    } | null>(null);
    const [hover, setHover] = useState<Side | null>(null);
    const [touched, setTouched] = useState(false);
    /** How many times he has been put down at the party, and when that telling ends. */
    const [story, setStory] = useState({ count: 0, endsAt: 0 });
    const room = useRef<HTMLDivElement>(null);

    const standing: Side = progress > 0.5 ? "cloud" : "local";
    // While he is carried the card under him is up; otherwise the one pointed
    // at, and with no pointer the one he stands in.
    const raised: Side = drag ? standing : (hover ?? standing);
    // Joining only counts once he has been put down.
    const place = drag ? undefined : standing;
    const carried = drag ? progress * WALK_X : 0;

    const settle = (from: number, to: 0 | 1) => {
        setProgress(to);
        setDrag(null);
        setHover(null);
        // Only arriving starts a telling; being put back down where he stood does not.
        if (to === 1 && from <= 0.5)
            setStory({ count: story.count + 1, endsAt: Date.now() + STORY_MS });
    };

    const sideAt = (clientX: number): Side | null => {
        const box = room.current?.getBoundingClientRect();
        if (!box || box.width === 0) return null;
        return clientX < box.left + (DIVIDER_X * box.width) / ROOM_WIDTH ? "local" : "cloud";
    };

    const roomPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (drag || event.pointerType === "touch") return;
        setHover(sideAt(event.clientX));
    };

    const walkerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setTouched(true);
        setDrag({
            startX: event.clientX,
            startProgress: progress,
            // His own box is the room's scale: 168 room pixels wide.
            travel:
                (WALK_X * event.currentTarget.getBoundingClientRect().width) / WALKER_WIDTH || 1,
        });
    };

    const walkerPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!drag) return;
        const next = drag.startProgress + (event.clientX - drag.startX) / drag.travel;
        setProgress(Math.max(0, Math.min(1, next)));
    };

    const walkerPointerEnd = () => {
        if (!drag) return;
        settle(drag.startProgress, progress > 0.5 ? 1 : 0);
    };

    const walkerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const to = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? 0 : undefined;
        if (to === undefined || drag) return;
        // Arrow keys would otherwise scroll whatever the room sits in.
        event.preventDefault();
        setTouched(true);
        settle(progress, to);
    };

    const secretPress = (event: MouseEvent<HTMLDivElement>) => {
        // The browser counts the clicks, so "fast" is whatever this machine calls a triple click.
        if (event.detail !== 3 || !(event.target instanceof Element)) return;
        if (event.target.closest("button, [role='slider']")) return;
        props.onSecretPress?.();
    };

    return (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a hidden, pointer-only gesture by design
        <div
            ref={roomFit}
            className={["happy-welcome-party", props.className].filter(Boolean).join(" ")}
            data-appearance="dark"
            data-backdrop="sky"
            data-dragging={drag ? "" : undefined}
            data-greeting={progress > GREETING_AT ? "" : undefined}
            data-happy-desktop-ui="welcome-party"
            data-place={place}
            data-raised={raised}
            data-smiling={progress > SMILE_AT ? "" : undefined}
            data-testid={props["data-testid"]}
            data-touched={touched ? "" : undefined}
            onClick={secretPress}
            onPointerLeave={() => {
                if (!drag) setHover(null);
            }}
            onPointerMove={roomPointerMove}
            style={props.style}
        >
            {/* The window has no native title bar behind this screen either. */}
            <WindowDragRegion />
            <ThemeAppearanceContext value="dark">
                <OnboardingSky appearance="dark" className="happy-welcome-party__sky" />
            </ThemeAppearanceContext>

            <div
                ref={room}
                className="happy-welcome-party__room"
                data-happy-desktop-ui="welcome-party-room"
            >
                <div aria-hidden="true" className="happy-welcome-party__scenery">
                    {/* The wall's straight top stretch again above the room, for a window taller than it. */}
                    {WALL_RISES.map((rise) => (
                        <Figure
                            key={rise}
                            crop={[83, 3, 3, 144]}
                            left={129.6}
                            line
                            name="wall"
                            top={17.6 - rise * 172.8}
                        />
                    ))}
                    <Figure left={129.6} line name="wall" top={16.4} />
                    {/* The picture's wall stops at his elbow; its own lower stretch covers the gap he leaves. */}
                    <Figure
                        className="happy-welcome-party__wall-patch"
                        crop={[86, 250, 7, 110]}
                        left={133.2}
                        line
                        name="wall"
                        top={194}
                    />
                    {FLOOR_PIECES.map((piece) => (
                        <Figure
                            key={piece}
                            left={297.6 + piece * 221.8}
                            line
                            name="floor"
                            top={545.6 + piece * 18}
                        />
                    ))}
                    {/* The left couple is cut off by the picture's edge, so it stands behind the right couple, which hides that edge. */}
                    <Figure flip left={765} name="couple2" top={515} />
                    <Figure left={1083.6} name="couple1" top={178} />
                </div>

                <p className="happy-welcome-party__say" data-line="welcome">
                    {props.story.welcome}
                </p>
                <p className="happy-welcome-party__say" data-line="reply">
                    <Lines lines={props.story.reply} />
                </p>

                <div
                    aria-label={props.story.hint}
                    aria-orientation="horizontal"
                    aria-valuemax={1}
                    aria-valuemin={0}
                    aria-valuenow={standing === "cloud" ? 1 : 0}
                    aria-valuetext={standing === "cloud" ? props.cloud.title : props.local.title}
                    className="happy-welcome-party__walker"
                    data-happy-desktop-ui="welcome-party-walker"
                    onKeyDown={walkerKeyDown}
                    onPointerCancel={walkerPointerEnd}
                    onPointerDown={walkerPointerDown}
                    onPointerMove={walkerPointerMove}
                    onPointerUp={walkerPointerEnd}
                    role="slider"
                    style={
                        {
                            // Down the picture's own floor line, which slopes.
                            "--happy-welcome-party-walk-x": `${(progress * WALK_X).toFixed(2)}px`,
                            "--happy-welcome-party-walk-y": `${(progress * WALK_Y).toFixed(2)}px`,
                            // Long, lazy strides, and only while he is carried.
                            "--happy-welcome-party-rock": drag
                                ? (Math.sin(carried / STRIDE) * 1.6).toFixed(2)
                                : 0,
                            "--happy-welcome-party-bob": drag
                                ? (-Math.abs(Math.sin(carried / STRIDE)) * 2).toFixed(2)
                                : 0,
                        } as CSSProperties
                    }
                    tabIndex={0}
                >
                    <div aria-hidden="true" className="happy-welcome-party__body">
                        <Figure left={0} name="guy" top={0} />
                        <Figure
                            className="happy-welcome-party__smile"
                            left={0}
                            name="guySmile"
                            top={0}
                        />
                    </div>
                    <p className="happy-welcome-party__say" data-line="thought">
                        <Lines lines={props.story.thought} />
                    </p>
                    <p aria-hidden="true" className="happy-welcome-party__say" data-line="hint">
                        {props.story.hint}
                    </p>
                    <p className="happy-welcome-party__say" data-line="greeting">
                        {props.story.greeting}
                    </p>
                    <p className="happy-welcome-party__say" data-line="pitch">
                        <Lines lines={props.story.pitch} />
                    </p>
                    <p className="happy-welcome-party__say" data-line="done">
                        {props.story.done}
                    </p>
                </div>

                <div aria-hidden="true" className="happy-welcome-party__divider" />

                <Card
                    content={props.local}
                    cycling={raised === "local" && !drag}
                    holdUntil={0}
                    onFocus={() => setHover("local")}
                    raised={raised === "local"}
                    side="local"
                />
                <Card
                    // A new telling starts the selling points over, behind the conversation.
                    key={story.count}
                    content={props.cloud}
                    cycling={raised === "cloud" && !drag}
                    // They hold still until the conversation at the party has played out.
                    holdUntil={place === "cloud" ? story.endsAt : 0}
                    onFocus={() => setHover("cloud")}
                    raised={raised === "cloud"}
                    side="cloud"
                />
            </div>
        </div>
    );
}

/** One speech, a line per entry. */
function Lines(props: { readonly lines: readonly string[] }) {
    return props.lines.map((line, position) => (
        // A speech's lines have no identity but their order, and never reorder.
        <span key={position} className="happy-welcome-party__say-line">
            {line}
        </span>
    ));
}

/**
 * One figure of the picture, at the picture's own pixels × 1.2. A `line` is
 * part of the room and is drawn in the sky's foreground; anything else is
 * black ink on its own white paper.
 */
function Figure(props: {
    readonly className?: string;
    /** A window onto the figure, in the picture's coordinates: x, y, width, height. */
    readonly crop?: readonly [number, number, number, number];
    readonly flip?: boolean;
    readonly left: number;
    readonly line?: boolean;
    readonly name: WelcomePartyFigureName;
    readonly top: number;
}) {
    const figure = welcomePartyFigures[props.name];
    const [x, y, width, height] = props.crop ?? [figure.x, figure.y, figure.width, figure.height];
    return (
        <svg
            aria-hidden="true"
            className={["happy-welcome-party__figure", props.className].filter(Boolean).join(" ")}
            data-cropped={props.crop ? "" : undefined}
            data-flip={props.flip ? "" : undefined}
            data-line={props.line ? "" : undefined}
            height={height * ART_SCALE}
            style={{ left: `${props.left}px`, top: `${props.top}px` }}
            viewBox={`${x} ${y} ${width} ${height}`}
            width={width * ART_SCALE}
        >
            {figure.fill ? <path className="happy-welcome-party__paper" d={figure.fill} /> : null}
            <path className="happy-welcome-party__ink" d={figure.ink} />
            {figure.soft ? (
                <path className="happy-welcome-party__ink-soft" d={figure.soft} />
            ) : null}
        </svg>
    );
}

function Card(props: {
    readonly content: WelcomePartySide;
    /** Its selling points advance only while it is up and he is not being carried. */
    readonly cycling: boolean;
    /** A time before which the first selling point stays put. */
    readonly holdUntil: number;
    readonly raised: boolean;
    readonly side: Side;
    onFocus(): void;
}) {
    const [index, setIndex] = useState(0);
    const reducedMotion = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        () => true,
    );
    const count = props.content.slides.length;
    // A deck that shrank under a live index would otherwise point past its end.
    const activeIndex = index < count ? index : 0;

    // eslint-disable-next-line happy-react/no-layout-effect -- the auto-advance timeout is an imperative browser resource with no declarative or event-driven equivalent
    useLayoutEffect(() => {
        if (!props.cycling || reducedMotion || count < 2) return;
        const timer = globalThis.setTimeout(
            () => {
                setIndex((activeIndex + 1) % count);
            },
            Math.max(ADVANCE_MS, props.holdUntil - Date.now()),
        );
        return () => {
            globalThis.clearTimeout(timer);
        };
    }, [activeIndex, count, props.cycling, props.holdUntil, reducedMotion]);

    return (
        <section
            aria-label={props.content.title}
            className="happy-welcome-party__card"
            data-happy-desktop-ui="welcome-party-card"
            data-raised={props.raised ? "" : undefined}
            data-side={props.side}
            onFocus={props.onFocus}
        >
            <div aria-hidden="true" className="happy-welcome-party__card-back" />
            <div className="happy-welcome-party__card-head">
                {props.side === "cloud" ? (
                    <LiquidMetalMark
                        className="happy-welcome-party__cloud-mark"
                        moving={false}
                        size={64}
                    />
                ) : (
                    <span aria-hidden="true" className="happy-welcome-party__app-mark">
                        <img alt="" draggable={false} src={happyLogoBlackUrl} />
                    </span>
                )}
                <div className="happy-welcome-party__card-name">
                    <h1 className="happy-welcome-party__card-title">
                        {props.content.title}
                        {props.content.tag ? (
                            <span aria-hidden="true" className="happy-welcome-tag">
                                <Badge label={props.content.tag} variant="outline" />
                            </span>
                        ) : null}
                    </h1>
                    <p className="happy-welcome-party__card-subtitle">{props.content.subtitle}</p>
                </div>
            </div>

            <div className="happy-welcome-party__slides">
                {props.content.slides.map((slide, position) => (
                    <div
                        key={slide.id}
                        aria-hidden={position === activeIndex ? undefined : "true"}
                        className="happy-welcome-party__slide"
                        data-active={position === activeIndex ? "" : undefined}
                    >
                        <h2 className="happy-welcome-party__slide-title">{slide.title}</h2>
                        <p className="happy-welcome-party__slide-copy">{slide.copy}</p>
                    </div>
                ))}
            </div>

            {count > 1 ? (
                <div className="happy-welcome-party__dots">
                    {props.content.slides.map((slide, position) => (
                        <button
                            key={slide.id}
                            aria-label={slide.title}
                            aria-pressed={position === activeIndex ? "true" : "false"}
                            className="happy-welcome-party__dot"
                            data-active={position === activeIndex ? "" : undefined}
                            onClick={() => setIndex(position)}
                            type="button"
                        >
                            <span className="happy-welcome-party__dot-mark" />
                        </button>
                    ))}
                </div>
            ) : null}

            <Button
                className="happy-welcome-party__action"
                disabled={props.content.actionDisabled}
                onClick={props.content.onAction}
                size="large"
            >
                {props.content.actionLabel}
            </Button>
        </section>
    );
}
