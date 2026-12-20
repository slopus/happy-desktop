import { formatNumber, t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";

/** The small, renderer-local diagnostic sample shown in an explicit debug window. */
export interface LivePerformanceSnapshot {
    readonly droppedFrames: number;
    readonly fps?: number;
    readonly jsHeapLimitBytes?: number;
    readonly jsHeapUsedBytes?: number;
    readonly longestFrameMs?: number;
    readonly paused: boolean;
}

/** A lifecycle-bound source for live renderer diagnostics. */
export interface LivePerformanceStore {
    get(): LivePerformanceSnapshot;
    subscribe(listener: () => void): () => void;
}

function bytesShort(value: number | undefined): string {
    if (value === undefined || !Number.isFinite(value) || value < 0) return "—";
    const short = (amount: number) => formatNumber(amount, { maximumFractionDigits: 1 });
    if (value >= 1024 * 1024 * 1024) return `${short(value / (1024 * 1024 * 1024))}G`;
    if (value >= 1024 * 1024) return `${short(value / (1024 * 1024))}M`;
    if (value >= 1024) return `${short(value / 1024)}K`;
    return `${short(value)}B`;
}

function performanceLabel(snapshot: LivePerformanceSnapshot): string {
    const words = t().shell.performance;
    if (snapshot.paused) return words.pausedLabel;
    const fps =
        snapshot.fps === undefined
            ? words.waitingForSample
            : words.framesPerSecond({ count: snapshot.fps });
    const heap =
        snapshot.jsHeapUsedBytes === undefined
            ? words.heapUnavailableLabel
            : snapshot.jsHeapLimitBytes === undefined
              ? words.heapLabel({ used: bytesShort(snapshot.jsHeapUsedBytes) })
              : words.heapOfLabel({
                    used: bytesShort(snapshot.jsHeapUsedBytes),
                    limit: bytesShort(snapshot.jsHeapLimitBytes),
                });
    const dropped = words.droppedFrames({ count: snapshot.droppedFrames });
    return snapshot.longestFrameMs === undefined
        ? words.summary({ fps, heap, dropped })
        : words.summaryLongest({ fps, heap, dropped, longest: snapshot.longestFrameMs });
}

/**
 * A quiet readout for the development panel. It subscribes to one external
 * sampler and never opens a product-state subscription or announces each
 * one-second change to assistive technology.
 */
export function LivePerformanceIndicator(props: { store: LivePerformanceStore }) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const label = performanceLabel(snapshot);
    const words = t().shell.performance;
    const fps = snapshot.paused
        ? words.paused
        : words.fps({ fps: snapshot.fps === undefined ? "—" : formatNumber(snapshot.fps) });
    const heap =
        snapshot.jsHeapUsedBytes === undefined
            ? words.unavailable
            : `${bytesShort(snapshot.jsHeapUsedBytes)}${
                  snapshot.jsHeapLimitBytes === undefined
                      ? ""
                      : ` / ${bytesShort(snapshot.jsHeapLimitBytes)}`
              }`;
    const longest =
        snapshot.longestFrameMs === undefined
            ? "—"
            : words.milliseconds({ ms: snapshot.longestFrameMs });
    return (
        <div
            aria-label={label}
            className="happy-live-performance"
            data-happy-desktop-ui="live-performance"
            role="group"
            title={label}
        >
            <span
                className="happy-live-performance__metric"
                data-happy-desktop-ui="live-performance-fps-label"
            >
                {words.fpsLabel}
            </span>
            <span
                className="happy-live-performance__value"
                data-happy-desktop-ui="live-performance-fps"
            >
                {fps}
            </span>
            <span
                className="happy-live-performance__metric"
                data-happy-desktop-ui="live-performance-heap-label"
            >
                {words.heap}
            </span>
            <span
                className="happy-live-performance__value"
                data-happy-desktop-ui="live-performance-heap"
            >
                {heap}
            </span>
            <span
                className="happy-live-performance__metric"
                data-happy-desktop-ui="live-performance-longest-label"
            >
                {words.longestFrame}
            </span>
            <span
                className="happy-live-performance__value"
                data-happy-desktop-ui="live-performance-longest"
            >
                {longest}
            </span>
            <span
                className="happy-live-performance__metric"
                data-happy-desktop-ui="live-performance-dropped-label"
            >
                {words.dropped}
            </span>
            <span
                className="happy-live-performance__value"
                data-dropped={snapshot.droppedFrames > 0 ? "true" : undefined}
                data-happy-desktop-ui="live-performance-dropped"
            >
                {snapshot.droppedFrames}
            </span>
        </div>
    );
}
