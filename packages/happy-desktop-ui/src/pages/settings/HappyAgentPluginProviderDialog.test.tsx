import { useState } from "react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import { HappyAgentAiProviders } from "./HappyAgentAiProviders";

const name = "Happy Inference";
const models = [
    { id: "happy-inference/deepseek/deepseek-v4.1-flash-1214", name: "DeepSeek V4.1 Flash 1214" },
    { id: "happy-inference/moonshotai/kimi-k3.1-pro", name: "Kimi K3.1 Pro" },
];

it("adds and manages team models from the provider list without a credential form", async () => {
    const saved = vi.fn();
    function Fixture() {
        const [selected, setSelected] = useState<readonly string[]>([]);
        const [draft, setDraft] = useState<readonly string[]>();
        const open = () => setDraft(selected);
        const save = (ids: readonly string[]) => {
            saved(ids);
            setSelected(ids);
            setDraft(undefined);
        };
        return (
            <HappyAgentAiProviders
                defaultConnectOpen
                connect={{
                    rows: () => [
                        { id: "chatgpt", accounts: [] },
                        { id: "claude", accounts: [] },
                        {
                            id: "plugin",
                            providerId: "happy-inference",
                            name,
                            offer: "Team models · Server credits",
                            accounts: [],
                            onOpen: open,
                        },
                    ],
                }}
                groups={[
                    {
                        id: "team",
                        name: "Team",
                        tile: { icon: "spark", tone: "indigo" },
                        meta: "Team accounts",
                        now: 0,
                        sections: selected.length
                            ? [
                                  {
                                      id: "happy-inference",
                                      name,
                                      tile: { icon: "spark", tone: "indigo" },
                                      columns: [],
                                      pool: null,
                                      accounts: [],
                                      plugin: {
                                          models: models
                                              .filter((m) => selected.includes(m.id))
                                              .map((m) => m.name),
                                          onManage: open,
                                      },
                                  },
                              ]
                            : [],
                    },
                ]}
                plugin={
                    draft
                        ? {
                              name,
                              pluginName: name,
                              models,
                              modelIds: draft,
                              saving: false,
                              onClose: () => setDraft(undefined),
                              onModelChange: (id, checked) =>
                                  setDraft(
                                      checked ? [...draft, id] : draft.filter((s) => s !== id),
                                  ),
                              onSave: () => save(draft),
                              ...(selected.length ? { onRemove: () => save([]) } : {}),
                          }
                        : undefined
                }
            />
        );
    }
    const view = createRenderer().render(() => <Fixture />, { width: 760, height: 670 });
    await view.ready();
    const button = (text: string) =>
        Array.from(document.querySelectorAll("button")).find(
            (node) => node.textContent?.trim() === text,
        )!;
    await userEvent.click(view.$('[data-provider="happy-inference"]').element);
    const dialog = view.$('[role="dialog"]');
    expect(dialog.bounds().width).toBe(480);
    expect(dialog.element.textContent).toContain("Happy credits");
    expect(dialog.element.querySelector('input:not([type="checkbox"])')).toBeNull();
    expect(button("Add provider")).toBeDisabled();
    const check = (index: number) =>
        userEvent.click(view.container.querySelectorAll("label.happy-checkbox")[index]!);
    await check(0);
    await userEvent.click(button("Add provider"));
    expect(saved).toHaveBeenLastCalledWith([models[0]!.id]);
    await userEvent.click(button("Manage models"));
    expect(view.$('input[type="checkbox"]').element).toBeChecked();
    await check(1);
    await userEvent.click(button("Save"));
    expect(saved).toHaveBeenLastCalledWith(models.map((m) => m.id));
    await userEvent.click(button("Manage models"));
    await userEvent.click(button("Remove provider…"));
    expect(saved).toHaveBeenCalledTimes(2);
    await userEvent.click(button("Remove provider"));
    expect(saved).toHaveBeenLastCalledWith([]);
});
