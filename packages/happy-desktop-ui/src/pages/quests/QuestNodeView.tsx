import type { QuestNodeDetail, QuestSection } from "happy-desktop-state";
import { formatNumber, t } from "happy-desktop-i18n";
import { useId, type KeyboardEvent, type ReactNode } from "react";
import { EmptyState, type EmptyStateProps } from "../../EmptyState";
import { ScrollArea } from "../../Scrollbar";
import { QuestNoticeFrame, QuestNoticeStack } from "./QuestNoticeStack";
import { questSectionLabel, questSectionOf, questSectionsOf } from "./questSections";

/** How many things a part holds, where a number says something. */
function sectionCount(detail: QuestNodeDetail, section: QuestSection): number {
    switch (section) {
        case "missions":
            return detail.node.progress?.missions?.total ?? 0;
        case "tasks":
            return detail.node.progress?.total ?? 0;
        case "artifacts":
            return detail.counts.artifacts;
        case "board":
            return detail.counts.posts;
        default:
            return 0;
    }
}

export interface QuestNodeViewProps {
    readonly detail: QuestNodeDetail;
    readonly section: QuestSection;
    readonly onSectionChange: (section: QuestSection) => void;
    /** On the page's reading column, or as wide as the dialog that holds it. */
    readonly column: "page" | "fill";
    /** Over the part shown, whichever it is: what is out of date, and what was undone. */
    readonly notices?: ReactNode;
    /** The part that `section` names. It brings its own scrollport. */
    readonly children: ReactNode;
    /** Given the row of tabs as it arrives. */
    readonly tabsAttach?: (tabs: HTMLDivElement | null) => void;
}

/**
 * QuestNodeView — one quest, mission or task by its parts: a row of tabs over
 * the part chosen. The dialog over the quests and a quest's own tab both hold
 * it, so a node reads the same in either.
 */
export function QuestNodeView(props: QuestNodeViewProps) {
    const { detail, tabsAttach } = props;
    const { kind } = detail.node;
    const sections = questSectionsOf(kind);
    const shown = questSectionOf(kind, props.section);
    const id = useId();
    const step = (event: KeyboardEvent<HTMLDivElement>): void => {
        const at = sections.indexOf(shown);
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const by =
            event.key === "Home"
                ? -at
                : event.key === "End"
                  ? sections.length - 1 - at
                  : event.key === "ArrowRight"
                    ? rtl
                        ? -1
                        : 1
                    : event.key === "ArrowLeft"
                      ? rtl
                          ? 1
                          : -1
                      : undefined;
        if (by === undefined || event.altKey || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        const next = sections[(at + by + sections.length) % sections.length];
        if (next === undefined) return;
        props.onSectionChange(next);
        event.currentTarget.querySelector<HTMLElement>(`[data-section="${next}"]`)?.focus();
    };
    return (
        <div
            className="happy-quest-node"
            data-column={props.column}
            data-happy-desktop-ui="quest-node"
            data-kind={kind}
        >
            <div
                aria-label={t().quests.modal.sections}
                className="happy-quest-node__tabs"
                onKeyDown={step}
                ref={tabsAttach}
                role="tablist"
                tabIndex={-1}
            >
                {sections.map((section) => {
                    const count = sectionCount(detail, section);
                    const mine = section === "board" && detail.node.openNeeds.me > 0;
                    return (
                        <button
                            aria-controls={section === shown ? `${id}-panel` : undefined}
                            aria-selected={section === shown}
                            className="happy-quest-node__tab"
                            data-section={section}
                            id={`${id}-${section}`}
                            key={section}
                            onClick={() => props.onSectionChange(section)}
                            role="tab"
                            tabIndex={section === shown ? 0 : -1}
                            type="button"
                        >
                            {questSectionLabel(section)}
                            {mine ? (
                                <span
                                    aria-label={t().quests.needs.me({
                                        count: detail.node.openNeeds.me,
                                    })}
                                    className="happy-quest-node__count"
                                    data-mine=""
                                    role="img"
                                >
                                    {formatNumber(detail.node.openNeeds.me)}
                                </span>
                            ) : count > 0 ? (
                                <span className="happy-quest-node__count">
                                    {formatNumber(count)}
                                </span>
                            ) : null}
                        </button>
                    );
                })}
            </div>
            <QuestNoticeFrame notices={props.notices}>
                <div
                    aria-labelledby={`${id}-${shown}`}
                    className="happy-quest-node__panel"
                    id={`${id}-panel`}
                    role="tabpanel"
                >
                    {props.children}
                </div>
            </QuestNoticeFrame>
        </div>
    );
}

/** A part whose content flows down one scrolled column. */
export function QuestPane(props: {
    children: ReactNode;
    /** Drawn over the content and held while it scrolls. */
    header?: ReactNode;
    /** Laid over the foot of the content. */
    notice?: ReactNode;
    className?: string;
    "data-testid"?: string;
}) {
    return (
        <>
            {props.header ? <div className="happy-quest-pane__header">{props.header}</div> : null}
            <div className="happy-quest-pane__body">
                <QuestNoticeStack>{props.notice}</QuestNoticeStack>
                <ScrollArea
                    className={["happy-quest-pane", props.className].filter(Boolean).join(" ")}
                    data-happy-desktop-ui="quest-pane"
                    data-testid={props["data-testid"]}
                    viewportClassName="happy-quest-pane__viewport"
                >
                    <div className="happy-quest-pane__content">{props.children}</div>
                </ScrollArea>
            </div>
        </>
    );
}

/** What stands in the middle where there is nothing to list, and scrolls where notices lie over it. */
export function QuestNothing(props: Omit<EmptyStateProps, "size">) {
    return (
        <ScrollArea
            className="happy-quest-pane happy-quest-nothing"
            viewportClassName="happy-quest-pane__viewport"
        >
            <EmptyState {...props} size="panel" />
        </ScrollArea>
    );
}
