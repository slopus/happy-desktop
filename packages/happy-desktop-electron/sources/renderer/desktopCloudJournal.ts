import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type {
    CloudDirtyDraft,
    CloudIdentity,
    CloudJournal,
    CloudOutgoing,
} from "happy-desktop-state";

const databaseName = (connection: string) => `happy.cloud.outgoing.v1:${connection}`;
const identifier = Type.String({ minLength: 1, maxLength: 256, pattern: "^[a-zA-Z0-9_-]+$" });
const mode = Type.Object({
    providerId: Type.String(),
    modelId: Type.String(),
    permissionMode: Type.String(),
});
const draftSchema = Type.Object({
    agentId: identifier,
    mutationId: identifier,
    updatedAt: Type.Number(),
    draft: Type.Object({
        updatedAt: Type.Number(),
        value: Type.Union([
            Type.Null(),
            Type.Intersect([mode, Type.Object({ text: Type.String() })]),
        ]),
    }),
});
const fileBlock = Type.Object(
    {
        type: Type.Literal("file"),
        attachment: Type.String({ minLength: 1 }),
        name: Type.String(),
        kind: Type.Optional(Type.Literal("image")),
        width: Type.Optional(Type.Number()),
        height: Type.Optional(Type.Number()),
        thumbhash: Type.Optional(Type.String()),
    },
    { additionalProperties: false },
);
// Only shown, until the server's copy of a sticker sent by its id arrives.
const stickerBlock = Type.Composite(
    [
        fileBlock,
        Type.Object({
            mimeType: Type.Optional(Type.String()),
            size: Type.Optional(Type.Number()),
            animated: Type.Optional(Type.Literal(true)),
            sticker: Type.Object({
                description: Type.String(),
                emoji: Type.Array(Type.String()),
                stickerId: Type.Optional(identifier),
                packId: Type.Optional(identifier),
            }),
        }),
    ],
    { additionalProperties: false },
);
const upload = Type.Object(
    {
        name: Type.String({ minLength: 1 }),
        mediaType: Type.String(),
        size: Type.Integer({ minimum: 0, maximum: 500 * 1024 * 1024 }),
        file: Type.Unknown(),
        uploaded: Type.Optional(
            Type.Object({ at: Type.Number(), block: fileBlock }, { additionalProperties: false }),
        ),
    },
    { additionalProperties: false },
);
const common = {
    id: identifier,
    agentId: identifier,
    createdAt: Type.Number(),
    pending: Type.Optional(Type.Boolean()),
    failed: Type.Optional(Type.Boolean()),
    delay: Type.Optional(Type.Number({ minimum: 0, maximum: 30_000 })),
    retryAt: Type.Optional(Type.Number()),
};
// Never replay tool requests, arbitrary API paths or mismatched message IDs from disk.
const outgoingSchema = Type.Union([
    Type.Object(
        {
            ...common,
            kind: Type.Literal("task"),
            name: Type.Optional(Type.String()),
            draft: Type.Optional(Type.Boolean()),
            content: Type.Optional(
                Type.Object({
                    kind: Type.String({ minLength: 1 }),
                    format: Type.Number(),
                    private: Type.Boolean(),
                }),
            ),
            mode: Type.Optional(Type.Object({})),
        },
        { additionalProperties: false },
    ),
    Type.Object(
        {
            ...common,
            kind: Type.Literal("message"),
            uploads: Type.Optional(Type.Array(upload, { maxItems: 32 })),
            // Only shown, and read again where it is: what the send forwards.
            forwarded: Type.Optional(
                Type.Object({
                    metadata: Type.Object({ text: Type.String(), blocks: Type.Integer() }),
                    content: Type.Array(Type.Object({ type: Type.Literal("file") })),
                }),
            ),
            // Only shown: the message the send answers.
            replied: Type.Optional(
                Type.Object({ messageId: identifier, text: Type.String(), blocks: Type.Integer() }),
            ),
            sticker: Type.Optional(stickerBlock),
            request: Type.Object(
                {
                    id: identifier,
                    text: Type.Optional(Type.String()),
                    forward: Type.Optional(
                        Type.Union([
                            Type.Object(
                                { channelId: identifier, messageId: identifier },
                                { additionalProperties: false },
                            ),
                            Type.Object(
                                { agentId: identifier, messageId: identifier },
                                { additionalProperties: false },
                            ),
                        ]),
                    ),
                    replyToId: Type.Optional(identifier),
                    mode,
                    delivery: Type.Literal("steer"),
                    deviceId: Type.Optional(Type.String()),
                    content: Type.Optional(
                        Type.Array(
                            Type.Union([
                                Type.Object(
                                    {
                                        type: Type.Literal("image"),
                                        mimeType: Type.String(),
                                        data: Type.String(),
                                    },
                                    { additionalProperties: false },
                                ),
                                fileBlock,
                                Type.Object(
                                    { type: Type.Literal("sticker"), stickerId: identifier },
                                    { additionalProperties: false },
                                ),
                            ]),
                        ),
                    ),
                },
                { additionalProperties: false },
            ),
        },
        { additionalProperties: false },
    ),
]);

export function desktopCloudOutgoingRead(value: unknown): CloudOutgoing | undefined {
    if (!Value.Check(outgoingSchema, value)) return undefined;
    if (value.kind === "message") {
        if (value.request.id !== value.id) return undefined;
        // Only a sticker goes without words, and then alone.
        const sticker = value.request.content?.some((block) => block.type === "sticker") === true;
        if (sticker !== (value.request.text === undefined)) return undefined;
        if (sticker && (value.request.content!.length > 1 || value.request.forward !== undefined))
            return undefined;
        if (
            value.uploads?.some(
                (upload) => !(upload.file instanceof Blob) || upload.file.size !== upload.size,
            )
        )
            return undefined;
        if ((value.uploads?.length ?? 0) + (value.request.content?.length ?? 0) > 32)
            return undefined;
    }
    return value as CloudOutgoing;
}

export function desktopCloudJournalErase(connection: string): void {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(databaseName(connection));
}

/** One ordered journal per installation and viewer. Neither the URL nor the access token is a key. */
export function desktopCloudJournal(connection: string, identity: CloudIdentity): CloudJournal {
    const name = databaseName(connection);
    const scope = JSON.stringify([identity.instanceId, identity.userId]);
    const key = JSON.stringify([name, scope]);
    const channel = new BroadcastChannel(key);
    let closed = false;
    // Held while this window has the journal open, so the others can tell
    // whether the window that wrote a message is still there to send it.
    const writer = crypto.randomUUID();
    const writerLock = (id: string) => JSON.stringify([key, "window", id]);
    let writerRelease: () => void = () => undefined;
    const writerHeld = new Promise<void>((held) => {
        void navigator.locks
            .request(writerLock(writer), () => {
                held();
                return new Promise<void>((release) => {
                    writerRelease = release;
                    if (closed) release();
                });
            })
            // Unheld, every window counts this one as gone and sends for it.
            .catch(() => held());
    });
    const open = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore("outgoing", { autoIncrement: true });
            store.createIndex("scope", "scope");
            // Drafts use a separate index and never enter the outgoing FIFO.
            store.createIndex("draftScope", "draftScope");
            store.createIndex("draft", ["draftScope", "edit.agentId"], { unique: true });
            store.createIndex("agent", ["scope", "item.agentId"]);
            store.createIndex("id", ["scope", "item.id"], { unique: true });
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const database = request.result;
            database.onversionchange = () => database.close();
            if (closed) database.close();
            resolve(database);
        };
    });
    const transaction = async <T>(
        mode: IDBTransactionMode,
        run: (store: IDBObjectStore, finish: (value: T) => void) => void,
    ): Promise<T> => {
        const database = await open;
        if (closed) throw new Error("This Cloud session ended.");
        return new Promise<T>((resolve, reject) => {
            const tx = database.transaction("outgoing", mode, { durability: "strict" });
            let result: T;
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(tx.error);
            run(tx.objectStore("outgoing"), (value) => {
                result = value;
            });
        });
    };
    const announce = (agentId: string) => {
        if (!closed) channel.postMessage(agentId);
    };
    const replace = async (id: string, item?: CloudOutgoing): Promise<boolean> => {
        if (item && !desktopCloudOutgoingRead(item))
            throw new Error("This attachment cannot be saved.");
        const agentId = await transaction<string | undefined>("readwrite", (store, finish) => {
            const request = store.index("id").openCursor([scope, id]);
            request.onsuccess = () => {
                const cursor = request.result;
                if (!cursor) return finish(undefined);
                const existing = desktopCloudOutgoingRead(cursor.value.item);
                if (!existing) return finish(undefined);
                if (item) cursor.update({ ...cursor.value, scope, item });
                else cursor.delete();
                finish(existing.agentId);
            };
        });
        if (agentId) announce(agentId);
        return agentId !== undefined;
    };
    const draftChange = (agentId: string, updatedAt: number, edit?: CloudDirtyDraft) =>
        transaction<void>("readwrite", (store, finish) => {
            const request = store.index("draft").openCursor([scope, agentId]);
            request.onsuccess = () => {
                const cursor = request.result;
                if (cursor && cursor.value.edit.updatedAt > updatedAt) return finish();
                if (edit) {
                    const record = { draftScope: scope, edit };
                    if (cursor) cursor.update(record);
                    else store.add(record);
                } else cursor?.delete();
                finish();
            };
        });
    return {
        drafts: {
            read: () =>
                transaction("readonly", (store, finish) => {
                    const request = store.index("draftScope").getAll(scope);
                    request.onsuccess = () => {
                        const edits: CloudDirtyDraft[] = [];
                        for (const row of request.result) {
                            const edit: unknown = row.edit;
                            if (
                                Value.Check(draftSchema, edit) &&
                                edit.updatedAt === edit.draft.updatedAt
                            )
                                edits.push(edit as CloudDirtyDraft);
                        }
                        finish(edits);
                    };
                }),
            write: (edit) => draftChange(edit.agentId, edit.updatedAt, edit),
            clear: (agentId, updatedAt) => draftChange(agentId, updatedAt),
        },
        read: (agentId) =>
            transaction("readonly", (store, finish) => {
                const request =
                    agentId === undefined
                        ? store.index("scope").getAll(scope)
                        : store.index("agent").getAll([scope, agentId]);
                request.onsuccess = () => {
                    const entries: CloudOutgoing[] = [];
                    for (const row of request.result) {
                        const item = desktopCloudOutgoingRead(row.item);
                        if (item) entries.push(item);
                    }
                    finish(entries);
                };
            }),
        async append(item, first) {
            if (!desktopCloudOutgoingRead(item) || (first && !desktopCloudOutgoingRead(first)))
                throw new Error("This message cannot be queued.");
            await writerHeld;
            await transaction<void>("readwrite", (store, finish) => {
                // Beside the item, whose own fields an earlier renderer checks strictly.
                store.add({ scope, item, writer });
                if (first) store.add({ scope, item: first, writer });
                finish();
            });
            announce(item.agentId);
        },
        update: (item) => replace(item.id, item),
        remove: (id) => replace(id),
        exclusive: (agentId, signal, work) =>
            navigator.locks.request(JSON.stringify([key, agentId]), { signal }, work),
        async writtenElsewhere(id) {
            const by = await transaction<unknown>("readonly", (store, finish) => {
                const request = store.index("id").get([scope, id]);
                request.onsuccess = () => finish(request.result?.writer);
            });
            if (typeof by !== "string" || by === writer) return false;
            const { held } = await navigator.locks.query();
            return held?.some((lock) => lock.name === writerLock(by)) === true;
        },
        subscribe(changed) {
            channel.onmessage = ({ data }) => {
                if (typeof data === "string") changed(data);
            };
            return () => {
                closed = true;
                writerRelease();
                channel.close();
                void open.then(
                    (database) => database.close(),
                    () => undefined,
                );
            };
        },
    };
}
