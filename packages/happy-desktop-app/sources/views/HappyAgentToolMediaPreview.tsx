import { formatNumber, t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type { ConversationMediaItem, HappyAgentToolMediaDocumentStore } from "happy-desktop-state";
import {
    FilePreview,
    filePreviewKind,
    modelFormatOf,
    type FilePreviewContent,
} from "happy-desktop-ui";
import { fileDownload } from "../fileDownload";
import { imageCopy } from "../imageCopy";
import { useDisposableLease } from "../useDisposableLease";

/** One file a previewed tool call presented, with the call it is read through. */
export interface HappyAgentPreviewMedia {
    readonly agentId: string;
    readonly toolCallId: string;
    readonly index: number;
    readonly item: ConversationMediaItem;
}

/**
 * One file a tool call presented, in the same preview every other file opens
 * in. Pictures and recordings load from their address; a document is read
 * whole for the host's viewer, and a text file whole for the Markdown and
 * source views, each held by this preview for as long as it shows that file;
 * any other file states its facts and can be saved.
 */
export function HappyAgentToolMediaPreview(props: {
    media: HappyAgentPreviewMedia;
    documents: HappyAgentToolMediaDocumentStore;
    onClose(): void;
}) {
    const { agentId, toolCallId, index, item } = props.media;
    // The daemon types a file by a short list of extensions and calls the rest
    // octet-stream, so a source file arrives as `file` like any archive. Its
    // name is what says it can be read; its bytes confirm it once they arrive.
    const nameKind = item.kind === "file" ? filePreviewKind(item.name) : undefined;
    // A model is one by the media type the daemon declared, else by its name.
    const modelFormat = item.kind === "file" ? modelFormatOf(item) : undefined;
    const textKind =
        modelFormat === undefined &&
        (nameKind === "markdown" || nameKind === "text" || nameKind === "html")
            ? nameKind
            : undefined;
    const view =
        item.kind === "document" ? "document" : textKind === undefined ? undefined : "text";
    const documentKey =
        view === undefined ? undefined : `${agentId}/${toolCallId}/${String(index)}`;
    useDisposableLease(documentKey, () => {
        if (view !== undefined)
            props.documents.documentOpen({
                agentId,
                toolCallId,
                index,
                mimeType: item.mimeType,
                view,
                size: item.size,
            });
        return { [Symbol.dispose]: () => props.documents.documentOpen(undefined) };
    });
    const documents = useSyncExternalStore(
        props.documents.subscribe,
        props.documents.get,
        props.documents.get,
    );
    const document =
        documentKey !== undefined &&
        documents.document?.toolCallId === toolCallId &&
        documents.document.index === index
            ? documents.content
            : undefined;
    const kind =
        item.kind === "image"
            ? "image"
            : item.kind === "video"
              ? "video"
              : modelFormat !== undefined
                ? "model"
                : document?.type === "external"
                  ? "binary"
                  : item.kind === "document"
                    ? "pdf"
                    : (textKind ?? "binary");
    const content: FilePreviewContent =
        item.kind === "image" || item.kind === "video" || modelFormat !== undefined
            ? { type: "url", url: item.url }
            : view === undefined
              ? { type: "unavailable" }
              : document === undefined || document.type === "idle" || document.type === "loading"
                ? { type: "loading" }
                : document.type === "ready"
                  ? { type: "url", url: document.url }
                  : document.type === "text"
                    ? { type: "text", text: document.text }
                    : document.type === "failed"
                      ? { type: "error", message: document.error.message }
                      : { type: "unavailable" };
    return (
        <FilePreview
            key={item.url}
            closeLabel={t().app.preview.closePreview}
            content={content}
            {...(item.width !== undefined && item.height !== undefined
                ? { dimensions: `${String(item.width)} × ${String(item.height)}` }
                : {})}
            kind={kind}
            {...(modelFormat === undefined ? {} : { modelFormat })}
            onClose={props.onClose}
            onDownload={() => fileDownload(item.name, { type: "url", url: item.url })}
            onImageCopy={() => imageCopy(item.url)}
            path={item.name}
            size={fileSizeFormat(item.size)}
        />
    );
}

/** A byte count as a person reads it. */
export function fileSizeFormat(size: number): string {
    const words = t().app.size;
    const number = (value: number) => formatNumber(value, { useGrouping: false });
    if (size < 1024) return words.bytes({ size: number(size) });
    if (size < 1024 * 1024) return words.kilobytes({ size: number(Math.round(size / 102.4) / 10) });
    return words.megabytes({ size: number(Math.round(size / (102.4 * 1024)) / 10) });
}
