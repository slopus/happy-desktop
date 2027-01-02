import { expect, it, vi } from "vitest";
import type { HappyAgentBotId } from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentAgentSettingsStoreCreate } from "./agentSettingsStore.js";
import type {
    HappyAgentAgentSettingsSubject,
    HappyAgentAgentSettingsSubjectChanges,
    HappyAgentAgentSettingsTarget,
} from "./agentSettingsTypes.js";

/*
 * A bot the reader may edit opens its settings with its name and instructions.
 * Saving sends only what changed and closes; a refusal keeps what was typed,
 * with the reason. One the reader may not edit opens to be read.
 */

const target = (id: string): HappyAgentAgentSettingsTarget => ({
    kind: "bot",
    botId: id as HappyAgentBotId,
});
const WRITER = target("writer");
const LOCKED = target("locked");

const SUBJECTS: Readonly<Record<string, HappyAgentAgentSettingsSubject>> = {
    writer: {
        agentId: "ses_writer",
        name: "Writer",
        nameEditable: true,
        instructions: "Write release notes.",
        instructionsEditable: true,
    },
    locked: {
        agentId: "ses_locked",
        name: "Locked",
        nameEditable: false,
        instructionsEditable: false,
    },
};

function store(
    save: (
        target: HappyAgentAgentSettingsTarget,
        changes: HappyAgentAgentSettingsSubjectChanges,
    ) => Promise<void> = () => Promise.resolve(),
) {
    return happyAgentAgentSettingsStoreCreate({
        sync: {} as HappyAgentSync,
        idCreate: () => "mutation",
        offered: () => false,
        subjects: {
            read: (asked) => (asked.kind === "bot" ? SUBJECTS[asked.botId] : undefined),
            subscribe: () => () => undefined,
            save,
        },
    });
}

/** Lets a save that answers at once run to its end. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

it("opens an editable bot's settings with its name and instructions", () => {
    const settings = store();
    settings.settingsOpen(WRITER);
    expect(settings.get().open).toMatchObject({
        target: WRITER,
        section: "general",
        name: "Writer",
        instructions: { value: "Write release notes.", editable: true },
        settings: "unsupported",
        editable: true,
        saving: false,
    });
});

it("opens a bot the reader may not edit without anything to change", () => {
    const settings = store();
    settings.settingsOpen(LOCKED);
    settings.nameUpdate("Mine");
    settings.instructionsUpdate("Mine too");
    expect(settings.get().open).toMatchObject({ name: "Locked", editable: false });
    expect(settings.get().open?.instructions).toBeUndefined();
    expect(settings.get().open?.changed.size).toBe(0);
});

it("saves only the instructions when only they changed, and closes", async () => {
    const save = vi.fn(() => Promise.resolve());
    const settings = store(save);
    settings.settingsOpen(WRITER);
    settings.instructionsUpdate("Write release notes.\nKeep them short.");
    settings.settingsSubmit();
    await settled();
    expect(save).toHaveBeenCalledExactlyOnceWith(WRITER, {
        instructions: "Write release notes.\nKeep them short.",
    });
    expect(settings.get().open).toBeNull();
});

it("saves a trimmed new name and the instructions together", async () => {
    const save = vi.fn(() => Promise.resolve());
    const settings = store(save);
    settings.settingsOpen(WRITER);
    settings.nameUpdate("  Release writer ");
    settings.instructionsUpdate("");
    settings.settingsSubmit();
    await settled();
    expect(save).toHaveBeenCalledExactlyOnceWith(WRITER, {
        name: "Release writer",
        instructions: "",
    });
});

it("closes without asking the host when nothing changed", () => {
    const save = vi.fn(() => Promise.resolve());
    const settings = store(save);
    settings.settingsOpen(WRITER);
    settings.settingsSubmit();
    expect(save).not.toHaveBeenCalled();
    expect(settings.get().open).toBeNull();
});

it("keeps what was typed open with the host's reason when it refuses", async () => {
    const settings = store(() =>
        Promise.reject(new UserError("The bot changed somewhere else. Try again.")),
    );
    settings.settingsOpen(WRITER);
    settings.instructionsUpdate("New instructions");
    settings.settingsSubmit();
    expect(settings.get().open?.saving).toBe(true);
    await settled();
    const open = settings.get().open;
    expect(open).toMatchObject({
        name: "Writer",
        instructions: { value: "New instructions" },
        saving: false,
    });
    expect(open?.errors.get("general")).toBe("The bot changed somewhere else. Try again.");
});

it("refuses a blank name and oversized instructions before asking the host", () => {
    const save = vi.fn(() => Promise.resolve());
    const settings = store(save);
    settings.settingsOpen(WRITER);
    settings.nameUpdate("   ");
    settings.settingsSubmit();
    expect(settings.get().open?.errors.get("general")).toBe("It needs a name.");

    settings.nameUpdate("Writer");
    settings.instructionsUpdate("x".repeat(32 * 1024 + 1));
    settings.settingsSubmit();
    expect(settings.get().open?.errors.get("general")).toBe(
        "The text is too long to keep. Shorten it.",
    );
    expect(save).not.toHaveBeenCalled();
});
