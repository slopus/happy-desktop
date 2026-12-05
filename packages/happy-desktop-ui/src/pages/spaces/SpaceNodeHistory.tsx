import type { HappyAgentSpaceHistory } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ScrollArea } from "../../Scrollbar";
import { Spinner } from "../../Spinner";
import { spaceChangeDescription, spaceChangeTitle, type SpaceLabels } from "./spacePresentation";

/**
 * SpaceNodeHistory — one node's changes beside the canvas, newest first:
 * what each did and why, in the words of whoever made it, who that was, and
 * when. Read only; a change is undone by making another.
 */
export function SpaceNodeHistory(props: {
    /** The node's title, as its frame names it. */
    readonly title: string;
    readonly history: HappyAgentSpaceHistory;
    readonly labels: SpaceLabels;
    readonly onClose: () => void;
}) {
    const history = props.history;
    return (
        <aside
            aria-label={`History of ${props.title}`}
            className="happy-space-history"
            data-happy-desktop-ui="space-node-history"
        >
            <header className="happy-space-history__header">
                <div className="happy-space-history__heading">
                    <span className="happy-space-history__eyebrow">History</span>
                    <h2 className="happy-space-history__title">{props.title}</h2>
                </div>
                <Button
                    aria-label="Close history"
                    icon="close"
                    iconOnly
                    onClick={props.onClose}
                    size="small"
                    variant="ghost"
                />
            </header>
            {history.error ? (
                <div className="happy-space-history__banner">
                    <Banner tone="danger" title="History may be out of date">
                        {history.error.message}
                    </Banner>
                </div>
            ) : null}
            <ScrollArea
                className="happy-space-history__scroll"
                viewportClassName="happy-space-history__viewport"
            >
                {history.loading ? (
                    <div className="happy-space-history__loading">
                        <Spinner size={16} />
                    </div>
                ) : history.changes.length === 0 ? (
                    <p className="happy-space-history__none">No changes recorded yet.</p>
                ) : (
                    <ol className="happy-space-history__list">
                        {history.changes.map((change) => (
                            <li
                                className="happy-space-history__change"
                                data-op={change.op}
                                key={change.version}
                            >
                                <div className="happy-space-history__meta">
                                    <span className="happy-space-history__op">
                                        {spaceChangeTitle(change)}
                                    </span>
                                    <span className="happy-space-history__by">
                                        {`${props.labels.actor(change.actor)} · ${props.labels.time(change.at)}`}
                                    </span>
                                    <span className="happy-space-history__version">
                                        {`v${String(change.version)}`}
                                    </span>
                                </div>
                                <p className="happy-space-history__description">
                                    {spaceChangeDescription(change)}
                                </p>
                                {change.reason !== null && change.reason.trim() !== "" ? (
                                    <p className="happy-space-history__reason">
                                        <span className="happy-space-history__reason-label">
                                            Why
                                        </span>
                                        {change.reason}
                                    </p>
                                ) : null}
                            </li>
                        ))}
                    </ol>
                )}
            </ScrollArea>
        </aside>
    );
}
