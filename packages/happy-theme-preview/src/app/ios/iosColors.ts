import { composeColors, ownBubbleColors, themeRole, type ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";

/**
 * The iOS app's colour tokens the replica paints, by their Swift names (happy
 * `packages/happy-ios/Sources/HappyLayout`). A `Palette.*` token the app tags
 * with a role is read from the role → token map (`theme-map.ios.json`), so it
 * follows the theme exactly as `UIColor(token)` does: the theme's colour for
 * that role when set, else the token's own light or dark value. The rest are
 * colours the app keeps fixed (iOS's system colours and
 * controls), with the values their declaration or UIKit states.
 */
const MAPPED = [
    "Palette.surface",
    "Palette.groupedCard",
    "Palette.groupedSeparator",
    "Palette.settingsSecondary",
    "Palette.settingsText",
    "Palette.rowText",
    "Palette.rowTextActive",
    "Palette.headerTint",
    "Palette.text",
    "Palette.textSecondary",
    "Palette.inputPlaceholder",
    "Palette.surfaceHighest",
    "Palette.gitAddedText",
    "Palette.gitRemovedText",
    "Palette.syntaxKeyword",
    "Palette.syntaxString",
    "Palette.syntaxComment",
    "Palette.syntaxDefault",
    "Palette.syntaxBracket1",
] as const;

const FIXED = {
    // MessagingTokens.swift `bubbleDepth`.
    "Palette.bubbleDepth": ["#00000014", "#00000059"],
    // SettingsTokens.swift: the tiles under a row's white glyph.
    "Palette.settingsTileOrange": ["#ff9500", "#ff9500"],
    "Palette.settingsTileIndigo": ["#5856d6", "#5856d6"],
    "Palette.settingsTilePurple": ["#af52de", "#af52de"],
    "Palette.settingsTileBlue": ["#007aff", "#007aff"],
    "Palette.settingsGlyph": ["#ffffff", "#ffffff"],
    // UISwitch's own colours, and UISearchBar's placeholder.
    "UIKit.switchOn": ["#34c759", "#30d158"],
    "UIKit.switchOff": ["#3c3c434c", "#787880b0"],
    "UIKit.switchThumb": ["#ffffff", "#ffffff"],
    "UIKit.placeholder": ["#3c3c4399", "#ebebf599"],
    // The bar's and the dock's glyphs on glass: UIKit draws them in its own
    // label colour on a dark base, whatever the theme (references/ios, Gruvbox).
    "UIKit.barGlyph": ["#18171c", "#ffffff"],
    "UIKit.dockGlyph": ["#000000", "#ffffff"],
} as const satisfies Record<string, readonly [light: string, dark: string]>;

/** MessagingTokens.swift: the person's own bubble (`ownBubbleColors`). */
const OWN_BUBBLE = {
    "Palette.ownBubble": "fill",
    "Palette.ownBubbleText": "text",
    "Palette.ownBubbleMeta": "meta",
} as const;

/** DesignTokens.swift: home's compose (`composeColors`), the primary button's colours by default. */
const COMPOSE = { "Palette.composeFill": "fill", "Palette.composeInk": "icon" } as const;

export type IosToken =
    | (typeof MAPPED)[number]
    | keyof typeof FIXED
    | keyof typeof OWN_BUBBLE
    | keyof typeof COMPOSE;
export const IOS_TOKENS: readonly IosToken[] = [
    ...MAPPED,
    ...(Object.keys(FIXED) as (keyof typeof FIXED)[]),
    ...(Object.keys(OWN_BUBBLE) as (keyof typeof OWN_BUBBLE)[]),
    ...(Object.keys(COMPOSE) as (keyof typeof COMPOSE)[]),
];

/** A token's colour under `theme`, as the iOS app resolves it. */
export function iosColors(theme: Theme, map: ThemeMap): (token: IosToken) => string {
    const own = ownBubbleColors(theme);
    const mappedColor = (token: string) => {
        const mapped = map.tokens[token];
        const color = mapped && (themeRole(theme, mapped.role) ?? mapped[theme.base]);
        if (!color) throw new Error(`iOS replica: ${token} is not in ${map.source}`);
        return color;
    };
    const compose = composeColors(theme, {
        fill: mappedColor("Palette.primaryButton"),
        icon: mappedColor("Palette.primaryButtonInk"),
    });
    return (token) => {
        if (token in COMPOSE) return compose[COMPOSE[token as keyof typeof COMPOSE]];
        if (token in OWN_BUBBLE) return own[OWN_BUBBLE[token as keyof typeof OWN_BUBBLE]];
        if (token in FIXED) {
            const [light, dark] = FIXED[token as keyof typeof FIXED];
            return theme.base === "light" ? light : dark;
        }
        return mappedColor(token);
    };
}
