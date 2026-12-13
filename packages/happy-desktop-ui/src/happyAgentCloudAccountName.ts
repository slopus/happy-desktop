import { happyAgentServiceName } from "happy-desktop-state";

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
    xai: ["Grok", "xAI"],
};

/** A plan alone says nothing about whose account it is. */
const PLANS = new Set(["free", "plus", "pro", "max", "team", "business", "enterprise"]);

const SEPARATORS = /^[\s·:–—-]+/;

/**
 * A Happy Cloud account by its own name, wherever it is shown under its
 * service or beside its model: the label without the service it repeats.
 * "Claude Code Steve" is "Steve", "Claude max (ann@x.com)" and
 * "ChatGPT pro (ann@x.com)" are "ann@x.com", "Codex Kirill" is "Kirill".
 * A label that is only the service, or the service and a plan, stays whole.
 */
export function happyAgentCloudAccountName(label: string, vendor: string): string {
    const whole = label.trim();
    const words = [
        happyAgentServiceName(vendor),
        ...(SERVICE_WORDS[vendor] ?? []),
    ].sort((a, b) => b.length - a.length);
    const word = words.find((candidate) => {
        if (!whole.toLowerCase().startsWith(candidate.toLowerCase())) return false;
        const next = whole.charAt(candidate.length);
        return next === "" || next === "(" || SEPARATORS.test(next);
    });
    if (word === undefined) return whole;
    const rest = whole.slice(word.length).replace(SEPARATORS, "");
    // "max (ann@x.com)" and "(setup token)": what the parentheses hold is the account.
    const held = /^(?:(\S+)\s+)?\((.+)\)$/.exec(rest);
    if (held?.[2] && (held[1] === undefined || PLANS.has(held[1].toLowerCase())))
        return held[2].trim();
    if (rest === "" || PLANS.has(rest.toLowerCase())) return whole;
    return rest;
}
