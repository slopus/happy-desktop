import { createContext, type CSSProperties, type ReactNode } from "react";
import type { CustomTheme, ThemeColorRole, ThemeMode } from "happy-desktop-state";
import { AvatarsAnimatedContext } from "./AvatarPlaceholder";
import { ToolCallsGroupedContext } from "./AgentToolSection";
import { useDevicePixelRatio } from "./devicePixelRatio";

export type { ThemeMode };
export type ScrollbarVisibility = "always" | "automatic";

/** Resolved scheme for paired artwork; system remains a native media query. */
export const ThemeAppearanceContext = createContext<"dark" | "light" | "system" | undefined>(
    undefined,
);

export type ThemeScopeProps = {
    children: ReactNode;
    mode: ThemeMode;
    /**
     * The saved theme a `custom:<id>` mode renders; the system palette when
     * absent, as for a theme missing from the library.
     */
    customTheme?: CustomTheme;
    scrollbarVisibility?: ScrollbarVisibility;
    /** Animated avatars: placeholders move as their shaders instead of showing their stills. */
    avatarsAnimated?: boolean;
    /** Group tool calls: a run of tool calls is one transcript line. */
    toolCallsGrouped?: boolean;
};

/**
 * Applies one user-selected appearance to a stable product subtree while
 * retaining the system palette when no explicit override is selected. The
 * saved theme is its base palette's class with the replaced roles declared on
 * the same element, so every descendant inherits them as it would the base.
 *
 * The scope also declares the window's device pixel, `--happy-device-pixel`,
 * kept current through page zoom and screen moves. Tiny geometry that has to
 * land on whole device pixels at every zoom — the braille spinner's dots, the
 * close cross and the boxes it is centred in — rounds to it.
 */
export function ThemeScope(props: ThemeScopeProps) {
    const custom = props.mode.startsWith("custom:");
    const palette = custom
        ? (props.customTheme?.base ?? "system")
        : (props.mode as "dark" | "light" | "midnight" | "system");
    const colors = custom ? props.customTheme?.colors : undefined;
    const devicePixel = 1 / useDevicePixelRatio();
    return (
        <ThemeAppearanceContext value={palette === "midnight" ? "dark" : palette}>
            <AvatarsAnimatedContext value={props.avatarsAnimated ?? false}>
                <ToolCallsGroupedContext value={props.toolCallsGrouped ?? false}>
                    <div
                        className={
                            palette === "system"
                                ? "happy-theme-scope"
                                : `happy-theme-scope happy-theme-${palette}`
                        }
                        data-happy-desktop-ui="theme-scope"
                        data-scrollbar-visibility={props.scrollbarVisibility ?? "automatic"}
                        style={
                            {
                                "--happy-device-pixel": `${devicePixel}px`,
                                ...(colors ? themeColorsStyle(colors) : null),
                            } as CSSProperties
                        }
                    >
                        {props.children}
                    </div>
                </ToolCallsGroupedContext>
            </AvatarsAnimatedContext>
        </ThemeAppearanceContext>
    );
}

function themeColorsStyle(colors: CustomTheme["colors"]): CSSProperties {
    const style: Record<string, string> = {};
    for (const [role, value] of Object.entries(colors) as [ThemeColorRole, string][])
        style[`--${role}`] = value;
    // The reader's own bubbles paint from the messaging colours, which are not
    // roles; a theme that recolours the person's bubbles recolours those too.
    if (colors["user-message-background"])
        style["--happy-messaging-own-background"] = colors["user-message-background"];
    if (colors["user-message-text"])
        style["--happy-messaging-own-text"] = colors["user-message-text"];
    // The window as cards (shell-cards.css) paints the sidebar's ground and the
    // side pane from shell colours, which are not roles either: the floor is
    // the ground, and the side pane a shade back from the panel towards it.
    if (colors["groupped-background"])
        style["--happy-shell-ground"] = colors["groupped-background"];
    if (colors.surface || colors["groupped-background"])
        style["--happy-shell-card-side"] =
            "color-mix(in srgb, var(--surface) 85%, var(--happy-shell-ground))";
    return style;
}
