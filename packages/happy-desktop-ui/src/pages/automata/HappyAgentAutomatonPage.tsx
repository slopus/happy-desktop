import type {
    HappyAgentAutomatonLogLine,
    HappyAgentAutomatonStatus,
    HappyAgentAutomatonUsage,
} from "happy-desktop-state";
import { localClockTime } from "../../localTime";
import { ScrollArea } from "../../Scrollbar";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar, type AvatarProps } from "../../Avatar";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Tooltip } from "../../Tooltip";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { CANVAS_GRID_UNIT } from "../../canvasGrid";
import { InfiniteCanvas, type InfiniteCanvasControl } from "../../InfiniteCanvas";
import {
    HappyAgentAutomatonCanvasLayer,
    type HappyAgentAutomatonCanvasLayerProps,
    type HappyAgentAutomatonCanvasWidgetView,
} from "./HappyAgentAutomatonCanvasLayer";
import { PanelHeader } from "../../PanelHeader";
import { TaskLayout } from "../../TaskLayout";
import { HappyAgentAutomatonStatusCard } from "./HappyAgentAutomatonStatusCard";
import { HappyAgentAutomatonUsageStrip } from "./HappyAgentAutomatonUsageStrip";
import { t } from "happy-desktop-i18n";

/** The chat panel's width as the canvas first gives it room, as a Surface's chat. */
const CHAT_PANEL_WIDTH = 420;
/** The window's band laid over the canvas's top, which the base stands clear of. */
const PANEL_HEADER_HEIGHT = 56;

/** A form's first answer, else its first control, such as a choice that sends. */
const FIELD_SELECTOR = [
    ".gen-ui-field input:not([disabled]):not([type='hidden'])",
    ".gen-ui-field textarea:not([disabled])",
    ".gen-ui-field select:not([disabled])",
    ".gen-ui-field button:not([disabled])",
    ".gen-ui-field [tabindex='0']",
].join(", ");
const CONTROL_SELECTOR = ".gen-ui button:not([disabled])";

/**
 * Whether the person is writing somewhere other than the canvas, such as in
 * the chat's composer: a field outside it holds focus and has words in it.
 */
function writingElsewhere(canvas: HTMLElement | null): boolean {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || canvas?.contains(active)) return false;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)
        return active.value.trim() !== "";
    return active.isContentEditable && (active.textContent ?? "").trim() !== "";
}

/** Glides the canvas to a widget and puts focus in its form's first field. */
function widgetBring(
    control: InfiniteCanvasControl | null,
    canvas: HTMLElement | null,
    widget: HappyAgentAutomatonCanvasWidgetView,
): void {
    control?.glideTo({
        x: widget.x * CANVAS_GRID_UNIT,
        y: widget.y * CANVAS_GRID_UNIT,
        width: widget.w * CANVAS_GRID_UNIT,
        height: widget.h * CANVAS_GRID_UNIT,
    });
    const card = canvas?.querySelector(`[data-canvas-widget="${CSS.escape(widget.id)}"]`);
    const field =
        card?.querySelector<HTMLElement>(FIELD_SELECTOR) ??
        card?.querySelector<HTMLElement>(CONTROL_SELECTOR);
    // The glide moves the canvas; focus must not scroll it, or anything in it, as well.
    field?.focus({ preventScroll: true });
}

/** An automaton as its canvas shows it. */
export interface HappyAgentAutomatonView {
    readonly name: string;
    readonly face: Pick<AvatarProps, "imageUrl" | "placeholderSeed"> & {
        readonly initials?: string;
    };
    readonly status: HappyAgentAutomatonStatus;
    /** Its log, oldest first: the plain lines its agent writes about what is happening. */
    readonly log: readonly HappyAgentAutomatonLogLine[];
    /** How many subtasks its agent delegated to. */
    readonly subtasks: number;
    readonly archived: boolean;
    /**
     * Who may see it, when not everyone on the server: a lock after its name,
     * and `label`, who they are, with `detail` under it in a tooltip.
     */
    readonly audience?: {
        readonly label: string;
        readonly detail?: string;
    };
}

export interface HappyAgentAutomatonPageProps {
    automaton: HappyAgentAutomatonView;
    /** The moment "Updated 2m ago" is told against. */
    now: number;
    /**
     * The chat beside the canvas: its root agent's ordinary conversation,
     * transcript and composer, filling the panel with no header of its own.
     */
    chat: ReactNode;
    /**
     * The model it runs on, as a picker the host composes: one of its
     * settings, chosen here rather than in its chat.
     */
    model?: ReactNode;
    /** Why the last model change was refused, in the server's words. */
    modelError?: string;
    /**
     * The tokens its whole tree spent over the last hour, day and week, and in
     * all; `null` while not read yet. Absent, the card shows no usage.
     */
    usage?: HappyAgentAutomatonUsage | null;
    /**
     * Its one-click stop, which stops its root agent and everything under it.
     * Absent, the card has no stop.
     */
    stop?: {
        /** Whether anything in its tree is working; with nothing, the stop is inert. */
        readonly running: boolean;
        /** True while the server has not answered a stop. */
        readonly stopping: boolean;
        /** Why the last stop was refused, in the server's words. */
        readonly error?: string;
        readonly onStop: () => void;
    };
    /** Opens its standing instructions in the settings editor bots use. */
    onInstructionsOpen?: () => void;
    /** Why the last move or dismissal of a widget did not stand, in the server's words. */
    canvasError?: string;
    /** The widgets and arrows its agent placed on the canvas, around its card. */
    canvas?: HappyAgentAutomatonCanvasLayerProps;
    /**
     * Controls over the canvas's top band, in a pill beside the chat's toggle:
     * who else is here, and Share. Absent, the band carries none.
     */
    headerControls?: ReactNode;
    /** Whether the chat panel is open; it stays mounted while folded away. */
    chatOpen: boolean;
    onChatOpenChange: (open: boolean) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentAutomatonPage — one automaton: an endless dotted canvas with its
 * square card at the base, a character's: its face with its name beside it,
 * its model, where it stands with a one-click Stop for its whole tree, the
 * tokens that tree spent over the last hour, day and week and in all, and its
 * log, the plain lines its agent writes about what is happening; around it the widgets and arrows its agent placed,
 * its tree's activities among them, which people can drag by their frames; and its chat in
 * the collapsible panel beside it. Anyone can drag and zoom the canvas. The
 * chat is its agent's own conversation, which the app shows with people's
 * messages, its replies, and its Gen UI cards and forms alone.
 *
 * When a widget begins to need input, or needs it when the page opens, the
 * canvas glides to it and focus goes to its form's first field. While the
 * person is writing elsewhere, such as in the chat, nothing takes focus: a
 * "Needs your input" chip above the card does that when pressed.
 *
 * The panel's show and hide control is the split's own, at the canvas's
 * trailing top corner, so opening and closing the chat moves nothing on the
 * canvas but its width. The chat has no header or close control of its own.
 */
export function HappyAgentAutomatonPage(props: HappyAgentAutomatonPageProps) {
    const { automaton } = props;
    const canvasRoot = useRef<HTMLDivElement>(null);
    const canvasControl = useRef<InfiniteCanvasControl>(null);
    // The widgets already brought to the person, or left waiting on the chip, since each began to need input.
    const served = useRef(new Set<string>());
    // Those that began to need input while the person was writing elsewhere, oldest first.
    const [waiting, setWaiting] = useState<readonly string[]>([]);
    const widgets = props.canvas?.widgets;
    const needing = (widgets ?? []).filter((widget) => widget.needsInput);
    const waitingNow = waiting.filter((id) => needing.some((widget) => widget.id === id));

    // eslint-disable-next-line happy-react/no-layout-effect -- a widget that begins to need input moves live browser focus into its committed form and glides the view, unless the person is writing elsewhere; nothing is held open, so there is nothing to clean up
    useLayoutEffect(() => {
        const needing = (widgets ?? []).filter((widget) => widget.needsInput);
        const ids = new Set(needing.map((widget) => widget.id));
        for (const id of served.current) if (!ids.has(id)) served.current.delete(id);
        const fresh = needing.filter((widget) => !served.current.has(widget.id));
        if (fresh.length === 0) return;
        for (const widget of fresh) served.current.add(widget.id);
        const [first, ...rest] = fresh;
        const left = writingElsewhere(canvasRoot.current) ? fresh : rest;
        if (left.length !== fresh.length && first)
            widgetBring(canvasControl.current, canvasRoot.current, first);
        if (left.length > 0)
            setWaiting((current) => [
                ...current.filter((id) => ids.has(id)),
                ...left.map((widget) => widget.id),
            ]);
    }, [widgets]);
    const words = t().surfaces.automaton;
    const subtasks =
        automaton.subtasks === 0 ? undefined : words.subtasks({ count: automaton.subtasks });
    // What it is, then whether it is archived and how many subtasks it has delegated to.
    const kind = [words.kind, automaton.archived ? words.archived : undefined, subtasks]
        .filter((part) => part !== undefined)
        .join(" · ");
    const canvas = (
        <div
            className="happy-automaton"
            data-happy-desktop-ui="happy-automaton"
            data-testid={props["data-testid"]}
            ref={canvasRoot}
        >
            <InfiniteCanvas
                className="happy-automaton__canvas"
                control={canvasControl}
                insetTop={PANEL_HEADER_HEIGHT}
            >
                {props.canvas ? <HappyAgentAutomatonCanvasLayer {...props.canvas} /> : null}
                <div
                    className="happy-automaton__base"
                    data-canvas-item=""
                    data-happy-desktop-ui="happy-automaton-base"
                >
                    {waitingNow.length === 0 ? null : (
                        // Above the card, out of its flow, so its arrival moves nothing.
                        <Button
                            className="happy-automaton__needs"
                            data-testid="happy-automaton-needs-input"
                            icon="edit"
                            onClick={() => {
                                const widget = needing.find(
                                    (candidate) => candidate.id === waitingNow[0],
                                );
                                if (!widget) return;
                                setWaiting((current) => current.filter((id) => id !== widget.id));
                                widgetBring(canvasControl.current, canvasRoot.current, widget);
                            }}
                            size="small"
                            variant="secondary"
                        >
                            {words.needsInput}
                        </Button>
                    )}
                    <HappyAgentAutomatonStatusCard
                        className="happy-automaton__card"
                        lead={
                            <>
                                <div className="happy-automaton__identity">
                                    <Avatar
                                        {...automaton.face}
                                        initials={automaton.face.initials ?? ""}
                                        size="lg"
                                        type="agent"
                                    />
                                    <div className="happy-automaton__who">
                                        <span className="happy-automaton__heading">
                                            <span className="happy-automaton__name">
                                                {automaton.name}
                                            </span>
                                            {automaton.audience ? (
                                                // Only some people see it: a lock, and who they are a hover away.
                                                <Tooltip
                                                    className="happy-automaton__audience"
                                                    data-testid="happy-automaton-audience"
                                                    label={automaton.audience.label}
                                                    placement="bottom"
                                                    {...(automaton.audience.detail === undefined
                                                        ? {}
                                                        : { detail: automaton.audience.detail })}
                                                >
                                                    <Icon name="lock" size={14} />
                                                </Tooltip>
                                            ) : null}
                                        </span>
                                        <span className="happy-automaton__kind">{kind}</span>
                                    </div>
                                    {/* The canvas's anchor: every widget is placed from it. */}
                                    <span
                                        className="happy-automaton__root"
                                        data-happy-desktop-ui="happy-automaton-root"
                                        title={words.rootTitle}
                                    >
                                        <Ionicon name="git-network-outline" size={12} />
                                        {words.root}
                                    </span>
                                </div>
                                {props.model === undefined &&
                                props.onInstructionsOpen === undefined ? null : (
                                    <div
                                        className="happy-automaton__model"
                                        data-happy-desktop-ui="happy-automaton-model"
                                    >
                                        {props.model}
                                        {props.onInstructionsOpen === undefined ? null : (
                                            <Button
                                                data-happy-desktop-ui="happy-automaton-instructions"
                                                icon="doc"
                                                onClick={props.onInstructionsOpen}
                                                size="small"
                                                variant="ghost"
                                            >
                                                {words.instructions}
                                            </Button>
                                        )}
                                    </div>
                                )}
                                {props.modelError === undefined ? null : (
                                    <span className="happy-automaton__model-error" role="alert">
                                        {props.modelError}
                                    </span>
                                )}
                            </>
                        }
                        action={
                            props.stop === undefined ? undefined : (
                                <Button
                                    className="happy-automaton__stop"
                                    data-happy-desktop-ui="happy-automaton-stop"
                                    data-testid="happy-automaton-stop"
                                    disabled={!props.stop.running || props.stop.stopping}
                                    icon="stop"
                                    loading={props.stop.stopping}
                                    onClick={props.stop.onStop}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().common.action.stop}
                                </Button>
                            )
                        }
                        foot={
                            <>
                                {props.stop?.error === undefined ? null : (
                                    <span className="happy-automaton__stop-error" role="alert">
                                        {props.stop.error}
                                    </span>
                                )}
                                {props.usage === undefined ? null : (
                                    <HappyAgentAutomatonUsageStrip usage={props.usage} />
                                )}
                                {automaton.log.length === 0 ? (
                                    <p className="happy-automaton__log-empty">{words.logEmpty}</p>
                                ) : (
                                    // The scrollport runs bottom up, so it opens on the newest
                                    // line and stays there as lines arrive, with no script.
                                    <ScrollArea
                                        aria-label={words.log}
                                        className="happy-automaton__log"
                                        data-happy-desktop-ui="happy-automaton-log"
                                        viewportClassName="happy-automaton__log-viewport"
                                    >
                                        <ol className="happy-automaton__log-lines">
                                            {automaton.log.map((line) => (
                                                <li
                                                    className="happy-automaton__log-line"
                                                    key={line.id}
                                                >
                                                    <time
                                                        className="happy-automaton__log-time"
                                                        dateTime={new Date(line.at).toISOString()}
                                                    >
                                                        {localClockTime(line.at)}
                                                    </time>
                                                    <span className="happy-automaton__log-text">
                                                        {line.text}
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                    </ScrollArea>
                                )}
                            </>
                        }
                        now={props.now}
                        status={automaton.status}
                    />
                </div>
            </InfiniteCanvas>
            {props.canvasError === undefined ? null : (
                // Above the canvas's bar, out of every flow, so it moves nothing.
                <p
                    className="happy-automaton__canvas-error"
                    data-happy-desktop-ui="happy-automaton-canvas-error"
                    role="alert"
                >
                    {props.canvasError}
                </p>
            )}
            {/* The window's band, untitled and laid over the canvas: the dots run
                to the window's top edge, and the band stays the window's handle. */}
            <PanelHeader className="happy-automaton__header" />
        </div>
    );
    return (
        <TaskLayout
            className={["happy-automaton-layout", props.className].filter(Boolean).join(" ")}
            defaultSize={{ kind: "fixed", side: CHAT_PANEL_WIDTH }}
            main={canvas}
            onSideCollapsedChange={(collapsed) => props.onChatOpenChange(!collapsed)}
            side={
                <div className="happy-automaton-chat" data-happy-desktop-ui="happy-automaton-chat">
                    {props.chat}
                </div>
            }
            sideCollapsed={!props.chatOpen}
            {...(props.headerControls
                ? {
                      controlsAppearance: "capsule" as const,
                      mainControls: {
                          label: words.peopleAndSharing,
                          content: props.headerControls,
                      },
                  }
                : {})}
            {...(props.style ? { style: props.style } : {})}
        />
    );
}
