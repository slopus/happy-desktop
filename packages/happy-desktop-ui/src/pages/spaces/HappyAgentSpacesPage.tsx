import type { HappyAgentSpaceId, HappyAgentSpacesSnapshot } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { SPACE_ROLE_LABEL, type SpaceLabels } from "./spacePresentation";

/**
 * HappyAgentSpacesPage — the Spaces the reader is in, newest first: each one's
 * name and what it is for, how many agents and nodes it holds, and the
 * reader's own role in it. The Chief of Staff makes Spaces; nothing is made
 * here.
 */
export function HappyAgentSpacesPage(props: {
    readonly spaces: HappyAgentSpacesSnapshot;
    readonly labels: Pick<SpaceLabels, "time">;
    readonly onSpaceOpen: (spaceId: HappyAgentSpaceId) => void;
}) {
    const snapshot = props.spaces;
    const count = snapshot.spaces.length;
    return (
        <div className="happy-spaces" data-happy-desktop-ui="happy-agent-spaces">
            <ArtifactHeader
                className="happy-spaces__header"
                subtitle={
                    snapshot.loading
                        ? "Loading…"
                        : `${String(count)} ${count === 1 ? "Space" : "Spaces"}`
                }
                title="Spaces"
            />
            {snapshot.error ? (
                <div className="happy-spaces__banner">
                    <Banner tone="danger" title="Spaces may be out of date">
                        {snapshot.error.message}
                    </Banner>
                </div>
            ) : null}
            {snapshot.loading || count === 0 ? (
                <div className="happy-spaces__empty">
                    <EmptyState
                        description={
                            snapshot.loading
                                ? "Reading the Spaces you are in."
                                : "A Space is a shared canvas where agents and people work together. Ask the Chief of Staff to make one."
                        }
                        icon={snapshot.loading ? "clock" : "space"}
                        size="panel"
                        title={snapshot.loading ? "Loading Spaces…" : "No Spaces yet"}
                    />
                </div>
            ) : (
                <ScrollArea
                    className="happy-spaces__scroll"
                    viewportClassName="happy-spaces__viewport"
                >
                    <ul className="happy-spaces__list">
                        {snapshot.spaces.map((space) => (
                            <li key={space.id}>
                                <button
                                    className="happy-spaces__row"
                                    data-happy-desktop-ui="happy-agent-spaces-row"
                                    onClick={() => props.onSpaceOpen(space.id)}
                                    type="button"
                                >
                                    <span className="happy-spaces__mark">
                                        <Icon name="space" size={16} />
                                    </span>
                                    <span className="happy-spaces__text">
                                        <span className="happy-spaces__name">{space.name}</span>
                                        {space.description.trim() !== "" ? (
                                            <span className="happy-spaces__description">
                                                {space.description}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className="happy-spaces__facts">
                                        {`${String(space.agentCount)} ${space.agentCount === 1 ? "agent" : "agents"} · ${String(space.nodeCount)} ${space.nodeCount === 1 ? "node" : "nodes"} · ${props.labels.time(space.updatedAt)}`}
                                    </span>
                                    <span className="happy-spaces__role" data-role={space.role}>
                                        {SPACE_ROLE_LABEL[space.role]}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </ScrollArea>
            )}
        </div>
    );
}
