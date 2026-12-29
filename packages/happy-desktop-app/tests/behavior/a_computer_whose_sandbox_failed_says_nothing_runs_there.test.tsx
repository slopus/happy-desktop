import { fireEvent, render, within } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { expect, it, vi } from "vitest";
import {
    happyAgentComputeStoreCreate,
    happyAgentPoliciesStoreNoop,
    type HappyAgentComputeStore,
    type HappyCloudRequest,
} from "happy-desktop-state";
import { AppComputeSettings } from "../../sources/views/AppComputeSettings";

// jsdom has no canvas, and a button that is busy draws a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

const FAILED =
    "The sandbox did not start on this computer. Nothing runs on it until the sandbox works. Restarting the computer tries it again.";

const request: HappyCloudRequest = async (method, path) => {
    if (path === "v0/permissions") return { granted: ["compute.use", "pools.manage"] };
    if (path === "v0/profile") return { profile: { userId: "reader" } };
    if (path === "v0/computers/approvals") return { approvals: [] };
    if (path === "v0/computers") {
        const boundary = (reason: string) => ({ available: false, reason });
        const computer = { status: "online", access: "shared", os: "windows", agents: [] };
        return {
            computers: [
                {
                    ...computer,
                    id: "c1",
                    name: "failed-pc",
                    boundary: boundary("The sandbox did not start on this computer."),
                    failed: FAILED,
                },
                {
                    ...computer,
                    id: "c2",
                    name: "old-pc",
                    boundary: boundary("Update Windows to turn on the sandbox."),
                    failed: null,
                },
            ],
        };
    }
    throw new Error(`Unexpected ${method} ${path}`);
};

function Screen(props: { readonly store: HappyAgentComputeStore }) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get);
    return (
        <AppComputeSettings
            policies={happyAgentPoliciesStoreNoop.get()}
            snapshot={snapshot}
            store={props.store}
        />
    );
}

it("says nothing runs on a computer whose sandbox failed, and why", async () => {
    const store = happyAgentComputeStoreCreate({ request });
    const view = render(<Screen store={store} />);
    const row = async (name: string) =>
        (await view.findByText(name)).closest(
            '[data-happy-desktop-ui="compute-machine"]',
        ) as HTMLElement;

    const failed = await row("failed-pc");
    expect(failed.textContent).toContain(FAILED);
    expect(failed.textContent).not.toContain("full-access");
    // One that never had a sandbox still runs commands with full access.
    expect((await row("old-pc")).textContent).toContain(
        "Only full-access commands run here. Update Windows to turn on the sandbox.",
    );

    fireEvent.click(within(failed).getByRole("button", { name: "Manage" }));
    const dialog = view.getByRole("dialog", { name: "failed-pc" });
    expect(within(dialog).getByText("Nothing runs on this computer")).toBeTruthy();
    expect(dialog.textContent).toContain(FAILED);
    expect(dialog.textContent).not.toContain("full access");
    view.unmount();
    store[Symbol.dispose]();
});
