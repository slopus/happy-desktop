import { videoCompress, videoCompressWanted } from "../media/videoCompress.js";
import type { ComposerAttachment } from "../modules/composer/composerState.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** How far one attachment's re-encoding has got, as its tile shows it. */
export type HappyAgentAttachmentCompression =
    | { readonly status: "running"; /** 0 to 1. */ readonly progress: number }
    /** Settled on the file the send carries, smaller or, failing that, the original. */
    | { readonly status: "ready"; readonly size: number }
    /** Nothing fits; the send is refused with this. */
    | { readonly status: "failed"; readonly message: string };

/**
 * Every draft attachment of one workspace being re-encoded, by attachment ID.
 *
 * It is a store of its own because it changes once a percent for minutes,
 * which the draft it belongs to does not: the composer keeps the attachment
 * and its work, and the tile reads how far the work has got from here.
 */
export interface HappyAgentAttachmentCompressionsStore {
    get(): ReadonlyMap<string, HappyAgentAttachmentCompression>;
    subscribe(listener: () => void): () => void;
}

const NO_COMPRESSIONS: ReadonlyMap<string, HappyAgentAttachmentCompression> = new Map();

/** The store of a route that re-encodes nothing. */
export const happyAgentAttachmentCompressionsNone: HappyAgentAttachmentCompressionsStore = {
    get: () => NO_COMPRESSIONS,
    subscribe: () => () => undefined,
};

/**
 * Re-encodes a connection's large draft videos, for a route that sends at most
 * `maxBytes` a file. Work starts when a video is attached and is stopped when
 * the attachment is let go of; an attachment that comes back after being let
 * go of, as a refused send's does, shows where its work had got to.
 */
export function happyAgentAttachmentCompressionsCreate(maxBytes: number): {
    readonly store: HappyAgentAttachmentCompressionsStore;
    /** The attachment as the draft should hold it: with its work, when it is a large video. */
    attach(attachment: ComposerAttachment): ComposerAttachment;
    /** Stops an attachment's work and forgets it, for one that will not be sent. */
    release(attachment: ComposerAttachment): void;
    /** Shows an attachment's work again, for one back in a draft. */
    renew(attachment: ComposerAttachment): void;
    dispose(): void;
} {
    let snapshot = NO_COMPRESSIONS;
    const listeners = new Set<() => void>();
    /** The last state of every attachment's work, shown or not. */
    const latest = new Map<string, HappyAgentAttachmentCompression>();
    const controllers = new Map<string, AbortController>();

    const publish = (id: string, value: HappyAgentAttachmentCompression | undefined): void => {
        const next = new Map(snapshot);
        if (value === undefined) next.delete(id);
        else next.set(id, value);
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** Records where one attachment's work has got, showing it while it is shown at all. */
    const update = (id: string, value: HappyAgentAttachmentCompression): void => {
        if (!controllers.has(id)) return;
        latest.set(id, value);
        if (snapshot.has(id)) publish(id, value);
    };

    return {
        store: {
            get: () => snapshot,
            subscribe(listener) {
                listeners.add(listener);
                return () => {
                    listeners.delete(listener);
                };
            },
        },
        attach(attachment) {
            if (attachment.kind !== "workspaceFile" || !videoCompressWanted(attachment.file))
                return attachment;
            const { id } = attachment;
            const controller = new AbortController();
            controllers.set(id, controller);
            latest.set(id, { status: "running", progress: 0 });
            publish(id, { status: "running", progress: 0 });
            const result = videoCompress(attachment.file, {
                maxBytes,
                signal: controller.signal,
                progress: (progress) => update(id, { status: "running", progress }),
            });
            result.then(
                (file) => update(id, { status: "ready", size: file.size }),
                (error: unknown) => {
                    if (!controller.signal.aborted)
                        update(id, {
                            status: "failed",
                            message: happyAgentUserError(error).message,
                        });
                },
            );
            return {
                ...attachment,
                compression: { result, cancel: () => controller.abort() },
            };
        },
        release(attachment) {
            if (attachment.kind !== "workspaceFile" || attachment.compression === undefined) return;
            attachment.compression.cancel();
            if (snapshot.has(attachment.id)) publish(attachment.id, undefined);
        },
        renew(attachment) {
            const value = latest.get(attachment.id);
            if (value !== undefined && !snapshot.has(attachment.id)) publish(attachment.id, value);
        },
        dispose() {
            for (const controller of controllers.values()) controller.abort();
            controllers.clear();
            latest.clear();
            snapshot = NO_COMPRESSIONS;
            for (const listener of listeners) listener();
        },
    };
}
