import type { QuestSpendAmounts, QuestSpendSnapshot } from "happy-desktop-state";
import { formatCompactNumber, formatCurrency, formatDate, t } from "happy-desktop-i18n";
import { useId, useState, type ReactNode } from "react";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { localShortDate } from "../../localTime";
import type { QuestHost } from "./questPresentation";

const money = (usd: number): string => formatCurrency(usd, "USD");

/**
 * What an amount cost in words. A cost some provider did not report is never
 * shown as all of it: it reads "At least", or "Not reported" where none was.
 */
function costText(amounts: QuestSpendAmounts): string {
    const words = t().quests.spend;
    if (amounts.costComplete) return money(amounts.costUsd);
    return amounts.costUsd === 0
        ? words.costUnknown
        : words.costPartial({ cost: money(amounts.costUsd) });
}

/** The days listed before the rest is left out: two weeks say how it goes. */
const DAYS_MOST = 14;

/**
 * QuestSpendSummary — what a quest spent: the cost its providers reported, the
 * Happy credits beside it and never added to it, and the tokens, with each by
 * mission, agent task, day and model behind a disclosure.
 */
export function QuestSpendSummary(props: {
    host: QuestHost;
    snapshot: QuestSpendSnapshot;
    onRetry?: () => void;
    onNodeOpen: (nodeId: string) => void;
    defaultOpen?: boolean;
}) {
    const [open, setOpen] = useState(props.defaultOpen === true);
    const id = useId();
    const { host } = props;
    const { spend, error } = props.snapshot;
    const words = t().quests.spend;
    const tokens = (count: number): string =>
        words.tokensCount({ tokens: formatCompactNumber(count) });
    const amounts = (row: QuestSpendAmounts): ReactNode => (
        <span className="happy-quest-spend__amounts">
            <span>{costText(row)}</span>
            {row.creditsUsd > 0 ? (
                <span className="happy-quest-spend__minor">
                    {words.creditsCount({ amount: money(row.creditsUsd) })}
                </span>
            ) : null}
            <span className="happy-quest-spend__minor">{tokens(row.tokens)}</span>
        </span>
    );
    const nothing =
        spend !== null &&
        spend.costComplete &&
        spend.costUsd === 0 &&
        spend.creditsUsd === 0 &&
        spend.tokens === 0;
    return (
        <section
            aria-label={words.title}
            className="happy-quest-side"
            data-happy-desktop-ui="quest-spend"
        >
            <h4 className="happy-quest-side__heading">{words.title}</h4>
            {spend === null ? (
                error ? (
                    <p className="happy-quest-side__none">
                        {words.unreadable}{" "}
                        {props.onRetry ? (
                            <Button onClick={props.onRetry} size="small" variant="ghost">
                                {t().common.action.tryAgain}
                            </Button>
                        ) : null}
                    </p>
                ) : (
                    <p className="happy-quest-side__none">{t().common.state.loading}</p>
                )
            ) : nothing ? (
                <p className="happy-quest-side__none">{words.none}</p>
            ) : (
                <>
                    <dl className="happy-quest-spend__totals">
                        <div className="happy-quest-spend__total">
                            <dt>{words.cost}</dt>
                            <dd className="happy-quest-spend__cost">{costText(spend)}</dd>
                        </div>
                        <div className="happy-quest-spend__total">
                            <dt>{words.credits}</dt>
                            <dd>{money(spend.creditsUsd)}</dd>
                        </div>
                        <div className="happy-quest-spend__total">
                            <dt>{words.tokens}</dt>
                            <dd>{formatCompactNumber(spend.tokens)}</dd>
                        </div>
                    </dl>
                    {spend.costComplete ? null : (
                        <p className="happy-quest-spend__note">{words.partial}</p>
                    )}
                    {spend.since === null ? null : (
                        <p className="happy-quest-spend__note">
                            {words.since({
                                date: localShortDate(spend.since, host.now, host.zone),
                            })}
                        </p>
                    )}
                    <button
                        aria-controls={open ? id : undefined}
                        aria-expanded={open}
                        className="happy-quest-side__more"
                        onClick={() => setOpen(!open)}
                        type="button"
                    >
                        <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />
                        {open ? words.hide : words.show}
                    </button>
                    {open ? (
                        <div className="happy-quest-spend__breakdown" id={id}>
                            <SpendGroup label={words.byMission}>
                                {spend.byMission.map((row) => {
                                    const { nodeId } = row;
                                    const title =
                                        nodeId === null
                                            ? words.noMission
                                            : row.title?.trim() ||
                                              t().quests.untitled({ kind: "mission" });
                                    return (
                                        <SpendRow key={nodeId ?? ""} amounts={amounts(row)}>
                                            {nodeId === null ? (
                                                title
                                            ) : (
                                                <button
                                                    className="happy-quest-spend__open"
                                                    onClick={() => props.onNodeOpen(nodeId)}
                                                    type="button"
                                                >
                                                    {title}
                                                </button>
                                            )}
                                        </SpendRow>
                                    );
                                })}
                            </SpendGroup>
                            <SpendGroup label={words.byTask}>
                                {spend.byTask.map((row) => {
                                    const { agentId } = row;
                                    const title =
                                        row.hidden > 0
                                            ? words.hidden({ count: row.hidden })
                                            : row.title?.trim() || words.untitledTask;
                                    return (
                                        <SpendRow
                                            key={row.taskId ?? agentId ?? "hidden"}
                                            amounts={amounts(row)}
                                        >
                                            {agentId === null || !host.onAgentOpen ? (
                                                title
                                            ) : (
                                                <button
                                                    className="happy-quest-spend__open"
                                                    onClick={() => host.onAgentOpen?.(agentId)}
                                                    type="button"
                                                >
                                                    {title}
                                                </button>
                                            )}
                                        </SpendRow>
                                    );
                                })}
                            </SpendGroup>
                            <SpendGroup label={words.byDay}>
                                {[...spend.byDay]
                                    .sort((left, right) => (left.day < right.day ? 1 : -1))
                                    .slice(0, DAYS_MOST)
                                    .map((row) => (
                                        <SpendRow key={row.day} amounts={amounts(row)}>
                                            {formatDate(Date.parse(`${row.day}T12:00:00Z`), {
                                                timeZone: "UTC",
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </SpendRow>
                                    ))}
                            </SpendGroup>
                            <SpendGroup label={words.byModel}>
                                {[...spend.byModel]
                                    .sort((left, right) => right.tokens - left.tokens)
                                    .map((row) => (
                                        <SpendRow
                                            key={`${row.provider}/${row.model}`}
                                            amounts={
                                                <span className="happy-quest-spend__amounts">
                                                    {tokens(row.tokens)}
                                                </span>
                                            }
                                        >
                                            {row.model}
                                        </SpendRow>
                                    ))}
                            </SpendGroup>
                        </div>
                    ) : null}
                </>
            )}
        </section>
    );
}

function SpendGroup(props: { label: string; children: readonly ReactNode[] }) {
    if (props.children.length === 0) return null;
    return (
        <section aria-label={props.label} className="happy-quest-spend__group">
            <h5 className="happy-quest-spend__heading">{props.label}</h5>
            <ul className="happy-quest-side__list">{props.children}</ul>
        </section>
    );
}

function SpendRow(props: { children: ReactNode; amounts: ReactNode }) {
    return (
        <li className="happy-quest-spend__row">
            <span className="happy-quest-spend__name">{props.children}</span>
            {props.amounts}
        </li>
    );
}
