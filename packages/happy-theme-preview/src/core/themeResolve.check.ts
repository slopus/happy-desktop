/**
 * The contract's resolution examples, checked: `pnpm check:resolve`.
 * Uses the overrides example from happy-cluster `docs/themes/README.md` ("Storage").
 */
import assert from "node:assert/strict";
import { themeResolve, themeSettingsRead, type ThemeSettings } from "./themeResolve";
import type { Theme } from "./themeValidate";

const gruvbox: Theme = { id: "gruvbox-dark", name: "Gruvbox Dark", base: "dark", colors: {} };
const paper: Theme = { id: "paper", name: "Paper", base: "light", colors: {} };

const contractExample: ThemeSettings = {
    themes: [gruvbox, paper],
    theme: "system",
    overrides: {
        version: 1,
        platforms: { desktop: "custom:gruvbox-dark", mobile: "light", ios: "custom:paper" },
        devices: { "steves-ipad": "dark" },
    },
};

function check(
    name: string,
    settings: ThemeSettings,
    platform: Parameters<typeof themeResolve>[1],
    deviceId: string | undefined,
    choice: string,
    level: string,
) {
    const resolution = themeResolve(settings, platform, deviceId);
    assert.equal(resolution.choice, choice, `${name}: choice`);
    assert.equal(resolution.level.label, level, `${name}: level`);
    console.log(`ok  ${name}: ${choice} from ${level}`);
}

// 2. The platform's own entry.
check("desktop", contractExample, "desktop", undefined, "custom:gruvbox-dark", "platforms.desktop");
check("ios", contractExample, "ios", undefined, "custom:paper", "platforms.ios");
// 3. `platforms.mobile` on Android; `platforms.desktop` on web.
check("android", contractExample, "android", undefined, "light", "platforms.mobile");
check("web", contractExample, "web", undefined, "custom:gruvbox-dark", "platforms.desktop");
// 1. The device's own entry beats every platform entry.
check("device", contractExample, "ios", "steves-ipad", "dark", "devices[steves-ipad]");
// A device without an entry falls through to its platform.
check("other device", contractExample, "ios", "steves-iphone", "custom:paper", "platforms.ios");
// A custom theme missing from the library is skipped: iOS falls to `mobile`.
check(
    "missing custom theme",
    { ...contractExample, themes: [gruvbox] },
    "ios",
    undefined,
    "light",
    "platforms.mobile",
);
// An invalid value is skipped, not rendered.
check(
    "invalid value",
    { themes: [], theme: "dark", overrides: { version: 1, platforms: { desktop: "midnight" } } },
    "desktop",
    undefined,
    "dark",
    "ui.theme",
);
// 4. `ui.theme` when nothing more specific applies.
check(
    "default",
    { themes: [gruvbox], theme: "custom:gruvbox-dark" },
    "android",
    undefined,
    "custom:gruvbox-dark",
    "ui.theme",
);
// 5. "system" when nothing is set, or `ui.theme` names a missing theme.
check("nothing set", { themes: [] }, "desktop", undefined, "system", "fallback (system)");
check(
    "default missing",
    { themes: [], theme: "custom:gone" },
    "desktop",
    undefined,
    "system",
    "fallback (system)",
);

// The snapshot reader skips invalid library themes the way a client does, and
// reports them the way the server does.
const read = themeSettingsRead({
    "ui.themes": {
        version: 1,
        themes: [
            gruvbox,
            { id: "Bad Id", name: "", base: "midnight", colors: { "box-error-text": "#fff" } },
        ],
    },
    "ui.theme": "custom:gruvbox-dark",
});
assert.deepEqual(
    read.settings.themes.map((theme) => theme.id),
    ["gruvbox-dark"],
);
assert.deepEqual(
    read.problems.map((problem) => problem.path),
    [
        "ui.themes.themes[1].id",
        "ui.themes.themes[1].name",
        "ui.themes.themes[1].base",
        "ui.themes.themes[1].colors.box-error-text",
    ],
);
console.log("ok  snapshot reader: invalid library theme skipped and reported");
