import { type ReactElement } from "react";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles/happy-agent-chat.css";
import "./styles/icon.css";
import "./styles/menu.css";
import { ComposerRufloControl } from "./ComposerRufloControl";
import { createRenderer } from "./testing";

function render(element: () => ReactElement) {
    return createRenderer().render(element, { width: 420, height: 260, padding: 20 });
}

const ui = (name: string) => `[data-happy-desktop-ui="${name}"]`;

for (const reason of ["turned off in Settings", "not available on this computer"]) {
    it(`stays off and says On is ${reason}`, async () => {
        const view = render(() => (
            <div
                className="happy-theme-dark"
                style={{ display: "flex", alignItems: "flex-end", height: 220 }}
            >
                <ComposerRufloControl onUnavailable={reason} />
            </div>
        ));
        await view.ready();
        const trigger = view.$(ui("happy-agent-control-trigger"));
        const value = view.$(ui("happy-agent-control-value"));
        expect(value.element.textContent).toBe("Ruflo · Off");
        await userEvent.click(trigger.element);
        expect(view.$(ui("menu-header")).element.textContent).toBe("Ruflo for this conversation");
        const items = Array.from(
            view.container.querySelectorAll<HTMLButtonElement>(ui("menu-item")),
        );
        expect(items.map((item) => item.querySelector(ui("menu-item-label"))?.textContent)).toEqual(
            ["Off", "On"],
        );
        expect(items[0]!.getAttribute("aria-checked")).toBe("true");
        expect(items[1]!.disabled).toBe(true);
        expect(items[1]!.querySelector(ui("menu-item-detail"))?.textContent).toBe(reason);
        expect(view.$(ui("menu-note")).element.textContent).toBe(
            "Ruflo is an optional orchestration engine, not a model. It never changes model, effort, speed, or account.",
        );
        // On cannot be picked: the switch stays off.
        await userEvent.click(items[1]!, { force: true });
        expect(value.element.textContent).toBe("Ruflo · Off");
    }, 60000);
}
