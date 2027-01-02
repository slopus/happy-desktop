import { expect, it, vi } from "vitest";
import {
    happyAgentSidebarFolderTintStoreCreate,
    type HappyAgentSidebarFolderTintDocument,
} from "./happyAgentSidebarFolderTintStore.js";

it("keeps a folder's tint for the next window, and forgets one taken back to neutral", () => {
    let kept: HappyAgentSidebarFolderTintDocument | undefined;
    const persistence = {
        read: () => kept,
        write: (document: HappyAgentSidebarFolderTintDocument) => {
            kept = document;
        },
    };
    const store = happyAgentSidebarFolderTintStoreCreate(persistence);
    const heard = vi.fn();
    store.subscribe(heard);
    store.folderTintUpdate("f1", "teal");
    store.folderTintUpdate("f2", "red");
    store.folderTintUpdate("f1", "teal");
    expect(heard).toHaveBeenCalledTimes(2);

    const next = happyAgentSidebarFolderTintStoreCreate(persistence);
    expect([...next.get().tints]).toEqual([
        ["f1", "teal"],
        ["f2", "red"],
    ]);
    next.folderTintUpdate("f1", undefined);
    expect(kept).toEqual({ tints: { f2: "red" } });
});

it("reads only tints it knows, and works without storage", () => {
    const read = (value: unknown) =>
        happyAgentSidebarFolderTintStoreCreate({
            read: () => value as HappyAgentSidebarFolderTintDocument,
            write: () => {
                throw new Error("full");
            },
        });
    const store = read({ tints: { f1: "blue", f2: "#ff0000", f3: 4, "": "red" } });
    expect([...store.get().tints]).toEqual([["f1", "blue"]]);
    store.folderTintUpdate("f2", "green");
    expect(store.get().tints.get("f2")).toBe("green");
    for (const value of [undefined, null, "x", { tints: null }, []])
        expect(read(value).get().tints.size).toBe(0);
});
