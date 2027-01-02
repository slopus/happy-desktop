import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { ScrollArea } from "./Scrollbar";
/**
 * Three content-height widths, and three fixed frames whose body scrolls:
 * `sheet`; `sections`, for one thing's settings split by `ModalSections`; and
 * `wide` for a whole page of work opened over another, such as a quest over
 * the list it is in.
 */
export type ModalSize = "small" | "medium" | "large" | "sheet" | "sections" | "wide";
/**
 * How a card holds its place while what it shows changes. A card without a
 * frame is as tall as its content and centred on it, so any change of height
 * moves its header up and its buttons down by half of it; that suits only a
 * dialog whose height never changes while it is open.
 *
 * - `anchored`: the top edge sits where its size's frame (280, 560 or 720
 *   tall, clamped to the window) would and stays there. The card is as tall
 *   as its content, up to the frame, so only its bottom edge moves. With
 *   `anchorHeight`, the top edge is set once so that the tallest view of the
 *   flow would be centred in the window instead; the card grows down to the
 *   window's gutter and then scrolls its body.
 *
 * `sheet`, `sections` and `wide` are already fixed frames and take no `frame`.
 */
export type ModalFrame = "anchored";
export type ModalTone = "default" | "danger";
export type ModalProps = {
    className?: string;
    closeLabel?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    title: string;
    /**
     * Drawn where the title is, for a title that is also a way back, such as
     * the path to what the dialog shows. `title` still names the dialog.
     */
    heading?: ReactNode;
    /** Acts on what the dialog shows, before the close button. */
    actions?: ReactNode;
    children: ReactNode;
    /**
     * The content scrolls itself: it is handed the whole body, without insets
     * or a scrollport around it. For a fixed frame alone.
     */
    fill?: boolean;
    footer?: ReactNode;
    onClose?: () => void;
    /**
     * The dialog's own work is running and it cannot be left for the moment:
     * the close and back controls keep their places, unpressable. Dropping
     * `onClose` or `onBack` instead would take the control away, and a header
     * keeps its contents for as long as the dialog is open.
     */
    busy?: boolean;
    /**
     * Goes back one step of a flow. The dialog shows its one back control, a
     * chevron in the header's leading slot, in place of `icon` or `leading`
     * and in their box, so the title does not move as it comes and goes. Pass
     * it only on a step that has a previous one.
     */
    onBack?: () => void;
    /** Names where back leads, such as "Back to providers". */
    backLabel?: string;
    size?: ModalSize;
    frame?: ModalFrame;
    /**
     * For `frame="anchored"`: the height of the tallest view the flow shows in
     * this card. The top edge is set so that view would be centred, and every
     * shorter view hangs from the same top. Without it, the size's frame
     * (280, 560 or 720) stands in.
     */
    anchorHeight?: number;
    tone?: ModalTone;
    icon?: IconName;
    /**
     * What leads the title in place of `icon`, such as a back button or a
     * vendor's tile, in the same 28px slot so swapping one for the other
     * moves nothing.
     */
    leading?: ReactNode;
    /**
     * One line under the title, in the title's column, such as who a setup is
     * for; the leading slot centres on both lines.
     */
    description?: string;
    /** Fixed content under the title, above the scrolling body: who or what the dialog is about. */
    subheader?: ReactNode;
};
/**
 * C-028 Modal — dialog card with header / body / footer on a raised surface.
 *
 * The root `.happy-modal` is a transparent centering layer (no scrim, no fixed
 * positioning) so the dialog renders as a screenshot-safe specimen; a consuming
 * app portals it over its own backdrop. The measured card is the inner
 * `data-happy-desktop-ui="modal-dialog"`: three fixed widths (360 / 480 / 640), or
 * a fixed frame clamped to the window, whose body scrolls and whose size never
 * follows its content — `sheet` (640×720), `sections` (800×600) or `wide` (960×800) — a 14px
 * shell radius, header (optional leading icon chip + title + close), a scrollable
 * body slot, and an optional right-aligned footer action row.
 *
 * A dialog whose content can change height while it is open (steps, a choice
 * that swaps its fields, an error that appears) declares a `frame`, so its
 * header holds one position; see `ModalFrame` and DESIGN.md "Dialogs hold
 * their frame".
 */
export function Modal(props: ModalProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "closeLabel",
        "style",
        "title",
        "heading",
        "actions",
        "fill",
        "children",
        "footer",
        "onClose",
        "busy",
        "onBack",
        "backLabel",
        "size",
        "frame",
        "anchorHeight",
        "tone",
        "icon",
        "leading",
        "subheader",
        "description",
    ]);
    const size = () => local.size ?? "medium";
    const tone = () => local.tone ?? "default";
    const fixed = size() === "sheet" || size() === "sections" || size() === "wide";
    const anchorHeight = !fixed && local.frame === "anchored" ? local.anchorHeight : undefined;
    return (
        <div
            {...rest}
            className={["happy-modal", local.className].filter(Boolean).join(" ")}
            data-frame={fixed ? undefined : local.frame}
            data-frame-size={fixed || !local.frame ? undefined : size()}
            data-anchor-height={anchorHeight}
            data-happy-desktop-ui="modal"
            style={
                anchorHeight === undefined
                    ? local.style
                    : ({
                          ...local.style,
                          "--happy-modal-frame-height": `${String(anchorHeight)}px`,
                      } as CSSProperties)
            }
        >
            <div
                aria-label={local.title}
                aria-modal="true"
                className="happy-modal__dialog"
                data-happy-desktop-ui="modal-dialog"
                data-size={size()}
                data-tone={tone()}
                role="dialog"
            >
                <header className="happy-modal__header" data-happy-desktop-ui="modal-header">
                    {local.onBack ? (
                        <span
                            className="happy-modal__leading"
                            data-happy-desktop-ui="modal-leading"
                        >
                            <Button
                                aria-label={local.backLabel ?? t().common.action.back}
                                className="happy-modal__back"
                                disabled={local.busy === true}
                                icon="chevron-left"
                                iconOnly
                                onClick={() => local.onBack?.()}
                                size="small"
                                variant="ghost"
                            />
                        </span>
                    ) : local.leading !== undefined ? (
                        <span
                            className="happy-modal__leading"
                            data-happy-desktop-ui="modal-leading"
                        >
                            {local.leading}
                        </span>
                    ) : local.icon ? (
                        ((name) => (
                            <span className="happy-modal__icon" data-happy-desktop-ui="modal-icon">
                                <Icon name={name} size={18} />
                            </span>
                        ))(local.icon)
                    ) : null}
                    {local.heading !== undefined ? (
                        <div className="happy-modal__heading">{local.heading}</div>
                    ) : local.description === undefined ? (
                        <h2 className="happy-modal__title" data-happy-desktop-ui="modal-title">
                            {local.title}
                        </h2>
                    ) : (
                        <span className="happy-modal__titles">
                            <h2 className="happy-modal__title" data-happy-desktop-ui="modal-title">
                                {local.title}
                            </h2>
                            <p
                                className="happy-modal__description"
                                data-happy-desktop-ui="modal-description"
                            >
                                {local.description}
                            </p>
                        </span>
                    )}
                    {local.actions}
                    {local.onClose ? (
                        <Button
                            aria-label={local.closeLabel ?? t().common.action.close}
                            className="happy-modal__close"
                            disabled={local.busy === true}
                            icon="close"
                            iconOnly
                            onClick={() => local.onClose?.()}
                            size="small"
                            variant="ghost"
                        />
                    ) : null}
                </header>
                {local.subheader !== undefined ? (
                    <div className="happy-modal__subheader" data-happy-desktop-ui="modal-subheader">
                        {local.subheader}
                    </div>
                ) : null}
                {/* A modal's body shows its bar whenever it overflows, so content below the fold is never a surprise. */}
                {local.fill ? (
                    <div className="happy-modal__fill" data-happy-desktop-ui="modal-body">
                        {local.children}
                    </div>
                ) : (
                    <ScrollArea
                        axes="both"
                        className="happy-modal__body"
                        data-happy-desktop-ui="modal-body"
                        data-scrollbar-always=""
                        viewportClassName="happy-modal__body-viewport"
                    >
                        <div
                            className="happy-modal__body-content"
                            data-happy-desktop-ui="modal-body-content"
                        >
                            {local.children}
                        </div>
                    </ScrollArea>
                )}
                {local.footer ? (
                    <footer className="happy-modal__footer" data-happy-desktop-ui="modal-footer">
                        {local.footer}
                    </footer>
                ) : null}
            </div>
        </div>
    );
}
