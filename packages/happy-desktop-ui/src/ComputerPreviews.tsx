import { t } from "happy-desktop-i18n";
import { Button } from "./Button";
import { MenuButton } from "./MenuButton";
import { Tooltip } from "./Tooltip";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** One computer preview as a row or menu item names it. */
export interface ComputerPreviewItem {
    readonly id: string;
    readonly title: string;
    /** The screen's size. */
    readonly detail: string;
    /** Still starting on its computer: it can be opened, and shows so. */
    readonly starting?: boolean;
}

export interface ComputerPreviewGroupProps {
    readonly previews: readonly ComputerPreviewItem[];
    readonly onOpen: (id: string) => void;
}

/**
 * ComputerPreviewGroup — the previews an agent opened on its computer, as a
 * group in its Activity: a screen stream per row, each opening where the
 * reader looks at it. With none, nothing is drawn.
 */
export function ComputerPreviewGroup(props: ComputerPreviewGroupProps) {
    if (props.previews.length === 0) return null;
    return (
        <section className="computer-preview-group" data-happy-desktop-ui="computer-preview-group">
            <h3 className="computer-preview-group__heading">
                <span className="computer-preview-group__label">
                    {t().shell.computerPreviews.previews}
                </span>
                <span className="computer-preview-group__detail">
                    {t().shell.computerPreviews.openCount({ count: props.previews.length })}
                </span>
            </h3>
            <div className="computer-preview-group__rows">
                {props.previews.map((preview) => (
                    <button
                        className="computer-preview-row"
                        data-happy-desktop-ui="computer-preview-row"
                        key={preview.id}
                        onClick={() => props.onOpen(preview.id)}
                        type="button"
                    >
                        <span className="computer-preview-row__mark" aria-hidden="true">
                            <Ionicon name="desktop-outline" size={16} />
                        </span>
                        <span className="computer-preview-row__text">
                            <span className="computer-preview-row__title">{preview.title}</span>
                            <span className="computer-preview-row__detail">
                                {preview.starting
                                    ? t().shell.computerPreviews.starting({
                                          detail: preview.detail,
                                      })
                                    : preview.detail}
                            </span>
                        </span>
                        <span className="computer-preview-row__action">
                            {t().common.action.open}
                        </span>
                    </button>
                ))}
            </div>
        </section>
    );
}

export interface ComputerPreviewHeaderButtonProps {
    readonly previews: readonly ComputerPreviewItem[];
    readonly onOpen: (id: string) => void;
}

/**
 * ComputerPreviewHeaderButton — a control among a conversation's header's
 * while its agent has a preview open: it opens the one preview, or offers
 * each when there are several. With none, nothing is drawn.
 */
export function ComputerPreviewHeaderButton(props: ComputerPreviewHeaderButtonProps) {
    const [only, ...rest] = props.previews;
    if (only === undefined) return null;
    if (rest.length === 0)
        return (
            <Tooltip align="end" detail={only.detail} label={only.title} placement="bottom">
                <Button
                    aria-label={t().shell.computerPreviews.openNamed({ title: only.title })}
                    className="computer-preview-header-button"
                    data-testid="computer-preview-header-button"
                    icon="laptop"
                    onClick={() => props.onOpen(only.id)}
                    size="small"
                    variant="ghost"
                >
                    {t().shell.computerPreviews.preview}
                </Button>
            </Tooltip>
        );
    return (
        <MenuButton
            align="end"
            className="computer-preview-header-button"
            data-testid="computer-preview-header-button"
            icon="laptop"
            items={props.previews.map((preview) => ({
                kind: "item" as const,
                id: preview.id,
                label: preview.title,
                icon: "laptop" as const,
                detail: preview.detail,
            }))}
            label={t().shell.computerPreviews.openAPreview}
            menuLabel={t().shell.computerPreviews.previews}
            onSelect={props.onOpen}
            overlay
            size="small"
            text={t().shell.computerPreviews.previewsCount({
                count: String(props.previews.length),
            })}
            variant="ghost"
        />
    );
}
