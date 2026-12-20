import { useState, type ReactNode } from "react";
import { Button } from "./Button";
import {
    ConversationArtifactCard,
    type ConversationArtifactCardProps,
} from "./ConversationArtifactCard";
import {
    INLINE_PAGE_MAX_HEIGHT,
    type InlinePageFit,
    type InlinePageGeometry,
    type InlinePageRender,
} from "./inlinePageFit";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { useMessageListRevealHold } from "./messageListRevealHold";
import { usePeekLink, type PeekLink } from "./peekLinks";
import { t } from "happy-desktop-i18n";

/** The height a page that failed to load reserves for the line saying so. */
const INLINE_PAGE_FAILURE_HEIGHT = 24;

export interface InlinePageProps {
    readonly title: string;
    readonly glyph: ReactNode;
    readonly geometry: InlinePageGeometry;
    /**
     * The content to draw where `geometry` places it as content. A new `key`
     * is other content, which is measured in a frame of its own, unseen, while
     * the content before it stays on screen, and replaces it only once it has
     * a height.
     */
    readonly page?: { readonly key: string; readonly render: InlinePageRender };
    /** The artifact's card, where `geometry` places one. */
    readonly card?: ConversationArtifactCardProps;
    /** A note after the controls: that it was deleted, or which version it shows. */
    readonly status?: string;
    /** Full detail for a compact status, available on hover and to assistive technology. */
    readonly statusDescription?: string;
    /** Opens the page beside the conversation; the title opens it too. */
    onOpenSide?(): void;
    /**
     * What the page is, where the transcript's host peeks at it: then a click
     * on its title or its open control peeks, and a right click offers where
     * else it can open. `onOpenSide` stays what opening it without one does.
     */
    readonly peekLink?: PeekLink;
    /** Words for the open control of a title row, beside its glyph. */
    readonly openLabel?: string;
    /** Keeps the open controls mounted while an asynchronous action is unavailable. */
    readonly openDisabled?: boolean;
    /** Overrides the default destination description for a host-owned open action. */
    readonly openAriaLabel?: string;
    /** Every height the page on screen settles on, for the transcript's row model. */
    onHeightChange(height: number): void;
    readonly "data-testid"?: string;
}

type Shown = { readonly key: string; readonly render: InlinePageRender };

/**
 * What a call shows in a reply, beside its own line: an artifact's card, a
 * page's or preview's title, which opens it beside the conversation, or the
 * call's direct content at its full height.
 *
 * Its height is the transcript's: the row reserves `geometry`. Direct content
 * reports what it measures through `onHeightChange`, and is first drawn in an
 * invisible frame at the exact width it is shown at, so nothing appears until
 * its height is known and nothing below it is ever overlapped.
 */
export function InlinePage(props: InlinePageProps) {
    if (props.geometry.placement === "card" && props.card)
        return <ConversationArtifactCard {...props.card} />;
    return <InlinePageLine {...props} />;
}

function InlinePageLine(props: InlinePageProps) {
    const { geometry } = props;
    const [shown, setShown] = useState<Shown | undefined>(undefined);
    const [failure, setFailure] = useState<{ key: string; message: string } | undefined>(undefined);
    const page = props.page;
    const pending = page !== undefined && page.key !== shown?.key ? page : undefined;
    const open = geometry.placement === "content";
    /* Opening beside the chat is a reading action: the list holds still, so
       the controls stay under the pointer. */
    const disclosureAnchor = useMessageListDisclosureAnchor();
    /* Content with no height yet holds the list's first reveal while it
       measures, so a transcript opened cold is placed against it. */
    const revealHold = useMessageListRevealHold();
    const measuringFirst = (element: HTMLDivElement | null) => {
        if (!element || !revealHold) return;
        return revealHold();
    };
    const fitFor = (frame: Shown): InlinePageFit => ({
        heightChanged(raw) {
            if (!Number.isFinite(raw)) return;
            const height = Math.min(INLINE_PAGE_MAX_HEIGHT, Math.max(0, Math.ceil(raw)));
            if (frame.key !== shown?.key) {
                if (frame.key !== page?.key) return;
                setShown(frame);
            }
            if (failure?.key === frame.key) setFailure(undefined);
            props.onHeightChange(height);
        },
        failed(message) {
            if (frame.key !== shown?.key && frame.key !== page?.key) return;
            setShown(frame);
            setFailure({ key: frame.key, message });
            props.onHeightChange(INLINE_PAGE_FAILURE_HEIGHT);
        },
    });
    const failed = failure !== undefined && failure.key === shown?.key ? failure : undefined;
    const height = geometry.height ?? 0;
    const opener = props.onOpenSide;
    const peek = usePeekLink(props.onOpenSide ? props.peekLink : undefined);
    const label = (
        <>
            <span aria-hidden="true" className="happy-inline-page__glyph">
                {props.glyph}
            </span>
            <span className="happy-inline-page__title">{props.title}</span>
        </>
    );
    return (
        <div
            className="happy-inline-page"
            data-happy-desktop-ui="inline-page"
            data-placement={geometry.placement}
            data-testid={props["data-testid"]}
        >
            {geometry.placement !== "content" ? (
                <div
                    className="happy-inline-page__title-line"
                    data-happy-desktop-ui="inline-page-title"
                >
                    {opener ? (
                        <button
                            aria-label={
                                props.openAriaLabel ??
                                t().conversation.inlinePage.openBeside({ title: props.title })
                            }
                            className="happy-inline-page__opener"
                            disabled={props.openDisabled}
                            data-happy-desktop-ui="inline-page-opener"
                            onClick={(event) => {
                                disclosureAnchor?.(event.currentTarget);
                                if (peek) peek.onClick(event);
                                else opener();
                            }}
                            onContextMenu={peek?.onContextMenu}
                            type="button"
                        >
                            {label}
                        </button>
                    ) : (
                        <span className="happy-inline-page__opener">{label}</span>
                    )}
                    {props.onOpenSide ? (
                        <Button
                            aria-label={
                                props.openAriaLabel ??
                                t().conversation.inlinePage.openBeside({ title: props.title })
                            }
                            data-happy-desktop-ui="inline-page-open"
                            disabled={props.openDisabled}
                            icon="open-external"
                            {...(props.openLabel === undefined ? { iconOnly: true } : {})}
                            onClick={(event) => {
                                disclosureAnchor?.(event.currentTarget);
                                if (peek) peek.onClick(event);
                                else props.onOpenSide?.();
                            }}
                            onContextMenu={peek?.onContextMenu}
                            size="small"
                            variant="ghost"
                        >
                            {props.openLabel}
                        </Button>
                    ) : null}
                    {peek?.menu}
                    {/* After the controls, so a status that changes with the
                    content under it never moves them. */}
                    {props.status && !geometry.statusLine ? (
                        <span className="happy-inline-page__status">{props.status}</span>
                    ) : null}
                </div>
            ) : null}
            {geometry.statusLine ? (
                <div
                    aria-live="polite"
                    className="happy-inline-page__status-line"
                    title={props.statusDescription}
                >
                    {props.status}
                </div>
            ) : null}
            {open ? (
                <div
                    className="happy-inline-page__content"
                    data-happy-desktop-ui="inline-page-content"
                    style={{
                        height,
                    }}
                >
                    {[
                        ...(shown && !failed ? [{ frame: shown, measuring: false }] : []),
                        ...(pending ? [{ frame: pending, measuring: true }] : []),
                    ].map(({ frame, measuring }) => (
                        <div
                            className="happy-inline-page__frame"
                            data-measuring={measuring ? "" : undefined}
                            key={frame.key}
                            ref={
                                measuring && geometry.height === undefined
                                    ? measuringFirst
                                    : undefined
                            }
                            style={measuring ? { height: Math.max(1, height) } : undefined}
                        >
                            {(frame.key === page?.key ? page : frame).render(fitFor(frame))}
                        </div>
                    ))}
                    {failed ? (
                        <div className="happy-inline-page__failure" role="status">
                            {failed.message}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
