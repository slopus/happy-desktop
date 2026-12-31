import { expect, it } from "vitest";
import "./styles.css";
import { FileChangeDiff } from "./FileChangeDiff";
import { createRenderer } from "./testing";

it("scrolls a change taller than its pane", async () => {
    const lines = Array.from({ length: 200 }, (_, index) => ({
        kind: "add" as const,
        text: `Line ${String(index + 1)} of a long document.`,
    }));
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <FileChangeDiff
                    file={{
                        path: "notes.md",
                        kind: "update",
                        hunks: [{ oldStart: 1, newStart: 1, lines }],
                    }}
                />
            </div>
        ),
        { width: 480, height: 400 },
    );
    await view.ready();
    const viewport = view.container.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="file-change-diff"] > [data-scrollbar-viewport]',
    )!;
    expect(viewport.clientHeight).toBeLessThanOrEqual(400);
    expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
    viewport.scrollTop = viewport.scrollHeight;
    expect(viewport.scrollTop).toBeGreaterThan(0);
    view.destroy();
});
