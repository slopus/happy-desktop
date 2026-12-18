import type { ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";

/**
 * The iOS app's colour tokens the replica paints, by their Swift names (happy
 * `packages/happy-ios/Sources/HappyLayout`). A `Palette.*` token the app tags
 * with a role is read from the role → token map (`theme-map.ios.json`), so it
 * follows the theme exactly as `UIColor(token)` does: the theme's colour for
 * that role when set, else the token's own light or dark value. The rest are
 * colours the app keeps fixed (its own blue bubble, iOS's system colours and
 * controls), with the values their declaration or UIKit states.
 */
const MAPPED = [
    "Palette.surface",
    "Palette.groupedCard",
    "Palette.groupedSeparator",
    "Palette.settingsSecondary",
    "Palette.settingsGround",
    "Palette.settingsCard",
    "Palette.settingsSeparator",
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
    // Home dock's compose: the round primary button and its glyph.
    "Palette.roundButtonFill",
    "Palette.roundButtonText",
] as const;

const FIXED = {
    // MessagingTokens.swift: the person's own bubble stays the app's blue.
    "Palette.ownBubble": ["#006ee6", "#006ee6"],
    "Palette.ownBubbleText": ["#ffffff", "#ffffff"],
    "Palette.ownBubbleMeta": ["#ffffffbf", "#ffffffbf"],
    // MessagingTokens.swift `bubbleDepth`.
    "Palette.bubbleDepth": ["#00000014", "#00000059"],
    // ComposerTokens.swift.
    "Palette.composerFrostedOverlay": ["#f2f2f5f0", "#232428f0"],
    "Palette.composerRim": ["#00000014", "#ffffff17"],
    "UIKit.composerControl": ["#ffffff", "#36373c"],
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

export type IosToken = (typeof MAPPED)[number] | keyof typeof FIXED;
export const IOS_TOKENS: readonly IosToken[] = [
    ...MAPPED,
    ...(Object.keys(FIXED) as (keyof typeof FIXED)[]),
];

/** A token's colour under `theme`, as the iOS app resolves it. */
export function iosColors(theme: Theme, map: ThemeMap): (token: IosToken) => string {
    return (token) => {
        if (token in FIXED) {
            const [light, dark] = FIXED[token as keyof typeof FIXED];
            return theme.base === "light" ? light : dark;
        }
        const mapped = map.tokens[token];
        const color = mapped && (theme.colors[mapped.role] ?? mapped[theme.base]);
        if (!color) throw new Error(`iOS replica: ${token} is not in ${map.source}`);
        return color;
    };
}
