import { createContext, type CSSProperties, type ReactNode } from "react";
import type { CustomTheme, ThemeColorRole, ThemeMode } from "happy-desktop-state";
import { AvatarsAnimatedContext } from "./AvatarPlaceholder";
import { ToolCallsGroupedContext } from "./AgentToolSection";
import { useDevicePixelRatio } from "./devicePixelRatio";
import { colorLegible, inkReadable } from "./colorLegible";
import { themeTints } from "./themeTints";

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
                                ...(colors ? themeColorsStyle(colors, palette) : null),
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

/** People's names and the read mark, as theme.css has them in light and dark. */
const PERSON_NAMES = {
    light: ["#b93a32", "#9c530f", "#7a4fc0", "#26763a", "#17748a", "#2768b3", "#b03c78"],
    dark: ["#ff8a80", "#ffb067", "#b79cff", "#7bd88f", "#5fd4e3", "#7dbbff", "#ff8fcb"],
} as const;
const OWN_READ = "#8ff5c4";

function themeColorsStyle(
    colors: CustomTheme["colors"],
    base: "dark" | "light" | "midnight" | "system",
): CSSProperties {
    const light = base === "light";
    const style: Record<string, string> = {};
    // Grounds and fills it leaves out are tinted from those it sets.
    const tints = themeTints(colors, light);
    for (const [role, value] of Object.entries({ ...tints, ...colors }) as [
        ThemeColorRole,
        string,
    ][])
        style[`--${role}`] = value;
    const ink = light ? "#000000" : "#ffffff";
    // Light's own send button is black with a white arrow. A disc the theme
    // sets or tints without an arrow takes whichever of the two reads on it.
    const send = colors["composer-send-background"] ?? tints["composer-send-background"];
    if (light && send && !colors["composer-send-icon"])
        style["--composer-send-icon"] = inkReadable(send);
    // The reader's own bubbles paint from the messaging colours, which are not
    // roles; a theme that recolours the person's bubbles recolours those too.
    // Words it leaves out on such a bubble are black or white, whichever reads.
    const own = colors["user-message-background"];
    const ownText = colors["user-message-text"] ?? (own ? inkReadable(own) : undefined);
    if (own) {
        style["--happy-messaging-own-background"] = own;
        style["--happy-messaging-own-read"] = colorLegible(OWN_READ, own, ownText ?? ink, 3);
    }
    if (ownText) style["--happy-messaging-own-text"] = ownText;
    // The bubbles and wallpaper among people, where a theme leaves their roles
    // out: the surfaces it does set, as iOS and Android fall back.
    const incoming =
        colors["incoming-message-background"] ??
        (light ? undefined : colors["surface-highest"]) ??
        colors.surface ??
        tints.surface;
    const agent = colors["agent-message-background"] ?? incoming;
    const floor = colors["groupped-background"] ?? tints["groupped-background"];
    const channel = colors["channel-background"] ?? floor;
    if (agent) style["--agent-message-background"] = agent;
    if (incoming) {
        style["--incoming-message-background"] = incoming;
        PERSON_NAMES[light ? "light" : "dark"].forEach((name, index) => {
            style[`--happy-person-name-${index}`] = colorLegible(
                name,
                incoming,
                colors.text ?? ink,
                4.5,
            );
        });
    }
    if (channel) {
        style["--channel-background"] = channel;
        style["--happy-messaging-wallpaper-ink"] =
            `color-mix(in srgb, var(--text) ${light ? 8 : 9}%, var(--channel-background))`;
    }
    // Cards are not a role: on a dark base they are a fixed grey a step above
    // the panel, which a tinted panel needs in its own hue. In light they are
    // the panel itself.
    if (floor && !light)
        style["--gen-ui-card"] = "color-mix(in srgb, var(--text) 4%, var(--surface))";
    // In dark a Gen UI card's primary button is the theme's own primary where it
    // sets one, exactly as it says, and else the inverse pair. The words a theme
    // leaves out are black or white, whichever reads on the fill it does set.
    const primary = light ? undefined : colors["button-primary-background"];
    if (primary) {
        style["--gen-ui-button-primary-background"] = primary;
        style["--gen-ui-button-primary-tint"] =
            colors["button-primary-tint"] ?? inkReadable(primary);
    } else if (base === "dark") {
        const fill = colors["surface-inverse"];
        const words = colors["text-inverse"];
        if (fill && !words) style["--gen-ui-button-primary-tint"] = inkReadable(fill);
        // Light words alone would vanish on dark's own light fill.
        if (words && !fill && inkReadable(words) === "#000000")
            style["--gen-ui-button-primary-tint"] = "#000000";
    }
    // The window as cards (shell-cards.css) paints the sidebar's ground and the
    // side pane from shell colours, which are not roles either: the floor is
    // the ground, and the side pane a shade back from the panel towards it.
    if (floor) {
        style["--happy-shell-ground"] = floor;
        style["--happy-shell-card-side"] =
            "color-mix(in srgb, var(--surface) 85%, var(--happy-shell-ground))";
    }
    return style;
}
