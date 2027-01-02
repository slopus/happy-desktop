import { useState } from "react";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import { happyAgentClusterSecretClockAt } from "./happyAgentClusterSecretExpiry";
import type {
    HappyAgentClusterSecretCreateInput,
    HappyAgentClusterSecretUpdateInput,
} from "./happyAgentClusterSecretDraft";
import {
    HappyAgentClusterSecretSettings,
    type HappyAgentClusterSecretDialog,
    type HappyAgentClusterSecretRow,
} from "./HappyAgentClusterSecretSettings";

const SUBJECT = "secret:o1i2d3c4i5d6e7n8t9i0t1y2";
const identity: Extract<HappyAgentClusterSecretRow, { type: "oidc" }> = {
    id: "o1i2d3c4i5d6e7n8t9i0t1y2",
    type: "oidc",
    name: "AWS deploy",
    description: "",
    public: { audiences: [] },
    oidc: {
        issuer: "https://acme.happy.test/oidc/3f9a",
        subject: SUBJECT,
        audiences: [],
    },
    uses: ["oidc"],
    scope: "global",
    reach: { agents: [], hidden: 0 },
    owner: "team",
    access: { use: true, manage: true, attach: true, delete: true },
    version: "v1",
    updatedAt: "Dec 31, 2026",
};
const choices = [
    { agentId: "bot-agent", name: "Deploy bot", kind: "bot" },
    { agentId: "task-agent", name: "Ship the billing page", kind: "task" },
] as const;

interface Calls {
    readonly created: HappyAgentClusterSecretCreateInput[];
    readonly saved: { version: string; input: HappyAgentClusterSecretUpdateInput }[];
    readonly granted: string[];
}

/** A server in the page's memory: each change moves the identity's version, as the cluster's does. */
function Server(props: {
    readonly calls: Calls;
    readonly start?: HappyAgentClusterSecretRow;
    readonly dialog: HappyAgentClusterSecretDialog;
    readonly refusal?: string;
    readonly oidc?: boolean;
}) {
    const [secret, setSecret] = useState(props.start);
    const reach = (agents: HappyAgentClusterSecretRow["reach"]["agents"], version: string) =>
        setSecret((now) => now && { ...now, version, reach: { agents, hidden: 0 } });
    return (
        <HappyAgentClusterSecretSettings
            agents={{
                choicesRead: () => Promise.resolve(choices),
                attach: async (_secretId, agentId) => {
                    if (props.refusal) throw new Error(props.refusal);
                    props.calls.granted.push(`attach ${agentId}`);
                    reach([{ id: agentId, name: "Deploy bot", via: "grant" }], "v2");
                },
                detach: async (_secretId, agentId) => {
                    props.calls.granted.push(`detach ${agentId}`);
                    reach([], "v3");
                },
            }}
            clock={happyAgentClusterSecretClockAt(0)}
            initialDialog={props.dialog}
            oidc={props.oidc ?? true}
            onSecretCreate={async (input) => {
                props.calls.created.push(input);
                setSecret(identity);
                return identity.id;
            }}
            onSecretDelete={() => Promise.resolve()}
            onSecretOwnerChange={() => Promise.resolve()}
            onSecretUpdate={async (_secretId, version, input) => {
                props.calls.saved.push({ version, input });
            }}
            owners={["team", "me"]}
            secrets={secret ? [secret] : []}
        />
    );
}

async function open(props: Omit<Parameters<typeof Server>[0], "calls">): Promise<Calls> {
    const calls: Calls = { created: [], saved: [], granted: [] };
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ position: "relative", height: "860px", width: "720px" }}>
                <Server {...props} calls={calls} />
            </div>
        ),
        { width: 760, height: 900, padding: 8 },
    );
    await view.ready();
    return calls;
}

const edit: HappyAgentClusterSecretDialog = { kind: "edit", secretId: identity.id };
const access: HappyAgentClusterSecretDialog = { ...edit, section: "access" };
const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

it("offers the type only where the server keeps it", async () => {
    await open({ dialog: { kind: "create" }, oidc: false });
    await expect.element(page.getByRole("radio", { name: /Endpoint/u })).toBeVisible();
    expect(page.getByRole("radio", { name: /OIDC identity/u }).elements()).toHaveLength(0);
});

it("creates an identity from a name alone, then shows what to trust", async () => {
    const calls = await open({ dialog: { kind: "create" } });
    await page.getByRole("radio", { name: /OIDC identity/u }).click();
    await button("Continue").click();
    for (const gone of ["Audiences", "Variable name", "Algorithm", "Expires"])
        expect(page.getByText(gone, { exact: true }).elements()).toHaveLength(0);
    await textbox("Name").fill("AWS deploy");
    await button("Create secret").click();
    await expect.element(page.getByText(SUBJECT)).toBeVisible();
    expect(calls.created).toEqual([
        {
            type: "oidc",
            name: "AWS deploy",
            description: "",
            owner: "team",
            public: { audiences: [] },
            uses: ["oidc"],
        },
    ]);
    await expect.element(page.getByText("https://acme.happy.test/oidc/3f9a")).toBeVisible();
    await expect.element(page.getByText("Any audience", { exact: true })).toBeVisible();
    // A copy button is transparent until its row shows it, which visibility does not see.
    for (const label of ["Copy issuer", "Copy subject"])
        await expect.element(button(label)).toHaveStyle({ opacity: "1" });
    await expect.element(page.getByText(/Match the whole subject exactly/u)).toBeVisible();
});

it("limits audiences when asked, and never takes an empty limit for none", async () => {
    const calls = await open({ dialog: { kind: "create" } });
    await page.getByRole("radio", { name: /OIDC identity/u }).click();
    await button("Continue").click();
    await textbox("Name").fill("AWS deploy");
    await page.getByText("Limit audiences").click();
    await button("Create secret").click();
    await expect.element(page.getByText("Enter an audience.")).toBeVisible();
    expect(calls.created).toHaveLength(0);
    await textbox("Audiences").fill("vault\n vault \n");
    await button("AWS").click();
    await expect.element(textbox("Audiences")).toHaveValue("vault\nsts.amazonaws.com");
    await button("Create secret").click();
    await expect.poll(() => calls.created.length).toBe(1);
    expect(calls.created[0]).toMatchObject({
        public: { audiences: ["vault", "sts.amazonaws.com"] },
    });
});

it("lifts the limit in the edit form", async () => {
    const audiences = ["sts.amazonaws.com"];
    const calls = await open({
        dialog: { ...edit, section: "configuration" },
        start: { ...identity, public: { audiences }, oidc: { ...identity.oidc, audiences } },
    });
    await expect.element(textbox("Audiences")).toHaveValue("sts.amazonaws.com");
    await page.getByText("Limit audiences").click();
    await button("Save").click();
    await expect.poll(() => calls.saved.length).toBe(1);
    expect(calls.saved[0]).toEqual({ version: "v1", input: { public: { audiences: [] } } });
});

it("says so when the server can issue no tokens", async () => {
    await open({
        dialog: edit,
        start: { ...identity, oidc: { ...identity.oidc, issuer: null } },
    });
    await expect.element(page.getByText("No issuer right now")).toBeVisible();
    expect(button("Copy issuer").elements()).toHaveLength(0);
    await expect.element(button("Copy subject")).toBeVisible();
});

it("attaches an agent from the picker, detaches it, and still saves the form after", async () => {
    const calls = await open({ dialog: access, start: identity });
    await button("Attach to agent").click();
    await page.getByPlaceholder("Find a bot or task").fill("deploy");
    await expect.element(page.getByText("Deploy bot")).toBeVisible();
    expect(page.getByText("Ship the billing page").elements()).toHaveLength(0);
    await page.getByText("Deploy bot").click();
    await expect.element(button("Detach Deploy bot")).toBeVisible();
    await button("Detach Deploy bot").click();
    await expect.poll(() => button("Detach Deploy bot").elements().length).toBe(0);
    expect(calls.granted).toEqual(["attach bot-agent", "detach bot-agent"]);

    // The grants moved the version, which is no change to what the form holds.
    expect(page.getByText("Changed since you opened it").elements()).toHaveLength(0);
    await page.getByText("Configuration", { exact: true }).click();
    await page.getByText("Limit audiences").click();
    await textbox("Audiences").fill("vault");
    await button("Save").click();
    await expect.poll(() => calls.saved.length).toBe(1);
    expect(calls.saved[0]).toEqual({
        version: "v3",
        input: { public: { audiences: ["vault"] } },
    });
});

it("shows the server's reason when it refuses an attach", async () => {
    const refusal = "Only the platform team may attach deploy identities.";
    await open({ dialog: access, start: identity, refusal });
    await button("Attach to agent").click();
    await page.getByText("Deploy bot").click();
    await expect.element(page.getByText(refusal)).toBeVisible();
    await expect.element(page.getByText("Not attached")).toBeVisible();
});

it("offers no attach to a reader who may not", async () => {
    await open({
        dialog: access,
        start: {
            ...identity,
            access: { use: false, manage: false, attach: false, delete: false },
            reach: { agents: [{ id: "bot-agent", name: "Deploy bot", via: "grant" }], hidden: 0 },
        },
    });
    await expect.element(page.getByText("Deploy bot", { exact: true })).toBeVisible();
    expect(button("Attach to agent").elements()).toHaveLength(0);
    expect(button("Detach Deploy bot").elements()).toHaveLength(0);
});

it("says clouds keep trusting an identity that moves", async () => {
    await open({
        dialog: { kind: "move", secretId: identity.id, version: "v1" },
        start: identity,
    });
    await expect.element(page.getByText(/Clouds that trust it keep trusting it/u)).toBeVisible();
});
