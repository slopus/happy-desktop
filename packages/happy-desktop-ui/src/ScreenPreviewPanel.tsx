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

const number = (value: number, digits = 0): string => value.toFixed(digits);
const millis = (value: number | null): string =>
    value === null ? "–" : `${value.toFixed(value < 10 ? 1 : 0)} ms`;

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
    const tools = (
        <>
            {props.pointerCaptured && props.controlAllowed ? (
                <Tooltip label="Lock the pointer to the stream" placement="bottom">
                    <Button
                        aria-label="Lock pointer"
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
                    label={props.controlEnabled ? "Stop controlling" : "Control"}
                    placement="bottom"
                >
                    <Button
                        aria-label="Control"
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
            <Tooltip label={props.audioMuted ? "Unmute" : "Mute"} placement="bottom">
                <Button
                    aria-label={props.audioMuted ? "Unmute" : "Mute"}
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
            <Tooltip label="Latency" placement="bottom">
                <Button
                    aria-label="Latency"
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
            <Tooltip align="end" label="Full screen" placement="bottom">
                <Button
                    aria-label="Full screen"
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
                label="Screen preview"
                title={props.title}
                tools={tools}
            >
                <div className="screen-preview-panel__content">
                    {props.phase === "closed" ? (
                        <EmptyState
                            description={
                                props.closedDescription ?? "Its agent closed this preview."
                            }
                            icon="unlink"
                            size="panel"
                            title="This preview is closed"
                        />
                    ) : props.phase === "failed" ? (
                        <EmptyState
                            {...(props.onRetry
                                ? { action: { label: "Try again", onClick: props.onRetry } }
                                : {})}
                            description={props.message ?? "The stream could not be opened."}
                            icon="alert"
                            size="panel"
                            title="Couldn't show this screen"
                        />
                    ) : (
                        <div
                            aria-label={
                                props.controlEnabled
                                    ? `${props.title}. Click to control it.`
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
                                            ? "Reconnecting…"
                                            : "Connecting to the stream…"}
                                    </span>
                                </div>
                            ) : null}
                            {props.phase === "live" &&
                            props.controlAllowed &&
                            props.controlEnabled &&
                            !focused ? (
                                <div className="screen-preview-panel__hint" aria-hidden="true">
                                    Click to control
                                </div>
                            ) : null}
                            {props.statsShown ? (
                                <dl
                                    className="screen-preview-panel__stats"
                                    data-happy-desktop-ui="screen-preview-stats"
                                >
                                    {props.stats === null ? (
                                        <div>
                                            <dt>Measuring</dt>
                                            <dd>…</dd>
                                        </div>
                                    ) : (
                                        <>
                                            <div>
                                                <dt>Layer</dt>
                                                <dd>{`${String(props.stats.layer)} · ${String(props.stats.width)}×${String(props.stats.height)}`}</dd>
                                            </div>
                                            <div>
                                                <dt>Frames</dt>
                                                <dd>{`${number(props.stats.fps, 1)} fps`}</dd>
                                            </div>
                                            <div>
                                                <dt>Bitrate</dt>
                                                <dd>{`${number(props.stats.kbps / 1000, 1)} Mbit/s`}</dd>
                                            </div>
                                            <div>
                                                <dt>Decode</dt>
                                                <dd>{millis(props.stats.decodeMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>Round trip</dt>
                                                <dd>{millis(props.stats.rttMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>Glass to glass</dt>
                                                <dd>{millis(props.stats.g2gMs)}</dd>
                                            </div>
                                            <div>
                                                <dt>Skipped</dt>
                                                <dd>{String(props.stats.skippedGroups)}</dd>
                                            </div>
                                            {props.stats.host ? (
                                                <>
                                                    <div>
                                                        <dt>Capture</dt>
                                                        <dd>
                                                            {millis(props.stats.host.captureMs)}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt>Encode</dt>
                                                        <dd>{millis(props.stats.host.encodeMs)}</dd>
                                                    </div>
                                                    <div>
                                                        <dt>Publish</dt>
                                                        <dd>
                                                            {millis(props.stats.host.publishMs)}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt>Viewers</dt>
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
