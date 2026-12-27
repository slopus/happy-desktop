import * as Y from "yjs";

/** Whether `clock` of `client` is among what an update deletes. */
function deleted(
    ds: ReturnType<typeof Y.decodeUpdate>["ds"],
    client: number,
    clock: number,
): boolean {
    return (ds.clients.get(client) ?? []).some(
        (range) => clock >= range.clock && clock < range.clock + range.len,
    );
}

type Place = Y.ID | null;

function placeSame(left: Place, right: Place): boolean {
    return left === null || right === null
        ? left === right
        : left.client === right.client && left.clock === right.clock;
}

/**
 * Whether `item` was typed on from `last`. Typing goes after what was typed
 * before it, but a letter equal to the one the caret stands before is recorded
 * after that one, and the next letter then before it: neither moved anywhere.
 */
function typedOn(last: Y.Item, item: Y.Item): boolean {
    return (
        placeSame(item.origin, last.lastId) ||
        (item.origin !== null && placeSame(item.origin, last.rightOrigin)) ||
        (placeSame(item.origin, last.origin) && placeSame(item.rightOrigin, last.id))
    );
}

/**
 * The words the reader wrote in changes to a document that the server refused,
 * and nothing anyone else wrote: only what these changes add is read, less what
 * they take away again. A new block, or writing in another place, starts a
 * line. Empty when they add no words.
 */
export function taskDocumentUnsavedText(updates: readonly Uint8Array[]): string {
    if (updates.length === 0) return "";
    const { structs, ds } = Y.decodeUpdate(Y.mergeUpdates([...updates]));
    let text = "";
    let last: Y.Item | undefined;
    const breakLine = (): void => {
        if (text !== "" && !text.endsWith("\n")) text += "\n";
    };
    for (const struct of structs) {
        if (!(struct instanceof Y.Item)) continue;
        if (!(struct.content instanceof Y.ContentString)) {
            if (struct.content instanceof Y.ContentType) breakLine();
            continue;
        }
        if (last === undefined || !typedOn(last, struct)) breakLine();
        last = struct;
        const { client, clock } = struct.id;
        // A string's clock counts UTF-16 units, which is how it is indexed here.
        const written = struct.content.str;
        for (let index = 0; index < written.length; index += 1)
            if (!deleted(ds, client, clock + index)) text += written[index];
    }
    return text.trim();
}
