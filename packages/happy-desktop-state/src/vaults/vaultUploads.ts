import { HappyAgentApiError, type HappyAgentClient, type VaultUpload } from "happy-desktop-client";

/** How many bytes one `PUT` carries: small enough to show progress and to resend cheaply. */
const CHUNK_BYTES = 8 * 1024 * 1024;
/** How often in a row the Happy Agent may go unheard before the upload fails. */
const ATTEMPTS = 5;

export interface HappyAgentVaultUploadSendDeps {
    readonly client: Pick<
        HappyAgentClient,
        "createVaultUpload" | "uploadVaultChunk" | "getVaultUpload"
    >;
}

function waitFor(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const done = (): void => {
            clearTimeout(timer);
            signal.removeEventListener("abort", done);
            resolve();
        };
        const timer = setTimeout(done, milliseconds);
        signal.addEventListener("abort", done, { once: true });
    });
}

function uploadOf(error: unknown): VaultUpload | undefined {
    if (!(error instanceof HappyAgentApiError) || error.status !== 409) return undefined;
    const upload = error.body?.["upload"];
    return typeof upload === "object" && upload !== null ? (upload as VaultUpload) : undefined;
}

/**
 * Sends a file's bytes as a resumable upload and answers its ID once every
 * byte has arrived. `uploadId` resumes one begun earlier from wherever the
 * Happy Agent says it stands; one that is gone is begun again. A chunk whose
 * answer was lost is not sent twice: the conflict names where to resume.
 */
export async function happyAgentVaultUploadSend(
    deps: HappyAgentVaultUploadSendDeps,
    file: Blob,
    uploadId: string | undefined,
    progress: (uploadId: string, received: number) => void,
    signal: AbortSignal,
): Promise<string> {
    const size = file.size;
    let failures = 0;
    /** Waits before trying again after a request that never arrived, or gives up. */
    const failed = async (error: unknown): Promise<void> => {
        if (signal.aborted) throw error;
        if (error instanceof HappyAgentApiError && error.status < 500) throw error;
        failures += 1;
        if (failures >= ATTEMPTS) throw error;
        await waitFor(1_000 * 2 ** failures, signal);
        if (signal.aborted) throw error;
    };
    const reach = async <T>(request: () => Promise<T>): Promise<T> => {
        for (;;) {
            try {
                return await request();
            } catch (error) {
                await failed(error);
            }
        }
    };
    let upload: VaultUpload | undefined;
    if (uploadId !== undefined)
        upload = await reach(() => deps.client.getVaultUpload(uploadId, { signal }))
            .then((response) => response.upload)
            .catch((error: unknown) => {
                if (error instanceof HappyAgentApiError && error.status === 404) return undefined;
                throw error;
            });
    upload ??= (await reach(() => deps.client.createVaultUpload({ size }, { signal }))).upload;
    progress(upload.id, upload.received);
    while (upload.status === "receiving") {
        const start: number = upload.received;
        const end = Math.min(size, start + CHUNK_BYTES);
        try {
            const data = await file.slice(start, end).arrayBuffer();
            upload = (
                await deps.client.uploadVaultChunk(upload.id, { data, start, size }, { signal })
            ).upload;
            failures = 0;
        } catch (error) {
            if (signal.aborted) throw error;
            const current = uploadOf(error);
            if (current !== undefined) upload = current;
            else {
                await failed(error);
                const id: string = upload.id;
                upload = (await reach(() => deps.client.getVaultUpload(id, { signal }))).upload;
            }
        }
        progress(upload.id, upload.received);
    }
    return upload.id;
}
