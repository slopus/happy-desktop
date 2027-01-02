import { expect, it } from "vitest";
import "./theme.css";
import "./styles/icon.css";
import "./styles/turn-summary.css";
import { TurnDuration } from "./TurnSummary";
import { createRenderer } from "./testing";

it("says how long the turn took without saying how it ended", async () => {
    const view = createRenderer().render(() => <TurnDuration durationMs={81_000} />, {
        width: 320,
        height: 80,
        padding: 16,
    });
    await view.ready();

    expect(view.$('[data-happy-desktop-ui="turn-duration"]').element.textContent).toBe(
        "Worked for\u00a01m\u00a021s",
    );
});
