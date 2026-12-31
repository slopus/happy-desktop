import { useContext, useState, type ReactNode } from "react";
import type { ComposerMessageQuote } from "happy-desktop-state";
import { Button } from "./Button";
import { composerDraftParse, type ComposerDraft, type ComposerLinksHome } from "./composerDraft";
import { QuoteSourcesContext } from "./quoteSources";
import { Octicon } from "./vectorIcons/VectorIcon";
import { t } from "happy-desktop-i18n";

export type ComposerQuoteRowsProps = {
    quotes: readonly ComposerMessageQuote[];
    /** Opens the reply editor for one quote, over its row. */
    onEdit?: (quoteId: string, rect: DOMRect) => void;
    onRemove?: (quoteId: string) => void;
    readOnly?: boolean;
    /** The server the draft is written on, whose links read as chips in a reply. */
    linksHome?: ComposerLinksHome | undefined;
};

/** How much of a fourth row shows under three, saying the strip scrolls to more. */
const NEXT_ROW_SLIVER = 16;

const spacesCollapsed = (text: string): string => text.replace(/\s+/gu, " ");

/** A reply on one line, each link in it to something on this server a chip. */
function replyParts({ text, tags }: ComposerDraft): readonly ReactNode[] {
    const parts: ReactNode[] = [];
    let at = 0;
    for (const tag of tags) {
        parts.push(
            spacesCollapsed(text.slice(at, tag.start)),
            <mark
                className="happy-composer-quote-rows__link"
                data-happy-desktop-ui="composer-quote-row-link"
                key={tag.start}
            >
                {text.slice(tag.start, tag.end)}
            </mark>,
        );
        at = tag.end;
    }
    parts.push(spacesCollapsed(text.slice(at)));
    return parts;
}

/**
 * A draft's quotes as rows at the top of the composer. A quote with a reply
 * takes two lines, the passage over the reply; one without takes a single
 * line. What the reader said about each passage is what they wrote the quote
 * for, so the reply reads in the primary colour and the passage, there only to
 * say which words it is about, stays muted and short. Past three rows the strip
 * scrolls, so the draft below always keeps its room.
 */
export function ComposerQuoteRows(props: ComposerQuoteRowsProps) {
    const sources = useContext(QuoteSourcesContext);
    // The pointed-at quote whose passage has scrolled out of view, and which
    // way it went, so its row can offer to go to it.
    const [away, setAway] = useState<
        { readonly quoteId: string; readonly where: "above" | "below" } | undefined
    >(undefined);
    return (
        <div
            aria-label={t().conversation.composerQuoteRows.label}
            className="happy-composer-quote-rows"
            data-happy-desktop-ui="composer-quote-rows"
            ref={(node) => {
                // Three rows, as tall as they are drawn, and the top of a fourth.
                const fourth =
                    props.quotes.length > 3 ? node?.firstElementChild?.children[3] : undefined;
                node?.style.setProperty(
                    "max-height",
                    fourth instanceof HTMLElement
                        ? `${String(fourth.offsetTop + NEXT_ROW_SLIVER)}px`
                        : null,
                );
            }}
            role="list"
        >
            <div className="happy-composer-quote-rows__list">
                {props.quotes.map((quote) => {
                    const excerpt = quote.text.replace(/\s+/gu, " ");
                    const draft = composerDraftParse(quote.comment ?? "", props.linksHome);
                    const reply = spacesCollapsed(draft.text);
                    return (
                        <div
                            className="happy-composer-quote-rows__row"
                            data-happy-desktop-ui="composer-quote-row"
                            data-away={away?.quoteId === quote.id ? "" : undefined}
                            data-replied={reply ? "" : undefined}
                            key={quote.id}
                            onPointerEnter={() => {
                                // Its passage in the transcript brightens while it is pointed at.
                                sources?.focus("row", quote.id);
                                const where = sources?.where(quote.id);
                                setAway(
                                    where === "above" || where === "below"
                                        ? { quoteId: quote.id, where }
                                        : undefined,
                                );
                            }}
                            onPointerLeave={() => {
                                sources?.focus("row", undefined);
                                setAway(undefined);
                            }}
                            ref={(row) =>
                                row && sources ? sources.rowAttach(quote.id, row) : undefined
                            }
                            role="listitem"
                        >
                            <button
                                aria-label={
                                    reply
                                        ? t().conversation.composerQuoteRows.quoteWithReply({
                                              excerpt,
                                              reply,
                                          })
                                        : t().conversation.composerQuoteRows.quote({ excerpt })
                                }
                                className="happy-composer-quote-rows__open"
                                disabled={props.readOnly || !props.onEdit}
                                onClick={(event) =>
                                    props.onEdit?.(
                                        quote.id,
                                        event.currentTarget.getBoundingClientRect(),
                                    )
                                }
                                title={quote.text}
                                type="button"
                            >
                                <span className="happy-composer-quote-rows__icon">
                                    <Octicon name="quote" size={14} />
                                </span>
                                <span className="happy-composer-quote-rows__body">
                                    <span
                                        className="happy-composer-quote-rows__text"
                                        data-code={quote.codeBlock ? "" : undefined}
                                    >
                                        {excerpt}
                                    </span>
                                    {reply ? (
                                        <span className="happy-composer-quote-rows__reply">
                                            {replyParts(draft)}
                                        </span>
                                    ) : null}
                                </span>
                            </button>
                            {away?.quoteId === quote.id ? (
                                <Button
                                    aria-label={t().conversation.composerQuoteRows.showSource}
                                    className="happy-composer-quote-rows__source"
                                    icon={away.where === "above" ? "arrow-up" : "arrow-down"}
                                    iconOnly
                                    onClick={() => {
                                        sources?.reveal(quote.id);
                                        setAway(undefined);
                                    }}
                                    size="small"
                                    title={t().conversation.composerQuoteRows.showInChat}
                                    variant="ghost"
                                />
                            ) : null}
                            {props.readOnly || !props.onRemove ? null : (
                                <Button
                                    aria-label={t().conversation.composerQuoteRows.remove}
                                    icon="close"
                                    iconOnly
                                    onClick={() => props.onRemove?.(quote.id)}
                                    size="small"
                                    variant="ghost"
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
