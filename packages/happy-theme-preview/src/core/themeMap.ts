import { roleDefault, THEME_ROLE_NAMES } from "./roles";
import { THEME_COLOR } from "./themeValidate";
import type { Theme } from "./themeValidate";

/**
 * A client's role → token map (`theme-map.<platform>.json`), which says which
 * of the app's own colour tokens each role paints, with the token's own light
 * and dark values. The phone mockups read it to paint each element as that app
 * would:
 *
 *     { "version": 1, "platform": "ios",
 *       "roles": { "<role>": { "tokens": ["Palette.background", …], "light": "#…", "dark": "#…" } } }
 *
 * An entry of `tokens` may also be `{ "name", "light", "dark" }` when that
 * token's own values differ from its role entry's.
 */
export type MockupPlatform = "ios" | "android";

export type ThemeMapToken = {
    readonly role: string;
    readonly light?: string;
    readonly dark?: string;
};

export type ThemeMap = {
    readonly platform: MockupPlatform;
    /** Where it was read from, for the panel label. */
    readonly source: string;
    /** A stand-in shipped with the harness until the app exports its own. */
    readonly placeholder: boolean;
    readonly tokens: Readonly<Record<string, ThemeMapToken>>;
    /** Entries that could not be read; the rest still apply. */
    readonly issues: readonly string[];
};

export function themeMapRead(
    document: unknown,
    platform: MockupPlatform,
    source: string,
): ThemeMap {
    const issues: string[] = [];
    const tokens: Record<string, ThemeMapToken> = {};
    const root =
        typeof document === "object" && document !== null && !Array.isArray(document)
            ? (document as Record<string, unknown>)
            : {};
    const hex = (value: unknown) =>
        typeof value === "string" && THEME_COLOR.test(value) ? value.toLowerCase() : undefined;
    const roles = root.roles;
    if (typeof roles !== "object" || roles === null || Array.isArray(roles))
        issues.push(`${source}: has no "roles" object`);
    else
        for (const [role, entry] of Object.entries(roles as Record<string, unknown>)) {
            if (!THEME_ROLE_NAMES.has(role)) {
                issues.push(`${source}: roles.${role} is not a theme role; ignored`);
                continue;
            }
            const roleEntry = (entry ?? {}) as Record<string, unknown>;
            const list = Array.isArray(roleEntry.tokens) ? roleEntry.tokens : [];
            for (const token of list) {
                if (typeof token === "string") {
                    tokens[token] = {
                        role,
                        light: hex(roleEntry.light),
                        dark: hex(roleEntry.dark),
                    };
                } else if (
                    typeof token === "object" &&
                    token !== null &&
                    typeof token.name === "string"
                ) {
                    tokens[token.name] = {
                        role,
                        light: hex(token.light) ?? hex(roleEntry.light),
                        dark: hex(token.dark) ?? hex(roleEntry.dark),
                    };
                } else
                    issues.push(`${source}: roles.${role}.tokens has an unreadable entry; ignored`);
            }
        }
    return { platform, source, placeholder: root.placeholder === true, tokens, issues };
}

/**
 * Every element the phone mockups paint, with the token each app paints it
 * with and the role it falls back to when the app's map does not name that
 * token. The mockup CSS reads them as `--el-<element>`.
 */
export const MOCKUP_ELEMENTS = {
    floor: {
        role: "groupped-background",
        ios: "Palette.background",
        android: "grouped.background",
    },
    rowText: { role: "text-secondary", ios: "Palette.rowText", android: "textSecondary" },
    rowTextActive: { role: "text", ios: "Palette.rowTextActive", android: "text" },
    rowSelected: {
        role: "surface-selected",
        ios: "Palette.rowSelected",
        android: "surfaceSelected",
    },
    sectionTitle: {
        role: "groupped-section-title",
        ios: "Palette.groupedSectionTitle",
        android: "grouped.sectionTitle",
    },
    chevron: {
        role: "groupped-chevron",
        ios: "Palette.groupedChevron",
        android: "grouped.chevron",
    },
    divider: { role: "divider", ios: "Palette.divider", android: "divider" },
    accent: { role: "text-link", ios: "Palette.textLink", android: "textLink" },
    statusConnected: {
        role: "status-connected",
        ios: "Palette.statusConnected",
        android: "status.connected",
    },
    headerBackground: {
        role: "header-background",
        ios: "Palette.headerBackground",
        android: "header.background",
    },
    headerTint: { role: "header-tint", ios: "Palette.headerTint", android: "header.tint" },
    chatGround: { role: "surface", ios: "Palette.surface", android: "surface" },
    agentText: {
        role: "agent-message-text",
        ios: "Palette.text",
        android: "chat.agentMessageText",
    },
    agentEvent: {
        role: "agent-event-text",
        ios: "Palette.agentEventText",
        android: "chat.agentEventText",
    },
    userBubble: {
        role: "user-message-background",
        ios: "Palette.userBubble",
        android: "chat.userMessageBackground",
    },
    userText: {
        role: "user-message-text",
        ios: "Palette.userMessageText",
        android: "chat.userMessageText",
    },
    composerFill: {
        role: "input-background",
        ios: "Palette.inputBackground",
        android: "input.background",
    },
    composerText: { role: "input-text", ios: "Palette.inputText", android: "input.text" },
    composerPlaceholder: {
        role: "input-placeholder",
        ios: "Palette.inputPlaceholder",
        android: "input.placeholder",
    },
    sendFill: {
        role: "composer-send-background",
        ios: "Palette.composerSendFill",
        android: "composer.sendBackground",
    },
    sendIcon: {
        role: "composer-send-icon",
        ios: "Palette.composerSendIcon",
        android: "composer.sendIcon",
    },
    primaryFill: {
        role: "button-primary-background",
        ios: "Palette.primaryButton",
        android: "button.primaryBackground",
    },
    primaryInk: {
        role: "button-primary-tint",
        ios: "Palette.primaryButtonInk",
        android: "button.primaryTint",
    },
    settingsGround: {
        role: "groupped-background",
        ios: "Palette.settingsGround",
        android: "grouped.background",
    },
    settingsCard: { role: "surface", ios: "Palette.settingsCard", android: "surface" },
    settingsText: { role: "text", ios: "Palette.settingsText", android: "text" },
    settingsSecondary: {
        role: "text-secondary",
        ios: "Palette.settingsSecondary",
        android: "textSecondary",
    },
    settingsSeparator: { role: "divider", ios: "Palette.settingsSeparator", android: "divider" },
    destructive: {
        role: "text-destructive",
        ios: "Palette.settingsDestructive",
        android: "textDestructive",
    },
    switchOn: {
        role: "switch-track-active",
        ios: "Palette.switchTrackActive",
        android: "switch.trackActive",
    },
    switchOff: {
        role: "switch-track-inactive",
        ios: "Palette.switchTrackInactive",
        android: "switch.trackInactive",
    },
    switchThumb: {
        role: "switch-thumb-active",
        ios: "Palette.switchThumbActive",
        android: "switch.thumbActive",
    },
    codeGround: { role: "surface-high", ios: "Palette.surfaceHigh", android: "surfaceHigh" },
    syntaxKeyword: {
        role: "syntax-keyword",
        ios: "Palette.syntaxKeyword",
        android: "syntax.keyword",
    },
    syntaxString: { role: "syntax-string", ios: "Palette.syntaxString", android: "syntax.string" },
    syntaxComment: {
        role: "syntax-comment",
        ios: "Palette.syntaxComment",
        android: "syntax.comment",
    },
    syntaxDefault: {
        role: "syntax-default",
        ios: "Palette.syntaxDefault",
        android: "syntax.default",
    },
    diffAddedBg: { role: "diff-added-bg", ios: "Palette.diffRowAdded", android: "diff.addedBg" },
    diffAddedText: { role: "diff-added-text", ios: "Palette.diffText", android: "diff.addedText" },
    diffAddedMark: {
        role: "diff-added-border",
        ios: "Palette.diffMarkerAdded",
        android: "diff.addedBorder",
    },
    diffRemovedBg: {
        role: "diff-removed-bg",
        ios: "Palette.diffRowRemoved",
        android: "diff.removedBg",
    },
    diffRemovedText: {
        role: "diff-removed-text",
        ios: "Palette.diffText",
        android: "diff.removedText",
    },
    diffRemovedMark: {
        role: "diff-removed-border",
        ios: "Palette.diffMarkerRemoved",
        android: "diff.removedBorder",
    },
    diffContextBg: {
        role: "diff-context-bg",
        ios: "Palette.surfaceHigh",
        android: "diff.contextBg",
    },
    diffContextText: {
        role: "diff-context-text",
        ios: "Palette.diffSectionText",
        android: "diff.contextText",
    },
} as const satisfies Record<string, { role: string; ios: string; android: string }>;

export type MockupElement = keyof typeof MOCKUP_ELEMENTS;

export type MockupColor = {
    readonly color: string;
    /** The role that decided it, or none for a token the app keeps fixed. */
    readonly role: string;
    /** How the colour was reached, for the contrast report. */
    readonly via: "theme" | "token" | "role default";
};

/**
 * One element's colour as the app paints it: the theme's colour for the role
 * the app's token comes from, when the theme names it; else the token's own
 * value for the base; else the role's default for the base.
 */
export function mockupColor(element: MockupElement, theme: Theme, map: ThemeMap): MockupColor {
    const spec = MOCKUP_ELEMENTS[element];
    const token = map.tokens[spec[map.platform]];
    const role = token?.role ?? spec.role;
    const themed = theme.colors[role];
    if (themed) return { color: themed, role, via: "theme" };
    const own = token?.[theme.base];
    if (own) return { color: own, role, via: "token" };
    return { color: roleDefault(role, theme.base) ?? "#ff00ff", role, via: "role default" };
}

export function mockupColors(theme: Theme, map: ThemeMap): Record<MockupElement, MockupColor> {
    const colors = {} as Record<MockupElement, MockupColor>;
    for (const element of Object.keys(MOCKUP_ELEMENTS) as MockupElement[])
        colors[element] = mockupColor(element, theme, map);
    return colors;
}
