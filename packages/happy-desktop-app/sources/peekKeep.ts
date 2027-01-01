import type { HappyAgentArtifacts, HappyAgentGroupId } from "happy-desktop-state";
import type { MovableViews } from "happy-desktop-ui";

/*
 * What a peek shows and the tab or page it can be kept as are one view, named
 * by the place that has it (see `MovableView`). Keeping it names it after the
 * other place, in the gesture that closes the peek and before either is drawn.
 */

/** Where a view is: in the peek, or in a place of its own. */
export type PeekKeepPlace = "peek" | "main" | "panel" | "task";

export function chatViewId(place: "peek" | "main", agentId: string): string {
    return `chat:${place}:${agentId}`;
}

export function fileViewId(place: PeekKeepPlace, groupId: HappyAgentGroupId, path: string): string {
    return `file:${place}:${groupId}\u0000${path}`;
}

/** An artifact's view, named after its viewer; the artifact's own page has one of its own. */
export function artifactViewId(viewerId: string | undefined): string {
    return viewerId === undefined ? "artifact" : `artifact:${viewerId}`;
}

/** Keeps the peek's artifact, with what its viewer read, as the tab `to`, or as its own page. */
export function artifactPeekKeep(
    views: MovableViews | undefined,
    artifacts: HappyAgentArtifacts,
    from: string,
    to: string | undefined,
): void {
    if (artifacts.viewerMove(from, to)) views?.move(artifactViewId(from), artifactViewId(to));
}
