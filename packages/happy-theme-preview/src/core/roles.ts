import contract from "../../happy-theme-v1.json";

/**
 * Happy Theme v1's role list, read from `happy-theme-v1.json`: a byte-identical
 * copy of happy-cluster's `docs/themes/happy-theme-v1.json`, the canonical list
 * every client paints from. Replace the file, never edit it here.
 */
export type ThemeBase = "light" | "dark";

export type ThemeRoleEntry = {
    readonly role: string;
    readonly group: string;
    readonly light: string;
    readonly dark: string;
    readonly description?: string;
};

export const THEME_ROLES: readonly ThemeRoleEntry[] = contract.roles;

export const THEME_ROLE_NAMES: ReadonlySet<string> = new Set(
    THEME_ROLES.map((entry) => entry.role),
);

const ROLE_BY_NAME: ReadonlyMap<string, ThemeRoleEntry> = new Map(
    THEME_ROLES.map((entry) => [entry.role, entry]),
);

/** The base's default for one role. */
export function roleDefault(role: string, base: ThemeBase): string | undefined {
    return ROLE_BY_NAME.get(role)?.[base];
}
