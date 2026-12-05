import { useState, type ReactNode } from "react";
import {
    happyAgentSpaceRoleEdits,
    type HappyAgentSessionId,
    type HappyAgentSpaceNode,
    type HappyAgentSpaceNodeId,
    type HappyAgentSpaceNodeLayout,
    type HappyAgentSpaceSnapshot,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ConfirmPopover } from "../../ConfirmPopover";
import { EmptyState } from "../../EmptyState";
import type { GenUiAction, GenUiActionType } from "../../genUi/genUiRender";
import { Icon } from "../../Icon";
import { initialsOf } from "../surfaces/surfacePresentation";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { SpaceCanvas, type SpaceCanvasItem } from "./SpaceCanvas";
import { SpaceNodeGenUi } from "./SpaceNodeGenUi";
import { SpaceNodeHistory } from "./SpaceNodeHistory";
import { SPACE_ROLE_LABEL, spaceAgentStatus, type SpaceLabels } from "./spacePresentation";

export interface HappyAgentSpacePageProps {
    readonly snapshot: HappyAgentSpaceSnapshot;
    readonly labels: SpaceLabels;
    /** The Gen UI actions the host runs; `message` is offered only to editors, and only on a node with an agent behind it. */
    readonly genUiActionsSupported: ReadonlySet<GenUiActionType>;
    /** Runs a node's Gen UI action; `agentId` is who a `message` goes to. */
    readonly onGenUiAction: (
        agentId: HappyAgentSessionId | null,
        action: GenUiAction,
    ) => void | Promise<void>;
    readonly onNodeLayout: (
        nodeId: HappyAgentSpaceNodeId,
        layout: HappyAgentSpaceNodeLayout,
    ) => void;
    readonly onNodeMoving?: (
        nodeId: HappyAgentSpaceNodeId,
        layout: HappyAgentSpaceNodeLayout,
    ) => void;
    readonly onNodeDelete: (nodeId: HappyAgentSpaceNodeId) => void;
    readonly onHistoryOpen: (nodeId: HappyAgentSpaceNodeId | null) => void;
    readonly onMembersOpen: () => void;
    /** Opens an agent's conversation, where it is messaged. */
    readonly onAgentOpen: (agentId: HappyAgentSessionId) => void;
    /** Goes back to the Spaces list. */
    readonly onBack?: () => void;
}

/** The title a node's frame and history are headed with. */
export function spaceNodeTitle(node: HappyAgentSpaceNode): string {
    if (node.title !== null && node.title.trim() !== "") return node.title;
    switch (node.kind) {
        case "agent":
            return node.agent?.title ?? "Agent";
        case "genui":
            return "Untitled";
        case "unsupported":
            return "Unsupported node";
    }
}

/** Who a node's `message` actions go to: its own agent, or the agent that last changed it. */
function messageTarget(node: HappyAgentSpaceNode): HappyAgentSessionId | null {
    if (node.kind === "agent") return node.agentId;
    return node.updatedBy.agentId;
}

/**
 * HappyAgentSpacePage — one Space: its canvas of Gen UI nodes and agent
 * nodes under the shared header, with a node's history open beside it. People
 * who can edit drag nodes by their headers and resize them from their corners;
 * viewers see the same canvas, still. Agents keep their own nodes current, so
 * nothing here is edited in place.
 */
export function HappyAgentSpacePage(props: HappyAgentSpacePageProps) {
    const snapshot = props.snapshot;
    const space = snapshot.space;
    const [confirming, setConfirming] = useState<HappyAgentSpaceNodeId>();
    const back = props.onBack ? (
        <Button
            aria-label="Back"
            iconOnly
            onClick={props.onBack}
            size="small"
            title="Back"
            variant="ghost"
        >
            <Ionicon name="arrow-back" size={14} />
        </Button>
    ) : undefined;
    if (snapshot.status === "missing")
        return (
            <div className="happy-space-page" data-happy-desktop-ui="happy-agent-space">
                <ArtifactHeader
                    className="happy-space-page__header"
                    {...(back ? { leading: back } : {})}
                    title="Space"
                />
                <div className="happy-space-page__state">
                    <EmptyState
                        description="It was deleted, or you are not one of its members."
                        icon="space"
                        size="panel"
                        title="This Space isn't here"
                    />
                </div>
            </div>
        );
    if (snapshot.status === "loading" || !space)
        return (
            <div className="happy-space-page" data-happy-desktop-ui="happy-agent-space">
                <ArtifactHeader
                    className="happy-space-page__header"
                    {...(back ? { leading: back } : {})}
                    title="Space"
                />
                <div className="happy-space-page__state">
                    <EmptyState
                        description="Reading its canvas."
                        icon="clock"
                        size="panel"
                        title="Loading Space…"
                    />
                </div>
            </div>
        );
    const edits = happyAgentSpaceRoleEdits(space.role);
    const nodes = [...snapshot.nodes.values()];
    const historyNode =
        snapshot.history === undefined ? undefined : snapshot.nodes.get(snapshot.history.nodeId);
    const supportedFor = (node: HappyAgentSpaceNode): ReadonlySet<GenUiActionType> => {
        if (edits && messageTarget(node) !== null) return props.genUiActionsSupported;
        return new Set([...props.genUiActionsSupported].filter((type) => type !== "message"));
    };

    const headerOf = (node: HappyAgentSpaceNode, title: string): ReactNode => {
        const historyButton = (
            <Button
                aria-label={`History of ${title}`}
                aria-pressed={snapshot.history?.nodeId === node.id}
                icon="history"
                iconOnly
                onClick={() =>
                    props.onHistoryOpen(snapshot.history?.nodeId === node.id ? null : node.id)
                }
                size="small"
                variant="ghost"
            />
        );
        if (node.kind === "agent") {
            const status = spaceAgentStatus(node.agent);
            return (
                <>
                    <Avatar initials={initialsOf(title)} placeholderSeed={node.agentId} size="xs" />
                    <span className="happy-space-node__title">{title}</span>
                    <span className="happy-space-node__status" data-tone={status.tone}>
                        <span className="happy-space-node__status-dot" />
                        {status.label}
                    </span>
                    <span className="happy-space-node__actions">
                        {historyButton}
                        <Button
                            aria-label={`Open ${title}'s chat`}
                            icon="chat"
                            iconOnly
                            onClick={() => props.onAgentOpen(node.agentId)}
                            size="small"
                            variant="ghost"
                        />
                    </span>
                </>
            );
        }
        return (
            <>
                <span className="happy-space-node__icon">
                    <Icon name={node.kind === "genui" ? "spark" : "question"} size={14} />
                </span>
                <span className="happy-space-node__title">{title}</span>
                {node.kind === "genui" && node.genUi?.mode === "raw" ? (
                    <span className="happy-space-node__mode">Raw</span>
                ) : null}
                <span className="happy-space-node__actions">
                    {historyButton}
                    {edits && node.kind === "genui" ? (
                        <Button
                            aria-label={`Delete ${title}`}
                            icon="trash"
                            iconOnly
                            onClick={() => setConfirming(node.id)}
                            size="small"
                            variant="ghost"
                        />
                    ) : null}
                </span>
            </>
        );
    };

    const bodyOf = (node: HappyAgentSpaceNode, title: string): ReactNode => {
        const confirm =
            confirming === node.id ? (
                <div className="happy-space-node__confirm">
                    <ConfirmPopover
                        confirmLabel="Delete node"
                        message="Its history stays, and an agent can put it back."
                        onCancel={() => setConfirming(undefined)}
                        onConfirm={() => {
                            setConfirming(undefined);
                            props.onNodeDelete(node.id);
                        }}
                        title={`Delete “${title}”?`}
                        tone="danger"
                    />
                </div>
            ) : null;
        if (node.kind === "unsupported")
            return (
                <p className="happy-space-node__placeholder">
                    {`This app can't show a “${node.type}” node yet. Update Happy to see it.`}
                </p>
            );
        const content = node.genUi ? (
            <SpaceNodeGenUi
                actionsSupported={supportedFor(node)}
                genUi={node.genUi}
                onAction={(action) => props.onGenUiAction(messageTarget(node), action)}
            />
        ) : node.kind === "agent" ? (
            <p className="happy-space-node__placeholder">
                This agent hasn&rsquo;t set a view yet. Open its chat to see what it is doing.
            </p>
        ) : (
            <p className="happy-space-node__placeholder">Nothing to show yet.</p>
        );
        return (
            <>
                {content}
                {confirm}
            </>
        );
    };

    const items: SpaceCanvasItem[] = nodes.map((node) => {
        const title = spaceNodeTitle(node);
        const moving = snapshot.moving.get(node.id);
        return {
            id: node.id,
            layout: moving ?? node.layout,
            movable: edits,
            kind: node.kind,
            header: headerOf(node, title),
            body: bodyOf(node, title),
            selected: snapshot.history?.nodeId === node.id,
            "aria-label": title,
        };
    });

    const counts = [
        `${String(space.agentCount)} ${space.agentCount === 1 ? "agent" : "agents"}`,
        `${String(space.nodeCount)} ${space.nodeCount === 1 ? "node" : "nodes"}`,
        SPACE_ROLE_LABEL[space.role],
    ].join(" · ");
    return (
        <div className="happy-space-page" data-happy-desktop-ui="happy-agent-space">
            <ArtifactHeader
                className="happy-space-page__header"
                {...(back ? { leading: back } : {})}
                mark={<Icon name="space" size={16} />}
                subtitle={counts}
                title={space.name}
                trailing={
                    <Button icon="users" onClick={props.onMembersOpen} size="small" variant="ghost">
                        Members
                    </Button>
                }
            />
            {snapshot.failure || snapshot.error ? (
                <div className="happy-space-page__banner">
                    <Banner
                        tone={snapshot.failure ? "warning" : "danger"}
                        title={
                            snapshot.failure
                                ? "That change didn't go through"
                                : "This Space may be out of date"
                        }
                    >
                        {(snapshot.failure ?? snapshot.error)?.message}
                    </Banner>
                </div>
            ) : null}
            <div className="happy-space-page__body">
                <SpaceCanvas
                    empty={
                        <EmptyState
                            description="Agents put their work here as they do it. Ask the Chief of Staff to add an agent to this Space."
                            icon="space"
                            size="panel"
                            title="Nothing on the canvas yet"
                        />
                    }
                    items={items}
                    onItemLayout={(id, layout) =>
                        props.onNodeLayout(id as HappyAgentSpaceNodeId, layout)
                    }
                    onItemMoving={(id, layout) =>
                        props.onNodeMoving?.(id as HappyAgentSpaceNodeId, layout)
                    }
                />
                {snapshot.history && historyNode ? (
                    <SpaceNodeHistory
                        history={snapshot.history}
                        labels={props.labels}
                        onClose={() => props.onHistoryOpen(null)}
                        title={spaceNodeTitle(historyNode)}
                    />
                ) : null}
            </div>
        </div>
    );
}
