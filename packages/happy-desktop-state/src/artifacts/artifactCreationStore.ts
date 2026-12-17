import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import type { UserError } from "../types.js";
import type { HappyAgentArtifactId, HappyAgentCollaborativeArtifactType } from "./artifactTypes.js";

/**
 * Making a document, todo list, or calendar: from the Artifacts page, through
 * the dialog that names it while it is open, or an untitled document in a
 * conversation, from a new tab; and the last one the Happy Agent refused,
 * until the reader dismisses it or makes another.
 */
export interface HappyAgentArtifactCreationSnapshot {
    readonly dialog:
        | { readonly phase: "closed" }
        | { readonly phase: "open"; readonly type: HappyAgentCollaborativeArtifactType };
    readonly refused: {
        readonly type: HappyAgentCollaborativeArtifactType;
        readonly title: string;
        readonly error: UserError;
        /** The conversation it was being made in; absent for one from the Artifacts page. */
        readonly agentId?: HappyAgentSessionId;
    } | null;
}

export interface HappyAgentArtifactCreationStore {
    get(): HappyAgentArtifactCreationSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens the dialog that names a new artifact of this type. */
    dialogOpen(type: HappyAgentCollaborativeArtifactType): void;
    dialogClose(): void;
    /**
     * Makes the artifact the dialog names, with the picture chosen for it,
     * closing the dialog. The id is the
     * artifact's at once; `created` settles once the Happy Agent has it, and
     * rejects with a displayable `UserError` if it refused, which is then
     * also kept as `refused`.
     */
    dialogSubmit(
        title: string,
        image?: Blob,
    ): { readonly artifactId: HappyAgentArtifactId; readonly created: Promise<void> } | undefined;
    /**
     * Makes an untitled document in `agentId`'s conversation, or in none for
     * `undefined`, as a new page does. The id is the
     * artifact's at once; `created` settles once the Happy Agent has it, and
     * rejects with a displayable `UserError` if it refused, which is then
     * also kept as `refused`. While one is being made in that conversation,
     * asking again makes nothing and returns `undefined`, so a double click
     * makes one document.
     */
    documentCreate(
        agentId: HappyAgentSessionId | undefined,
    ): { readonly artifactId: HappyAgentArtifactId; readonly created: Promise<void> } | undefined;
    refusedDismiss(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentArtifactCreationDeps {
    readonly create: (
        type: HappyAgentCollaborativeArtifactType,
        title: string,
        image: Blob | undefined,
        agentId: HappyAgentSessionId | undefined,
    ) => { readonly artifactId: HappyAgentArtifactId; readonly created: Promise<void> };
}

const CLOSED: HappyAgentArtifactCreationSnapshot["dialog"] = { phase: "closed" };

export function happyAgentArtifactCreationStoreCreate(
    deps: HappyAgentArtifactCreationDeps,
): HappyAgentArtifactCreationStore {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentArtifactCreationSnapshot = { dialog: CLOSED, refused: null };
    let disposed = false;
    /** Conversations a document is being made in, until the Happy Agent answers. */
    const documentsMaking = new Set<HappyAgentSessionId | undefined>();
    const publish = (next: Partial<HappyAgentArtifactCreationSnapshot>): void => {
        if (disposed) return;
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        dialogOpen(type) {
            publish({ dialog: { phase: "open", type } });
        },
        dialogClose() {
            if (snapshot.dialog.phase !== "closed") publish({ dialog: CLOSED });
        },
        dialogSubmit(title, image) {
            const dialog = snapshot.dialog;
            if (dialog.phase !== "open" || disposed) return undefined;
            const type = dialog.type;
            const made = deps.create(type, title, image, undefined);
            publish({ dialog: CLOSED, refused: null });
            made.created.catch((error: UserError) => publish({ refused: { type, title, error } }));
            return made;
        },
        documentCreate(agentId) {
            if (disposed || documentsMaking.has(agentId)) return undefined;
            const type = "rich_document";
            const title = "Untitled";
            const made = deps.create(type, title, undefined, agentId);
            documentsMaking.add(agentId);
            publish({ refused: null });
            made.created.then(
                () => documentsMaking.delete(agentId),
                (error: UserError) => {
                    documentsMaking.delete(agentId);
                    publish({
                        refused: {
                            type,
                            title,
                            error,
                            ...(agentId === undefined ? {} : { agentId }),
                        },
                    });
                },
            );
            return made;
        },
        refusedDismiss() {
            if (snapshot.refused !== null) publish({ refused: null });
        },
        [Symbol.dispose]() {
            disposed = true;
            listeners.clear();
        },
    };
}
