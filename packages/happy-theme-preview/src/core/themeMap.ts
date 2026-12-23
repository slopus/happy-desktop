import { colorLegible, inkReadable } from "happy-desktop-ui/src/colorLegible";
import { themeTints } from "happy-desktop-ui/src/themeTints";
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
    return { platform, source, tokens, issues };
}

/**
 * Every element the phone mockups paint: the role it stands for, and the token
 * each app paints it with (`null` where the app has no token for that role
 * yet). The mockup CSS reads them as `--el-<element>`.
 */
export const MOCKUP_ELEMENTS = {
    floor: {
        role: "groupped-background",
        ios: "Palette.background",
        android: "HappyColors.grouped.background",
    },
    rowText: {
        role: "text-secondary",
        ios: "Palette.rowText",
        android: "HappyColors.textSecondary",
    },
    rowTextActive: { role: "text", ios: "Palette.rowTextActive", android: "HappyColors.text" },
    rowSelected: {
        role: "surface-selected",
        ios: "Palette.rowSelected",
        android: "HappyColors.surfaceSelected",
    },
    sectionTitle: {
        role: "groupped-section-title",
        ios: "Palette.groupedSectionTitle",
        android: "HappyColors.grouped.sectionTitle",
    },
    chevron: {
        role: "groupped-chevron",
        ios: "Palette.groupedChevron",
        android: "HappyColors.grouped.chevron",
    },
    divider: { role: "divider", ios: "Palette.divider", android: "HappyColors.divider" },
    accent: { role: "text-link", ios: "Palette.textLink", android: "HappyColors.textLink" },
    statusConnected: {
        role: "status-connected",
        ios: "Palette.statusConnected",
        android: "HappyColors.status.connected",
    },
    headerBackground: {
        role: "header-background",
        ios: "Palette.headerBackground",
        android: "HappyColors.header.background",
    },
    headerTint: {
        role: "header-tint",
        ios: "Palette.headerTint",
        android: "HappyColors.header.tint",
    },
    chatGround: { role: "surface", ios: "Palette.surface", android: "HappyColors.surface" },
    agentText: { role: "agent-message-text", ios: null, android: "ChatColors.agentMessageText" },
    agentEvent: {
        role: "agent-event-text",
        ios: "Palette.agentEventText",
        android: "ChatColors.agentEventText",
    },
    userBubble: {
        role: "user-message-background",
        ios: "Palette.userBubble",
        android: "ChatColors.userMessageBackground",
    },
    userText: {
        role: "user-message-text",
        ios: "Palette.userMessageText",
        android: "ChatColors.userMessageText",
    },
    composerFill: {
        role: "input-background",
        ios: "Palette.inputBackground",
        android: "HappyColors.input.background",
    },
    composerText: {
        role: "input-text",
        ios: "Palette.inputText",
        android: "HappyColors.input.text",
    },
    composerPlaceholder: {
        role: "input-placeholder",
        ios: "Palette.inputPlaceholder",
        android: "HappyColors.input.placeholder",
    },
    sendFill: { role: "composer-send-background", ios: "Palette.composerSendFill", android: null },
    sendIcon: { role: "composer-send-icon", ios: "Palette.composerSendIcon", android: null },
    primaryFill: {
        role: "button-primary-background",
        ios: "Palette.primaryButton",
        android: "HappyColors.button.primaryBackground",
    },
    primaryInk: {
        role: "button-primary-tint",
        ios: "Palette.primaryButtonInk",
        android: "HappyColors.button.primaryTint",
    },
    settingsGround: {
        role: "surface",
        ios: "Palette.surface",
        android: "HappyColors.surface",
    },
    settingsCard: {
        role: "surface-high",
        ios: "Palette.groupedCard",
        android: "HappyColors.surfaceHigh",
    },
    settingsText: { role: "text", ios: "Palette.settingsText", android: "HappyColors.text" },
    settingsSecondary: {
        role: "text-secondary",
        ios: "Palette.settingsSecondary",
        android: "HappyColors.textSecondary",
    },
    settingsSeparator: {
        role: "divider",
        ios: "Palette.groupedSeparator",
        android: "HappyColors.divider",
    },
    destructive: {
        role: "text-destructive",
        ios: "Palette.settingsDestructive",
        android: "HappyColors.textDestructive",
    },
    switchOn: {
        role: "switch-track-active",
        ios: "Palette.switchOn",
        android: "HappyColors.switch.trackActive",
    },
    switchOff: {
        role: "switch-track-inactive",
        ios: null,
        android: "HappyColors.switch.trackInactive",
    },
    switchThumb: {
        role: "switch-thumb-active",
        ios: null,
        android: "HappyColors.switch.thumbActive",
    },
    codeGround: {
        role: "surface-high",
        ios: "Palette.toolCode",
        android: "HappyColors.surfaceHigh",
    },
    syntaxKeyword: {
        role: "syntax-keyword",
        ios: "Palette.syntaxKeyword",
        android: "ChatColors.syntaxKeyword",
    },
    syntaxString: {
        role: "syntax-string",
        ios: "Palette.syntaxString",
        android: "ChatColors.syntaxString",
    },
    syntaxComment: {
        role: "syntax-comment",
        ios: "Palette.syntaxComment",
        android: "ChatColors.syntaxComment",
    },
    syntaxDefault: {
        role: "syntax-default",
        ios: "Palette.syntaxDefault",
        android: "ChatColors.syntaxDefault",
    },
    diffAddedBg: {
        role: "diff-added-bg",
        ios: "DiffPalette.rowAdded",
        android: "ChatColors.diffAddedBg",
    },
    diffAddedText: {
        role: "diff-added-text",
        ios: "DiffPalette.addedText",
        android: "ChatColors.diffAddedText",
    },
    diffAddedMark: {
        role: "diff-added-border",
        ios: "DiffPalette.markerAdded",
        android: "ChatColors.diffAddedBorder",
    },
    diffRemovedBg: {
        role: "diff-removed-bg",
        ios: "DiffPalette.rowRemoved",
        android: "ChatColors.diffRemovedBg",
    },
    diffRemovedText: {
        role: "diff-removed-text",
        ios: "DiffPalette.removedText",
        android: "ChatColors.diffRemovedText",
    },
    diffRemovedMark: {
        role: "diff-removed-border",
        ios: "DiffPalette.markerRemoved",
        android: "ChatColors.diffRemovedBorder",
    },
    diffContextBg: { role: "diff-context-bg", ios: null, android: null },
    diffContextText: {
        role: "diff-context-text",
        ios: "DiffPalette.contextText",
        android: "ChatColors.diffContextText",
    },
} as const satisfies Record<string, { role: string; ios: string | null; android: string | null }>;

/**
 * The person's own bubble on a phone: the theme's `user-message-*` pair when it sets
 * one, else the apps' blue; black or white words, whichever reads, on a bubble set
 * without them. Its time and ticks are the words' ink at three quarters.
 */
export function ownBubbleColors(theme: Theme): { fill: string; text: string; meta: string } {
    const own = theme.colors["user-message-background"];
    const text = theme.colors["user-message-text"] ?? (own ? inkReadable(own) : "#ffffff");
    return {
        fill: own ?? "#006ee6",
        text,
        meta: `color-mix(in srgb, ${text} 75%, transparent)`,
    };
}

/**
 * The phones' compose button: `fab-*` when the theme sets them, else `button` and its
 * icon, the app's own. An icon left out on a set button is black or white, whichever reads.
 */
export function composeColors(
    theme: Theme,
    button: { fill: string; icon: string },
): { fill: string; icon: string } {
    const fill = theme.colors["fab-background"];
    return {
        fill: fill ?? button.fill,
        icon: theme.colors["fab-icon"] ?? (fill ? inkReadable(fill) : button.icon),
    };
}

/** People's names in their bubbles, the same seven in every app, and the iPhone's for an agent. */
const PERSON_NAMES = {
    light: ["#b93a32", "#9c530f", "#7a4fc0", "#26763a", "#17748a", "#2768b3", "#b03c78"],
    dark: ["#ff8a80", "#ffb067", "#b79cff", "#7bd88f", "#5fd4e3", "#7dbbff", "#ff8fcb"],
} as const;
const AGENT_NAME = { light: "#7c3aed", dark: "#b794f6" } as const;

/**
 * A channel among people, where every message is a bubble on a wallpaper, as each app
 * paints it: its three roles, or the ones they follow when a theme leaves them out
 * (happy-cluster's `docs/themes/README.md`), with the names' fixed hues moved towards
 * the bubble's words only as far as they need to read on it.
 */
export function channelColors(theme: Theme) {
    const { base, colors } = theme;
    const dark = base === "dark";
    const role = (name: string) => colors[name] ?? roleDefault(name, base) ?? "#ff00ff";
    const ground =
        colors["channel-background"] ??
        themeRole(theme, "groupped-background") ??
        role("channel-background");
    const people =
        colors["incoming-message-background"] ??
        (dark ? colors["surface-highest"] : undefined) ??
        themeRole(theme, "surface");
    const bubble = people ?? role("incoming-message-background");
    const agentBubble =
        colors["agent-message-background"] ?? people ?? role("agent-message-background");
    return {
        ground,
        doodle: `color-mix(in srgb, ${role("text")} ${dark ? 9 : 8}%, ${ground})`,
        bubble,
        agentBubble,
        text: role("text"),
        agentText: role("agent-message-text"),
        meta: role("text-secondary"),
        agentName: colorLegible(AGENT_NAME[base], agentBubble, role("agent-message-text"), 4.5),
        personNames: PERSON_NAMES[base].map((name) =>
            colorLegible(name, bubble, role("text"), 4.5),
        ),
        pill: `color-mix(in srgb, ${bubble} 80%, transparent)`,
        depth: dark ? "0 1px 0 rgb(0 0 0 / 0.35)" : "0 1px 1px rgb(0 0 0 / 0.08)",
    } as const;
}

export type MockupElement = keyof typeof MOCKUP_ELEMENTS;

export type MockupColor = {
    readonly color: string;
    /** The role that decided it, or none for a token the app keeps fixed. */
    readonly role: string;
    /** How the colour was reached, for the contrast report. */
    readonly via: "theme" | "token" | "role default";
    /** The app's token, or none when the app has no token for this role yet. */
    readonly token?: string;
};

/** What a theme gives a role: its own colour, or the tint every app takes from its grounds. */
export function themeRole({ base, colors }: Theme, role: string): string | undefined {
    const tints: Readonly<Record<string, string | undefined>> = themeTints(
        colors,
        base === "light",
    );
    return colors[role] ?? tints[role];
}

/**
 * One element's colour as the app paints it: the theme's colour for the role
 * the app's token comes from, when the theme names it; else the token's own
 * value for the base; else the role's default for the base.
 */
export function mockupColor(element: MockupElement, theme: Theme, map: ThemeMap): MockupColor {
    const spec = MOCKUP_ELEMENTS[element];
    const name = spec[map.platform];
    const token = name === null ? undefined : map.tokens[name];
    const role = token?.role ?? spec.role;
    const tokenName = token ? (name ?? undefined) : undefined;
    const themed = themeRole(theme, role);
    if (themed) return { color: themed, role, via: "theme", token: tokenName };
    const own = token?.[theme.base];
    if (own) return { color: own, role, via: "token", token: tokenName };
    return { color: roleDefault(role, theme.base) ?? "#ff00ff", role, via: "role default" };
}

export function mockupColors(theme: Theme, map: ThemeMap): Record<MockupElement, MockupColor> {
    const colors = {} as Record<MockupElement, MockupColor>;
    for (const element of Object.keys(MOCKUP_ELEMENTS) as MockupElement[])
        colors[element] = mockupColor(element, theme, map);
    return colors;
}

/**
 * The roles a mockup paints that the app's map gives no token, so the mockup
 * draws them from the role itself. Not an error: the app has not themed them yet.
 */
export function mockupRolesWithoutToken(map: ThemeMap): readonly string[] {
    const roles = new Set<string>();
    for (const spec of Object.values(MOCKUP_ELEMENTS)) {
        const name = spec[map.platform];
        if (name === null || !map.tokens[name]) roles.add(spec.role);
    }
    return [...roles].sort();
}
