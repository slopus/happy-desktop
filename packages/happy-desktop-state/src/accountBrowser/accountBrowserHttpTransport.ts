import type {
    AccountBrowserCommand,
    AccountBrowserDownload,
    AccountBrowserDownloadId,
    AccountBrowserEvent,
    AccountBrowserModifiers,
    AccountBrowserPrompt,
    AccountBrowserPromptId,
    AccountBrowserRuntime,
    AccountBrowserState,
    AccountBrowserTabId,
    AccountBrowserTransport,
} from "./accountBrowserTypes.js";

/*
 * The account browser over the Happy Agent's plain HTTP routes: one
 * long-lived streaming GET that carries the daemon's messages and frames, and
 * POSTs for everything a viewer says. It needs nothing but `fetch`, so it
 * reaches the daemon through the same proxy every other `/v0` request takes.
 *
 * The wire shapes below are the daemon's browser contract (protocol 1). They
 * are read here and nowhere else; everything past this file is the client's
 * own typed terms.
 */

export interface AccountBrowserHttpTransportOptions {
    /** The Happy Agent's HTTP origin, as the rest of the client addresses it. */
    readonly endpoint: string;
    readonly token?: string;
    readonly fetch?: typeof globalThis.fetch;
}

/** The desktop proxy buffers request bodies up to this size. */
const UPLOAD_MAX_BYTES = 72 * 1024 * 1024;
/** The daemon pings every 15 s; a stream silent for this long is gone. */
const SILENCE_MS = 40_000;
/** How many viewer messages one POST carries at most. */
const MESSAGE_BATCH = 64;
const RECORD_MESSAGE = 1;
const RECORD_FRAME = 2;

interface WireTab {
    readonly id: string;
    readonly url: string;
    readonly title: string;
    readonly loading: boolean;
    readonly faviconUrl: string | null;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
}

type WirePrompt =
    | {
          readonly id: string;
          readonly tabId: string;
          readonly type: "dialog";
          readonly dialog: "alert" | "confirm" | "prompt" | "beforeunload";
          readonly message: string;
          readonly defaultPrompt: string | null;
          readonly url: string;
      }
    | {
          readonly id: string;
          readonly tabId: string;
          readonly type: "select";
          readonly options: readonly {
              readonly index: number;
              readonly label: string;
              readonly disabled: boolean;
              readonly group: string | null;
          }[];
          readonly selectedIndex: number | null;
      }
    | {
          readonly id: string;
          readonly tabId: string;
          readonly type: "file";
          readonly multiple: boolean;
          readonly accept: string | null;
      };

interface WireBrowser {
    readonly status: "stopped" | "starting" | "running" | "window" | "stopping" | "unavailable";
    readonly application: { readonly name: string; readonly version: string } | null;
    readonly message?: string;
    readonly crash: {
        readonly message: string;
        readonly at: number;
        readonly restarting: boolean;
    } | null;
    readonly activeTabId: string | null;
    readonly tabs: readonly WireTab[];
    readonly viewers: readonly {
        readonly id: string;
        readonly name: string | null;
        readonly controlling: boolean;
    }[];
    readonly prompts: readonly WirePrompt[];
    readonly downloads: readonly {
        readonly id: string;
        readonly fileName: string;
        readonly state: "inProgress" | "completed" | "canceled";
        readonly receivedBytes: number;
        readonly totalBytes: number | null;
    }[];
}

type WireDaemonMessage =
    | { readonly type: "hello"; readonly viewerId: string; readonly browser: WireBrowser }
    | { readonly type: "browser"; readonly browser: WireBrowser }
    | { readonly type: "clipboard"; readonly text: string }
    | { readonly type: "error"; readonly message: string }
    | { readonly type: "focus" }
    | { readonly type: "ping" };

interface WireFrameHeader {
    readonly frameId: number;
    readonly tabId: string;
    readonly viewportWidth: number;
    readonly viewportHeight: number;
}

export function accountBrowserHttpTransportCreate(
    options: AccountBrowserHttpTransportOptions,
): AccountBrowserTransport {
    const send = options.fetch ?? globalThis.fetch.bind(globalThis);
    const base = options.endpoint.replace(/\/$/u, "");
    const authorization: Record<string, string> = options.token
        ? { authorization: `Bearer ${options.token}` }
        : {};

    /** One route call; a refusal is thrown with the daemon's own words. */
    const call = async (
        method: string,
        path: string,
        body?: unknown,
        signal?: AbortSignal,
    ): Promise<Response> => {
        const response = await send(`${base}${path}`, {
            method,
            headers: {
                ...authorization,
                ...(body === undefined || body instanceof Blob
                    ? {}
                    : { "content-type": "application/json" }),
            },
            ...(body === undefined
                ? {}
                : { body: body instanceof Blob ? body : JSON.stringify(body) }),
            ...(signal ? { signal } : {}),
        });
        if (!response.ok) throw new Error(await refusalRead(response));
        return response;
    };

    return {
        open(name, listener) {
            const controller = new AbortController();
            let viewerId: string | undefined;
            let ended = false;
            const end = (reason: "unsupported" | "disconnected") => {
                if (ended) return;
                ended = true;
                controller.abort();
                listener.ended(reason);
            };
            const queue: AccountBrowserCommand[] = [];
            let pumping = false;
            let copyRequest = 0;

            /** Sends commands in order: runs of stream messages in one POST, routes one by one. */
            const pump = async (): Promise<void> => {
                if (pumping) return;
                pumping = true;
                try {
                    while (queue.length > 0 && !ended && viewerId !== undefined) {
                        const messages: unknown[] = [];
                        while (messages.length < MESSAGE_BATCH && queue.length > 0) {
                            const message = viewerMessage(queue[0]!, () => {
                                copyRequest += 1;
                                return `copy-${copyRequest}`;
                            });
                            if (message === undefined) break;
                            messages.push(message);
                            queue.shift();
                        }
                        if (messages.length > 0) {
                            await call(
                                "POST",
                                `/v0/browser/viewers/${encodeURIComponent(viewerId)}/messages`,
                                { messages },
                                controller.signal,
                            );
                            continue;
                        }
                        const command = queue.shift()!;
                        try {
                            await routeCall(command, controller.signal);
                        } catch (error) {
                            if (ended) return;
                            listener.event({ type: "failed", message: messageOf(error) });
                        }
                    }
                } catch {
                    // A viewer message the daemon could not take means the
                    // viewer is gone; the stream ends with it.
                    end("disconnected");
                } finally {
                    pumping = false;
                }
            };

            const routeCall = async (
                command: AccountBrowserCommand,
                signal: AbortSignal,
            ): Promise<void> => {
                const tab = (tabId: AccountBrowserTabId, action: string) =>
                    `/v0/browser/tabs/${encodeURIComponent(tabId)}/${action}`;
                switch (command.type) {
                    case "tabNavigate":
                        await call(
                            "POST",
                            tab(command.tabId, "navigate"),
                            { url: command.url },
                            signal,
                        );
                        return;
                    case "tabBack":
                        await call("POST", tab(command.tabId, "back"), {}, signal);
                        return;
                    case "tabForward":
                        await call("POST", tab(command.tabId, "forward"), {}, signal);
                        return;
                    case "tabReload":
                        await call("POST", tab(command.tabId, "reload"), {}, signal);
                        return;
                    case "tabStop":
                        await call("POST", tab(command.tabId, "stop"), {}, signal);
                        return;
                    case "tabActivate":
                        await call("POST", tab(command.tabId, "activate"), {}, signal);
                        return;
                    case "tabClose":
                        await call(
                            "DELETE",
                            `/v0/browser/tabs/${encodeURIComponent(command.tabId)}`,
                            undefined,
                            signal,
                        );
                        return;
                    case "tabCreate":
                        await call(
                            "POST",
                            "/v0/browser/tabs",
                            {
                                ...(command.url === undefined ? {} : { url: command.url }),
                                activate: true,
                            },
                            signal,
                        );
                        return;
                    case "windowOpen":
                        await call("POST", "/v0/browser/window", {}, signal);
                        return;
                    case "start":
                        await call("POST", "/v0/browser/start", {}, signal);
                        return;
                    case "stop":
                        await call("POST", "/v0/browser/stop", {}, signal);
                        return;
                    case "promptAnswer": {
                        const path = `/v0/browser/prompts/${encodeURIComponent(command.promptId)}`;
                        const { answer } = command;
                        if (answer.kind === "dialog") {
                            await call(
                                "POST",
                                path,
                                {
                                    accept: answer.accept,
                                    ...(answer.text === undefined
                                        ? {}
                                        : { promptText: answer.text }),
                                },
                                signal,
                            );
                            return;
                        }
                        if (answer.kind === "select") {
                            await call("POST", path, { index: answer.index }, signal);
                            return;
                        }
                        const uploadIds: string[] = [];
                        for (const file of answer.files ?? []) {
                            if (file.bytes.size > UPLOAD_MAX_BYTES) {
                                // The chooser still has to be answered, or the page waits on it.
                                await call("POST", path, { uploadIds: [] }, signal);
                                throw new Error(
                                    `${file.name} is larger than 72 MB, which is as much as the browser can take from here.`,
                                );
                            }
                            const uploaded = (await (
                                await call(
                                    "POST",
                                    `/v0/browser/uploads?name=${encodeURIComponent(file.name)}`,
                                    file.bytes,
                                    signal,
                                )
                            ).json()) as { readonly upload: { readonly id: string } };
                            uploadIds.push(uploaded.upload.id);
                        }
                        await call("POST", path, { uploadIds }, signal);
                        return;
                    }
                    default:
                        return;
                }
            };

            void (async () => {
                let response: Response;
                try {
                    response = await send(
                        `${base}/v0/browser/stream?name=${encodeURIComponent(name)}`,
                        { headers: authorization, signal: controller.signal },
                    );
                } catch {
                    end("disconnected");
                    return;
                }
                // A Happy Agent without the routes has no account browser; one
                // whose browser is refused to this person has none for them.
                if (response.status === 404 || response.status === 403) {
                    void response.body?.cancel();
                    end("unsupported");
                    return;
                }
                if (!response.ok || !response.body) {
                    void response.body?.cancel();
                    end("disconnected");
                    return;
                }
                const reader = response.body.getReader();
                const records = recordReaderCreate();
                let silence: ReturnType<typeof setTimeout> | undefined;
                const heard = () => {
                    if (silence) clearTimeout(silence);
                    silence = setTimeout(() => end("disconnected"), SILENCE_MS);
                };
                heard();
                try {
                    for (;;) {
                        const { done, value } = await reader.read();
                        if (done || ended) break;
                        heard();
                        for (const record of records.push(value)) {
                            if (ended) break;
                            if (record.kind === RECORD_MESSAGE) {
                                const message = JSON.parse(
                                    new TextDecoder().decode(record.payload),
                                ) as WireDaemonMessage;
                                if (message.type === "hello") {
                                    viewerId = message.viewerId;
                                    listener.opened();
                                    listener.event(stateEvent(message.browser, viewerId));
                                    void pump();
                                } else if (viewerId !== undefined) {
                                    const event = daemonEvent(message, viewerId);
                                    if (event) listener.event(event);
                                }
                            } else if (record.kind === RECORD_FRAME && viewerId !== undefined) {
                                const frame = frameRead(record.payload);
                                if (frame) listener.frame(frame);
                            }
                        }
                    }
                } catch {
                    // A broken stream ends below like a closed one.
                } finally {
                    if (silence) clearTimeout(silence);
                }
                end("disconnected");
            })();

            return {
                send(command) {
                    if (ended) return;
                    queue.push(command);
                    void pump();
                },
                close() {
                    ended = true;
                    controller.abort();
                },
            };
        },
        async downloadRead(downloadId) {
            const response = await call(
                "GET",
                `/v0/browser/downloads/${encodeURIComponent(downloadId)}`,
            );
            return await response.blob();
        },
    };
}

/**
 * The stream message a command is, or `undefined` for one that is a route of
 * its own. `copyId` names a copy request, which the daemon answers by it.
 */
function viewerMessage(command: AccountBrowserCommand, copyId: () => string): unknown {
    switch (command.type) {
        case "viewport":
            return {
                type: "viewport",
                width: command.viewport.width,
                height: command.viewport.height,
                deviceScaleFactor: command.viewport.deviceScaleFactor,
            };
        case "frameAck":
            return { type: "ack", frameId: command.seq };
        case "pointer":
            return {
                type: "mouse",
                action: command.input.type,
                x: command.input.point.x,
                y: command.input.point.y,
                button: command.input.button,
                clickCount: command.input.clickCount,
                modifiers: modifiersOf(command.input.modifiers),
            };
        case "wheel":
            return {
                type: "wheel",
                x: command.input.point.x,
                y: command.input.point.y,
                deltaX: command.input.deltaX,
                deltaY: command.input.deltaY,
                modifiers: modifiersOf(command.input.modifiers),
            };
        case "key":
            return {
                type: "key",
                action: command.input.type,
                key: command.input.key,
                code: command.input.code,
                keyCode: command.input.keyCode,
                ...(command.input.text === undefined ? {} : { text: command.input.text }),
                modifiers: modifiersOf(command.input.modifiers),
            };
        case "textInsert":
            return { type: "text", text: command.text };
        case "copy":
            return { type: command.cut ? "cut" : "copy", requestId: copyId() };
        case "paste":
            return { type: "paste", text: command.text };
        case "controlTake":
            return { type: "control" };
        default:
            return undefined;
    }
}

/** The daemon's modifier bits: Alt 1, Ctrl 2, Meta 4, Shift 8. */
function modifiersOf(modifiers: AccountBrowserModifiers): number {
    return (
        (modifiers.alt ? 1 : 0) |
        (modifiers.ctrl ? 2 : 0) |
        (modifiers.meta ? 4 : 0) |
        (modifiers.shift ? 8 : 0)
    );
}

function daemonEvent(
    message: WireDaemonMessage,
    viewerId: string,
): AccountBrowserEvent | undefined {
    switch (message.type) {
        case "browser":
            return stateEvent(message.browser, viewerId);
        case "clipboard":
            return { type: "clipboard", text: message.text };
        case "error":
            return { type: "failed", message: message.message };
        default:
            return undefined;
    }
}

function stateEvent(browser: WireBrowser, viewerId: string): AccountBrowserEvent {
    return { type: "state", state: stateRead(browser, viewerId) };
}

function stateRead(browser: WireBrowser, viewerId: string): AccountBrowserState {
    const runtime: AccountBrowserRuntime =
        browser.status === "unavailable"
            ? {
                  state: "unavailable",
                  message: browser.message ?? "No supported browser is installed on this computer.",
              }
            : { state: browser.status };
    return {
        runtime,
        application: browser.application,
        crash: browser.crash,
        tabs: browser.tabs.map((tab) => ({
            id: tab.id as AccountBrowserTabId,
            url: tab.url,
            title: tab.title,
            favicon: tab.faviconUrl,
            loading: tab.loading,
            canGoBack: tab.canGoBack,
            canGoForward: tab.canGoForward,
        })),
        activeTabId: browser.activeTabId as AccountBrowserTabId | null,
        viewers: browser.viewers.map((viewer) => ({
            id: viewer.id,
            name: viewer.name,
            controlling: viewer.controlling,
            self: viewer.id === viewerId,
        })),
        prompts: browser.prompts.map(promptRead),
        downloads: browser.downloads.map(
            (download): AccountBrowserDownload => ({
                id: download.id as AccountBrowserDownloadId,
                fileName: download.fileName,
                state: download.state,
                receivedBytes: download.receivedBytes,
                totalBytes: download.totalBytes,
            }),
        ),
    };
}

function promptRead(prompt: WirePrompt): AccountBrowserPrompt {
    const id = prompt.id as AccountBrowserPromptId;
    const tabId = prompt.tabId as AccountBrowserTabId;
    switch (prompt.type) {
        case "dialog":
            return {
                id,
                tabId,
                kind: "dialog",
                dialog: prompt.dialog,
                message: prompt.message,
                defaultValue: prompt.defaultPrompt,
                url: prompt.url,
            };
        case "select":
            return {
                id,
                tabId,
                kind: "select",
                options: prompt.options.map((option) => ({
                    index: option.index,
                    label: option.label,
                    disabled: option.disabled,
                    group: option.group,
                })),
                selectedIndex: prompt.selectedIndex,
            };
        case "file":
            return {
                id,
                tabId,
                kind: "fileChooser",
                multiple: prompt.multiple,
                accept: prompt.accept,
            };
    }
}

/** A frame packet: `[u32 BE header length][header JSON][JPEG]`. */
function frameRead(payload: Uint8Array) {
    if (payload.byteLength < 4) return undefined;
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const headerLength = view.getUint32(0);
    if (4 + headerLength > payload.byteLength) return undefined;
    const header = JSON.parse(
        new TextDecoder().decode(payload.subarray(4, 4 + headerLength)),
    ) as WireFrameHeader;
    return {
        seq: header.frameId,
        tabId: header.tabId as AccountBrowserTabId,
        image: new Blob([payload.slice(4 + headerLength)], { type: "image/jpeg" }),
        page: { width: header.viewportWidth, height: header.viewportHeight },
    };
}

/** Splits the stream body into `[u8 kind][u32 BE length][payload]` records. */
function recordReaderCreate() {
    let buffer = new Uint8Array(0);
    return {
        push(chunk: Uint8Array): { readonly kind: number; readonly payload: Uint8Array }[] {
            const joined = new Uint8Array(buffer.byteLength + chunk.byteLength);
            joined.set(buffer);
            joined.set(chunk, buffer.byteLength);
            const records: { readonly kind: number; readonly payload: Uint8Array }[] = [];
            let offset = 0;
            const view = new DataView(joined.buffer);
            while (joined.byteLength - offset >= 5) {
                const length = view.getUint32(offset + 1);
                if (joined.byteLength - offset - 5 < length) break;
                records.push({
                    kind: joined[offset]!,
                    payload: joined.subarray(offset + 5, offset + 5 + length),
                });
                offset += 5 + length;
            }
            buffer = joined.slice(offset);
            return records;
        },
    };
}

async function refusalRead(response: Response): Promise<string> {
    try {
        const body = (await response.json()) as { readonly error?: { readonly message?: string } };
        if (typeof body.error?.message === "string") return body.error.message;
    } catch {
        // Not the daemon's JSON error; say what the status says.
    }
    return response.status === 409
        ? "The browser is open in a window on this computer."
        : response.status === 503
          ? "The browser is not available right now."
          : `The browser refused this (${response.status}).`;
}

function messageOf(error: unknown): string {
    return error instanceof Error ? error.message : "The browser refused this.";
}
