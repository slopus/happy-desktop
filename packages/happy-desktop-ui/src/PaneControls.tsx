import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
import { Tooltip } from "./Tooltip";

/** One of a pane's own controls: open its menu, close it. */
export interface PaneControl {
    readonly id: string;
    readonly icon: IconName;
    /** The control's name, said by its tooltip and to a screen reader. */
    readonly label: string;
    readonly shortcut?: KeyboardShortcut;
    readonly disabled?: boolean;
    /**
     * Makes the control a menu: pressing it opens these rows instead of
     * reporting the control, and a chosen row is reported with `onMenuSelect`.
     */
    readonly menu?: readonly MenuItem[];
}

export type PaneControlsProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** What the controls belong to: "Launch plan pane". */
    label: string;
    controls: readonly PaneControl[];
    onControl: (id: string) => void;
    /** Reports the row chosen from a control that is a menu. */
    onMenuSelect?: (controlId: string, itemId: string) => void;
};

/**
 * C-378 PaneControls — the few small controls a pane keeps when it has no
 * header: more, then close.
 *
 * It is a row of quiet icon buttons and nothing else: no bar, no surface, no
 * rule. Its owner stands it where the pane's strip would end, in the
 * `trailing` lane of a `TabbedPane` whose bar is hidden, so the controls are
 * in one place whether the pane shows one document or a strip of several.
 * Close is given last and so stands at the pane's very edge, where a window's
 * close does; what else the pane offers is behind the menu beside it. A
 * floated chat carries the same row in its composer.
 */
export function PaneControls(props: PaneControlsProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "controls",
        "label",
        "onControl",
        "onMenuSelect",
        "style",
    ]);
    return (
        <div
            {...rest}
            aria-label={local.label}
            className={["happy-pane-controls", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="pane-controls"
            role="toolbar"
            style={local.style}
        >
            {local.controls.map((control) =>
                control.menu ? (
                    <MenuButton
                        align="end"
                        disabled={control.disabled}
                        icon={control.icon}
                        items={control.menu}
                        key={control.id}
                        label={control.label}
                        onSelect={(itemId) => local.onMenuSelect?.(control.id, itemId)}
                        overlay
                        placement="below"
                        size="small"
                        variant="ghost"
                    />
                ) : (
                    <Tooltip
                        key={control.id}
                        label={control.label}
                        placement="bottom"
                        shortcut={control.shortcut}
                    >
                        <Button
                            aria-label={control.label}
                            disabled={control.disabled}
                            icon={control.icon}
                            iconOnly
                            onClick={() => local.onControl(control.id)}
                            size="small"
                            variant="ghost"
                        />
                    </Tooltip>
                ),
            )}
        </div>
    );
}

/**
 * What a pane adds to the header of the view in front of it: where the header
 * stands, the pane's own menu rows, and its close.
 *
 * `lone` is a pane with one tab and no strip: the header is the pane's one row
 * of chrome, in the band at the pane's top edge. `strip` is a pane whose strip
 * stands in that band: the header is a bar of its own under it, with a
 * hairline between it and the view, and the tab itself has the close.
 */
export interface PaneHeaderChrome {
    readonly layout: "lone" | "strip";
    /** The pane's rows of the one `⋯`: moving the tab to the other pane, and so on. */
    readonly menu?: readonly MenuItem[];
    readonly onMenuSelect?: (itemId: string) => void;
    /** Takes the tab out of the pane. Absent for a tab that cannot leave, such as the task's own chat. */
    readonly onClose?: () => void;
    readonly closeLabel?: string;
    readonly closeShortcut?: KeyboardShortcut;
}

export type PaneHeaderProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /**
     * What the pane adds. Absent outside a pane, where there is no header and
     * the view alone is drawn, in the same frame, so that one kept in another
     * place gains or loses its header and nothing else.
     */
    chrome: PaneHeaderChrome | undefined;
    /** What the controls belong to: "Launch plan". */
    label: string;
    /** What stands for the view before its name, such as its author's avatar. */
    mark?: ReactNode;
    /** The view's name, given all the free width the row has. */
    title?: string;
    /** Makes the name renamable where it stands. Absent, it is only read. */
    rename?: PaneHeaderRename;
    /** Anything else that leads the row, such as a view's own switch, under a strip too. */
    lead?: ReactNode;
    /** The view's own buttons, between `⋯` and close. */
    tools?: ReactNode;
    /** The view's own rows of the one `⋯`, after the pane's. */
    menu?: readonly MenuItem[];
    onMenuSelect?: (itemId: string) => void;
    /** Marks `⋯` as standing for something shown, such as an open history. */
    menuSelected?: boolean;
    /** What `⋯` shows for a moment in place of its dots: how a row chosen from it went. */
    menuIcon?: IconName;
    /**
     * Under a strip, stands only the controls in the strip's own band, at its
     * far end, and draws no bar: the view starts directly under the strip,
     * whose tab names it. The pane keeps room for `⋯` there with `viewLane`.
     */
    band?: boolean;
    /**
     * The view the header belongs to. Given, the header and the view are laid
     * in one frame the header is placed from; absent, the header is placed
     * from its nearest positioned ancestor, which must start where the view
     * does.
     */
    children?: ReactNode;
};

/**
 * Renaming the view from its header: the name is pressed, becomes a field
 * holding it, and Enter or leaving the field saves what it holds.
 */
export interface PaneHeaderRename {
    /** Whether the name is a field now. */
    readonly editing: boolean;
    /** A name is being saved: the field keeps it and takes no typing. */
    readonly saving?: boolean;
    /** Why the name last given was refused, said beside the field. */
    readonly error?: string;
    /** What pressing the name does, said by its tooltip: "Rename todo list". */
    readonly label: string;
    readonly onOpen: () => void;
    readonly onCancel: () => void;
    readonly onSubmit: (name: string) => void;
}

/**
 * C-378 PaneHeader — the one row of chrome over a view in a pane: what it is
 * at the leading end, and `[⋯][the view's own buttons][×]` at the trailing.
 *
 * Lone, it takes no room of its own: it stands in the band the pane holds
 * clear above the view (`--happy-main-inset-top`), so the view starts directly
 * under it, and its name is centred across the row. Under a strip it is the
 * view's own bar, one row under the strip: the view starts below it, and
 * nothing of it runs under the controls. No rule separates the two while the
 * view is at its top; once the view is scrolled, a hairline runs under the
 * bar, as under the sidebar's header. A view with nothing of its own to put
 * there has no bar at all.
 *
 * The controls end half a button clear of whatever stands at the pane's
 * trailing end (`--happy-pane-header-end-lane`), or of the edge itself.
 * Lone, only the controls take the pointer: the rest of the row is the pane's
 * band, which can carry the tab.
 */
export function PaneHeader(props: PaneHeaderProps) {
    const [local, rest] = partitionComponentProps(props, [
        "band",
        "children",
        "chrome",
        "className",
        "label",
        "lead",
        "mark",
        "menu",
        "rename",
        "menuIcon",
        "menuSelected",
        "onMenuSelect",
        "style",
        "title",
        "tools",
    ]);
    const chrome = local.chrome;
    const band = local.band === true && chrome?.layout === "strip";
    const paneRows = chrome?.menu ?? [];
    const viewRows = local.menu ?? [];
    const rows: MenuItem[] =
        paneRows.length > 0 && viewRows.length > 0
            ? [...paneRows, { kind: "separator" }, ...viewRows]
            : [...paneRows, ...viewRows];
    const viewRow = (itemId: string) =>
        viewRows.some((row) => row.kind === "item" && row.id === itemId);
    const close = chrome?.layout === "lone" ? chrome.onClose : undefined;
    // Under a strip the bar is drawn only for what is the view's own; the tab
    // has the pane's rows and close, so a view with nothing of its own has no
    // bar, and its name is the tab's.
    const shown =
        chrome?.layout === "lone" ||
        local.lead !== undefined ||
        local.tools !== undefined ||
        viewRows.length > 0;
    const rename = local.title === undefined ? undefined : local.rename;
    // One ref for the header's life, so a render never re-attaches it.
    const [scrollWatch] = useState(() => paneHeaderScrollWatch);
    const closeLabel = chrome?.closeLabel ?? t().shell.tabs.closeTab;
    const header =
        chrome && shown ? (
            <div
                {...(local.children === undefined ? rest : {})}
                aria-label={local.label}
                className={[
                    "happy-pane-header",
                    local.children === undefined ? local.className : "",
                ]
                    .filter(Boolean)
                    .join(" ")}
                data-band={band ? "" : undefined}
                data-happy-desktop-ui="pane-header"
                data-layout={chrome.layout}
                ref={scrollWatch}
                role="toolbar"
                style={local.children === undefined ? local.style : undefined}
            >
                {band ? null : chrome.layout === "lone" ||
                  local.mark !== undefined ||
                  local.title !== undefined ||
                  local.lead !== undefined ? (
                    <div
                        className="happy-pane-header__lead"
                        data-happy-desktop-ui="pane-header-lead"
                    >
                        {local.mark !== undefined ? (
                            <span className="happy-pane-header__mark">{local.mark}</span>
                        ) : null}
                        {local.title === undefined ? null : rename?.editing ? (
                            <PaneHeaderNameField rename={rename} title={local.title} />
                        ) : rename ? (
                            <Tooltip label={rename.label} placement="bottom">
                                <button
                                    aria-label={`${local.title}, ${rename.label}`}
                                    className="happy-pane-header__name"
                                    data-editable=""
                                    data-happy-desktop-ui="pane-header-name"
                                    onClick={rename.onOpen}
                                    type="button"
                                >
                                    {local.title}
                                </button>
                            </Tooltip>
                        ) : (
                            <span
                                className="happy-pane-header__name"
                                data-happy-desktop-ui="pane-header-name"
                                title={local.title}
                            >
                                {local.title}
                            </span>
                        )}
                        {local.lead}
                    </div>
                ) : null}
                <div className="happy-pane-header__tools" data-happy-desktop-ui="pane-header-tools">
                    {band ? local.tools : null}
                    {rows.length > 0 ? (
                        <MenuButton
                            align="end"
                            icon={local.menuIcon ?? "more"}
                            items={rows}
                            label={t().common.word.more}
                            onSelect={(itemId) => {
                                if (viewRow(itemId)) local.onMenuSelect?.(itemId);
                                else chrome.onMenuSelect?.(itemId);
                            }}
                            overlay
                            placement="below"
                            selected={local.menuSelected}
                            size="small"
                            variant="ghost"
                        />
                    ) : null}
                    {band ? null : local.tools}
                    {close ? (
                        <Tooltip
                            label={closeLabel}
                            placement="bottom"
                            shortcut={chrome.closeShortcut}
                        >
                            <Button
                                aria-keyshortcuts={chrome.closeShortcut?.aria}
                                aria-label={closeLabel}
                                icon="close"
                                iconOnly
                                onClick={close}
                                size="small"
                                variant="ghost"
                            />
                        </Tooltip>
                    ) : null}
                </div>
            </div>
        ) : null;
    if (local.children === undefined) return header;
    return (
        <div
            {...rest}
            className={["happy-pane-header-frame", local.className].filter(Boolean).join(" ")}
            data-bare={chrome ? undefined : ""}
            data-happy-desktop-ui="pane-header-frame"
            style={local.style}
        >
            {header}
            {local.children}
        </div>
    );
}

/**
 * The name as a field while it is renamed. It opens holding the name, all of
 * it selected; Enter or leaving it saves, Escape puts the name back. An empty
 * field saves nothing.
 */
function PaneHeaderNameField(props: { title: string; rename: PaneHeaderRename }) {
    const rename = props.rename;
    // Escape has already put the name back: the blur that follows is not a save.
    const escaped = useRef(false);
    // One ref for the field's life, so a store notification never selects the
    // name again under the caret.
    const [fieldAttach] = useState(() => (node: HTMLInputElement | null) => {
        if (!node) return;
        escaped.current = false;
        node.focus({ preventScroll: true });
        node.select();
    });
    const finish = (value: string) => {
        if (escaped.current) return;
        if (value.trim() === "") rename.onCancel();
        else rename.onSubmit(value.trim());
    };
    return (
        <>
            <input
                aria-busy={rename.saving ? true : undefined}
                aria-invalid={rename.error === undefined ? undefined : true}
                aria-label={rename.label}
                className="happy-pane-header__name happy-pane-header__name-field"
                // Escape is the field's own: it puts the name back, and
                // closes nothing around it.
                data-escape-own=""
                data-happy-desktop-ui="pane-header-name-field"
                defaultValue={props.title}
                onBlur={(event) => finish(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") {
                        event.preventDefault();
                        finish(event.currentTarget.value);
                    } else if (event.key === "Escape") {
                        event.preventDefault();
                        event.stopPropagation();
                        escaped.current = true;
                        rename.onCancel();
                    }
                }}
                readOnly={rename.saving}
                ref={fieldAttach}
                spellCheck={false}
            />
            {rename.error === undefined ? null : (
                <span
                    className="happy-pane-header__note happy-pane-header__error"
                    data-happy-desktop-ui="pane-header-name-error"
                    role="alert"
                    title={rename.error}
                >
                    {rename.error}
                </span>
            )}
        </>
    );
}

/**
 * Marks a header `data-scrolled` while the view beside it is scrolled away
 * from its top, which is when the bar draws its hairline. Scrolling does not
 * bubble, so it is heard on the way down, from the element the header and its
 * view share. Every scrollport that moves vertically counts, the view's own
 * and any nested in it, so a code block scrolled sideways, or a nested list
 * back at its top, never takes the line away from a document read down the
 * page. The mark is set on the node directly: a scroll re-renders nothing.
 */
export function paneHeaderScrollWatch(node: HTMLElement | null) {
    const frame = node?.parentElement;
    if (!node || !frame) return;
    const away = new Set<Element>();
    const onScroll = (event: Event) => {
        const target = event.target;
        if (!(target instanceof Element) || target.scrollHeight <= target.clientHeight) return;
        if (target.scrollTop > 0) away.add(target);
        else away.delete(target);
        for (const element of away) if (!element.isConnected) away.delete(element);
        node.toggleAttribute("data-scrolled", away.size > 0);
    };
    frame.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => frame.removeEventListener("scroll", onScroll, { capture: true });
}
