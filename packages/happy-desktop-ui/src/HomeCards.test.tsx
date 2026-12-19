import "./styles.css";
import { expect, it, vi } from "vitest";
import { HappyAgentCreateTaskPage } from "./HappyAgentCreateTaskPage";
import { HomeCards, type HomeCardItem } from "./HomeCards";
import { createRenderer } from "./testing";

const CARDS: readonly HomeCardItem[] = [
    {
        id: "audit-deps",
        title: "Audit a dependency before you add it",
        text: "Check one package for maintenance, licences and known vulnerabilities, and say whether it is safe to adopt.",
        icon: { kind: "emoji", emoji: "🔍" },
        actionLabel: "Audit the dependency",
    },
    {
        id: "weekly",
        title: "Write this week's update",
        text: "Gather what shipped.",
        actionLabel: "Draft the update",
    },
    {
        id: "notes",
        title: "Write release notes",
        text: "Group the changes.",
        icon: { kind: "emoji", emoji: "📝" },
        actionLabel: "Write release notes",
    },
];

const box = (element: Element) => element.getBoundingClientRect();

it("draws nothing without cards", { timeout: 90000 }, async () => {
    const view = createRenderer();
    view.render(() => <HomeCards cards={[]} onAction={() => undefined} />, {
        width: 640,
        height: 120,
    });
    await view.ready();
    expect(view.container.querySelector('[data-happy-desktop-ui="home-cards"]')).toBeNull();
});

it(
    "closed, draws one card with its content 12px inside every edge and two peeking under it",
    { timeout: 90000 },
    async () => {
        const view = createRenderer();
        view.render(() => <HomeCards cards={CARDS} onAction={() => undefined} />, {
            width: 640,
            height: 120,
        });
        await view.ready();
        const stack = view.$('[data-happy-desktop-ui="home-cards-stack"]').element;
        const front = view.$('[data-happy-desktop-ui="home-card-front"]').element;
        const icon = front.querySelector('[data-happy-desktop-ui="home-card-icon"]')!;
        const peeks = view.container.querySelectorAll('[data-happy-desktop-ui="home-cards-peek"]');
        expect(peeks).toHaveLength(2);
        expect(box(front).height).toBe(64);
        expect(box(stack).height).toBe(64 + 12);
        expect(box(icon).left - box(front).left).toBe(12);
        expect(box(icon).top - box(front).top).toBe(12);
        expect(box(front).bottom - box(icon).bottom).toBe(12);
        // Each card behind is 12px narrower on both sides and 6px lower.
        expect(box(peeks[0]!).left - box(front).left).toBe(12);
        expect(box(front).right - box(peeks[0]!).right).toBe(12);
        expect(box(peeks[0]!).top - box(front).top).toBe(6);
        expect(box(peeks[1]!).left - box(front).left).toBe(24);
        expect(box(peeks[1]!).top - box(front).top).toBe(12);
        // Only the first card's action-less summary is drawn while closed.
        expect(view.container.querySelectorAll("button")).toHaveLength(1);
        expect(getComputedStyle(front).borderTopLeftRadius).toBe("24px");
    },
);

it(
    "opens into every card with its action, starts a card's chat, and closes back",
    { timeout: 90000 },
    async () => {
        const started: string[] = [];
        const view = createRenderer();
        view.render(
            () => (
                <div style={{ display: "flex", flexDirection: "column", height: "560px" }}>
                    <HomeCards cards={CARDS} onAction={(id) => started.push(id)} />
                </div>
            ),
            { width: 640, height: 560 },
        );
        await view.ready();
        (view.$('[data-happy-desktop-ui="home-cards-stack"]').element as HTMLButtonElement).click();
        await vi.waitFor(() =>
            expect(
                view.container.querySelectorAll('[data-happy-desktop-ui="home-card"]'),
            ).toHaveLength(3),
        );
        const actions = [...view.container.querySelectorAll("li button")] as HTMLButtonElement[];
        expect(actions.map((button) => button.textContent)).toEqual([
            "Audit the dependency",
            "Draft the update",
            "Write release notes",
        ]);
        actions[1]!.click();
        expect(started).toEqual(["weekly"]);
        const card = view.container.querySelector('[data-happy-desktop-ui="home-card"]')!;
        const icon = card.querySelector('[data-happy-desktop-ui="home-card-icon"]')!;
        expect(box(icon).left - box(card).left).toBe(16);
        expect(box(icon).top - box(card).top).toBe(16);
        expect(box(card).right - box(actions[0]!).right).toBe(16);
        expect(box(card).bottom - box(actions[0]!).bottom).toBe(16);
        (
            view.container.querySelector('[aria-label="Close suggestions"]') as HTMLButtonElement
        ).click();
        await vi.waitFor(() =>
            expect(
                view.container.querySelector('[data-happy-desktop-ui="home-cards-stack"]'),
            ).not.toBeNull(),
        );
    },
);

it("holds every action while the server is away", { timeout: 90000 }, async () => {
    const started: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <HomeCards
                cards={CARDS}
                defaultExpanded
                disabledReason="The server is away."
                onAction={(id) => started.push(id)}
            />
        ),
        { width: 640, height: 640 },
    );
    await view.ready();
    const actions = [...view.container.querySelectorAll("li button")] as HTMLButtonElement[];
    expect(actions.every((button) => button.disabled)).toBe(true);
    actions[0]!.click();
    expect(started).toEqual([]);
});

it(
    "keeps a new thread's header where it stands whether the server's cards have arrived",
    { timeout: 90000 },
    async () => {
        const view = createRenderer();
        const page = (id: string, cards: readonly HomeCardItem[]) => (
            <div
                data-testid={id}
                style={{ display: "flex", flex: "1 1 0", flexDirection: "column", height: "640px" }}
            >
                <HappyAgentCreateTaskPage homeCards={{ cards, onAction: () => undefined }} />
            </div>
        );
        view.render(
            () => (
                <div style={{ display: "flex" }}>
                    {page("none", [])}
                    {page("cards", CARDS)}
                </div>
            ),
            { width: 1600, height: 640 },
        );
        await view.ready();
        const title = (id: string) =>
            box(
                view.$(
                    `[data-testid="${id}"] [data-happy-desktop-ui="happy-agent-create-task-title"]`,
                ).element,
            ).top;
        expect(title("cards")).toBe(title("none"));
    },
);

it(
    "opened on a new thread, takes the page from its top padding to its bottom",
    { timeout: 90000 },
    async () => {
        const view = createRenderer();
        view.render(
            () => (
                <div
                    data-testid="page"
                    style={{ display: "flex", flexDirection: "column", height: "640px" }}
                >
                    <HappyAgentCreateTaskPage
                        homeCards={{ cards: CARDS, onAction: () => undefined }}
                    />
                </div>
            ),
            { width: 1000, height: 640 },
        );
        await view.ready();
        (view.$('[data-happy-desktop-ui="home-cards-stack"]').element as HTMLButtonElement).click();
        const page = box(view.$('[data-testid="page"]').element);
        const cards = () => box(view.$('[data-happy-desktop-ui="home-cards"]').element);
        // One glide, then the cards start at the page's 32px top padding.
        await vi.waitFor(() => expect(cards().top - page.top).toBe(32), { timeout: 2000 });
        expect(page.bottom - cards().bottom).toBe(32);
        const header = view.$('[data-happy-desktop-ui="happy-agent-create-task-header"]').element;
        expect(box(header).height).toBe(0);
        expect(getComputedStyle(header).opacity).toBe("0");
        await vi.waitFor(() => expect(getComputedStyle(header).visibility).toBe("hidden"));
    },
);

it(
    "paints a picture's ThumbHash, transparency kept, under it until it loads",
    { timeout: 90000 },
    async () => {
        const view = createRenderer();
        view.render(
            () => (
                <HomeCards
                    cards={[
                        {
                            ...CARDS[1]!,
                            icon: {
                                kind: "image",
                                url: "data:,",
                                thumbhash: "JReFDQQ5KOd4d3J/51CAhYAIB1d3iIB3WA==",
                            },
                        },
                    ]}
                    onAction={() => undefined}
                />
            ),
            { width: 640, height: 120 },
        );
        await view.ready();
        const icon = view.$('[data-happy-desktop-ui="home-card-icon"]').element as HTMLElement;
        expect(icon.dataset.kind).toBe("image");
        expect(icon.style.backgroundImage).toMatch(/^url\("data:image\/png;base64,/u);
        expect(icon.querySelector("img")?.getAttribute("src")).toBe("data:,");
        // The ThumbHash keeps alpha: the decoded placeholder has transparent corners.
        const placeholder = new Image();
        placeholder.src = icon.style.backgroundImage.slice(5, -2);
        await placeholder.decode();
        const canvas = document.createElement("canvas");
        canvas.width = placeholder.width;
        canvas.height = placeholder.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(placeholder, 0, 0);
        expect(context.getImageData(0, 0, 1, 1).data[3]).toBeLessThan(64);
        const center = context.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
        expect(center[3]).toBeGreaterThan(192);
        expect(getComputedStyle(icon.querySelector("img")!).visibility).toBe("hidden");
    },
);

it("shows the picture once it loads, and lets its placeholder go", { timeout: 90000 }, async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    canvas.getContext("2d")!.fillRect(0, 0, 8, 8);
    const url = canvas.toDataURL("image/png");
    const view = createRenderer();
    view.render(
        () => (
            <HomeCards
                cards={[
                    {
                        ...CARDS[1]!,
                        icon: {
                            kind: "image",
                            url,
                            thumbhash: "JReFDQQ5KOd4d3J/51CAhYAIB1d3iIB3WA==",
                        },
                    },
                ]}
                onAction={() => undefined}
            />
        ),
        { width: 640, height: 120 },
    );
    await view.ready();
    const icon = view.$('[data-happy-desktop-ui="home-card-icon"]').element as HTMLElement;
    await vi.waitFor(() => expect(icon.dataset.loaded).toBe(""));
    expect(icon.style.backgroundImage).toBe("");
    expect(getComputedStyle(icon.querySelector("img")!).visibility).toBe("visible");
});
