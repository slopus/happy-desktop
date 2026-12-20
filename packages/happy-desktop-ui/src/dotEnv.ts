import { t } from "happy-desktop-i18n";

/** One `NAME=value` a `.env` file sets. */
export interface DotEnvVariable {
    readonly name: string;
    readonly value: string;
}

const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/u;
const DOUBLE_ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\" };

/** The largest `.env` file read; anything bigger is not one. */
export const DOT_ENV_MAX_BYTES = 1_048_576;

/**
 * The variables a `.env` file sets, in file order, a later one replacing an
 * earlier one of the same name. Follows the dotenv conventions: `#` comments,
 * an optional `export`, single quotes taken literally, double quotes with
 * `\n`-style escapes, either spanning lines, and a ` #` comment ending an
 * unquoted value. A line that sets nothing is skipped.
 */
export function dotEnvParse(text: string): DotEnvVariable[] {
    const variables = new Map<string, string>();
    const lines = text.replace(/^\uFEFF/u, "").split(/\r?\n/u);
    for (let index = 0; index < lines.length; index += 1) {
        const line = (lines[index] ?? "").trim();
        if (line === "" || line.startsWith("#")) continue;
        const equals = line.indexOf("=");
        if (equals <= 0) continue;
        const name = line
            .slice(0, equals)
            .replace(/^export\s+/u, "")
            .trim();
        if (!NAME.test(name)) continue;
        let rest = line.slice(equals + 1).trimStart();
        const quote = rest[0];
        if (quote === '"' || quote === "'") {
            // A quoted value runs to its closing quote, across lines if it must.
            let body = rest.slice(1);
            let close = closingQuote(body, quote);
            while (close < 0 && index + 1 < lines.length) {
                index += 1;
                body += `\n${lines[index] ?? ""}`;
                close = closingQuote(body, quote);
            }
            rest = close < 0 ? body : body.slice(0, close);
            variables.set(
                name,
                quote === '"'
                    ? rest.replace(
                          /\\(.)/gu,
                          (match, char: string) => DOUBLE_ESCAPES[char] ?? match,
                      )
                    : rest,
            );
            continue;
        }
        const comment = rest.search(/\s#/u);
        variables.set(name, (comment < 0 ? rest : rest.slice(0, comment)).trim());
    }
    return [...variables].map(([name, value]) => ({ name, value }));
}

function closingQuote(body: string, quote: string): number {
    for (let index = 0; index < body.length; index += 1) {
        if (quote === '"' && body[index] === "\\") index += 1;
        else if (body[index] === quote) return index;
    }
    return -1;
}

/** Reads a dropped or picked file as a `.env`; rejects with the reason to show. */
export async function dotEnvRead(file: File): Promise<DotEnvVariable[]> {
    if (file.size > DOT_ENV_MAX_BYTES)
        throw new Error(t().onboarding.dotEnvDrop.tooBig({ name: file.name }));
    const variables = dotEnvParse(await file.text());
    if (variables.length === 0)
        throw new Error(t().onboarding.dotEnvDrop.noVariables({ name: file.name }));
    return variables;
}
