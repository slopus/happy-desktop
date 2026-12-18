import { THEME_ROLE_NAMES, type ThemeBase } from "./roles";

/** A Happy Theme v1 theme, as `ui.themes` stores it and agents write it. */
export type Theme = {
    readonly id: string;
    readonly name: string;
    readonly base: ThemeBase;
    /** Role → lowercase hex colour. */
    readonly colors: Readonly<Record<string, string>>;
};

/** One reason the server would refuse a theme, at the field it names. */
export type ThemeProblem = { readonly path: string; readonly message: string };

export type ThemeValidation =
    | { readonly ok: true; readonly theme: Theme; readonly warnings: readonly ThemeProblem[] }
    | { readonly ok: false; readonly problems: readonly ThemeProblem[] };

export const THEME_ID = /^[a-z0-9][a-z0-9-]{0,39}$/u;
export const THEME_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;
const LOCKED_ROLE = /^(?:permission-|box-error-|box-warning-)/u;
const THEME_FIELDS = new Set(["id", "name", "base", "colors"]);

/**
 * Validates a theme exactly as the server does under the contract: it refuses a
 * bad id, name or base, an unknown or locked role and a non-hex colour, and
 * names every problem rather than stopping at the first. Unknown top-level
 * fields are not part of the theme; they are reported as warnings and dropped.
 */
export function themeValidate(candidate: unknown, path = ""): ThemeValidation {
    const at = (field: string) => (path ? `${path}.${field}` : field);
    if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate))
        return {
            ok: false,
            problems: [
                {
                    path: path || "theme",
                    message: "must be an object with id, name, base and colors",
                },
            ],
        };
    const document = candidate as Record<string, unknown>;
    const problems: ThemeProblem[] = [];
    const warnings: ThemeProblem[] = [];

    for (const key of Object.keys(document))
        if (!THEME_FIELDS.has(key))
            warnings.push({ path: at(key), message: "is not a theme field; ignored" });

    const id = document.id;
    if (typeof id !== "string" || !THEME_ID.test(id))
        problems.push({
            path: at("id"),
            message:
                "must be 1–40 lowercase letters, digits and dashes, starting with a letter or digit (^[a-z0-9][a-z0-9-]{0,39}$)",
        });

    const name = document.name;
    const nameLength = typeof name === "string" ? [...name].length : 0;
    if (typeof name !== "string" || nameLength < 1 || nameLength > 60)
        problems.push({ path: at("name"), message: "must be a string of 1–60 characters" });

    const base = document.base;
    if (base !== "light" && base !== "dark")
        problems.push({ path: at("base"), message: 'must be "light" or "dark"' });

    const colors: Record<string, string> = {};
    const candidateColors = document.colors;
    if (
        typeof candidateColors !== "object" ||
        candidateColors === null ||
        Array.isArray(candidateColors)
    ) {
        problems.push({
            path: at("colors"),
            message: "must be an object of role names to hex colours (it may be empty)",
        });
    } else {
        for (const [role, value] of Object.entries(candidateColors)) {
            const rolePath = at(`colors.${role}`);
            if (LOCKED_ROLE.test(role)) {
                problems.push({
                    path: rolePath,
                    message:
                        "permission-*, box-error-* and box-warning-* cannot be themed: a theme must not disguise permission choices or warnings",
                });
                continue;
            }
            if (!THEME_ROLE_NAMES.has(role)) {
                problems.push({
                    path: rolePath,
                    message: "is not a Happy Theme v1 role (see happy-theme-v1.json)",
                });
                continue;
            }
            if (typeof value !== "string" || !THEME_COLOR.test(value)) {
                problems.push({
                    path: rolePath,
                    message: "must be a hex colour: #rgb, #rgba, #rrggbb or #rrggbbaa",
                });
                continue;
            }
            colors[role] = value.toLowerCase();
        }
    }

    if (problems.length > 0) return { ok: false, problems };
    return {
        ok: true,
        theme: { id: id as string, name: name as string, base: base as ThemeBase, colors },
        warnings,
    };
}

export function themeProblemFormat(problem: ThemeProblem): string {
    return `${problem.path}: ${problem.message}`;
}
