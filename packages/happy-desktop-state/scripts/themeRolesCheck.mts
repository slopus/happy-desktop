import { readFileSync } from "node:fs";
import { THEME_COLOR_ROLES } from "../src/appearance/customTheme.ts";

/*
 * `happy-theme-v1.json` is a byte-identical copy of happy-cluster's
 * `docs/themes/happy-theme-v1.json`, the role list every Happy app paints from.
 * `THEME_COLOR_ROLES` must name exactly its roles, in its order, and
 * `theme-map.desktop.json` must map each one to its CSS property.
 */
const directory = new URL("../src/appearance/", import.meta.url);
const roles = (
    JSON.parse(readFileSync(new URL("happy-theme-v1.json", directory), "utf8")) as {
        readonly roles: readonly { readonly role: string }[];
    }
).roles.map((entry) => entry.role);
const map = JSON.parse(
    readFileSync(new URL("theme-map.desktop.json", directory), "utf8"),
) as Record<string, string>;
const failures: string[] = [];
if (JSON.stringify(roles) !== JSON.stringify(THEME_COLOR_ROLES))
    failures.push("THEME_COLOR_ROLES differs from happy-theme-v1.json's roles.");
if (
    JSON.stringify(Object.keys(map)) !== JSON.stringify(roles) ||
    roles.some((role) => map[role] !== `--${role}`)
)
    failures.push("theme-map.desktop.json must map every role to --<role>, in role order.");
for (const failure of failures) console.error(failure);
if (failures.length > 0) process.exit(1);
