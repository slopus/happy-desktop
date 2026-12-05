import "./styles.css";
import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { Sidebar, type SidebarItem } from "./Sidebar";
import { createRenderer } from "./testing";

/*
 * A section whose last rows leave — a task with its subtask taken off the
 * list, say — keeps its heading and its quiet empty row, and has no stems left
 * to draw. Nothing goes on aligning the stem that left with them, and the stem
 * is drawn again, aligned, when rows come back.
 */

const TREE: SidebarItem[] = [
    { icon: "doc", id: "task", kind: "project", label: "Launch review" },
    { depth: 1, id: "subtask", kind: "workspace", label: "Checklist" },
];

const frames = async () => {
    for (let index = 0; index < 3; index += 1)
        await new Promise((done) => requestAnimationFrame(() => done(undefined)));
};

it("stops aligning a stem once its tree's last rows have gone, and aligns it again when they return", async () => {
    let setRows: ((rows: SidebarItem[]) => void) | undefined;
    let setWidth: ((width: number) => void) | undefined;
    const Fixture = () => {
        const [rows, rowsSet] = useState(TREE);
        const [width, widthSet] = useState(300);
        setRows = rowsSet;
        setWidth = widthSet;
        return (
            <div style={{ display: "flex", flexDirection: "column", height: 400, width }}>
                <Sidebar
                    activeItemId=""
                    onItemSelect={() => {}}
                    sections={[
                        {
                            emptyAction: { label: "New" },
                            id: "tasks",
                            items: rows,
                            label: "Tasks",
                        },
                    ]}
                    style={{ width: "100%" }}
                />
            </div>
        );
    };
    const errors: string[] = [];
    const listen = (event: ErrorEvent) => errors.push(event.message);
    window.addEventListener("error", listen);
    try {
        const view = createRenderer().render(() => <Fixture />, { width: 360, height: 400 });
        await view.ready();
        const root = view.container;
        const stemHeight = () =>
            root
                .querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-tree-connector"]')
                ?.getBoundingClientRect().height ?? 0;
        expect(stemHeight()).toBeGreaterThan(0);

        flushSync(() => setRows!([]));
        await frames();
        // The tree changes size again with nothing in it to align.
        flushSync(() => setWidth!(280));
        await frames();
        expect(
            root.querySelectorAll('[data-happy-desktop-ui="sidebar-tree-connector"]').length,
        ).toBe(0);
        expect(errors).toEqual([]);

        flushSync(() => setRows!(TREE));
        await frames();
        expect(stemHeight()).toBeGreaterThan(0);
        expect(errors).toEqual([]);
    } finally {
        window.removeEventListener("error", listen);
    }
});
