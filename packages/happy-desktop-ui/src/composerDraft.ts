import {
    findMarkdownLinks,
    HAPPY_AGENT_TEAM_PROJECT_LABEL,
    happyAgentComputerMonitorPageOf,
    happyAgentHandbookLinkParse,
    happyAgentProviderAddPageOf,
    happyAgentSpaceLinkParse,
    parseHappyUrl,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { messageHrefHere, type MessageReferences } from "./messageReferences";

/**
 * One mention in the draft the reader sees: `[start, end)` of its text reads
 * `@Name`, or `#name` for a channel, and `source` is the Markdown it is sent
 * and saved as, such as `[Name](happy://users/…)`. The source carries the identity, so two
 * teammates with the same name stay two different people.
 */
export interface ComposerTag {
    readonly start: number;
    readonly end: number;
    readonly source: string;
}

/** A draft as the textarea shows it: the words, and where its mentions sit in them. */
export interface ComposerDraft {
    readonly text: string;
    /** In order, never overlapping. */
    readonly tags: readonly ComposerTag[];
}

/**
 * The server the draft is written on, which decides what its links name:
 * without its web origin a web link names nothing here, and without its
 * instance neither does a share link. What another server holds stays a link
 * as written.
 */
export type ComposerLinksHome = Pick<MessageReferences, "instanceId" | "webOrigin"> & {
    /**
     * What a Happy Cloud project the writer may read is called now, by its
     * agent's ID; undefined for anything else. Its link never holds its name.
     */
    projectName?(agentId: string): string | undefined;
};

const HOME_NONE: ComposerLinksHome = {};

/**
 * What a link's destination names on this server: a thing Share offers, by
 * its `happy://` address, its web link or its share link. Undefined for any
 * other address and for another server's.
 */
function linkNamed(
    url: string,
    home: ComposerLinksHome,
): { readonly channel: boolean; readonly agentId?: string } | undefined {
    const here = messageHrefHere(url, home) ?? url;
    const link = parseHappyUrl(here);
    if (link !== undefined)
        return link.instanceId === undefined || link.instanceId === home.instanceId
            ? {
                  channel: link.type === "reference" && link.reference.kind === "channel",
                  ...(link.type === "reference" && link.reference.kind === "agent"
                      ? { agentId: link.reference.id }
                      : {}),
              }
            : undefined;
    // Forms with a strict reader of their own beside the grammar.
    return happyAgentSpaceLinkParse(here) !== undefined ||
        happyAgentHandbookLinkParse(here) !== undefined ||
        happyAgentProviderAddPageOf(here) !== undefined ||
        happyAgentComputerMonitorPageOf(here) !== undefined
        ? { channel: false }
        : undefined;
}

/** A labelled link that reads as a mention: where it is written, and the words it shows. */
interface ComposerLink {
    readonly start: number;
    readonly end: number;
    readonly shown: string;
}

/** The labelled links in Markdown that name something on this server, outside code, in order. */
function linksNamed(markdown: string, home: ComposerLinksHome): ComposerLink[] {
    // Most drafts name nothing; they need no scan at all.
    if (!/\]\(\s*<?(?:happy|https:\/\/)/iu.test(markdown)) return [];
    return findMarkdownLinks(markdown, (url) => linkNamed(url, home) !== undefined).flatMap(
        ({ start, end, label, url }) => {
            const named = linkNamed(url, home);
            const words =
                named?.agentId === undefined
                    ? labelWords(label)
                    : agentWords(named.agentId, labelWords(label), home);
            // Share names a channel by its `#name`, whichever address it gives it.
            const sigil = named?.channel || words.startsWith("#") ? "#" : "@";
            const name = words.startsWith(sigil) ? words.slice(1) : words;
            return name.length === 0 ? [] : [{ start, end, shown: `${sigil}${name}` }];
        },
    );
}

/** An agent's link reads as written, but a project's as what it is called now, or as one. */
function agentWords(agentId: string, written: string, home: ComposerLinksHome): string {
    const name = home.projectName?.(agentId)?.replace(/\s+/gu, " ").trim();
    return (
        name || (written === HAPPY_AGENT_TEAM_PROJECT_LABEL ? t().shell.teamProject.label : written)
    );
}

/** A Markdown label read as the words it shows. */
function labelWords(label: string): string {
    return label
        .replace(/\s+/gu, " ")
        .trim()
        .replace(/\\([!-/:-@[-`{-~])/gu, "$1");
}

/**
 * The draft a stored Markdown value reads as: every labelled link to something
 * on this server, `happy://`, `happy-file://`, its web link or its share link,
 * becomes `@label`, a channel's `#label`. Everything else stays exactly as
 * written, so `composerDraftMarkdown` gives the same Markdown back.
 */
export function composerDraftParse(
    markdown: string,
    home: ComposerLinksHome = HOME_NONE,
): ComposerDraft {
    let text = "";
    let at = 0;
    const tags: ComposerTag[] = [];
    for (const link of linksNamed(markdown, home)) {
        text += markdown.slice(at, link.start);
        tags.push({
            start: text.length,
            end: text.length + link.shown.length,
            source: markdown.slice(link.start, link.end),
        });
        text += link.shown;
        at = link.end;
    }
    return { text: text + markdown.slice(at), tags };
}

/**
 * The draft with each labelled link that `[start, end)` of its text just
 * brought in, pasted or typed out, read as the mention it is, and where the
 * caret goes. The same draft when it brought none.
 */
export function composerDraftLinked(
    draft: ComposerDraft,
    inserted: { readonly start: number; readonly end: number },
    caret: number,
    home: ComposerLinksHome,
): { readonly draft: ComposerDraft; readonly caret: number } {
    if (inserted.start >= inserted.end) return { draft, caret };
    let next = draft;
    let caretNext = caret;
    let shift = 0;
    for (const link of linksNamed(draft.text, home)) {
        if (link.start >= inserted.end || link.end <= inserted.start) continue;
        if (draft.tags.some((tag) => tag.start < link.end && link.start < tag.end)) continue;
        next = composerDraftReplace(next, link.start + shift, link.end + shift, link.shown, {
            length: link.shown.length,
            source: draft.text.slice(link.start, link.end),
        });
        const shorter = link.shown.length - (link.end - link.start);
        if (caret >= link.end) caretNext += shorter;
        else if (caret > link.start) caretNext = link.start + shift + link.shown.length;
        shift += shorter;
    }
    return { draft: next, caret: caretNext };
}

/**
 * The draft with each project it mentions under the name it has now: the same
 * draft when none changed. What it is sent and saved as stays as it was.
 */
export function composerDraftNamed(draft: ComposerDraft, home: ComposerLinksHome): ComposerDraft {
    let next = draft;
    let shift = 0;
    for (const tag of draft.tags) {
        if (!/\/agents\//u.test(tag.source)) continue;
        const [link] = linksNamed(tag.source, home);
        if (link === undefined || link.shown === draft.text.slice(tag.start, tag.end)) continue;
        next = composerDraftReplace(next, tag.start + shift, tag.end + shift, link.shown, {
            length: link.shown.length,
            source: tag.source,
        });
        shift += link.shown.length - (tag.end - tag.start);
    }
    return next;
}

/** Where a position in `from` stands in `to`, the same draft under other names. */
export function composerDraftPosition(
    from: ComposerDraft,
    to: ComposerDraft,
    position: number,
): number {
    let shift = 0;
    for (const [index, tag] of from.tags.entries()) {
        const moved = to.tags[index];
        if (moved === undefined || position <= tag.start) break;
        if (position < tag.end) return moved.end;
        shift = moved.end - tag.end;
    }
    return position + shift;
}

/** The Markdown a draft is sent and saved as: each mention written as its source. */
export function composerDraftMarkdown(draft: ComposerDraft): string {
    if (draft.tags.length === 0) return draft.text;
    let markdown = "";
    let at = 0;
    for (const tag of draft.tags) {
        markdown += draft.text.slice(at, tag.start) + tag.source;
        at = tag.end;
    }
    return markdown + draft.text.slice(at);
}

/** The mention whose text holds `position`, counting its end but not its start. */
export function composerTagBefore(draft: ComposerDraft, position: number): ComposerTag | undefined {
    return draft.tags.find((tag) => tag.start < position && position <= tag.end);
}

/** The mention whose text holds `position`, counting its start but not its end. */
export function composerTagAfter(draft: ComposerDraft, position: number): ComposerTag | undefined {
    return draft.tags.find((tag) => tag.start <= position && position < tag.end);
}

/**
 * A range widened to take in every mention it cuts into, so deleting it never
 * leaves half a name behind.
 */
export function composerTagsCovered(
    draft: ComposerDraft,
    start: number,
    end: number,
): { readonly start: number; readonly end: number } {
    let from = start;
    let to = end;
    for (const tag of draft.tags) {
        if (tag.end <= start || tag.start >= end) continue;
        from = Math.min(from, tag.start);
        to = Math.max(to, tag.end);
    }
    return { start: from, end: to };
}

const WORD = /[\p{L}\p{N}_]/u;

/** Where the next `@` or `#` at or after `from` stands, or -1. */
function triggerAt(text: string, from: number): number {
    const at = text.indexOf("@", from);
    const hash = text.indexOf("#", from);
    return at === -1 ? hash : hash === -1 ? at : Math.min(at, hash);
}

/**
 * The draft after its text changed to `text`, by typing, pasting, deleting,
 * undoing, or anything else the textarea did.
 *
 * The change is found as the one run that differs between the two texts,
 * ending at `caret` when it is known: without it, typing a letter that repeats
 * the one beside it could be read as typed one place earlier. Mentions before
 * the change stay, mentions after it move with it, and a mention the change
 * cut into is plain text from then on. Where the inserted text touches an
 * `@Name` or `#name` that `recall` knows — one just deleted, coming back with undo, or
 * one copied from elsewhere in the draft — it is a mention again. The composer
 * passes `recall` only for undo, redo, paste, and drop: a name typed out by
 * hand stays the words it was typed as.
 */
export function composerDraftEdit(
    previous: ComposerDraft,
    text: string,
    options: {
        readonly caret?: number;
        /** The source of each `@Name` or `#name` that reads as a mention when it comes back. */
        readonly recall?: ReadonlyMap<string, string>;
    } = {},
): {
    readonly draft: ComposerDraft;
    readonly dropped: readonly ComposerTag[];
    /** Where the text the change put in stands; empty for one that only took some out. */
    readonly inserted: { readonly start: number; readonly end: number };
} {
    const old = previous.text;
    if (text === old) return { draft: previous, dropped: [], inserted: { start: 0, end: 0 } };
    const limit = Math.min(old.length, text.length);
    const suffixLimit =
        options.caret === undefined ? limit : Math.min(limit, text.length - options.caret);
    let suffix = 0;
    while (
        suffix < suffixLimit &&
        old.charCodeAt(old.length - 1 - suffix) === text.charCodeAt(text.length - 1 - suffix)
    )
        suffix++;
    let prefix = 0;
    while (prefix < limit - suffix && old.charCodeAt(prefix) === text.charCodeAt(prefix)) prefix++;
    const removedEnd = old.length - suffix;
    const insertedEnd = text.length - suffix;
    const shift = text.length - old.length;
    const tags: ComposerTag[] = [];
    const dropped: ComposerTag[] = [];
    let moved = false;
    for (const tag of previous.tags) {
        if (tag.end <= prefix) tags.push(tag);
        else if (tag.start >= removedEnd) {
            tags.push({ start: tag.start + shift, end: tag.end + shift, source: tag.source });
            moved ||= shift !== 0;
        } else dropped.push(tag);
    }
    const recall = options.recall;
    if (recall !== undefined && recall.size > 0 && insertedEnd > prefix) {
        // Longest first, so `@Bob Martin` is found before `@Bob`.
        const shownByLength = [...recall.keys()].sort((a, b) => b.length - a.length);
        // A name the inserted text touches, wherever it starts: redo puts back
        // a picked mention as only the letters past the `@Bo` it replaced.
        const found: ComposerTag[] = [];
        let at = triggerAt(text, Math.max(0, prefix - shownByLength[0]!.length));
        while (at !== -1 && at < insertedEnd) {
            let end = -1;
            if (at === 0 || !WORD.test(text[at - 1]!))
                for (const shown of shownByLength) {
                    const candidateEnd = at + shown.length;
                    if (candidateEnd <= prefix || !text.startsWith(shown, at)) continue;
                    const after = text[candidateEnd];
                    if (after !== undefined && WORD.test(after)) continue;
                    if (tags.some((tag) => tag.start < candidateEnd && at < tag.end)) continue;
                    found.push({ start: at, end: candidateEnd, source: recall.get(shown)! });
                    end = candidateEnd;
                    break;
                }
            at = triggerAt(text, end === -1 ? at + 1 : end);
        }
        if (found.length > 0) {
            tags.push(...found);
            tags.sort((a, b) => a.start - b.start);
            moved = true;
        }
    }
    // Typing past every mention leaves them where they were, and the same list
    // says so to whatever draws them.
    const unchanged = !moved && dropped.length === 0;
    return {
        draft: { text, tags: unchanged ? previous.tags : tags },
        dropped,
        inserted: { start: prefix, end: insertedEnd },
    };
}

/**
 * The draft with `[start, end)` of its text replaced by `insert`: what the
 * composer itself writes, a picked mention or an emoji. Mentions the range
 * cut into are dropped; `tag`, given, covers the start of what was inserted.
 */
export function composerDraftReplace(
    previous: ComposerDraft,
    start: number,
    end: number,
    insert: string,
    tag?: { readonly length: number; readonly source: string },
): ComposerDraft {
    const shift = insert.length - (end - start);
    const tags: ComposerTag[] = [];
    for (const kept of previous.tags) {
        if (kept.end <= start) tags.push(kept);
        else if (kept.start >= end)
            tags.push({ start: kept.start + shift, end: kept.end + shift, source: kept.source });
    }
    if (tag !== undefined) {
        tags.push({ start, end: start + tag.length, source: tag.source });
        tags.sort((a, b) => a.start - b.start);
    }
    return {
        text: previous.text.slice(0, start) + insert + previous.text.slice(end),
        tags,
    };
}

/**
 * How many deleted mentions a paste or drop can still bring back as mentions.
 * Past this the oldest come back as their words. Undo needs none of it: its
 * steps are whole drafts, mentions included.
 */
export const COMPOSER_TAG_MEMORY = 32;

/**
 * The edits that put back words the draft held before, rather than typing new
 * ones: an `@Name` they bring back is the mention it was, not text.
 */
export const COMPOSER_RECALLING_INPUT = new Set(["insertFromPaste", "insertFromDrop"]);

/**
 * What ComposerMentionLayer lays out of a draft: only the text through the
 * paragraph of its last mention can move a tint. Not just through the mention:
 * how that line wraps, and how its directions resolve, can depend on what
 * follows it on the same line.
 */
export function composerMentionLayerText(draft: ComposerDraft): string {
    const end = draft.tags.at(-1)?.end ?? 0;
    if (end === 0) return "";
    const stop = draft.text.indexOf("\n", end);
    return draft.text.slice(0, stop === -1 ? draft.text.length : stop);
}
