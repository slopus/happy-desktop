import { useLayoutEffect, useRef, useState } from "react";
import { t } from "happy-desktop-i18n";
import type { HappyAgentWidgetPage } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { MarkdownDocument } from "../../MarkdownDocument";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import type { MessageReferences } from "../../messageReferences";
import { ScrollArea } from "../../Scrollbar";
import { widgetPageAttach } from "../widgets/widgetPageFrames";
import { ProjectOverviewAppIcon, type ProjectOverviewAppFace } from "./ProjectOverviewAppIcon";

export type HappyAgentProjectOverviewSize = "small" | "wide" | "large";

/** One pinned app as its card draws it, or that the reader may not open it, or that it is gone. */
export type HappyAgentProjectOverviewCard = {
    readonly id: string;
    readonly size: HappyAgentProjectOverviewSize;
} & (
    | { readonly state: "no_access" | "deleted" }
    | (ProjectOverviewAppFace & {
          readonly state: "shown";
          readonly title: string;
          readonly summary?: string;
          /** The app's picture, behind its live face and in place of one it lacks. */
          readonly cover?: { readonly url: string };
      })
);

export interface HappyAgentProjectOverviewProps {
    readonly facts: {
        readonly threads: number;
        readonly working: number;
        readonly people: number;
    };
    /** What the coordinator wrote, in Markdown. */
    readonly text: string;
    readonly cards: readonly HappyAgentProjectOverviewCard[];
    /** The page an app draws its card with, over its picture or words once it runs; none for an app without one. */
    readonly face?: (cardId: string) => HappyAgentWidgetPage | undefined;
    /** The server whose blank viewer hosts those pages; the window's own when absent. */
    readonly serverUrl?: string;
    /** Reads and opens the `happy://` links of the text. */
    readonly entities?: MessageReferences;
    /** Why the last change here was not made, until dismissed. */
    readonly failure?: string;
    readonly onFailureDismiss?: () => void;
    readonly onOpen: (cardId: string) => void;
    /** What the reader may change; absent for one who may only read the project. */
    readonly edit?: {
        readonly onPin: () => void;
        readonly onUnpin: (cardId: string) => void;
        readonly onResize: (cardId: string, size: HappyAgentProjectOverviewSize) => void;
        /** Puts a card after another, or first. */
        readonly onMove: (cardId: string, afterId: string | null) => void;
    };
    readonly "data-testid"?: string;
}

const SIZES = ["small", "wide", "large"] as const;
/** How many cards run their own page at once, the first of those in view. */
const LIVE_MAX = 6;

/**
 * HappyAgentProjectOverview — a project at a glance: how many threads and
 * people it has, what its coordinator says of it, and the apps pinned there.
 * A card says what its app is called and shows the app's face, and the whole
 * of it opens the app; what may be done with the card is in its `…`.
 */
export function HappyAgentProjectOverview(props: HappyAgentProjectOverviewProps) {
    const words = t().surfaces.projectOverview;
    const { cards, edit, facts } = props;
    const [inView, inViewSet] = useState<ReadonlySet<string>>(new Set());
    const seen = (cardId: string, shown: boolean): void =>
        inViewSet((held) => {
            if (held.has(cardId) === shown) return held;
            const next = new Set(held);
            if (shown) next.add(cardId);
            else next.delete(cardId);
            return next;
        });
    const live = new Map(
        cards
            .flatMap((card) => {
                const page = inView.has(card.id) ? props.face?.(card.id) : undefined;
                return page === undefined ? [] : [[card.id, page] as const];
            })
            .slice(0, LIVE_MAX),
    );
    return (
        <div
            className="happy-project-overview"
            data-happy-desktop-ui="happy-agent-project-overview"
            data-testid={props["data-testid"]}
        >
            <ScrollArea
                className="happy-project-overview__scroll"
                viewportClassName="happy-project-overview__viewport"
            >
                <div className="happy-project-overview__column">
                    <header className="happy-project-overview__summary">
                        <div className="happy-project-overview__facts">
                            <span>{words.threads({ count: facts.threads })}</span>
                            {facts.working > 0 ? (
                                <span data-working="">
                                    {words.working({ count: facts.working })}
                                </span>
                            ) : null}
                            <span>{words.people({ count: facts.people })}</span>
                        </div>
                        <MarkdownDocument
                            className="happy-project-overview__text"
                            flow="inline"
                            text={props.text}
                            {...(props.entities ? { entities: props.entities } : {})}
                        />
                    </header>
                    {props.failure === undefined ? null : (
                        <Banner
                            title={words.failed}
                            tone="danger"
                            {...(props.onFailureDismiss
                                ? { onDismiss: props.onFailureDismiss }
                                : {})}
                        >
                            {props.failure}
                        </Banner>
                    )}
                    {cards.length === 0 ? (
                        <EmptyState
                            description={words.emptyDetail}
                            icon="widget"
                            size="inline"
                            title={words.emptyTitle}
                            {...(edit
                                ? {
                                      action: {
                                          label: words.pin,
                                          icon: "plus" as const,
                                          onClick: edit.onPin,
                                      },
                                  }
                                : {})}
                        />
                    ) : (
                        <>
                            <div className="happy-project-overview__cards" role="list">
                                {cards.map((card, index) => (
                                    <ProjectOverviewCard
                                        card={card}
                                        face={live.get(card.id)}
                                        items={edit ? cardMenu(card, index, cards.length) : []}
                                        key={card.id}
                                        onMenu={(action) => {
                                            if (action === "unpin") edit?.onUnpin(card.id);
                                            else if (action === "earlier")
                                                edit?.onMove(card.id, cards[index - 2]?.id ?? null);
                                            else if (action === "later")
                                                edit?.onMove(card.id, cards[index + 1]?.id ?? null);
                                            else {
                                                const size = SIZES.find((one) => one === action);
                                                if (size) edit?.onResize(card.id, size);
                                            }
                                        }}
                                        onOpen={() => props.onOpen(card.id)}
                                        onSeen={(shown) => seen(card.id, shown)}
                                        serverUrl={props.serverUrl}
                                    />
                                ))}
                            </div>
                            {edit ? (
                                <div className="happy-project-overview__pin">
                                    <Button
                                        icon="plus"
                                        onClick={edit.onPin}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {words.pin}
                                    </Button>
                                </div>
                            ) : null}
                        </>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

/** What may be done with a card: its size, its place, and taking it away. */
function cardMenu(
    card: HappyAgentProjectOverviewCard,
    index: number,
    count: number,
): readonly MenuItem[] {
    const words = t().surfaces.projectOverview;
    return [
        ...SIZES.map((size) => ({
            kind: "item" as const,
            id: size,
            label: words[size],
            checked: card.size === size,
        })),
        { kind: "separator" },
        { kind: "item", id: "earlier", label: words.earlier, disabled: index === 0 },
        { kind: "item", id: "later", label: words.later, disabled: index === count - 1 },
        { kind: "separator" },
        { kind: "item", id: "unpin", label: words.unpin },
    ];
}

function ProjectOverviewCard(props: {
    readonly card: HappyAgentProjectOverviewCard;
    readonly face: HappyAgentWidgetPage | undefined;
    readonly serverUrl: string | undefined;
    readonly items: readonly MenuItem[];
    readonly onMenu: (id: string) => void;
    readonly onOpen: () => void;
    readonly onSeen: (shown: boolean) => void;
}) {
    const { card, onSeen } = props;
    const words = t().surfaces.projectOverview;
    const shown = card.state === "shown" ? card : undefined;
    const title =
        shown === undefined
            ? card.state === "deleted"
                ? words.deleted
                : words.noAccess
            : shown.title || t().content.untitled;
    return (
        <div
            className="happy-project-overview-card"
            data-card-id={card.id}
            data-size={card.size}
            data-state={card.state}
            ref={(element) => {
                if (element === null) return;
                const observer = new IntersectionObserver((entries) =>
                    onSeen(entries.at(-1)?.isIntersecting ?? false),
                );
                observer.observe(element);
                return () => observer.disconnect();
            }}
            role="listitem"
        >
            {shown === undefined ? null : (
                <button
                    aria-label={words.open({ name: title })}
                    className="happy-project-overview-card__open"
                    onClick={props.onOpen}
                    type="button"
                />
            )}
            <div className="happy-project-overview-card__head">
                <span aria-hidden="true" className="happy-project-overview-card__icon">
                    {shown === undefined ? (
                        <Icon name={card.state === "deleted" ? "trash" : "lock"} size={16} />
                    ) : (
                        <ProjectOverviewAppIcon icon={shown.icon} type={shown.type} />
                    )}
                </span>
                <span className="happy-project-overview-card__title">{title}</span>
                {props.items.length === 0 ? null : (
                    <MenuButton
                        align="end"
                        className="happy-project-overview-card__menu"
                        icon="more"
                        items={props.items}
                        label={words.menu({ name: title })}
                        onSelect={props.onMenu}
                        overlay
                        size="small"
                        variant="ghost"
                    />
                )}
            </div>
            <div className="happy-project-overview-card__face">
                {shown?.cover ? (
                    <img alt="" draggable={false} src={shown.cover.url} />
                ) : (
                    <p>
                        {shown === undefined
                            ? card.state === "deleted"
                                ? words.deletedDetail
                                : words.noAccessDetail
                            : shown.summary}
                    </p>
                )}
                {props.face ? (
                    <ProjectOverviewFace
                        key={props.face.digest}
                        page={props.face}
                        serverUrl={props.serverUrl}
                        title={title}
                    />
                ) : null}
            </div>
        </div>
    );
}

/**
 * An app's own page on its card. It takes no input, runs while it stands here,
 * and covers the card's picture or words only once it is drawn, so one that
 * does not start leaves them.
 */
function ProjectOverviewFace(props: {
    readonly page: HappyAgentWidgetPage;
    readonly serverUrl: string | undefined;
    readonly title: string;
}) {
    const { page, serverUrl, title } = props;
    const [drawn, drawnSet] = useState(false);
    const slot = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- the running frame must leave its place before React removes that
    useLayoutEffect(() => {
        if (!slot.current) return;
        return widgetPageAttach(
            { page, title, ...(serverUrl === undefined ? {} : { serverUrl }) },
            {
                slot: slot.current,
                className: "happy-project-overview-card__frame",
                drawnChange: drawnSet,
                open: () => undefined,
            },
        );
    }, [page, serverUrl, title]);
    return (
        <div
            className="happy-project-overview-card__live"
            data-drawn={drawn ? "" : undefined}
            inert
            ref={slot}
        />
    );
}
