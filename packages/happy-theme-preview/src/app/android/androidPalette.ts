import { roleDefault } from "../../core/roles";
import { composeColors, ownBubbleColors, themeRole, type ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";

/**
 * The Android app's colours for one theme, as `ThemeRoleMap.themed` builds
 * them (happy-android `ui/theme/ThemeRoleMap.kt`): each token the theme's
 * colour for the role it comes from, else the token's own value for the base
 * from `theme-map.android.json`. The screens read them as `--a-<name>`.
 */
export const ANDROID_TOKENS = {
    text: "HappyColors.text",
    textSecondary: "HappyColors.textSecondary",
    textLink: "HappyColors.textLink",
    surface: "HappyColors.surface",
    surfaceHigh: "HappyColors.surfaceHigh",
    surfaceHighest: "HappyColors.surfaceHighest",
    divider: "HappyColors.divider",
    groupedBackground: "HappyColors.grouped.background",
    groupedSectionTitle: "HappyColors.grouped.sectionTitle",
    statusConnected: "HappyColors.status.connected",
    switchTrackActive: "HappyColors.switch.trackActive",
    switchTrackInactive: "HappyColors.switch.trackInactive",
    switchThumbActive: "HappyColors.switch.thumbActive",
    agentMessageText: "ChatColors.agentMessageText",
    syntaxKeyword: "ChatColors.syntaxKeyword",
    syntaxString: "ChatColors.syntaxString",
    syntaxComment: "ChatColors.syntaxComment",
    syntaxDefault: "ChatColors.syntaxDefault",
    syntaxBracket1: "ChatColors.syntaxBrackets[0]",
    gitAdded: "ChatColors.gitAdded",
    gitRemoved: "ChatColors.gitRemoved",
} as const;

export type AndroidToken = keyof typeof ANDROID_TOKENS;

export function androidPalette(theme: Theme, map: ThemeMap): Record<AndroidToken, string> {
    const palette = {} as Record<AndroidToken, string>;
    for (const [key, name] of Object.entries(ANDROID_TOKENS) as [AndroidToken, string][]) {
        const token = map.tokens[name];
        const role = token?.role;
        palette[key] =
            (role && themeRole(theme, role)) ??
            token?.[theme.base] ??
            (role && roleDefault(role, theme.base)) ??
            "#ff00ff";
    }
    return palette;
}

/**
 * The compose button (`ComposeFabTokens`) and the reader's own bubble (`OwnPeerBubble`), which
 * follow the theme by their own rules (`composeColors`, `ownBubbleColors`), and what the
 * app draws in fixed colours, never from a role: the unread dot (`UnreadDotColor`), home's tile
 * tints (`RowTile`), settings' tiles (`SettingsTiles`) and the glass
 * (tinted with the theme's input; `GlassColors.of`, `GlassSpec`).
 */
export function androidFixed(theme: Theme, map: ThemeMap) {
    const dark = theme.base === "dark";
    const own = ownBubbleColors(theme);
    const palette = androidPalette(theme, map);
    const compose = composeColors(theme, { fill: palette.surfaceHighest, icon: palette.text });
    return {
        composeFill: compose.fill,
        composeIcon: compose.icon,
        ownBubble: own.fill,
        ownBubbleText: own.text,
        ownBubbleMeta: own.meta,
        ownBubbleDepth: dark ? "rgb(0 0 0 / 0.35)" : "rgb(0 0 0 / 0.08)",
        unreadDot: "#007aff",
        purpleInk: dark ? "#bf5af2" : "#a347d6",
        purpleFill: dark ? "#bf5af233" : "#af52de1f",
        tileOrange: "#ff9500",
        tilePurple: "#af52de",
        glassTint: `color-mix(in srgb, ${themeRole(theme, "input-background") ?? (dark ? "#2c2c2e" : "#f2f2f4")} ${dark ? 85 : 84.7}%, transparent)`,
        glassEdge: dark ? "rgb(255 255 255 / 0.125)" : "rgb(0 0 0 / 0.09)",
    };
}
