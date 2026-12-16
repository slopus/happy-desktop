import { render, within } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { expect, it, vi } from "vitest";
import {
    happyAgentComputeStoreCreate,
    happyAgentPoliciesStoreNoop,
    happyAgentSandboxesStoreCreate,
    type HappyAgentComputeStore,
    type HappyAgentSandboxesStore,
    type HappyCloudRequest,
} from "happy-desktop-state";
import { AppComputeSettings } from "../../sources/views/AppComputeSettings";

// jsdom has no canvas, and a busy list draws a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

/*
 * Settings › Compute shows the Sandboxes group only where the server offers
 * Happy Sandboxes, through its `sandboxes` feature flag or the list's
 * `available`. Where it no longer does, the sandboxes left are listed with a
 * note and only Suspend and Stop; where none are left, there is no group.
 */

const NOW = 1_765_800_000_000;
const MINUTE = 60_000;

const tier = {
    id: "linux-m",
    name: "Linux M",
    os: "linux",
    arch: "x86_64",
    vcpus: 8,
    memoryMb: 16_384,
    diskGb: 64,
    idle: "suspend",
    pricePerMinuteMinor: 1,
    currency: "usd",
};

const running = {
    id: "sbx-builder",
    name: "builder",
    tier: "linux-m",
    state: "running",
    stateAt: NOW - 12 * MINUTE,
    canSuspend: true,
    idleAt: NOW + 48 * MINUTE,
    createdAt: NOW - 40 * MINUTE,
};

const suspended = {
    ...running,
    id: "sbx-scratch",
    name: "scratch",
    state: "suspended",
    idleAt: null,
    createdAt: NOW - 60 * MINUTE,
};

function serverCreate(options: {
    readonly flags?: readonly string[];
    readonly available?: boolean;
    readonly sandboxes: readonly unknown[];
}): HappyCloudRequest {
    return async (method, path) => {
        if (path === "v0/permissions") return { granted: ["compute.use", "pools.manage"] };
        if (path === "v0/profile") return { profile: { userId: "reader" } };
        if (path === "v0/computers")
            return {
                computers: [
                    { id: "c1", name: "build-01", status: "online", access: "shared", agents: [] },
                ],
            };
        if (path === "v0/computers/approvals") return { approvals: [] };
        if (path === "v0/config")
            return { config: options.flags ? { featureFlags: options.flags } : {} };
        if (path === "v0/sandboxes")
            return {
                sandboxes: options.sandboxes,
                idleMinutes: 60,
                ...(options.available === undefined ? {} : { available: options.available }),
            };
        if (path === "v0/sandboxes/tiers")
            return { tiers: options.available === false && !options.flags ? [] : [tier] };
        throw new Error(`Unexpected ${method} ${path}`);
    };
}

function Screen(props: {
    readonly compute: HappyAgentComputeStore;
    readonly sandboxes: HappyAgentSandboxesStore;
}) {
    const snapshot = useSyncExternalStore(props.compute.subscribe, props.compute.get);
    const sandboxes = useSyncExternalStore(props.sandboxes.subscribe, props.sandboxes.get);
    return (
        <AppComputeSettings
            policies={happyAgentPoliciesStoreNoop.get()}
            sandboxes={{ snapshot: sandboxes, store: props.sandboxes }}
            snapshot={snapshot}
            store={props.compute}
        />
    );
}

async function computeOpen(server: HappyCloudRequest) {
    const compute = happyAgentComputeStoreCreate({ request: server });
    const sandboxes = happyAgentSandboxesStoreCreate({ request: server, now: () => NOW });
    const view = render(<Screen compute={compute} sandboxes={sandboxes} />);
    await view.findByText("build-01");
    await vi.waitFor(() => expect(sandboxes.get().loading).toBe(false));
    return {
        view,
        close() {
            view.unmount();
            compute[Symbol.dispose]();
            sandboxes[Symbol.dispose]();
        },
    };
}

const row = (view: ReturnType<typeof render>, name: string) =>
    within(
        view.getByText(name).closest('[data-happy-desktop-ui="compute-sandbox"]') as HTMLElement,
    );

it("shows the whole group where the feature flag offers sandboxes", async () => {
    const { view, close } = await computeOpen(
        serverCreate({ flags: ["sandboxes"], available: false, sandboxes: [suspended] }),
    );
    expect(view.getByText("Sandboxes")).toBeTruthy();
    expect(view.getByText("Sandbox tiers and prices")).toBeTruthy();
    expect(view.getByText("Sandbox idle limit")).toBeTruthy();
    expect(row(view, "scratch").getByRole("button", { name: "Resume" })).toBeTruthy();
    close();
});

it("shows the whole group on a server older than the flag", async () => {
    const { view, close } = await computeOpen(serverCreate({ sandboxes: [] }));
    expect(view.getByText("Sandboxes")).toBeTruthy();
    expect(view.getByText("Sandbox tiers and prices")).toBeTruthy();
    close();
});

it("lists only the sandboxes left, with Suspend and Stop, where they are no longer offered", async () => {
    const { view, close } = await computeOpen(
        serverCreate({ flags: [], available: false, sandboxes: [running, suspended] }),
    );
    expect(view.getByText("Sandboxes")).toBeTruthy();
    expect(view.getByText(/Sandboxes are no longer offered on this server/u)).toBeTruthy();
    expect(view.queryByText("Sandbox tiers and prices")).toBeNull();
    expect(view.queryByText("Sandbox idle limit")).toBeNull();
    expect(row(view, "builder").getByRole("button", { name: "Suspend" })).toBeTruthy();
    expect(row(view, "builder").getByRole("button", { name: "Stop" })).toBeTruthy();
    expect(row(view, "scratch").queryByRole("button", { name: "Resume" })).toBeNull();
    expect(row(view, "scratch").getByRole("button", { name: "Stop" })).toBeTruthy();
    close();
});

it("shows no sandboxes at all where none are offered or left", async () => {
    const { view, close } = await computeOpen(
        serverCreate({ flags: [], available: false, sandboxes: [] }),
    );
    expect(view.getByText("build-01")).toBeTruthy();
    expect(view.queryByText("Sandboxes")).toBeNull();
    expect(view.queryByText(/sandbox/iu)).toBeNull();
    close();
});
