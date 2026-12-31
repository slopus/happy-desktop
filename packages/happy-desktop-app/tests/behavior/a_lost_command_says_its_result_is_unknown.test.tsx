import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { HappyAgentActivityPanel } from "happy-desktop-ui";
import type { HappyAgentBackgroundProcess } from "happy-desktop-state";

/* Activity's row for a background command whose computer lost its connection:
 * neither a success nor a failure, and only for as long as that is so. */

const EXITED = { id: 1, command: "pnpm build", cwd: "/repo", status: "exited" } as const;
const DETAIL =
    "The connection to the computer was interrupted. The command may or may not have finished.";

function panel(process: HappyAgentBackgroundProcess) {
    return (
        <HappyAgentActivityPanel
            backgroundProcesses={[process]}
            now={1_000}
            onBackgroundProcessStop={() => undefined}
            subagents={[]}
            tasks={[]}
        />
    );
}

/** What the row says, without its icon, which is a glyph of the icon font. */
function rowText(container: HTMLElement): string {
    const row = container.querySelector('[data-happy-desktop-ui="happy-agent-activity-process"]')!;
    const glyph = row.querySelector('[data-happy-desktop-ui="compact-activity-glyph"]')!;
    return row.textContent!.slice(glyph.textContent!.length);
}

afterEach(cleanup);

it("says the result is unknown, and follows the command back to running", () => {
    const view = render(panel({ ...EXITED, lost: true }));
    expect(rowText(view.container)).toBe(`Terminalpnpm buildResult unknown·/repo${DETAIL}`);
    expect(view.getByRole("group", { name: "Terminal pnpm build, Result unknown" })).toBeTruthy();

    view.rerender(panel({ ...EXITED, status: "running" }));
    expect(rowText(view.container)).toBe("Terminalpnpm buildrunning·/repoStop");
});

it("changes nothing for a command the server says nothing of", () => {
    const view = render(panel(EXITED));
    expect(rowText(view.container)).toBe("Terminalpnpm buildended·/repo");
    view.rerender(panel({ ...EXITED, exitCode: 2 }));
    expect(rowText(view.container)).toBe("Terminalpnpm buildexit 2·/repo");
});
