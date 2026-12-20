import { formatNumber, t } from "happy-desktop-i18n";
import { useState } from "react";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { PaneHeader, type PaneHeaderChrome } from "./PaneControls";
import { Spinner } from "./Spinner";
import { Tooltip } from "./Tooltip";
import { Ionicon } from "./vectorIcons/VectorIcon";

/**
 * The elements a screen stream is drawn into: the focusable stage that takes
 * the person's input, the canvas the video is painted on, and the canvas the
 * cursor is painted on above it. Both canvases fill the stage and letterbox
 * their picture the same way (`object-fit: contain`), so a point on one is the
 * same point on the other.
 */
export interface ScreenPreviewStage {
    readonly root: HTMLElement;
    readonly video: HTMLCanvasElement;
    readonly cursor: HTMLCanvasElement;
}

/** Where the viewer stands, in the panel's terms. */
export type ScreenPreviewPhase =
    | "joining"
    | "connecting"
    | "live"
    | "reconnecting"
    | "closed"
    | "failed";

/** The latency overlay's rows, measured by the host. */
export interface ScreenPreviewStats {
    readonly layer: number;
    readonly width: number;
    readonly height: number;
    readonly fps: number;
    readonly kbps: number;
    readonly decodeMs: number;
    readonly rttMs: number | null;
    readonly g2gMs: number | null;
    readonly skippedGroups: number;
    readonly host: {
        readonly captureMs: number | null;
        readonly encodeMs: number | null;
        readonly publishMs: number | null;
        readonly viewers: number | null;
    } | null;
}

export interface ScreenPreviewPanelProps {
    readonly title: string;
    /** The header's place: its own bar under a strip, or the band of a lone pane. */
    readonly chrome: PaneHeaderChrome;
    readonly phase: ScreenPreviewPhase;
    /** Why the viewer failed, or why it is reconnecting. */
    readonly message?: string;
    /** Why the preview closed, when it did. */
    readonly closedDescription?: string;
    readonly onRetry?: () => void;
    readonly controlAllowed: boolean;
    readonly controlEnabled: boolean;
    readonly onControlToggle?: () => void;
    readonly audioMuted: boolean;
    readonly onAudioMutedToggle?: () => void;
    readonly statsShown: boolean;
    readonly onStatsToggle?: () => void;
    /** `null` while nothing was measured yet. */
    readonly stats: ScreenPreviewStats | null;
    /** The streamed app grabbed the pointer: locking it to the stage is offered. */
    readonly pointerCaptured: boolean;
    readonly pointerLocked: boolean;
    readonly onPointerLock?: () => void;
    /** The stream's size, which the stage letterboxes before the first frame. */
    readonly width: number;
    readonly height: number;
    /** The host's media attaches here; `null` once the stage is gone. */
    readonly onStage?: (stage: ScreenPreviewStage | null) => void;
}

const number = (value: number, digits = 0): string =>
    formatNumber(value, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: false,
    });
const millis = (value: number | null): string =>
    value === null
        ? "–"
        : t().shell.screenPreview.milliseconds({ ms: number(value, value < 10 ? 1 : 0) });

/**
 * ScreenPreviewPanel — a desktop app streamed from an agent's computer: the
 * picture letterboxed in the pane, the cursor drawn over it, and the bar's
 * controls for taking control, sound, the latency overlay, pointer lock and
 * full screen. The host attaches its media to the stage (`onStage`); this
 * component draws no frame itself.
 */
export function ScreenPreviewPanel(props: ScreenPreviewPanelProps) {
    // Whether the stage has the keyboard, which is when the person's keys go to the stream.
    const [focused, focusedSet] = useState(false);
    const live = props.phase === "live" || props.phase === "reconnecting";
    const shown = props.phase !== "closed" && props.phase !== "failed";
    const onStage = props.onStage;
    const words = t().shell.screenPreview;
    const tools = (
        <>
            {props.pointerCaptured && props.controlAllowed ? (
                <Tooltip label={words.lockPointerHint} placement="bottom">
                    <Button
                        aria-label={words.lockPointer}
                        aria-pressed={props.pointerLocked}
                        disabled={!live || !props.controlEnabled}
                        iconOnly
                        onClick={() => props.onPointerLock?.()}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="locate-outline" size={14} />
                    </Button>
                </Tooltip>
            ) : null}
            {props.controlAllowed ? (
                <Tooltip
                    label={props.controlEnabled ? words.stopControlling : words.control}
                    placement="bottom"
                >
                    <Button
                        aria-label={words.control}
                        aria-pressed={props.controlEnabled}
                        disabled={!shown}
                        iconOnly
                        onClick={() => props.onControlToggle?.()}
                        size="small"
                        variant={props.controlEnabled ? "secondary" : "ghost"}
                    >
                        <Ionicon name="game-controller-outline" size={14} />
                    </Button>
                </Tooltip>
            ) : null}
            <Tooltip label={props.audioMuted ? words.unmute : words.mute} placement="bottom">
                <Button
                    aria-label={props.audioMuted ? words.unmute : words.mute}
                    disabled={!shown}
                    iconOnly
                    onClick={() => props.onAudioMutedToggle?.()}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon
                        name={props.audioMuted ? "volume-mute-outline" : "volume-high-outline"}
                        size={14}
                    />
                </Button>
            </Tooltip>
            <Tooltip label={words.latency} placement="bottom">
                <Button
                    aria-label={words.latency}
                    aria-pressed={props.statsShown}
                    disabled={!shown}
                    iconOnly
                    onClick={() => props.onStatsToggle?.()}
                    size="small"
                    variant={props.statsShown ? "secondary" : "ghost"}
                >
                    <Ionicon name="speedometer-outline" size={14} />
                </Button>
            </Tooltip>
            <Tooltip align="end" label={words.fullScreen} placement="bottom">
                <Button
                    aria-label={words.fullScreen}
                    disabled={!shown}
                    iconOnly
                    onClick={(event) => {
                        const root = event.currentTarget
                            .closest(".screen-preview-panel")
                            ?.querySelector<HTMLElement>(".screen-preview-panel__stage");
                        void root?.requestFullscreen?.().catch(() => undefined);
                    }}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon name="expand-outline" size={14} />
                </Button>
            </Tooltip>
        </>
    );
    return (
        <section
            className="screen-preview-panel"
            data-happy-desktop-ui="screen-preview-panel"
            data-phase={props.phase}
        >
            <PaneHeader
                chrome={props.chrome}
                className="screen-preview-panel__bar"
                label={words.title}
                title={props.title}
                tools={tools}
            >
                <div className="screen-preview-panel__content">
                    {props.phase === "closed" ? (
                        <EmptyState
                            description={props.closedDescription ?? words.closedByAgent}
                            icon="unlink"
                            size="panel"
                            title={words.closed}
                        />
                    ) : props.phase === "failed" ? (
                        <EmptyState
                            {...(props.onRetry
                                ? {
                                      action: {
                                          label: t().common.action.tryAgain,
                                          onClick: props.onRetry,
                                      },
                                  }
                                : {})}
                            description={props.message ?? words.openFailed}
                            icon="alert"
                            size="panel"
                            title={words.failed}
                        />
                    ) : (
                        <div
                            aria-label={
                                props.controlEnabled
                                    ? words.stageControl({ title: props.title })
                                    : props.title
                            }
                            className="screen-preview-panel__stage"
                            data-controlling={
                                props.controlEnabled && props.controlAllowed ? "" : undefined
                            }
                            data-happy-desktop-ui="screen-preview-stage"
                            onBlur={() => focusedSet(false)}
                            onFocus={() => focusedSet(true)}
                            ref={(root) => {
                                if (!root || !onStage) return;
                                const video = root.querySelector<HTMLCanvasElement>(
                                    ".screen-preview-panel__video",
                                );
                                const cursor = root.querySelector<HTMLCanvasElement>(
                                    ".screen-preview-panel__cursor",
                                );
                                if (!video || !cursor) return;
                                onStage({ root, video, cursor });
                                return () => onStage(null);
                            }}
                            role="application"
                            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the focusable stream surface that takes the person's keys and pointer
                            tabIndex={0}
                        >
                            <canvas
                                className="screen-preview-panel__video"
                                height={props.height}
                                width={props.width}
                            />
                            <canvas
                                aria-hidden="true"
                                className="screen-preview-panel__cursor"
                                height={props.height}
                                width={props.width}
                            />
                            {props.phase !== "live" ? (
                                <div className="screen-preview-panel__status" role="status">
                                    <Spinner size={16} />
                                    <span>
                                        {props.phase === "reconnecting"
                                            ? words.reconnecting
                                            : words.connecting}
                                    </span>
                                </div>
                            ) : null}
                            {props.phase === "live" &&
                            props.controlAllowed &&
                            props.controlEnabled &&
                            !focused ? (
                                <div className="screen-preview-panel__hint" aria-hidden="true">
                                    {words.clickToControl}
                                </div>
                            ) : null}
                            {props.statsShown ? (
                                <dl
                                    className="screen-preview-panel__stats"
                                    data-happy-desktop-ui="screen-preview-stats"
                                >
                                    {props.stats === null ? (
                                        <div>
                                            <dt>{words.stats.measuring}</dt>
                                            <dd>…</dd>
                                        </div>
                                    ) : (
                                        <>
                                            <div>
                                                <dt>{words.stats.layer}</dt>
                                                <dd>{`${String(props.stats.layer)} · ${String(props.stats.width)}×${String(props.stats.height)}`}</dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.frames}</dt>
                                                <dd>
                                                    {words.stats.fps({
                                                        fps: number(props.stats.fps, 1),
                                                    })}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.bitrate}</dt>
                                                <dd>
                                                    {words.stats.megabits({
                                                        rate: number(props.stats.kbps / 1000, 1),
                                                    })}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.decode}</dt>
                                                <dd>{millis(props.stats.decodeMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.roundTrip}</dt>
                                                <dd>{millis(props.stats.rttMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.glassToGlass}</dt>
                                                <dd>{millis(props.stats.g2gMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>{words.stats.skipped}</dt>
                                                <dd>{String(props.stats.skippedGroups)}</dd>
                                            </div>
                                            {props.stats.host ? (
                                                <>
                                                    <div>
                                                        <dt>{words.stats.capture}</dt>
                                                        <dd>
                                                            {millis(props.stats.host.captureMs)}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt>{words.stats.encode}</dt>
                                                        <dd>{millis(props.stats.host.encodeMs)}</dd>
                                                    </div>
                                                    <div>
                                                        <dt>{words.stats.publish}</dt>
                                                        <dd>
                                                            {millis(props.stats.host.publishMs)}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt>{words.stats.viewers}</dt>
                                                        <dd>
                                                            {props.stats.host.viewers === null
                                                                ? "–"
                                                                : String(props.stats.host.viewers)}
                                                        </dd>
                                                    </div>
                                                </>
                                            ) : null}
                                        </>
                                    )}
                                </dl>
                            ) : null}
                        </div>
                    )}
                    {props.phase === "reconnecting" && props.message ? (
                        <p className="screen-preview-panel__note" role="status">
                            {props.message}
                        </p>
                    ) : null}
                </div>
            </PaneHeader>
        </section>
    );
}
