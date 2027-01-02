import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import {
    happyCloudAttachmentByDigest,
    happyCloudAttachmentValidate,
} from "../happyAgent/happyAgentAttachmentPlacement.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { t } from "happy-desktop-i18n";
import { UserError } from "../types.js";
import { questWrite } from "./questEdits.js";
import { questAttachmentRead } from "./questNodeRead.js";
import type { QuestAttachment } from "./questNodeTypes.js";
import { questMomentNow, questWriteLate, type QuestMoment } from "./questSameWrite.js";

/** A file in a draft: on its way to the server, there, or not. */
export interface QuestDraftFile {
    readonly id: string;
    readonly name: string;
    readonly size: number;
    readonly mimeType: string;
    /** A picture's own address while it is a draft. */
    readonly previewUrl?: string;
    readonly state:
        | { readonly kind: "uploading"; readonly sent: number }
        | { readonly kind: "ready"; readonly attachment: QuestAttachment }
        | { readonly kind: "failed"; readonly message: string };
}

/** The files of one draft. They go up as they are picked, so sending the draft waits for none. */
export interface QuestDraftFiles {
    get(): readonly QuestDraftFile[];
    add(files: readonly File[]): void;
    retry(id: string): void;
    remove(id: string): void;
    /** Takes every file out of the draft, as sending it does; `restore` puts them back. */
    take(): readonly QuestDraftFile[];
    restore(files: readonly QuestDraftFile[]): void;
    /** Lets go of taken ones that will not come back: their bytes, and the addresses of their pictures. */
    release(files: readonly QuestDraftFile[]): void;
    /** Drops every file of the draft. */
    clear(): void;
    [Symbol.dispose](): void;
}

export const QUEST_FILES_NONE: readonly QuestDraftFile[] = [];

export const questDraftFilesReady = (files: readonly QuestDraftFile[]): boolean =>
    files.every((file) => file.state.kind === "ready");

/** The attachments of files that are all there. */
export const questDraftAttachments = (
    files: readonly QuestDraftFile[],
): readonly QuestAttachment[] =>
    files.flatMap((file) => (file.state.kind === "ready" ? [file.state.attachment] : []));

function previewOf(file: File): string | undefined {
    if (!file.type.startsWith("image/") || typeof URL.createObjectURL !== "function")
        return undefined;
    return URL.createObjectURL(file);
}

export function questDraftFilesCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly idCreate: () => string;
    readonly changed: () => void;
}): QuestDraftFiles {
    const sources = new Map<string, File>();
    const uploads = new Map<string, AbortController>();
    /** When each was there. The server keeps one that nothing takes for a day, as it does a mutation ID. */
    const readyAt = new Map<string, QuestMoment>();
    let held: readonly QuestDraftFile[] = QUEST_FILES_NONE;
    const set = (next: readonly QuestDraftFile[]): void => {
        held = next.length === 0 ? QUEST_FILES_NONE : next;
        deps.changed();
    };
    const stateSet = (id: string, state: QuestDraftFile["state"]): void =>
        set(held.map((file) => (file.id === id ? { ...file, state } : file)));

    const upload = (id: string): void => {
        const file = sources.get(id);
        if (!file || uploads.has(id)) return;
        const own = new AbortController();
        uploads.set(id, own);
        const attachment = {
            name: file.name || "attachment",
            mediaType: file.type || "application/octet-stream",
            size: file.size,
            file,
        };
        /** How much of it the server held at most. */
        let most = 0;
        void (async () => {
            happyCloudAttachmentValidate(attachment);
            // Chunks the server holds are not sent again, so a retry goes on from there.
            const answer = questAttachmentRead(
                await questWrite(own.signal, (moved) =>
                    happyCloudAttachmentByDigest(
                        deps.request,
                        (digest) =>
                            `v0/quest-attachments/${digest}?name=${encodeURIComponent(attachment.name)}`,
                        attachment,
                        own.signal,
                        (sent) => {
                            // Every part gets all the tries, however many there are.
                            if (sent > most) {
                                most = sent;
                                moved();
                            }
                            if (!own.signal.aborted) stateSet(id, { kind: "uploading", sent });
                        },
                    ),
                ),
            );
            if (!answer)
                throw new UserError(t().desktop.attachments.notAccepted, "attachment_failed");
            return answer;
        })()
            .then(
                (uploaded) => {
                    if (own.signal.aborted) return;
                    readyAt.set(id, questMomentNow());
                    stateSet(id, { kind: "ready", attachment: uploaded });
                },
                (error: unknown) => {
                    if (!own.signal.aborted)
                        stateSet(id, {
                            kind: "failed",
                            message: happyAgentUserError(error).message,
                        });
                },
            )
            .finally(() => {
                if (uploads.get(id) === own) uploads.delete(id);
            });
    };
    const release = (file: QuestDraftFile): void => {
        uploads.get(file.id)?.abort();
        uploads.delete(file.id);
        sources.delete(file.id);
        readyAt.delete(file.id);
        if (file.previewUrl !== undefined) URL.revokeObjectURL(file.previewUrl);
    };

    return {
        get: () => held,
        add(files) {
            if (files.length === 0) return;
            const added = files.map((file): QuestDraftFile => {
                const id = deps.idCreate();
                sources.set(id, file);
                const previewUrl = previewOf(file);
                return {
                    id,
                    name: file.name || "attachment",
                    size: file.size,
                    mimeType: file.type || "application/octet-stream",
                    ...(previewUrl === undefined ? {} : { previewUrl }),
                    state: { kind: "uploading", sent: 0 },
                };
            });
            set([...held, ...added]);
            for (const file of added) upload(file.id);
        },
        retry(id) {
            if (held.find((file) => file.id === id)?.state.kind !== "failed") return;
            stateSet(id, { kind: "uploading", sent: 0 });
            upload(id);
        },
        remove(id) {
            const file = held.find((one) => one.id === id);
            if (!file) return;
            release(file);
            set(held.filter((one) => one !== file));
        },
        take() {
            const taken = held;
            if (taken.length > 0) set(QUEST_FILES_NONE);
            return taken;
        },
        release(files) {
            for (const file of files) release(file);
        },
        clear() {
            if (held.length === 0) return;
            for (const file of held) release(file);
            set(QUEST_FILES_NONE);
        },
        restore(files) {
            if (files.length === 0) return;
            // One from long ago may be gone. What the server still has of it does not go up again.
            const old = files.filter(({ id }) => {
                const at = readyAt.get(id);
                return at !== undefined && questWriteLate(at);
            });
            set([
                ...files.map(
                    (file): QuestDraftFile =>
                        old.includes(file)
                            ? { ...file, state: { kind: "uploading", sent: 0 } }
                            : file,
                ),
                ...held,
            ]);
            for (const { id } of old) upload(id);
        },
        [Symbol.dispose]() {
            for (const file of held) release(file);
            held = QUEST_FILES_NONE;
        },
    };
}
