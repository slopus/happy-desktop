import { t } from "happy-desktop-i18n";
import { happyAgentServiceName, type HappyAgentCloudCredentialKind } from "happy-desktop-state";

/**
 * What each vendor's credential labels may start with, besides the service's
 * own name: the product a sign-in names it by ("ChatGPT pro (ann@x.com)") or
 * its maker. Longest first, so "Claude Code" goes before "Claude".
 */
const SERVICE_WORDS: Readonly<Record<string, readonly string[]>> = {
    "claude-code": ["Claude Code", "Claude"],
    claude_code: ["Claude Code", "Claude"],
    anthropic: ["Anthropic", "Claude"],
    codex: ["ChatGPT", "OpenAI", "Codex"],
    openai: ["ChatGPT", "OpenAI"],
    grok: ["Grok", "xAI"],
    "grok-subscription": ["Grok"],
    xai: ["Grok", "xAI"],
    gemini: ["Google Gemini", "Gemini"],
};

/** A plan alone says nothing about whose account it is. */
const PLANS = new Set(["free", "plus", "pro", "max", "team", "business", "enterprise"]);

/** Nor does the kind of credential, as the add dialog names one left unnamed. */
const KINDS = new Set([
    "api key",
    "key",
    "setup token",
    "token",
    "access keys",
    "aws access keys",
    "aws keys",
    "subscription",
]);

const SEPARATORS = /^[\s·:–—-]+/;

/** What a credential is, said after its name when no plan is known: only a key is said. */
function kindName(kind: HappyAgentCloudCredentialKind): string | undefined {
    const words = t().onboarding.cloudAccount;
    switch (kind) {
        case "oauth":
        case "oauth_token":
            return undefined;
        case "api_key":
            return words.apiKey;
        case "aws_keys":
            return words.awsKeys;
    }
}

function nameless(text: string): boolean {
    const bare = text
        .replace(/^\((.*)\)$/, "$1")
        .trim()
        .toLowerCase();
    return bare === "" || PLANS.has(bare) || KINDS.has(bare);
}

/**
 * A Happy Cloud account's own name: its label without the service, plan or
 * kind it repeats, which the picker already says. "Claude Code Steve" is
 * "Steve", "Claude max (ann@x.com)" and "ChatGPT pro (ann@x.com)" are
 * "ann@x.com", "Codex Kirill" is "Kirill". Undefined for a label that names
 * nothing more, such as "Anthropic API key" or "Claude (setup token)".
 */
export function happyAgentCloudAccountName(label: string, vendor: string): string | undefined {
    const whole = label.trim();
    if (nameless(whole)) return undefined;
    const words = [happyAgentServiceName(vendor), ...(SERVICE_WORDS[vendor] ?? [])].sort(
        (a, b) => b.length - a.length,
    );
    const word = words.find((candidate) => {
        if (!whole.toLowerCase().startsWith(candidate.toLowerCase())) return false;
        const next = whole.charAt(candidate.length);
        return next === "" || next === "(" || SEPARATORS.test(next);
    });
    if (word === undefined) return whole;
    const rest = whole.slice(word.length).replace(SEPARATORS, "");
    // "max (ann@x.com)": what the parentheses hold after a plan is the account.
    const held = /^(?:(\S+)\s+)?\((.+)\)$/.exec(rest);
    if (held?.[2] && (held[1] === undefined || PLANS.has(held[1].toLowerCase())))
        return nameless(held[2]) ? undefined : held[2].trim();
    return nameless(rest) ? undefined : rest;
}

/**
 * What an account is, said after its name: the plan its vendor reported
 * ("Max"), else that it is an API key or AWS keys; nothing for a sign-in or
 * setup token whose plan is not read yet.
 */
export function happyAgentCloudAccountKind(
    kind: HappyAgentCloudCredentialKind,
    plan: string | null | undefined,
): string | undefined {
    if (plan) return `${plan[0]!.toUpperCase()}${plan.slice(1)}`;
    return kindName(kind);
}
