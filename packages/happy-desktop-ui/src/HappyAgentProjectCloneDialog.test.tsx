import { expect, it } from "vitest";
import { page } from "vitest/browser";
import "./styles.css";
import { HappyAgentProjectCloneDialog } from "./HappyAgentProjectCloneDialog";
import { createRenderer } from "./testing";

const handlers = {
    onBack: () => undefined,
    onClose: () => undefined,
    onProviderSelect: () => undefined,
    onRepositoryChange: () => undefined,
    onSubmit: () => undefined,
};

// A shared hint or placeholder must fail: each source needs only its own guidance.
it.each([
    {
        provider: "github" as const,
        placeholder: "owner/repository",
        hint: "Enter owner/repository or a GitHub HTTPS or SSH address. SSH uses keys configured on this HappyAgent.",
    },
    {
        provider: "gitlab" as const,
        placeholder: "group/project",
        hint: "Enter a GitLab group/project path (including subgroups) or an HTTPS or SSH address. SSH uses keys configured on this HappyAgent.",
    },
    {
        provider: "custom" as const,
        placeholder: "git@example.com:team/repository.git",
        hint: "Enter an HTTPS, ssh://, or git@host:path address. SSH uses keys configured on this HappyAgent.",
    },
])("shows only $provider repository guidance", async ({ provider, placeholder, hint }) => {
    const view = createRenderer().render(
        () => <HappyAgentProjectCloneDialog {...handlers} provider={provider} repository="" />,
        { width: 760, height: 670 },
    );
    await view.ready();
    await expect
        .element(page.getByLabelText("Repository address"))
        .toHaveAttribute("placeholder", placeholder);
    await expect.element(page.getByText(hint, { exact: true })).toBeVisible();
    expect(document.querySelector('input[type="password"]')).toBeNull();
});
