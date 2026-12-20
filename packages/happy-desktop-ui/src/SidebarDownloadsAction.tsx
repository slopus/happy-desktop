import { formatNumber, formatPercent, t } from "happy-desktop-i18n";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { FileDownloadId, FileDownloadSnapshot } from "happy-desktop-state";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { escapeLayerRegister } from "./escapeLayers";

export interface SidebarDownloadsActionProps {
    /** Newest first. Empty draws nothing. */
    readonly downloads: readonly FileDownloadSnapshot[];
    readonly onCancel: (id: FileDownloadId) => void;
    readonly onRetry: (id: FileDownloadId) => void;
    readonly onDismiss: (id: FileDownloadId) => void;
    /** Puts away every finished and failed row. */
    readonly onFinishedClear: () => void;
    /** Opens the panel on the first render, for blueprint fixtures and tests. */
    readonly defaultOpen?: boolean;
}

/** A byte count as a person reads it. */
function sizeFormat(bytes: number): string {
    const words = t().shell.units;
    const size = (value: number) =>
        formatNumber(value, { maximumFractionDigits: 1, useGrouping: false });
    if (bytes < 1024) return words.bytes({ size: size(bytes) });
    if (bytes < 1024 * 1024) return words.kilobytes({ size: size(Math.round(bytes / 102.4) / 10) });
    if (bytes < 1024 * 1024 * 1024)
        return words.megabytes({ size: size(Math.round(bytes / (102.4 * 1024)) / 10) });
    return words.gigabytes({ size: size(Math.round(bytes / (102.4 * 1024 * 1024)) / 10) });
}

/** The share arrived, 0 to 1, where the whole size is known. */
function fraction(download: FileDownloadSnapshot): number | undefined {
    if (download.total === undefined || download.total <= 0) return undefined;
    return Math.min(1, download.received / download.total);
}

/** What a row says under the file's name. */
function detail(download: FileDownloadSnapshot): string {
    if (download.status === "failed") return download.message;
    if (download.status === "saved")
        return t().shell.downloads.downloaded({
            size: sizeFormat(download.total ?? download.received),
        });
    const share = fraction(download);
    return download.total === undefined || share === undefined
        ? `${sizeFormat(download.received)}`
        : t().shell.downloads.progress({
              received: sizeFormat(download.received),
              total: sizeFormat(download.total),
              percent: formatPercent(Math.floor(share * 100) / 100),
          });
}

/**
 * SidebarDownloadsAction — the footer mark for files being saved to this
 * machine. While any arrive it carries their combined share; once they are
 * done it carries a check, and a failure turns it red. Opened, it lists each
 * download with its progress, a way to stop it, and, for a failed one, a way
 * to try again. Absent while there is nothing to show.
 */
export function SidebarDownloadsAction(props: SidebarDownloadsActionProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    const root = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- the open popover owns a document-level outside-pointer listener and an Escape layer, with complete cleanup
    useLayoutEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target))
                setOpen(false);
        };
        document.addEventListener("pointerdown", outside, true);
        const escapeEnd = root.current
            ? escapeLayerRegister(root.current, "menu", () => setOpen(false))
            : undefined;
        return () => {
            document.removeEventListener("pointerdown", outside, true);
            escapeEnd?.();
        };
    }, [open]);

    if (props.downloads.length === 0) return null;
    const running = props.downloads.filter((download) => download.status === "downloading");
    const failed = props.downloads.some((download) => download.status === "failed");
    const finished = props.downloads.some((download) => download.status !== "downloading");
    // The mark's share counts only downloads whose size is known; one of
    // unknown size leaves it to say how many are running instead.
    const measured = running.every((download) => fraction(download) !== undefined);
    const totalBytes = running.reduce((sum, download) => sum + (download.total ?? 0), 0);
    const receivedBytes = running.reduce((sum, download) => sum + download.received, 0);
    const share =
        running.length > 0 && measured && totalBytes > 0
            ? Math.floor((receivedBytes / totalBytes) * 100)
            : undefined;
    const state = running.length > 0 ? "downloading" : failed ? "failed" : ("saved" as const);
    const label =
        running.length > 0
            ? share === undefined
                ? t().shell.downloads.downloading({ count: running.length })
                : t().shell.downloads.downloadingShare({
                      count: running.length,
                      percent: formatPercent(share / 100),
                  })
            : failed
              ? t().shell.downloads.failed
              : t().shell.downloads.finished;
    return (
        <div
            className="happy-sidebar-update happy-sidebar-downloads-action"
            data-happy-desktop-ui="sidebar-downloads-action"
            data-open={open ? "" : undefined}
            data-state={state}
            ref={root}
        >
            <button
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label={label}
                aria-pressed={open}
                className="happy-sidebar-update__trigger happy-sidebar-downloads-action__trigger"
                onClick={() => setOpen((current) => !current)}
                title={label}
                type="button"
            >
                <Icon
                    name={state === "failed" ? "alert" : state === "saved" ? "check" : "download"}
                    size={16}
                />
                {running.length > 0 ? (
                    <span className="happy-sidebar-downloads-action__count">
                        {share === undefined ? running.length : formatPercent(share / 100)}
                    </span>
                ) : null}
            </button>
            {open ? (
                <div
                    aria-label={t().shell.downloads.title}
                    className="happy-sidebar-update__panel happy-sidebar-downloads-action__panel"
                    role="dialog"
                >
                    <div className="happy-sidebar-downloads-action__head">
                        <span className="happy-sidebar-update__state">
                            {t().shell.downloads.title}
                        </span>
                        {finished ? (
                            <Button onClick={props.onFinishedClear} size="small" variant="ghost">
                                {t().shell.clear}
                            </Button>
                        ) : null}
                    </div>
                    <ol className="happy-sidebar-downloads-action__list">
                        {props.downloads.map((download) => {
                            const share = fraction(download);
                            return (
                                <li
                                    className="happy-sidebar-downloads-action__entry"
                                    data-status={download.status}
                                    key={download.id}
                                >
                                    <div className="happy-sidebar-downloads-action__text">
                                        <span
                                            className="happy-sidebar-downloads-action__name"
                                            title={download.name}
                                        >
                                            {download.name}
                                        </span>
                                        <span className="happy-sidebar-downloads-action__detail">
                                            {detail(download)}
                                        </span>
                                        {download.status === "downloading" ? (
                                            <span
                                                aria-label={t().shell.downloads.progressLabel({
                                                    name: download.name,
                                                })}
                                                aria-valuemax={100}
                                                aria-valuemin={0}
                                                {...(share === undefined
                                                    ? {}
                                                    : { "aria-valuenow": Math.floor(share * 100) })}
                                                className="happy-sidebar-downloads-action__track"
                                                data-indeterminate={
                                                    share === undefined ? "" : undefined
                                                }
                                                role="progressbar"
                                            >
                                                {share === undefined || share === 0 ? null : (
                                                    <span
                                                        className="happy-sidebar-downloads-action__fill"
                                                        style={
                                                            {
                                                                "--happy-progress": share,
                                                            } as CSSProperties
                                                        }
                                                    />
                                                )}
                                            </span>
                                        ) : null}
                                    </div>
                                    {download.status === "failed" ? (
                                        <Button
                                            aria-label={t().shell.downloads.retryNamed({
                                                name: download.name,
                                            })}
                                            icon="repeat"
                                            iconOnly
                                            onClick={() => props.onRetry(download.id)}
                                            size="small"
                                            title={t().common.action.tryAgain}
                                            variant="ghost"
                                        />
                                    ) : null}
                                    <Button
                                        aria-label={
                                            download.status === "downloading"
                                                ? t().shell.downloads.cancelNamed({
                                                      name: download.name,
                                                  })
                                                : t().shell.downloads.removeNamed({
                                                      name: download.name,
                                                  })
                                        }
                                        icon="close"
                                        iconOnly
                                        onClick={() =>
                                            download.status === "downloading"
                                                ? props.onCancel(download.id)
                                                : props.onDismiss(download.id)
                                        }
                                        size="small"
                                        title={
                                            download.status === "downloading"
                                                ? t().common.action.cancel
                                                : t().common.action.remove
                                        }
                                        variant="ghost"
                                    />
                                </li>
                            );
                        })}
                    </ol>
                </div>
            ) : null}
        </div>
    );
}
