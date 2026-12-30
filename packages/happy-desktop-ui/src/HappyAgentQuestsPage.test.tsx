import { expect, it, vi } from "vitest";
import "./styles.css";
import {
    HappyAgentQuestsPage,
    type HappyAgentQuestsPageProps,
} from "./pages/quests/HappyAgentQuestsPage";
import { createRenderer } from "./testing";

const OWNER = { userId: "user-maya", name: "Maya Okafor" };

async function page(props: Partial<HappyAgentQuestsPageProps>) {
    const view = createRenderer();
    view.render(
        () => (
            <HappyAgentQuestsPage
                empty="none"
                onQuestOpen={() => undefined}
                onRetry={() => undefined}
                quests={[]}
                {...props}
            />
        ),
        { width: 640, height: 400 },
    );
    await view.ready();
    return view.$('[data-happy-desktop-ui="happy-quests"]').element as HTMLElement;
}

it("draws each quest as one row of one height, its owner known or not, and opens it", async () => {
    const onQuestOpen = vi.fn();
    const root = await page({
        onQuestOpen,
        quests: [
            {
                id: "a",
                taskId: "t1",
                name: "Website relaunch",
                imageTile: { emoji: "🚀" },
                owner: OWNER,
            },
            { id: "b", name: "A very long name ".repeat(12).trim() },
        ],
    });
    const rows = [...root.querySelectorAll<HTMLElement>("[data-quest-id]")];
    expect(rows.map((row) => row.dataset.questId)).toEqual(["a", "b"]);
    expect(rows[0]!.textContent).toContain("Maya Okafor");
    expect(rows.map((row) => row.getBoundingClientRect().height)).toEqual([52, 52]);
    const name = rows[1]!.querySelector<HTMLElement>(".happy-files__vault-name")!;
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    expect(rows[1]!.getBoundingClientRect().right).toBeLessThanOrEqual(
        root.getBoundingClientRect().right,
    );
    // One from a server whose quests have no chat is listed and opens nothing.
    rows[1]!.click();
    expect(onQuestOpen).not.toHaveBeenCalled();
    rows[0]!.click();
    expect(onQuestOpen).toHaveBeenCalledExactlyOnceWith("a");
});

it("says what an empty list stands for, and offers a retry only after a failed read", async () => {
    const onRetry = vi.fn();
    const loading = await page({ empty: "loading" });
    expect(loading.textContent).not.toContain("No quests yet");
    const none = await page({});
    expect(none.textContent).toContain("No quests yet");
    expect(none.querySelector("button")).toBeNull();
    const off = await page({ empty: "off" });
    expect(off.textContent).toContain("Quests are off on this server.");
    const failed = await page({ error: "This computer is offline.", onRetry });
    expect(failed.textContent).toContain("This computer is offline.");
    failed.querySelector<HTMLButtonElement>("button")!.click();
    const stale = await page({
        error: "This computer is offline.",
        onRetry,
        quests: [{ id: "a", name: "Website relaunch" }],
    });
    expect(stale.querySelectorAll("[data-quest-id]")).toHaveLength(1);
    stale.querySelector<HTMLButtonElement>('[role="status"] button')!.click();
    expect(onRetry).toHaveBeenCalledTimes(2);
});
