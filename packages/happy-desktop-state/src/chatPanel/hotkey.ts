/** The modifier keys a hotkey is held with, in the order macOS writes them. */
export const HOTKEY_MODIFIERS = ["control", "option", "shift", "command"] as const;
export type HotkeyModifier = (typeof HOTKEY_MODIFIERS)[number];

/** What one key is called where a system-wide hotkey is registered, and where it is shown. */
interface HotkeyKeyNames {
    readonly accelerator: string;
    readonly cap: string;
}

const named = (accelerator: string, cap = accelerator): HotkeyKeyNames => ({ accelerator, cap });

/** Every key a hotkey may end in, by the physical key's `KeyboardEvent.code`. */
const HOTKEY_KEYS: ReadonlyMap<string, HotkeyKeyNames> = new Map([
    ["Space", named("Space")],
    ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (key) => [`Key${key}`, named(key)] as const),
    ...Array.from("0123456789", (key) => [`Digit${key}`, named(key)] as const),
    ...Array.from({ length: 20 }, (_, index) => {
        const key = `F${String(index + 1)}`;
        return [key, named(key)] as const;
    }),
    ["ArrowUp", named("Up", "↑")],
    ["ArrowDown", named("Down", "↓")],
    ["ArrowLeft", named("Left", "←")],
    ["ArrowRight", named("Right", "→")],
    ["Enter", named("Return")],
    ["Minus", named("-")],
    ["Equal", named("=")],
    ["BracketLeft", named("[")],
    ["BracketRight", named("]")],
    ["Backslash", named("\\")],
    ["Semicolon", named(";")],
    ["Quote", named("'")],
    ["Backquote", named("`")],
    ["Comma", named(",")],
    ["Period", named(".")],
    ["Slash", named("/")],
]);

const MODIFIER_NAMES: Readonly<Record<HotkeyModifier, HotkeyKeyNames>> = {
    control: named("Control", "⌃"),
    option: named("Alt", "⌥"),
    shift: named("Shift", "⇧"),
    command: named("Command", "⌘"),
};

/** A system-wide keyboard shortcut on macOS: one physical key and what is held with it. */
export interface Hotkey {
    /** The physical key, by its `KeyboardEvent.code`, such as `Space` or `KeyJ`. */
    readonly key: string;
    /** In the order of `HOTKEY_MODIFIERS`, each at most once. */
    readonly modifiers: readonly HotkeyModifier[];
}

/** The key event a hotkey is recorded from. */
export interface HotkeyKeyEvent {
    readonly code: string;
    readonly ctrlKey: boolean;
    readonly altKey: boolean;
    readonly shiftKey: boolean;
    readonly metaKey: boolean;
}

/**
 * A key alone, or with Shift, is one people type, so a hotkey needs another
 * modifier unless it is a function key.
 */
function hotkeyAllowed(key: string, modifiers: readonly HotkeyModifier[]): boolean {
    return (
        HOTKEY_KEYS.has(key) &&
        (/^F\d+$/u.test(key) || modifiers.some((modifier) => modifier !== "shift"))
    );
}

/** The hotkey a stored or received value holds, or nothing when it is not one. */
export function hotkeyParse(candidate: unknown): Hotkey | undefined {
    if (typeof candidate !== "object" || candidate === null) return undefined;
    const { key, modifiers } = candidate as { key?: unknown; modifiers?: unknown };
    if (typeof key !== "string" || !Array.isArray(modifiers)) return undefined;
    const held = HOTKEY_MODIFIERS.filter((modifier) => modifiers.includes(modifier));
    if (held.length !== modifiers.length || !hotkeyAllowed(key, held)) return undefined;
    return { key, modifiers: held };
}

/** The hotkey a key press makes, or nothing while it is not a whole one. */
export function hotkeyFromEvent(event: HotkeyKeyEvent): Hotkey | undefined {
    const held: Readonly<Record<HotkeyModifier, boolean>> = {
        control: event.ctrlKey,
        option: event.altKey,
        shift: event.shiftKey,
        command: event.metaKey,
    };
    const modifiers = HOTKEY_MODIFIERS.filter((modifier) => held[modifier]);
    return hotkeyAllowed(event.code, modifiers) ? { key: event.code, modifiers } : undefined;
}

export function hotkeyEqual(left: Hotkey, right: Hotkey): boolean {
    return left.key === right.key && left.modifiers.join() === right.modifiers.join();
}

/** The hotkey as Electron's accelerator, such as `Control+Alt+Space`. */
export function hotkeyAccelerator(hotkey: Hotkey): string {
    return [
        ...hotkey.modifiers.map((modifier) => MODIFIER_NAMES[modifier].accelerator),
        HOTKEY_KEYS.get(hotkey.key)?.accelerator ?? hotkey.key,
    ].join("+");
}

/** The hotkey as macOS writes it, such as `⌃⌥Space`. */
export function hotkeyCaps(hotkey: Hotkey): string {
    return [
        ...hotkey.modifiers.map((modifier) => MODIFIER_NAMES[modifier].cap),
        HOTKEY_KEYS.get(hotkey.key)?.cap ?? hotkey.key,
    ].join("");
}
