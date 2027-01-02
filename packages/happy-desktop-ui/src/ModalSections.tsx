import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { ScrollArea } from "./Scrollbar";

export type ModalSection = {
    readonly id: string;
    readonly label: string;
    readonly icon: IconName;
    /** Something in this section needs the reader; says what, and marks its row. */
    readonly attention?: string;
    /** It holds changes not saved yet; says so, and marks its row with a dot. */
    readonly changed?: string;
};

export type ModalSectionsProps = {
    readonly sections: readonly ModalSection[];
    readonly activeSectionId: string;
    /** Names the list of sections for assistive technology. */
    readonly label: string;
    onSectionSelect: (sectionId: string) => void;
    /** The open section's content, under its title. */
    readonly children: ReactNode;
};

/**
 * C-423 ModalSections — the body of a settings dialog: its sections in a
 * column on the leading side, and the open one beside them, which alone
 * scrolls. It goes in a `Modal` with `size="sections"` and `fill`, whose frame
 * is fixed, so choosing a section moves nothing around it.
 */
export function ModalSections(props: ModalSectionsProps) {
    const active = props.sections.find((section) => section.id === props.activeSectionId);
    return (
        <div className="happy-modal-sections" data-happy-desktop-ui="modal-sections">
            <nav aria-label={props.label} className="happy-modal-sections__nav">
                <div className="happy-modal-sections__list">
                    {props.sections.map((section) => (
                        <button
                            aria-current={section.id === props.activeSectionId ? "page" : undefined}
                            className="happy-modal-sections__item"
                            data-section={section.id}
                            key={section.id}
                            onClick={() => props.onSectionSelect(section.id)}
                            type="button"
                        >
                            <Icon name={section.icon} size={16} />
                            <span className="happy-modal-sections__item-label">
                                {section.label}
                            </span>
                            {section.changed === undefined ||
                            section.attention !== undefined ? null : (
                                <span
                                    aria-label={section.changed}
                                    className="happy-modal-sections__changed"
                                    role="img"
                                    title={section.changed}
                                />
                            )}
                            {section.attention === undefined ? null : (
                                <span
                                    aria-label={section.attention}
                                    className="happy-modal-sections__attention"
                                    role="img"
                                    title={section.attention}
                                >
                                    <Icon name="alert" size={14} />
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </nav>
            {/* Keyed by section: another section opens at its top, not at the last one's scroll. */}
            <ScrollArea
                className="happy-modal-sections__body"
                data-scrollbar-always=""
                key={props.activeSectionId}
            >
                <div className="happy-modal-sections__content">
                    {active ? (
                        <h3 className="happy-modal-sections__title">{active.label}</h3>
                    ) : null}
                    {props.children}
                </div>
            </ScrollArea>
        </div>
    );
}
