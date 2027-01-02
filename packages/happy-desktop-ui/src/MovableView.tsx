import {
    Activity,
    memo,
    use,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type Context,
    type ReactNode,
    type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { ConversationFileActionsContext } from "./FileMenu";
import { FileDownloadContext, FileRevealContext } from "./LinkContextMenu";
import { PeekLinksContext } from "./peekLinks";
import { WindowOverlayHostContext, WindowOverlayRetainedContext } from "./WindowOverlay";
import {
    movableViewHolds,
    MovableViewInsideContext,
    MovableViews,
    MovableViewsContext,
    type MovableViewEntry,
} from "./movableViews";

/**
 * What places under one host provide apart from one another. A movable view is
 * drawn by the host, so each is handed on from the place that shows it. A
 * context provided anywhere between the two has to be here, or in the host's
 * `contexts`.
 */
const PLACE_CONTEXTS = [
    ConversationFileActionsContext,
    FileDownloadContext,
    FileRevealContext,
    PeekLinksContext,
    WindowOverlayHostContext,
    WindowOverlayRetainedContext,
] as unknown as readonly Context<unknown>[];

const NO_CONTEXTS: readonly object[] = [];

/**
 * Hosts the views under it that can be moved as they are; see `MovableViews`.
 * `contexts` are the application's own React contexts that differ between its
 * places, the same list for as long as this is mounted.
 */
export function MovableViewsHost(props: {
    readonly contexts?: readonly object[];
    readonly children: ReactNode;
}) {
    const [views] = useState(
        () =>
            new MovableViews([
                ...PLACE_CONTEXTS,
                ...((props.contexts ?? NO_CONTEXTS) as unknown as readonly Context<unknown>[]),
            ]),
    );
    return (
        <MovableViewsContext value={views}>
            {props.children}
            <div
                data-happy-desktop-ui="movable-views-parking"
                hidden
                ref={(node) => views.parkingApply(node)}
            />
            <MovableViewsDrawn views={views} />
        </MovableViewsContext>
    );
}

function MovableViewsDrawn(props: { readonly views: MovableViews }) {
    const { views } = props;
    const entries = useSyncExternalStore(views.subscribe, views.get, views.get);
    return entries.map((entry) => (
        <MovableViewDrawnEntry contexts={views.contexts} entry={entry} key={entry.key} />
    ));
}

/* Memoized for a performance contract: one view drawn again, or another one
   beginning or ending, draws no other. */
const MovableViewDrawnEntry = memo(function MovableViewDrawnEntry(props: {
    readonly contexts: readonly Context<unknown>[];
    readonly entry: MovableViewEntry;
}) {
    const { contexts, entry } = props;
    const drawn = useSyncExternalStore(entry.subscribe, entry.get, entry.get);
    if (drawn.content === undefined) return null;
    // The same providers in the same order wherever it is shown, so going to
    // another place changes values and never the tree.
    const content = contexts.reduceRight<ReactNode>((children, PlaceContext, index) => {
        return <PlaceContext value={drawn.values[index]}>{children}</PlaceContext>;
    }, drawn.content);
    return createPortal(
        <MovableViewInsideContext value>
            <Activity mode={drawn.shown ? "visible" : "hidden"}>{content}</Activity>
        </MovableViewInsideContext>,
        entry.container,
    );
});

export interface MovableViewProps {
    /** Names the view among the window's; `MovableViews.move` gives it another place's name. */
    readonly id: string;
    /**
     * The view begins here and can be moved on. Elsewhere a view is drawn in
     * place as any other is, unless one was moved here.
     */
    readonly begins?: boolean;
    /** The view. Absent, a view moved here stays as it was until there is something to draw. */
    readonly children?: ReactNode;
    /** What the place shows with nothing to draw and no view moved here. */
    readonly fallback?: ReactNode;
}

/**
 * C-425 MovableView: a place for a view that can go from one part of the window
 * to another without being drawn anew, such as what a peek shows becoming a
 * tab. The two places give the view the same component; what differs between
 * them is only its props.
 */
export function MovableView(props: MovableViewProps) {
    const { id } = props;
    const views = use(MovableViewsContext);
    const held = useMovableViewHeld(id);
    if (views && (props.begins || held))
        return (
            <MovableViewSlot begins={props.begins === true} id={id} key={id} views={views}>
                {props.children}
            </MovableViewSlot>
        );
    return props.children ?? props.fallback;
}

/** Whether a view was moved to the place named `id`, and so is there to be shown. */
export function useMovableViewHeld(id: string | undefined): boolean {
    const views = use(MovableViewsContext);
    return useSyncExternalStore(
        views?.subscribe ?? subscribeNone,
        () => id !== undefined && views?.held(id) === true,
    );
}

/** Whether a view is on its way to the place named `id`, which can show it before anything of its own. */
export function useMovableViewArriving(id: string | undefined): boolean {
    const views = use(MovableViewsContext);
    return useSyncExternalStore(
        views?.subscribe ?? subscribeNone,
        () => id !== undefined && views?.arriving(id) === true,
    );
}

const subscribeNone = () => () => undefined;

function MovableViewSlot(props: {
    readonly begins: boolean;
    readonly children: ReactNode;
    readonly id: string;
    readonly views: MovableViews;
}) {
    const { begins, children, id, views } = props;
    const slot = useRef<HTMLDivElement>(null);
    const values: unknown[] = [];
    for (const context of views.contexts) values.push(use(context));
    // eslint-disable-next-line happy-react/no-layout-effect -- the view's box is moved by hand, in the commit that shows its place and before the paint
    useLayoutEffect(() => {
        const node = slot.current!;
        views.slotShow(id, node, begins);
        return () => views.slotLeave(node);
    }, [begins, id, views]);
    // eslint-disable-next-line happy-react/no-layout-effect -- the view is drawn by its host, which has to hear of each commit of its place before the paint
    useLayoutEffect(() => {
        views.slotDraw(id, slot.current!, children, values);
    });
    return <div className="happy-movable-view" ref={slot} />;
}

/**
 * Tells a layout of focus entering, and presses on, what a movable view in it
 * shows. React sends those to the view's host, past the layout it stands in.
 */
export function useMovableViewInput(
    root: RefObject<HTMLElement | null>,
    input: {
        readonly focused: (target: EventTarget | null) => void;
        readonly pressed: (target: EventTarget | null) => void;
    },
): void {
    const focused = useEffectEvent(input.focused);
    const pressed = useEffectEvent(input.pressed);
    // eslint-disable-next-line happy-react/no-layout-effect -- events of a view drawn by its host pass this layout by in React, and only the DOM brings them here
    useLayoutEffect(() => {
        const node = root.current;
        if (!node) return;
        const onFocus = (event: FocusEvent) => {
            if (movableViewHolds(event.target)) focused(event.target);
        };
        const onPress = (event: PointerEvent) => {
            if (movableViewHolds(event.target)) pressed(event.target);
        };
        node.addEventListener("focusin", onFocus, true);
        node.addEventListener("pointerdown", onPress, true);
        return () => {
            node.removeEventListener("focusin", onFocus, true);
            node.removeEventListener("pointerdown", onPress, true);
        };
    }, [root]);
}
