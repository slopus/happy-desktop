import {
    Children,
    createContext,
    useContext,
    useId,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import { Button } from "../Button";
import { CodeBlock } from "../CodeBlock";
import { ComputerNamesContext } from "../computerNames";
import { CopyButton } from "../CopyButton";
import { Lightbox, type LightboxProps } from "../Lightbox";
import { Modal } from "../Modal";
import { ModalOverlay } from "../ModalOverlay";
import { thumbhashDataUrl } from "../thumbhashDataUrl";
import { genUiGridExtents, genUiGridTemplate, type GenUiGridExtents } from "./genUiGridColumns";
import { GenUiIcon } from "./GenUiIcon";
import { genUiFill, genUiInk, genUiInkLabel, genUiMarkerTones, genUiText } from "./genUiTheme";
import { GenUiPlot } from "./GenUiPlot";
import { GenUiInputView } from "./GenUiInputView";
import { SetupActivityContext, type SetupActivity, type SetupOption } from "../SetupActivity";
import { genUiSetupOptions } from "./genUiSetupOptions";
import { GenUiFormContext, type GenUiFormHost, type GenUiFormView } from "./genUiFormContext";
import {
    genUiFormCollect,
    genUiFormDraftFromAnswer,
    genUiFormDraftOf,
    genUiFormInputs,
} from "./genUiForm";
import type { HappyAgentGenUiActionResult, HappyAgentWidgetMedia } from "happy-desktop-state";
import { GenUiHtmlView } from "./GenUiHtmlView";
import { GenUiMovingPicture, usePictureBytes } from "./GenUiMovingPicture";
import {
    genUiMaxHeights,
    type GenUiAction,
    type GenUiIconName,
    type GenUiActionType,
    type GenUiInputImage,
    type GenUiBox,
    type GenUiButton,
    type GenUiGrid,
    type GenUiImage,
    type GenUiMarker,
    type GenUiPress,
    type GenUiRenderDocument,
    type GenUiRenderNode,
    type GenUiScroll,
    type GenUiSpark,
    type GenUiText,
    type GenUiViewerItem,
    type GenUiShape,
} from "./genUiRender";
import { t } from "happy-desktop-i18n";

/*
 * GenUiRenderView draws a Gen UI render document: fifteen primitives whose
 * roles, gaps and shapes map onto the app's own type, spacing and surfaces
 * (styles/gen-ui.css), and whose tones and colours are the shared Gen UI
 * theme, painted inline from genUiTheme.ts. The document carries no dimensions; every
 * number here is the desktop's.
 *
 * A renderer never runs an action. It tells the host `(elementKey, action)`
 * and the host decides. Picture loading goes through the host too: a `file` is
 * a path in the artifact, and only the host knows its authenticated address.
 */

export type GenUiActionHandler = (elementKey: string, action: GenUiAction) => void | Promise<void>;

export type GenUiRenderViewProps = {
    readonly inlineKey?: string | undefined;
    readonly document: GenUiRenderDocument;
    /**
     * Told when the person activates an interactive element. A returned
     * promise holds that control pressed until it settles, so the action
     * cannot be triggered twice while the host is handling it.
     */
    readonly onAction?: GenUiActionHandler;
    /** Which kinds of action the host can run; the others are drawn unavailable. */
    readonly actionsSupported?: ReadonlySet<GenUiActionType>;
    /** Which of the others are unavailable only because the reader may not write here. */
    readonly actionsViewOnly?: ReadonlySet<GenUiActionType>;
    /**
     * Taps a handler of the widget script that made this document. Given only
     * while that script runs, it alone makes the `widget.tap` tool action
     * available; every other `tool` action stays with `actionsSupported`.
     */
    readonly onWidgetTap?: (handler: number) => void;
    /**
     * Elements whose action the host has finished for good, such as a secret
     * form that was saved: drawn done and never offered again.
     */
    readonly settled?: ReadonlySet<string>;
    /** Elements' action results by key: drawn done or failed, and still acting. */
    readonly results?: ReadonlyMap<string, HappyAgentGenUiActionResult>;
    /**
     * Live handbook diffs by the key of the code element each replaces: given
     * the element as drawn, which it shows until the diff is read.
     */
    readonly handbookPreviews?: ReadonlyMap<string, (fallback: ReactNode) => ReactNode>;
    /** The address of one of the artifact's files, through the host's file route. */
    readonly fileUrl: (path: string) => string;
    /** A widget's files, which stand in place of `fileUrl` and alone draw its web pages. */
    readonly media?: HappyAgentWidgetMedia;
    /** The public address of the server the widget is on; the window's own when absent. */
    readonly serverUrl?: string;
    /** Names the place this is drawn at: its web pages keep running while it is away, and come back to it. */
    readonly frameOwner?: string;
    /**
     * Told when the person taps an image that opens the viewer. The viewer is
     * not an action: when the host takes this, it owns the viewer; without it
     * the view opens its own over the window.
     */
    readonly onViewerOpen?: (elementKey: string, group: string, index: number) => void;
    /**
     * The document's form, when it holds inputs or a `submit`: its state and
     * how to send it. Without it inputs are read-only and `submit` disabled.
     */
    readonly form?: GenUiFormHost;
    /** Holds every loop on one frame, for fixtures and screenshots. */
    readonly still?: boolean;
    /**
     * Draws the whole document in one card's frame, whatever its root is. A
     * root card then keeps its content but not a second frame.
     */
    readonly framed?: boolean;
    /**
     * The host draws the card's frame around the document itself, such as an
     * activity card: a root card keeps its content but not a frame of its own.
     */
    readonly inCard?: boolean;
};

/** Where "regular" layouts begin, in CSS pixels of the document's own width. */
const REGULAR_MIN_WIDTH = 560;

const ALL_ACTIONS: ReadonlySet<GenUiActionType> = new Set([
    "message",
    "open",
    "open_link",
    "copy",
    "tool",
    "secret",
    "cluster_secret",
    "plugin",
    "billing",
    "compute_approval",
    "team_computers",
]);

/** The handler a widget script's button names; undefined for every other action. */
function genUiWidgetTapHandler(action: GenUiAction): number | undefined {
    if (action.type !== "tool" || action.name !== "widget.tap") return undefined;
    const handler = action.input?.handler;
    return typeof handler === "number" && Number.isSafeInteger(handler) ? handler : undefined;
}

type Host = {
    readonly setup?: {
        activity: SetupActivity;
        card: string;
        options: ReadonlyMap<string, SetupOption>;
    };
    readonly act: (elementKey: string, action: GenUiAction) => Promise<void>;
    readonly supported: (action: GenUiAction) => boolean;
    /** Whether an action that is not supported would be, for who may write here. */
    readonly viewOnly: (action: GenUiAction) => boolean;
    /** Runs a widget script's own action; undefined for every other one. */
    readonly widgetTap: (action: GenUiAction) => (() => void) | undefined;
    readonly fileUrl: (path: string) => string;
    readonly media?: HappyAgentWidgetMedia;
    readonly serverUrl?: string;
    readonly frameOwner?: string;
    readonly still: boolean;
    readonly compact: boolean;
    readonly viewerOpen: (
        elementKey: string,
        viewer: NonNullable<GenUiImage["viewer"]>,
        opener: HTMLButtonElement,
    ) => void;
    /** Single-choice groups: the key picked in each group so far. */
    readonly picked: ReadonlyMap<string, string>;
    readonly pick: (group: string, elementKey: string) => void;
    /** Lets a group's pick go when its action did not run, so the group can be answered. */
    readonly unpick: (group: string, elementKey: string) => void;
    readonly settled: ReadonlySet<string>;
    readonly results: ReadonlyMap<string, HappyAgentGenUiActionResult>;
    readonly handbookPreviews?: ReadonlyMap<string, (fallback: ReactNode) => ReactNode>;
};

const HostContext = createContext<Host>({
    act: async () => {},
    supported: () => true,
    viewOnly: () => false,
    widgetTap: () => undefined,
    fileUrl: (path) => path,
    still: false,
    compact: false,
    viewerOpen: () => {},
    picked: new Map(),
    pick: () => {},
    unpick: () => {},
    settled: new Set(),
    results: new Map(),
});

/**
 * Whether the tappable row being drawn has run its action or is its group's
 * pick: its chevron is then drawn as a check, the mark a button leads with.
 */
const PressMarkContext = createContext(false);

/** Whether a box is inside a card, so a nested card drops its frame. */
const InCardContext = createContext(false);

/**
 * Whether text sits beside fixed text in a row: there an identifier may break
 * after its `_`s, so its narrowest readable width is its widest piece.
 */
const KeyContext = createContext(false);

/** A break allowed after each `_` between two letters or digits (`STRIPE_SECRET_KEY`). */
function underscoreBreaks(text: string): ReactNode {
    const pieces = text.split(/(?<=[\p{L}\p{N}]_)(?=[\p{L}\p{N}])/u);
    if (pieces.length === 1) return text;
    return pieces.flatMap((piece, index) => (index === 0 ? [piece] : [<wbr key={index} />, piece]));
}

/**
 * A row holding fixed text, which stacks its children when the fixed text
 * would leave a sibling narrower than its widest piece (gen-ui.css).
 */
function keyRow(node: GenUiBox): boolean {
    return (
        node.direction === "row" &&
        !node.wrap &&
        !node.equal &&
        node.divide === "none" &&
        node.children.some((child) => child.type === "text" && child.fixed)
    );
}

/** The mark a plugin or secret button leads with, so its outcome takes the same slot. */
const ACTION_GLYPHS: Partial<Record<GenUiActionType, GenUiIconName>> = {
    plugin: "link",
    secret: "lock",
    cluster_secret: "lock",
};
/** What a button that runs on the server's answer says when it is refused without one. */
function approvalRefused(type: GenUiActionType): string | undefined {
    const words = t().conversation.genUiRender.approvalRefused;
    if (type === "handbook_apply") return words.handbookApply;
    if (type === "compute_approval") return words.computeApproval;
    return undefined;
}
/** Where an `open_link` opens, which its label, an agent's words, need not say. */
function useLinkWhere(action: GenUiAction | undefined) {
    const computers = useContext(ComputerNamesContext);
    if (action?.type !== "open_link") return undefined;
    const words = t().app.links;
    const computer = computers?.get(action.link.computerId) ?? words.unknownComputer;
    return {
        computer,
        address: words.addressOnComputer({ address: action.link.url, computer }),
    };
}

/** What a decided `compute_approval` button says in place of its label. */
function computeDecisionLabel(decision: "approved" | "denied"): string {
    const words = t().conversation.genUiRender;
    return decision === "approved" ? words.approved : words.denied;
}
/** The one group a join card's answers share, apart from any the document names. */
const COMPUTE_ANSWER_GROUP = "\u0000compute_approval";
const NONE_SETTLED: ReadonlySet<string> = new Set();
const NO_RESULTS: ReadonlyMap<string, HappyAgentGenUiActionResult> = new Map();

/* ---- Pressed state ---------------------------------------------------------- */

type Press = "idle" | "pending" | "done";

/** How long a handled action keeps its done mark before the control is offered again. */
const DONE_MS = 1_600;

/**
 * One activatable element's state: held while the host handles its action,
 * then done for a moment. In a single-choice group the first pick sticks, and
 * every other member of the group is disabled. The pick is taken at the press,
 * so no second member can be pressed while the host works, and is let go when
 * the host refuses: an action that did not run never reads as the choice made.
 */
function useActivation(
    elementKey: string,
    action: GenUiAction | undefined,
    given: string | undefined,
) {
    const host = useContext(HostContext);
    const tap = action && host.widgetTap(action);
    /* A join card's answers are one choice whatever the document says: while one is
       on its way the others wait, and a refusal lets them all go again. A script's
       button is tapped as often as the person likes, so it is never a pick. */
    const group =
        action?.type === "compute_approval" ? COMPUTE_ANSWER_GROUP : tap ? undefined : given;
    const form = useContext(GenUiFormContext);
    const [pressed, setPress] = useState<Press>("idle");
    const [refusal, setRefusal] = useState<string>();
    /* A submission on its way is the form's state, whatever pressed it. */
    const press: Press =
        pressed === "idle" && action?.type === "submit" && form?.sending === elementKey
            ? "pending"
            : pressed;
    /* A `submit` runs while its form is open; once answered, the element that sent it
       stays marked, and every one is drawn disabled. */
    const submit = action?.type === "submit";
    const sent = submit && form?.chosen === elementKey;
    const supported =
        action !== undefined &&
        (submit
            ? form !== undefined &&
              (form.closed ||
                  (form.open && (form.sending === undefined || form.sending === elementKey)))
            : tap !== undefined || host.supported(action));
    const picked = group === undefined ? undefined : host.picked.get(group);
    /* The server's newest answer settles a join card, decided or refused: only the
       element it names shows it, and every answer rests. */
    const answered =
        action?.type === "compute_approval"
            ? [...host.results.values()].reduce<HappyAgentGenUiActionResult | undefined>(
                  (newest, told) =>
                      told.kind === "compute_approval" && (!newest || told.at > newest.at)
                          ? told
                          : newest,
                  undefined,
              )
            : undefined;
    const decided = answered !== undefined;
    const result =
        action?.type === "compute_approval"
            ? answered?.element === elementKey
                ? answered.outcome
                : undefined
            : host.results.get(elementKey)?.outcome;
    /* A join card's pick marks the answer only until the server says which stands. */
    const chosen =
        answered !== undefined
            ? answered.element === elementKey && answered.outcome.type === "success"
            : (picked !== undefined && picked === elementKey) ||
              host.settled.has(elementKey) ||
              sent;
    const disabled =
        !supported ||
        (submit && form?.open !== true) ||
        (picked !== undefined && !chosen) ||
        decided ||
        (action?.type === "handbook_apply" && result?.type === "success");
    const failure = result?.type === "failure" ? result : undefined;
    /* Why the host does not run the element's action, when it does not. */
    const unsupported = supported
        ? undefined
        : action && host.viewOnly(action)
          ? t().documents.viewOnly
          : t().conversation.genUiRender.notSupported;
    const made = chosen && action?.type !== "plugin" && result === undefined;
    const setup = host.setup;
    const option = setup?.options.get(elementKey);
    const setupRef =
        setup && option && !disabled && !made && press === "idle"
            ? (button: HTMLButtonElement | null) =>
                  button ? setup.activity.optionObserve(setup.card, option, button) : undefined
            : undefined;
    const run = () => {
        // A plugin element or one with a result still acts; every other choice is made once.
        if (!action || disabled || press !== "idle" || made) return;
        if (setup && option) setup.activity.optionClicked(setup.card, option);
        // The script answers by drawing: no pending or done mark holds the next tap back.
        if (tap) {
            tap();
            return;
        }
        if (group !== undefined) host.pick(group, elementKey);
        setRefusal(undefined);
        setPress("pending");
        host.act(elementKey, action).then(
            () => {
                setPress("done");
                setTimeout(() => setPress("idle"), DONE_MS);
            },
            (error: unknown) => {
                if (group !== undefined) host.unpick(group, elementKey);
                const refused = approvalRefused(action.type);
                if (refused !== undefined)
                    setRefusal(error instanceof Error ? error.message : refused);
                setPress("idle");
            },
        );
    };
    return {
        press,
        setupRef,
        run,
        disabled,
        chosen,
        supported,
        unsupported,
        result,
        failure,
        refusal,
        refusalClear: () => setRefusal(undefined),
    };
}

/* ---- Text ------------------------------------------------------------------ */

function TextView(props: { node: GenUiText }) {
    const { node } = props;
    const host = useContext(HostContext);
    const key = useContext(KeyContext);
    return (
        <p
            className="gen-ui-text"
            data-align={node.align}
            data-fixed={node.fixed ? "" : undefined}
            data-overflow={node.overflow}
            data-role={node.role}
            data-tone={node.tone}
            style={node.tone ? { color: genUiText(node.tone) } : undefined}
        >
            {node.spans.map((span, index) => {
                let body: ReactNode = key ? underscoreBreaks(span.text) : span.text;
                if (span.code) body = <code className="gen-ui-inline-code">{body}</code>;
                if (span.emphasis) body = <em>{body}</em>;
                if (span.strong) body = <strong>{body}</strong>;
                const link = span.link;
                if (link !== undefined)
                    body = (
                        <a
                            className="gen-ui-link"
                            href={link}
                            onClick={(event) => {
                                event.preventDefault();
                                void host.act(node.key, { type: "open", url: link });
                            }}
                        >
                            {body}
                        </a>
                    );
                return <span key={index}>{body}</span>;
            })}
        </p>
    );
}

/* ---- Media ----------------------------------------------------------------- */

function Picture(props: { node: GenUiImage }) {
    const { node } = props;
    const host = useContext(HostContext);
    const placeholder = thumbhashDataUrl(node.thumbhash);
    const viewer = node.viewer;
    const held = host.media?.picture(node.file);
    const bytes = usePictureBytes(held);
    // Until a widget's picture is here its thumbhash stands alone.
    const url = held ? bytes?.url : host.fileUrl(node.file);
    const picture = (
        <span
            className="gen-ui-image"
            data-happy-desktop-ui="gen-ui-image"
            data-max-height={node.maxHeight}
            data-role={node.role}
            data-shape={node.shape}
            style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}
        >
            <span aria-hidden="true" className="gen-ui-image__glyph">
                <GenUiIcon name="image" size={20} />
            </span>
            {node.animate && host.media && held && bytes ? (
                <GenUiMovingPicture
                    alt={node.alt}
                    animate={node.animate}
                    bytes={bytes}
                    still={host.still}
                    pictureKey={`${host.media.widgetId} ${held.digest}`}
                />
            ) : url !== undefined ? (
                <img
                    alt={node.alt}
                    decoding="async"
                    draggable={false}
                    height={node.height}
                    loading="lazy"
                    onError={(event) => {
                        event.currentTarget.dataset.failed = "";
                    }}
                    src={url}
                    width={node.width}
                />
            ) : null}
            {node.overlay !== undefined ? (
                <span className="gen-ui-image__overlay">{node.overlay}</span>
            ) : null}
        </span>
    );
    if (!viewer) return picture;
    return (
        <button
            aria-label={node.alt}
            className="gen-ui-image-open"
            data-max-height={node.maxHeight}
            data-role={node.role}
            data-shape={node.shape}
            onClick={(event) => host.viewerOpen(node.key, viewer, event.currentTarget)}
            type="button"
        >
            {picture}
        </button>
    );
}

/* ---- Containers ------------------------------------------------------------ */

/* Width over height of a tile of each shape, as `gen-ui.css` draws it. */
const shapeRatio = { landscape: 3 / 2, square: 1, portrait: 3 / 4 } as const;

/**
 * The width at which a mosaic of `count` tiles stands `height` tall, its 2px
 * seams included: a capped mosaic narrows to it, so its tiles keep their shape.
 */
function mosaicWidth(count: number, shape: GenUiShape, height: number): number {
    const ratio = shapeRatio[shape];
    if (count <= 1) return height * (shape === "landscape" ? 16 / 9 : ratio);
    if (count === 2) return height * 2 * ratio + 2;
    // The large tile is 4:3 and two thirds of the row.
    if (count === 3) return height * 2 + 2;
    if (count === 4) return (height - 2) * ratio + 2;
    // Two tiles over three: (w - 2) / 2 and (w - 4) / 3 wide.
    return ((height - 2) * 6 * ratio + 14) / 5;
}

/**
 * The tiles of a mosaic by count: 1 alone, 2 side by side, 3 one large beside
 * two stacked, 4 as 2 × 2, 5 as two over three. The compiler gives the tiles;
 * this arrangement is the platform's.
 */
function Mosaic(props: { node: GenUiBox; tiles: readonly ReactNode[] }) {
    const { node, tiles } = props;
    const first = node.children[0];
    const maxWidth =
        node.maxHeight && first?.type === "image"
            ? mosaicWidth(tiles.length, first.shape, genUiMaxHeights[node.maxHeight])
            : undefined;
    const rows =
        tiles.length >= 5
            ? [tiles.slice(0, 2), tiles.slice(2, 5)]
            : tiles.length === 4
              ? [tiles.slice(0, 2), tiles.slice(2, 4)]
              : [tiles];
    return (
        <div
            className="gen-ui-mosaic"
            data-count={Math.min(tiles.length, 5)}
            data-happy-desktop-ui="gen-ui-mosaic"
            style={maxWidth === undefined ? undefined : { maxWidth }}
        >
            {tiles.length === 3 ? (
                <div className="gen-ui-mosaic__row" data-layout="feature">
                    <div className="gen-ui-mosaic__cell" data-span="2">
                        {tiles[0]}
                    </div>
                    <div className="gen-ui-mosaic__column">
                        <div className="gen-ui-mosaic__cell">{tiles[1]}</div>
                        <div className="gen-ui-mosaic__cell">{tiles[2]}</div>
                    </div>
                </div>
            ) : (
                rows.map((row, index) => (
                    <div className="gen-ui-mosaic__row" key={index}>
                        {row.map((tile, cell) => (
                            <div className="gen-ui-mosaic__cell" key={cell}>
                                {tile}
                            </div>
                        ))}
                    </div>
                ))
            )}
        </div>
    );
}

/** Whether a row holds a `submit` element of its own. */
function submitsIn(node: GenUiBox): boolean {
    return node.children.some(
        (child) =>
            (child.type === "button" || child.type === "press") && child.action?.type === "submit",
    );
}

/** Where the form's status is said: its `submit` row, else the first input's label line. */
function noteHolderOf(root: GenUiRenderNode | undefined, first: string | undefined) {
    let actions = false;
    const visit = (node: GenUiRenderNode) => {
        if (actions) return;
        if (node.type === "box" && node.role === "actions" && submitsIn(node)) actions = true;
        else if (node.type === "switch") {
            if (node.regular) visit(node.regular);
            if (node.compact) visit(node.compact);
        } else if ("children" in node) node.children.forEach(visit);
    };
    if (root) visit(root);
    return actions ? "actions" : first;
}

/* A divided row that is itself a pressable item gives its padding to the press. */
function pressRole(node: GenUiRenderNode | undefined) {
    return node?.type === "press" ? node.role : undefined;
}

function BoxView(props: { node: GenUiBox }) {
    const { node } = props;
    const inCard = useContext(InCardContext);
    const form = useContext(GenUiFormContext);
    const stacks = keyRow(node);
    const children = node.children.map((child) =>
        stacks && !(child.type === "text" && child.fixed) ? (
            <KeyContext key={child.key} value>
                <Node node={child} />
            </KeyContext>
        ) : (
            <Node key={child.key} node={child} />
        ),
    );
    /* A mosaic of pictures is laid out here by count. An older compiler sent
       its rows as boxes; those are drawn as the boxes they are. */
    if (node.role === "mosaic" && node.children.every((child) => child.type === "image"))
        return <Mosaic node={node} tiles={children} />;
    /* Hairlines between children are drawn by a cell around each child, so the
       line can stop at the shared leading column. */
    const cells =
        node.divide === "none"
            ? node.equal
                ? Children.map(children, (child) => (
                      <div className="gen-ui-box__share">{child}</div>
                  ))
                : children
            : children.map((child, index) => (
                  <div
                      className="gen-ui-box__divided"
                      data-press={pressRole(node.children[index])}
                      key={node.children[index]?.key}
                  >
                      {child}
                  </div>
              ));
    const nested = node.role === "card" && inCard;
    /* The form's status sits in its `submit` row, in a box held from the start. */
    const note =
        form?.noteHolder === "actions" && node.role === "actions" && submitsIn(node) ? (
            <p
                className="gen-ui-form-note"
                data-tone={form.note?.tone}
                role={form.note?.tone === "danger" ? "alert" : "status"}
                title={form.note?.text}
            >
                {form.note?.text}
            </p>
        ) : null;
    const box = (
        <div
            className="gen-ui-box"
            data-align={node.align}
            data-direction={node.direction}
            data-divide={node.divide}
            data-equal={node.equal ? "" : undefined}
            data-flush={node.role === "card" && node.flush ? "" : undefined}
            data-gap={node.gap}
            data-grow={node.grow ? "" : undefined}
            data-happy-desktop-ui={`gen-ui-box-${node.role}`}
            data-justify={node.justify}
            data-leading={node.leading}
            data-nested={nested ? "" : undefined}
            data-role={node.role}
            data-stacks={stacks ? "" : undefined}
            data-tone={node.role === "notice" ? (node.tone ?? "neutral") : undefined}
            style={
                node.role === "notice"
                    ? { background: genUiFill(node.tone ?? "neutral") }
                    : undefined
            }
            data-wrap={node.wrap ? "" : undefined}
            role={node.role === "notice" ? "note" : undefined}
        >
            {cells}
            {note}
        </div>
    );
    return node.role === "card" ? <InCardContext value>{box}</InCardContext> : box;
}

function GridView(props: { node: GenUiGrid }) {
    const { node } = props;
    const count = node.columns.length;
    return (
        <div
            className="gen-ui-grid"
            data-density={node.density}
            data-divide={node.divide ? "" : undefined}
            data-happy-desktop-ui="gen-ui-grid"
            ref={(element) => {
                if (!element) return;
                /* Columns are shared out from what the cells hold, measured
                   once they are laid out, before the first paint; a new width
                   only shares the same extents out again. */
                let extents: GenUiGridExtents | undefined;
                const fit = () => {
                    if (element.getBoundingClientRect().width <= 0) return;
                    extents ??= genUiGridExtents(element, count);
                    element.style.gridTemplateColumns = genUiGridTemplate(
                        element,
                        node.columns,
                        extents,
                    );
                };
                fit();
                let live = true;
                /* A face still loading changes every cell's width once it lands. */
                if (document.fonts.status === "loading")
                    void document.fonts.ready.then(() => {
                        if (!live) return;
                        extents = undefined;
                        fit();
                    });
                const observer = new ResizeObserver(fit);
                observer.observe(element);
                return () => {
                    live = false;
                    observer.disconnect();
                };
            }}
            role="table"
            // How many columns it has, for a host that lays them out its own way.
            style={{ "--gen-ui-grid-columns": String(count) } as CSSProperties}
        >
            {node.children.map((child, index) => {
                const row = Math.floor(index / count);
                const columnIndex = index % count;
                const column = node.columns[columnIndex];
                const head = node.header && row === 0;
                return (
                    <div
                        className="gen-ui-grid__cell"
                        data-align={column?.align ?? "start"}
                        data-edge={
                            columnIndex === 0
                                ? "start"
                                : columnIndex === count - 1
                                  ? "end"
                                  : undefined
                        }
                        data-first-row={row === 0 ? "" : undefined}
                        data-head={head ? "" : undefined}
                        key={child.key}
                        role={
                            head
                                ? "columnheader"
                                : child.type === "text" && child.role === "rowhead"
                                  ? "rowheader"
                                  : "cell"
                        }
                    >
                        <Node node={child} />
                    </div>
                );
            })}
        </div>
    );
}

function ScrollView(props: { node: GenUiScroll }) {
    const { node } = props;
    const scroller = useRef<HTMLDivElement | null>(null);
    /* No arrows until the cards are measured: one shown before then could vanish. */
    const [edges, setEdges] = useState({ start: true, end: true });
    const edgesRead = (element: HTMLDivElement) => {
        const start = element.scrollLeft <= 1;
        const end = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1;
        if (start !== edges.start || end !== edges.end) setEdges({ start, end });
    };
    const page = (direction: 1 | -1) => {
        const element = scroller.current;
        if (!element) return;
        const card = element.querySelector<HTMLElement>(".gen-ui-scroll__item");
        const step = card ? card.offsetWidth + 12 : element.clientWidth;
        element.scrollBy({ left: direction * step * 2, behavior: "smooth" });
    };
    const arrow = (side: "start" | "end") => (
        <span className="gen-ui-scroll__arrow" data-side={side}>
            <Button
                aria-label={
                    side === "start"
                        ? t().conversation.genUiRender.previous
                        : t().conversation.genUiRender.next
                }
                iconOnly
                onClick={() => page(side === "start" ? -1 : 1)}
                size="small"
                variant="secondary"
            >
                <GenUiIcon className="gen-ui-scroll__glyph" name="chevron-right" size={16} />
            </Button>
        </span>
    );
    return (
        <div
            className="gen-ui-scroll"
            data-happy-desktop-ui="gen-ui-scroll"
            data-max-height={node.maxHeight}
            data-shape={node.shape}
        >
            <div
                className="gen-ui-scroll__scroller"
                onScroll={(event) => edgesRead(event.currentTarget)}
                ref={(element) => {
                    scroller.current = element;
                    if (!element) return;
                    /* Whether anything lies past the end is known only once the
                       cards are laid out, and changes with the width. */
                    const observer = new ResizeObserver(() => edgesRead(element));
                    observer.observe(element);
                    return () => observer.disconnect();
                }}
            >
                <div className="gen-ui-scroll__track" role="list">
                    {node.children.map((child) => (
                        <div className="gen-ui-scroll__item" key={child.key} role="listitem">
                            <Node node={child} />
                        </div>
                    ))}
                </div>
            </div>
            {edges.start ? null : arrow("start")}
            {edges.end ? null : arrow("end")}
        </div>
    );
}

/* ---- Input ----------------------------------------------------------------- */

const buttonVariants = {
    primary: "primary",
    secondary: "secondary",
    plain: "ghost",
    chip: "secondary",
} as const;

function ButtonView(props: { node: GenUiButton }) {
    const { node } = props;
    const {
        setupRef,
        press,
        run,
        disabled,
        chosen,
        supported,
        unsupported,
        result,
        failure,
        refusal,
        refusalClear,
    } = useActivation(node.key, node.action, node.group);
    const linkWhere = useLinkWhere(node.action);
    const chip = node.variant === "chip";
    const refused = node.action && approvalRefused(node.action.type);
    /* A join card's answer says why it was refused in a dialog, so nothing on the card moves. */
    const answer = node.action?.type === "compute_approval" ? node.action : undefined;
    const approval = refused !== undefined && answer === undefined;
    const errorId = useId();
    const error =
        approval && press === "idle" && result?.type !== "success"
            ? (refusal ?? (failure && (failure.message || refused)))
            : undefined;
    /* A join card's answer leads with its own mark from the start and keeps room
       for what it will say once decided, so deciding moves nothing beside it. */
    const answerGlyph: GenUiIconName | undefined = answer && (answer.approve ? "check" : "x");
    const decided = answer !== undefined && result?.type === "success";
    const decision = decided ? result.approval?.state : undefined;
    const label = decision
        ? computeDecisionLabel(decision)
        : linkWhere && supported
          ? `${node.label} · ${linkWhere.computer}`
          : node.label;
    const reserve = answer
        ? decision
            ? node.label
            : computeDecisionLabel(answer.approve ? "approved" : "denied")
        : undefined;
    const failed = press === "idle" && (failure !== undefined || error !== undefined);
    const done = press === "done" || chosen || (result?.type === "success" && press === "idle");
    const glyph = failed
        ? "x"
        : done
          ? (answerGlyph ?? "check")
          : (node.icon ?? answerGlyph ?? (node.action && ACTION_GLYPHS[node.action.type]));
    const button = (
        <Button
            aria-describedby={error ? errorId : undefined}
            aria-pressed={chosen || press !== "idle" ? true : undefined}
            ref={setupRef}
            className="gen-ui-button"
            data-button-tone={node.tone}
            data-chip={chip ? "" : undefined}
            data-decided={decided ? "" : undefined}
            data-gen-ui-key={node.key}
            data-picked={chosen ? "" : undefined}
            data-press={press}
            aria-label={failed ? t().conversation.genUiRender.labelFailed({ label }) : undefined}
            disabled={disabled || press !== "idle"}
            onClick={run}
            size={chip ? "small" : "medium"}
            style={
                node.tone === "neutral"
                    ? undefined
                    : node.variant === "primary"
                      ? ({
                            backgroundColor: genUiInk(node.tone),
                            "--button-primary-tint": genUiInkLabel(node.tone),
                        } as CSSProperties)
                      : { color: genUiText(node.tone) }
            }
            title={unsupported ?? (!approval && failed ? failure?.message : linkWhere?.address)}
            variant={buttonVariants[node.variant]}
            working={press === "pending"}
        >
            {glyph && press !== "pending" ? (
                <GenUiIcon
                    className="gen-ui-button__glyph"
                    name={glyph}
                    size={chip ? 14 : 16}
                    style={
                        failed
                            ? {
                                  /* A dark primary's fill is light, where dark's red is too pale. */
                                  color:
                                      node.variant === "primary"
                                          ? `light-dark(${genUiInk("danger")}, currentcolor)`
                                          : genUiInk("danger"),
                              }
                            : node.tone === "neutral" || node.variant === "primary"
                              ? undefined
                              : { color: genUiInk(node.tone) }
                    }
                />
            ) : null}
            <span className="gen-ui-button__label" data-reserve={reserve}>
                {label}
            </span>
        </Button>
    );
    if (answer)
        return (
            <>
                {button}
                {refusal !== undefined ? (
                    <ModalOverlay onDismiss={refusalClear}>
                        <Modal
                            footer={
                                <Button onClick={refusalClear} variant="primary">
                                    {t().conversation.genUiRender.ok}
                                </Button>
                            }
                            onClose={refusalClear}
                            size="small"
                            title={t().conversation.genUiRender.answerNotSent}
                        >
                            <p className="gen-ui-answer-refusal" role="alert">
                                {refusal}
                            </p>
                        </Modal>
                    </ModalOverlay>
                ) : null}
            </>
        );
    if (!approval) return button;
    return (
        <div className="gen-ui-approval">
            {button}
            <div
                className="gen-ui-approval__error"
                id={errorId}
                role="alert"
                data-happy-desktop-ui="gen-ui-approval-error"
            >
                {error}
            </div>
        </div>
    );
}

/* A press without an action draws its child, not tappable. */
function PressView(props: { node: GenUiPress }) {
    const { node } = props;
    const host = useContext(HostContext);
    const { action } = node;
    // Without links it is an action this app does not know, which draws no press.
    if (action && (action.type !== "open_link" || host.supported(action)))
        return <ActivePress action={action} node={node} />;
    return (
        <div className="gen-ui-press" data-gen-ui-key={node.key} data-role={node.role}>
            {node.children.map((child) => (
                <Node key={child.key} node={child} />
            ))}
        </div>
    );
}

function ActivePress(props: { node: GenUiPress; action: GenUiAction }) {
    const { node } = props;
    const { setupRef, press, run, disabled, chosen, unsupported, result, failure } = useActivation(
        node.key,
        props.action,
        node.group,
    );
    const linkWhere = useLinkWhere(props.action);
    /* The same done mark a button has: for a moment after the action ran, and for good once chosen. */
    const marked = press === "done" || chosen || result?.type === "success";
    return (
        <button
            aria-pressed={node.group === undefined ? undefined : chosen}
            ref={setupRef}
            className="gen-ui-press"
            data-gen-ui-key={node.key}
            data-picked={chosen || result?.type === "success" ? "" : undefined}
            data-failed={failure ? "" : undefined}
            data-role={node.role}
            data-press={press}
            disabled={disabled}
            onClick={run}
            title={unsupported ?? failure?.message ?? linkWhere?.address}
            type="button"
        >
            <PressMarkContext value={marked}>
                {node.children.map((child) => (
                    <Node key={child.key} node={child} />
                ))}
            </PressMarkContext>
            {failure ? (
                <span className="happy-visually-hidden">{t().conversation.genUiRender.failed}</span>
            ) : null}
        </button>
    );
}

/* ---- Data ------------------------------------------------------------------ */

function MarkerView(props: { node: GenUiMarker }) {
    const host = useContext(HostContext);
    const { status, rail } = props.node;
    return (
        <span className="gen-ui-marker" data-happy-desktop-ui="gen-ui-marker" data-status={status}>
            <span
                className="gen-ui-marker__dot"
                data-still={status === "active" && host.still ? "" : undefined}
                style={{ color: genUiInk(genUiMarkerTones[status]) }}
            >
                {status === "done" ? (
                    <GenUiIcon name="check" size={12} />
                ) : status === "failed" ? (
                    <GenUiIcon name="x" size={12} />
                ) : status === "active" ? (
                    <span className="gen-ui-marker__pulse" />
                ) : null}
            </span>
            {rail ? <span className="gen-ui-marker__rail" /> : null}
        </span>
    );
}

function SparkView(props: { node: GenUiSpark }) {
    const width = 120;
    const height = 28;
    const { values, tone } = props.node;
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = high - low || 1;
    const line = values
        .map((value, index) => {
            const x = (index / (values.length - 1)) * width;
            /* One pixel of air above and below the 1.5px stroke. */
            const y = 2 + (1 - (value - low) / span) * (height - 4);
            return `${index === 0 ? "M" : "L"}${x},${y}`;
        })
        .join("");
    return (
        <svg
            aria-hidden="true"
            className="gen-ui-spark"
            data-tone={tone}
            style={{ color: genUiInk(tone) }}
            height={height}
            preserveAspectRatio="none"
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
        >
            <path className="gen-ui-spark__area" d={`${line}L${width},${height}L0,${height}Z`} />
            <path className="gen-ui-spark__line" d={line} vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

/* ---- One node ---------------------------------------------------------------- */

function Node(props: { node: GenUiRenderNode }): ReactNode {
    const { node } = props;
    const host = useContext(HostContext);
    const pressMarked = useContext(PressMarkContext);
    switch (node.type) {
        case "box":
            return <BoxView node={node} />;
        case "grid":
            return <GridView node={node} />;
        case "scroll":
            return <ScrollView node={node} />;
        case "switch": {
            const shown = host.compact
                ? (node.compact ?? node.regular)
                : (node.regular ?? node.compact);
            return shown ? <Node node={shown} /> : null;
        }
        case "text":
            return <TextView node={node} />;
        case "icon": {
            /* A tappable row's chevron is its affordance, so it carries the row's done
               mark in the same box: a check in the text's ink, where a button draws its own. */
            const mark = pressMarked && node.role === "inline" && node.name === "chevron-right";
            return (
                <span
                    className="gen-ui-icon"
                    data-happy-desktop-ui="gen-ui-icon"
                    data-mark={mark ? "" : undefined}
                    data-role={node.role}
                    data-tone={node.tone}
                    style={{ color: genUiInk(mark ? "neutral" : node.tone) }}
                >
                    <GenUiIcon
                        name={mark ? "check" : node.name}
                        size={node.role === "leading" ? 16 : 14}
                    />
                </span>
            );
        }
        case "image":
            return <Picture node={node} />;
        case "html":
            return (
                <GenUiHtmlView
                    node={node}
                    onOpen={(url) => {
                        const action = { type: "open", url } as const;
                        // A refused link opens nothing, as a press the host cannot run.
                        if (host.supported(action)) host.act(node.key, action).catch(() => {});
                    }}
                    page={host.media?.page(node.file)}
                    {...(host.serverUrl === undefined ? {} : { serverUrl: host.serverUrl })}
                    {...(host.frameOwner === undefined ? {} : { owner: host.frameOwner })}
                />
            );
        case "pill":
            return (
                <span
                    className="gen-ui-pill"
                    data-happy-desktop-ui="gen-ui-pill"
                    data-tone={node.tone}
                    style={{ color: genUiText(node.tone), background: genUiFill(node.tone) }}
                >
                    {node.icon ? (
                        <GenUiIcon
                            name={node.icon}
                            size={12}
                            style={{ color: genUiInk(node.tone) }}
                        />
                    ) : null}
                    <span className="gen-ui-pill__text">{node.text}</span>
                </span>
            );
        case "button":
            return <ButtonView node={node} />;
        case "press":
            return <PressView node={node} />;
        case "bar":
            return (
                <div
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={Math.round(node.value * 100)}
                    className="gen-ui-bar"
                    data-happy-desktop-ui="gen-ui-bar"
                    role="progressbar"
                >
                    <span
                        className="gen-ui-bar__fill"
                        data-tone={node.tone}
                        style={{ width: `${node.value * 100}%`, background: genUiInk(node.tone) }}
                    />
                </div>
            );
        case "marker":
            return <MarkerView node={node} />;
        case "spark":
            return <SparkView node={node} />;
        case "plot":
            return <GenUiPlot plot={node} />;
        case "input":
            return <GenUiInputView node={node} />;
        case "code": {
            const code = (
                <div className="gen-ui-code" data-happy-desktop-ui="gen-ui-code">
                    <div className="gen-ui-code__header">
                        <span className="gen-ui-code__title">
                            {node.title ?? node.language ?? t().conversation.genUiRender.code}
                        </span>
                        <CopyButton
                            glyph={(copied) => (
                                <GenUiIcon name={copied ? "check" : "copy"} size={14} />
                            )}
                            label={t().conversation.genUiRender.copyCode}
                            text={node.text}
                        />
                    </div>
                    <div className="gen-ui-code__body">
                        <CodeBlock lang={node.language} text={node.text} />
                    </div>
                </div>
            );
            const preview = host.handbookPreviews?.get(node.key);
            return preview ? preview(code) : code;
        }
    }
}

/* ---- Root -------------------------------------------------------------------- */

type Viewing = {
    readonly items: readonly GenUiViewerItem[];
    readonly index: number;
    readonly opener: HTMLButtonElement;
};

/** The viewer over one picture. The browser plays one of several frames, whatever `animate` says. */
function ViewerLightbox(
    props: {
        readonly file: GenUiViewerItem;
        readonly fileUrl: (path: string) => string;
        readonly media: HappyAgentWidgetMedia | undefined;
    } & Pick<LightboxProps, "onClose" | "onNext" | "onPrevious" | "position">,
) {
    const { file, fileUrl, media, ...rest } = props;
    const held = media?.picture(file.file);
    const bytes = usePictureBytes(held);
    const thumbnail = thumbhashDataUrl(file.thumbhash);
    return (
        <Lightbox
            {...rest}
            alt={file.alt}
            caption={file.caption ?? file.alt}
            imageThumbnail={{ url: thumbnail, width: file.width, height: file.height }}
            // The blurred one stands in while the widget's own is on its way.
            imageUrl={held ? (bytes?.url ?? thumbnail ?? "data:,") : fileUrl(file.file)}
        />
    );
}

/**
 * GenUiRenderView — one render document as part of an agent's reply, on the
 * chat's own surface. A document with nothing drawable shows its `fallback`
 * as plain text, or nothing.
 */
export function GenUiRenderView(props: GenUiRenderViewProps) {
    const { document } = props;
    const [compact, setCompact] = useState(false);
    const [picked, setPicked] = useState<ReadonlyMap<string, string>>(new Map());
    const [viewing, setViewing] = useState<Viewing | null>(null);
    const supported = props.actionsSupported ?? ALL_ACTIONS;
    const onAction = props.onAction;
    const onWidgetTap = props.onWidgetTap;
    const formHost = props.form;
    const inputs = genUiFormInputs(document.root);
    const formOpen = formHost !== undefined && formHost.state === "open" && formHost.writable;
    const sending = formHost?.local.sending;
    const submission = formHost?.state === "submitted" ? formHost.submission : null;
    const draftOf: GenUiFormView["draftOf"] = (input) =>
        submission
            ? genUiFormDraftFromAnswer(input, submission.values.get(input.name))
            : genUiFormDraftOf(
                  input,
                  formHost?.state === "open" ? formHost.local.drafts.get(input.name) : undefined,
              );
    const formNote: GenUiFormView["note"] =
        formHost === undefined
            ? undefined
            : formHost.state !== "open"
              ? { text: t().conversation.genUiRender.formClosed[formHost.state], tone: "muted" }
              : formHost.state === "open" && formHost.local.failure !== undefined
                ? { text: formHost.local.failure, tone: "danger" }
                : formHost.state === "open" && !formHost.writable && formHost.unavailable
                  ? { text: formHost.unavailable, tone: "muted" }
                  : undefined;
    const formSend: GenUiFormView["send"] = async (element, change) => {
        if (!formHost || !formOpen) throw new Error("This form can’t be sent from here.");
        const collected = genUiFormCollect(inputs, (input) =>
            change && change.input.name === input.name ? change.draft : draftOf(input),
        );
        if ("errors" in collected) {
            formHost.errorsUpdate(collected.errors);
            throw new Error("Check the marked answers.");
        }
        await formHost.submit(element, collected.answers);
    };
    const formView: GenUiFormView = {
        inputs,
        open: formOpen,
        closed: formHost !== undefined && formHost.state !== "open",
        editable: formOpen && sending === undefined,
        draftOf,
        draftSet: (input, draft) => formHost?.draftUpdate(input.name, draft),
        errorOf: (name) =>
            formHost?.state === "open" ? formHost.local.errors.get(name) : undefined,
        note: formNote,
        noteHolder: noteHolderOf(document.root, inputs[0]?.name),
        sending,
        chosen: submission?.element,
        picture: (image: GenUiInputImage, key: string, role: "thumb" | "tile") => (
            <Picture
                node={{
                    key,
                    type: "image",
                    ...image,
                    shape: role === "thumb" ? "square" : "landscape",
                    role,
                }}
            />
        ),
        send: formSend,
    };
    const activity = useContext(SetupActivityContext);
    const card = props.inlineKey;
    const options =
        activity && card && document.root
            ? genUiSetupOptions(document.root, compact, supported)
            : undefined;
    const host: Host = {
        ...(activity && card && options ? { setup: { activity, card, options } } : {}),
        act: async (elementKey, action) => {
            // A form's answers are this renderer's to collect; the host only sends them.
            if (action.type === "submit") {
                await formSend(elementKey);
                return;
            }
            await onAction?.(elementKey, action);
        },
        supported: (action) => supported.has(action.type),
        viewOnly: (action) => props.actionsViewOnly?.has(action.type) === true,
        widgetTap: (action) => {
            const handler = genUiWidgetTapHandler(action);
            return onWidgetTap && handler !== undefined ? () => onWidgetTap(handler) : undefined;
        },
        fileUrl: props.fileUrl,
        ...(props.media ? { media: props.media } : {}),
        ...(props.serverUrl === undefined ? {} : { serverUrl: props.serverUrl }),
        ...(props.frameOwner === undefined ? {} : { frameOwner: props.frameOwner }),
        still: props.still ?? false,
        compact,
        viewerOpen: (elementKey, { group, index }, opener) => {
            if (props.onViewerOpen) {
                props.onViewerOpen(elementKey, group, index);
                return;
            }
            const items = document.viewers.get(group);
            if (items?.[index]) setViewing({ items, index, opener });
        },
        picked,
        pick: (group, elementKey) => {
            if (picked.has(group)) return;
            setPicked(new Map([...picked, [group, elementKey]]));
        },
        unpick: (group, elementKey) =>
            /* Called when the host answers, renders after the press that picked. */
            setPicked((current) => {
                if (current.get(group) !== elementKey) return current;
                const next = new Map(current);
                next.delete(group);
                return next;
            }),
        settled: props.settled ?? NONE_SETTLED,
        results: props.results ?? NO_RESULTS,
        ...(props.handbookPreviews ? { handbookPreviews: props.handbookPreviews } : {}),
    };
    const shown = viewing ? viewing.items[viewing.index] : undefined;
    const step = (direction: 1 | -1) => {
        if (!viewing) return;
        const count = viewing.items.length;
        setViewing({ ...viewing, index: (viewing.index + direction + count) % count });
    };
    return (
        <HostContext value={host}>
            <GenUiFormContext value={formView}>
                <div
                    className="gen-ui"
                    data-compact={compact ? "" : undefined}
                    data-happy-desktop-ui="gen-ui"
                    data-in-card={props.inCard ? "" : undefined}
                    ref={(element) => {
                        if (!element) return;
                        /* `switch` draws its compact layout below the regular width. */
                        const observer = new ResizeObserver((entries) => {
                            const width = entries[0]?.contentRect.width;
                            if (width !== undefined && width > 0)
                                setCompact(width < REGULAR_MIN_WIDTH);
                        });
                        observer.observe(element);
                        return () => observer.disconnect();
                    }}
                >
                    {document.root && props.framed ? (
                        <div
                            className="gen-ui-box"
                            data-happy-desktop-ui="gen-ui-frame"
                            data-role="card"
                        >
                            <InCardContext value>
                                <Node node={document.root} />
                            </InCardContext>
                        </div>
                    ) : document.root && props.inCard ? (
                        <InCardContext value>
                            <Node node={document.root} />
                        </InCardContext>
                    ) : document.root ? (
                        <Node node={document.root} />
                    ) : document.fallback !== undefined ? (
                        <p className="gen-ui-fallback">{document.fallback}</p>
                    ) : null}
                </div>
                {viewing && shown ? (
                    <ModalOverlay
                        onDismiss={() => setViewing(null)}
                        placement="fill"
                        returnFocusTo={viewing.opener}
                    >
                        <ViewerLightbox
                            file={shown}
                            fileUrl={props.fileUrl}
                            media={props.media}
                            onClose={() => setViewing(null)}
                            {...(viewing.items.length > 1
                                ? {
                                      onNext: () => step(1),
                                      onPrevious: () => step(-1),
                                      position: {
                                          index: viewing.index,
                                          total: viewing.items.length,
                                      },
                                  }
                                : {})}
                        />
                    </ModalOverlay>
                ) : null}
            </GenUiFormContext>
        </HostContext>
    );
}
