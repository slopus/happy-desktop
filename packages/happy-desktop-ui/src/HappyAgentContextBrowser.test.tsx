import { useSyncExternalStore } from "react";
import type {
    HappyAgentSessionId,
    HappyAgentTaskContextItem,
    HappyAgentTaskContextPlace,
    HappyAgentTaskContextSnapshot,
} from "happy-desktop-state";
import { beforeEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { HappyAgentContextBrowser } from "./HappyAgentContextBrowser";
import { createRenderer } from "./testing";

type Rows = HappyAgentTaskContextSnapshot["rows"];
type Row = Rows[number];
const ROW = 64;

const row = (path: string, kind: "file" | "folder" = "file"): Row => {
    const fields = {
        id: path,
        name: path.slice(path.lastIndexOf("/") + 1),
        updatedAt: 1,
        deletedAt: null,
    };
    const item: HappyAgentTaskContextItem =
        kind === "folder"
            ? { ...fields, kind, role: null }
            : { ...fields, kind, size: 2_048, mediaType: "text/plain" };
    return { kind: "item", id: path, item };
};

/** The store's side: one folder of rows each, and where the reader is. */
let folders: Map<string | null, Rows>;
let snapshot: HappyAgentTaskContextSnapshot;
let shown = true;
let opened: string[];
let places: Map<string, HappyAgentTaskContextPlace>;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
/** How long after a change the screen draws it; the app draws a task once a frame. */
let drawnAfter = 0;
const emit = () => {
    const tell = () => {
        for (const listener of listeners) listener();
    };
    if (drawnAfter === 0) tell();
    else setTimeout(tell, drawnAfter);
};
function update(change: Partial<HappyAgentTaskContextSnapshot>): void {
    snapshot = { ...snapshot, ...change };
    emit();
}
function folderOpen(folder: string | null): void {
    const { selection: _, ...kept } = snapshot;
    const names = folder?.slice("/context/".length).split("/") ?? [];
    snapshot = {
        ...kept,
        folder,
        crumbs: [
            { id: null, name: "" },
            ...names.map((name, index) => ({
                id: `/context/${names.slice(0, index + 1).join("/")}`,
                name,
            })),
        ],
        rows: folders.get(folder) ?? [],
        placeKey: folder ?? "/context",
    };
    emit();
}

let visible = { snapshot: undefined as unknown as HappyAgentTaskContextSnapshot, shown };
const read = () =>
    visible.snapshot === snapshot && visible.shown === shown
        ? visible
        : (visible = { snapshot, shown });

function Harness(props: { width: number }) {
    const state = useSyncExternalStore(subscribe, read);
    return (
        <div style={{ display: "flex", flexDirection: "column", width: props.width, height: 480 }}>
            {state.shown ? (
                <HappyAgentContextBrowser
                    context={state.snapshot}
                    now={1}
                    onFileOpen={(path) => opened.push(path)}
                    onFolderOpen={folderOpen}
                    onSelect={(path) => {
                        const { selection: _, ...kept } = snapshot;
                        snapshot = path === undefined ? kept : { ...kept, selection: { path } };
                        emit();
                    }}
                    placeRead={(context) => places.get(context.placeKey)}
                    placeWrite={(context, place) => {
                        if (place === undefined) places.delete(context.placeKey);
                        else places.set(context.placeKey, place);
                    }}
                    zone={{ locale: "en-US", timeZone: "UTC" }}
                />
            ) : null}
        </div>
    );
}

beforeEach(() => {
    const many = Array.from({ length: 400 }, (_, index) =>
        row(`/context/logs/run-${String(index).padStart(3, "0")}.txt`),
    );
    folders = new Map<string | null, Rows>([
        [
            null,
            [
                row("/context/logs", "folder"),
                row("/context/wallets", "folder"),
                row("/context/a-very-long-name-that-no-side-pane-is-wide-enough-to-show.md"),
                row("/context/brief.md"),
            ],
        ],
        ["/context/logs", many],
        ["/context/wallets", []],
    ]);
    shown = true;
    drawnAfter = 0;
    opened = [];
    places = new Map();
    snapshot = {
        agentId: "agent" as HappyAgentSessionId,
        folder: null,
        crumbs: [],
        status: "ready",
        rows: [],
        placeKey: "",
    };
    folderOpen(null);
});

/** Two frames: one for the scroll event the browser sends late, one for what it draws. */
const settle = async () => {
    for (let turn = 0; turn < 3; turn += 1)
        await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function open(width = 340) {
    const view = createRenderer();
    view.render(() => <Harness width={width} />, { width: width + 40, height: 520, padding: 16 });
    await view.ready();
    return {
        list: () => view.container.querySelector<HTMLElement>('[role="listbox"]')!,
        at: (path: string) =>
            view.container.querySelector<HTMLElement>(`[data-vault-entry="${path}"]`),
        drawn: () => [...view.container.querySelectorAll<HTMLElement>('[role="option"]')],
        crumb: (name: string) =>
            [...view.container.querySelectorAll<HTMLElement>("button")].find(
                (button) => button.textContent === name,
            ),
    };
}

it("goes into a folder and out by its path, and opens a file", async () => {
    const view = await open();
    expect(view.drawn()).toHaveLength(4);
    expect(view.crumb("Context")).toBeUndefined();

    await userEvent.click(view.at("/context/logs")!);
    await settle();
    expect(snapshot.folder).toBe("/context/logs");
    expect(view.list().getAttribute("aria-label")).toBe("logs");
    expect(view.at("/context/logs/run-000.txt")).not.toBeNull();

    await userEvent.click(view.at("/context/logs/run-001.txt")!);
    expect(opened).toEqual(["/context/logs/run-001.txt"]);
    expect(view.at("/context/logs/run-001.txt")!.getAttribute("aria-selected")).toBe("true");

    await userEvent.click(view.crumb("Context")!);
    await settle();
    expect(snapshot.folder).toBeNull();
    expect(view.drawn()).toHaveLength(4);
});

it("is one tab stop the arrow keys and Enter walk, and nothing in it deletes or is carried", async () => {
    const view = await open();
    const list = view.list();
    list.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const wallets = view.at("/context/wallets")!;
    expect(list.getAttribute("aria-activedescendant")).toBe(wallets.id);
    expect(wallets.getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{Delete}{Meta>}{Backspace}{/Meta}");
    expect(view.drawn()).toHaveLength(4);
    expect(view.drawn().every((option) => !option.draggable)).toBe(true);
    await userEvent.keyboard("{End}{Enter}");
    expect(opened).toEqual(["/context/brief.md"]);
    await userEvent.keyboard("{Home}{Enter}");
    await settle();
    // The very list goes on into the folder, so the keys do too.
    expect(view.list()).toBe(list);
    expect(document.activeElement).toBe(list);
    expect(list.hasAttribute("aria-activedescendant")).toBe(false);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(opened).toEqual(["/context/brief.md", "/context/logs/run-000.txt"]);
});

it("goes on from a pick the screen has not drawn yet", async () => {
    const view = await open();
    const list = view.list();
    list.focus();
    drawnAfter = 60;
    const press = (key: string) =>
        list.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    for (const key of ["Home", "ArrowDown", "ArrowDown", "ArrowDown", "Enter"]) press(key);
    expect(opened).toEqual(["/context/brief.md"]);
    await new Promise((resolve) => setTimeout(resolve, 150));
    for (const key of ["Home", "Enter"]) press(key);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(snapshot.folder).toBe("/context/logs");
    // Out again, nothing is picked, so Enter opens nothing.
    folderOpen(null);
    await new Promise((resolve) => setTimeout(resolve, 150));
    press("Enter");
    expect(snapshot.folder).toBeNull();
    expect(opened).toHaveLength(1);
});

it("moves nothing on screen as files come and go above the reader among hundreds", async () => {
    const view = await open();
    folderOpen("/context/logs");
    await settle();
    const list = view.list();
    list.scrollTop = 200 * ROW + 20;
    await settle();
    expect(view.drawn().length).toBeLessThan(40);
    const node = view.at("/context/logs/run-202.txt")!;
    const top = node.getBoundingClientRect().top;

    const rows = snapshot.rows;
    update({ rows: [row("/context/logs/a.txt"), row("/context/logs/b.txt"), ...rows] });
    // Already so before the frame is painted.
    expect(view.at("/context/logs/run-202.txt")).toBe(node);
    expect(node.getBoundingClientRect().top).toBeCloseTo(top, 0);
    await settle();
    expect(view.at("/context/logs/run-202.txt")).toBe(node);
    expect(node.getBoundingClientRect().top).toBeCloseTo(top, 0);

    update({ rows: rows.slice(50) });
    await settle();
    expect(view.at("/context/logs/run-202.txt")!.getBoundingClientRect().top).toBeCloseTo(top, 0);

    // The notice that a read failed stands under the list.
    update({ stale: true });
    await settle();
    expect(view.at("/context/logs/run-202.txt")!.getBoundingClientRect().top).toBeCloseTo(top, 0);
});

it("comes back to the same place from another folder and another tab", async () => {
    const view = await open();
    folderOpen("/context/logs");
    await settle();
    view.list().scrollTop = 150 * ROW + 10;
    await settle();
    const top = view.at("/context/logs/run-152.txt")!.getBoundingClientRect().top;

    folderOpen(null);
    await settle();
    expect(view.list().scrollTop).toBe(0);
    folderOpen("/context/logs");
    await settle();
    expect(view.at("/context/logs/run-152.txt")!.getBoundingClientRect().top).toBeCloseTo(top, 0);

    shown = false;
    emit();
    await settle();
    expect(view.list()).toBeNull();
    shown = true;
    emit();
    await settle();
    expect(view.at("/context/logs/run-152.txt")!.getBoundingClientRect().top).toBeCloseTo(top, 0);
});

it("cuts a long name cleanly in the narrowest pane", async () => {
    const view = await open(250);
    const list = view.list();
    expect(list.scrollWidth).toBe(list.clientWidth);
    const right = list.getBoundingClientRect().right;
    for (const option of view.drawn()) {
        expect(option.getBoundingClientRect().height).toBe(ROW);
        for (const part of option.querySelectorAll("*"))
            expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(right);
    }
});
