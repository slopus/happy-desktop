import { expect, it, vi } from "vitest";
import "./styles.css";
import { WelcomeChoice } from "./WelcomeChoice";
import { createRenderer } from "./testing";

it("exposes real welcome content to the native startup check", async () => {
    const view = createRenderer();
    const local = vi.fn();
    const cloud = vi.fn();
    try {
        view.render(
            () => (
                <WelcomeChoice
                    appearance="light"
                    title="Welcome to Happy"
                    copy="Choose where to work."
                    local={{
                        title: "Local Happy",
                        subtitle: "On this computer",
                        actionLabel: "Setup Local Happy",
                        points: [{ id: "local", title: "Local", copy: "Your own computer." }],
                        onAction: local,
                    }}
                    cloud={{
                        title: "Happy Cloud",
                        subtitle: "With your team",
                        actionLabel: "Connect to Happy Cloud",
                        points: [{ id: "cloud", title: "Cloud", copy: "Your shared workspace." }],
                        onAction: cloud,
                    }}
                />
            ),
            { width: 1280, height: 792 },
        );
        await view.ready();
        // Keep the host's existing selector and visibility requirement intact.
        const welcome = view.container.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="welcome-screen"]',
        )!;
        expect(welcome).not.toBeNull();
        expect(welcome.getBoundingClientRect().width).toBeGreaterThan(0);
        expect(welcome.getBoundingClientRect().height).toBeGreaterThan(0);
        expect(getComputedStyle(welcome).visibility).toBe("visible");
        expect(welcome.querySelector("h1")?.textContent).toBe("Welcome to Happy");
        const buttons = [...welcome.querySelectorAll<HTMLButtonElement>("button")];
        const localButton = buttons.find((button) => button.textContent === "Setup Local Happy")!;
        const cloudButton = buttons.find(
            (button) => button.textContent === "Connect to Happy Cloud",
        )!;
        expect(localButton.checkVisibility()).toBe(true);
        expect(cloudButton.checkVisibility()).toBe(true);
        localButton.click();
        cloudButton.click();
        expect(local).toHaveBeenCalledOnce();
        expect(cloud).toHaveBeenCalledOnce();
    } finally {
        view.destroy();
    }
});
