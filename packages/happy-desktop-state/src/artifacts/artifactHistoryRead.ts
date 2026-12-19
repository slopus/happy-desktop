import type { Artifact } from "happy-desktop-client";

/** Artifacts held before the ones read longest ago are let go. */
const HELD_LIMIT = 1_000;

/**
 * The artifacts a connection's transcript reads carried, each as its read
 * found it. A history read names the artifacts its calls present together
 * with their records, so a transcript draws their cards at their size in the
 * frame that first shows it instead of reading each one afterwards.
 */
export interface HappyAgentArtifactHistoryReads {
    /** The record the latest read carried for this artifact, if any did. */
    get(artifactId: string): Artifact | undefined;
    /** Every record held, read longest ago first. */
    held(): Iterable<Artifact>;
    /**
     * Told every batch a read carried, synchronously, before the read's
     * transcript is published, so a store that follows them changes in the
     * same task as the transcript.
     */
    subscribe(listener: (artifacts: readonly Artifact[]) => void): () => void;
}

export interface HappyAgentArtifactHistoryReadsWriter extends HappyAgentArtifactHistoryReads {
    /** Connection input: the artifacts one history read carried. */
    artifactsRead(artifacts: readonly Artifact[]): void;
}

export function happyAgentArtifactHistoryReadsCreate(): HappyAgentArtifactHistoryReadsWriter {
    const held = new Map<string, Artifact>();
    const listeners = new Set<(artifacts: readonly Artifact[]) => void>();
    return {
        get: (artifactId) => held.get(artifactId),
        held: () => held.values(),
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        artifactsRead(artifacts) {
            if (artifacts.length === 0) return;
            for (const artifact of artifacts) {
                // Map order is first read first; a read again moves to the end.
                held.delete(artifact.id);
                held.set(artifact.id, artifact);
            }
            for (const artifactId of held.keys()) {
                if (held.size <= HELD_LIMIT) break;
                held.delete(artifactId);
            }
            for (const listener of listeners) listener(artifacts);
        },
    };
}
