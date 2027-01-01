import type { ReactNode } from "react";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import { oneTimeCodeGroups, oneTimeCodeSecondsLeft } from "../../oneTimeCodeFormat";
import {
    HappyAgentClusterSecretCreateDialog,
    HappyAgentClusterSecretEditDialog,
} from "./HappyAgentClusterSecretDialogs";
import {
    HappyAgentClusterSecretCodePanel,
    type HappyAgentClusterSecretCode,
} from "./HappyAgentClusterSecretCodePanel";
import { happyAgentClusterSecretProposalOf } from "./happyAgentClusterSecretChange";
import {
    happyAgentClusterSecretDraftCreate,
    type HappyAgentClusterSecretCreateInput,
    type HappyAgentClusterSecretUpdateInput,
} from "./happyAgentClusterSecretDraft";
import { happyAgentClusterSecretClockAt } from "./happyAgentClusterSecretExpiry";
import type { HappyAgentClusterSecretRow } from "./HappyAgentClusterSecretSettings";

const noop = () => undefined;
const SEED = "JBSW Y3DP EHPK 3PXP";
const LINK = "otpauth://totp/GitHub:steve%40acme.dev?secret=JBSWY3DPEHPK3PXP&issuer=GitHub";

const github: HappyAgentClusterSecretRow = {
    id: "t1o2t3p4g5i6t7h8u9b0a1b2",
    type: "totp",
    name: "GitHub",
    description: "Work account",
    public: {
        issuer: "GitHub",
        account: "steve@acme.dev",
        algorithm: "SHA1",
        digits: 6,
        period: 30,
    },
    uses: ["otp"],
    scope: "global",
    reach: { agents: [], hidden: 0 },
    owner: "me",
    access: { use: true, manage: true, attach: true, delete: true },
    version: "v1",
    updatedAt: "Dec 17, 2026",
};

function frame(children: () => ReactNode) {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ position: "relative", height: "760px", width: "640px" }}>
                {children()}
            </div>
        ),
        { width: 680, height: 800, padding: 8 },
    );
    return view;
}

function createOpen(submitted: HappyAgentClusterSecretCreateInput[]) {
    return frame(() => (
        <HappyAgentClusterSecretCreateDialog
            initialDraft={happyAgentClusterSecretDraftCreate("totp", "me")}
            onClose={noop}
            onSubmit={(input) => {
                submitted.push(input);
                return Promise.resolve();
            }}
            owners={["team", "me"]}
        />
    ));
}

function editOpen(
    saved: HappyAgentClusterSecretUpdateInput[],
    proposal?: Parameters<typeof happyAgentClusterSecretProposalOf>[1],
) {
    return frame(() => (
        <HappyAgentClusterSecretEditDialog
            onClose={noop}
            onSave={(_version, input) => {
                saved.push(input);
                return Promise.resolve();
            }}
            {...(proposal ? { proposal: happyAgentClusterSecretProposalOf(github, proposal) } : {})}
            secret={github}
        />
    ));
}

it("creates a 2FA secret from a setup key with the code settings", async () => {
    const submitted: HappyAgentClusterSecretCreateInput[] = [];
    const view = createOpen(submitted);
    await view.ready();
    await page.getByRole("textbox", { name: "Name" }).fill("GitHub");
    await page.getByRole("textbox", { name: "Setup key or link" }).fill(SEED);
    await page.getByRole("button", { name: "Create secret" }).click();
    await expect.poll(() => submitted.length).toBe(1);
    expect(submitted[0]).toEqual({
        name: "GitHub",
        description: "",
        owner: "me",
        type: "totp",
        public: { algorithm: "SHA1", digits: 6, period: 30 },
        uses: ["otp"],
        material: { seed: SEED },
    });
});

it("creates a 2FA secret from a setup link, named by the link, with the link's own settings", async () => {
    const submitted: HappyAgentClusterSecretCreateInput[] = [];
    const view = createOpen(submitted);
    await view.ready();
    await page.getByRole("textbox", { name: "Setup key or link" }).fill(LINK);
    expect((page.getByRole("textbox", { name: "Name" }).element() as HTMLInputElement).value).toBe(
        "GitHub",
    );
    expect(
        document.querySelector('[data-happy-desktop-ui="happy-agent-cluster-secret-totp-advanced"]')
            ?.textContent,
        "a link carries its own settings",
    ).toContain("Read from the setup link.");
    await page.getByRole("button", { name: "Create secret" }).click();
    await expect.poll(() => submitted.length).toBe(1);
    expect(submitted[0]).toEqual({
        name: "GitHub",
        description: "steve@acme.dev",
        owner: "me",
        type: "totp",
        public: {},
        uses: ["otp"],
        material: { uri: LINK },
    });
});

it("refuses a key that isn't base32", async () => {
    const submitted: HappyAgentClusterSecretCreateInput[] = [];
    const view = createOpen(submitted);
    await view.ready();
    await page.getByRole("textbox", { name: "Name" }).fill("GitHub");
    await page.getByRole("textbox", { name: "Setup key or link" }).fill("not a key 1890");
    await page.getByRole("button", { name: "Create secret" }).click();
    await expect
        .element(page.getByText("A setup key has only the letters A to Z and the digits 2 to 7."))
        .toBeVisible();
    expect(submitted).toEqual([]);
});

it("keeps the stored seed when the key is left empty", async () => {
    const saved: HappyAgentClusterSecretUpdateInput[] = [];
    const view = editOpen(saved);
    await view.ready();
    await page.getByRole("textbox", { name: "Description" }).fill("Personal account");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toEqual({ description: "Personal account" });
});

it("sends a null seed with new settings that keep it, as an agent's account change", async () => {
    const saved: HappyAgentClusterSecretUpdateInput[] = [];
    const view = editOpen(saved, {
        type: "totp",
        name: "GitHub",
        public: { account: "steve@home.dev" },
    });
    await view.ready();
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toEqual({
        public: {
            issuer: "GitHub",
            account: "steve@home.dev",
            algorithm: "SHA1",
            digits: 6,
            period: 30,
        },
        material: { seed: null },
    });
});

it("asks for the key again before changing how codes are made", async () => {
    const saved: HappyAgentClusterSecretUpdateInput[] = [];
    const view = editOpen(saved);
    await view.ready();
    await page.getByRole("button", { name: "Configuration" }).click();
    await page.getByRole("combobox", { name: "Seconds per code" }).selectOptions("60");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByText("Paste the setup key or the setup link.")).toBeVisible();
    expect(saved).toEqual([]);

    await page.getByRole("textbox", { name: "Setup key or link" }).fill(SEED);
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toEqual({
        public: {
            issuer: "GitHub",
            account: "steve@acme.dev",
            algorithm: "SHA1",
            digits: 6,
            period: 60,
        },
        material: { seed: SEED },
    });
});

it("groups a code and counts its whole seconds left", () => {
    expect(oneTimeCodeGroups("123456")).toEqual(["123", "456"]);
    expect(oneTimeCodeGroups("1234567")).toEqual(["123", "4567"]);
    expect(oneTimeCodeGroups("12345678")).toEqual(["1234", "5678"]);
    expect(oneTimeCodeSecondsLeft(30_000, 0)).toBe(30);
    expect(oneTimeCodeSecondsLeft(30_000, 100)).toBe(30);
    expect(oneTimeCodeSecondsLeft(30_000, 29_001)).toBe(1);
    expect(oneTimeCodeSecondsLeft(30_000, 30_000)).toBe(0);
    expect(oneTimeCodeSecondsLeft(30_000, 31_000)).toBe(0);
});

it("shows a code only when asked, counts it down, and reads the next one when it expires", async () => {
    const now = Date.now();
    const codes: HappyAgentClusterSecretCode[] = [
        { code: "123456", startedAt: now - 28_500, expiresAt: now + 1_500 },
        { code: "654321", startedAt: now + 1_500, expiresAt: now + 31_500 },
    ];
    let reads = 0;
    const view = frame(() => (
        <HappyAgentClusterSecretCodePanel
            digits={6}
            source={{
                clock: happyAgentClusterSecretClockAt(now),
                read: () => Promise.resolve(codes[Math.min(reads++, codes.length - 1)]!),
            }}
        />
    ));
    await view.ready();
    expect(reads, "nothing is read until the code is asked for").toBe(0);
    await page.getByRole("button", { name: "Show code" }).click();
    const digits = () =>
        document.querySelector('[data-happy-desktop-ui="one-time-code-digits"]')?.textContent;
    await expect.poll(digits).toBe("123456");
    expect(
        [
            ...document.querySelectorAll(
                '[data-happy-desktop-ui="one-time-code-digits"] .happy-one-time-code__group',
            ),
        ].map((group) => group.textContent),
        "drawn as two groups",
    ).toEqual(["123", "456"]);
    expect(
        document.querySelector('[data-happy-desktop-ui="one-time-code-left"]')?.textContent,
    ).toBe("2s");
    await expect.poll(digits, { timeout: 5_000 }).toBe("654321");
    expect(reads).toBe(2);

    await page.getByRole("button", { name: "Hide" }).click();
    await expect.element(page.getByRole("button", { name: "Show code" })).toBeVisible();
    expect(reads, "a hidden code is not read again").toBe(2);
});
