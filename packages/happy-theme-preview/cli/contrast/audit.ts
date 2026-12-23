import { PNG } from "pngjs";
import { androidFixed, ANDROID_TOKENS } from "../../src/app/android/androidPalette";
import type { CollectedElement } from "../../src/app/contrastCollect";
import { IOS_TOKENS } from "../../src/app/ios/iosColors";
import {
    auditScreen,
    type AuditElement,
    type AuditResult,
    type Raster,
} from "../../src/core/audit";
import type { ContrastLevel } from "../../src/core/contrast";
import { themeBuiltIn } from "../../src/core/palette";
import type { PanelInput, PreviewInput } from "../../src/core/previewInput";
import { THEME_ROLE_NAMES } from "../../src/core/roles";
import type { ThemeMap } from "../../src/core/themeMap";
import type { Theme } from "../../src/core/themeValidate";
import { SCREENS, type ContrastPlatform, type RenderSession } from "./session";

/**
 * One measured element of one screen, with how it compares to the base's
 * defaults: a level the base's defaults fail too, for the same element, is
 * the base's, not the theme's (the report says when the theme made it worse).
 */
export type ContrastFinding = AuditResult & {
    readonly platform: ContrastPlatform;
    readonly screen: string;
    /** The same element's ratio under the base's defaults, when it is drawn there too. */
    readonly baseRatio?: number;
    /** Levels it fails because of this theme. */
    readonly failedByTheme: readonly ContrastLevel[];
    /** Levels it fails that the base's defaults fail too. */
    readonly failedInBase: readonly ContrastLevel[];
};

export type ScreenAudit = {
    readonly platform: ContrastPlatform;
    readonly screen: string;
    readonly theme: Theme;
    /** Whether the base's defaults were measured too (not when the theme is a base). */
    readonly comparedToBase: boolean;
    readonly findings: readonly ContrastFinding[];
    /** The screen as drawn, and its device pixels per CSS pixel, for the annotated PNG. */
    readonly png: Buffer;
    readonly scale: number;
};

/** A built-in Light or Dark with nothing of its own: nothing to compare it to. */
export function themeIsBase(theme: Theme): boolean {
    return Object.keys(theme.colors).length === 0;
}

/** Renders and measures every screen of `platforms` under `input`, and under each panel's base. */
export async function contrastAudit(
    session: RenderSession,
    input: PreviewInput,
    platforms: readonly ContrastPlatform[],
    onScreen?: (platform: string, screen: string) => void,
): Promise<ScreenAudit[]> {
    const audits: ScreenAudit[] = [];
    for (const target of SCREENS.filter((screen) => platforms.includes(screen.platform))) {
        onScreen?.(target.platform, target.screen);
        const panel = input.panels[target.platform];
        const measure = async (panelInput: PanelInput) => {
            const screenInput: PreviewInput = {
                ...input,
                panels: { ...input.panels, [target.platform]: panelInput },
            };
            const capture = await session.capture(screenInput, target);
            const paint = painter(target.platform, input.maps, panelInput.theme);
            const elements: AuditElement[] = capture.elements.map((element) =>
                toAuditElement(element, paint),
            );
            const shown = raster(capture.shown, target.scale);
            const ground = raster(capture.ground, target.scale);
            return { results: auditScreen(elements, shown, ground), png: capture.shown };
        };
        const measured = await measure(panel);
        const comparedToBase = !themeIsBase(panel.theme);
        const base = comparedToBase
            ? await measure({
                  theme: themeBuiltIn(panel.theme.base),
                  choice: panel.theme.base,
                  level: "base",
              })
            : undefined;
        audits.push({
            platform: target.platform,
            screen: target.screen,
            theme: panel.theme,
            comparedToBase,
            findings: compareToBase(
                measured.results,
                base?.results,
                target.platform,
                target.screen,
            ),
            png: measured.png,
            scale: target.scale,
        });
    }
    return audits;
}

export function raster(png: Buffer, scale: number): Raster {
    const decoded = PNG.sync.read(png);
    return { width: decoded.width, height: decoded.height, data: decoded.data, scale };
}

function toAuditElement(
    element: CollectedElement,
    paint: (names: readonly string[]) => string[],
): AuditElement {
    const { inkVars, fillVars, ...rest } = element;
    return { ...rest, inkPaint: paint(inkVars), fillPaint: paint(fillVars) };
}

/**
 * Pairs each element with the same element under the base's defaults (the
 * same kind, words and place; else the same kind and words; else the same
 * kind and place) and splits its failures into the theme's and the base's:
 * a level the base fails too is the base's.
 */
export function compareToBase(
    results: readonly AuditResult[],
    base: readonly AuditResult[] | undefined,
    platform: ContrastPlatform,
    screen: string,
): ContrastFinding[] {
    const keys = (result: AuditResult) => {
        const place = `${Math.round(result.box.x / 2)},${Math.round(result.box.y / 2)}`;
        return [
            `${result.kind}|${result.path}|${result.label}|${place}`,
            `${result.kind}|${result.path}|${result.label}`,
            `${result.kind}|${place}`,
        ];
    };
    const index = new Map<string, AuditResult>();
    for (const result of base ?? [])
        for (const key of keys(result)) if (!index.has(key)) index.set(key, result);
    return results.map((result) => {
        const match = base
            ? keys(result)
                  .map((key) => index.get(key))
                  .find(Boolean)
            : undefined;
        const inBase = result.failed.filter((level) => match?.failed.includes(level) ?? false);
        return {
            ...result,
            platform,
            screen,
            baseRatio: match?.ratio,
            failedByTheme: result.failed.filter((level) => !inBase.includes(level)),
            failedInBase: inBase,
        };
    });
}

/**
 * Turns the custom properties an element's colour came from into the theme
 * roles and app tokens behind them: `--text` on Desktop; `--ios-<token>`
 * through the role → token map on iOS; `--a-<token>` on Android. A colour the
 * app keeps fixed says so.
 */
function painter(
    platform: ContrastPlatform,
    maps: PreviewInput["maps"],
    theme: Theme,
): (names: readonly string[]) => string[] {
    const set = (role: string) => (theme.colors[role] ? "" : " (default)");
    if (platform === "desktop")
        return (names) =>
            unique(
                names.flatMap((name) => {
                    if (THEME_ROLE_NAMES.has(name)) return [`${name}${set(name)}`];
                    if (name === "happy-messaging-own-background")
                        return [
                            theme.colors["user-message-background"]
                                ? "user-message-background"
                                : "fixed: Desktop's own bubble #006ee6",
                        ];
                    if (name === "happy-messaging-own-text")
                        return [
                            theme.colors["user-message-text"]
                                ? "user-message-text"
                                : "fixed: Desktop's own bubble text",
                        ];
                    return [];
                }),
            );
    if (platform === "ios") {
        const byVar = new Map(
            IOS_TOKENS.map((token) => [`ios-${token.replace(/^[A-Za-z]+\./u, "")}`, token]),
        );
        return (names) =>
            unique(
                names.flatMap((name) => {
                    const token = byVar.get(name);
                    return token ? [tokenPaint(token, maps.ios, set)] : [];
                }),
            );
    }
    const fixed = new Set(Object.keys(androidFixed(themeBuiltIn("light"), maps.android)));
    return (names) =>
        unique(
            names.flatMap((name) => {
                const key = name.replace(/^a-/u, "");
                const token = (ANDROID_TOKENS as Record<string, string>)[key];
                if (token) return [tokenPaint(token, maps.android, set)];
                if (fixed.has(key)) return [`fixed: ${key}`];
                return [];
            }),
        );
}

function tokenPaint(token: string, map: ThemeMap, set: (role: string) => string): string {
    const role = map.tokens[token]?.role;
    return role ? `${role}${set(role)} via ${token}` : `fixed: ${token}`;
}

function unique(values: readonly string[]): string[] {
    return [...new Set(values)];
}
