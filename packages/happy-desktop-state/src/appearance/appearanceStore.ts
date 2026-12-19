import type { LocaleStore } from "../locale/localeStore.js";
import { customThemeEqual, type CustomTheme, type ThemePalette } from "./customTheme.js";
import {
    libraryThemeCustom,
    type LibraryTheme,
    type ThemeChoice,
    type ThemeLevel,
} from "./themeLibrary.js";

/**
 * The appearance surface: the selected and resolved theme, the window's
 * scrollbar visibility behavior, whether avatar placeholders move, and whether
 * a run of tool calls is drawn as one line.
 *
 * It exists because appearance is product state, not React state: every
 * workspace renders one `ThemeScope` from it instead of carrying a separate
 * theme implementation. Keeping it here also keeps the selection out of the
 * application layer, which may not own React state.
 *
 * Following the state principles, the constructor opens nothing. The system
 * appearance is observed only while the store has a subscriber and only while
 * the mode actually depends on it, so a backgrounded surface does no work.
 */
export type ThemeMode = "dark" | "light" | "midnight" | "system" | `custom:${string}`;

/** A saved theme of the active server's library, as theme pickers list it. */
export interface AppearanceThemeOption {
    readonly mode: `custom:${string}`;
    readonly label: string;
}

/**
 * Which of the person's theme settings decided what this window shows, so the
 * appearance setting can say when a platform or device choice overrides the default.
 */
export interface AppearanceThemeDecision {
    readonly level: ThemeLevel;
    /** What `ui.theme` alone would show, as a picker label. */
    readonly defaultLabel: string;
}
export type ScrollbarVisibility = "always" | "automatic";

export interface AppearanceSnapshot {
    /** The user's selection. `system` defers to the platform appearance. */
    readonly mode: ThemeMode;
    /** The colour scheme actually rendered: midnight is dark, a saved theme is its base's. */
    readonly appearance: "dark" | "light";
    /** The built-in palette rendered, after resolving `system` and saved themes. */
    readonly palette: ThemePalette;
    /**
     * The saved theme `mode` names, from the active server's library; absent
     * otherwise, and while the library lacks it, when the window renders `system`.
     */
    readonly customTheme?: CustomTheme;
    /** The active server's saved themes, in library order. */
    readonly themes: readonly AppearanceThemeOption[];
    /** Which setting decided the theme; absent where no server keeps one. */
    readonly themeDecision?: AppearanceThemeDecision;
    /**
     * Whether the theme is kept for this device alone; absent where this app
     * has no install ID for the server to know this device by.
     */
    readonly themeDeviceOnly?: boolean;
    /** Whether overflowing surfaces keep their scrollbar visible at rest. */
    readonly scrollbarVisibility: ScrollbarVisibility;
    /**
     * Animated avatars, as on the phone: placeholders are drawn live by their
     * shader rather than shown as their stills. Kept by this window, on unless
     * turned off.
     */
    readonly avatarsAnimated: boolean;
    /**
     * Group tool calls: a run of tool calls between two pieces of the agent's
     * text is one transcript line, and an answered question is one too. Kept by
     * this window, off unless turned on: each call is otherwise its own row.
     */
    readonly toolCallsGrouped: boolean;
}

export interface AppearanceStore {
    /** Modes supported by the host, fixed for this store's lifetime. */
    readonly supportedModes: readonly ThemeMode[];
    /**
     * The window's language, which settings show beside the theme. It is its
     * own store, handed over by the host that owns it so the surfaces that
     * already receive the appearance can offer it; absent where the host keeps
     * no language choice.
     */
    readonly locale?: LocaleStore;
    get(): AppearanceSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Flips to the opposite of the appearance currently rendered. From `system`
     * this pins the explicit opposite of what the platform is showing, which is
     * what a single toggle control means to the person pressing it.
     */
    appearanceToggle(): void;
    /** Selects a mode directly, including returning to `system`. */
    appearanceSelect(mode: ThemeMode): void;
    /**
     * Shows a mode in this window while the person is still choosing, as a
     * theme picker's choice moves: nothing is told to the owner, so nothing
     * is kept on a server until `appearanceSelect` picks one.
     */
    appearancePreview(mode: ThemeMode): void;
    /** Keeps the shown theme for this device alone, or returns it to the shared choice. */
    themeDeviceOnlyUpdate(deviceOnly: boolean): void;
    scrollbarVisibilitySelect(visibility: ScrollbarVisibility): void;
    avatarsAnimatedUpdate(animated: boolean): void;
    toolCallsGroupedUpdate(grouped: boolean): void;
    [Symbol.dispose](): void;
}

/**
 * What the person chose, for the owner to carry elsewhere (such as the
 * person's servers). Authoritative input through the writer never emits it.
 */
export type AppearanceOutput =
    | { readonly type: "modeSelected"; readonly mode: ThemeMode }
    | { readonly type: "themeDeviceOnlyUpdated"; readonly deviceOnly: boolean };

/** The person's theme settings on the active server, resolved for this window. */
export interface AppearanceThemeReceived {
    /** What the settings decide; absent when no level decides, which keeps the window's mode. */
    readonly choice?: ThemeChoice;
    readonly library: readonly LibraryTheme[];
    readonly decision?: AppearanceThemeDecision;
    readonly deviceOnly?: boolean;
}

/** Private input from the host's config document and the person's servers. */
export interface AppearanceWriter {
    configReceived(config: {
        readonly mode: ThemeMode;
        readonly scrollbarVisibility: ScrollbarVisibility;
    }): void;
    /** The active server's theme settings, chosen there, on another device or by an agent. */
    themeReceived(theme: AppearanceThemeReceived): void;
}

/** Media query the `system` mode resolves against. */
const DARK_QUERY = "(prefers-color-scheme: dark)";

export interface AppearanceStoreOptions {
    readonly supportedModes?: readonly ThemeMode[];
    /** Initial selection; defaults to following the platform. */
    readonly mode?: ThemeMode;
    /** Initial scrollbar behavior; defaults to automatic. */
    readonly scrollbarVisibility?: ScrollbarVisibility;
    /** Initial Animated avatars; defaults to on. */
    readonly avatarsAnimated?: boolean;
    /** Initial Group tool calls; defaults to off. */
    readonly toolCallsGrouped?: boolean;
    /**
     * Injected platform appearance source. Supplying it keeps this store free of
     * a `window` dependency in tests and in any non-browser host.
     */
    readonly systemAppearance?: () => "dark" | "light";
    /** Injected subscription to platform appearance changes; returns an unsubscribe. */
    readonly systemAppearanceSubscribe?: (listener: () => void) => () => void;
    readonly onOutput?: (output: AppearanceOutput) => void;
    /** The window's language store, offered through `AppearanceStore.locale`. */
    readonly locale?: LocaleStore;
}

function browserSystemAppearance(): "dark" | "light" {
    return globalThis.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";
}

function browserSystemAppearanceSubscribe(listener: () => void): () => void {
    const query = globalThis.matchMedia?.(DARK_QUERY);
    if (!query) return () => undefined;
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
}

function libraryThemeOption(theme: LibraryTheme): AppearanceThemeOption {
    return { mode: `custom:${theme.id}`, label: theme.name };
}

/** Creates an appearance store whose saved themes no server delivers. */
export function appearanceStoreCreate(options: AppearanceStoreOptions = {}): AppearanceStore {
    return appearanceStoreOwnedCreate(options).store;
}

/**
 * Creates an appearance store with the writer its host delivers the custom
 * theme through. The platform appearance source is injectable so tests drive it
 * deterministically. Listeners are notified only when the resolved snapshot
 * actually changes, so a platform change that the current mode ignores is not a
 * notification.
 */
export function appearanceStoreOwnedCreate(options: AppearanceStoreOptions = {}): {
    readonly store: AppearanceStore;
    readonly writer: AppearanceWriter;
} {
    const systemAppearance = options.systemAppearance ?? browserSystemAppearance;
    const systemSubscribe = options.systemAppearanceSubscribe ?? browserSystemAppearanceSubscribe;

    const listeners = new Set<() => void>();
    const supportedModes = options.supportedModes ?? ["system", "dark", "light", "midnight"];
    // A saved theme is offered wherever a server keeps one; the library decides which.
    const modeSupported = (candidate: ThemeMode): boolean =>
        candidate.startsWith("custom:") || supportedModes.includes(candidate);
    let mode: ThemeMode = options.mode && modeSupported(options.mode) ? options.mode : "system";
    let toggleReturn: ThemeMode | undefined;
    let library: readonly LibraryTheme[] = [];
    let themes: readonly AppearanceThemeOption[] = [];
    let themeDecision: AppearanceThemeDecision | undefined;
    let themeDeviceOnly: boolean | undefined;
    let customTheme: CustomTheme | undefined;
    const customThemeResolve = (): CustomTheme | undefined => {
        const id = mode.startsWith("custom:") ? mode.slice("custom:".length) : undefined;
        const theme = id === undefined ? undefined : library.find((entry) => entry.id === id);
        if (theme === undefined) return undefined;
        const next = libraryThemeCustom(theme);
        return customTheme && customThemeEqual(customTheme, next) ? customTheme : next;
    };
    let scrollbarVisibility: ScrollbarVisibility = options.scrollbarVisibility ?? "automatic";
    let avatarsAnimated = options.avatarsAnimated ?? true;
    let toolCallsGrouped = options.toolCallsGrouped ?? false;
    const paletteResolve = (): ThemePalette =>
        mode.startsWith("custom:")
            ? (customTheme?.base ?? systemAppearance())
            : mode === "system"
              ? systemAppearance()
              : (mode as ThemePalette);
    const resolve = (): AppearanceSnapshot => {
        customTheme = customThemeResolve();
        const palette = paletteResolve();
        return {
            mode,
            appearance: palette === "light" ? "light" : "dark",
            palette,
            ...(customTheme ? { customTheme } : {}),
            themes,
            ...(themeDecision ? { themeDecision } : {}),
            ...(themeDeviceOnly === undefined ? {} : { themeDeviceOnly }),
            scrollbarVisibility,
            avatarsAnimated,
            toolCallsGrouped,
        };
    };
    let snapshot = resolve();
    let systemUnsubscribe: (() => void) | undefined;
    let disposed = false;

    const publish = (): void => {
        const next = resolve();
        if (
            snapshot.mode === next.mode &&
            snapshot.palette === next.palette &&
            snapshot.customTheme === next.customTheme &&
            snapshot.themes === next.themes &&
            snapshot.themeDecision === next.themeDecision &&
            snapshot.themeDeviceOnly === next.themeDeviceOnly &&
            snapshot.scrollbarVisibility === next.scrollbarVisibility &&
            snapshot.avatarsAnimated === next.avatarsAnimated &&
            snapshot.toolCallsGrouped === next.toolCallsGrouped
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    // The platform is only worth observing while a subscriber exists and the
    // current mode actually resolves against it.
    const systemWatchSync = (): void => {
        const wanted =
            (mode === "system" || (mode.startsWith("custom:") && customTheme === undefined)) &&
            listeners.size > 0 &&
            !disposed;
        if (wanted && systemUnsubscribe === undefined) systemUnsubscribe = systemSubscribe(publish);
        else if (!wanted && systemUnsubscribe !== undefined) {
            systemUnsubscribe();
            systemUnsubscribe = undefined;
        }
    };

    const modeSet = (next: ThemeMode): void => {
        if (!modeSupported(next)) return;
        if (mode === next) return;
        mode = next;
        publish();
        systemWatchSync();
    };
    const modeSelect = (next: ThemeMode): void => {
        if (!modeSupported(next)) return;
        modeSet(next);
        options.onOutput?.({ type: "modeSelected", mode: next });
    };

    const store: AppearanceStore = {
        supportedModes,
        ...(options.locale ? { locale: options.locale } : {}),
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                // A platform change may have landed while nothing was listening.
                publish();
                systemWatchSync();
            }
            return () => {
                listeners.delete(listener);
                systemWatchSync();
            };
        },
        appearanceToggle() {
            const opposite = snapshot.appearance === "dark" ? "light" : "dark";
            if (toggleReturn !== undefined) {
                const target = toggleReturn;
                toggleReturn = undefined;
                modeSelect(target);
            } else {
                if (mode.startsWith("custom:") || mode === "midnight") toggleReturn = mode;
                modeSelect(opposite);
            }
        },
        appearanceSelect(next) {
            toggleReturn = undefined;
            modeSelect(next);
        },
        appearancePreview(next) {
            toggleReturn = undefined;
            modeSet(next);
        },
        themeDeviceOnlyUpdate(deviceOnly) {
            if (themeDeviceOnly === undefined || themeDeviceOnly === deviceOnly) return;
            themeDeviceOnly = deviceOnly;
            publish();
            options.onOutput?.({ type: "themeDeviceOnlyUpdated", deviceOnly });
        },
        scrollbarVisibilitySelect(next) {
            if (scrollbarVisibility === next) return;
            scrollbarVisibility = next;
            publish();
        },
        avatarsAnimatedUpdate(animated) {
            if (avatarsAnimated === animated) return;
            avatarsAnimated = animated;
            publish();
        },
        toolCallsGroupedUpdate(grouped) {
            if (toolCallsGrouped === grouped) return;
            toolCallsGrouped = grouped;
            publish();
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            listeners.clear();
            systemWatchSync();
        },
    };
    const writer: AppearanceWriter = {
        configReceived(config) {
            // The document keeps a saved theme as its scheme, so its own echo of
            // that scheme leaves the saved theme showing.
            const kept = mode.startsWith("custom:") && config.mode === hostModeOf(snapshot);
            if (!kept) mode = modeSupported(config.mode) ? config.mode : "system";
            scrollbarVisibility = config.scrollbarVisibility;
            toggleReturn = undefined;
            publish();
            systemWatchSync();
        },
        themeReceived(theme) {
            if (theme.library !== library) {
                library = theme.library;
                const options = library.map(libraryThemeOption);
                themes =
                    options.length === themes.length &&
                    options.every(
                        (option, index) =>
                            option.mode === themes[index]!.mode &&
                            option.label === themes[index]!.label,
                    )
                        ? themes
                        : options;
            }
            if (
                theme.decision?.level.kind !== themeDecision?.level.kind ||
                theme.decision?.defaultLabel !== themeDecision?.defaultLabel ||
                (theme.decision?.level.kind === "platform" &&
                    themeDecision?.level.kind === "platform" &&
                    theme.decision.level.platform !== themeDecision.level.platform)
            )
                themeDecision = theme.decision;
            themeDeviceOnly = theme.deviceOnly;
            // Midnight is this window's own dark, so a server's dark leaves it showing.
            const choice = theme.choice;
            if (
                choice !== undefined &&
                choice !== mode &&
                !(choice === "dark" && mode === "midnight")
            ) {
                toggleReturn = undefined;
                mode = choice;
            }
            publish();
            systemWatchSync();
        },
    };
    return { store, writer };
}

/**
 * The mode the host's config document and Chromium hear: a saved theme is
 * neither, so they hear its scheme, or `system` while its theme is missing.
 */
export function hostModeOf(
    snapshot: Pick<AppearanceSnapshot, "customTheme" | "mode">,
): "dark" | "light" | "midnight" | "system" {
    if (!snapshot.mode.startsWith("custom:"))
        return snapshot.mode as "dark" | "light" | "midnight" | "system";
    if (snapshot.customTheme === undefined) return "system";
    return snapshot.customTheme.base === "light" ? "light" : "dark";
}
