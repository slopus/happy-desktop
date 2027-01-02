import { useState } from "react";
import type { HappyAgentAgentSettingsOpen, HappyAgentTaskId } from "happy-desktop-state";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "./styles.css";
import { AppShell } from "./AppShell";
import { ConnectionShell } from "./ConnectionShell";
import { ConnectionSurface } from "./ConnectionSurface";
import { EntityIconPicker, type EntityIconPickerTab } from "./EntityIconPicker";
import { HappyAgentAgentSettingsDialog } from "./HappyAgentAgentSettingsDialog";
import { createRenderer } from "./testing";

/*
 * The app draws one picker for the whole window, beside the dialogs rather
 * than inside them, as here: a dialog that opens it must still be under it.
 */

const SETTINGS: HappyAgentAgentSettingsOpen = {
    target: { kind: "task", taskId: "task-billing" as HappyAgentTaskId },
    agentId: "agent-billing",
    section: "general",
    currentName: "Move billing",
    name: "Move billing",
    nameEditable: true,
    settings: "unsupported",
    changed: new Set(),
    errors: new Map(),
    editable: true,
    saving: false,
};
const PIXEL =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const TILES = ["rocket", "star", "laptop"].map((name) => ({ name, url: PIXEL }));
const noop = () => undefined;

const asked: string[] = [];

function Window(props: { readonly iconDisabled?: boolean }) {
    const [settings, setSettings] = useState(true);
    const [at, setAt] = useState<{ x: number; y: number }>();
    const [iconAlone, setIconAlone] = useState(false);
    const [tab, setTab] = useState<EntityIconPickerTab>("icons");
    const [chosen, setChosen] = useState<string>();
    return (
        <ConnectionShell
            items={[
                { id: "a", label: "A", local: true, status: "connected" },
                { id: "b", label: "B", local: false, status: "connected" },
            ]}
            onSelect={noop}
            selectedId="a"
        >
            <ConnectionSurface active>
                <AppShell>
                    <button
                        data-testid="edit"
                        onClick={() => {
                            setIconAlone(false);
                            setAt({ x: 300, y: 200 });
                        }}
                        type="button"
                    >
                        Edit
                    </button>
                    {settings ? (
                        <HappyAgentAgentSettingsDialog
                            data-testid="settings"
                            icon={{
                                face: chosen
                                    ? { icon: "star" }
                                    : { placeholderSeed: "task-billing" },
                                edit: {
                                    disabled: props.iconDisabled === true,
                                    onOpen: (point) => {
                                        setIconAlone(true);
                                        setAt(point);
                                    },
                                },
                            }}
                            onClose={() => setSettings(false)}
                            onInstructionsChange={noop}
                            onNameChange={noop}
                            onNetworkHostsChange={noop}
                            onNetworkModeChange={noop}
                            onNetworkPackageManagersChange={noop}
                            onReviewGuidanceChange={noop}
                            onSectionSelect={noop}
                            onSubmit={noop}
                            settings={SETTINGS}
                        />
                    ) : null}
                    {at ? (
                        <EntityIconPicker
                            art={TILES}
                            at={at}
                            catalog="ready"
                            {...(chosen ? { chosen: { kind: "icon", name: chosen } } : {})}
                            color="#1a73e8"
                            colors={["#1a73e8", "#188038"]}
                            darkColors={[]}
                            emoji={[]}
                            onArtChoose={noop}
                            onClose={() => setAt(undefined)}
                            onColorChoose={noop}
                            onEmojiChoose={noop}
                            onIconChoose={setChosen}
                            onRemove={() => {
                                asked.push("remove");
                                setAt(undefined);
                            }}
                            onTabChoose={setTab}
                            {...(iconAlone
                                ? { iconAlone }
                                : {
                                      onTitleCommit: (title: string) =>
                                          asked.push(`rename ${title}`),
                                  })}
                            onUpload={() => {
                                asked.push("upload");
                                setAt(undefined);
                            }}
                            removable
                            tab={tab}
                            tabs={["icons", "emoji"]}
                            tiles={TILES}
                            title="Move billing"
                        />
                    ) : null}
                </AppShell>
            </ConnectionSurface>
        </ConnectionShell>
    );
}

const picker = () =>
    document.querySelector<HTMLElement>('[data-happy-desktop-ui="entity-icon-picker"]');
const dialog = () => document.querySelector<HTMLElement>('[data-testid="settings"]');
const iconButton = () =>
    document.querySelector<HTMLButtonElement>('[data-testid="agent-settings-icon"]')!;
const inPicker = (text: string) =>
    [...picker()!.querySelectorAll<HTMLElement>("button")].find((button) =>
        button.textContent?.trim().endsWith(text),
    )!;

async function windowRender(iconDisabled = false) {
    asked.length = 0;
    await page.viewport(1100, 760);
    const view = createRenderer();
    view.render(() => <Window iconDisabled={iconDisabled} />, { width: 1100, height: 760 });
    await view.ready();
}

/** Whether a press at every control of the picker lands on that control. */
function pickerOnTop() {
    const bounds = picker()!.getBoundingClientRect();
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.top).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(window.innerWidth);
    expect(bounds.bottom).toBeLessThanOrEqual(window.innerHeight);
    const controls = [...picker()!.querySelectorAll<HTMLElement>("button, input")];
    expect(controls.length).toBeGreaterThan(6);
    for (const control of controls) {
        const box = control.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        expect(picker()!.contains(hit), control.outerHTML.slice(0, 120)).toBe(true);
    }
}

it("opens over the settings dialog that asked for it, with every control in reach", async () => {
    await windowRender();
    await userEvent.click(iconButton());
    pickerOnTop();

    // It hangs from the face, and the dialog alone has the name.
    const tile = iconButton().getBoundingClientRect();
    const bounds = picker()!.getBoundingClientRect();
    expect([bounds.left, bounds.top]).toEqual([tile.left, tile.bottom + 4]);
    expect(picker()!.querySelector("input")).toBeNull();

    // It has the keyboard, on the tab shown, and keeps it while it is open.
    expect(document.activeElement).toBe(inPicker("Minimal"));
    await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
    expect(document.activeElement).toBe(inPicker("Remove icon"));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(inPicker("Upload image"));

    await userEvent.click(inPicker("Emoji"));
    expect(picker()!.querySelector('[data-tab="emoji"]')).not.toBeNull();
    await userEvent.click(inPicker("Minimal"));
    await userEvent.click(picker()!.querySelector<HTMLElement>('[aria-label="star"]')!);
    expect(picker()!.querySelector('[aria-label="star"]')!.getAttribute("aria-selected")).toBe(
        "true",
    );
    await userEvent.click(inPicker("Remove icon"));
    expect(asked).toEqual(["remove"]);
    expect(document.activeElement).toBe(iconButton());

    await userEvent.click(iconButton());
    await userEvent.click(inPicker("Upload image"));
    expect(asked.at(-1)).toBe("upload");
    expect(dialog()).not.toBeNull();
});

it("closes alone, on Escape and on a press beside it, leaving the dialog open", async () => {
    await windowRender();
    await userEvent.click(iconButton());
    await userEvent.keyboard("{Escape}");
    expect(picker()).toBeNull();
    expect(dialog()).not.toBeNull();
    expect(document.activeElement).toBe(iconButton());

    // On the dim, where a press with no picker open closes the dialog.
    await userEvent.click(iconButton());
    await userEvent.click(document.body, { position: { x: 90, y: 700 } });
    expect(picker()).toBeNull();
    expect(dialog()).not.toBeNull();
    await userEvent.click(document.body, { position: { x: 90, y: 700 } });
    expect(dialog()).toBeNull();

    // With no dialog in the window it opens where it was asked to, and renames.
    await userEvent.click(document.querySelector<HTMLElement>('[data-testid="edit"]')!);
    pickerOnTop();
    const bounds = picker()!.getBoundingClientRect();
    expect([bounds.left, bounds.top]).toEqual([300, 200]);
    const name = picker()!.querySelector("input")!;
    expect(document.activeElement).toBe(name);
    await userEvent.fill(name, "Move invoices");
    await userEvent.keyboard("{Enter}");
    expect(asked).toEqual(["rename Move invoices"]);
    await userEvent.keyboard("{Escape}");
    expect(picker()).toBeNull();
});

it("opens from the face in settings by pointer, Enter and Space, where the reader may change it", async () => {
    await windowRender();
    const pencil = () =>
        getComputedStyle(iconButton().querySelector(".happy-agent-settings-dialog__icon-edit")!)
            .opacity;
    expect(iconButton().getAttribute("aria-label")).toBe("Change icon");
    await userEvent.hover(dialog()!.querySelector("h2, [data-testid='agent-settings-name']")!);
    expect(pencil()).toBe("0");
    await userEvent.hover(iconButton());
    expect(pencil()).toBe("1");
    for (const key of ["{Enter}", " "]) {
        iconButton().focus();
        await userEvent.keyboard(key);
        expect(picker()).not.toBeNull();
        expect(picker()!.contains(document.activeElement)).toBe(true);
        await userEvent.keyboard("{Escape}");
        expect(picker()).toBeNull();
        expect(document.activeElement).toBe(iconButton());
    }
});

it("takes no press on the face where the reader may not change it", async () => {
    await windowRender(true);
    expect(iconButton().disabled).toBe(true);
    const box = iconButton().getBoundingClientRect();
    await userEvent.click(document.body, { position: { x: box.left + 18, y: box.top + 18 } });
    expect(picker()).toBeNull();
    expect(dialog()).not.toBeNull();
});
