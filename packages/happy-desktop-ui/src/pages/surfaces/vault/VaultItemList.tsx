import {
    useId,
    useLayoutEffect,
    useRef,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    happyAgentVaultNameShown,
    happyAgentVaultPathShown,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultListItem,
    type HappyAgentVaultRow,
    type HappyAgentVaultRowUploads,
    type HappyAgentVaultUpload,
} from "happy-desktop-state";
import { Badge } from "../../../Badge";
import { Button } from "../../../Button";
import type { LocalTimeZone } from "../../../localTime";
import { ScrollArea } from "../../../Scrollbar";
import {
    VaultItemTile,
    vaultParentPath,
    vaultTileSubject,
    vaultSizeText,
    vaultTimeText,
    type VaultTileSubject,
} from "./vaultPresentation";
import { t } from "happy-desktop-i18n";

/**
 * One row of the card, as the feed's: a 36px tile, the name, and a line
 * under it. The list lays the rows out by this one height, so it changes with
 * `.happy-vault-card-row` in happy-agent-vault.css.
 */
const ROW_HEIGHT = 64;

export type VaultItemListMode =
    | { readonly kind: "folder" }
    /** Deleted items, each with where it was. */
    | { readonly kind: "trash"; readonly paths: ReadonlyMap<HappyAgentVaultItemId, string> };

/** The row at the top of the viewport: which, where it stood, and how far it is scrolled past. */
export interface VaultListPlace {
    readonly rowId: string;
    readonly index: number;
    readonly offset: number;
}

/** Where the reader is in a listing, kept by its owner. */
export interface VaultListPlaceMemory {
    /** Another key is another listing, whose own place is gone to. */
    readonly key: string;
    /** `undefined` is the listing's start. */
    readonly read: () => VaultListPlace | undefined;
    readonly write: (place: VaultListPlace | undefined) => void;
}

export interface VaultItemListProps<Item extends HappyAgentVaultListItem = HappyAgentVaultItem> {
    /** A `.artifact` is a file like any other here; see the vault snapshot's `artifactsPlain`. */
    artifactsPlain?: boolean | undefined;
    mode: VaultItemListMode;
    /** The folder's rows, uploads among its items where they will stand; the Trash's items. */
    rows: readonly HappyAgentVaultRow<Item>[];
    selectedId?: Item["id"];
    /**
     * Keeps the reader's place: across leaving the listing and coming back,
     * and as rows come and go above it, which then move nothing on screen.
     */
    place?: VaultListPlaceMemory;
    /**
     * The folder a drop on the list's own space lands in, `null` being the
     * root; absent where nothing can be dropped, as in the Trash.
     */
    dropFolderId?: HappyAgentVaultItemId | null;
    /** Drawn instead of the card when there is nothing in it. */
    empty: ReactNode;
    /** Drawn over the card, inside the scrollport: the Trash's note. */
    lead?: ReactNode;
    label: string;
    now: number;
    zone: LocalTimeZone;
    thumbnailOf?: (entry: Item) => string | undefined;
    onSelect: (itemId: Item["id"] | undefined) => void;
    onOpen: (entry: Item) => void;
    /** The pointer or the arrow keys came to an item, which is likely opened next. */
    onApproach?: (entry: Item) => void;
    onMenu: (entry: Item, x: number, y: number) => void;
    /** Absent where the reader can only look: nothing is deleted, and no row is carried. */
    onDelete?: (itemId: Item["id"]) => void;
    /** The Trash's. */
    onRestore?: (itemId: Item["id"]) => void;
    /** Sends a failed upload again. */
    onUploadRetry?: (uploadId: string) => void;
    /** Cancels an upload still going, or takes a failed one off its row. */
    onUploadDismiss?: (uploadId: string) => void;
}

/** How far down a place is in `rows`, its row found again or, gone, the one now where it stood. */
function placeTop(
    place: VaultListPlace | undefined,
    rows: readonly { readonly id: string }[],
): number | undefined {
    if (place === undefined) return undefined;
    const found = rows.findIndex((row) => row.id === place.rowId);
    const index = found === -1 ? Math.min(place.index, rows.length - 1) : found;
    return Math.max(0, index * ROW_HEIGHT + place.offset);
}

/** What a row says under its name: when, and how big or what it is. */
function rowDetail(
    props: Pick<VaultItemListProps, "artifactsPlain" | "mode" | "now" | "zone">,
    entry: HappyAgentVaultListItem,
): string {
    const mode = props.mode;
    const words = t().surfaces.vault.row;
    if (mode.kind === "trash") {
        const at = entry.deletedAt ?? entry.updatedAt ?? props.now;
        const from = happyAgentVaultPathShown(
            vaultParentPath(mode.paths.get(entry.id as HappyAgentVaultItemId) ?? ""),
            props.artifactsPlain,
        );
        const when = vaultTimeText(at, props.now, props.zone);
        return from === "" ? words.deleted({ when }) : words.deletedFrom({ when, from });
    }
    const when =
        entry.updatedAt === null ? "" : vaultTimeText(entry.updatedAt, props.now, props.zone);
    if (entry.kind === "folder") return when;
    if (entry.kind === "artifact" && !props.artifactsPlain) return words.app({ when });
    const size = entry.size === null ? "" : vaultSizeText(entry.size);
    return [when, size].filter(Boolean).join(" · ");
}

/** Where an upload stands, in words. */
function uploadText(upload: HappyAgentVaultUpload, artifactsPlain: boolean | undefined): string {
    const words = t().surfaces.vault.upload;
    switch (upload.phase) {
        case "waiting":
            return words.waiting;
        case "sending":
            return words.sending({
                sent: vaultSizeText(upload.sent),
                size: vaultSizeText(upload.size),
            });
        case "placing":
            return upload.kind === "artifact" && !artifactsPlain
                ? words.readingApp
                : words.finishing;
        case "failed":
            return upload.error.message;
    }
}

/** How far an upload has gone, from 0 to 1: placing, every byte is there. */
function uploadProgress(upload: HappyAgentVaultUpload): number {
    if (upload.phase === "placing") return 1;
    return upload.size === 0 ? 0 : Math.min(1, upload.sent / upload.size);
}

/** What a folder's row says about the uploads going somewhere inside it. */
function withinText(within: HappyAgentVaultRowUploads): string {
    const words = t().surfaces.vault.upload;
    const going = within.going === 0 ? undefined : words.uploading({ count: within.going });
    const failed = within.failed === 0 ? undefined : words.failed({ count: within.failed });
    return [going, failed].filter(Boolean).join(" · ");
}

/** A thin bar on a row's detail line; it fills by transform, so progress never relays out the row. */
function RowProgress(props: { label: string; value: number }) {
    return (
        <span
            aria-label={props.label}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={Math.round(props.value * 100)}
            className="happy-vault-card-row__bar"
            role="progressbar"
        >
            <span
                className="happy-vault-card-row__fill"
                style={{ transform: `scaleX(${String(props.value)})` }}
            />
        </span>
    );
}

/** The tile a file still being sent wears: the one its item will. */
function uploadSubject(
    upload: HappyAgentVaultUpload,
    name: string,
    artifactsPlain: boolean | undefined,
): VaultTileSubject {
    return upload.kind === "artifact" && !artifactsPlain
        ? { kind: "artifact" }
        : { kind: "file", name, mediaType: upload.mediaType };
}

/**
 * A folder's contents, or the Trash's items, as one inset grouped card: the
 * folders, then the files, each a row with its tile, its name, and when it
 * changed, the way the phone's vault draws them. A row opens on a click: a
 * folder goes in, a file opens. Only the rows on screen exist, so a folder of
 * thousands scrolls as lightly as one of ten.
 *
 * A file being sent is drawn in the row its item will take, dimmed, with its
 * progress on its detail line and a way to cancel it; when it lands, that row
 * becomes the item's in place, keeping its key, its slot and its height. A
 * new version being sent draws its progress on the file's own row, and a
 * folder with uploads going inside it says so on its row.
 *
 * The listing is one tab stop. The arrow keys move the selection, Enter opens
 * it, and Command-Backspace or Delete moves it to the Trash; the selected row
 * is announced as the active option rather than taking the focus itself.
 *
 * A task's Context lists its files here too. It gives no `onDelete`, so its
 * rows are only looked at, and a `place`, so the reader's stays put while
 * agents add and delete files around it.
 */
export function VaultItemList<Item extends HappyAgentVaultListItem = HappyAgentVaultItem>(
    props: VaultItemListProps<Item>,
) {
    const mode = props.mode;
    const viewport = useRef<HTMLDivElement | null>(null);
    const baseId = useId();
    // TanStack Virtual deliberately owns mutable measurement functions. Keep
    // this leaf outside compiler memoization, as FileTree does.
    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: props.rows.length,
        estimateSize: () => ROW_HEIGHT,
        getItemKey: (index) => props.rows[index]?.id ?? index,
        getScrollElement: () => viewport.current,
        initialOffset: () => placeTop(props.place?.read(), props.rows) ?? 0,
        initialRect: { width: 0, height: 480 },
        overscan: 6,
        useFlushSync: false,
    });
    const place = props.place;
    const placeKey = place?.key;
    // The place is a row, so wherever that row now stands is scrolled to before
    // the change is painted.
    // eslint-disable-next-line happy-react/no-layout-effect -- A scroll position cannot be rendered; it is set between layout and paint.
    useLayoutEffect(() => {
        const element = viewport.current;
        if (element === null || place === undefined || props.rows.length === 0) return;
        const top = placeTop(place.read(), props.rows) ?? 0;
        if (Math.abs(element.scrollTop - top) < 1) return;
        element.scrollTop = top;
        // The browser says so only later; told now, the rows there are drawn in this same frame.
        element.dispatchEvent(new Event("scroll"));
        // Only another listing or other rows move the reader, never a new `place` object.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [placeKey, props.rows]);
    const placeWrite = () => {
        const top = viewport.current?.scrollTop;
        if (place === undefined || top === undefined || props.rows.length === 0) return;
        const index = Math.min(props.rows.length - 1, Math.floor(top / ROW_HEIGHT));
        place.write(
            top <= 0
                ? undefined
                : { rowId: props.rows[index]!.id, index, offset: top - index * ROW_HEIGHT },
        );
    };
    const selectedIndex =
        props.selectedId === undefined
            ? -1
            : props.rows.findIndex((row) => row.id === props.selectedId);
    /** The item `index` stands for, and none for a file still being sent: it cannot be picked. */
    const itemAt = (index: number): Item | undefined => {
        const row = props.rows[index];
        return row?.kind === "item" ? row.item : undefined;
    };
    /** The nearest item from `index` on in `direction`, past the uploads, or `undefined`. */
    const itemFrom = (index: number, direction: 1 | -1): number | undefined => {
        for (let at = index; at >= 0 && at < props.rows.length; at += direction)
            if (itemAt(at) !== undefined) return at;
        return undefined;
    };
    // A screen may draw a pick a frame after it was made. A key pressed before
    // then goes on from the pick, for as long as the list still shows what it was made on.
    const picked = useRef<
        | { readonly id: Item["id"] | undefined; readonly rows: unknown; readonly shown: unknown }
        | undefined
    >(undefined);
    const pick = (id: Item["id"] | undefined) => {
        picked.current = { id, rows: props.rows, shown: props.selectedId };
        props.onSelect(id);
    };
    const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget) return;
        const count = props.rows.length;
        const held = picked.current;
        const at =
            held !== undefined && held.rows === props.rows && held.shown === props.selectedId
                ? props.rows.findIndex((row) => row.id === held.id)
                : selectedIndex;
        const selected = itemAt(at);
        if ((event.key === "Backspace" && event.metaKey) || event.key === "Delete") {
            if (selected && mode.kind !== "trash" && props.onDelete) {
                event.preventDefault();
                picked.current = undefined;
                props.onDelete(selected.id);
            }
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "Enter") {
            if (selected) {
                event.preventDefault();
                picked.current = undefined;
                props.onOpen(selected);
            }
            return;
        }
        if (event.key === "Escape" && selected) {
            event.preventDefault();
            pick(undefined);
            return;
        }
        const step: Record<string, 1 | -1> = { ArrowUp: -1, ArrowDown: 1 };
        let next: number | undefined;
        if (event.key in step) {
            const direction = step[event.key]!;
            next = at === -1 ? itemFrom(0, 1) : (itemFrom(at + direction, direction) ?? at);
        } else if (event.key === "Home") next = itemFrom(0, 1);
        else if (event.key === "End") next = itemFrom(count - 1, -1);
        if (next === undefined || count === 0) return;
        event.preventDefault();
        const entry = itemAt(next);
        if (!entry) return;
        pick(entry.id);
        props.onApproach?.(entry);
        virtualizer.scrollToIndex(next, { align: "auto" });
    };
    const optionId = (itemId: string) => `${baseId}-${itemId}`;
    const last = props.rows.length - 1;
    const row = (entry: HappyAgentVaultRow<Item>, index: number): ReactNode => {
        // One element tree for an item and an upload alike, so the row an
        // upload is drawn in is the one its item takes over when it lands.
        const item = entry.kind === "item" ? entry.item : undefined;
        const upload = entry.upload;
        const within = entry.kind === "item" ? entry.within : undefined;
        const name = happyAgentVaultNameShown(
            item?.name ?? (entry.kind === "upload" ? entry.name : ""),
            props.artifactsPlain,
        );
        const thumbnail = item ? props.thumbnailOf?.(item) : undefined;
        const going = upload !== undefined && upload.phase !== "failed";
        const detail = upload ? (
            <>
                <RowProgress
                    label={t().surfaces.vault.row.progress({
                        name,
                        status: uploadText(upload, props.artifactsPlain),
                    })}
                    value={uploadProgress(upload)}
                />
                <span
                    className="happy-vault-card-row__status"
                    title={uploadText(upload, props.artifactsPlain)}
                >
                    {uploadText(upload, props.artifactsPlain)}
                </span>
            </>
        ) : within && within.going > 0 ? (
            <>
                <RowProgress
                    label={t().surfaces.vault.row.progress({ name, status: withinText(within) })}
                    value={within.size === 0 ? 0 : Math.min(1, within.sent / within.size)}
                />
                <span className="happy-vault-card-row__status">{withinText(within)}</span>
            </>
        ) : within ? (
            withinText(within)
        ) : item ? (
            rowDetail(props, item)
        ) : null;
        return (
            // The listbox owns focus and keys through aria-activedescendant; a
            // focusable option would take focus on click and strand the keys.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
            <div
                aria-disabled={item ? undefined : true}
                aria-selected={entry.id === props.selectedId}
                className="happy-vault-card-row"
                data-first={index === 0 ? "" : undefined}
                data-happy-desktop-ui={mode.kind === "trash" ? "vault-trash-row" : "vault-row"}
                data-last={index === last ? "" : undefined}
                data-pending={item ? undefined : ""}
                data-selected={entry.id === props.selectedId ? "" : undefined}
                data-upload={upload?.phase}
                data-vault-entry={item?.id}
                // A folder in the Trash cannot be opened, so it takes no drop either.
                {...(item?.kind === "folder" && mode.kind !== "trash"
                    ? { "data-vault-drop": item.id }
                    : {})}
                draggable={
                    item !== undefined && mode.kind !== "trash" && props.onDelete !== undefined
                }
                id={optionId(entry.id)}
                onClick={() => {
                    if (!item) return;
                    picked.current = undefined;
                    props.onSelect(item.id);
                    props.onOpen(item);
                }}
                onContextMenu={(event: MouseEvent) => {
                    event.preventDefault();
                    if (!item) return;
                    picked.current = undefined;
                    props.onSelect(item.id);
                    props.onMenu(item, event.clientX, event.clientY);
                }}
                onPointerEnter={() => {
                    if (item) props.onApproach?.(item);
                }}
                role="option"
            >
                <VaultItemTile
                    item={
                        item
                            ? vaultTileSubject(item, props.artifactsPlain)
                            : upload
                              ? uploadSubject(upload, name, props.artifactsPlain)
                              : { kind: "artifact" }
                    }
                    {...(thumbnail ? { thumbnail } : {})}
                />
                <span className="happy-vault-card-row__text">
                    <span className="happy-vault-card-row__title">
                        <span className="happy-vault-card-row__name" title={name}>
                            {name}
                        </span>
                        {item?.kind === "folder" && item.role === "skills" ? (
                            <Badge
                                className="happy-vault-card-row__badge"
                                label={t().surfaces.vault.row.skills}
                                variant="accent"
                            />
                        ) : null}
                    </span>
                    <span
                        className="happy-vault-card-row__detail"
                        data-failed={
                            upload?.phase === "failed" ||
                            (within !== undefined && within.going === 0)
                                ? ""
                                : undefined
                        }
                        data-progress={
                            upload !== undefined || (within !== undefined && within.going > 0)
                                ? ""
                                : undefined
                        }
                    >
                        {detail}
                    </span>
                </span>
                {mode.kind === "trash" && item ? (
                    <Button
                        onClick={(event) => {
                            event.stopPropagation();
                            props.onRestore?.(item.id);
                        }}
                        size="small"
                        tabIndex={-1}
                        variant="ghost"
                    >
                        {t().surfaces.vault.page.restore}
                    </Button>
                ) : upload ? (
                    <span className="happy-vault-card-row__actions">
                        {upload.phase === "failed" && upload.retryable ? (
                            <Button
                                onClick={(event) => {
                                    event.stopPropagation();
                                    props.onUploadRetry?.(upload.id);
                                }}
                                size="small"
                                tabIndex={-1}
                                variant="ghost"
                            >
                                {t().common.action.retry}
                            </Button>
                        ) : null}
                        <Button
                            aria-label={
                                going
                                    ? t().surfaces.vault.upload.cancelNamed({ name })
                                    : t().surfaces.vault.upload.dismissNamed({ name })
                            }
                            icon="close"
                            iconOnly
                            onClick={(event) => {
                                event.stopPropagation();
                                props.onUploadDismiss?.(upload.id);
                            }}
                            size="small"
                            tabIndex={-1}
                            title={
                                going ? t().surfaces.vault.upload.cancel : t().common.action.dismiss
                            }
                            variant="ghost"
                        />
                    </span>
                ) : null}
            </div>
        );
    };
    const dropKey = props.dropFolderId === undefined ? undefined : (props.dropFolderId ?? "");
    return (
        <ScrollArea
            className="happy-vault-list"
            data-happy-desktop-ui="vault-list"
            data-vault-drop={dropKey}
            viewportClassName="happy-vault-list__viewport"
            viewportProps={{
                "aria-activedescendant":
                    selectedIndex === -1 ? undefined : optionId(props.rows[selectedIndex]!.id),
                "aria-label": props.label,
                onKeyDown: keyDown,
                ...(place === undefined ? {} : { onScroll: placeWrite }),
                role: "listbox",
                tabIndex: 0,
            }}
            viewportRef={viewport}
        >
            <div className="happy-vault-list__content">
                {props.lead}
                {props.rows.length === 0 ? (
                    <div className="happy-vault-list__empty">{props.empty}</div>
                ) : (
                    // The rows leave the flow so the card is as tall as all of
                    // them while only the drawn ones exist; this box holds that
                    // height open.
                    <div
                        className="happy-vault-list__card"
                        style={{ height: `${String(virtualizer.getTotalSize())}px` }}
                    >
                        {virtualizer.getVirtualItems().map((item) => {
                            const entry = props.rows[item.index];
                            return entry ? (
                                <div
                                    className="happy-vault-list__slot"
                                    key={item.key}
                                    role="presentation"
                                    style={{
                                        height: `${String(item.size)}px`,
                                        transform: `translateY(${String(item.start)}px)`,
                                    }}
                                >
                                    {row(entry, item.index)}
                                </div>
                            ) : null;
                        })}
                    </div>
                )}
            </div>
        </ScrollArea>
    );
}
